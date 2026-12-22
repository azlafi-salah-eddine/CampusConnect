<?php

namespace App\Console\Commands;

use App\Models\Administrateur;
use App\Models\Etudiant;
use App\Models\Filiere;
use App\Models\Organisateur;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class CreateUserCommand extends Command
{
    protected $signature = 'edulink:create-user
        {role : etudiant, organisateur ou administrateur}
        {email}
        {nom}
        {prenom}
        {--password= : Mot de passe (minimum 8 caractères)}
        {--filiere= : Identifiant d’une filière active}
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
            'password' => $password,
        ];

        $rules = [
            'nom' => ['required', 'string', 'max:100'],
            'prenom' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:190', 'unique:UTILISATEUR,email'],
            'password' => ['required', 'string', 'min:8'],
        ];

        if ($role === 'etudiant') {
            $payload['id_filiere'] = $this->option('filiere');
            $rules['id_filiere'] = ['required', 'integer', Rule::exists('FILIERE', 'id_filiere')->where('active', true)];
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
                'date_creation' => now(),
                'statut' => 'actif',
            ]);

            match ($role) {
                'etudiant' => Etudiant::create([
                    'id_utilisateur' => $user->id_utilisateur,
                    'id_filiere' => Filiere::forSelection((int) $payload['id_filiere'])->getKey(),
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
