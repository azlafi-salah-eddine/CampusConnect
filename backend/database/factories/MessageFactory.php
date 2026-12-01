<?php

namespace Database\Factories;

use App\Models\Message;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Message> */
class MessageFactory extends Factory
{
    protected $model = Message::class;

    public function definition(): array
    {
        return ['id_expediteur' => User::factory(), 'id_destinataire' => User::factory(), 'contenu' => fake()->sentence(), 'statut_lecture' => false];
    }
}
