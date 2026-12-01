<?php

namespace App\Http\Requests;

class ListRequest extends ModuleRequest
{
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:200'],
            'page' => ['sometimes', 'integer', 'min:1'],
            'members_page' => ['sometimes', 'integer', 'min:1'],
            'history_page' => ['sometimes', 'integer', 'min:1'],
            'requests_page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'in:10,20,25,50,100'],
            'statut' => ['nullable', 'string', 'max:40'],
            'adhesion_statut' => ['nullable', 'in:acceptee,en_attente'],
            'etat' => ['nullable', 'in:disponible,maintenance,hors_service'],
            'id_club' => ['nullable', 'integer', 'min:1'],
            'id_categorie' => ['nullable', 'integer', 'min:1'],
            'mine' => ['sometimes', 'boolean'],
            'unread' => ['sometimes', 'boolean'],
            'sort' => ['nullable', 'string', 'max:40'],
            'direction' => ['nullable', 'in:asc,desc'],
            'date_debut' => ['required_with:date_fin', 'nullable', 'date'],
            'date_fin' => ['required_with:date_debut', 'nullable', 'date', 'after:date_debut'],
        ];
    }

    public function pageSize(): int
    {
        return (int) $this->input('per_page', 20);
    }
}
