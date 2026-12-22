<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Inscription temporaire en attente de vérification OTP.
 * Distincte de UTILISATEUR : aucun compte réel n'existe avant validation.
 */
class PendingRegistration extends Model
{
    public const ROLE_ETUDIANT = 'etudiant';

    public const ROLE_ORGANISATEUR = 'organisateur';

    protected $table = 'PENDING_REGISTRATION';

    protected $guarded = [];

    protected $hidden = ['otp_hash', 'mot_de_passe'];

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'sent_at' => 'datetime',
            'verified_at' => 'datetime',
            'consumed_at' => 'datetime',
        ];
    }

    public function isStudent(): bool
    {
        return $this->role === self::ROLE_ETUDIANT;
    }

    public function isOrganizer(): bool
    {
        return $this->role === self::ROLE_ORGANISATEUR;
    }

    public function getNomCompletAttribute(): string
    {
        return trim($this->prenom.' '.$this->nom);
    }
}
