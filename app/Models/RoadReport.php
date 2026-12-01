<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A rider's report that a road is flooded or impassable (table `road_reports`).
 * status: unconfirmed (default) | verified (staff or community) | dismissed | cleared | expired.
 * Only unconfirmed / verified, and not yet expired, count as ACTIVE.
 */
class RoadReport extends Model
{
    public const KINDS = ['flooded', 'impassable'];

    public const ACTIVE = ['unconfirmed', 'verified'];

    protected $fillable = ['rider_id', 'kind', 'latitude', 'longitude', 'radius_m', 'road_name', 'note', 'status', 'verified_by', 'verified_admin_id', 'verified_at', 'closed_at', 'expires_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['latitude' => 'float', 'longitude' => 'float', 'radius_m' => 'integer', 'verified_at' => 'datetime', 'closed_at' => 'datetime', 'expires_at' => 'datetime'];
    }

    public function scopeActive($q)
    {
        return $q->whereIn('status', self::ACTIVE)->where('expires_at', '>', now());
    }

    public function rider(): BelongsTo
    {
        return $this->belongsTo(Rider::class);
    }

    public function confirmations(): HasMany
    {
        return $this->hasMany(RoadReportConfirmation::class);
    }

    public function isVerified(): bool
    {
        return $this->status === 'verified';
    }
}
