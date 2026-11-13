<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DesignationResponsable extends Model
{
    protected $table = 'DESIGNATION_RESPONSABLE';

    protected $primaryKey = 'id_designation';

    public $timestamps = false;

    protected $fillable = [
        'date_designation',
        'date_fin',
        'statut',
        'id_administrateur',
        'id_etudiant',
        'id_club',
    ];

    protected function casts(): array
    {
        return [
            'date_designation' => 'datetime',
            'date_fin' => 'datetime',
        ];
    }

    public function club(): BelongsTo
    {
        return $this->belongsTo(Club::class, 'id_club', 'id_club');
    }

    public function etudiant(): BelongsTo
    {
        return $this->belongsTo(Etudiant::class, 'id_etudiant', 'id_utilisateur');
    }

    public function administrateur(): BelongsTo
    {
        return $this->belongsTo(Administrateur::class, 'id_administrateur', 'id_utilisateur');
    }
}
