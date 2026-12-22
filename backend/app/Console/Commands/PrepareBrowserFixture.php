<?php

namespace App\Console\Commands;

use App\Models\Adhesion;
use App\Models\Administrateur;
use App\Models\Club;
use App\Models\DesignationResponsable;
use App\Models\Evenement;
use App\Models\Filiere;
use App\Models\Inscription;
use App\Models\Organisateur;
use App\Models\User;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

#[Signature('edulink:browser-fixture {output : Fichier JSON local pour le navigateur de test}')]
#[Description('Prépare les prérequis du test navigateur uniquement dans une base de test isolée')]
class PrepareBrowserFixture extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        if (! app()->environment('testing') || ! str_starts_with(DB::connection()->getDatabaseName(), 'campusconnect_test_browser_')) {
            $this->error('Commande limitée à APP_ENV=testing et à une base campusconnect_test_browser_*.');

            return self::FAILURE;
        }
        $password = Str::password(24);
        $prefix = Str::lower(Str::random(8));
        $users = [];
        foreach (['administrateur', 'organisateur', 'etudiant'] as $role) {
            $user = User::factory()->create(['role' => $role, 'email' => $prefix.'.'.$role.($role === 'etudiant' ? '@usms.ac.ma' : '@example.invalid'), 'mot_de_passe' => $password]);
            if ($role === 'administrateur') {
                Administrateur::create(['id_utilisateur' => $user->getKey(), 'niveau_acces' => 'standard']);
            }
            if ($role === 'organisateur') {
                Organisateur::create(['id_utilisateur' => $user->getKey(), 'fonction' => 'Coordination campus', 'organisme' => 'Université']);
            }
            $users[$role] = $user;
        }
        $club = Club::create(['nom' => 'Club scientifique QA', 'description' => 'Préconditions de tests dans une base isolée.', 'statut' => 'actif', 'id_administrateur_createur' => $users['administrateur']->getKey()]);
        Adhesion::create(['id_etudiant' => $users['etudiant']->getKey(), 'id_club' => $club->getKey(), 'statut' => 'acceptee', 'date_decision' => now()]);
        DesignationResponsable::create(['id_club' => $club->getKey(), 'id_etudiant' => $users['etudiant']->getKey(), 'id_administrateur' => $users['administrateur']->getKey(), 'statut' => 'active']);
        $event = Evenement::factory()->create(['titre' => 'Rencontre du campus QA', 'id_createur' => $users['organisateur']->getKey()]);
        $past = Evenement::factory()->create(['titre' => 'Atelier participation QA', 'id_createur' => $users['organisateur']->getKey(), 'date_debut' => now()->subDay()->toDateString(), 'date_fin' => now()->subDay()->toDateString()]);
        $participant = User::factory()->create();
        $registration = Inscription::factory()->create(['id_evenement' => $past->getKey(), 'id_etudiant' => $participant->getKey()]);
        $filiere = Filiere::factory()->create(['nom' => 'Informatique QA']);
        $users['etudiant']->etudiant->update(['id_filiere' => $filiere->getKey()]);
        $result = [
            'users' => collect($users)->map(fn (User $user) => ['id' => $user->getKey(), 'email' => $user->email, 'password' => $password])->all(),
            'event_id' => $event->getKey(), 'past_event_id' => $past->getKey(), 'registration_id' => $registration->getKey(), 'filiere_id' => $filiere->getKey(), 'club_id' => $club->getKey(),
        ];
        file_put_contents((string) $this->argument('output'), json_encode($result, JSON_PRETTY_PRINT));
        $this->info('Préconditions navigateur préparées dans la base isolée. Identifiants conservés dans le fichier demandé.');

        return self::SUCCESS;
    }
}
