<?php

namespace App\Services;

use App\Models\Adhesion;
use App\Models\Club;
use App\Models\DesignationResponsable;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DesignationService
{
    public function designate(User $administrateur, Club $club, int $idEtudiant): DesignationResponsable
    {
        if (! $administrateur->administrateur) {
            throw ValidationException::withMessages([
                'role' => 'Votre compte administrateur est incomplet : le profil ADMINISTRATEUR est requis.',
            ]);
        }

        return DB::transaction(function () use ($administrateur, $club, $idEtudiant) {
            $club = Club::whereKey($club->getKey())->lockForUpdate()->firstOrFail();

            if (! $club->isActif()) {
                throw ValidationException::withMessages([
                    'club' => 'Un club archivé ne peut pas recevoir de nouveau responsable.',
                ]);
            }

            $estMembre = Adhesion::query()
                ->where('id_etudiant', $idEtudiant)
                ->where('id_club', $club->id_club)
                ->where('statut', 'acceptee')
                ->lockForUpdate()->first();

            if (! $estMembre) {
                throw ValidationException::withMessages([
                    'id_etudiant' => "Cet étudiant doit être membre accepté du club avant d'être désigné responsable.",
                ]);
            }

            $active = DesignationResponsable::query()
                ->where('id_club', $club->id_club)
                ->where('statut', 'active')
                ->lockForUpdate()
                ->first();

            if ($active && (int) $active->id_etudiant === $idEtudiant) {
                throw ValidationException::withMessages([
                    'id_etudiant' => 'Cet étudiant est déjà le responsable actif de ce club.',
                ]);
            }

            // Un seul responsable actif par club : l'ancienne désignation est clôturée.
            if ($active) {
                $active->update([
                    'statut' => 'terminee',
                    'date_fin' => now(),
                ]);
            }

            return DesignationResponsable::create([
                'date_designation' => now(),
                'date_fin' => null,
                'statut' => 'active',
                'id_administrateur' => $administrateur->administrateur->id_utilisateur,
                'id_etudiant' => $idEtudiant,
                'id_club' => $club->id_club,
            ]);
        }, 3);
    }

    public function terminate(DesignationResponsable $designation): DesignationResponsable
    {
        return DB::transaction(function () use ($designation) {
            Club::whereKey($designation->id_club)->lockForUpdate()->firstOrFail();
            $designation = DesignationResponsable::whereKey($designation->getKey())->lockForUpdate()->firstOrFail();

            if ($designation->statut !== 'active') {
                throw ValidationException::withMessages([
                    'designation' => 'Cette désignation est déjà terminée.',
                ]);
            }

            $designation->update([
                'statut' => 'terminee',
                'date_fin' => now(),
            ]);

            return $designation->fresh(['etudiant.utilisateur', 'club', 'administrateur.utilisateur']);
        }, 3);
    }
}
