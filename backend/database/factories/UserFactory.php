<?php

namespace Database\Factories;

use App\Models\Etudiant;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    protected $model = User::class;

    protected static ?string $password;

    /**
     * Le schéma EduLink impose un compte étudiant accompagné de sa fiche ETUDIANT.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'role' => 'etudiant',
            'nom' => fake()->lastName(),
            'prenom' => fake()->firstName(),
            'email' => fake()->unique()->safeEmail(),
            'mot_de_passe' => static::$password ??= Hash::make('password'),
            'telephone' => fake()->numerify('06########'),
            'date_creation' => now(),
            'statut' => 'actif',
        ];
    }

    public function configure(): static
    {
        return $this->afterCreating(function (User $user) {
            if (! $user->isEtudiant()) {
                return;
            }

            Etudiant::create([
                'id_utilisateur' => $user->id_utilisateur,
                'CNE' => 'CNE'.Str::upper(Str::random(10)),
                'filiere' => 'Génie informatique',
                'niveau' => '3ème année',
                'departement' => 'Informatique',
            ]);
        });
    }
}
