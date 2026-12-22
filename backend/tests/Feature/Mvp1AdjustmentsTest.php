<?php

namespace Tests\Feature;

use App\Mail\RegistrationVerificationCode;
use App\Models\DemandeReservation;
use App\Models\Evenement;
use App\Models\Filiere;
use App\Models\Materiel;
use App\Models\Notification;
use App\Models\Reservation;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class Mvp1AdjustmentsTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    private function registration(): array
    {
        return [
            'nom' => 'Étudiant', 'prenom' => 'Campus', 'email' => 'nouveau@usms.ac.ma',
            'id_filiere' => Filiere::factory()->create()->getKey(),
            'password' => 'Password@123', 'password_confirmation' => 'Password@123',
        ];
    }

    public function test_registration_links_an_active_program_without_retired_fields_and_keeps_otp(): void
    {
        Mail::fake();
        $payload = $this->registration();

        $this->postJson('/api/auth/register', $payload)->assertCreated()->assertJsonPath('data.verification_required', true);
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $payload['email']]);
        $mail = Mail::sent(RegistrationVerificationCode::class)->last();
        $this->postJson('/api/auth/verify-email', ['email' => $payload['email'], 'code' => $mail->code])->assertOk();

        $student = User::where('email', $payload['email'])->firstOrFail();
        $this->assertDatabaseHas('ETUDIANT', ['id_utilisateur' => $student->getKey(), 'id_filiere' => $payload['id_filiere']]);
        $this->assertNull($student->telephone);
        $this->assertNull($student->etudiant->getRawOriginal('departement'));
        Mail::assertSent(RegistrationVerificationCode::class);
    }

    #[TestWith(['missing'])]
    #[TestWith(['unknown'])]
    #[TestWith(['inactive'])]
    #[TestWith(['text'])]
    public function test_registration_rejects_unavailable_or_free_text_programs(string $case): void
    {
        $payload = $this->registration();
        $payload['id_filiere'] = match ($case) {
            'missing' => null, 'unknown' => 999999999,
            'inactive' => Filiere::factory()->create(['active' => false])->getKey(), default => 'Informatique',
        };

        $this->postJson('/api/auth/register', $payload)->assertUnprocessable()->assertJsonValidationErrors('id_filiere');

        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $payload['email']]);
    }

    public function test_admin_crud_preserves_students_on_rename_deactivation_and_reactivation(): void
    {
        Sanctum::actingAs($this->createAdministrateur());
        $id = $this->postJson('/api/admin/filieres', ['nom' => ' Informatique ', 'active' => true])
            ->assertCreated()->assertJsonPath('data.nom', 'Informatique')->json('data.id_filiere');
        $student = $this->createEtudiant();
        $student->etudiant->update(['id_filiere' => $id]);

        $this->putJson('/api/admin/filieres/'.$id, ['nom' => 'Génie logiciel', 'active' => true])->assertOk()->assertJsonPath('data.etudiants_count', 1);
        $this->assertSame('Génie logiciel', $student->etudiant->fresh()->filiere);
        $this->deleteJson('/api/admin/filieres/'.$id)->assertOk();
        $this->assertDatabaseHas('FILIERE', ['id_filiere' => $id, 'active' => false]);
        $this->assertDatabaseHas('ETUDIANT', ['id_utilisateur' => $student->getKey(), 'id_filiere' => $id]);
        $this->getJson('/api/admin/filieres?q=logiciel')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/public/filieres')->assertOk()->assertJsonCount(0, 'data');
        $this->patchJson('/api/admin/filieres/'.$id, ['nom' => 'Génie logiciel', 'active' => true])->assertOk();
        $this->getJson('/api/public/filieres')->assertOk()->assertJsonPath('data.0.id_filiere', $id);
    }

    public function test_program_validation_and_public_listing_respect_the_catalogue(): void
    {
        Sanctum::actingAs($this->createAdministrateur());
        $existing = Filiere::factory()->create(['nom' => 'Arts']);
        $other = Filiere::factory()->create(['nom' => 'Zoologie']);
        Filiere::factory()->create(['active' => false]);

        $this->postJson('/api/admin/filieres', ['nom' => '   ', 'active' => true])->assertUnprocessable()->assertJsonValidationErrors('nom');
        $this->putJson('/api/admin/filieres/'.$other->getKey(), ['nom' => $existing->nom, 'active' => true])->assertUnprocessable()->assertJsonValidationErrors('nom');
        $this->postJson('/api/admin/filieres', ['nom' => 'Sciences', 'active' => 'oui'])->assertUnprocessable()->assertJsonValidationErrors('active');
        $this->putJson('/api/admin/filieres/999999', ['nom' => 'Sciences', 'active' => true])->assertNotFound();
        $this->assertSame('Zoologie', $other->fresh()->nom);
        $this->getJson('/api/public/filieres')->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('data.0.nom', 'Arts')->assertJsonMissingPath('data.0.etudiants_count');
    }

    #[TestWith(['guest'])]
    #[TestWith(['etudiant'])]
    #[TestWith(['organisateur'])]
    #[TestWith(['disabled_admin'])]
    public function test_program_management_requires_an_active_administrator(string $role): void
    {
        $item = Filiere::factory()->create();
        $user = match ($role) {
            'etudiant' => $this->createEtudiant(), 'organisateur' => $this->createOrganisateur(),
            'disabled_admin' => $this->createAdministrateur(['statut' => 'desactive']), default => null,
        };
        if ($user) {
            Sanctum::actingAs($user);
        }

        foreach ([['GET', ''], ['POST', ''], ['PUT', '/'.$item->getKey()], ['DELETE', '/'.$item->getKey()]] as [$method, $suffix]) {
            $this->json($method, '/api/admin/filieres'.$suffix, ['nom' => 'Interdit', 'active' => false])->assertStatus($user ? 403 : 401);
        }
        $this->assertDatabaseHas('FILIERE', ['id_filiere' => $item->getKey(), 'nom' => $item->nom, 'active' => true]);
    }

    public function test_profile_and_admin_edits_preserve_legacy_data_and_allow_only_active_or_current_program(): void
    {
        $student = $this->createEtudiant(['email' => 'profil@usms.ac.ma']);
        $current = Filiere::factory()->create(['active' => false]);
        $other = Filiere::factory()->create(['active' => false]);
        $active = Filiere::factory()->create();
        $student->etudiant->update(['id_filiere' => $current->getKey()]);
        $before = DB::table('ETUDIANT')->where('id_utilisateur', $student->getKey())->first();
        $phone = $student->telephone;
        $payload = ['nom' => 'Modifié', 'prenom' => $student->prenom, 'email' => $student->email, 'CNE' => $before->CNE,
            'id_filiere' => $current->getKey(), 'telephone' => ['ignored'], 'departement' => ['ignored']];
        Sanctum::actingAs($student);

        $this->putJson('/api/profile', $payload)->assertOk()->assertJsonMissingPath('data.user.telephone')
            ->assertJsonMissingPath('data.user.profil.departement')->assertJsonPath('data.user.profil.id_filiere', $current->getKey());
        $this->putJson('/api/profile', [...$payload, 'id_filiere' => $other->getKey()])->assertUnprocessable()->assertJsonValidationErrors('id_filiere');
        $this->putJson('/api/profile', [...$payload, 'id_filiere' => $active->getKey()])->assertOk()->assertJsonPath('data.user.profil.filiere', $active->nom);
        $this->getJson('/api/auth/me')->assertOk()->assertJsonMissingPath('data.user.telephone')->assertJsonMissingPath('data.user.profil.departement');
        Sanctum::actingAs($this->createAdministrateur());
        $this->patchJson('/api/admin/users/'.$student->getKey(), [...$payload, 'id_filiere' => $other->getKey()])->assertUnprocessable();
        $this->patchJson('/api/admin/users/'.$student->getKey(), [...$payload, 'id_filiere' => $active->getKey()])->assertOk()
            ->assertJsonMissingPath('data.user.telephone')->assertJsonMissingPath('data.user.profil.departement');
        $this->assertSame($phone, $student->fresh()->telephone);
        $this->assertDatabaseHas('ETUDIANT', ['id_utilisateur' => $student->getKey(), 'departement' => $before->departement, 'filiere' => $before->filiere]);
    }

    public function test_events_hide_quantities_keep_capacity_limits_and_preserve_authorized_participants(): void
    {
        $event = Evenement::factory()->create(['capacite_maximale' => 1]);
        $this->getJson('/api/public/events/'.$event->getKey())->assertOk()->assertJsonPath('data.inscriptions_statut', 'ouvertes');
        Sanctum::actingAs($this->createEtudiant());
        $this->getJson('/api/events/'.$event->getKey())->assertOk()->assertJsonPath('data.inscriptions_statut', 'ouvertes')
            ->assertJsonMissingPath('data.capacite_maximale')->assertJsonMissingPath('data.inscriptions_count')->assertJsonMissingPath('data.places_disponibles');
        $this->postJson('/api/events/'.$event->getKey().'/registrations')->assertCreated();
        $this->getJson('/api/events')->assertOk()->assertJsonPath('data.0.inscriptions_statut', 'complet')->assertJsonPath('data.0.permissions.inscrire', false)
            ->assertJsonMissingPath('data.0.capacite_maximale')->assertJsonMissingPath('data.0.inscriptions_count');
        $this->getJson('/api/public/events/'.$event->getKey())->assertOk()->assertJsonPath('data.inscriptions_statut', 'complet')->assertJsonMissingPath('data.capacite_maximale');
        Sanctum::actingAs($this->createEtudiant());
        $this->postJson('/api/events/'.$event->getKey().'/registrations')->assertUnprocessable();
        $this->getJson('/api/events/'.$event->getKey().'/participants')->assertForbidden();
        Sanctum::actingAs($event->createur);
        $this->getJson('/api/events/'.$event->getKey().'/participants')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/events/'.$event->getKey())->assertOk()->assertJsonPath('data.capacite_maximale', 1)->assertJsonPath('data.inscriptions_count', 1);
        $event->update(['date_limite_inscription' => now()->subMinute()]);
        $this->getJson('/api/public/events/'.$event->getKey())->assertOk()->assertJsonPath('data.inscriptions_statut', 'fermees');
    }

    #[TestWith(['guest'])]
    #[TestWith(['etudiant'])]
    #[TestWith(['organisateur'])]
    #[TestWith(['administrateur'])]
    public function test_equipment_api_is_unreachable_and_existing_data_survives(string $role): void
    {
        $equipment = Materiel::factory()->create();
        $reservation = Reservation::factory()->create(['id_materiel' => $equipment->getKey()]);
        $request = DemandeReservation::factory()->create(['id_materiel' => $equipment->getKey()]);
        $user = match ($role) {
            'etudiant' => $this->createEtudiant(), 'organisateur' => $this->createOrganisateur(),
            'administrateur' => $this->createAdministrateur(), default => null,
        };
        if ($user) {
            Sanctum::actingAs($user);
        }
        foreach (['categories', 'categories/1', 'equipment', 'equipment/'.$equipment->getKey(), 'reservations', 'reservations/'.$reservation->getKey().'/cancel',
            'reservation-requests', 'reservation-requests/'.$request->getKey().'/cancel', 'reservation-requests/'.$request->getKey().'/decision'] as $path) {
            foreach (['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as $method) {
                $this->json($method, '/api/'.$path)->assertNotFound();
            }
        }
        $this->assertModelExists($equipment);
        $this->assertModelExists($reservation);
        $this->assertModelExists($request);
    }

    public function test_retired_notifications_and_statistics_are_excluded_without_mutating_old_records(): void
    {
        $student = $this->createEtudiant();
        $old = Notification::factory()->create(['id_destinataire' => $student->getKey(), 'type_notification' => 'decision_reservation']);
        Notification::factory()->create(['id_destinataire' => $student->getKey()]);
        Sanctum::actingAs($student);

        $this->getJson('/api/notifications')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('unread_count', 1);
        $this->postJson('/api/notifications/'.$old->getKey().'/read')->assertNotFound();
        $this->postJson('/api/notifications/read-all')->assertOk()->assertJsonPath('data.updated', 1);
        $this->assertFalse($old->fresh()->statut_lecture);
        $this->getJson('/api/dashboard/operations')->assertOk()->assertJsonMissingPath('data.reservations')
            ->assertJsonMissingPath('data.stats.reservations')->assertJsonMissingPath('data.stats.materiels')
            ->assertJsonMissingPath('data.stats.demandes_reservation_en_attente')->assertJsonPath('data.stats.notifications_non_lues', 0);
    }

    public function test_migration_backfills_legacy_programs_without_overwriting_original_data(): void
    {
        $first = $this->createEtudiant();
        $second = $this->createEtudiant();
        DB::table('ETUDIANT')->where('id_utilisateur', $first->getKey())->update(['filiere' => '  Sciences historiques  ']);
        DB::table('ETUDIANT')->where('id_utilisateur', $second->getKey())->update(['filiere' => 'Sciences historiques']);
        $before = DB::table('ETUDIANT')->whereIn('id_utilisateur', [$first->getKey(), $second->getKey()])->get()->map(fn ($row) => (array) $row);
        $migration = require database_path('migrations/2026_12_04_223430_create_filieres_and_link_students.php');

        $migration->up();
        $migration->up();

        $id = Filiere::where('nom', 'Sciences historiques')->sole()->getKey();
        foreach ($before as $row) {
            $this->assertDatabaseHas('ETUDIANT', [...$row, 'id_filiere' => $id]);
        }
        $this->assertSame(2, Filiere::findOrFail($id)->etudiants()->count());
    }
}
