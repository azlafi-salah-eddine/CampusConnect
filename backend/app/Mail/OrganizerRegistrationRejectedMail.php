<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;

class OrganizerRegistrationRejectedMail extends Mailable
{
    public function __construct(
        public readonly ?string $recipientName = null,
        public readonly ?string $reason = null,
    ) {}

    public function build(): static
    {
        return $this->subject('EduLink — votre demande d’inscription organisateur')
            ->view('mail.organizer-registration-rejected');
    }
}
