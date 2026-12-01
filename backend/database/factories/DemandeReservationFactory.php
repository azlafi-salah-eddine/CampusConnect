<?php

namespace Database\Factories;

use App\Models\DemandeReservation;
use App\Models\Materiel;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DemandeReservation>
 */
class DemandeReservationFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'date_debut' => now()->addDays(2),
            'date_fin' => now()->addDays(2)->addHours(2),
            'quantite' => 1,
            'statut' => 'en_attente',
            'id_utilisateur' => User::factory(),
            'id_materiel' => Materiel::factory(),
        ];
    }
}
