<?php

namespace App\Services;

use App\Models\DemandeReservation;
use App\Models\Materiel;
use App\Models\Reservation;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ReservationService
{
    public function request(User $user, array $data): DemandeReservation
    {
        $start = Carbon::parse($data['date_debut'])->utc()->toDateTimeString();
        $end = Carbon::parse($data['date_fin'])->utc()->toDateTimeString();

        return DB::transaction(function () use ($user, $data, $start, $end): DemandeReservation {
            $material = Materiel::query()->whereKey($data['id_materiel'])->lockForUpdate()->firstOrFail();
            $this->ensureAvailability($material, $start, $end, (int) $data['quantite']);

            $request = DemandeReservation::create([
                'id_utilisateur' => $user->getKey(),
                'id_materiel' => $material->getKey(),
                'date_debut' => $start,
                'date_fin' => $end,
                'quantite' => $data['quantite'],
                'statut' => 'en_attente',
            ]);

            return $request->fresh(['materiel', 'utilisateur']);
        }, 3);
    }

    /**
     * @return array{demande: DemandeReservation, message: string}
     */
    public function decide(DemandeReservation $demande, User $administrator, string $decision): array
    {
        return DB::transaction(function () use ($demande, $administrator, $decision): array {
            $material = Materiel::query()->whereKey($demande->id_materiel)->lockForUpdate()->firstOrFail();
            $demande = DemandeReservation::query()->whereKey($demande->getKey())->lockForUpdate()->firstOrFail();

            if ($demande->statut !== 'en_attente') {
                throw ValidationException::withMessages([
                    'demande' => 'Cette demande a déjà été traitée ou annulée.',
                ]);
            }

            if ($decision === 'refusee') {
                $demande->update([
                    'statut' => 'refusee',
                    'date_decision' => now(),
                    'id_administrateur_decision' => $administrator->getKey(),
                ]);
                $this->notifyRequester($demande, 'Demande de réservation refusée', 'Votre demande de réservation de matériel a été refusée.');

                return [
                    'demande' => $demande->fresh(['materiel', 'utilisateur', 'administrateurDecision.utilisateur']),
                    'message' => 'La demande de réservation a été refusée.',
                ];
            }

            $requesterActive = User::query()
                ->whereKey($demande->id_utilisateur)
                ->where('statut', 'actif')
                ->exists();

            if ($demande->date_debut->lte(now()) || ! $requesterActive) {
                $demande->update([
                    'statut' => 'refusee',
                    'date_decision' => now(),
                    'id_administrateur_decision' => $administrator->getKey(),
                ]);

                $this->notifyRequester(
                    $demande,
                    'Demande de réservation refusée',
                    $requesterActive
                        ? 'La période demandée a commencé avant le traitement de votre demande.'
                        : 'Votre compte n’est plus actif au moment du traitement de votre demande.'
                );

                return [
                    'demande' => $demande->fresh(['materiel', 'utilisateur', 'administrateurDecision.utilisateur']),
                    'message' => $requesterActive
                        ? 'La demande a été refusée, car sa période a commencé.'
                        : 'La demande a été refusée, car le compte demandeur est désactivé.',
                ];
            }

            try {
                $this->ensureAvailability(
                    $material,
                    $demande->date_debut->toDateTimeString(),
                    $demande->date_fin->toDateTimeString(),
                    $demande->quantite,
                    $demande->getKey(),
                );
            } catch (ValidationException) {
                $demande->update([
                    'statut' => 'refusee',
                    'date_decision' => now(),
                    'id_administrateur_decision' => $administrator->getKey(),
                ]);
                $this->notifyRequester($demande, 'Demande de réservation refusée', 'Le matériel n’est plus disponible pour la période demandée.');

                return [
                    'demande' => $demande->fresh(['materiel', 'utilisateur', 'administrateurDecision.utilisateur']),
                    'message' => 'La demande a été refusée, car le matériel n’est plus disponible sur cette période.',
                ];
            }

            $reservation = Reservation::create([
                'id_utilisateur' => $demande->id_utilisateur,
                'id_materiel' => $demande->id_materiel,
                'date_debut' => $demande->date_debut,
                'date_fin' => $demande->date_fin,
                'quantite' => $demande->quantite,
                'statut' => 'confirmee',
            ]);
            $reservation = $reservation->fresh();
            $accepted = $reservation->statut === 'confirmee';
            $demande->update([
                'statut' => $accepted ? 'acceptee' : 'refusee',
                'date_decision' => now(),
                'id_administrateur_decision' => $administrator->getKey(),
                'id_reservation' => $reservation->getKey(),
            ]);

            return [
                'demande' => $demande->fresh(['materiel', 'utilisateur', 'administrateurDecision.utilisateur']),
                'message' => $accepted
                    ? 'La demande a été acceptée et la réservation est confirmée.'
                    : 'La demande a été refusée par les règles de disponibilité du matériel.',
            ];
        }, 3);
    }

    public function cancelRequest(DemandeReservation $demande): DemandeReservation
    {
        return DB::transaction(function () use ($demande): DemandeReservation {
            Materiel::query()->whereKey($demande->id_materiel)->lockForUpdate()->firstOrFail();
            $demande = DemandeReservation::query()->whereKey($demande->getKey())->lockForUpdate()->firstOrFail();

            if ($demande->statut !== 'en_attente' || $demande->date_debut->lte(now())) {
                throw ValidationException::withMessages([
                    'demande' => 'Seule une demande en attente pour une période future peut être annulée.',
                ]);
            }

            $demande->update(['statut' => 'annulee', 'date_decision' => now()]);

            return $demande->fresh(['materiel', 'utilisateur']);
        }, 3);
    }

    public function cancel(Reservation $reservation): Reservation
    {
        return DB::transaction(function () use ($reservation): Reservation {
            Materiel::query()->whereKey($reservation->id_materiel)->lockForUpdate()->firstOrFail();
            $reservation = Reservation::query()->whereKey($reservation->getKey())->lockForUpdate()->firstOrFail();
            if ($reservation->date_debut->lte(now()) || $reservation->statut === 'annulee') {
                throw ValidationException::withMessages([
                    'reservation' => 'Cette réservation ne peut plus être annulée.',
                ]);
            }
            $reservation->update(['statut' => 'annulee']);

            return $reservation->fresh();
        }, 3);
    }

    private function ensureAvailability(Materiel $material, string $start, string $end, int $quantity, ?int $ignoreRequestId = null): void
    {
        $reserved = $material->reservations()
            ->where('statut', 'confirmee')
            ->where('date_debut', '<', $end)
            ->where('date_fin', '>', $start)
            ->sum('quantite');

        $pending = $material->demandesReservation()
            ->where('statut', 'en_attente')
            ->where('date_debut', '<', $end)
            ->where('date_fin', '>', $start)
            ->when($ignoreRequestId, fn ($query) => $query->where('id_demande_reservation', '<>', $ignoreRequestId))
            ->sum('quantite');

        if ($material->etat !== 'disponible' || $reserved + $pending + $quantity > $material->quantite_totale) {
            throw ValidationException::withMessages([
                'quantite' => 'Le matériel demandé est indisponible pour cette période et cette quantité.',
            ]);
        }
    }

    private function notifyRequester(DemandeReservation $demande, string $title, string $content): void
    {
        DB::table('NOTIFICATION')->insert([
            'titre' => $title,
            'contenu' => $content,
            'type_notification' => 'decision_reservation',
            'date_envoi' => now(),
            'canal_envoi' => 'in_app',
            'id_destinataire' => $demande->id_utilisateur,
        ]);
    }
}
