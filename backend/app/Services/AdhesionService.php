<?php

namespace App\Services;

use App\Models\Adhesion;
use App\Models\Club;
use App\Models\DesignationResponsable;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class AdhesionService
{
    public function request(User $etudiant, Club $club): Adhesion
    {
        if (! $etudiant->isEtudiant()) {
            throw ValidationException::withMessages([
                'role' => 'Seul un étudiant peut demander à rejoindre un club.',
            ]);
        }

        return DB::transaction(function () use ($etudiant, $club) {
            $club = Club::whereKey($club->getKey())->lockForUpdate()->firstOrFail();

            if (! $club->isActif()) {
                throw ValidationException::withMessages([
                    'club' => "Ce club n'accepte pas de nouvelles demandes d'adhésion.",
                ]);
            }

            $dejaActive = Adhesion::query()
                ->where('id_etudiant', $etudiant->id_utilisateur)
                ->where('id_club', $club->id_club)
                ->whereIn('statut', ['en_attente', 'acceptee'])
                ->lockForUpdate()->first();

            if ($dejaActive) {
                throw ValidationException::withMessages([
                    'adhesion' => 'Vous avez déjà une demande ou une adhésion active pour ce club.',
                ]);
            }

            return Adhesion::create([
                'date_demande' => now(),
                'statut' => 'en_attente',
                'id_etudiant' => $etudiant->id_utilisateur,
                'id_club' => $club->id_club,
            ]);
        }, 3);
    }

    public function decide(Adhesion $adhesion, string $statut, User $actor): Adhesion
    {
        return DB::transaction(function () use ($adhesion, $statut, $actor) {
            Club::whereKey($adhesion->id_club)->lockForUpdate()->firstOrFail();
            $adhesion = Adhesion::whereKey($adhesion->getKey())->lockForUpdate()->firstOrFail();
            Gate::forUser($actor)->authorize('decide', $adhesion);

            if ($adhesion->statut !== 'en_attente') {
                throw ValidationException::withMessages([
                    'adhesion' => 'Cette demande a déjà été traitée.',
                ]);
            }

            if (! in_array($statut, ['acceptee', 'refusee'], true)) {
                throw ValidationException::withMessages([
                    'statut' => 'La décision doit être « acceptee » ou « refusee ».',
                ]);
            }

            $adhesion->update([
                'statut' => $statut,
                'date_decision' => now(),
            ]);

            return $adhesion->fresh(['etudiant.utilisateur', 'club']);
        }, 3);
    }

    public function leave(Adhesion $adhesion, User $etudiant): Adhesion
    {
        return DB::transaction(function () use ($adhesion, $etudiant) {
            Club::whereKey($adhesion->id_club)->lockForUpdate()->firstOrFail();
            $adhesion = Adhesion::whereKey($adhesion->getKey())->lockForUpdate()->firstOrFail();

            if ((int) $adhesion->id_etudiant !== (int) $etudiant->id_utilisateur) {
                throw ValidationException::withMessages([
                    'adhesion' => "Vous ne pouvez pas quitter un club auquel vous n'êtes pas inscrit.",
                ]);
            }

            if ($adhesion->statut !== 'acceptee') {
                throw ValidationException::withMessages([
                    'adhesion' => 'Seule une adhésion acceptée peut être clôturée.',
                ]);
            }

            $estResponsable = DesignationResponsable::query()
                ->where('id_club', $adhesion->id_club)
                ->where('id_etudiant', $etudiant->id_utilisateur)
                ->where('statut', 'active')
                ->exists();

            if ($estResponsable) {
                throw ValidationException::withMessages([
                    'adhesion' => "Vous êtes responsable actif de ce club : l'administrateur doit d'abord terminer votre désignation.",
                ]);
            }

            $adhesion->update([
                'statut' => 'quitte',
                'date_depart' => now(),
            ]);

            return $adhesion->fresh(['etudiant.utilisateur', 'club']);
        }, 3);
    }
}
