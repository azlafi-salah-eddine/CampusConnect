<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Demande d'inscription d'un organisateur, examinée par un administrateur.
 * Conservée hors de UTILISATEUR jusqu'à l'acceptation explicite.
 */
class OrganizerRegistrationRequest extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_APPROVED = 'approved';

    public const STATUS_REJECTED = 'rejected';

    protected $table = 'ORGANIZER_REGISTRATION_REQUEST';

    protected $guarded = [];

    protected $hidden = ['mot_de_passe'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'decided_at' => 'datetime',
        ];
    }

    public function decideur(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by', 'id_utilisateur');
    }

    public function isPending(): bool
    {
        return $this->statut === self::STATUS_PENDING;
    }

    public function getNomCompletAttribute(): string
    {
        return trim($this->prenom.' '.$this->nom);
    }
}
