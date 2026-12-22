<?php

namespace Tests\Feature;

use App\Models\Adhesion;
use App\Models\Categorie;
use App\Models\Club;
use App\Models\DesignationResponsable;
use App\Models\Evenement;
use App\Models\Inscription;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class PublicCampusTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    public function test_guests_can_search_and_paginate_active_clubs_without_receiving_member_data(): void
    {
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin, ['nom' => 'Campus Alpha']);
        $this->createClub($admin, ['nom' => 'Campus Beta']);
        $archived = $this->createClub($admin, ['nom' => 'Campus Archives', 'statut' => 'archive']);
        $student = $this->createEtudiant();
        $this->addAcceptedMember($student, $club);
        Adhesion::create(['id_etudiant' => $this->createEtudiant()->getKey(), 'id_club' => $club->getKey(), 'statut' => 'en_attente']);

        $this->getJson('/api/public/clubs?q=Campus&per_page=1')
            ->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.id_club', $club->getKey());
        $this->getJson('/api/public/clubs/'.$club->getKey())->assertOk()->assertExactJson(['data' => [
            'id_club' => $club->getKey(),
            'nom' => $club->nom,
            'description' => $club->description,
            'logo_url' => null,
            'date_creation' => $club->date_creation->toDateString(),
            'membres_count' => 1,
        ]]);
        $this->getJson('/api/public/clubs/'.$archived->getKey())->assertNotFound();
        $this->getJson('/api/public/clubs?per_page=51')->assertUnprocessable()->assertJsonValidationErrors('per_page');
        $this->postJson('/api/clubs/'.$club->getKey().'/adhesions')->assertUnauthorized();
    }

    public function test_guests_only_see_published_events_from_visible_clubs_or_the_university(): void
    {
        $this->travelTo(now()->startOfDay()->addHours(11));
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);
        $archived = $this->createClub($admin);
        $responsible = $this->responsibleFor($admin, $club);
        $archiveResponsible = $this->responsibleFor($admin, $archived);
        $organizer = $this->createOrganisateur();
        $category = Categorie::factory()->create(['nom_categorie' => 'Sciences']);
        $factory = Evenement::factory()->state(['id_createur' => $organizer->getKey()]);
        $event = $factory->create(['id_club' => $club->getKey(), 'id_categorie' => $category->getKey(), 'id_createur' => $responsible->getKey()]);
        $draft = $factory->create(['statut' => 'brouillon']);
        $hidden = $factory->create(['id_club' => $archived->getKey(), 'id_createur' => $archiveResponsible->getKey()]);
        $archived->update(['statut' => 'archive']);
        $cancelled = $factory->create(['statut' => 'annule']);
        $started = $factory->create(['date_debut' => today()->toDateString(), 'date_fin' => today()->toDateString()]);
        $next = $factory->create(['date_debut' => today()->toDateString(), 'date_fin' => today()->toDateString(),
            'heure_debut' => '15:00', 'heure_fin' => '16:00']);

        $this->getJson('/api/public/events?per_page=1')->assertOk()->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.id_evenement', $next->getKey());
        $this->getJson('/api/public/events?q=Sciences')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/public/events/'.$event->getKey())->assertOk()->assertExactJson(['data' => [
            'id_evenement' => $event->getKey(),
            'titre' => $event->titre,
            'description' => $event->description,
            'date_debut' => $event->date_debut->toDateString(),
            'date_fin' => $event->date_fin->toDateString(),
            'heure_debut' => '10:00',
            'heure_fin' => '12:00',
            'lieu' => $event->lieu,
            'statut' => 'publie',
            'inscriptions_statut' => 'ouvertes',
            'images' => [],
            'createur' => [
                'id_utilisateur' => $responsible->getKey(),
                'nom_complet' => $responsible->nom_complet,
                'role' => 'responsable_club',
                'role_libelle' => 'Responsable de club',
            ],
            'club' => ['id_club' => $club->getKey(), 'nom' => $club->nom],
        ]]);
        $this->getJson('/api/public/events/'.$started->getKey())->assertOk()->assertJsonPath('data.inscriptions_statut', 'fermees');
        foreach ([$draft, $hidden, $cancelled] as $privateEvent) {
            $this->getJson('/api/public/events/'.$privateEvent->getKey())->assertNotFound();
        }
        $this->postJson('/api/events/'.$event->getKey().'/registrations')->assertUnauthorized();
        $this->getJson('/api/dashboard/student')->assertUnauthorized();
    }

    public function test_statistics_count_real_public_activity_and_confirmed_attendance(): void
    {
        $this->travelTo(now()->startOfDay()->addHours(15));
        $before = $this->getJson('/api/public/statistics')->assertOk()->json('data');
        $student = $this->createEtudiant();
        $this->createEtudiant(['statut' => 'desactive']);
        $admin = $this->createAdministrateur();
        $club = $this->createClub($admin);
        $archived = $this->createClub($admin);
        $responsible = $this->responsibleFor($admin, $club, $student);
        $archiveResponsible = $this->responsibleFor($admin, $archived, $student);
        $factory = Evenement::factory()->state(['id_createur' => $this->createOrganisateur()->getKey()]);
        $factory->create(['id_club' => $club->getKey(), 'id_createur' => $responsible->getKey()]);
        $factory->create(['id_club' => $archived->getKey(), 'id_createur' => $archiveResponsible->getKey()]);
        $archived->update(['statut' => 'archive']);
        $factory->create(['statut' => 'brouillon']);
        $past = $factory->create(['date_debut' => today()->toDateString(), 'date_fin' => today()->toDateString()]);
        Inscription::factory()->create(['id_etudiant' => $student->getKey(), 'id_evenement' => $past->getKey(),
            'statut_presence' => 'present', 'id_confirme_par' => $past->id_createur, 'date_confirmation_presence' => now()]);

        $this->getJson('/api/public/statistics')->assertOk()->assertExactJson(['data' => [
            'etudiants_inscrits' => $before['etudiants_inscrits'] + 2,
            'etudiants_actifs' => $before['etudiants_actifs'] + 1,
            'clubs_actifs' => $before['clubs_actifs'] + 1,
            'evenements_publies' => $before['evenements_publies'] + 2,
            'evenements_organises' => $before['evenements_organises'] + 1,
            'participations' => $before['participations'] + 1,
        ]]);
    }

    private function responsibleFor(User $admin, Club $club, ?User $student = null): User
    {
        $student ??= $this->createEtudiant();
        $this->addAcceptedMember($student, $club);
        DesignationResponsable::create([
            'id_club' => $club->getKey(),
            'id_etudiant' => $student->getKey(),
            'id_administrateur' => $admin->getKey(),
            'statut' => 'active',
        ]);

        return $student;
    }
}
