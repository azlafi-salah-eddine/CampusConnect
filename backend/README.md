# EduLink — Backend Laravel

API REST du Sprint 1 (authentification Sanctum, profils, clubs, adhésions, désignations,
gestion des utilisateurs, récupération de mot de passe par OTP et activation organisateur).

- Tables existantes mappées manuellement ; migrations additives uniquement :
  logo club, `STUDENT_EMAIL_VERIFICATION`, `PASSWORD_RESET_OTP`, `ORGANIZER_ACTIVATION`.
- OTP universitaire : configurer `OTP_MAILER=smtp` et les paramètres `MAIL_*`.
- Gestion utilisateurs : `/api/admin/users` (administrateur uniquement), recherche,
  filtres, pagination serveur, fiche, édition contrôlée, activation/désactivation.
- Récupération de mot de passe : `/api/auth/forgot-password`, `verify-reset-otp`,
  `reset-password` (OTP 5 min, 5 essais, renvoi 60 s, jeton à usage unique 15 min).
- Activation organisateur : `/api/auth/organizer-activation/check` et
  `/api/auth/activate-organizer` + création/renvoi par l'administrateur.
- Configuration SPA : `config/cors.php`, `bootstrap/app.php` (`statefulApi`).
- Comptes privilégiés : `php artisan edulink:create-user`.
- Tests : `php artisan test --testsuite=Feature` (60 tests, transactions annulées).

Migrations ciblées (ne jamais lancer `migrate:fresh`) :

```powershell
php artisan migrate --path=database/migrations/2026_11_17_110000_create_password_reset_otps_table.php --force
php artisan migrate --path=database/migrations/2026_11_17_120000_create_organizer_activations_table.php --force
php artisan config:clear
```

Démarrage :

```bash
composer install
# Générer une clé uniquement lors d'une nouvelle installation sans APP_KEY.
php artisan config:clear
php artisan serve --host=localhost --port=8000
```

Documentation complète, comptes de démonstration, rapport final et dépannage : voir le
[README principal](../README.md) et
[le rapport Sprint 1](../documentation/sprint-1-final-report.md).
