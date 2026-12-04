<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One chat message of a trip (table `trip_messages`). sender_role is "passenger" or "rider". */
class TripMessage extends Model
{
    protected $fillable = ['booking_id', 'sender_role', 'sender_user_id', 'body', 'is_quick_reply', 'read_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['is_quick_reply' => 'boolean', 'read_at' => 'datetime'];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }
}
