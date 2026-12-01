<?php

namespace Database\Factories;

use App\Models\Evenement;
use App\Models\Inscription;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Inscription> */
class InscriptionFactory extends Factory
{
    protected $model = Inscription::class;

    public function definition(): array
    {
        return ['id_evenement' => Evenement::factory(), 'id_etudiant' => User::factory(), 'statut_inscription' => 'confirmee', 'statut_presence' => 'en_attente'];
    }
}
