<?php

namespace Tests\Feature;

use App\Mail\RegistrationVerificationCode;
use App\Models\Filiere;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class AcademicLevelsRemovalTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    public function test_level_catalogue_and_student_level_columns_are_removed(): void
    {
        $this->assertFalse(Schema::hasTable('NIVEAU'));
        $this->assertFalse(Schema::hasColumn('ETUDIANT', 'niveau'));
        $this->assertFalse(Schema::hasColumn('ETUDIANT', 'id_niveau'));
        $this->assertFalse(Schema::hasColumn('PENDING_REGISTRATION', 'id_niveau'));
    }

    public function test_students_register_and_verify_without_levels_and_without_cne(): void
    {
        Mail::fake();
        $program = Filiere::factory()->create();
        $payload = [
            'nom' => 'Campus', 'prenom' => 'Étudiant', 'email' => 'without-level@usms.ac.ma',
            'id_filiere' => $program->getKey(),
            'password' => 'Password@123', 'password_confirmation' => 'Password@123',
        ];

        $this->postJson('/api/auth/register', $payload)->assertCreated()->assertJsonPath('data.verification_required', true);
        $firstCode = Mail::sent(RegistrationVerificationCode::class)->last()->code;
        $this->postJson('/api/auth/register', [
            ...$payload, 'email' => 'retired-level@usms.ac.ma',
            'id_niveau' => ['ignored'], 'niveau' => ['ignored'], 'CNE' => ['ignored'],
            'telephone' => ['ignored'], 'departement' => ['ignored'],
        ])->assertCreated();
        $secondCode = Mail::sent(RegistrationVerificationCode::class)->last()->code;

        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $payload['email']]);
        $this->assertDatabaseHas('PENDING_REGISTRATION', ['email' => $payload['email'], 'id_filiere' => $program->getKey()]);

        foreach ([$payload['email'] => $firstCode, 'retired-level@usms.ac.ma' => $secondCode] as $email => $code) {
            $this->postJson('/api/auth/verify-email', compact('email', 'code'))->assertOk()
                ->assertJsonPath('data.user.profil.id_filiere', $program->getKey())
                ->assertJsonMissingPath('data.user.profil.niveau')
                ->assertJsonMissingPath('data.user.profil.id_niveau')
                ->assertJsonMissingPath('data.user.profil.niveau_actif');
            $user = User::where('email', $email)->firstOrFail();
            $this->assertDatabaseHas('ETUDIANT', [
                'id_utilisateur' => $user->getKey(), 'id_filiere' => $program->getKey(),
                'CNE' => null, 'departement' => null,
            ]);
            $this->assertNull($user->telephone);
        }

        Mail::assertSent(RegistrationVerificationCode::class, 2);
    }

    #[TestWith(['profile'])]
    #[TestWith(['admin'])]
    public function test_student_edits_ignore_retired_level_fields_and_preserve_other_data(string $actor): void
    {
        $student = $this->createEtudiant(['email' => 'level-removed@usms.ac.ma']);
        $program = Filiere::factory()->create();
        $before = (array) DB::table('ETUDIANT')->where('id_utilisateur', $student->getKey())->first();
        $phone = $student->telephone;
        $path = $actor === 'profile' ? '/api/profile' : '/api/admin/users/'.$student->getKey();
        Sanctum::actingAs($actor === 'profile' ? $student : $this->createAdministrateur());

        $this->putJson($path, [
            'nom' => 'Modifié', 'prenom' => $student->prenom, 'email' => $student->email,
            'id_filiere' => $program->getKey(), 'id_niveau' => ['ignored'], 'niveau' => 'Ignoré',
        ])->assertOk()->assertJsonPath('data.user.nom', 'Modifié')
            ->assertJsonPath('data.user.profil.id_filiere', $program->getKey())
            ->assertJsonMissingPath('data.user.profil.niveau')
            ->assertJsonMissingPath('data.user.profil.id_niveau')
            ->assertJsonMissingPath('data.user.profil.niveau_actif');

        $this->assertDatabaseHas('ETUDIANT', [...$before, 'id_filiere' => $program->getKey()]);
        $this->assertSame($phone, $student->fresh()->telephone);
    }

    #[TestWith(['guest'])]
    #[TestWith(['admin'])]
    public function test_retired_level_endpoints_return_404(string $actor): void
    {
        if ($actor === 'admin') {
            Sanctum::actingAs($this->createAdministrateur());
        }

        $this->getJson('/api/public/niveaux')->assertNotFound();
        foreach ([['GET', ''], ['POST', ''], ['PUT', '/1'], ['PATCH', '/1'], ['DELETE', '/1']] as [$method, $suffix]) {
            $this->json($method, '/api/admin/niveaux'.$suffix, ['nom' => 'Retiré', 'active' => true])->assertNotFound();
        }
    }

    public function test_account_provisioning_requires_only_the_program_catalogue(): void
    {
        $program = Filiere::factory()->create();

        $this->artisan('edulink:create-user', [
            'role' => 'etudiant', 'email' => 'command@usms.ac.ma', 'nom' => 'Campus', 'prenom' => 'CLI',
            '--password' => 'Password@123', '--filiere' => $program->getKey(),
        ])->assertSuccessful();

        $user = User::where('email', 'command@usms.ac.ma')->firstOrFail();
        $this->assertDatabaseHas('ETUDIANT', ['id_utilisateur' => $user->getKey(), 'id_filiere' => $program->getKey(), 'CNE' => null]);
    }

    public function test_account_provisioning_still_rejects_an_inactive_program(): void
    {
        $program = Filiere::factory()->create(['active' => false]);

        $this->artisan('edulink:create-user', [
            'role' => 'etudiant', 'email' => 'command-inactive@usms.ac.ma', 'nom' => 'Campus', 'prenom' => 'CLI',
            '--password' => 'Password@123', '--filiere' => $program->getKey(),
        ])->assertFailed();

        $this->assertDatabaseMissing('UTILISATEUR', ['email' => 'command-inactive@usms.ac.ma']);
    }
}
