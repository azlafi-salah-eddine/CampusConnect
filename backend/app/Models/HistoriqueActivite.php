<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HistoriqueActivite extends Model
{
    use HasFactory;

    protected $table = 'HISTORIQUE_ACTIVITE';

    protected $primaryKey = 'id_historique';

    public $timestamps = false;

    protected $fillable = ['type_activite', 'description', 'statut', 'details', 'id_etudiant'];

    protected function casts(): array
    {
        return ['date_activite' => 'datetime', 'details' => 'array'];
    }

    public function etudiant(): BelongsTo
    {
        return $this->belongsTo(User::class, 'id_etudiant', 'id_utilisateur');
    }
}
