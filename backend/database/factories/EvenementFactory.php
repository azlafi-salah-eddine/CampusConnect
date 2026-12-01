<?php

namespace Database\Factories;

use App\Models\Evenement;
use App\Models\Organisateur;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Evenement> */
class EvenementFactory extends Factory
{
    protected $model = Evenement::class;

    public function definition(): array
    {
        return ['titre' => fake()->sentence(4), 'description' => fake()->paragraph(), 'date_debut' => now()->addDays(3)->toDateString(), 'date_fin' => now()->addDays(3)->toDateString(), 'heure_debut' => '10:00', 'heure_fin' => '12:00', 'lieu' => 'Campus universitaire', 'capacite_maximale' => 30, 'statut' => 'publie', 'id_createur' => User::factory()->state(['role' => 'organisateur'])->afterCreating(fn ($u) => Organisateur::create(['id_utilisateur' => $u->getKey()])), 'id_club' => null];
    }
}
