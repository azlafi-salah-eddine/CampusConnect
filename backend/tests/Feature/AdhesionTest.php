<?php

namespace Tests\Feature;

use App\Models\Adhesion;
use App\Models\DesignationResponsable;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class AdhesionTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    public function test_un_etudiant_envoie_une_demande_et_les_doublons_sont_refuses(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);
        $etudiant = $this->createEtudiant();

        Sanctum::actingAs($etudiant);

        $response = $this->postJson("/api/clubs/{$club->id_club}/adhesions")
            ->assertCreated()
            ->assertJsonPath('data.adhesion.statut', 'en_attente');

        $this->assertDatabaseHas('ADHESION', [
            'id_etudiant' => $etudiant->id_utilisateur,
            'id_club' => $club->id_club,
            'statut' => 'en_attente',
        ]);

        $this->postJson("/api/clubs/{$club->id_club}/adhesions")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['adhesion']);

        $this->getJson('/api/adhesions')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.club.id_club', $club->id_club);
    }

    public function test_l_administrateur_traite_la_premiere_adhesion_puis_le_responsable_prend_le_relais(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);
        $etudiant = $this->createEtudiant();
        $second = $this->createEtudiant();

        Sanctum::actingAs($etudiant);
        $adhesionId = $this->postJson("/api/clubs/{$club->id_club}/adhesions")
            ->assertCreated()
            ->json('data.adhesion.id_adhesion');

        Sanctum::actingAs($admin);
        $this->postJson("/api/adhesions/{$adhesionId}/decision", ['statut' => 'acceptee'])
            ->assertOk()
            ->assertJsonPath('data.adhesion.statut', 'acceptee');

        $this->postJson("/api/clubs/{$club->id_club}/designation", [
            'id_etudiant' => $etudiant->id_utilisateur,
        ])->assertCreated()->assertJsonPath('data.designation.statut', 'active');

        Sanctum::actingAs($second);
        $secondeAdhesion = $this->postJson("/api/clubs/{$club->id_club}/adhesions")
            ->assertCreated()
            ->json('data.adhesion.id_adhesion');

        Sanctum::actingAs($admin);
        $this->postJson("/api/adhesions/{$secondeAdhesion}/decision", ['statut' => 'acceptee'])
            ->assertForbidden();

        Sanctum::actingAs($etudiant);
        $this->postJson("/api/adhesions/{$secondeAdhesion}/decision", ['statut' => 'acceptee'])
            ->assertOk()
            ->assertJsonPath('data.adhesion.statut', 'acceptee');

        $this->postJson("/api/adhesions/{$adhesionId}/leave")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['adhesion']);

        Sanctum::actingAs($admin);
        $designationId = DesignationResponsable::query()
            ->where('id_club', $club->id_club)
            ->where('statut', 'active')
            ->value('id_designation');

        $this->postJson("/api/designations/{$designationId}/terminate")->assertOk();

        Sanctum::actingAs($etudiant);
        $this->postJson("/api/adhesions/{$adhesionId}/leave")
            ->assertOk()
            ->assertJsonPath('data.adhesion.statut', 'quitte');

        $this->assertDatabaseHas('ADHESION', [
            'id_adhesion' => $adhesionId,
            'statut' => 'quitte',
        ]);
    }

    public function test_une_adhesion_refusee_reste_dans_l_historique_et_autorise_une_nouvelle_demande(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);
        $etudiant = $this->createEtudiant();

        Sanctum::actingAs($etudiant);
        $adhesionId = $this->postJson("/api/clubs/{$club->id_club}/adhesions")
            ->json('data.adhesion.id_adhesion');

        Sanctum::actingAs($admin);
        $this->postJson("/api/adhesions/{$adhesionId}/decision", ['statut' => 'refusee'])
            ->assertOk()
            ->assertJsonPath('data.adhesion.statut', 'refusee');

        Sanctum::actingAs($etudiant);
        $this->postJson("/api/clubs/{$club->id_club}/adhesions")->assertCreated();

        $this->assertSame(2, Adhesion::query()
            ->where('id_etudiant', $etudiant->id_utilisateur)
            ->where('id_club', $club->id_club)
            ->count());
    }
}
