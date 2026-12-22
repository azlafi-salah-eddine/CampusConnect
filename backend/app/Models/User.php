<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $table = 'UTILISATEUR';

    protected $primaryKey = 'id_utilisateur';

    public $timestamps = false;

    /**
     * Colonne de mot de passe du schéma existant.
     */
    protected $authPasswordName = 'mot_de_passe';

    protected $fillable = [
        'role',
        'nom',
        'prenom',
        'email',
        'mot_de_passe',
        'telephone',
        'photo_profil',
        'date_creation',
        'statut',
    ];

    protected $hidden = [
        'mot_de_passe',
        'telephone',
    ];

    protected function casts(): array
    {
        return [
            'mot_de_passe' => 'hashed',
            'date_creation' => 'datetime',
        ];
    }

    public function etudiant(): HasOne
    {
        return $this->hasOne(Etudiant::class, 'id_utilisateur', 'id_utilisateur');
    }

    public function evenementsCrees(): HasMany
    {
        return $this->hasMany(Evenement::class, 'id_createur', 'id_utilisateur');
    }

    public function inscriptions(): HasMany
    {
        return $this->hasMany(Inscription::class, 'id_etudiant', 'id_utilisateur');
    }

    public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class, 'id_utilisateur', 'id_utilisateur');
    }

    public function messagesEnvoyes(): HasMany
    {
        return $this->hasMany(Message::class, 'id_expediteur', 'id_utilisateur');
    }

    public function messagesRecus(): HasMany
    {
        return $this->hasMany(Message::class, 'id_destinataire', 'id_utilisateur');
    }

    public function notificationsEduLink(): HasMany
    {
        return $this->hasMany(Notification::class, 'id_destinataire', 'id_utilisateur');
    }

    public function organisateur(): HasOne
    {
        return $this->hasOne(Organisateur::class, 'id_utilisateur', 'id_utilisateur');
    }

    public function administrateur(): HasOne
    {
        return $this->hasOne(Administrateur::class, 'id_utilisateur', 'id_utilisateur');
    }

    public function isEtudiant(): bool
    {
        return $this->role === 'etudiant';
    }

    public function isOrganisateur(): bool
    {
        return $this->role === 'organisateur';
    }

    public function isAdministrateur(): bool
    {
        return $this->role === 'administrateur';
    }

    public function isActif(): bool
    {
        return $this->statut === 'actif';
    }

    public function scopeMessageContactsFor(Builder $query, User $user): Builder
    {
        return $query->where('statut', 'actif')->whereKeyNot($user->getKey())
            ->whereIn('role', $user->isEtudiant() ? ['organisateur'] : ['etudiant', 'organisateur'])
            ->whereDoesntHave('organizerActivation', fn (Builder $activation) => $activation->whereNull('activated_at'));
    }

    public function emailVerification(): HasOne
    {
        return $this->hasOne(StudentEmailVerification::class, 'id_utilisateur', 'id_utilisateur');
    }

    public function organizerActivation(): HasOne
    {
        return $this->hasOne(OrganizerActivation::class, 'id_utilisateur', 'id_utilisateur');
    }

    public function passwordResetOtp(): HasOne
    {
        return $this->hasOne(PasswordResetOtp::class, 'id_utilisateur', 'id_utilisateur');
    }

    public function needsEmailVerification(): bool
    {
        if (! $this->exists || ! $this->isEtudiant()) {
            return false;
        }
        $verification = $this->emailVerification;

        // Accounts predating OTP retain their access; no fabricated verified timestamp.
        return $verification !== null && (! $verification->verified_at
            || $verification->email !== strtolower($this->email));
    }

    public function needsOrganizerActivation(): bool
    {
        if (! $this->exists || ! $this->isOrganisateur()) {
            return false;
        }

        $activation = $this->organizerActivation;

        // Les organisateurs historiques créés hors workflow restent accessibles.
        return $activation !== null && $activation->activated_at === null;
    }

    public function getNomCompletAttribute(): string
    {
        return trim($this->prenom.' '.$this->nom);
    }

    public function getPhotoUrlAttribute(): ?string
    {
        if (! $this->photo_profil) {
            return null;
        }

        if (str_starts_with($this->photo_profil, 'http://') || str_starts_with($this->photo_profil, 'https://')) {
            return $this->photo_profil;
        }

        return url($this->photo_profil);
    }
}
