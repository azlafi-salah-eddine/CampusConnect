<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Validation\ValidationException;

class Filiere extends Model
{
    use HasFactory;

    protected $table = 'FILIERE';

    protected $primaryKey = 'id_filiere';

    protected $fillable = ['nom', 'active'];

    protected function casts(): array
    {
        return ['active' => 'boolean'];
    }

    public function etudiants(): HasMany
    {
        return $this->hasMany(Etudiant::class, 'id_filiere', 'id_filiere');
    }

    public static function forSelection(int $id, ?int $currentId = null): self
    {
        $filiere = static::query()->lockForUpdate()->find($id);
        if (! $filiere || (! $filiere->active && $id !== $currentId)) {
            throw ValidationException::withMessages(['id_filiere' => 'Choisissez une filière active et disponible.']);
        }

        return $filiere;
    }
}
