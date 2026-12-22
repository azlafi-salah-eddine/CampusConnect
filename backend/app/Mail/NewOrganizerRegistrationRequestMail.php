<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;

/**
 * Notification envoyée aux administrateurs lorsqu'un organisateur
 * a vérifié son adresse et attend une décision.
 */
class NewOrganizerRegistrationRequestMail extends Mailable
{
    public function __construct(
        public readonly string $applicantName,
        public readonly string $applicantEmail,
        public readonly ?string $fonction = null,
        public readonly ?string $organisme = null,
        public readonly string $reviewUrl = '',
    ) {}

    public function build(): static
    {
        return $this->subject('EduLink — nouvelle demande d’inscription organisateur')
            ->view('mail.organizer-registration-admin');
    }
}
