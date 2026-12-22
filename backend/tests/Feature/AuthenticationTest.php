<?php

namespace Tests\Feature;

use App\Mail\RegistrationVerificationCode;
use App\Models\Administrateur;
use App\Models\Filiere;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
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
        Mail::fake();
        $response = $this->stateful()->postJson('/api/auth/register', [
            'nom' => 'Alaoui',
            'prenom' => 'Yassine',
            'email' => 'yassine.alaoui@usms.ac.ma',
            'CNE' => 'CNE-REG-0001',
            'telephone' => '0612345678',
            'id_filiere' => Filiere::firstOrCreate(['nom' => 'Génie informatique'], ['active' => true])->getKey(),
            'departement' => 'Informatique',
            'password' => 'Password@123',
            'password_confirmation' => 'Password@123',
            'role' => 'administrateur',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.verification_required', true)
            ->assertJsonPath('data.email', 'yassine.alaoui@usms.ac.ma');

        $this->assertArrayNotHasKey('user', $response->json('data'));
        $this->assertGuest('web');

        // Aucun compte réel n'est créé avant la vérification de l'adresse.
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => 'yassine.alaoui@usms.ac.ma']);
        $this->assertDatabaseHas('PENDING_REGISTRATION', [
            'email' => 'yassine.alaoui@usms.ac.ma',
            'role' => 'etudiant',
        ]);

        $code = RegistrationVerificationCode::class;
        $mail = Mail::sent($code)->last();

        $this->stateful()->postJson('/api/auth/verify-email', [
            'email' => 'yassine.alaoui@usms.ac.ma',
            'code' => $mail->code,
        ])->assertOk()->assertJsonPath('data.account_created', true);

        $this->assertDatabaseHas('UTILISATEUR', [
            'email' => 'yassine.alaoui@usms.ac.ma',
            'role' => 'etudiant',
        ]);
        $user = User::query()->where('email', 'yassine.alaoui@usms.ac.ma')->firstOrFail();
        $this->assertNull($user->etudiant->getRawOriginal('CNE'));
        $this->assertSame(0, Administrateur::where('id_utilisateur', $user->id_utilisateur)->count());
        $this->assertTrue(Hash::check('Password@123', $user->mot_de_passe));
        $this->assertNotSame('Password@123', $user->mot_de_passe);
    }

    public function test_l_inscription_refuse_un_email_utilise_et_ignore_un_ancien_cne(): void
    {
        Mail::fake();
        $etudiant = $this->createEtudiant(['email' => 'doublon@usms.ac.ma']);

        $this->stateful()->postJson('/api/auth/register', [
            'nom' => 'Test',
            'prenom' => 'Doublon',
            'email' => 'doublon@usms.ac.ma',
            'CNE' => 'CNE-DOUBLON-1',
            'id_filiere' => Filiere::firstOrCreate(['nom' => 'Génie informatique'], ['active' => true])->getKey(),
            'departement' => 'Informatique',
            'password' => 'Password@123',
            'password_confirmation' => 'Password@123',
        ])->assertStatus(422)->assertJsonValidationErrors(['email']);

        $this->stateful()->postJson('/api/auth/register', [
            'nom' => 'Test',
            'prenom' => 'Doublon',
            'email' => 'autre.email@usms.ac.ma',
            'CNE' => $etudiant->etudiant->CNE,
            'id_filiere' => Filiere::firstOrCreate(['nom' => 'Génie informatique'], ['active' => true])->getKey(),
            'departement' => 'Informatique',
            'password' => 'Password@123',
            'password_confirmation' => 'Password@123',
        ])->assertCreated();

        $this->assertDatabaseMissing('UTILISATEUR', ['email' => 'autre.email@usms.ac.ma']);
        $mail = Mail::sent(RegistrationVerificationCode::class)->last();
        $this->stateful()->postJson('/api/auth/verify-email', [
            'email' => 'autre.email@usms.ac.ma',
            'code' => $mail->code,
        ])->assertOk();

        $this->assertNull(User::where('email', 'autre.email@usms.ac.ma')->firstOrFail()->etudiant->getRawOriginal('CNE'));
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
            ])
            ->assertJsonPath('data.stats.demandes_organisateurs_en_attente', 0);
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
            'id_filiere' => Filiere::firstOrCreate(['nom' => 'Génie logiciel'], ['active' => true])->getKey(),
            'departement' => 'Informatique',
            'role' => 'administrateur',
        ])->assertOk()->assertJsonPath('data.user.nom', 'NouveauNom');

        $etudiant->refresh();
        $this->assertSame('etudiant', $etudiant->role);
        $this->assertSame('NouveauNom', $etudiant->nom);
    }
}
