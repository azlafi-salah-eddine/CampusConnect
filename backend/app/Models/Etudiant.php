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
        'filiere',
        'niveau',
        'departement',
    ];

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
