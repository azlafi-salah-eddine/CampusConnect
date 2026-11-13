<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Adhesion extends Model
{
    public const STATUTS = ['en_attente', 'acceptee', 'refusee', 'quitte'];

    protected $table = 'ADHESION';

    protected $primaryKey = 'id_adhesion';

    public $timestamps = false;

    protected $fillable = [
        'date_demande',
        'date_decision',
        'date_depart',
        'statut',
        'id_etudiant',
        'id_club',
    ];

    protected function casts(): array
    {
        return [
            'date_demande' => 'datetime',
            'date_decision' => 'datetime',
            'date_depart' => 'datetime',
        ];
    }

    public function etudiant(): BelongsTo
    {
        return $this->belongsTo(Etudiant::class, 'id_etudiant', 'id_utilisateur');
    }

    public function club(): BelongsTo
    {
        return $this->belongsTo(Club::class, 'id_club', 'id_club');
    }
}
