<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * MIGO UlanAlert (weather-aware ride planning).
 *  - weather_advisories:       advisories typed in by staff from an official source (PAGASA, LGU, NDRRMC). Staff-posted = verified.
 *  - road_reports:             a rider marks a road as flooded / impassable. Starts "unconfirmed"; becomes verified when staff
 *                              confirm it or enough different riders confirm it. Always expires.
 *  - road_report_confirmations: one row per rider who answered "still flooded" or "passable now" on someone's report.
 *  - safe_pickup_points:       staff-curated meeting spots on higher / drier ground (mall entrances, gas stations, schools...).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('weather_advisories', function (Blueprint $t) {
            $t->id();
            $t->foreignUuid('admin_id')->nullable()->constrained('admin_profiles')->nullOnDelete();
            $t->string('source', 20);                       // PAGASA | LGU | NDRRMC | OTHER
            $t->string('level', 10)->default('info');       // info | yellow | orange | red
            $t->string('title', 120);
            $t->text('message');
            $t->string('area_name', 120)->nullable();
            $t->decimal('latitude', 10, 7)->nullable();     // NULL lat/lng = applies to the whole service area
            $t->decimal('longitude', 10, 7)->nullable();
            $t->decimal('radius_km', 6, 2)->nullable();
            $t->string('source_url', 255)->nullable();
            $t->timestamp('starts_at')->useCurrent();
            $t->timestamp('expires_at');
            $t->timestamp('cancelled_at')->nullable();
            $t->timestamps();
            $t->index(['expires_at', 'cancelled_at']);
        });

        Schema::create('road_reports', function (Blueprint $t) {
            $t->id();
            $t->foreignUuid('rider_id')->nullable()->constrained('riders')->nullOnDelete();
            $t->string('kind', 12);                         // flooded | impassable
            $t->decimal('latitude', 10, 7);
            $t->decimal('longitude', 10, 7);
            $t->unsignedSmallInteger('radius_m')->default(150);
            $t->string('road_name', 120)->nullable();
            $t->string('note', 200)->nullable();
            $t->string('status', 12)->default('unconfirmed'); // unconfirmed | verified | dismissed | cleared | expired
            $t->string('verified_by', 10)->nullable();        // staff | community
            $t->foreignUuid('verified_admin_id')->nullable()->constrained('admin_profiles')->nullOnDelete();
            $t->timestamp('verified_at')->nullable();
            $t->timestamp('closed_at')->nullable();           // dismissed / cleared / expired
            $t->timestamp('expires_at');
            $t->timestamps();
            $t->index(['status', 'expires_at']);
            $t->index(['latitude', 'longitude']);
        });

        Schema::create('road_report_confirmations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('road_report_id')->constrained('road_reports')->cascadeOnDelete();
            $t->foreignUuid('rider_id')->constrained('riders')->cascadeOnDelete();
            $t->boolean('still_blocked')->default(true);     // false = "it is passable now"
            $t->timestamps();
            $t->unique(['road_report_id', 'rider_id']);
        });

        Schema::create('safe_pickup_points', function (Blueprint $t) {
            $t->id();
            $t->string('name', 120);
            $t->string('note', 200)->nullable();
            $t->decimal('latitude', 10, 7);
            $t->decimal('longitude', 10, 7);
            $t->boolean('is_active')->default(true);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('safe_pickup_points');
        Schema::dropIfExists('road_report_confirmations');
        Schema::dropIfExists('road_reports');
        Schema::dropIfExists('weather_advisories');
    }
};
