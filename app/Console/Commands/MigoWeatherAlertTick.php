<?php

namespace App\Console\Commands;

use App\Models\Booking;
use App\Services\Weather\MigoWeatherAlertService;
use Illuminate\Console\Command;

/**
 * Every 5 minutes (see routes/console.php): close road reports whose time is up, then tell passengers and assigned
 * riders of active trips when the weather or a verified flood is likely to slow their trip. Each person gets at most
 * one notice per trip every 30 minutes (config migoweather.eta.renotify_minutes).
 */
class MigoWeatherAlertTick extends Command
{
    protected $signature = 'migoweather:tick';

    protected $description = 'MigoWeather Alert: expire old road reports and send ETA weather notices for active trips';

    public function handle(MigoWeatherAlertService $migoWeather): int
    {
        $expired = $migoWeather->expireStale();
        $sent = 0;

        Booking::query()->whereIn('booking_status', Booking::ACTIVE)->whereNotNull('pickup_lat')->whereNotNull('pickup_lng')
            ->with(['passenger:id,user_id', 'rider:id,user_id'])
            ->chunkById(100, function ($bookings) use ($migoWeather, &$sent) {
                foreach ($bookings as $b) {
                    $sent += $migoWeather->notifyBooking($b) ? 1 : 0;
                }
            }, 'id');

        $this->info("MigoWeather Alert: {$expired} report(s) expired, {$sent} trip notice(s) sent.");

        return self::SUCCESS;
    }
}
