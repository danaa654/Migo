<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * In-app trip chat. One row = one message between the passenger and the assigned rider of ONE booking.
 * Messages are kept (not deleted when the trip ends) so Support Staff can read them when a complaint or
 * incident report is linked to the trip.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('trip_messages', function (Blueprint $t) {
            $t->id();
            $t->foreignUuid('booking_id')->constrained('bookings')->cascadeOnDelete();
            $t->string('sender_role', 12); // passenger | rider
            $t->unsignedBigInteger('sender_user_id')->nullable();
            $t->string('body', 500);
            $t->boolean('is_quick_reply')->default(false);
            $t->timestamp('read_at')->nullable(); // when the OTHER side opened it
            $t->timestamps();
            $t->index(['booking_id', 'id']);
            $t->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('trip_messages');
    }
};
