<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Live trip sharing. One row = one tracking link a passenger created for one booking.
 * The random `token` in the link is the only credential, so it is long, unique and never guessable.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('trip_shares', function (Blueprint $t) {
            $t->id();
            $t->foreignUuid('booking_id')->constrained('bookings')->cascadeOnDelete();
            $t->unsignedBigInteger('created_by_user_id')->nullable();
            $t->string('token', 64)->unique();
            $t->timestamp('expires_at');
            $t->timestamp('revoked_at')->nullable(); // set when the passenger presses "Stop sharing"
            $t->timestamp('last_viewed_at')->nullable();
            $t->unsignedInteger('view_count')->default(0);
            $t->timestamps();
            $t->index(['booking_id', 'revoked_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('trip_shares');
    }
};
