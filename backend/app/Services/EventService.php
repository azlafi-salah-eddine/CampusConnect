<?php

namespace App\Services;

use App\Models\Club;
use App\Models\Evenement;
use App\Models\HistoriqueActivite;
use App\Models\Inscription;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class EventService
{
    public function save(User $user, array $data, ?Evenement $event = null): Evenement
    {
        $uploads = $data['images'] ?? [];
        $removeImages = $data['remove_images'] ?? [];
        unset($data['images'], $data['remove_images']);
        $stored = [];
        $removed = [];

        try {
            foreach ($uploads as $file) {
                $path = $file->store('events', 'local');
                if ($path === false) {
                    throw new \RuntimeException('Impossible de stocker une image de l’événement.');
                }
                $stored[] = $path;
            }
            $saved = DB::transaction(function () use ($user, $data, $event, $stored, $removeImages, &$removed): Evenement {
                if ($event) {
                    $event = Evenement::whereKey($event->getKey())->lockForUpdate()->firstOrFail();
                    Gate::forUser($user)->authorize('update', $event);
                    if (array_key_exists('id_club', $data) && (int) ($data['id_club'] ?? 0) !== (int) ($event->id_club ?? 0)) {
                        $this->fail('id_club', 'Le club d’un événement existant ne peut pas être transféré.');
                    }
                    $allowed = [
                        'brouillon' => ['brouillon', 'publie', 'annule'],
                        'publie' => ['publie', 'annule', 'termine'],
                        'annule' => ['annule'],
                        'termine' => ['termine'],
                    ];
                    if (! in_array($data['statut'], $allowed[$event->statut], true)) {
                        $this->fail('statut', 'Cette transition de statut est interdite.');
                    }
                } else {
                    Gate::forUser($user)->authorize('create', Evenement::class);
                    if (! empty($data['id_club'])) {
                        $club = Club::with('responsableActif')->whereKey($data['id_club'])->lockForUpdate()->firstOrFail();
                        if (! $club->isActif() || (int) $club->responsableActif?->id_etudiant !== (int) $user->getKey()) {
                            $this->fail('id_club', 'Seul le responsable actif peut créer un événement pour ce club.');
                        }
                    } elseif (! $user->isOrganisateur()) {
                        $this->fail('id_club', 'Un événement indépendant doit être créé par un organisateur.');
                    }
                    if (! in_array($data['statut'], ['brouillon', 'publie'], true)) {
                        $this->fail('statut', 'Un nouvel événement doit être en brouillon ou publié.');
                    }
                }
                $start = Carbon::parse($data['date_debut'].' '.$data['heure_debut']);
                $end = Carbon::parse($data['date_fin'].' '.$data['heure_fin']);
                if ($end->lte($start)) {
                    $this->fail('heure_fin', 'La fin doit être postérieure au début de l’événement.');
                }
                if (! $event && $start->lte(now())) {
                    $this->fail('date_debut', 'Un nouvel événement doit commencer dans le futur.');
                }
                if ($data['statut'] === 'termine' && $end->gt(now())) {
                    $this->fail('statut', 'L’événement n’est pas encore terminé.');
                }
                if (! empty($data['date_limite_inscription']) && Carbon::parse($data['date_limite_inscription'])->gt($start)) {
                    $this->fail('date_limite_inscription', 'La clôture des inscriptions doit précéder le début.');
                }
                if (! empty($data['date_limite_inscription'])) {
                    $data['date_limite_inscription'] = Carbon::parse($data['date_limite_inscription'])->utc()->toDateTimeString();
                }
                if ($event && $event->inscriptions()->where('statut_inscription', 'confirmee')->count() > $data['capacite_maximale']) {
                    $this->fail('capacite_maximale', 'La capacité ne peut pas être inférieure aux inscriptions confirmées.');
                }
                $existing = $event?->images ?? [];
                if (array_diff($removeImages, array_map('basename', $existing))) {
                    $this->fail('remove_images', 'Une image à supprimer n’appartient pas à cet événement.');
                }
                $removed = array_values(array_filter($existing, fn (string $path): bool => in_array(basename($path), $removeImages, true)));
                $images = array_values(array_diff($existing, $removed));
                if (count($images) + count($stored) > 6) {
                    $this->fail('images', 'Un événement peut contenir au maximum 6 images.');
                }
                if ($event) {
                    $event->update($data);
                } else {
                    $event = Evenement::create($data + ['id_createur' => $user->getKey()]);
                }
                if ($stored || $removed) {
                    $event->images = array_merge($images, $stored);
                    $event->save();
                }

                return $event->fresh();
            }, 3);
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($stored);
            throw $exception;
        }

        Storage::disk('local')->delete($removed);

        return $saved;
    }

    public function register(User $user, Evenement $event): Inscription
    {
        return DB::transaction(function () use ($user, $event): Inscription {
            $event = Evenement::whereKey($event->getKey())->lockForUpdate()->firstOrFail();
            $this->registrationOpen($event);
            if ($event->inscriptions()->where('id_etudiant', $user->getKey())->where('statut_inscription', 'confirmee')->exists()) {
                $this->fail('inscription', 'Vous avez déjà une inscription active à cet événement.');
            }
            if ($event->inscriptions()->where('statut_inscription', 'confirmee')->count() >= $event->capacite_maximale) {
                $this->fail('capacite', 'Cet événement est complet.');
            }
            $inscription = Inscription::create(['id_etudiant' => $user->getKey(), 'id_evenement' => $event->getKey(), 'statut_inscription' => 'confirmee', 'statut_presence' => 'en_attente']);
            $this->history($inscription, 'inscription_evenement', 'Inscription à '.$event->titre, 'confirmee');

            return $inscription->fresh();
        }, 3);
    }

    public function cancel(Inscription $inscription): Inscription
    {
        return DB::transaction(function () use ($inscription): Inscription {
            $event = Evenement::whereKey($inscription->id_evenement)->lockForUpdate()->firstOrFail();
            $inscription = Inscription::whereKey($inscription->getKey())->lockForUpdate()->firstOrFail();
            if ($inscription->statut_inscription !== 'confirmee' || $this->starts($event)->lte(now())) {
                $this->fail('inscription', 'Seule une inscription confirmée à un événement non commencé peut être annulée.');
            }
            $inscription->update(['statut_inscription' => 'desinscrite', 'date_desinscription' => now()]);
            $this->history($inscription, 'desinscription_evenement', 'Désinscription de '.$event->titre, 'desinscrite');

            return $inscription->fresh();
        }, 3);
    }

    public function attendance(User $actor, Inscription $inscription, string $presence): Inscription
    {
        return DB::transaction(function () use ($actor, $inscription, $presence): Inscription {
            $event = Evenement::whereKey($inscription->id_evenement)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor)->authorize('attendance', $event);
            $inscription = Inscription::whereKey($inscription->getKey())->lockForUpdate()->firstOrFail();
            if ($inscription->statut_inscription !== 'confirmee' || ! in_array($event->statut, ['publie', 'termine'], true) || $this->starts($event)->gt(now())) {
                $this->fail('statut_presence', 'La présence ne peut être renseignée que pour un participant confirmé après le début.');
            }
            $previous = $inscription->statut_presence;
            if ($previous === $presence) {
                return $inscription;
            }
            $inscription->update(['statut_presence' => $presence, 'id_confirme_par' => $actor->getKey(), 'date_confirmation_presence' => now()]);
            $this->history($inscription, 'presence_evenement', 'Présence à '.$event->titre, $presence, ['avant' => $previous, 'confirme_par' => $actor->getKey()]);

            return $inscription->fresh();
        }, 3);
    }

    public function starts(Evenement $event): Carbon
    {
        return $event->startsAt();
    }

    private function registrationOpen(Evenement $event): void
    {
        if (! $event->acceptsRegistrations()) {
            $this->fail('evenement', 'Les inscriptions sont fermées pour cet événement.');
        }
    }

    private function history(Inscription $inscription, string $type, string $description, string $status, array $details = []): void
    {
        HistoriqueActivite::create(['id_etudiant' => $inscription->id_etudiant, 'type_activite' => $type, 'description' => $description, 'statut' => $status,
            'details' => $details + ['id_evenement' => $inscription->id_evenement, 'id_inscription' => $inscription->getKey()]]);
    }

    private function fail(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
