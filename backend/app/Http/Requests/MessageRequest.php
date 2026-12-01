<?php

namespace App\Http\Requests;

class MessageRequest extends ModuleRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isActif() && ! $this->user()->isAdministrateur();
    }

    public function rules(): array
    {
        return [
            'contenu' => ['required', 'string', 'max:10000'],
            'id_destinataire' => ['required', 'integer', 'exists:UTILISATEUR,id_utilisateur'],
            'id_expediteur' => ['prohibited'], 'statut_lecture' => ['prohibited'],
        ];
    }
}
