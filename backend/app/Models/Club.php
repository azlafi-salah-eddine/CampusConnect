<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Club extends Model
{
    protected $table = 'CLUB';

    protected $primaryKey = 'id_club';

    public $timestamps = false;

    protected $fillable = [
        'nom',
        'description',
        'logo',
        'date_creation',
        'statut',
        'id_administrateur_createur',
    ];

    protected function casts(): array
    {
        return [
            'date_creation' => 'datetime',
        ];
    }

    /**
     * URL publique et versionnée du logo (route Laravel, sans symlink).
     */
    public function getLogoUrlAttribute(): ?string
    {
        if (! $this->logo) {
            return null;
        }

        return url('/clubs/'.$this->id_club.'/logo?v='.substr(sha1($this->logo), 0, 10));
    }

    public function administrateurCreateur(): BelongsTo
    {
        return $this->belongsTo(Administrateur::class, 'id_administrateur_createur', 'id_utilisateur');
    }

    public function adhesions(): HasMany
    {
        return $this->hasMany(Adhesion::class, 'id_club', 'id_club');
    }

    public function evenements(): HasMany
    {
        return $this->hasMany(Evenement::class, 'id_club', 'id_club');
    }

    public function membres(): HasMany
    {
        return $this->hasMany(Adhesion::class, 'id_club', 'id_club')
            ->where('statut', 'acceptee');
    }

    public function demandesEnAttente(): HasMany
    {
        return $this->hasMany(Adhesion::class, 'id_club', 'id_club')
            ->where('statut', 'en_attente');
    }

    public function designations(): HasMany
    {
        return $this->hasMany(DesignationResponsable::class, 'id_club', 'id_club');
    }

    public function responsableActif(): HasOne
    {
        return $this->hasOne(DesignationResponsable::class, 'id_club', 'id_club')
            ->where('statut', 'active');
    }

    public function isActif(): bool
    {
        return $this->statut === 'actif';
    }
}
