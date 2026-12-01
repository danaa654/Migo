<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One rider's answer on a road report: still blocked (true) or passable now (false). */
class RoadReportConfirmation extends Model
{
    protected $fillable = ['road_report_id', 'rider_id', 'still_blocked'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['still_blocked' => 'boolean'];
    }
}
