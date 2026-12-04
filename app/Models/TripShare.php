<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A live-tracking link a passenger shared for one booking (table `trip_shares`).
 * It is "active" until the passenger stops it or it passes expires_at. Whether the TRIP is still running is
 * checked separately, live, from the booking's status (see App\Services\Dispatch\TripShareService).
 */
class TripShare extends Model
{
    protected $fillable = ['booking_id', 'created_by_user_id', 'token', 'expires_at', 'revoked_at', 'last_viewed_at', 'view_count'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'revoked_at' => 'datetime', 'last_viewed_at' => 'datetime', 'view_count' => 'integer'];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    /** Not stopped by the passenger and not past its expiry. */
    public function scopeActive(Builder $query): Builder
    {
        return $query->whereNull('revoked_at')->where('expires_at', '>', now());
    }
}
