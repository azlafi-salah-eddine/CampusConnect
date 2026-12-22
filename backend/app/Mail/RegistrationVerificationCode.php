<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;

class RegistrationVerificationCode extends Mailable
{
    // Synchronous delivery only: never serialize the plaintext code into queue jobs.
    public function __construct(
        public readonly string $code,
        public readonly ?string $recipientName = null,
        public readonly string $accountRole = 'etudiant',
    ) {}

    public function build(): static
    {
        return $this->subject('EduLink — vérification de votre adresse e-mail')
            ->view('mail.registration-verification-code');
    }
}
