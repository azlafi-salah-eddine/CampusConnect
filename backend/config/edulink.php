<?php

return [
    // Dedicated transport: never fall back to the log driver for verification secrets.
    'otp_mailer' => env('OTP_MAILER', 'smtp'),

    // Base URL of the React SPA used in activation e-mails.
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),

    // Centres d'intérêt proposés aux étudiants lors de l'onboarding.
    'interests' => [
        'technologie' => 'Technologie',
        'intelligence_artificielle' => 'Intelligence artificielle',
        'programmation' => 'Programmation',
        'entrepreneuriat' => 'Entrepreneuriat',
        'sport' => 'Sport',
        'arts_culture' => 'Arts et culture',
        'musique' => 'Musique',
        'benevolat' => 'Bénévolat',
        'photographie' => 'Photographie',
        'science' => 'Science',
    ],
];
