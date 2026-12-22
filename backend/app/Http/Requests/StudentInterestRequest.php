<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StudentInterestRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isEtudiant() === true;
    }

    public function rules(): array
    {
        return [
            'interests' => ['present', 'array', 'max:'.count(config('edulink.interests', []))],
            'interests.*' => ['string', 'distinct', Rule::in(array_keys(config('edulink.interests', [])))],
        ];
    }

    public function messages(): array
    {
        return [
            'interests.present' => 'La liste des centres d’intérêt est requise.',
            'interests.array' => 'La liste des centres d’intérêt est invalide.',
            'interests.max' => 'Vous pouvez sélectionner au maximum :max centres d’intérêt.',
            'interests.*.in' => 'Un des centres d’intérêt sélectionnés n’est pas disponible.',
            'interests.*.distinct' => 'Un centre d’intérêt est présent plusieurs fois.',
        ];
    }
}
