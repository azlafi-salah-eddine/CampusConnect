<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class DecideReservationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isActif() && $this->user()->isAdministrateur();
    }

    public function rules(): array
    {
        return [
            'decision' => ['required', 'in:acceptee,refusee'],
            'id_utilisateur' => ['prohibited'],
            'id_administrateur_decision' => ['prohibited'],
            'statut' => ['prohibited'],
        ];
    }
}
