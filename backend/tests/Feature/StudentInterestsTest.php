<?php

namespace Tests\Feature;

use App\Models\Etudiant;
use App\Models\StudentInterest;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class StudentInterestsTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    public function test_student_receives_interests_prompt_and_can_save_selection(): void
    {
        $student = $this->createEtudiant();
        Sanctum::actingAs($student);

        $this->getJson('/api/profile')
            ->assertOk()
            ->assertJsonPath('data.user.profil.needs_interests_prompt', true)
            ->assertJsonPath('data.user.profil.interests', []);

        $this->getJson('/api/student/interests')
            ->assertOk()
            ->assertJsonCount(10, 'data.available')
            ->assertJsonPath('data.selected', [])
            ->assertJsonPath('data.completed', false);

        $this->putJson('/api/student/interests', ['interests' => ['inconnu']])
            ->assertUnprocessable()->assertJsonValidationErrors('interests.0');
        $this->putJson('/api/student/interests', ['interests' => ['sport', 'sport']])
            ->assertUnprocessable()->assertJsonValidationErrors('interests.1');

        $response = $this->putJson('/api/student/interests', ['interests' => ['technologie', 'sport']])
            ->assertOk()
            ->assertJsonPath('data.completed', true)
            ->assertJsonPath('data.selected', ['technologie', 'sport']);
        $this->assertEqualsCanonicalizing(['technologie', 'sport'], $response->json('data.user.profil.interests'));
        $response->assertJsonPath('data.user.profil.needs_interests_prompt', false);

        $this->assertDatabaseCount('STUDENT_INTEREST', 2);
        $this->assertDatabaseHas('STUDENT_INTEREST', ['id_utilisateur' => $student->id_utilisateur, 'interest' => 'technologie']);
        $this->assertDatabaseHas('STUDENT_INTEREST', ['id_utilisateur' => $student->id_utilisateur, 'interest' => 'sport']);
        $this->assertNotNull(Etudiant::findOrFail($student->id_utilisateur)->interests_completed_at);

        $this->getJson('/api/student/interests')
            ->assertOk()
            ->assertJsonPath('data.completed', true);
        $this->getJson('/api/profile')
            ->assertOk()
            ->assertJsonPath('data.user.profil.needs_interests_prompt', false);

        // Mise à jour ultérieure : le remplacement est complet.
        $this->putJson('/api/student/interests', ['interests' => ['musique']])
            ->assertOk()
            ->assertJsonPath('data.selected', ['musique']);
        $this->assertDatabaseCount('STUDENT_INTEREST', 1);
        $this->assertSame(1, StudentInterest::where('id_utilisateur', $student->id_utilisateur)->where('interest', 'musique')->count());
    }

    public function test_student_can_skip_prompt_once_and_it_stays_completed(): void
    {
        $student = $this->createEtudiant();
        Sanctum::actingAs($student);

        $this->postJson('/api/student/interests/skip')
            ->assertOk()
            ->assertJsonPath('data.completed', true)
            ->assertJsonPath('data.selected', []);

        $this->assertNotNull(Etudiant::findOrFail($student->id_utilisateur)->interests_completed_at);
        $this->getJson('/api/student/interests')
            ->assertOk()
            ->assertJsonPath('data.completed', true);
        $this->getJson('/api/profile')
            ->assertOk()
            ->assertJsonPath('data.user.profil.needs_interests_prompt', false);

        $this->postJson('/api/student/interests/skip')->assertOk();
    }

    public function test_only_authenticated_students_can_manage_interests(): void
    {
        $this->getJson('/api/student/interests')->assertUnauthorized();

        Sanctum::actingAs($this->createOrganisateur());
        $this->getJson('/api/student/interests')->assertForbidden();
        $this->putJson('/api/student/interests', ['interests' => ['sport']])->assertForbidden();
        $this->postJson('/api/student/interests/skip')->assertForbidden();

        Sanctum::actingAs($this->createAdministrateur());
        $this->getJson('/api/student/interests')->assertForbidden();
        $this->putJson('/api/student/interests', ['interests' => ['sport']])->assertForbidden();
    }
}
