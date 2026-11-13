<?php

namespace Tests\Feature;

use App\Models\Club;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class ClubLogoTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
    }

    public function test_un_administrateur_cree_un_club_avec_un_logo(): void
    {
        $admin = $this->createAdministrateur();
        Sanctum::actingAs($admin);

        $response = $this->post('/api/clubs', [
            'nom' => 'Club Logo',
            'description' => 'Club avec logo.',
            'logo' => UploadedFile::fake()->image('logo.png', 300, 200),
        ], ['Accept' => 'application/json']);

        $response->assertCreated()
            ->assertJsonPath('data.club.nom', 'Club Logo')
            ->assertJsonStructure(['data' => ['club' => ['id_club', 'nom', 'logo_url']]]);

        $club = Club::query()->where('nom', 'Club Logo')->firstOrFail();

        $this->assertNotNull($club->logo);
        $this->assertStringStartsWith('clubs/', $club->logo);
        Storage::disk('public')->assertExists($club->logo);
        $this->assertStringContainsString(
            "/clubs/{$club->id_club}/logo",
            $response->json('data.club.logo_url')
        );

        $this->get("/clubs/{$club->id_club}/logo")
            ->assertOk()
            ->assertHeader('content-type', 'image/png');

        $etudiant = $this->createEtudiant();
        Sanctum::actingAs($etudiant);

        $liste = $this->getJson('/api/clubs')->assertOk()->json('data');
        $clubListe = collect($liste)->firstWhere('id_club', $club->id_club);

        $this->assertNotNull($clubListe);
        $this->assertSame($response->json('data.club.logo_url'), $clubListe['logo_url']);
    }

    public function test_le_logo_est_remplace_et_l_ancien_fichier_est_supprime(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);

        Storage::disk('public')->put('clubs/ancien-logo.png', 'ancien');
        $club->update(['logo' => 'clubs/ancien-logo.png']);

        Sanctum::actingAs($admin);

        $response = $this->post("/api/clubs/{$club->id_club}", [
            'nom' => $club->nom,
            'description' => 'Logo remplacé.',
            'logo' => UploadedFile::fake()->image('nouveau-logo.jpg', 200, 200),
        ], ['Accept' => 'application/json']);

        $response->assertOk();

        $club->refresh();

        $this->assertNotSame('clubs/ancien-logo.png', $club->logo);
        Storage::disk('public')->assertMissing('clubs/ancien-logo.png');
        Storage::disk('public')->assertExists($club->logo);
        $this->assertSame('Logo remplacé.', $club->description);
    }

    public function test_le_logo_peut_etre_supprime(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);

        Storage::disk('public')->put('clubs/logo-a-supprimer.png', 'logo');
        $club->update(['logo' => 'clubs/logo-a-supprimer.png']);

        Sanctum::actingAs($admin);

        $this->post("/api/clubs/{$club->id_club}", [
            'nom' => $club->nom,
            'description' => $club->description,
            'remove_logo' => '1',
        ], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.club.logo_url', null);

        $club->refresh();

        $this->assertNull($club->logo);
        Storage::disk('public')->assertMissing('clubs/logo-a-supprimer.png');
    }

    public function test_le_logo_est_valide_sur_le_format_et_la_taille(): void
    {
        $admin = $this->createAdministrateur();
        Sanctum::actingAs($admin);

        $this->post('/api/clubs', [
            'nom' => 'Club PDF',
            'logo' => UploadedFile::fake()->create('document.pdf', 100, 'application/pdf'),
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['logo']);

        $this->post('/api/clubs', [
            'nom' => 'Club trop lourd',
            'logo' => UploadedFile::fake()->image('enorme.png')->size(3000),
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['logo']);

        $this->assertDatabaseMissing('CLUB', ['nom' => 'Club PDF']);
        $this->assertDatabaseMissing('CLUB', ['nom' => 'Club trop lourd']);
    }

    public function test_un_club_sans_logo_renvoie_404(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);

        $this->get("/clubs/{$club->id_club}/logo")->assertNotFound();
    }

    public function test_un_etudiant_ne_peut_pas_televerser_de_logo(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);
        $etudiant = $this->createEtudiant();

        Sanctum::actingAs($etudiant);

        $this->post("/api/clubs/{$club->id_club}", [
            'nom' => 'Club piraté',
            'logo' => UploadedFile::fake()->image('pirate.png'),
        ], ['Accept' => 'application/json'])->assertForbidden();

        $club->refresh();
        $this->assertNull($club->logo);
        $this->assertNotSame('Club piraté', $club->nom);
    }
}
