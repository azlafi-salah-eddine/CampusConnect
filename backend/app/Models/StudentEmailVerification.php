<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StudentEmailVerification extends Model
{
    protected $table = 'STUDENT_EMAIL_VERIFICATION';

    protected $primaryKey = 'id_utilisateur';

    public $incrementing = false;

    public $timestamps = false;

    protected $guarded = [];

    protected $hidden = ['otp_hash'];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'sent_at' => 'datetime', 'verified_at' => 'datetime'];
    }
}
