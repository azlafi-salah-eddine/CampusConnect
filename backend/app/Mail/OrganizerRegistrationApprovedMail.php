<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;

class OrganizerRegistrationApprovedMail extends Mailable
{
    public function __construct(
        public readonly string $loginUrl,
        public readonly ?string $recipientName = null,
    ) {}

    public function build(): static
    {
        return $this->subject('EduLink — votre compte organisateur est activé')
            ->view('mail.organizer-registration-approved');
    }
}
