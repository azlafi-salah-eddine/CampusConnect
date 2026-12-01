<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Materiel extends Model
{
    use HasFactory;

    protected $table = 'MATERIEL';

    protected $primaryKey = 'id_materiel';

    public $timestamps = false;

    protected $fillable = ['nom', 'description', 'quantite_totale', 'etat', 'id_categorie'];

    protected function casts(): array
    {
        return ['quantite_totale' => 'integer'];
    }

    public function categorie(): BelongsTo
    {
        return $this->belongsTo(Categorie::class, 'id_categorie', 'id_categorie');
    }

    public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class, 'id_materiel', 'id_materiel');
    }

    public function demandesReservation(): HasMany
    {
        return $this->hasMany(DemandeReservation::class, 'id_materiel', 'id_materiel');
    }
}
