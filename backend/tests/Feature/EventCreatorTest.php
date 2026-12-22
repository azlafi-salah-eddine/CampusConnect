<?php

namespace Tests\Feature;

use App\Models\DesignationResponsable;
use App\Models\Evenement;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class EventCreatorTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    private function payload(array $extra = []): array
    {
        return array_merge(['titre' => 'Événement identifié', 'date_debut' => now()->addDays(3)->toDateString(),
            'date_fin' => now()->addDays(3)->toDateString(), 'heure_debut' => '10:00', 'heure_fin' => '12:00',
            'lieu' => 'Campus', 'capacite_maximale' => 30, 'statut' => 'publie'], $extra);
    }

    public function test_identifies_organizer_from_real_profile_in_public_and_authenticated_views(): void
    {
        $owner = $this->createOrganisateur();
        Sanctum::actingAs($owner);
        $id = $this->postJson('/api/events', $this->payload())->assertCreated()
            ->assertJsonPath('data.createur.role', 'organisateur')->assertJsonPath('data.createur.nom_complet', $owner->nom_complet)->json('data.id_evenement');
        $this->getJson('/api/events')->assertOk()->assertJsonPath('data.0.createur.role_libelle', 'Organisateur');
        $this->getJson('/api/public/events/'.$id)->assertOk()->assertJsonPath('data.createur.role', 'organisateur')->assertDontSee($owner->email);
        Sanctum::actingAs($this->createAdministrateur());
        $this->getJson('/api/events/'.$id)->assertOk()->assertJsonPath('data.createur.id_utilisateur', $owner->getKey());
    }

    public function test_original_creator_stays_identified_after_a_club_changes_its_current_responsible(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);
        $former = $this->createEtudiant();
        $current = $this->createEtudiant();
        $this->addAcceptedMember($former, $club);
        $this->addAcceptedMember($current, $club);
        $designation = DesignationResponsable::create(['id_club' => $club->getKey(), 'id_etudiant' => $former->getKey(), 'id_administrateur' => $admin->getKey(), 'statut' => 'active']);
        Sanctum::actingAs($former);
        $id = $this->postJson('/api/events', $this->payload(['id_club' => $club->getKey()]))->assertCreated()
            ->assertJsonPath('data.createur.role', 'responsable_club')->json('data.id_evenement');
        $designation->update(['statut' => 'terminee', 'date_fin' => now()]);
        DesignationResponsable::create(['id_club' => $club->getKey(), 'id_etudiant' => $current->getKey(), 'id_administrateur' => $admin->getKey(), 'statut' => 'active']);
        $this->putJson('/api/events/'.$id, $this->payload())->assertForbidden();
        Sanctum::actingAs($current);
        $this->putJson('/api/events/'.$id, $this->payload(['id_club' => $club->getKey()]))->assertOk()
            ->assertJsonPath('data.createur.id_utilisateur', $former->getKey())->assertJsonPath('data.createur.role_libelle', 'Responsable de club')
            ->assertJsonPath('data.club.nom', $club->nom)->assertJsonPath('data.permissions.gerer', true);
        $this->getJson('/api/public/events/'.$id)->assertOk()->assertJsonPath('data.createur.nom_complet', $former->nom_complet);
        Sanctum::actingAs($admin);
        $this->getJson('/api/events/'.$id)->assertOk()->assertJsonPath('data.createur.id_utilisateur', $former->getKey());
    }

    public function test_cannot_forge_creator_or_create_events_for_another_club(): void
    {
        $owner = $this->createOrganisateur();
        $other = $this->createOrganisateur();
        Sanctum::actingAs($owner);
        $this->postJson('/api/events', $this->payload(['id_createur' => $other->getKey()]))->assertUnprocessable()->assertJsonValidationErrors('id_createur');
        $event = Evenement::factory()->create(['id_createur' => $owner->getKey()]);
        $this->putJson('/api/events/'.$event->getKey(), $this->payload(['id_createur' => $other->getKey()]))->assertUnprocessable();
        $club = $this->createClub($this->createAdministrateur());
        $this->postJson('/api/events', $this->payload(['id_club' => $club->getKey()]))->assertUnprocessable();
        $this->assertSame($owner->getKey(), $event->fresh()->id_createur);
    }
}
