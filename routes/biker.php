<?php

use App\Http\Controllers\Biker\BikerAccreditationController;
use App\Http\Controllers\Biker\BikerComplaintController;
use App\Http\Controllers\Biker\BikerDashboardController;
use App\Http\Controllers\Biker\BikerDocumentController;
use App\Http\Controllers\Biker\BikerProfileController;
use App\Http\Controllers\Biker\BikerServiceRequestController;
use App\Http\Controllers\Biker\BikerSubscriptionController;
use App\Http\Controllers\Rider\RiderDispatchController;
use App\Http\Controllers\Rider\RiderRoadReportController;
use App\Http\Controllers\Rider\RiderSosController;
use App\Http\Controllers\Trip\TripChatController;
use App\Support\RiderDocuments;
use Illuminate\Support\Facades\Route;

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
