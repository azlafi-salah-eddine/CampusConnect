<?php

namespace App\Services;

use App\Models\Club;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class ClubService
{
    public function create(User $administrateur, array $data, ?UploadedFile $logo = null): Club
    {
        if (! $administrateur->administrateur) {
            throw ValidationException::withMessages([
                'role' => 'Votre compte administrateur est incomplet : le profil ADMINISTRATEUR est requis pour créer un club.',
            ]);
        }

        $storedLogo = $logo ? $this->storeLogo($logo) : null;

        try {
            return DB::transaction(fn () => Club::create([
                'nom' => $data['nom'],
                'description' => $data['description'] ?? null,
                'logo' => $storedLogo,
                'date_creation' => now(),
                'statut' => 'actif',
                'id_administrateur_createur' => $administrateur->administrateur->id_utilisateur,
            ]));
        } catch (Throwable $exception) {
            $this->deleteLogo($storedLogo);

            throw $exception;
        }
    }

    public function update(
        Club $club,
        array $data,
        ?UploadedFile $logo = null,
        bool $removeLogo = false
    ): Club {
        $oldLogo = $club->logo;
        $storedLogo = $logo ? $this->storeLogo($logo) : null;

        try {
            $updatedClub = DB::transaction(function () use ($club, $data, $storedLogo, $removeLogo) {
                $attributes = [
                    'nom' => $data['nom'],
                    'description' => $data['description'] ?? null,
                ];

                if ($storedLogo) {
                    $attributes['logo'] = $storedLogo;
                } elseif ($removeLogo) {
                    $attributes['logo'] = null;
                }

                $club->update($attributes);

                return $club->fresh();
            });
        } catch (Throwable $exception) {
            $this->deleteLogo($storedLogo);

            throw $exception;
        }

        // L'ancien fichier est retiré uniquement lorsque l'opération est confirmée.
        if ($oldLogo && ($storedLogo || $removeLogo)) {
            $this->deleteLogo($oldLogo);
        }

        return $updatedClub;
    }

    public function archive(Club $club): Club
    {
        if ($club->statut === 'archive') {
            throw ValidationException::withMessages([
                'club' => 'Ce club est déjà archivé.',
            ]);
        }

        return DB::transaction(function () use ($club) {
            $club->update(['statut' => 'archive']);

            return $club->fresh();
        });
    }

    private function storeLogo(UploadedFile $logo): string
    {
        return $logo->store('clubs', 'public');
    }

    private function deleteLogo(?string $path): void
    {
        if (! $path || str_contains($path, '://')) {
            return;
        }

        if (Storage::disk('public')->exists($path)) {
            Storage::disk('public')->delete($path);
        }
    }
}
