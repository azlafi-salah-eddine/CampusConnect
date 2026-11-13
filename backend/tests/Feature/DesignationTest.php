<?php

namespace Tests\Feature;

use App\Models\DesignationResponsable;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class DesignationTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    public function test_seul_un_membre_accepte_peut_etre_designe(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);
        $nonMembre = $this->createEtudiant();

        Sanctum::actingAs($admin);

        $this->postJson("/api/clubs/{$club->id_club}/designation", [
            'id_etudiant' => $nonMembre->id_utilisateur,
        ])->assertStatus(422)->assertJsonValidationErrors(['id_etudiant']);

        $this->assertSame(0, DesignationResponsable::query()
            ->where('id_club', $club->id_club)
            ->count());
    }

    public function test_un_seul_responsable_actif_par_club_et_l_historique_est_conserve(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);
        $premier = $this->createEtudiant();
        $second = $this->createEtudiant();

        $this->addAcceptedMember($premier, $club);
        $this->addAcceptedMember($second, $club);

        Sanctum::actingAs($admin);

        $this->postJson("/api/clubs/{$club->id_club}/designation", [
            'id_etudiant' => $premier->id_utilisateur,
        ])->assertCreated();

        $this->postJson("/api/clubs/{$club->id_club}/designation", [
            'id_etudiant' => $second->id_utilisateur,
        ])->assertCreated();

        $this->assertSame(1, DesignationResponsable::query()
            ->where('id_club', $club->id_club)
            ->where('statut', 'active')
            ->count());

        $premiere = DesignationResponsable::query()
            ->where('id_club', $club->id_club)
            ->where('id_etudiant', $premier->id_utilisateur)
            ->firstOrFail();

        $this->assertSame('terminee', $premiere->statut);
        $this->assertNotNull($premiere->date_fin);

        $this->getJson("/api/clubs/{$club->id_club}/designation")
            ->assertOk()
            ->assertJsonPath('data.responsable.etudiant.id_utilisateur', $second->id_utilisateur)
            ->assertJsonCount(2, 'data.historique');

        $designationId = $this->getJson("/api/clubs/{$club->id_club}/designation")
            ->json('data.responsable.id_designation');

        $this->postJson("/api/designations/{$designationId}/terminate")->assertOk();

        $this->assertSame(0, DesignationResponsable::query()
            ->where('id_club', $club->id_club)
            ->where('statut', 'active')
            ->count());

        $this->getJson("/api/clubs/{$club->id_club}/designation")
            ->assertOk()
            ->assertJsonPath('data.responsable', null);
    }

    public function test_un_etudiant_ne_peut_pas_designer_un_responsable(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);
        $etudiant = $this->createEtudiant();
        $this->addAcceptedMember($etudiant, $club);

        Sanctum::actingAs($etudiant);

        $this->postJson("/api/clubs/{$club->id_club}/designation", [
            'id_etudiant' => $etudiant->id_utilisateur,
        ])->assertForbidden();

        $this->getJson("/api/clubs/{$club->id_club}/designation")->assertForbidden();
    }

    public function test_le_club_expose_son_responsable_actif(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);
        $responsable = $this->createEtudiant();
        $this->addAcceptedMember($responsable, $club);

        Sanctum::actingAs($admin);
        $this->postJson("/api/clubs/{$club->id_club}/designation", [
            'id_etudiant' => $responsable->id_utilisateur,
        ])->assertCreated();

        $this->getJson("/api/clubs/{$club->id_club}")
            ->assertOk()
            ->assertJsonPath('data.club.responsable.id_utilisateur', $responsable->id_utilisateur)
            ->assertJsonPath('data.membres.0.CNE', $responsable->etudiant->CNE);
    }
}
