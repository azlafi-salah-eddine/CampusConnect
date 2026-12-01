<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Message extends Model
{
    use HasFactory;

    protected $table = 'MESSAGE';

    protected $primaryKey = 'id_message';

    public $timestamps = false;

    protected $fillable = ['contenu', 'id_expediteur', 'id_destinataire', 'statut_lecture'];

    protected function casts(): array
    {
        return ['date_envoi' => 'datetime', 'statut_lecture' => 'boolean'];
    }

    public function expediteur(): BelongsTo
    {
        return $this->belongsTo(User::class, 'id_expediteur', 'id_utilisateur');
    }

    public function destinataire(): BelongsTo
    {
        return $this->belongsTo(User::class, 'id_destinataire', 'id_utilisateur');
    }
}
