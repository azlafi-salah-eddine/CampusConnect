<?php

namespace Database\Factories;

use App\Models\HistoriqueActivite;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<HistoriqueActivite> */
class HistoriqueActiviteFactory extends Factory
{
    protected $model = HistoriqueActivite::class;

    public function definition(): array
    {
        return ['id_etudiant' => User::factory(), 'type_activite' => 'inscription_evenement', 'description' => fake()->sentence(), 'statut' => 'confirmee'];
    }
}
