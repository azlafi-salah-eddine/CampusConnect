<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class ResetPasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => strtolower(trim($this->input('email')))]);
        }
    }

    public function rules(): array
    {
        return [
            'email' => [
                'bail', 'required', 'string', 'email', 'max:190',
                'regex:/^[^@]+@usms\.ac\.ma$/i',
            ],
            'token' => ['required', 'string', 'regex:/^[a-f0-9]{64}$/'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ];
    }

    public function messages(): array
    {
        return [
            'email.required' => 'L’adresse e-mail universitaire est obligatoire.',
            'email.email' => 'L’adresse e-mail n’est pas valide.',
            'email.regex' => 'Utilisez votre adresse universitaire se terminant par @usms.ac.ma.',
            'token.required' => 'L’autorisation de réinitialisation est absente. Recommencez la procédure.',
            'token.regex' => 'L’autorisation de réinitialisation est invalide. Recommencez la procédure.',
            'password.required' => 'Le nouveau mot de passe est obligatoire.',
            'password.min' => 'Le nouveau mot de passe doit contenir au moins 8 caractères.',
            'password.confirmed' => 'La confirmation du nouveau mot de passe ne correspond pas.',
        ];
    }

    public function attributes(): array
    {
        return [
            'password' => 'nouveau mot de passe',
        ];
    }
}
