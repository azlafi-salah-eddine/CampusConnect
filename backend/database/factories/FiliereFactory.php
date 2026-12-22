<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class FiliereFactory extends Factory
{
    public function definition(): array
    {
        return ['nom' => fake()->unique()->words(3, true), 'active' => true];
    }
}
