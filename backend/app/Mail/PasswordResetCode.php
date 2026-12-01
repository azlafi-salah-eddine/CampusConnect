<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;

class PasswordResetCode extends Mailable
{
    // Synchronous delivery only: never serialize the plaintext code into queue jobs.
    public function __construct(
        public readonly string $code,
        public readonly ?string $recipientName = null,
    ) {}

    public function build(): static
    {
        return $this->subject('EduLink — code de réinitialisation de votre mot de passe')
            ->view('mail.password-reset-code');
    }
}
