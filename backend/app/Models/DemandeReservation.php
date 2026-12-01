<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DemandeReservation extends Model
{
    use HasFactory;

    protected $table = 'DEMANDE_RESERVATION';

    protected $primaryKey = 'id_demande_reservation';

    public $timestamps = false;

    protected $fillable = [
        'date_debut',
        'date_fin',
        'quantite',
        'statut',
        'date_decision',
        'id_utilisateur',
        'id_materiel',
        'id_administrateur_decision',
        'id_reservation',
    ];

    protected function casts(): array
    {
        return [
            'date_demande' => 'datetime',
            'date_debut' => 'datetime',
            'date_fin' => 'datetime',
            'date_decision' => 'datetime',
            'quantite' => 'integer',
        ];
    }

    public function materiel(): BelongsTo
    {
        return $this->belongsTo(Materiel::class, 'id_materiel', 'id_materiel');
    }

    public function utilisateur(): BelongsTo
    {
        return $this->belongsTo(User::class, 'id_utilisateur', 'id_utilisateur');
    }

    public function administrateurDecision(): BelongsTo
    {
        return $this->belongsTo(Administrateur::class, 'id_administrateur_decision', 'id_utilisateur');
    }

    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class, 'id_reservation', 'id_reservation');
    }
}
