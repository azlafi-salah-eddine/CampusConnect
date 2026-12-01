<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class VerifyResetOtpRequest extends FormRequest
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
            'code' => ['required', 'string', 'regex:/^[0-9]{6}$/'],
        ];
    }

    public function messages(): array
    {
        return [
            'email.required' => 'L’adresse e-mail universitaire est obligatoire.',
            'email.email' => 'L’adresse e-mail n’est pas valide.',
            'email.regex' => 'Utilisez votre adresse universitaire se terminant par @usms.ac.ma.',
            'code.required' => 'Saisissez le code reçu par e-mail.',
            'code.regex' => 'Le code doit contenir exactement 6 chiffres.',
        ];
    }
}
