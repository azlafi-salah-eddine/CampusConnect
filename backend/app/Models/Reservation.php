<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Reservation extends Model
{
    use HasFactory;

    protected $table = 'RESERVATION';

    protected $primaryKey = 'id_reservation';

    public $timestamps = false;

    protected $fillable = ['date_debut', 'date_fin', 'quantite', 'statut', 'id_utilisateur', 'id_materiel'];

    protected function casts(): array
    {
        return ['date_debut' => 'datetime', 'date_fin' => 'datetime', 'date_reservation' => 'datetime', 'quantite' => 'integer'];
    }

    public function materiel(): BelongsTo
    {
        return $this->belongsTo(Materiel::class, 'id_materiel', 'id_materiel');
    }

    public function utilisateur(): BelongsTo
    {
        return $this->belongsTo(User::class, 'id_utilisateur', 'id_utilisateur');
    }
}
