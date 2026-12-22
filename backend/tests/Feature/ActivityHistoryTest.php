<?php

namespace Tests\Feature;

use App\Models\Adhesion;
use App\Models\DemandeReservation;
use App\Models\Evenement;
use App\Models\HistoriqueActivite;
use App\Models\Inscription;
use App\Models\Materiel;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class ActivityHistoryTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    private function enableSharing(User $student): string
    {
        Sanctum::actingAs($student);
        $url = $this->putJson('/api/activity-history/share', ['actif' => true])->assertOk()->assertJsonPath('data.actif', true)->json('data.url');

        return basename($url);
    }

    private function attendedEvent(User $student): Inscription
    {
        $event = Evenement::factory()->create(['titre' => 'Rencontre publique']);
        $registration = Inscription::factory()->create(['id_etudiant' => $student->getKey(), 'id_evenement' => $event->getKey()]);
        $event->update(['date_debut' => now()->subDay()->toDateString(), 'date_fin' => now()->subDay()->toDateString()]);
        $registration->update(['statut_presence' => 'present', 'date_confirmation_presence' => now(), 'id_confirme_par' => $event->id_createur]);

        return $registration->fresh();
    }

    public function test_personal_history_combines_memberships_registrations_attendance_and_excludes_retired_equipment(): void
    {
        $student = $this->createEtudiant();
        $club = $this->createClub($this->createAdministrateur(), ['nom' => 'Club scientifique']);
        $membership = $this->addAcceptedMember($student, $club);
        $membership->update(['statut' => 'quitte', 'date_depart' => now()]);
        $this->attendedEvent($student);
        DemandeReservation::factory()->create(['id_utilisateur' => $student->getKey(), 'id_materiel' => Materiel::factory()->create(['nom' => 'Projecteur privé'])->getKey()]);
        $other = $this->createEtudiant();
        Inscription::factory()->create(['id_etudiant' => $other->getKey(), 'id_evenement' => Evenement::factory()->create(['titre' => 'Activité autre étudiant'])->getKey()]);
        Sanctum::actingAs($student);

        $response = $this->getJson('/api/activity-history?per_page=100&id_etudiant='.$other->getKey())->assertOk()->assertJsonCount(5, 'data');

        $this->assertSame(['decision_adhesion', 'demande_adhesion', 'depart_club', 'inscription_evenement', 'presence_evenement'],
            collect($response->json('data'))->pluck('type_activite')->sort()->values()->all());
        $response->assertDontSee('Activité autre étudiant')->assertDontSee($other->email);
        $this->getJson('/api/activity-history?q=Projecteur')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/activity-history?statut=present')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.statut', 'present');
        foreach ($response->json('data') as $activity) {
            $this->assertSame(['id_activite', 'type_activite', 'description', 'date_activite', 'statut'], array_keys($activity));
            $this->assertMatchesRegularExpression('/\+00:00$/', $activity['date_activite']);
        }
    }

    public function test_retains_presence_corrections_without_duplicating_the_current_presence(): void
    {
        $student = $this->createEtudiant();
        $registration = $this->attendedEvent($student);
        foreach (['present', 'absent'] as $status) {
            HistoriqueActivite::factory()->create(['id_etudiant' => $student->getKey(), 'type_activite' => 'presence_evenement',
                'statut' => $status, 'details' => ['id_inscription' => $registration->getKey(), 'confirme_par' => 900, 'secret' => 'Note confidentielle']]);
        }
        $registration->update(['statut_presence' => 'absent']);
        Sanctum::actingAs($student);

        $response = $this->getJson('/api/activity-history')->assertOk()->assertJsonCount(3, 'data');
        $this->assertCount(2, collect($response->json('data'))->where('type_activite', 'correction_presence'));
        $response->assertDontSee('Note confidentielle')->assertJsonMissingPath('data.0.details');
        $token = $this->enableSharing($student);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/public/activity-history/'.$token)->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_sharing_is_off_by_default_persists_the_link_and_revokes_old_links(): void
    {
        $student = $this->createEtudiant();
        Sanctum::actingAs($student);
        $this->getJson('/api/activity-history/share')->assertOk()->assertExactJson(['data' => ['actif' => false, 'url' => null]]);
        $token = $this->enableSharing($student);
        $this->assertSame(64, strlen($token));
        $this->assertSame(hash('sha256', $token), $student->etudiant->fresh()->historique_partage_hash);
        $this->assertNotSame($token, DB::table('ETUDIANT')->where('id_utilisateur', $student->getKey())->value('historique_partage_token'));
        $this->assertArrayNotHasKey('historique_partage_token', $student->etudiant->fresh()->toArray());
        $this->assertSame($token, $this->enableSharing($student));
        $this->getJson('/api/activity-history/share')->assertOk()->assertJsonPath('data.url', rtrim(config('edulink.frontend_url'), '/').'/historique-partage/'.$token);
        $this->putJson('/api/activity-history/share', ['actif' => false])->assertOk()->assertJsonPath('data.url', null);
        $newToken = $this->enableSharing($student);
        $this->assertNotSame($token, $newToken);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/public/activity-history/'.$token)->assertNotFound();
        $this->getJson('/api/public/activity-history/'.$newToken)->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/public/activity-history/'.str_repeat('a', 64))->assertNotFound();
        $this->getJson('/api/public/activity-history/1')->assertNotFound();
    }

    public function test_public_history_only_exposes_opted_in_name_joined_clubs_and_current_public_attendance(): void
    {
        $student = $this->createEtudiant();
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin, ['nom' => 'Club autorisé']);
        $this->addAcceptedMember($student, $club);
        $pendingClub = $this->createClub($admin, ['nom' => 'Demande privée']);
        Adhesion::create(['id_etudiant' => $student->getKey(), 'id_club' => $pendingClub->getKey(), 'statut' => 'en_attente']);
        $this->attendedEvent($student);
        $hidden = $this->attendedEvent($student);
        $hidden->evenement->update(['statut' => 'annule', 'titre' => 'Événement caché']);
        DemandeReservation::factory()->create(['id_utilisateur' => $student->getKey(), 'id_materiel' => Materiel::factory()->create(['nom' => 'Matériel privé'])->getKey()]);
        HistoriqueActivite::factory()->create(['id_etudiant' => $student->getKey(), 'description' => 'Message confidentiel', 'details' => ['email' => $student->email]]);
        $token = $this->enableSharing($student);
        $this->app['auth']->forgetGuards();

        $response = $this->getJson('/api/public/activity-history/'.$token)->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('etudiant.nom_complet', $student->nom_complet)->assertHeader('X-Robots-Tag', 'noindex, nofollow')
            ->assertHeader('Referrer-Policy', 'no-referrer');

        foreach ([$student->email, $student->telephone, $student->etudiant->CNE, 'Matériel privé', 'Demande privée', 'Message confidentiel', 'Événement caché'] as $private) {
            $response->assertDontSee($private);
        }
        $this->assertSame(['nom_complet'], array_keys($response->json('etudiant')));
        foreach ($response->json('data') as $activity) {
            $this->assertSame(['id_activite', 'type_activite', 'description', 'date_activite', 'statut'], array_keys($activity));
        }
        $this->assertStringContainsString('no-store', $response->headers->get('Cache-Control'));
    }

    public function test_personal_history_is_paginated_in_a_stable_order(): void
    {
        $student = $this->createEtudiant();
        Inscription::factory()->count(11)->create(['id_etudiant' => $student->getKey()]);
        Sanctum::actingAs($student);

        $first = $this->getJson('/api/activity-history?per_page=10')->assertOk()->assertJsonCount(10, 'data')->assertJsonPath('meta.total', 11)->json('data');
        $second = $this->getJson('/api/activity-history?per_page=10&page=2')->assertOk()->assertJsonCount(1, 'data')->json('data');

        $this->assertSame([], array_values(array_intersect(array_column($first, 'id_activite'), array_column($second, 'id_activite'))));
        $this->getJson('/api/activity-history?per_page=1000')->assertUnprocessable();
    }

    #[TestWith(['organisateur'])]
    #[TestWith(['administrateur'])]
    public function test_non_students_receive_403_for_personal_history_and_sharing(string $role): void
    {
        $user = $role === 'organisateur' ? $this->createOrganisateur() : $this->createAdministrateur();
        Sanctum::actingAs($user);
        $this->getJson('/api/activity-history')->assertForbidden();
        $this->getJson('/api/activity-history/share')->assertForbidden();
        $this->putJson('/api/activity-history/share', ['actif' => true])->assertForbidden();
    }

    public function test_requires_authentication_and_only_changes_the_authenticated_students_sharing(): void
    {
        $this->getJson('/api/activity-history')->assertUnauthorized();
        $this->putJson('/api/activity-history/share', ['actif' => true])->assertUnauthorized();
        $owner = $this->createEtudiant();
        $other = $this->createEtudiant();
        $token = $this->enableSharing($owner);
        Sanctum::actingAs($other);
        $this->putJson('/api/activity-history/share', ['actif' => false, 'id_etudiant' => $owner->getKey()])->assertOk();
        $this->assertSame(hash('sha256', $token), $owner->etudiant->fresh()->historique_partage_hash);
        $this->putJson('/api/activity-history/share', ['actif' => 'invalid'])->assertUnprocessable()->assertJsonValidationErrors('actif');
    }

    public function test_disabled_students_and_archived_clubs_are_hidden_from_public_history(): void
    {
        $student = $this->createEtudiant();
        $club = $this->createClub($this->createAdministrateur());
        $this->addAcceptedMember($student, $club);
        $token = $this->enableSharing($student);
        $club->update(['statut' => 'archive']);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/public/activity-history/'.$token)->assertOk()->assertJsonCount(0, 'data');
        $student->update(['statut' => 'desactive']);
        $this->getJson('/api/public/activity-history/'.$token)->assertNotFound();
    }
}
