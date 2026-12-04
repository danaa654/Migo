<?php

namespace App\Providers;

use App\Services\Sms\LogSmsSender;
use App\Services\Sms\SemaphoreSmsSender;
use App\Services\Sms\SmsSender;
use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use InvalidArgumentException;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // SMS_DRIVER picks how OTP texts are sent: "log" (local/dev) or "semaphore" (Philippines).
        $this->app->bind(SmsSender::class, fn () => match (config('sms.driver')) {
            'log' => new LogSmsSender,
            'semaphore' => new SemaphoreSmsSender(
                config('sms.semaphore.api_key'),
                config('sms.semaphore.sender_name'),
                (string) config('sms.semaphore.endpoint'),
            ),
            default => throw new InvalidArgumentException('Unknown SMS_DRIVER "'.config('sms.driver').'". Use "log" or "semaphore".'),
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->configureRouteRateLimits();

        // When APP_URL is https (e.g. a Cloudflare tunnel), generate https links for assets and routes.
        if (str_starts_with((string) config('app.url'), 'https://')) {
            URL::forceScheme('https');
        }
    }

    /**
     * Per-ROUTE rate limits, used in routes as throttle:route-10 (10 requests per minute for that route and that person).
     *
     * Why not throttle:10,1? Laravel's inline "throttle:N,1" counts every throttled request of the same signed-in user
     * in ONE shared counter across all routes. A page that polls (the ride page asks for updates every 3 seconds)
     * used that counter up, so small limits on buttons (rate, retry, arrive, start, complete, share) answered
     * "Too Many Attempts" after one click. These limiters key on the user (or IP when signed out) AND the route.
     */
    protected function configureRouteRateLimits(): void
    {
        foreach ([6, 10, 20, 30, 60, 90, 120] as $perMinute) {
            RateLimiter::for("route-{$perMinute}", fn (Request $request) => Limit::perMinute($perMinute)->by(
                ($request->user()?->getAuthIdentifier() ?? $request->ip()).'|'.($request->route()?->getName() ?? $request->route()?->uri() ?? $request->path()),
            ));
        }
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
