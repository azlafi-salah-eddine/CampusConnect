<?php

namespace App\Http\Requests;

class AttendanceRequest extends ModuleRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('attendance', $this->route('inscription')->evenement);
    }

    public function rules(): array
    {
        return ['statut_presence' => ['required', 'in:present,absent'], 'id_confirme_par' => ['prohibited']];
    }
}
