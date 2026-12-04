<?php

namespace App\Http\Middleware;

use App\Http\Controllers\Admin\NotificationController;
use App\Models\AdminProfile;
use App\Models\RiderSubscription;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Services\Subscriptions\SubscriptionService;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user,
            ],
            // Where the signed-in user's dashboard is (decided server-side from users.role); null for guests.
            'dashboardUrl' => fn () => $user?->dashboardPath(),
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'currentTeam' => fn () => $user?->currentTeam ? $user->toUserTeam($user->currentTeam) : null,
            'teams' => fn () => $user?->toUserTeams(includeCurrent: true) ?? [],
            // Admin portal: signed-in administrator + notification bell data
            'admin' => fn () => ($p = $user?->adminProfile) ? ['full_name' => $p->full_name, 'email' => $p->email, 'role' => $p->role, 'role_label' => $p->roleLabel(), 'areas' => $p->areas(), 'avatar_url' => $p->avatarUrl()] : null,
            // Rider sidebar / dashboard: the plan the rider currently has (paid first, then free trial). Null for non-riders.
            'bikerSubscription' => fn () => $this->bikerSubscription($user),
            // Rider sidebar: URL of the photo the rider shows (avatar, else registration selfie). Null for non-riders / no photo.
            // Customer sidebar: the photo the customer chose. Null for non-customers / no photo.
            'customerAvatar' => fn () => ($p = $user?->passenger?->avatar_path) ? '/storage/'.ltrim($p, '/') : null,
            // Rider sidebar header: which vehicle the rider drives ("two_wheel" or "four_wheel"). Null for non-riders.
            'bikerVehicle' => fn () => $user?->rider?->vehicle_type?->value,
            'bikerAvatar' => fn () => ($p = $user?->rider?->displayPhotoPath()) ? '/storage/'.ltrim($p, '/') : null,
            'adminNotifications' => fn () => $user?->adminProfile ? $this->adminNotifications($user->adminProfile) : null,
        ];
    }

    /** @return array{required: bool, kind: string|null, plan: string|null, color?: string|null, starts_at: string|null, expires_at: string|null}|null */
    private function bikerSubscription(?User $user): ?array
    {
        $rider = $user?->rider;
        if (! $rider) {
            return null;
        }

        try {
            $now = now();
            $current = fn (string $type) => RiderSubscription::where('rider_id', $rider->id)
                ->where('subscription_type', $type)->effective($now)->orderByDesc('expires_at')->first();
            $sub = $current('paid') ?? $current('trial');

            return [
                'required' => app(SubscriptionService::class)->required(),
                'kind' => $sub?->subscription_type,
                'plan' => $sub ? ($sub->subscription_type === 'trial' ? 'Free Trial' : $sub->plan_name_snapshot) : null,
                'color' => $sub && $sub->subscription_type === 'paid' ? SubscriptionPlan::whereKey($sub->subscription_plan_id)->value('color') : null,
                'starts_at' => $sub?->starts_at?->toIso8601String(),
                'expires_at' => $sub?->expires_at?->toIso8601String(),
            ];
        } catch (\Throwable $e) {
            report($e);

            return null;
        }
    }

    /** @return array{unread: int, latest: mixed}|null  null when the notifications table is unavailable */
    private function adminNotifications(AdminProfile $admin): ?array
    {
        try {
            // Same feed as the Notifications page: only the types this staff role can act on.
            return [
                'unread' => NotificationController::feed($admin)->where('is_read', false)->count(),
                'latest' => NotificationController::feed($admin)->select('id', 'title', 'message', 'is_read', 'created_at')->orderByDesc('created_at')->limit(5)->get(),
            ];
        } catch (\Throwable) {
            return null;
        }
    }
}
