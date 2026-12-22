<?php

namespace App\Http\Requests\Auth;

use App\Models\OrganizerRegistrationRequest;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegisterRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => strtolower(trim($this->input('email')))]);
        }
    }

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nom' => ['required', 'string', 'max:100'],
            'prenom' => ['required', 'string', 'max:100'],
            'email' => [
                'bail', 'required', 'string', 'email', 'max:190',
                'regex:/^[^@]+@usms\.ac\.ma$/i',
                Rule::unique('UTILISATEUR', 'email'),
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $exists = OrganizerRegistrationRequest::query()
                        ->where('email', strtolower((string) $value))
                        ->whereIn('statut', [OrganizerRegistrationRequest::STATUS_PENDING, OrganizerRegistrationRequest::STATUS_APPROVED])
                        ->exists();
                    if ($exists) {
                        $fail('Une demande d’inscription est déjà en cours pour cette adresse email.');
                    }
                },
            ],
            'id_filiere' => ['required', 'integer', Rule::exists('FILIERE', 'id_filiere')->where('active', true)],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ];
    }

    public function messages(): array
    {
        return [
            'nom.required' => 'Le nom est obligatoire.',
            'prenom.required' => 'Le prénom est obligatoire.',
            'email.required' => "L'adresse email est obligatoire.",
            'email.email' => "L'adresse email n'est pas valide.",
            'email.regex' => 'Veuillez utiliser votre adresse e-mail universitaire se terminant par @usms.ac.ma.',
            'email.unique' => 'Un compte utilise déjà cette adresse email.',
            'id_filiere.required' => 'La filière est obligatoire.',
            'password.required' => 'Le mot de passe est obligatoire.',
            'password.min' => 'Le mot de passe doit contenir au moins 8 caractères.',
            'password.confirmed' => 'La confirmation du mot de passe ne correspond pas.',
        ];
    }

    public function attributes(): array
    {
        return [
            'password' => 'mot de passe',
        ];
    }
}
