<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrganizerActivation extends Model
{
    protected $table = 'ORGANIZER_ACTIVATION';

    protected $primaryKey = 'id_utilisateur';

    public $incrementing = false;

    public $timestamps = false;

    protected $guarded = [];

    protected $hidden = ['token_hash'];

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'sent_at' => 'datetime',
            'activated_at' => 'datetime',
        ];
    }

    public function isPending(): bool
    {
        return $this->activated_at === null;
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }
}
