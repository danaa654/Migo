<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One press of the SOS button (table `sos_alerts`), by the passenger or by the rider (initiator). status: active | cancelled (the passenger said it was a
 * false alarm). Whether Support Staff have handled it is read from the linked incident report (complaints row).
 */
class SosAlert extends Model
{
    protected $fillable = ['booking_id', 'initiator', 'passenger_id', 'rider_id', 'complaint_id', 'trip_share_id', 'share_started_by_sos', 'latitude', 'longitude',
        'accuracy_m', 'location_source', 'contact_name', 'contact_phone', 'status', 'cancelled_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['share_started_by_sos' => 'boolean', 'latitude' => 'float', 'longitude' => 'float', 'accuracy_m' => 'integer', 'cancelled_at' => 'datetime'];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function passenger(): BelongsTo
    {
        return $this->belongsTo(Passenger::class);
    }
}
