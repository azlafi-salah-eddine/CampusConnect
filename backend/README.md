# EduLink — Backend Laravel

API REST du Sprint 1 (authentification Sanctum, profils, clubs, adhésions, désignations).

- Tables existantes mappées manuellement (aucune migration exécutée).
- Configuration SPA : `config/cors.php`, `bootstrap/app.php` (`statefulApi`).
- Comptes privilégiés : `php artisan edulink:create-user`.
- Tests : `php artisan test --testsuite=Feature` (transactions annulées).

Démarrage :

```bash
composer install
php artisan key:generate
php artisan config:clear
php artisan serve --host=localhost --port=8000
```

Documentation complète, comptes de démonstration et dépannage : voir le
[README principal](../README.md).
