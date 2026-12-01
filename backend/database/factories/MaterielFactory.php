<?php

namespace Database\Factories;

use App\Models\Categorie;
use App\Models\Materiel;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Materiel> */
class MaterielFactory extends Factory
{
    protected $model = Materiel::class;

    public function definition(): array
    {
        return ['nom' => fake()->words(3, true), 'description' => fake()->sentence(), 'quantite_totale' => 10, 'etat' => 'disponible', 'id_categorie' => Categorie::factory()];
    }
}
