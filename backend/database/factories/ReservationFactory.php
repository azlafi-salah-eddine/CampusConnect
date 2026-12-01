<?php

namespace Database\Factories;

use App\Models\Materiel;
use App\Models\Reservation;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Reservation> */
class ReservationFactory extends Factory
{
    protected $model = Reservation::class;

    public function definition(): array
    {
        return ['id_materiel' => Materiel::factory(), 'id_utilisateur' => User::factory(), 'date_debut' => now()->addDays(2), 'date_fin' => now()->addDays(2)->addHours(2), 'quantite' => 1];
    }
}
