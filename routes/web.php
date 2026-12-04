<?php

use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\ComplaintManagementController;
use App\Http\Controllers\Admin\DispatchMonitorController;
use App\Http\Controllers\Admin\DispatchSettingsController;
use App\Http\Controllers\Admin\NotificationController;
use App\Http\Controllers\Admin\PassengerManagementController;
use App\Http\Controllers\Admin\ProfileController as AdminProfileController;
use App\Http\Controllers\Admin\ReportController;
use App\Http\Controllers\Admin\RiderAccreditationController;
use App\Http\Controllers\Admin\RiderManagementController;
use App\Http\Controllers\Admin\SosFeedController;
use App\Http\Controllers\Admin\StaffAccountController;
use App\Http\Controllers\Admin\SubscriptionManagementController;
use App\Http\Controllers\Admin\SupportDashboardController;
use App\Http\Controllers\Admin\WeatherAlertController;
use App\Http\Controllers\Biker\BikerAccreditationController;
use App\Http\Controllers\Biker\BikerComplaintController;
use App\Http\Controllers\Biker\BikerDashboardController;
use App\Http\Controllers\Biker\BikerDocumentController;
use App\Http\Controllers\Biker\BikerProfileController;
use App\Http\Controllers\Biker\BikerServiceRequestController;
use App\Http\Controllers\Biker\BikerSubscriptionController;
use App\Http\Controllers\Customer\CustomerBookingController;
use App\Http\Controllers\Customer\CustomerComplaintController;
use App\Http\Controllers\Customer\CustomerDashboardController;
use App\Http\Controllers\Customer\CustomerProfileController;
use App\Http\Controllers\Customer\CustomerSosController;
use App\Http\Controllers\Customer\CustomerTripShareController;
use App\Http\Controllers\Customer\CustomerWeatherController;
use App\Http\Controllers\Customer\NearbyRidersController;
use App\Http\Controllers\CustomerAuth\CustomerPhoneController;
use App\Http\Controllers\CustomerAuth\EmailOtpController;
use App\Http\Controllers\CustomerAuth\GoogleController;
use App\Http\Controllers\CustomerAuth\PhoneOtpController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Registration\BikerRegistrationController;
use App\Http\Controllers\Registration\RiderEmailOtpController;
use App\Http\Controllers\Rider\RiderDispatchController;
use App\Http\Controllers\Rider\RiderRoadReportController;
use App\Http\Controllers\Rider\RiderSosController;
use App\Http\Controllers\Teams\TeamInvitationController;
use App\Http\Controllers\Trip\TripChatController;
use App\Http\Controllers\Trip\TripTrackingController;
use App\Http\Controllers\Weather\MigoWeatherAlertController;
use App\Http\Controllers\Webhooks\PayMongoWebhookController;
use App\Http\Controllers\Webhooks\XenditWebhookController;
use App\Http\Middleware\EnsureActiveAdmin;
use App\Http\Middleware\EnsureTeamMembership;
use App\Http\Middleware\NoIndexTracking;
use App\Support\RiderDocuments;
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

// Customer and Biker dashboards. Role is enforced on the server by the "role" middleware.
// These are declared before the legacy {current_team}/dashboard route so they are matched first.
Route::middleware(['auth', 'role:customer'])->prefix('customer')->group(function () {
    // First-time phone customers must save their full name before they can use anything below (customer.profile).
    Route::middleware('customer.profile')->group(function () {
        Route::get('dashboard', CustomerDashboardController::class)->name('customer.dashboard');

        // Bookings: book a ride, see my bookings, cancel a pending booking. Always scoped to the signed-in customer.
        Route::get('book', [CustomerBookingController::class, 'create'])->name('customer.book');
        Route::get('bookings', [CustomerBookingController::class, 'index'])->name('customer.bookings');
        Route::post('bookings', [CustomerBookingController::class, 'store'])->middleware('throttle:route-20')->name('customer.bookings.store');
        Route::post('bookings/{booking}/cancel', [CustomerBookingController::class, 'cancel'])->name('customer.bookings.cancel');

        // Ride status page (searching -> rider found -> live tracking -> completed). Always scoped to the signed-in customer.
        Route::get('ride/{booking}', [CustomerBookingController::class, 'show'])->name('customer.ride');
        Route::get('ride/{booking}/live', [CustomerBookingController::class, 'live'])->middleware('throttle:route-90')->name('customer.ride.live');
        Route::get('ride/{booking}/route', [CustomerBookingController::class, 'route'])->middleware('throttle:route-30')->name('customer.ride.route');
        Route::post('bookings/{booking}/retry', [CustomerBookingController::class, 'retry'])->middleware('throttle:route-10')->name('customer.bookings.retry');
        Route::post('bookings/{booking}/rate', [CustomerBookingController::class, 'rate'])->middleware('throttle:route-10')->name('customer.bookings.rate');

        // Live trip sharing: the passenger turns a read-only tracking link on / off for their OWN booking (see App\Services\Dispatch\TripShareService).
        Route::get('bookings/{booking}/share', [CustomerTripShareController::class, 'current'])->name('customer.bookings.share');
        Route::post('bookings/{booking}/share', [CustomerTripShareController::class, 'store'])->name('customer.bookings.share.store');
        Route::post('bookings/{booking}/share/stop', [CustomerTripShareController::class, 'stop'])->name('customer.bookings.share.stop');

        // In-app trip chat with the assigned rider (see App\Services\Dispatch\TripChatService). Only works while the trip is
        // assigned / arrived / in progress; scoped to my own booking. The rider's side is under biker/dispatch below.
        Route::get('ride/{booking}/chat', [TripChatController::class, 'index'])->name('customer.ride.chat');
        Route::post('ride/{booking}/chat', [TripChatController::class, 'store'])->name('customer.ride.chat.store');

        // SOS button: alerts Support Staff with the trip and location (see App\Services\Dispatch\SosService). Only while a rider
        // is on the trip; scoped to my own booking. Rate limiting is done inside the controller.
        Route::get('ride/{booking}/sos', [CustomerSosController::class, 'current'])->name('customer.ride.sos');
        Route::post('ride/{booking}/sos', [CustomerSosController::class, 'store'])->name('customer.ride.sos.store');
        Route::post('ride/{booking}/sos/cancel', [CustomerSosController::class, 'cancel'])->name('customer.ride.sos.cancel');

        // Support Center: send a complaint, support request or incident report (optionally about one of my trips) and follow the answer. Scoped to my profile.
        Route::get('complaints', [CustomerComplaintController::class, 'index'])->name('customer.complaints');
        Route::post('complaints', [CustomerComplaintController::class, 'store'])->middleware('throttle:route-10')->name('customer.complaints.store');
    });

    // The customer's own profile: full name, sign-in methods, phone (verified by SMS code) and, for password accounts, password.
    Route::get('profile', [CustomerProfileController::class, 'edit'])->name('customer.profile');
    Route::patch('profile', [CustomerProfileController::class, 'update'])->name('customer.profile.update');
    Route::put('profile/password', [CustomerProfileController::class, 'updatePassword'])->name('customer.profile.password');
    Route::post('profile/photo', [CustomerProfileController::class, 'updatePhoto'])->middleware('throttle:route-10')->name('customer.profile.photo');
    Route::delete('profile/photo', [CustomerProfileController::class, 'removePhoto'])->middleware('throttle:route-10')->name('customer.profile.photo.remove');

    // Add or confirm the phone number with an SMS code (same OTP engine as the login).
    Route::post('profile/phone/send', [CustomerPhoneController::class, 'send'])->middleware('throttle:route-20')->name('customer.profile.phone.send');
    Route::post('profile/phone/verify', [CustomerPhoneController::class, 'verify'])->middleware('throttle:route-20')->name('customer.profile.phone.verify');

    // One saved emergency contact (name + phone) used by the SOS button on the ride page.
    Route::get('emergency-contact', [CustomerSosController::class, 'contact'])->name('customer.emergency-contact');
    Route::post('emergency-contact', [CustomerSosController::class, 'saveContact'])->name('customer.emergency-contact.save');
    Route::post('emergency-contact/remove', [CustomerSosController::class, 'removeContact'])->name('customer.emergency-contact.remove');
});
Route::middleware(['auth', 'role:biker'])->prefix('biker')->group(function () {
    Route::get('dashboard', BikerDashboardController::class)->name('biker.dashboard');
    Route::post('notifications/read', [BikerDashboardController::class, 'markNotificationsRead'])->name('biker.notifications.read');

    // Read-only accreditation progress for the signed-in biker. Riders cannot change any accreditation status.
    Route::get('accreditation', BikerAccreditationController::class)->name('biker.accreditation');

    // The rider's own profile: contact details, profile photo (what passengers see) and password. Open to every rider,
    // accredited or not. Accreditation data stays read-only here.
    Route::get('profile', [BikerProfileController::class, 'edit'])->name('biker.profile');
    Route::patch('profile', [BikerProfileController::class, 'update'])->middleware('throttle:route-20')->name('biker.profile.update');
    Route::put('profile/password', [BikerProfileController::class, 'updatePassword'])->middleware('throttle:route-6')->name('biker.profile.password');
    Route::post('profile/photo', [BikerProfileController::class, 'updatePhoto'])->middleware('throttle:route-10')->name('biker.profile.photo');
    Route::delete('profile/photo', [BikerProfileController::class, 'removePhoto'])->middleware('throttle:route-10')->name('biker.profile.photo.remove');

    // The rider's own submitted documents (view only). No rider id in the URL: it is always the signed-in rider's files.
    Route::get('documents/{type}', BikerDocumentController::class)->whereIn('type', array_keys(RiderDocuments::TYPES))->middleware('throttle:route-60')->name('biker.documents');

    // Restricted biker function: only bikers whose application an administrator has approved.
    Route::get('service-requests', BikerServiceRequestController::class)->middleware('biker.approved')->name('biker.service-requests');

    // Real-time dispatch (rider side). Accredited, active bikers only. All decisions are made by the server.
    // Support Center for riders: complaints about passengers, support requests and incident reports (accredited riders only,
    // same as the trip history they pick the trip from).
    // Subscription / free trial: accredited riders only. An expired rider stays accredited, so this page stays open for renewal.
    Route::get('subscription', [BikerSubscriptionController::class, 'index'])->middleware('biker.approved')->name('biker.subscription');
    Route::post('subscription/payments', [BikerSubscriptionController::class, 'store'])->middleware(['biker.approved', 'throttle:route-10'])->name('biker.subscription.pay');

    Route::get('complaints', [BikerComplaintController::class, 'index'])->middleware('biker.approved')->name('biker.complaints');
    Route::post('complaints', [BikerComplaintController::class, 'store'])->middleware(['biker.approved', 'throttle:route-10'])->name('biker.complaints.store');

    Route::middleware('biker.approved')->prefix('dispatch')->name('biker.dispatch.')->group(function () {
        Route::get('/', [RiderDispatchController::class, 'index'])->name('index');
        Route::get('state', [RiderDispatchController::class, 'state'])->middleware('throttle:route-90')->name('state');
        Route::post('location', [RiderDispatchController::class, 'location'])->middleware('throttle:route-30')->name('location');
        Route::post('online', [RiderDispatchController::class, 'online'])->middleware('throttle:route-20')->name('online');
        Route::post('offline', [RiderDispatchController::class, 'offline'])->middleware('throttle:route-20')->name('offline');
        Route::post('offers/{offer}/accept', [RiderDispatchController::class, 'accept'])->whereNumber('offer')->middleware('throttle:route-30')->name('offers.accept');
        Route::post('offers/{offer}/decline', [RiderDispatchController::class, 'decline'])->whereNumber('offer')->middleware('throttle:route-30')->name('offers.decline');
        Route::get('bookings/{booking}/route', [RiderDispatchController::class, 'route'])->middleware('throttle:route-30')->name('bookings.route');
        Route::post('bookings/{booking}/cancel', [RiderDispatchController::class, 'cancel'])->middleware('throttle:route-10')->name('bookings.cancel');
        Route::post('bookings/{booking}/arrived', [RiderDispatchController::class, 'arrived'])->middleware('throttle:route-20')->name('bookings.arrived');
        Route::post('bookings/{booking}/start', [RiderDispatchController::class, 'start'])->middleware('throttle:route-20')->name('bookings.start');
        Route::post('bookings/{booking}/complete', [RiderDispatchController::class, 'complete'])->middleware('throttle:route-20')->name('bookings.complete');
        Route::post('bookings/{booking}/rate', [RiderDispatchController::class, 'rate'])->middleware('throttle:route-10')->name('bookings.rate');

        // Trip chat with the passenger (same controller as the passenger side; only the assigned rider can open it). Rate limiting is done inside the controller.
        Route::get('bookings/{booking}/chat', [TripChatController::class, 'index'])->name('bookings.chat');
        Route::post('bookings/{booking}/chat', [TripChatController::class, 'store'])->name('bookings.chat.store');

        // MigoWeather Alert (rider side): mark a road as flooded / impassable and answer other riders' reports. New reports are always
        // "unconfirmed" until staff or enough different riders confirm them (App\Services\Weather\MigoWeatherAlertService).
        Route::get('road-reports', [RiderRoadReportController::class, 'index'])->middleware('throttle:route-60')->name('road-reports.index');
        Route::post('road-reports', [RiderRoadReportController::class, 'store'])->name('road-reports.store');
        Route::post('road-reports/{report}/answer', [RiderRoadReportController::class, 'answer'])->whereNumber('report')->name('road-reports.answer');

        // Rider SOS: alerts Support Staff with the trip and location (App\Services\Dispatch\SosService). Only while I have the
        // trip; scoped to my own booking. The passenger is never told. Rate limiting is done inside the controller.
        Route::get('bookings/{booking}/sos', [RiderSosController::class, 'current'])->name('bookings.sos');
        Route::post('bookings/{booking}/sos', [RiderSosController::class, 'store'])->name('bookings.sos.store');
        Route::post('bookings/{booking}/sos/cancel', [RiderSosController::class, 'cancel'])->name('bookings.sos.cancel');
    });
});

// Admin portal (Laravel session auth + MySQL). Every /admin page requires an active administrator.
Route::middleware(['auth', EnsureActiveAdmin::class])->prefix('admin')->group(function () {
    Route::get('dashboard', AdminDashboardController::class)->middleware('admin.area:dashboard')->name('admin.dashboard');
    Route::get('support/dashboard', SupportDashboardController::class)->middleware('admin.area:support_dashboard')->name('admin.support.dashboard');

    // My Profile: every active staff account (Administrator, Operations Admin, Support Staff) can change their own
    // password and profile photo. No area middleware: it is always the signed-in staff member's own account.
    Route::get('profile', [AdminProfileController::class, 'edit'])->name('admin.profile');
    Route::put('profile/password', [AdminProfileController::class, 'updatePassword'])->middleware('throttle:route-6')->name('admin.profile.password');
    Route::post('profile/photo', [AdminProfileController::class, 'updatePhoto'])->middleware('throttle:route-10')->name('admin.profile.photo');
    Route::delete('profile/photo', [AdminProfileController::class, 'removePhoto'])->middleware('throttle:route-10')->name('admin.profile.photo.remove');

    // Rider Management (administrator-facing label for the existing biker records).
    Route::prefix('riders')->middleware('admin.area:riders')->name('admin.riders.')->group(function () {
        Route::get('/', [RiderManagementController::class, 'index'])->name('index');
        Route::get('{rider}', [RiderManagementController::class, 'show'])->name('show');
        Route::get('{rider}/documents/{type}', [RiderManagementController::class, 'document'])->name('document');
        Route::post('{rider}/approve', [RiderManagementController::class, 'approve'])->name('approve');
        Route::post('{rider}/reject', [RiderManagementController::class, 'reject'])->name('reject');
        Route::post('{rider}/suspend', [RiderManagementController::class, 'suspend'])->name('suspend');
        Route::post('{rider}/reactivate', [RiderManagementController::class, 'reactivate'])->name('reactivate');

        // Accreditation workflow: documents (in person) -> orientation -> motorcycle inspection -> final accreditation.
        Route::prefix('{rider}/accreditation')->name('accreditation.')->group(function () {
            Route::get('/', [RiderAccreditationController::class, 'show'])->name('show');
            Route::post('documents', [RiderAccreditationController::class, 'verifyDocuments'])->name('documents');
            Route::get('orientation-capacity', [RiderAccreditationController::class, 'orientationCapacity'])->middleware('throttle:route-60')->name('orientation.capacity');
            Route::post('orientation', [RiderAccreditationController::class, 'scheduleOrientation'])->name('orientation.schedule');
            Route::post('orientation/{orientation}/result', [RiderAccreditationController::class, 'orientationResult'])->name('orientation.result');
            Route::post('inspection', [RiderAccreditationController::class, 'recordInspection'])->name('inspection');
            Route::post('grant', [RiderAccreditationController::class, 'grant'])->name('grant');
            Route::post('revoke', [RiderAccreditationController::class, 'revoke'])->name('revoke');
            Route::post('remarks', [RiderAccreditationController::class, 'remarks'])->name('remarks');
        });
    });

    // Passenger Management: Administrator and Support Staff can read; only the Administrator can change a status.
    Route::prefix('passengers')->middleware('admin.area:passengers')->name('admin.passengers.')->group(function () {
        Route::get('/', [PassengerManagementController::class, 'index'])->name('index');
        Route::get('{passenger}', [PassengerManagementController::class, 'show'])->name('show');
        Route::middleware(['admin.area:passengers_manage', 'throttle:route-20'])->group(function () {
            Route::post('{passenger}/suspend', [PassengerManagementController::class, 'suspend'])->name('suspend');
            Route::post('{passenger}/deactivate', [PassengerManagementController::class, 'deactivate'])->name('deactivate');
            Route::post('{passenger}/reactivate', [PassengerManagementController::class, 'reactivate'])->name('reactivate');
        });
    });

    // Live SOS list for the staff alarm and the dashboard panel (Administrator and Support Staff).
    Route::get('sos/feed', SosFeedController::class)->middleware('admin.area:support')->name('admin.sos.feed');

    // Support Center: complaints, support requests and incident reports in one inbox (the "support" area:
    // Administrator and Support Staff). The /admin/complaints URLs stay; tickets and incidents are types, not modules.
    Route::prefix('complaints')->middleware('admin.area:support')->name('admin.complaints.')->group(function () {
        Route::get('/', [ComplaintManagementController::class, 'index'])->name('index');
        Route::get('{complaint}', [ComplaintManagementController::class, 'show'])->name('show');
        Route::middleware('throttle:route-30')->group(function () {
            Route::post('{complaint}/investigate', [ComplaintManagementController::class, 'investigate'])->name('investigate');
            Route::post('{complaint}/resolve', [ComplaintManagementController::class, 'resolve'])->name('resolve');
            Route::post('{complaint}/reject', [ComplaintManagementController::class, 'reject'])->name('reject');
        });
    });

    // Booking Management = live dispatch monitor. Admins can watch everything and cancel / restart a search, but they
    // can never assign a rider: assignment only happens when a rider accepts (DispatchService::accept).
    Route::prefix('bookings')->middleware('admin.area:bookings')->name('admin.bookings.')->group(function () {
        Route::get('/', [DispatchMonitorController::class, 'index'])->name('index');
        Route::get('live', [DispatchMonitorController::class, 'live'])->middleware('throttle:route-90')->name('live');
        Route::get('{booking}/history', [DispatchMonitorController::class, 'history'])->middleware('throttle:route-60')->name('history');
        Route::post('{booking}/cancel', [DispatchMonitorController::class, 'cancel'])->middleware('throttle:route-20')->name('cancel');
        Route::post('{booking}/retry', [DispatchMonitorController::class, 'retry'])->middleware('throttle:route-20')->name('retry');
    });

    // MigoWeather Alert for staff: post verified advisories, verify / close rider road reports, manage safer pickup points.
    Route::prefix('weather')->middleware('admin.area:weather')->name('admin.weather.')->group(function () {
        Route::get('/', [WeatherAlertController::class, 'index'])->name('index');
        Route::middleware('throttle:route-30')->group(function () {
            Route::post('advisories', [WeatherAlertController::class, 'storeAdvisory'])->name('advisories.store');
            Route::post('advisories/{advisory}/cancel', [WeatherAlertController::class, 'cancelAdvisory'])->whereNumber('advisory')->name('advisories.cancel');
            Route::post('reports/{report}/verify', [WeatherAlertController::class, 'verifyReport'])->whereNumber('report')->name('reports.verify');
            Route::post('reports/{report}/close', [WeatherAlertController::class, 'closeReport'])->whereNumber('report')->name('reports.close');
            Route::post('pickups', [WeatherAlertController::class, 'storePickup'])->name('pickups.store');
            Route::post('pickups/{pickup}/toggle', [WeatherAlertController::class, 'togglePickup'])->whereNumber('pickup')->name('pickups.toggle');
        });
    });

    // Staff Accounts: only the Administrator, and only for Operations Admin and Support Staff accounts.
    Route::prefix('staff')->middleware('admin.area:staff')->name('admin.staff.')->group(function () {
        Route::get('/', [StaffAccountController::class, 'index'])->name('index');
        Route::post('/', [StaffAccountController::class, 'store'])->middleware('throttle:route-20')->name('store');
        Route::post('{staff}/suspend', [StaffAccountController::class, 'suspend'])->middleware('throttle:route-20')->name('suspend');
        Route::post('{staff}/reactivate', [StaffAccountController::class, 'reactivate'])->middleware('throttle:route-20')->name('reactivate');
        Route::post('{staff}/invite', [StaffAccountController::class, 'invite'])->middleware('throttle:route-10')->name('invite');
    });

    // Admin Settings = dispatch settings (Administrator only; only a super administrator can change them).
    Route::get('settings', [DispatchSettingsController::class, 'edit'])->middleware('admin.area:settings')->name('admin.settings');
    Route::put('settings', [DispatchSettingsController::class, 'update'])->middleware(['admin.area:settings', 'throttle:route-20'])->name('admin.settings.update');

    // Reports and Analytics: Administrator only (the "reports" area).
    Route::get('reports', [ReportController::class, 'index'])
        ->middleware(['admin.area:reports', 'throttle:route-60'])
        ->name('admin.reports');

    // Notifications: the admin feed (rows with no user_id), limited to the types the staff role can act on.
    Route::prefix('notifications')->middleware('admin.area:notifications')->name('admin.notifications.')->group(function () {
        Route::get('/', [NotificationController::class, 'index'])->name('index');
        Route::middleware('throttle:route-60')->group(function () {
            Route::post('read-all', [NotificationController::class, 'readAll'])->name('read-all');
            Route::post('{id}/open', [NotificationController::class, 'open'])->name('open');
            Route::post('{id}/read', [NotificationController::class, 'read'])->name('read');
            Route::post('{id}/unread', [NotificationController::class, 'unread'])->name('unread');
        });
    });

    // Subscription Management. Read: "subscriptions" area; plans: "subscriptions_manage" (Administrator).
    // Payments are confirmed by the PayMongo webhook, so admins can only view them. Enforced here, not in React.
    Route::prefix('subscriptions')->middleware('admin.area:subscriptions')->name('admin.subscriptions.')->group(function () {
        $c = SubscriptionManagementController::class;
        Route::get('/', [$c, 'index'])->name('index');
        Route::middleware(['admin.area:subscriptions_manage', 'throttle:route-20'])->group(function () use ($c) {
            Route::post('plans', [$c, 'storePlan'])->name('plans.store');
            Route::put('plans/{plan}', [$c, 'updatePlan'])->whereNumber('plan')->name('plans.update');
            Route::post('plans/{plan}/toggle', [$c, 'togglePlan'])->whereNumber('plan')->name('plans.toggle');
        });
    });
});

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
