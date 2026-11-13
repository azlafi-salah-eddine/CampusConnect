<?php

namespace App\Console\Commands;

use App\Models\Administrateur;
use App\Models\Etudiant;
use App\Models\Organisateur;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

class CreateUserCommand extends Command
{
    protected $signature = 'edulink:create-user
        {role : etudiant, organisateur ou administrateur}
        {email}
        {nom}
        {prenom}
        {--password= : Mot de passe (minimum 8 caractères)}
        {--telephone=}
        {--cne= : CNE (obligatoire pour un étudiant)}
        {--filiere=}
        {--niveau=}
        {--departement=}
        {--fonction=}
        {--organisme=}
        {--niveau-acces=}';

    protected $description = 'Crée un compte EduLink (étudiant, organisateur ou administrateur).';

    public function handle(): int
    {
        $role = (string) $this->argument('role');

        if (! in_array($role, ['etudiant', 'organisateur', 'administrateur'], true)) {
            $this->error('Le rôle doit être « etudiant », « organisateur » ou « administrateur ».');

            return self::FAILURE;
        }

        $password = (string) ($this->option('password') ?: $this->secret('Mot de passe (minimum 8 caractères)'));

        $payload = [
            'nom' => (string) $this->argument('nom'),
            'prenom' => (string) $this->argument('prenom'),
            'email' => (string) $this->argument('email'),
            'telephone' => $this->option('telephone'),
            'password' => $password,
        ];

        $rules = [
            'nom' => ['required', 'string', 'max:100'],
            'prenom' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:190', 'unique:UTILISATEUR,email'],
            'telephone' => ['nullable', 'string', 'max:30'],
            'password' => ['required', 'string', 'min:8'],
        ];

        if ($role === 'etudiant') {
            $payload['CNE'] = $this->option('cne');
            $rules['CNE'] = ['required', 'string', 'max:30', 'unique:ETUDIANT,CNE'];
        }

        $validator = Validator::make($payload, $rules);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        $user = DB::transaction(function () use ($role, $payload) {
            $user = User::create([
                'role' => $role,
                'nom' => $payload['nom'],
                'prenom' => $payload['prenom'],
                'email' => $payload['email'],
                'mot_de_passe' => Hash::make($payload['password']),
                'telephone' => $payload['telephone'] ?: null,
                'date_creation' => now(),
                'statut' => 'actif',
            ]);

            match ($role) {
                'etudiant' => Etudiant::create([
                    'id_utilisateur' => $user->id_utilisateur,
                    'CNE' => $payload['CNE'],
                    'filiere' => $this->option('filiere'),
                    'niveau' => $this->option('niveau'),
                    'departement' => $this->option('departement'),
                ]),
                'organisateur' => Organisateur::create([
                    'id_utilisateur' => $user->id_utilisateur,
                    'fonction' => $this->option('fonction'),
                    'organisme' => $this->option('organisme'),
                ]),
                'administrateur' => Administrateur::create([
                    'id_utilisateur' => $user->id_utilisateur,
                    'niveau_acces' => $this->option('niveau-acces') ?: 'standard',
                ]),
            };

            return $user;
        });

        $this->info(sprintf(
            'Compte %s créé : %s (ID %d).',
            $role,
            $user->email,
            $user->id_utilisateur
        ));

        return self::SUCCESS;
    }
}
