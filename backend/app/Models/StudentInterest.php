<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StudentInterest extends Model
{
    protected $table = 'STUDENT_INTEREST';

    public $timestamps = false;

    protected $fillable = ['id_utilisateur', 'interest'];
}
