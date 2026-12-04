<?php

use App\Http\Controllers\Customer\CustomerBookingController;
use App\Http\Controllers\Customer\CustomerWeatherController;
use App\Http\Controllers\Customer\NearbyRidersController;
use App\Http\Controllers\CustomerAuth\EmailOtpController;
use App\Http\Controllers\CustomerAuth\GoogleController;
use App\Http\Controllers\CustomerAuth\PhoneOtpController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Registration\BikerRegistrationController;
use App\Http\Controllers\Registration\RiderEmailOtpController;
use App\Http\Controllers\Teams\TeamInvitationController;
use App\Http\Controllers\Trip\TripTrackingController;
use App\Http\Controllers\Weather\MigoWeatherAlertController;
use App\Http\Controllers\Webhooks\PayMongoWebhookController;
use App\Http\Controllers\Webhooks\XenditWebhookController;
use App\Http\Middleware\EnsureTeamMembership;
use App\Http\Middleware\NoIndexTracking;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::inertia('/', 'welcome')->name('home');

// Public information pages linked from the welcome page footer.
Route::inertia('privacy', 'legal', ['page' => 'privacy'])->name('legal.privacy');
Route::inertia('terms', 'legal', ['page' => 'terms'])->name('legal.terms');

// Payment provider -> MIGO confirmations (Xendit default, PayMongo optional). Public (no session), protected by the
// provider's token / signature check in each controller; excluded from CSRF in bootstrap/app.php.
Route::post('webhooks/paymongo', PayMongoWebhookController::class)->middleware('throttle:route-120')->name('webhooks.paymongo');
Route::post('webhooks/xendit', XenditWebhookController::class)->middleware('throttle:route-120')->name('webhooks.xendit');

// Public login. GET /login (Customer: Google / phone OTP, Rider: email + password) and POST /login are served by Fortify.
// The account type is never chosen by the user: it comes from users.role, and the response redirects
// to the matching dashboard (see App\Http\Responses\LoginResponse).
// Old bookmarks from the three-card login keep working by redirecting to the new pages.
Route::redirect('login/customer', '/login');
Route::redirect('login/biker', '/login');
Route::redirect('login/admin', '/admin/login');

// Dedicated administrator login (reached from the footer "Admin Login" link). It posts to Fortify's POST /login
// with portal=admin, where only ACTIVE administrators are accepted. There is intentionally no admin registration.
Route::middleware('guest')->get('admin/login', fn (Request $request) => Inertia::render('auth/admin-login', [
    'status' => $request->session()->get('status'),
]))->name('admin.login');

// Customer sign-in (no registration form): Google OAuth, phone number + SMS one-time code, or email + emailed one-time code. The first successful
// sign-in creates the customer account; the role is fixed on the server. Riders and admins keep email + password.
Route::middleware('guest')->prefix('auth')->group(function () {
    Route::get('google/redirect', [GoogleController::class, 'redirect'])->middleware('throttle:route-20')->name('auth.google.redirect');
    Route::get('google/callback', [GoogleController::class, 'callback'])->middleware('throttle:route-20')->name('auth.google.callback');
    Route::post('otp/send', [PhoneOtpController::class, 'send'])->middleware('throttle:route-30')->name('auth.otp.send');
    Route::post('otp/verify', [PhoneOtpController::class, 'verify'])->middleware('throttle:route-20')->name('auth.otp.verify');
    Route::post('email-otp/send', [EmailOtpController::class, 'send'])->middleware('throttle:route-30')->name('auth.email-otp.send');
    Route::post('email-otp/verify', [EmailOtpController::class, 'verify'])->middleware('throttle:route-20')->name('auth.email-otp.verify');
});

// Registration is for riders/drivers only. There is deliberately no administrator registration and no customer
// registration: the role is fixed by the controller on the server and is never read from the request.
// /register still works and goes straight to the rider form.
Route::middleware('guest')->group(function () {
    Route::redirect('register', '/register/biker')->name('register');

    Route::get('register/biker', [BikerRegistrationController::class, 'create'])->name('register.biker');
    Route::post('register/biker', [BikerRegistrationController::class, 'store'])->middleware('throttle:route-10')->name('register.biker.store');

    // Rider registration: the applicant must prove the email with an emailed code before the form can be submitted.
    Route::post('register/biker/email-otp/send', [RiderEmailOtpController::class, 'send'])->middleware('throttle:route-30')->name('register.biker.email-otp.send');
    Route::post('register/biker/email-otp/verify', [RiderEmailOtpController::class, 'verify'])->middleware('throttle:route-20')->name('register.biker.email-otp.verify');
});

// Public booking page: guests can plan a ride (map, pickup, destination, distance). They sign in only when they
// press "Sign in to book"; after Google / phone sign-in they come back here (see App\Support\BookingResume).
Route::get('book', [CustomerBookingController::class, 'guest'])->name('book.guest');

// Fare quote shown before the customer confirms (public, read-only, nothing is saved).
Route::get('book/quote', [CustomerBookingController::class, 'quote'])->middleware('throttle:route-60')->name('book.quote');

// Anonymous nearby-rider markers for the booking map (public, read-only, throttled, no rider identity).
Route::get('book/nearby-riders', NearbyRidersController::class)->middleware('throttle:route-30')->name('book.nearby');

// MigoWeather Alert (weather-aware ride planning): public, read-only weather picture for a trip (forecast, verified advisories, labelled
// road reports, safer pickup points, ETA impact). Nothing is saved and no rider identity is included.
Route::get('migoweather/assess', [MigoWeatherAlertController::class, 'assess'])->middleware('throttle:route-60')->name('migoweather.assess');

// Live trip tracking link for family and friends (public, read-only, no account). The long random token in the URL is the
// only credential: it shows ONE trip, only while that trip is active, and stops working when the trip ends or the passenger
// stops sharing. NoIndexTracking keeps the page out of search engines and the token out of the Referer header.
Route::middleware(NoIndexTracking::class)->prefix('track')->group(function () {
    Route::get('{token}', [TripTrackingController::class, 'show'])->where('token', '[A-Za-z0-9]{20,64}')->middleware('throttle:route-60')->name('track.show');
    Route::get('{token}/live', [TripTrackingController::class, 'live'])->where('token', '[A-Za-z0-9]{20,64}')->middleware('throttle:route-120')->name('track.live');
});

// Generic entry point (also Fortify's "home"): sends any signed-in user to the dashboard for their role.
Route::middleware('auth')->get('dashboard', fn (Request $request) => redirect($request->user()->dashboardPath()));

// Weather card shown on every portal dashboard (customer, rider, admin, support). Read-only, fixed to MIGO's service area.
Route::middleware(['auth', 'throttle:route-60'])->get('weather', CustomerWeatherController::class)->name('weather');

// Customer routes: see routes/customer.php
require __DIR__.'/customer.php';
// Biker routes: see routes/biker.php
require __DIR__.'/biker.php';

// Admin routes: see routes/admin.php
require __DIR__.'/admin.php';

Route::prefix('{current_team}')
    ->middleware(['auth', 'verified', EnsureTeamMembership::class])
    ->group(function () {
        Route::get('dashboard', DashboardController::class)->name('dashboard');
    });

Route::middleware(['auth'])->group(function () {
    Route::post('invitations/{invitation}/accept', [TeamInvitationController::class, 'accept'])->name('invitations.accept');
    Route::delete('invitations/{invitation}', [TeamInvitationController::class, 'decline'])->name('invitations.decline');
});

require __DIR__.'/settings.php';
