<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SOS button (passenger AND rider).
 *  - passengers: one saved emergency contact (name + phone in E.164) and the time the passenger agreed that Migo may
 *    share their trip link with that person;
 *  - sos_alerts: one row per SOS press, tied to the booking and to the incident report (complaints row) that Support
 *    Staff handle. initiator says who pressed it (passenger | rider). The contact is copied onto the alert, so changing
 *    the profile later never alters the evidence. passenger_id is optional so a rider SOS is still saved if the booking
 *    has no passenger row.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('passengers', function (Blueprint $t) {
            $t->string('emergency_contact_name', 80)->nullable();
            $t->string('emergency_contact_phone', 20)->nullable();
            $t->timestamp('emergency_contact_consent_at')->nullable();
        });

        Schema::create('sos_alerts', function (Blueprint $t) {
            $t->id();
            $t->string('initiator', 10)->default('passenger');   // passenger | rider
            $t->foreignUuid('booking_id')->constrained('bookings')->cascadeOnDelete();
            $t->foreignUuid('passenger_id')->nullable()->constrained('passengers')->cascadeOnDelete();
            $t->foreignUuid('rider_id')->nullable()->constrained('riders')->nullOnDelete(); // the rider on the trip (or who pressed it)
            $t->foreignUuid('complaint_id')->nullable()->constrained('complaints')->nullOnDelete();
            $t->foreignId('trip_share_id')->nullable()->constrained('trip_shares')->nullOnDelete();
            $t->boolean('share_started_by_sos')->default(false); // true: the SOS created the tracking link (a false alarm stops it again)
            $t->decimal('latitude', 10, 7)->nullable();
            $t->decimal('longitude', 10, 7)->nullable();
            $t->unsignedInteger('accuracy_m')->nullable();
            $t->string('location_source', 12)->default('none'); // passenger (their phone) | rider_phone (the rider's phone) | rider (rider's last GPS) | pickup | none
            $t->string('contact_name', 80)->nullable();
            $t->string('contact_phone', 20)->nullable();
            $t->string('status', 12)->default('active');         // active | cancelled (false alarm)
            $t->timestamp('cancelled_at')->nullable();
            $t->timestamps();
            $t->index(['booking_id', 'status']);
            $t->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sos_alerts');
        Schema::table('passengers', function (Blueprint $t) {
            $t->dropColumn(['emergency_contact_name', 'emergency_contact_phone', 'emergency_contact_consent_at']);
        });
    }
};
