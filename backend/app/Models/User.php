<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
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
