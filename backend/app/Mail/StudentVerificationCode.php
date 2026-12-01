<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;

class StudentVerificationCode extends Mailable
{
    // Synchronous delivery only: do not serialize the plaintext code into queue jobs.
    public function __construct(
        public readonly string $code,
        public readonly ?string $recipientName = null,
    ) {}

    public function build(): static
    {
        return $this->subject('EduLink — vérification de votre adresse universitaire')
            ->view('mail.student-verification-code');
    }
}
