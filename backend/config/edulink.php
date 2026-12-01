<?php

return [
    // Dedicated transport: never fall back to the log driver for verification secrets.
    'otp_mailer' => env('OTP_MAILER', 'smtp'),

    // Base URL of the React SPA used in activation e-mails.
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),
];
