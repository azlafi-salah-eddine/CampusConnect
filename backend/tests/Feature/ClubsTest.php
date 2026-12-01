<?php

namespace Tests\Feature;

use App\Models\Adhesion;
use App\Models\Club;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class ClubsTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    public function test_un_administrateur_cree_modifie_et_archive_un_club(): void
    {
        $admin = $this->createAdministrateur();
        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/clubs', [
            'nom' => 'Club Robotique',
            'description' => 'Ateliers de robotique et compétitions.',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.club.nom', 'Club Robotique')
            ->assertJsonPath('data.club.statut', 'actif');

        $club = Club::query()->where('nom', 'Club Robotique')->firstOrFail();
        $this->assertSame($admin->administrateur->id_utilisateur, $club->id_administrateur_createur);

        $this->putJson("/api/clubs/{$club->id_club}", [
            'nom' => 'Club Robotique et IA',
            'description' => 'Description mise à jour.',
        ])->assertOk()->assertJsonPath('data.club.nom', 'Club Robotique et IA');

        $this->postJson("/api/clubs/{$club->id_club}/archive")
            ->assertOk()
            ->assertJsonPath('data.club.statut', 'archive');

        $this->assertDatabaseHas('CLUB', [
            'id_club' => $club->id_club,
            'statut' => 'archive',
            'nom' => 'Club Robotique et IA',
        ]);
    }

    public function test_un_etudiant_ne_peut_pas_modifier_ni_archiver_un_club(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);
        $etudiant = $this->createEtudiant();

        Sanctum::actingAs($etudiant);

        $this->putJson("/api/clubs/{$club->id_club}", ['nom' => 'Piratage'])->assertForbidden();
        $this->postJson("/api/clubs/{$club->id_club}/archive")->assertForbidden();

        $this->assertDatabaseHas('CLUB', ['id_club' => $club->id_club, 'nom' => $club->nom]);
    }

    public function test_la_liste_et_la_recherche_respectent_les_statuts(): void
    {
        $admin = $this->createAdministrateur();
        $actif = $this->createClub($admin, ['nom' => 'Club Cinéma']);
        $archive = $this->createClub($admin, ['nom' => 'Club Ancien', 'statut' => 'archive']);

        $etudiant = $this->createEtudiant();
        Sanctum::actingAs($etudiant);

        $this->getJson('/api/clubs')
            ->assertOk()
            ->assertJsonFragment(['nom' => 'Club Cinéma'])
            ->assertJsonMissing(['nom' => 'Club Ancien']);

        $this->getJson('/api/clubs?q=Cinéma')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id_club', $actif->id_club);

        Sanctum::actingAs($admin);

        $this->getJson('/api/clubs?statut=tous')
            ->assertOk()
            ->assertJsonFragment(['nom' => 'Club Ancien'])
            ->assertJsonFragment(['nom' => 'Club Cinéma']);

        $this->getJson("/api/clubs/{$archive->id_club}")
            ->assertOk()
            ->assertJsonPath('data.club.statut', 'archive');
    }

    public function test_catalogue_paginates_and_filters_student_memberships_on_the_server(): void
    {
        $admin = $this->createAdministrateur();
        $student = $this->createEtudiant();
        $clubs = collect(range(1, 12))->map(fn (int $number) => $this->createClub($admin, ['nom' => 'Club '.str_pad((string) $number, 2, '0', STR_PAD_LEFT)]));
        $this->addAcceptedMember($student, $clubs[0]);
        Adhesion::create([
            'date_demande' => now(),
            'statut' => 'en_attente',
            'id_etudiant' => $student->getKey(),
            'id_club' => $clubs[1]->getKey(),
        ]);

        Sanctum::actingAs($student);

        $this->getJson('/api/clubs?per_page=10&page=1')->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.total', 12)
            ->assertJsonPath('meta.current_page', 1);
        $this->getJson('/api/clubs?per_page=10&page=2')->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.current_page', 2);
        $this->getJson('/api/clubs?adhesion_statut=acceptee')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id_club', $clubs[0]->getKey())
            ->assertJsonPath('stats.mes_clubs', 1);
        $this->getJson('/api/clubs?adhesion_statut=en_attente')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id_club', $clubs[1]->getKey())
            ->assertJsonPath('stats.demandes_en_attente', 1);
        $this->getJson('/api/clubs?per_page=500')->assertUnprocessable()->assertJsonValidationErrors('per_page');
    }
}
