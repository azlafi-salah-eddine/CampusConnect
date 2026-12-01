<?php

namespace Database\Factories;

use App\Models\Notification;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Notification> */
class NotificationFactory extends Factory
{
    protected $model = Notification::class;

    public function definition(): array
    {
        return ['titre' => 'Information', 'contenu' => fake()->sentence(), 'type_notification' => 'rappel_evenement', 'canal_envoi' => 'in_app', 'id_destinataire' => User::factory(), 'statut_lecture' => false];
    }
}
