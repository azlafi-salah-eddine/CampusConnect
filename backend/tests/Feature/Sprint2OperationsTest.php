<?php

namespace Tests\Feature;

use App\Models\Adhesion;
use App\Models\Categorie;
use App\Models\DesignationResponsable;
use App\Models\Evenement;
use App\Models\Inscription;
use App\Models\Materiel;
use App\Models\Notification;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class Sprint2OperationsTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    private function payload(array $overrides = []): array
    {
        return array_merge(['titre' => 'Conférence scientifique', 'description' => 'Rencontre du campus.',
            'date_debut' => now()->addDays(4)->toDateString(), 'date_fin' => now()->addDays(4)->toDateString(),
            'heure_debut' => '10:00', 'heure_fin' => '12:00', 'lieu' => 'Amphi A', 'capacite_maximale' => 2, 'statut' => 'publie'], $overrides);
    }

    public function test_organizer_creates_edits_and_cancels_own_event_and_other_organizer_is_forbidden(): void
    {
        $owner = $this->createOrganisateur();
        Sanctum::actingAs($owner);
        $response = $this->postJson('/api/events', $this->payload())->assertCreated()->assertJsonPath('data.titre', 'Conférence scientifique');
        $id = $response->json('data.id_evenement');
        $this->putJson('/api/events/'.$id, $this->payload(['titre' => 'Conférence modifiée']))->assertOk()->assertJsonPath('data.titre', 'Conférence modifiée');
        $organizer = $this->createOrganisateur();
        Sanctum::actingAs($organizer);
        $this->putJson('/api/events/'.$id, $this->payload())->assertForbidden();
        Sanctum::actingAs($owner);
        $this->deleteJson('/api/events/'.$id)->assertOk();
        $this->assertDatabaseHas('EVENEMENT', ['id_evenement' => $id, 'statut' => 'annule', 'id_createur' => $owner->getKey()]);
    }

    public function test_only_current_club_responsible_creates_a_club_event_and_cannot_transfer_it(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);
        $responsible = $this->createEtudiant();
        $this->addAcceptedMember($responsible, $club);
        DesignationResponsable::create(['id_club' => $club->getKey(), 'id_etudiant' => $responsible->getKey(), 'id_administrateur' => $admin->getKey(), 'statut' => 'active']);
        Sanctum::actingAs($responsible);
        $id = $this->postJson('/api/events', $this->payload(['id_club' => $club->getKey()]))->assertCreated()->json('data.id_evenement');
        $this->putJson('/api/events/'.$id, $this->payload(['id_club' => null]))->assertUnprocessable();
        Sanctum::actingAs($this->createOrganisateur());
        $this->postJson('/api/events', $this->payload(['id_club' => $club->getKey()]))->assertUnprocessable();
    }

    public function test_event_capacity_duplicate_deadline_and_trigger_notification_are_enforced(): void
    {
        $event = Evenement::factory()->create(['capacite_maximale' => 1]);
        $student = $this->createEtudiant();
        Sanctum::actingAs($student);
        $id = $this->postJson('/api/events/'.$event->getKey().'/registrations')->assertCreated()->json('data.id_inscription');
        $this->postJson('/api/events/'.$event->getKey().'/registrations')->assertUnprocessable();
        Sanctum::actingAs($this->createEtudiant());
        $this->postJson('/api/events/'.$event->getKey().'/registrations')->assertUnprocessable();
        $this->assertDatabaseCount('INSCRIPTION', 1);
        $this->assertSame(1, Notification::where('id_inscription', $id)->where('canal_envoi', 'in_app')->count());
        $this->assertSame(1, Notification::where('id_inscription', $id)->where('canal_envoi', 'email')->count());
        $event->update(['date_limite_inscription' => now()->subMinute(), 'capacite_maximale' => 10]);
        $this->postJson('/api/events/'.$event->getKey().'/registrations')->assertUnprocessable();
    }

    public function test_unpublished_cancelled_and_started_events_cannot_be_registered(): void
    {
        Sanctum::actingAs($this->createEtudiant());
        foreach (['brouillon', 'annule'] as $status) {
            $event = Evenement::factory()->create(['statut' => $status]);
            $this->postJson('/api/events/'.$event->getKey().'/registrations')->assertUnprocessable();
        }
        $event = Evenement::factory()->create(['date_debut' => now()->subDay()->toDateString(), 'date_fin' => now()->subDay()->toDateString()]);
        $this->postJson('/api/events/'.$event->getKey().'/registrations')->assertUnprocessable();
        $this->assertDatabaseCount('INSCRIPTION', 0);
    }

    public function test_only_own_registration_can_be_cancelled_and_cancellation_history_is_preserved(): void
    {
        $event = Evenement::factory()->create();
        $owner = $this->createEtudiant();
        $inscription = Inscription::factory()->create(['id_evenement' => $event->getKey(), 'id_etudiant' => $owner->getKey()]);
        Sanctum::actingAs($this->createEtudiant());
        $this->postJson('/api/registrations/'.$inscription->getKey().'/cancel')->assertForbidden();
        Sanctum::actingAs($owner);
        $this->postJson('/api/registrations/'.$inscription->getKey().'/cancel')->assertOk()->assertJsonPath('data.statut_inscription', 'desinscrite');
        $this->getJson('/api/registrations')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/participation-history')->assertOk()->assertJsonPath('data.0.statut', 'desinscrite');
    }

    public function test_attendance_is_limited_to_authorized_manager_after_start_and_preserves_corrections(): void
    {
        $event = Evenement::factory()->create();
        $registration = Inscription::factory()->create(['id_evenement' => $event->getKey()]);
        Sanctum::actingAs($this->createOrganisateur());
        $this->patchJson('/api/registrations/'.$registration->getKey().'/attendance', ['statut_presence' => 'present'])->assertForbidden();
        Sanctum::actingAs($event->createur);
        $this->patchJson('/api/registrations/'.$registration->getKey().'/attendance', ['statut_presence' => 'present'])->assertUnprocessable();
        $this->travel(5)->days();
        $this->patchJson('/api/registrations/'.$registration->getKey().'/attendance', ['statut_presence' => 'present'])->assertOk()->assertJsonPath('data.statut_presence', 'present');
        $this->patchJson('/api/registrations/'.$registration->getKey().'/attendance', ['statut_presence' => 'present'])->assertOk();
        $this->patchJson('/api/registrations/'.$registration->getKey().'/attendance', ['statut_presence' => 'absent'])->assertOk()->assertJsonPath('data.statut_presence', 'absent');
        $this->assertDatabaseHas('INSCRIPTION', ['id_inscription' => $registration->getKey(), 'id_confirme_par' => $event->id_createur]);
        $this->assertSame(2, DB::table('HISTORIQUE_ACTIVITE')->where('type_activite', 'presence_evenement')->count());
        $this->getJson('/api/events/'.$event->getKey().'/attendance-history?statut=absent')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.details.avant', 'present')
            ->assertJsonPath('data.0.details.confirme_par', $event->id_createur);
        Sanctum::actingAs($this->createOrganisateur());
        $this->getJson('/api/events/'.$event->getKey().'/attendance-history')->assertForbidden();
        Sanctum::actingAs($registration->etudiant);
        $this->getJson('/api/participation-history?statut=present')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/events/'.$event->getKey().'/attendance-history')->assertForbidden();
        $this->travelBack();
    }

    public function test_reservation_requests_respect_stock_and_admin_decisions(): void
    {
        $category = Categorie::factory()->create();
        Sanctum::actingAs($this->createAdministrateur());
        $materialId = $this->postJson('/api/equipment', ['nom' => 'Projecteur', 'quantite_totale' => 2, 'etat' => 'disponible', 'id_categorie' => $category->getKey()])
            ->assertCreated()->assertJsonPath('data.categorie.id_categorie', $category->getKey())->json('data.id_materiel');
        $this->assertDatabaseHas('MATERIEL', ['id_materiel' => $materialId, 'id_categorie' => $category->getKey()]);
        $this->postJson('/api/reservations', ['id_materiel' => $materialId, 'date_debut' => now()->addDay()->toDateTimeString(), 'date_fin' => now()->addDay()->addHours(2)->toDateTimeString(), 'quantite' => 1])->assertForbidden();
        $student = $this->createEtudiant();
        Sanctum::actingAs($student);
        $payload = ['id_materiel' => $materialId, 'date_debut' => now()->addDay()->toDateTimeString(), 'date_fin' => now()->addDay()->addHours(2)->toDateTimeString(), 'quantite' => 2];
        $requestId = $this->postJson('/api/reservations', $payload)->assertCreated()
            ->assertJsonPath('data.statut', 'en_attente')->json('data.id_demande_reservation');
        $this->assertDatabaseHas('DEMANDE_RESERVATION', ['id_demande_reservation' => $requestId, 'id_materiel' => $materialId, 'id_utilisateur' => $student->getKey()]);
        $this->assertDatabaseCount('RESERVATION', 0);
        $this->postJson('/api/reservations', array_merge($payload, ['quantite' => 1]))->assertUnprocessable();
        $this->getJson('/api/dashboard/student')->assertOk()->assertJsonPath('data.operations.stats.demandes_reservation_en_attente', 1);
        Sanctum::actingAs($this->createOrganisateur());
        $this->postJson('/api/reservation-requests/'.$requestId.'/decision', ['decision' => 'acceptee'])->assertForbidden();
        $this->getJson('/api/reservations')->assertOk()->assertJsonCount(0, 'data');

        $administrator = $this->createAdministrateur();
        Sanctum::actingAs($administrator);
        $this->getJson('/api/reservation-requests')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/dashboard/admin')->assertOk()->assertJsonPath('data.operations.stats.demandes_reservation_en_attente', 1);
        $reservationId = $this->postJson('/api/reservation-requests/'.$requestId.'/decision', ['decision' => 'acceptee'])
            ->assertOk()->assertJsonPath('data.statut', 'acceptee')->json('data.id_reservation');
        $this->getJson('/api/dashboard/admin')->assertOk()->assertJsonPath('data.operations.stats.demandes_reservation_en_attente', 0);
        $this->assertDatabaseHas('RESERVATION', ['id_reservation' => $reservationId, 'id_materiel' => $materialId, 'id_utilisateur' => $student->getKey(), 'statut' => 'confirmee']);
        $this->assertDatabaseHas('NOTIFICATION', ['id_destinataire' => $student->getKey(), 'type_notification' => 'decision_reservation', 'canal_envoi' => 'in_app']);

        Sanctum::actingAs($student);
        $this->getJson('/api/reservations')->assertOk()->assertJsonCount(1, 'data');
        $this->postJson('/api/reservations/'.$reservationId.'/cancel')->assertOk()->assertJsonPath('data.statut', 'annulee');

        $organizer = $this->createOrganisateur();
        Sanctum::actingAs($organizer);
        $secondRequestId = $this->postJson('/api/reservations', $payload)->assertCreated()
            ->assertJsonPath('data.statut', 'en_attente')->json('data.id_demande_reservation');
        Sanctum::actingAs($administrator);
        $this->postJson('/api/reservation-requests/'.$secondRequestId.'/decision', ['decision' => 'refusee'])
            ->assertOk()->assertJsonPath('data.statut', 'refusee')->assertJsonPath('data.id_reservation', null);
        $this->assertDatabaseCount('RESERVATION', 1);
        $this->assertDatabaseHas('DEMANDE_RESERVATION', ['id_demande_reservation' => $secondRequestId, 'statut' => 'refusee', 'id_administrateur_decision' => $administrator->getKey()]);
        $this->assertDatabaseHas('NOTIFICATION', ['id_destinataire' => $organizer->getKey(), 'type_notification' => 'decision_reservation', 'canal_envoi' => 'in_app']);
    }

    public function test_only_request_owner_can_cancel_a_pending_reservation_and_cancellation_releases_stock(): void
    {
        $material = Materiel::factory()->create(['quantite_totale' => 1]);
        $owner = $this->createEtudiant();
        $otherStudent = $this->createEtudiant();
        $payload = [
            'id_materiel' => $material->getKey(),
            'date_debut' => now()->addDay()->toDateTimeString(),
            'date_fin' => now()->addDay()->addHours(2)->toDateTimeString(),
            'quantite' => 1,
        ];

        Sanctum::actingAs($owner);
        $requestId = $this->postJson('/api/reservations', $payload)->assertCreated()->json('data.id_demande_reservation');

        Sanctum::actingAs($otherStudent);
        $this->getJson('/api/reservation-requests')->assertOk()->assertJsonCount(0, 'data');
        $this->postJson('/api/reservation-requests/'.$requestId.'/cancel')->assertForbidden();
        $this->postJson('/api/reservations', $payload)->assertUnprocessable();

        Sanctum::actingAs($owner);
        $this->postJson('/api/reservation-requests/'.$requestId.'/cancel')->assertOk()->assertJsonPath('data.statut', 'annulee');
        $this->assertDatabaseHas('DEMANDE_RESERVATION', ['id_demande_reservation' => $requestId, 'statut' => 'annulee']);

        Sanctum::actingAs($otherStudent);
        $this->postJson('/api/reservations', $payload)->assertCreated()->assertJsonPath('data.statut', 'en_attente');
    }

    public function test_admin_cannot_accept_expired_or_deactivated_reservation_requests(): void
    {
        $material = Materiel::factory()->create(['quantite_totale' => 2]);
        $student = $this->createEtudiant();
        $payload = [
            'id_materiel' => $material->getKey(),
            'date_debut' => now()->addHour()->toDateTimeString(),
            'date_fin' => now()->addHours(2)->toDateTimeString(),
            'quantite' => 1,
        ];

        Sanctum::actingAs($student);
        $expiredId = $this->postJson('/api/reservations', $payload)->assertCreated()->json('data.id_demande_reservation');
        $inactiveId = $this->postJson('/api/reservations', array_merge($payload, ['date_debut' => now()->addHours(3)->toDateTimeString(), 'date_fin' => now()->addHours(4)->toDateTimeString()]))
            ->assertCreated()->json('data.id_demande_reservation');

        $student->update(['statut' => 'desactive']);
        $administrator = $this->createAdministrateur();
        Sanctum::actingAs($administrator);

        $this->travelTo(now()->addHours(2)->addMinute());
        $this->postJson('/api/reservation-requests/'.$expiredId.'/decision', ['decision' => 'acceptee'])
            ->assertOk()->assertJsonPath('data.statut', 'refusee')->assertJsonPath('data.id_reservation', null);
        $this->postJson('/api/reservation-requests/'.$inactiveId.'/decision', ['decision' => 'acceptee'])
            ->assertOk()->assertJsonPath('data.statut', 'refusee')->assertJsonPath('data.id_reservation', null);
        $this->travelBack();

        $this->assertDatabaseCount('RESERVATION', 0);
        $this->assertDatabaseHas('DEMANDE_RESERVATION', ['id_demande_reservation' => $expiredId, 'statut' => 'refusee']);
        $this->assertDatabaseHas('DEMANDE_RESERVATION', ['id_demande_reservation' => $inactiveId, 'statut' => 'refusee']);
    }

    public function test_notifications_are_personal_in_app_and_can_be_marked_read(): void
    {
        $owner = $this->createEtudiant();
        $other = $this->createEtudiant();
        $mine = Notification::factory()->create(['id_destinataire' => $owner->getKey()]);
        Notification::factory()->create(['id_destinataire' => $owner->getKey(), 'canal_envoi' => 'email']);
        $foreign = Notification::factory()->create(['id_destinataire' => $other->getKey()]);
        Sanctum::actingAs($owner);
        $this->getJson('/api/notifications')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('unread_count', 1);
        $this->postJson('/api/notifications/'.$foreign->getKey().'/read')->assertNotFound();
        $this->postJson('/api/notifications/'.$mine->getKey().'/read')->assertOk()->assertJsonPath('data.statut_lecture', true);
        $this->postJson('/api/notifications/read-all')->assertOk();
        $this->assertDatabaseHas('NOTIFICATION', ['id_notification' => $foreign->getKey(), 'statut_lecture' => 0]);
    }

    public function test_messages_cannot_be_spoofed_or_read_by_a_third_party_or_administrator(): void
    {
        $sender = $this->createEtudiant();
        $recipient = $this->createOrganisateur();
        $third = $this->createEtudiant();
        Sanctum::actingAs($sender);
        $this->postJson('/api/messages', ['id_destinataire' => $recipient->getKey(), 'contenu' => 'Bonjour <script>test</script>', 'id_expediteur' => $third->getKey()])->assertUnprocessable();
        $id = $this->postJson('/api/messages', ['id_destinataire' => $recipient->getKey(), 'contenu' => 'Bonjour'])->assertCreated()->json('data.id_message');
        Sanctum::actingAs($third);
        $this->getJson('/api/messages/with/'.$recipient->getKey())->assertOk()->assertJsonCount(0, 'data');
        Sanctum::actingAs($recipient);
        $this->getJson('/api/messages/with/'.$sender->getKey())->assertOk()->assertJsonCount(1, 'data');
        $this->postJson('/api/messages/with/'.$sender->getKey().'/read')->assertOk();
        $this->assertDatabaseHas('MESSAGE', ['id_message' => $id, 'statut_lecture' => 1, 'id_expediteur' => $sender->getKey()]);
        Sanctum::actingAs($this->createAdministrateur());
        $this->getJson('/api/messages/with/'.$sender->getKey())->assertForbidden();
        $this->postJson('/api/messages', ['id_destinataire' => $sender->getKey(), 'contenu' => 'Interdit'])->assertForbidden();
    }

    public function test_pagination_filters_and_dashboard_data_are_database_backed(): void
    {
        $organizer = $this->createOrganisateur();
        Evenement::factory()->count(12)->create(['id_createur' => $organizer->getKey()]);
        Evenement::factory()->create(['titre' => 'Brouillon privé', 'statut' => 'brouillon']);
        Sanctum::actingAs($this->createEtudiant());
        $this->getJson('/api/events?per_page=10')->assertOk()->assertJsonCount(10, 'data')->assertJsonPath('meta.total', 12);
        $this->getJson('/api/events?q=Brouillon')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/events?per_page=100000')->assertUnprocessable();
        Sanctum::actingAs($organizer);
        $this->getJson('/api/dashboard/organizer')->assertOk()->assertJsonPath('data.operations.stats.evenements', 12);
        Sanctum::actingAs($this->createAdministrateur());
        $this->getJson('/api/dashboard/admin')->assertOk()->assertJsonPath('data.operations.stats.evenements', 13);
        $this->getJson('/api/dashboard/operations')->assertOk()->assertJsonPath('data.stats.evenements_publies', 12);
    }

    public function test_new_endpoints_require_authentication_and_invalid_dates_are_rejected(): void
    {
        $this->getJson('/api/events')->assertUnauthorized();
        Sanctum::actingAs($this->createOrganisateur());
        $this->postJson('/api/events', $this->payload(['heure_fin' => '09:00']))->assertUnprocessable();
        $this->postJson('/api/events', $this->payload(['id_createur' => 999]))->assertUnprocessable();
        $this->assertDatabaseCount('EVENEMENT', 0);
    }

    public function test_event_category_is_not_part_of_event_forms_and_deadline_and_capacity_rules_remain(): void
    {
        $organizer = $this->createOrganisateur();
        $category = Categorie::factory()->create();
        Sanctum::actingAs($organizer);
        $deadline = now()->addDay()->setTimezone('+02:00')->toIso8601String();
        $payload = $this->payload(['date_limite_inscription' => $deadline]);
        $id = $this->postJson('/api/events', $payload)->assertCreated()
            ->assertJsonMissingPath('data.id_categorie')->assertJsonMissingPath('data.categorie')->json('data.id_evenement');
        $this->assertDatabaseHas('EVENEMENT', ['id_evenement' => $id, 'date_limite_inscription' => now()->addDay()->toDateTimeString()]);
        $this->assertDatabaseHas('EVENEMENT', ['id_evenement' => $id, 'id_categorie' => null]);
        $this->postJson('/api/events', $this->payload(['id_categorie' => $category->getKey()]))
            ->assertUnprocessable()->assertJsonValidationErrors('id_categorie');
        Inscription::factory()->count(2)->create(['id_evenement' => $id]);
        $this->putJson('/api/events/'.$id, array_merge($payload, ['capacite_maximale' => 1]))
            ->assertUnprocessable()->assertJsonValidationErrors('capacite_maximale');
        $this->putJson('/api/events/'.$id, array_merge($payload, ['date_limite_inscription' => now()->addDays(5)->toIso8601String()]))
            ->assertUnprocessable()->assertJsonValidationErrors('date_limite_inscription');
        $this->assertDatabaseHas('EVENEMENT', ['id_evenement' => $id, 'capacite_maximale' => 2]);
    }

    public function test_event_edit_keeps_legacy_category_data_without_exposing_it_in_event_module(): void
    {
        $organizer = $this->createOrganisateur();
        Sanctum::actingAs($organizer);

        $createdId = $this->postJson('/api/events', $this->payload())
            ->assertCreated()
            ->assertJsonMissingPath('data.id_categorie')
            ->json('data.id_evenement');

        $this->assertDatabaseHas('EVENEMENT', ['id_evenement' => $createdId, 'id_categorie' => null]);

        $category = Categorie::factory()->create();
        $categorizedEvent = Evenement::factory()->create([
            'id_createur' => $organizer->getKey(),
            'id_categorie' => $category->getKey(),
        ]);

        $this->putJson('/api/events/'.$categorizedEvent->getKey(), $this->payload(['titre' => 'Événement modifié']))
            ->assertOk()
            ->assertJsonMissingPath('data.id_categorie')
            ->assertJsonMissingPath('data.categorie');

        $this->assertDatabaseHas('EVENEMENT', [
            'id_evenement' => $categorizedEvent->getKey(),
            'id_categorie' => $category->getKey(),
            'titre' => 'Événement modifié',
        ]);
    }

    public function test_event_cancellation_keeps_registrations_and_trigger_notifications_without_duplicates(): void
    {
        $event = Evenement::factory()->create();
        $registration = Inscription::factory()->create(['id_evenement' => $event->getKey()]);
        Sanctum::actingAs($this->createAdministrateur());
        $this->deleteJson('/api/events/'.$event->getKey())->assertOk();
        $this->deleteJson('/api/events/'.$event->getKey())->assertOk();
        $this->assertDatabaseHas('INSCRIPTION', ['id_inscription' => $registration->getKey(), 'statut_inscription' => 'annulee_evenement']);
        $this->assertSame(1, Notification::where('id_evenement', $event->getKey())->where('type_notification', 'annulation_evenement')->where('canal_envoi', 'in_app')->count());
        $this->assertDatabaseHas('EVENEMENT', ['id_evenement' => $event->getKey(), 'id_createur' => $event->id_createur]);
        Sanctum::actingAs($registration->etudiant);
        $this->getJson('/api/events/'.$event->getKey())->assertOk()->assertJsonPath('data.permissions.inscrire', false);
    }

    public function test_equipment_edit_cannot_remove_capacity_committed_to_future_reservations(): void
    {
        $material = Materiel::factory()->create(['quantite_totale' => 3]);
        Sanctum::actingAs($this->createEtudiant());
        $this->postJson('/api/equipment', ['nom' => 'Interdit', 'quantite_totale' => 1, 'etat' => 'disponible'])->assertForbidden();
        $this->postJson('/api/reservations', ['id_materiel' => $material->getKey(), 'quantite' => 2,
            'date_debut' => now()->addDay()->toIso8601String(), 'date_fin' => now()->addDay()->addHours(2)->toIso8601String()])->assertCreated();
        Sanctum::actingAs($this->createAdministrateur());
        $payload = ['nom' => $material->nom, 'quantite_totale' => 1, 'etat' => 'disponible', 'id_categorie' => $material->id_categorie];
        $this->putJson('/api/equipment/'.$material->getKey(), $payload)->assertUnprocessable();
        $this->putJson('/api/equipment/'.$material->getKey(), array_merge($payload, ['quantite_totale' => 3, 'etat' => 'maintenance']))->assertUnprocessable();
        $this->putJson('/api/equipment/'.$material->getKey(), array_merge($payload, ['quantite_totale' => 4]))->assertOk();
        $this->assertDatabaseHas('MATERIEL', ['id_materiel' => $material->getKey(), 'quantite_totale' => 4, 'etat' => 'disponible']);
    }

    public function test_reservation_and_availability_use_the_same_instant_when_an_offset_is_supplied(): void
    {
        $material = Materiel::factory()->create(['quantite_totale' => 1]);
        Sanctum::actingAs($this->createEtudiant());
        $start = now()->addDays(2)->startOfHour();
        $end = $start->copy()->addHours(2);
        $this->postJson('/api/reservations', ['id_materiel' => $material->getKey(), 'quantite' => 1,
            'date_debut' => $start->copy()->setTimezone('+02:00')->toIso8601String(),
            'date_fin' => $end->copy()->setTimezone('+02:00')->toIso8601String()])->assertCreated();
        $this->assertDatabaseHas('DEMANDE_RESERVATION', ['id_materiel' => $material->getKey(), 'date_debut' => $start->toDateTimeString(), 'date_fin' => $end->toDateTimeString()]);
        $query = http_build_query(['date_debut' => $start->copy()->setTimezone('-04:00')->toIso8601String(), 'date_fin' => $end->copy()->setTimezone('-04:00')->toIso8601String()]);
        $this->getJson('/api/equipment/'.$material->getKey().'?'.$query)->assertOk()->assertJsonPath('data.quantite_disponible', 0);
        $this->getJson('/api/equipment?date_debut='.$start->toDateString())->assertUnprocessable()->assertJsonValidationErrors('date_fin');
    }

    public function test_dashboard_distinguishes_past_and_future_events_on_the_same_day(): void
    {
        $this->travelTo(today()->setTime(12, 0));
        $owner = $this->createOrganisateur();
        $past = Evenement::factory()->create(['id_createur' => $owner->getKey(), 'date_debut' => today(), 'date_fin' => today(), 'heure_debut' => '09:00', 'heure_fin' => '10:00']);
        $future = Evenement::factory()->create(['id_createur' => $owner->getKey(), 'date_debut' => today(), 'date_fin' => today(), 'heure_debut' => '15:00', 'heure_fin' => '16:00']);
        Inscription::factory()->create(['id_evenement' => $past->getKey()]);
        Inscription::factory()->create(['id_evenement' => $future->getKey()]);
        Sanctum::actingAs($owner);
        $this->getJson('/api/dashboard/operations')->assertOk()->assertJsonPath('data.stats.presences_en_attente', 1)
            ->assertJsonCount(1, 'data.evenements')->assertJsonPath('data.evenements.0.id_evenement', $future->getKey());
        $this->getJson('/api/events/'.$past->getKey())->assertOk()->assertJsonPath('data.permissions.presences', true);
        $this->getJson('/api/events/'.$future->getKey())->assertOk()->assertJsonPath('data.permissions.presences', false);
        $this->travelBack();
    }

    public function test_student_dashboard_keeps_full_membership_counts_while_limiting_recent_activity(): void
    {
        $admin = $this->createAdministrateur();
        $student = $this->createEtudiant();
        for ($index = 0; $index < 7; $index++) {
            $this->addAcceptedMember($student, $this->createClub($admin));
        }
        for ($index = 0; $index < 2; $index++) {
            Adhesion::create(['id_etudiant' => $student->getKey(), 'id_club' => $this->createClub($admin)->getKey(), 'statut' => 'en_attente']);
        }
        Sanctum::actingAs($student);
        $this->getJson('/api/dashboard/student')->assertOk()
            ->assertJsonPath('data.stats.clubs_rejoints', 7)->assertJsonPath('data.stats.demandes_en_attente', 2)
            ->assertJsonPath('data.stats.clubs_disponibles', 9)
            ->assertJsonCount(6, 'data.activites_recentes')->assertJsonCount(6, 'data.clubs_disponibles');
        foreach (['categories', 'messages/contacts', 'events/managed-clubs', 'participation-history'] as $path) {
            $this->getJson('/api/'.$path)->assertOk()->assertJsonStructure(['data', 'links', 'meta' => ['current_page', 'last_page', 'total', 'per_page']]);
        }
    }

    public function test_deactivated_account_cannot_access_operations_or_dashboard_through_an_existing_session(): void
    {
        $student = $this->createEtudiant(['statut' => 'desactive']);
        $club = $this->createClub($this->createAdministrateur());
        Sanctum::actingAs($student);
        foreach (['events', 'equipment', 'reservations', 'reservation-requests', 'notifications', 'messages/contacts', 'dashboard/student', 'dashboard/operations', 'profile', 'clubs', 'clubs/'.$club->getKey(), 'adhesions', 'clubs/'.$club->getKey().'/adhesions'] as $path) {
            $this->getJson('/api/'.$path)->assertForbidden()->assertJsonPath('code', 'ACCOUNT_DISABLED');
        }
        $this->putJson('/api/profile', ['prenom' => 'Interdit'])->assertForbidden()->assertJsonPath('code', 'ACCOUNT_DISABLED');
        $this->assertDatabaseHas('UTILISATEUR', ['id_utilisateur' => $student->getKey(), 'prenom' => $student->prenom]);
    }

    public function test_admin_creates_and_renames_equipment_category_without_changing_equipment_links(): void
    {
        Sanctum::actingAs($this->createAdministrateur());
        $id = $this->postJson('/api/categories', ['nom_categorie' => 'Audiovisuel', 'description' => 'Matériel de projection'])
            ->assertCreated()->assertJsonPath('data.nom_categorie', 'Audiovisuel')->json('data.id_categorie');
        $equipment = Materiel::factory()->create(['id_categorie' => $id]);

        $this->patchJson('/api/categories/'.$id, ['nom_categorie' => 'Projection', 'description' => 'Projecteurs et écrans', 'id_categorie' => 999999])
            ->assertOk()->assertJsonPath('data.id_categorie', $id)->assertJsonPath('data.nom_categorie', 'Projection');

        $this->assertDatabaseHas('CATEGORIE', ['id_categorie' => $id, 'nom_categorie' => 'Projection', 'description' => 'Projecteurs et écrans']);
        $this->assertDatabaseHas('MATERIEL', ['id_materiel' => $equipment->getKey(), 'id_categorie' => $id]);
        $this->getJson('/api/equipment/'.$equipment->getKey())->assertOk()->assertJsonPath('data.categorie.nom_categorie', 'Projection');
        $this->putJson('/api/categories/'.$id, ['nom_categorie' => 'Projection'])->assertOk();
    }

    public function test_category_validation_rejects_duplicate_and_missing_names_without_modifying_existing_data(): void
    {
        Sanctum::actingAs($this->createAdministrateur());
        $first = Categorie::factory()->create(['nom_categorie' => 'Informatique']);
        $second = Categorie::factory()->create(['nom_categorie' => 'Sonorisation']);

        $this->postJson('/api/categories', ['nom_categorie' => 'Informatique'])->assertUnprocessable()->assertJsonValidationErrors('nom_categorie');
        $this->patchJson('/api/categories/'.$second->getKey(), ['nom_categorie' => $first->nom_categorie])
            ->assertUnprocessable()->assertJsonValidationErrors('nom_categorie');
        $this->patchJson('/api/categories/'.$second->getKey(), [])->assertUnprocessable()->assertJsonValidationErrors('nom_categorie');
        $this->patchJson('/api/categories/999999', ['nom_categorie' => 'Autre'])->assertNotFound();

        $this->assertDatabaseHas('CATEGORIE', ['id_categorie' => $second->getKey(), 'nom_categorie' => 'Sonorisation']);
        $this->assertSame(1, Categorie::where('nom_categorie', 'Informatique')->count());
    }

    #[TestWith(['guest'])]
    #[TestWith(['student'])]
    #[TestWith(['organizer'])]
    #[TestWith(['disabled_admin'])]
    public function test_equipment_category_writes_are_reserved_to_active_administrators(string $role): void
    {
        $category = Categorie::factory()->create();
        $user = match ($role) {
            'student' => $this->createEtudiant(),
            'organizer' => $this->createOrganisateur(),
            'disabled_admin' => $this->createAdministrateur(['statut' => 'desactive']),
            default => null,
        };
        if ($user) {
            Sanctum::actingAs($user);
        }

        foreach (['/api/categories', '/api/categories/'.$category->getKey()] as $path) {
            $response = $this->json($path === '/api/categories' ? 'POST' : 'PATCH', $path, ['nom_categorie' => 'Interdit']);
            if ($role === 'guest') {
                $response->assertUnauthorized();
            } else {
                $response->assertForbidden();
            }
        }

        $this->assertDatabaseHas('CATEGORIE', ['id_categorie' => $category->getKey(), 'nom_categorie' => $category->nom_categorie]);
        $this->assertDatabaseMissing('CATEGORIE', ['nom_categorie' => 'Interdit']);
    }
}
