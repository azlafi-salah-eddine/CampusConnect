<?php

namespace Tests\Concerns;

use App\Models\Administrateur;
use App\Models\Adhesion;
use App\Models\Club;
use App\Models\Etudiant;
use App\Models\Organisateur;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

trait CreatesEduLinkUsers
{
    protected function createEtudiant(array $overrides = []): User
    {
        $cne = $overrides['CNE'] ?? 'CNE'.Str::upper(Str::random(8));

        $user = User::create(array_merge([
            'role' => 'etudiant',
            'nom' => 'Etudiant',
            'prenom' => 'Test',
            'email' => 'etudiant.'.Str::lower(Str::random(8)).'@edulink.ma',
            'mot_de_passe' => Hash::make('Password@123'),
            'telephone' => '0600000000',
            'date_creation' => now(),
            'statut' => 'actif',
        ], array_diff_key($overrides, ['CNE' => true])));

        Etudiant::create([
            'id_utilisateur' => $user->id_utilisateur,
            'CNE' => $cne,
            'filiere' => 'Génie informatique',
            'niveau' => '3ème année',
            'departement' => 'Informatique',
        ]);

        return $user->fresh(['etudiant']);
    }

    protected function createAdministrateur(array $overrides = []): User
    {
        $user = User::create(array_merge([
            'role' => 'administrateur',
            'nom' => 'Admin',
            'prenom' => 'Test',
            'email' => 'admin.'.Str::lower(Str::random(8)).'@edulink.ma',
            'mot_de_passe' => Hash::make('Password@123'),
            'telephone' => '0600000000',
            'date_creation' => now(),
            'statut' => 'actif',
        ], $overrides));

        Administrateur::create([
            'id_utilisateur' => $user->id_utilisateur,
            'niveau_acces' => 'standard',
        ]);

        return $user->fresh(['administrateur']);
    }

    protected function createOrganisateur(array $overrides = []): User
    {
        $user = User::create(array_merge([
            'role' => 'organisateur',
            'nom' => 'Organisateur',
            'prenom' => 'Test',
            'email' => 'organisateur.'.Str::lower(Str::random(8)).'@edulink.ma',
            'mot_de_passe' => Hash::make('Password@123'),
            'telephone' => '0600000000',
            'date_creation' => now(),
            'statut' => 'actif',
        ], $overrides));

        Organisateur::create([
            'id_utilisateur' => $user->id_utilisateur,
            'fonction' => 'Chargé de la vie associative',
            'organisme' => 'Université EduLink',
        ]);

        return $user->fresh(['organisateur']);
    }

    protected function createClub(User $administrateur, array $overrides = []): Club
    {
        return Club::create(array_merge([
            'nom' => 'Club '.Str::ucfirst(Str::random(6)),
            'description' => 'Description de test du club.',
            'date_creation' => now(),
            'statut' => 'actif',
            'id_administrateur_createur' => $administrateur->administrateur->id_utilisateur,
        ], $overrides));
    }

    protected function addAcceptedMember(User $etudiant, Club $club): Adhesion
    {
        return Adhesion::create([
            'date_demande' => now()->subDay(),
            'date_decision' => now(),
            'statut' => 'acceptee',
            'id_etudiant' => $etudiant->id_utilisateur,
            'id_club' => $club->id_club,
        ]);
    }
}
