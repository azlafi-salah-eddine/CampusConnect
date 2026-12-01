<?php

namespace Tests\Feature;

use App\Mail\StudentVerificationCode;
use App\Models\StudentEmailVerification;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class AdminUserManagementTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withHeaders(['Origin' => 'http://localhost:5173', 'Referer' => 'http://localhost:5173/']);
    }

    private function admin(): User
    {
        $admin = $this->createAdministrateur();
        Sanctum::actingAs($admin);

        return $admin;
    }

    public function test_students_and_organizers_cannot_access_admin_user_endpoints(): void
    {
        $student = $this->createEtudiant();
        Sanctum::actingAs($student);
        $this->getJson('/api/admin/users')->assertForbidden();
        $this->postJson('/api/admin/users/'.$student->id_utilisateur.'/deactivate')->assertForbidden();
        $this->postJson('/api/admin/users/organisateurs', [
            'nom' => 'Interdit', 'prenom' => 'Test', 'email' => 'interdit@example.com',
        ])->assertForbidden();

        $organizer = $this->createOrganisateur();
        Sanctum::actingAs($organizer);
        $this->getJson('/api/admin/users')->assertForbidden();
        $this->getJson('/api/admin/users/'.$student->id_utilisateur)->assertForbidden();
    }

    public function test_administrator_can_list_search_filter_and_paginate_users(): void
    {
        $this->admin();
        $marker = 'Recherche'.bin2hex(random_bytes(4));
        $student = $this->createEtudiant([
            'nom' => $marker,
            'email' => strtolower($marker).'@usms.ac.ma',
        ]);
        $this->createOrganisateur();

        $this->getJson('/api/admin/users?q='.$marker)
            ->assertOk()
            ->assertJsonPath('data.users.0.id_utilisateur', $student->id_utilisateur)
            ->assertJsonPath('data.users.0.role', 'etudiant')
            ->assertJsonPath('data.meta.total', 1);

        $this->getJson('/api/admin/users?q='.$student->email)
            ->assertOk()->assertJsonPath('data.meta.total', 1);

        $this->getJson('/api/admin/users?role=organisateur&per_page=5')
            ->assertOk()->assertJsonPath('data.meta.per_page', 5)
            ->assertJsonMissing(['role' => 'etudiant']);

        $this->getJson('/api/admin/users?q='.$marker.'&statut=desactive')
            ->assertOk()
            ->assertJsonPath('data.meta.total', 0);

        $this->getJson('/api/admin/users?q='.$marker.'&verification=en_attente')
            ->assertOk()
            ->assertJsonPath('data.meta.total', 0);

        $this->getJson('/api/admin/users?q='.$marker.'&verification=non_requise')
            ->assertOk()
            ->assertJsonPath('data.meta.total', 1);
    }

    public function test_administrator_can_view_details_without_sensitive_fields(): void
    {
        $this->admin();
        $student = $this->createEtudiant(['email' => 'details@usms.ac.ma']);

        $response = $this->getJson('/api/admin/users/'.$student->id_utilisateur)
            ->assertOk()
            ->assertJsonPath('data.user.profil.CNE', $student->etudiant->CNE)
            ->assertJsonStructure([
                'data' => ['user' => [
                    'id_utilisateur', 'nom_complet', 'email', 'role', 'role_label',
                    'statut', 'statut_label', 'date_creation', 'email_verification',
                ]],
            ]);

        $payload = $response->getContent();
        $this->assertStringNotContainsString('mot_de_passe', $payload);
        $this->assertStringNotContainsString('otp_hash', $payload);
        $this->assertStringNotContainsString('reset_token', $payload);
        $this->assertStringNotContainsString('token_hash', $payload);
    }

    public function test_administrator_can_edit_permitted_fields_and_cannot_change_role(): void
    {
        $this->admin();
        $student = $this->createEtudiant(['email' => 'edition@usms.ac.ma']);

        $payload = [
            'nom' => 'NouveauNom',
            'prenom' => 'NouveauPrenom',
            'email' => 'edition@usms.ac.ma',
            'telephone' => '0699999999',
            'CNE' => $student->etudiant->CNE,
            'filiere' => 'Génie logiciel',
            'niveau' => '2ème année',
            'departement' => 'Informatique',
        ];

        // Toute tentative de changement de rôle est explicitement refusée.
        $this->patchJson('/api/admin/users/'.$student->id_utilisateur, [...$payload, 'role' => 'administrateur'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('role');
        $this->assertSame('etudiant', $student->fresh()->role);

        $this->patchJson('/api/admin/users/'.$student->id_utilisateur, $payload)
            ->assertOk()->assertJsonPath('data.user.nom', 'NouveauNom');

        $student->refresh();
        $this->assertSame('etudiant', $student->role);
        $this->assertSame('NouveauNom', $student->nom);
        $this->assertSame('Génie logiciel', $student->etudiant->filiere);
        $this->assertSame(0, User::where('role', 'administrateur')->whereKey($student->id_utilisateur)->count());
    }

    public function test_administrator_can_deactivate_and_activate_an_account(): void
    {
        $this->admin();
        $student = $this->createEtudiant(['email' => 'cycle@usms.ac.ma']);

        $this->postJson('/api/admin/users/'.$student->id_utilisateur.'/deactivate')
            ->assertOk()->assertJsonPath('data.user.statut', 'desactive');
        $this->assertDatabaseHas('UTILISATEUR', [
            'id_utilisateur' => $student->id_utilisateur,
            'statut' => 'desactive',
            'email' => 'cycle@usms.ac.ma',
        ]);

        $this->postJson('/api/auth/login', [
            'email' => 'cycle@usms.ac.ma',
            'password' => 'Password@123',
        ])->assertUnprocessable();

        $this->postJson('/api/admin/users/'.$student->id_utilisateur.'/activate')
            ->assertOk()->assertJsonPath('data.user.statut', 'actif');
        $this->assertSame('actif', $student->fresh()->statut);
    }

    public function test_administrator_cannot_deactivate_their_own_account(): void
    {
        $admin = $this->admin();

        $this->postJson('/api/admin/users/'.$admin->id_utilisateur.'/deactivate')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('user');

        $this->assertSame('actif', $admin->fresh()->statut);
    }

    public function test_last_active_administrator_cannot_be_deactivated(): void
    {
        $admin = $this->admin();

        // Neutralise les autres administrateurs dans la transaction de test.
        User::query()
            ->where('role', 'administrateur')
            ->whereKeyNot($admin->id_utilisateur)
            ->update(['statut' => 'desactive']);

        $this->assertSame(1, User::where('role', 'administrateur')->where('statut', 'actif')->count());

        $this->postJson('/api/admin/users/'.$admin->id_utilisateur.'/deactivate')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('user');

        $this->assertSame('actif', $admin->fresh()->statut);
    }

    public function test_student_email_change_requires_a_new_otp_verification(): void
    {
        Mail::fake();
        $this->admin();
        $student = $this->createEtudiant(['email' => 'ancienne@usms.ac.ma']);

        $this->patchJson('/api/admin/users/'.$student->id_utilisateur, [
            'nom' => $student->nom,
            'prenom' => $student->prenom,
            'email' => 'nouvelle@usms.ac.ma',
            'telephone' => $student->telephone,
            'CNE' => $student->etudiant->CNE,
            'filiere' => $student->etudiant->filiere,
            'niveau' => $student->etudiant->niveau,
            'departement' => $student->etudiant->departement,
        ])->assertOk()
            ->assertJsonPath('data.mail_sent', true)
            ->assertJsonPath('data.verification_required', true);

        $record = StudentEmailVerification::findOrFail($student->id_utilisateur);
        $this->assertNull($record->verified_at);
        $this->assertSame('nouvelle@usms.ac.ma', $record->email);
        $this->assertTrue($student->fresh()->needsEmailVerification());
        Mail::assertSent(StudentVerificationCode::class);
    }
}
