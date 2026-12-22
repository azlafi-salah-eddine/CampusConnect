<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Notification extends Model
{
    use HasFactory;

    protected $table = 'NOTIFICATION';

    protected $primaryKey = 'id_notification';

    public $timestamps = false;

    protected $fillable = ['statut_lecture'];

    protected function casts(): array
    {
        return ['statut_lecture' => 'boolean', 'date_creation' => 'datetime', 'date_envoi' => 'datetime'];
    }

    public function scopeInMvp(Builder $query): Builder
    {
        return $query->whereNull('id_reservation')->where('type_notification', '!=', 'decision_reservation');
    }

    public function destinataire(): BelongsTo
    {
        return $this->belongsTo(User::class, 'id_destinataire', 'id_utilisateur');
    }

    public function evenement(): BelongsTo
    {
        return $this->belongsTo(Evenement::class, 'id_evenement', 'id_evenement');
    }

    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class, 'id_reservation', 'id_reservation');
    }

    public function message(): BelongsTo
    {
        return $this->belongsTo(Message::class, 'id_message', 'id_message');
    }

    public function adhesion(): BelongsTo
    {
        return $this->belongsTo(Adhesion::class, 'id_adhesion', 'id_adhesion');
    }
}
