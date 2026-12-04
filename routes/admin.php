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
use App\Http\Middleware\EnsureActiveAdmin;
use Illuminate\Support\Facades\Route;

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
