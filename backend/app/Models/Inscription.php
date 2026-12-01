<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Inscription extends Model
{
    use HasFactory;

    protected $table = 'INSCRIPTION';

    protected $primaryKey = 'id_inscription';

    public $timestamps = false;

    protected $fillable = ['id_etudiant', 'id_evenement', 'statut_inscription', 'statut_presence', 'date_inscription', 'date_desinscription', 'date_confirmation_presence', 'id_confirme_par'];

    protected $hidden = ['id_etudiant_actif', 'id_evenement_actif'];

    protected function casts(): array
    {
        return ['date_inscription' => 'datetime', 'date_desinscription' => 'datetime', 'date_confirmation_presence' => 'datetime'];
    }

    public function evenement(): BelongsTo
    {
        return $this->belongsTo(Evenement::class, 'id_evenement', 'id_evenement');
    }

    public function etudiant(): BelongsTo
    {
        return $this->belongsTo(User::class, 'id_etudiant', 'id_utilisateur');
    }

    public function confirmePar(): BelongsTo
    {
        return $this->belongsTo(User::class, 'id_confirme_par', 'id_utilisateur');
    }
}
