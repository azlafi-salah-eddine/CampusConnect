<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Etudiant extends Model
{
    protected $table = 'ETUDIANT';

    protected $primaryKey = 'id_utilisateur';

    public $incrementing = false;

    protected $keyType = 'int';

    public $timestamps = false;

    protected $fillable = [
        'id_utilisateur',
        'CNE',
        'id_filiere',
        'filiere',
        'departement',
        'interests_completed_at',
    ];

    protected $with = ['filiereUniversitaire'];

    protected $hidden = ['CNE', 'departement', 'historique_partage_token', 'historique_partage_hash'];

    protected function casts(): array
    {
        return [
            'historique_partage_token' => 'encrypted',
            'interests_completed_at' => 'datetime',
        ];
    }

    public function interests(): HasMany
    {
        return $this->hasMany(StudentInterest::class, 'id_utilisateur', 'id_utilisateur');
    }

    public function filiereUniversitaire(): BelongsTo
    {
        return $this->belongsTo(Filiere::class, 'id_filiere', 'id_filiere');
    }

    public function getFiliereAttribute(?string $value): ?string
    {
        return $this->filiereUniversitaire?->nom ?? $value;
    }

    public function utilisateur(): BelongsTo
    {
        return $this->belongsTo(User::class, 'id_utilisateur', 'id_utilisateur');
    }

    public function adhesions(): HasMany
    {
        return $this->hasMany(Adhesion::class, 'id_etudiant', 'id_utilisateur');
    }

    public function designations(): HasMany
    {
        return $this->hasMany(DesignationResponsable::class, 'id_etudiant', 'id_utilisateur');
    }
}
