<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;

class OrganizerActivationMail extends Mailable
{
    public function __construct(
        public readonly string $activationUrl,
        public readonly ?string $recipientName = null,
        public readonly int $expiresInHours = 72,
    ) {}

    public function build(): static
    {
        return $this->subject('EduLink — activez votre compte organisateur')
            ->view('mail.organizer-activation');
    }
}
