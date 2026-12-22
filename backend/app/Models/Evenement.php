<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Evenement extends Model
{
    use HasFactory;

    protected $table = 'EVENEMENT';

    protected $primaryKey = 'id_evenement';

    public $timestamps = false;

    protected $fillable = ['titre', 'description', 'date_debut', 'date_fin', 'heure_debut', 'heure_fin', 'lieu', 'capacite_maximale', 'statut', 'id_createur', 'id_club', 'date_limite_inscription'];

    protected function casts(): array
    {
        return ['images' => 'array', 'date_debut' => 'date:Y-m-d', 'date_fin' => 'date:Y-m-d', 'date_limite_inscription' => 'datetime', 'date_creation' => 'datetime', 'date_modification' => 'datetime', 'capacite_maximale' => 'integer'];
    }

    public function imageResources(): array
    {
        return array_map(fn (string $path): array => [
            'id' => basename($path),
            'url' => route('events.images.show', ['evenement' => $this->getKey(), 'image' => basename($path)]),
        ], $this->images ?? []);
    }

    public function creatorSummary(): ?array
    {
        if (! $this->createur) {
            return null;
        }

        $role = $this->id_club !== null && $this->createur->etudiant !== null
            ? 'responsable_club'
            : ($this->createur->organisateur !== null ? 'organisateur' : null);

        return [
            'id_utilisateur' => $this->createur->getKey(),
            'nom_complet' => $this->createur->nom_complet,
            'role' => $role,
            'role_libelle' => match ($role) {
                'responsable_club' => 'Responsable de club',
                'organisateur' => 'Organisateur',
                default => 'Créateur',
            },
        ];
    }

    public function startsAt(): Carbon
    {
        return Carbon::parse($this->date_debut->format('Y-m-d').' '.$this->heure_debut);
    }

    public function acceptsRegistrations(): bool
    {
        return $this->statut === 'publie' && $this->startsAt()->gt(now())
            && (! $this->date_limite_inscription || $this->date_limite_inscription->gt(now()));
    }

    public function registrationStatus(): string
    {
        return match (true) {
            ! $this->acceptsRegistrations() => 'fermees',
            (int) $this->inscriptions_count >= $this->capacite_maximale => 'complet',
            default => 'ouvertes',
        };
    }

    public function club(): BelongsTo
    {
        return $this->belongsTo(Club::class, 'id_club', 'id_club');
    }

    public function createur(): BelongsTo
    {
        return $this->belongsTo(User::class, 'id_createur', 'id_utilisateur');
    }

    public function inscriptions(): HasMany
    {
        return $this->hasMany(Inscription::class, 'id_evenement', 'id_evenement');
    }
}
