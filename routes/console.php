<?php

use App\Models\TeamInvitation;
use App\Models\Complaint;
use App\Models\TripMessage;
use App\Models\TripShare;
use App\Services\Complaints\ComplaintPenaltyService;
use Illuminate\Support\Facades\Schedule;

Schedule::call(function () {
    TeamInvitation::query()
        ->whereNotNull('expires_at')
        ->where('expires_at', '<', now())
        ->delete();
})->daily()->description('Delete expired team invitations');

// Real-time dispatch: expire stale ride offers, widen the rider search radius, offer to newly eligible riders
// and time out unmatched bookings. Runs every 5 seconds (keep `php artisan schedule:work` running locally).
Schedule::command('dispatch:tick')
    ->everyFiveSeconds()
    ->withoutOverlapping()
    ->runInBackground()
    ->description('Dispatch tick: offer expiry, search expansion, no-rider timeout');

// Lift timed suspensions that came from an upheld complaint once their end date has passed.
Schedule::call(fn () => app(ComplaintPenaltyService::class)->liftExpiredSuspensions())
    ->everyFiveMinutes()
    ->name('complaints:lift-suspensions')
    ->withoutOverlapping()
    ->description('Lift ended complaint suspensions');

// Subscriptions: start queued renewals, mark ended trials / subscriptions as expired, send reminders (once each).
// Booking access itself is checked live from the timestamps, so this only drives status labels and notifications.
Schedule::command('subscriptions:tick')
    ->everyFiveMinutes()
    ->withoutOverlapping()
    ->description('Subscription expiry and reminders');

// Trip sharing: a tracking link is only useful during a trip, so links older than 30 days are deleted.
// (Whether a link still works is checked live from the trip itself; this only keeps the table small and tidy.)
Schedule::call(fn () => TripShare::query()->where('created_at', '<', now()->subDays(30))->delete())
    ->daily()
    ->name('trip-shares:prune')
    ->description('Delete old trip-sharing links');

// Trip chat: messages older than 90 days are deleted to keep the table small, EXCEPT chats of trips that a complaint or
// incident report is linked to (Support Staff may still need them as evidence).
Schedule::call(fn () => TripMessage::query()
    ->where('created_at', '<', now()->subDays(90))
    ->whereNotIn('booking_id', Complaint::query()->whereNotNull('booking_id')->select('booking_id'))
    ->delete())
    ->daily()
    ->name('trip-chat:prune')
    ->description('Delete old trip chat messages');

// MigoWeather Alert: expire old road reports and tell passengers / assigned riders when weather or a verified flood may slow their trip.
Schedule::command('migoweather:tick')
    ->everyFiveMinutes()
    ->withoutOverlapping()
    ->description('MigoWeather Alert: report expiry and ETA weather notices');
