<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A staff-curated meeting spot on higher / drier ground, offered when the passenger's own pickup is affected. */
class SafePickupPoint extends Model
{
    protected $fillable = ['name', 'note', 'latitude', 'longitude', 'is_active'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['latitude' => 'float', 'longitude' => 'float', 'is_active' => 'boolean'];
    }
}
