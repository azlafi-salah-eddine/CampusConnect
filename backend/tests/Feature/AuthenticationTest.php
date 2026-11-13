<?php

namespace Tests\Feature;

use App\Models\Administrateur;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    private function stateful()
    {
        return $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Referer' => 'http://localhost:5173/',
        ]);
    }

    public function test_un_etudiant_peut_s_inscrire_et_le_role_est_force(): void
    {
        $response = $this->stateful()->postJson('/api/auth/register', [
            'nom' => 'Alaoui',
            'prenom' => 'Yassine',
            'email' => 'yassine.alaoui@edulink.ma',
            'CNE' => 'CNE-REG-0001',
            'telephone' => '0612345678',
            'filiere' => 'Génie informatique',
            'niveau' => '3ème année',
            'departement' => 'Informatique',
            'password' => 'Password@123',
            'password_confirmation' => 'Password@123',
            'role' => 'administrateur',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.user.role', 'etudiant')
            ->assertJsonPath('data.user.email', 'yassine.alaoui@edulink.ma')
            ->assertJsonPath('data.user.profil.CNE', 'CNE-REG-0001');

        $this->assertArrayNotHasKey('mot_de_passe', $response->json('data.user'));

        $this->assertDatabaseHas('UTILISATEUR', [
            'email' => 'yassine.alaoui@edulink.ma',
            'role' => 'etudiant',
        ]);
        $this->assertDatabaseHas('ETUDIANT', ['CNE' => 'CNE-REG-0001']);
        $this->assertSame(0, Administrateur::query()
            ->where('id_utilisateur', $response->json('data.user.id_utilisateur'))
            ->count());

        $user = User::query()->where('email', 'yassine.alaoui@edulink.ma')->firstOrFail();
        $this->assertTrue(Hash::check('Password@123', $user->mot_de_passe));
        $this->assertNotSame('Password@123', $user->mot_de_passe);
    }

    public function test_l_inscription_refuse_un_email_et_un_cne_deja_utilises(): void
    {
        $etudiant = $this->createEtudiant(['email' => 'doublon@edulink.ma']);

        $this->stateful()->postJson('/api/auth/register', [
            'nom' => 'Test',
            'prenom' => 'Doublon',
            'email' => 'doublon@edulink.ma',
            'CNE' => 'CNE-DOUBLON-1',
            'filiere' => 'Génie informatique',
            'niveau' => '1ère année',
            'departement' => 'Informatique',
            'password' => 'Password@123',
            'password_confirmation' => 'Password@123',
        ])->assertStatus(422)->assertJsonValidationErrors(['email']);

        $this->stateful()->postJson('/api/auth/register', [
            'nom' => 'Test',
            'prenom' => 'Doublon',
            'email' => 'autre.email@edulink.ma',
            'CNE' => $etudiant->etudiant->CNE,
            'filiere' => 'Génie informatique',
            'niveau' => '1ère année',
            'departement' => 'Informatique',
            'password' => 'Password@123',
            'password_confirmation' => 'Password@123',
        ])->assertStatus(422)->assertJsonValidationErrors(['CNE']);
    }

    public function test_connexion_avec_un_mauvais_mot_de_passe_est_refusee(): void
    {
        $etudiant = $this->createEtudiant(['email' => 'login.test@edulink.ma']);

        $this->stateful()->postJson('/api/auth/login', [
            'email' => $etudiant->email,
            'password' => 'MauvaisMotDePasse',
        ])->assertStatus(422)->assertJsonValidationErrors(['email']);
    }

    public function test_connexion_reussie(): void
    {
        $etudiant = $this->createEtudiant(['email' => 'connexion@edulink.ma']);

        $this->stateful()->postJson('/api/auth/login', [
            'email' => $etudiant->email,
            'password' => 'Password@123',
        ])->assertOk()
            ->assertJsonPath('data.user.id_utilisateur', $etudiant->id_utilisateur)
            ->assertJsonPath('data.user.role', 'etudiant');
    }

    public function test_un_compte_desactive_ne_peut_pas_se_connecter(): void
    {
        $etudiant = $this->createEtudiant([
            'email' => 'desactive@edulink.ma',
            'statut' => 'desactive',
        ]);

        $this->stateful()->postJson('/api/auth/login', [
            'email' => $etudiant->email,
            'password' => 'Password@123',
        ])->assertStatus(422);
    }

    public function test_me_exige_une_authentification(): void
    {
        $this->getJson('/api/auth/me')->assertUnauthorized();

        $etudiant = $this->createEtudiant();
        Sanctum::actingAs($etudiant);

        $this->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.user.email', $etudiant->email);
    }

    public function test_deconnexion_retourne_un_succes(): void
    {
        $etudiant = $this->createEtudiant();
        Sanctum::actingAs($etudiant);

        $this->postJson('/api/auth/logout')->assertOk();
    }

    public function test_les_routes_sont_protegees_par_role(): void
    {
        $etudiant = $this->createEtudiant();
        Sanctum::actingAs($etudiant);

        $this->getJson('/api/dashboard/admin')->assertForbidden();
        $this->postJson('/api/clubs', ['nom' => 'Club interdit'])->assertForbidden();
        $this->getJson('/api/dashboard/student')->assertOk();
    }

    public function test_un_etudiant_ne_peut_pas_creer_un_club_via_l_api(): void
    {
        $etudiant = $this->createEtudiant();
        Sanctum::actingAs($etudiant);

        $this->postJson('/api/clubs', [
            'nom' => 'Club pirate',
            'description' => 'Tentative',
        ])->assertForbidden();

        $this->assertDatabaseMissing('CLUB', ['nom' => 'Club pirate']);
    }

    public function test_un_administrateur_accede_a_son_tableau_de_bord(): void
    {
        $admin = $this->createAdministrateur();
        Sanctum::actingAs($admin);

        $this->getJson('/api/dashboard/admin')
            ->assertOk()
            ->assertJsonStructure([
                'data' => ['stats' => ['utilisateurs', 'etudiants', 'clubs', 'demandes_en_attente']],
            ]);
    }

    public function test_un_etudiant_peut_modifier_son_profil_sans_changer_de_role(): void
    {
        $etudiant = $this->createEtudiant();
        Sanctum::actingAs($etudiant);

        $this->getJson('/api/profile')->assertOk()->assertJsonPath('data.user.role', 'etudiant');

        $this->putJson('/api/profile', [
            'nom' => 'NouveauNom',
            'prenom' => 'NouveauPrenom',
            'email' => $etudiant->email,
            'telephone' => '0699999999',
            'CNE' => $etudiant->etudiant->CNE,
            'filiere' => 'Génie logiciel',
            'niveau' => '2ème année',
            'departement' => 'Informatique',
            'role' => 'administrateur',
        ])->assertOk()->assertJsonPath('data.user.nom', 'NouveauNom');

        $etudiant->refresh();
        $this->assertSame('etudiant', $etudiant->role);
        $this->assertSame('NouveauNom', $etudiant->nom);
    }
}
