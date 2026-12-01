<?php

namespace Tests\Feature;

use App\Models\Message;
use App\Models\OrganizerActivation;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class MessageControllerTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    public function test_student_contacts_only_include_active_organizers_in_search_and_directory(): void
    {
        $student = $this->createEtudiant(['prenom' => 'Current']);
        $hiddenStudent = $this->createEtudiant(['prenom' => 'HiddenStudent']);
        $this->createAdministrateur(['prenom' => 'HiddenAdmin']);
        $organizer = $this->createOrganisateur([
            'prenom' => 'VisibleOrganizer',
            'photo_profil' => '/uploads/organizer.jpg',
        ]);
        $this->createOrganisateur(['prenom' => 'InactiveOrganizer', 'statut' => 'desactive']);
        Message::create([
            'id_expediteur' => $student->getKey(),
            'id_destinataire' => $hiddenStudent->getKey(),
            'contenu' => 'Ancienne conversation étudiant.',
        ]);

        Sanctum::actingAs($student);

        $this->getJson('/api/messages/contacts')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id_utilisateur', $organizer->getKey())
            ->assertJsonPath('data.0.role', 'organisateur')
            ->assertJsonPath('data.0.prenom', 'VisibleOrganizer')
            ->assertJsonPath('data.0.photo_profil', url('/uploads/organizer.jpg'))
            ->assertJsonPath('data.0.fonction', 'Chargé de la vie associative');

        $this->getJson('/api/messages/contacts?q=HiddenStudent')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/messages/contacts?q=HiddenAdmin')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/messages/conversations')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_student_cannot_discover_or_message_an_organizer_waiting_for_activation(): void
    {
        $student = $this->createEtudiant();
        $pendingOrganizer = $this->createOrganisateur(['prenom' => 'PendingOrganizer']);
        OrganizerActivation::create([
            'id_utilisateur' => $pendingOrganizer->getKey(),
            'token_hash' => hash('sha256', 'activation-token'),
            'expires_at' => now()->addDay(),
            'sent_at' => now(),
        ]);

        Sanctum::actingAs($student);

        $this->getJson('/api/messages/contacts?q=PendingOrganizer')->assertOk()->assertJsonCount(0, 'data');
        $this->postJson('/api/messages', [
            'id_destinataire' => $pendingOrganizer->getKey(),
            'contenu' => 'Bonjour.',
        ])->assertForbidden();
        $this->getJson('/api/messages/with/'.$pendingOrganizer->getKey())->assertForbidden();
    }

    public function test_student_cannot_start_or_read_a_student_conversation_through_the_api(): void
    {
        $student = $this->createEtudiant();
        $otherStudent = $this->createEtudiant();

        Sanctum::actingAs($student);

        $this->postJson('/api/messages', [
            'id_destinataire' => $otherStudent->getKey(),
            'contenu' => 'Message privé',
        ])->assertForbidden();

        $this->getJson('/api/messages/with/'.$otherStudent->getKey())->assertForbidden();
        $this->postJson('/api/messages/with/'.$otherStudent->getKey().'/read')->assertForbidden();

        $this->assertDatabaseMissing('MESSAGE', [
            'id_expediteur' => $student->getKey(),
            'id_destinataire' => $otherStudent->getKey(),
        ]);
    }

    public function test_students_and_organizers_can_send_and_read_their_conversation(): void
    {
        $student = $this->createEtudiant();
        $organizer = $this->createOrganisateur();
        Sanctum::actingAs($student);

        $this->postJson('/api/messages', [
            'id_destinataire' => $organizer->getKey(),
            'contenu' => 'Bonjour, organisateur.',
        ])->assertCreated()->assertJsonPath('data.contenu', 'Bonjour, organisateur.');

        $this->assertDatabaseHas('MESSAGE', [
            'id_expediteur' => $student->getKey(),
            'id_destinataire' => $organizer->getKey(),
            'contenu' => 'Bonjour, organisateur.',
        ]);

        Sanctum::actingAs($organizer);
        $this->getJson('/api/messages/with/'.$student->getKey())
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id_expediteur', $student->getKey());
        $this->postJson('/api/messages/with/'.$student->getKey().'/read')->assertOk();
        $this->assertDatabaseHas('MESSAGE', [
            'id_expediteur' => $student->getKey(),
            'id_destinataire' => $organizer->getKey(),
            'statut_lecture' => true,
        ]);

        $this->postJson('/api/messages', [
            'id_destinataire' => $student->getKey(),
            'contenu' => 'Bonjour, étudiant.',
        ])->assertCreated();

        $this->getJson('/api/messages/with/'.$student->getKey())
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_organizer_contacts_keep_active_students_and_organizers_but_exclude_administrators(): void
    {
        $organizer = $this->createOrganisateur();
        $student = $this->createEtudiant();
        $otherOrganizer = $this->createOrganisateur();
        $this->createAdministrateur();
        $this->createEtudiant(['statut' => 'desactive']);

        Sanctum::actingAs($organizer);

        $this->getJson('/api/messages/contacts')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['id_utilisateur' => $student->getKey(), 'role' => 'etudiant'])
            ->assertJsonFragment(['id_utilisateur' => $otherOrganizer->getKey(), 'role' => 'organisateur']);
    }

    public function test_guests_receive_401_when_requesting_message_contacts(): void
    {
        $this->getJson('/api/messages/contacts')->assertUnauthorized();
    }
}
