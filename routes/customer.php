<?php

use App\Http\Controllers\Customer\CustomerBookingController;
use App\Http\Controllers\Customer\CustomerComplaintController;
use App\Http\Controllers\Customer\CustomerDashboardController;
use App\Http\Controllers\Customer\CustomerProfileController;
use App\Http\Controllers\Customer\CustomerSosController;
use App\Http\Controllers\Customer\CustomerTripShareController;
use App\Http\Controllers\CustomerAuth\CustomerPhoneController;
use App\Http\Controllers\Trip\TripChatController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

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
