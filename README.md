# EduLink — Plateforme universitaire

EduLink centralise la vie associative d’un campus : les étudiants découvrent les clubs et
suivent leurs demandes d’adhésion, les responsables traitent les candidatures, et
l’administration pilote les clubs et les désignations de responsables.

L’accueil public est accessible à la racine du frontend, sans connexion. Il présente
les statistiques réelles du campus et donne accès aux clubs actifs et aux événements
publiés. La connexion reste nécessaire pour adhérer ou s’inscrire.
Voir la [documentation de l’accueil public](documentation/public-landing-page.md).

Le Sprint 1 est conservé. Les modules d’événements, inscriptions, présences, matériel,
réservations avec demande et décision administrateur, notifications et messagerie sont
implémentés et reliés à la base réelle `campusconnect`.

Le MVP 1 est documenté dans les rapports d’audit et de finalisation. Le Sprint 3 et les
fonctionnalités MVP 2 restent hors périmètre de cette livraison.

État détaillé, API, migrations, permissions, fichiers concernés et résultats :

- [Rapport Sprint 2](documentation/sprint-2-report.md)
- [État et décisions Sprint 3](documentation/sprint-3-report.md)
- [Plan d’implémentation et audit](documentation/sprint-2-3-plan.md)
- [Audit MVP 1](documentation/mvp1-audit.md)
- [Rapport final MVP 1](documentation/mvp1-final-report.md)

![Page de connexion](documentation/screenshots/login.png)

## Sommaire

- [Stack technique](#stack-technique)
- [Fonctionnalités livrées](#fonctionnalités-livrées)
- [Sprint 1 — Finalisation](#sprint-1--finalisation)
- [Comptes de démonstration](#comptes-de-démonstration)
- [Installation et démarrage](#installation-et-démarrage)
- [Base de données](#base-de-données)
- [API REST](#api-rest)
- [Tests et validations réalisés](#tests-et-validations-réalisés)
- [Sécurité](#sécurité)
- [Structure du projet](#structure-du-projet)
- [Limites et suites (Sprints 2 et 3)](#limites-et-suites-sprints-2-et-3)
- [Dépannage](#dépannage)

## Stack technique

| Couche | Technologies |
| --- | --- |
| Backend | PHP 8.5, Laravel 13.42, Laravel Sanctum 4.4 |
| Frontend | React 19, Vite 8, React Router 7, Axios |
| Base de données | Schéma existant `campusconnect` ; serveur local audité/testé : MariaDB 10.4.32 via `mysql` ; MySQL 8 à valider séparément |
| Authentification | Session SPA + cookies, CSRF Sanctum, mots de passe hachés |
| Styles | CSS moderne centralisé (tokens EduLink, aucun framework UI ajouté) |

## Extension Sprint 2 — état actuel

- Événements : publication, capacité, dates, clôture, recherche et gestion autorisée ; les
  catégories restent exclusivement dans le matériel.
- Inscriptions : capacité et doublons contrôlés, désinscription et historique personnel.
- Présences : confirmation/correction, statistiques et historique limité à l’événement autorisé.
- Matériel : inventaire, disponibilité par période, quantités et chevauchements sous transaction.
- Réservations : demande étudiante, disponibilité sous verrou, décision administrateur,
  confirmation/refus, annulation et historique.
- Notifications : liste personnelle in-app, compteurs et lecture individuelle/globale.
- Messagerie : échanges privés étudiants/organisateurs, pagination, compteurs et lecture par API.
- Trois dashboards : agrégats réels, listes récentes bornées et composants communs responsive.
- Sidebar corail, logo blanc sur fond transparent, CSS centralisé et nouvelles pages chargées à la demande.

Validation du 30 novembre 2026 : **112 tests backend / 884 assertions**, **3 tests frontend**,
build production réussi, lint sans erreur (11 avertissements existants), et **120 vues Chrome
avec API réelle sur base de QA isolée**, trois rôles et largeurs 1440/768/390/320.
Ces résultats ne couvrent pas les fonctionnalités Sprint 3 encore absentes. Les détails et
limites sont dans les rapports.

Les captures récentes utilisent le préfixe `documentation/screenshots/sprint-2-`.
Les autres captures et les bilans Sprint 1 ci-dessous sont conservés comme historique.

## Fonctionnalités livrées

### Authentification (Module A)

- Inscription publique **étudiante uniquement** (nom, prénom, email, CNE, téléphone,
  filière, niveau, département, mot de passe).
- Adresse `@usms.ac.ma` obligatoire (contrôle serveur insensible à la casse), puis vérification
  OTP avant connexion : 6 chiffres, 5 minutes, 5 essais, renvoi après 60 secondes.
- Connexion, déconnexion, récupération de l’utilisateur connecté (`/api/auth/me`).
- Sessions Sanctum par cookies, protection CSRF, CORS restreint à la SPA.
- Routes React protégées et redirection automatique selon le rôle.
- Vérifications de rôle **côté Laravel** (middleware + policies), pas seulement côté React.

### Profils (Module B)

- Consultation et modification du profil pour les trois rôles.
- Photo de profil (JPG/PNG/WEBP, 2 Mo max), stockée dans `backend/public/uploads/profile-photos`.
- Champs spécifiques : CNE/filière/niveau/département (étudiant), fonction/organisme
  (organisateur), niveau d’accès (administrateur).
- Changement de mot de passe avec vérification du mot de passe actuel.
- **Le rôle n’est jamais modifiable** depuis le profil ni via l’API.

### Clubs (Module C)

- Liste des clubs actifs avec recherche, nombre de membres et responsable actif.
- Fiche club : description, métadonnées, membres acceptés, responsable, demandes.
- Création, modification et archivage réservés à l’administrateur.
- Bouton « Rejoindre » pour les étudiants et suivi de l’état de leur adhésion.
- Statistiques réelles issues de MySQL sur le tableau de bord administrateur.
- Logo personnalisé facultatif : PNG/JPG/JPEG/WEBP, 2 Mo maximum, aperçu avant enregistrement,
  remplacement et suppression. Stockage dans `backend/storage/app/public/clubs`, affichage
  sans déformation dans les cartes, détails, listes, tableaux de bord et gestion.

### Adhésions (Module D)

- Demande d’adhésion étudiante, avec blocage des demandes actives en double.
- Statuts SQL respectés : `en_attente`, `acceptee`, `refusee`, `quittee`.
- Acceptation/refus par le **responsable actif** du club.
- Cas initial : tant qu’aucun responsable n’est désigné, l’administrateur peut traiter les
  premières demandes.
- Historique conservé, possibilité de quitter un club (statut `quittee`) et de redemander.
- Notifications en base générées automatiquement par les triggers SQL existants.

### Désignations de responsables (Module E)

- L’administrateur désigne un **étudiant membre accepté** d’un club.
- Un seul responsable actif par club : l’ancienne désignation est clôturée automatiquement.
- Historique complet des désignations et fin explicite d’une désignation.
- Contraintes et triggers MySQL respectés (membre accepté, unicité du responsable actif).

### Design et UX

- Logo officiel `/images/edulink-logo.png` utilisé sans modification.
- Palette officielle : Bleu marine `#0A1C3A`, Bleu électrique `#0878F9`, Cyan `#00DCE8`,
  Orange corail `#FF7657`, blanc `#FFFFFF`, gris clair `#F4F8FD`. Dégradé officiel
  `#0A1C3A → #0878F9 → #00DCE8` utilisé avec modération (illustrations OTP, accents).
- Sidebar corail avec logo officiel blanc et fond transparent, navbar blanche,
  cartes à bordures fines, ombres légères et animations discrètes.
- Composants réutilisables : Logo, Button, Input, Select, Modal, ConfirmationDialog,
  DataTable, Card, Badge, Alert, Toast, LoadingSpinner, EmptyState, Sidebar, Navbar,
  ProtectedRoute.
- Responsive desktop, tablette et mobile (sidebar en tiroir, grilles adaptatives).

### Captures

| Espace | Capture |
| --- | --- |
| Administrateur | ![Tableau de bord administrateur](documentation/screenshots/admin-dashboard.png) |
| Étudiant | ![Tableau de bord étudiant](documentation/screenshots/student-dashboard.png) |
| Organisateur | ![Tableau de bord organisateur](documentation/screenshots/organizer-dashboard.png) |
| Gestion des clubs | ![Gestion des clubs](documentation/screenshots/admin-management.png) |
| Profil | ![Profil](documentation/screenshots/profile.png) |
| Connexion mobile | ![Connexion mobile](documentation/screenshots/login-mobile.png) |

## Sprint 1 — Finalisation

Cette livraison complète le Sprint 1 sans reconstruire l’existant. Détail complet dans
[`documentation/sprint-1-final-report.md`](documentation/sprint-1-final-report.md).

### Gestion des utilisateurs (administrateur)

- Page `Gestion des utilisateurs` accessible uniquement aux administrateurs
  (`/admin/utilisateurs`).
- Tableau serveur : recherche nom/e-mail, filtres rôle, statut du compte et vérification
  e-mail, pagination serveur (10/25/50) et états de chargement/vide/erreur.
- Fiche utilisateur adaptée au rôle (étudiant, organisateur, administrateur) sans jamais
  exposer mot de passe, OTP, jeton d’activation ou hash.
- Édition des informations autorisées. **Le rôle n’est jamais modifiable** par ce formulaire :
  une tentative est refusée en HTTP 422 avec erreur `role`.
- Activation/désactivation avec confirmation. Un compte désactivé ne peut plus se connecter
  et ses données sont conservées. L’administrateur ne peut pas désactiver son propre compte ;
  le dernier administrateur actif est protégé. Ces règles sont validées côté Laravel.
- Création d’un organisateur par l’administrateur, envoi et renvoi du lien d’activation,
  suivi du statut (« activation en attente », « activée », « lien expiré »).

### Récupération du mot de passe étudiant par OTP

1. L’étudiant saisit son adresse `@usms.ac.ma` sur `/forgot-password`.
   La réponse est **générique** : elle ne révèle jamais si l’adresse existe.
2. Un OTP à 6 chiffres est envoyé par SMTP (5 minutes, 5 essais, renvoi après 60 secondes,
   ancien code invalidé, limitation de débit). Seul un HMAC haché est stocké.
3. La vérification délivre une autorisation de réinitialisation **à usage unique de 15 minutes**
   (seul son hash SHA-256 est stocké).
4. L’étudiant définit un nouveau mot de passe (8 caractères minimum, confirmation). Le mot de
   passe est haché avec `Hash`, l’OTP et l’autorisation sont invalidés, puis la connexion
   redirige vers la page de connexion.

Le mécanisme est **séparé de la vérification d’inscription** : table `PASSWORD_RESET_OTP`,
secret HMAC dédié et jetons dédiés.

### Identité OTP et e-mails

- Page OTP centrée (logo officiel, titre « Vérification de votre adresse e-mail », adresse
  masquée, six cases avec navigation automatique et collage, compte à rebours, états de
  chargement/succès/erreur), responsive mobile/tablette/desktop.
- E-mails HTML compatibles Gmail : logo EduLink, en-tête, code lisible, expiration 5 minutes,
  avertissement de sécurité et pied de page EduLink. Trois modèles : vérification étudiante,
  récupération de mot de passe, activation organisateur.

### Nouvelles migrations (additives uniquement)

| Migration | Table créée | Rôle |
| --- | --- | --- |
| `2026_11_17_110000_create_password_reset_otps_table.php` | `PASSWORD_RESET_OTP` | OTP et autorisation de réinitialisation étudiants |
| `2026_11_17_120000_create_organizer_activations_table.php` | `ORGANIZER_ACTIVATION` | Jetons d’activation organisateurs |

Aucune table, colonne, contrainte ou trigger existant n’est modifié. Les migrations
`0001_*` restent volontairement non exécutées.

### Nouveaux endpoints

| Méthode | Endpoint | Accès | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/forgot-password` | public, limité | Demander un OTP de récupération |
| POST | `/api/auth/verify-reset-otp` | public, limité | Vérifier l’OTP et obtenir l’autorisation |
| POST | `/api/auth/reset-password` | public, limité | Définir le nouveau mot de passe |
| POST | `/api/auth/organizer-activation/check` | public, limité | Valider un lien d’activation |
| POST | `/api/auth/activate-organizer` | public, limité | Définir le mot de passe organisateur |
| GET | `/api/admin/users` | administrateur | Liste paginée, recherche et filtres |
| GET | `/api/admin/users/{id}` | administrateur | Fiche utilisateur |
| PATCH | `/api/admin/users/{id}` | administrateur | Modifier les champs autorisés |
| POST | `/api/admin/users/{id}/activate` | administrateur | Activer un compte |
| POST | `/api/admin/users/{id}/deactivate` | administrateur | Désactiver un compte |
| POST | `/api/admin/users/organisateurs` | administrateur | Créer un organisateur |
| POST | `/api/admin/users/{id}/activation-email` | administrateur | Renvoyer l’activation |

### Configuration OTP et SMTP

```env
OTP_MAILER=smtp
MAIL_MAILER=smtp
MAIL_SCHEME=smtp
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=...
MAIL_PASSWORD=CHANGE_ME
MAIL_FROM_ADDRESS=...
FRONTEND_URL=http://localhost:5173
```

Les identifiants restent exclusivement dans `backend/.env`, jamais dans le dépôt. Après
modification : `php artisan config:clear`. Le transport OTP refuse `log` et les transports
non SMTP. Une panne SMTP ne renvoie jamais un succès d’envoi.

### Tests finaux

| Vérification | Résultat |
| --- | --- |
| Tests backend (`php artisan test --testsuite=Feature`) | **60 tests, 465 assertions, 0 échec** |
| Build production Vite | **succès** |
| Lint oxlint | **0 erreur**, 14 avertissements existants |
| Smoke Chrome (OTP mobile, récupération, activation invalide, connexion admin, logos, gestion utilisateurs, fiche, responsive, exceptions JS) | **succès, 0 exception** |
| Transport SMTP Gmail (message de test vers l’expéditeur configuré) | **accepté par le serveur SMTP** |

### Commandes de validation

```powershell
Set-Location backend
php artisan migrate --path=database/migrations/2026_11_17_110000_create_password_reset_otps_table.php --force
php artisan migrate --path=database/migrations/2026_11_17_120000_create_organizer_activations_table.php --force
php artisan config:clear
php artisan test --testsuite=Feature

Set-Location ..\frontend
npm run lint
npm run build

# Serveurs démarrés : API 8000 + Vite 5173
$env:QA_EMAIL='admin@edulink.ma'; $env:QA_PASSWORD='CHANGE_ME'
node scripts/browser-smoke.mjs
```


## Comptes de démonstration

Créés avec la commande de bootstrap `edulink:create-user` (les inscriptions publiques ne
créent que des étudiants). Les adresses ci-dessous illustrent les rôles de démonstration.
`CHANGE_ME` est un espace réservé : choisissez un mot de passe fort et unique pour chaque
compte local et conservez-le hors du dépôt. Si ces comptes existent déjà, renouvelez leurs
mots de passe avant de les utiliser dans un environnement partagé ou en production.

| Rôle | Email | Mot de passe |
| --- | --- | --- |
| Administrateur | `admin@edulink.ma` | `CHANGE_ME` |
| Organisateur | `organisateur@edulink.ma` | `CHANGE_ME` |
| Étudiant | `etudiant@edulink.ma` | `CHANGE_ME` |

Créer un autre compte privilégié :

```bash
cd backend
php artisan edulink:create-user administrateur prenom.nom@universite.ma Nom Prenom --password="CHANGE_ME" --niveau-acces="super administrateur"
php artisan edulink:create-user organisateur prenom.nom@universite.ma Nom Prenom --password="CHANGE_ME" --fonction="Chargé de la vie associative" --organisme="Université"
php artisan edulink:create-user etudiant prenom.nom@universite.ma Nom Prenom --password="CHANGE_ME" --cne="CNE-2026-001" --filiere="Informatique" --niveau="3ème année" --departement="Informatique"
```
## Installation et démarrage

### Prérequis

- PHP **8.3+** (testé avec PHP 8.5) avec l’extension `pdo_mysql`
- Composer 2
- Node.js **20.19+ ou 22.12+** et npm (contrainte Vite installée)
- Base métier `campusconnect` existante ; tests locaux exécutés sur MariaDB 10.4.32

### 1. Backend Laravel (port 8000)

```bash
cd backend
composer install
# Si .env n'existe pas : copier .env.example vers .env puis générer la clé
# Uniquement pour une nouvelle installation sans APP_KEY :
php artisan key:generate
php artisan config:clear
php artisan serve --host=localhost --port=8000
```

> Le fichier `.env` doit pointer vers MySQL (`DB_DATABASE=campusconnect`) et définir
> `FRONTEND_URL=http://localhost:5173` ainsi que `SANCTUM_STATEFUL_DOMAINS`
> (déjà fournis dans `.env` et `.env.example`).

### 2. Frontend React (port 5173)

```bash
cd frontend
npm install
npm run dev
```

Ouvrir **http://localhost:5173** (utiliser `localhost`, pas `127.0.0.1`, pour rester
cohérent avec l’URL de l’API et les cookies Sanctum).

Le fichier `frontend/.env` contient :

```env
VITE_API_URL=http://localhost:8000
```

### 3. Build de production du frontend

```bash
cd frontend
npm run build
npm run preview
```

### 4. Arrêt

`Ctrl + C` dans chaque terminal (backend et frontend).

## Base de données

Le schéma MySQL existant est conservé et étendu uniquement par des migrations ciblées :

- tables principales : `UTILISATEUR`, `ETUDIANT`, `ORGANISATEUR`, `ADMINISTRATEUR`,
  `CLUB`, `ADHESION`, `DESIGNATION_RESPONSABLE` ;
- clés primaires personnalisées (`id_utilisateur`, `id_club`, `id_adhesion`,
  `id_designation`) ;
- contraintes, index uniques conditionnels et triggers SQL conservés.

La migration logo ajoute `CLUB.logo` nullable. La migration OTP crée
`STUDENT_EMAIL_VERIFICATION` avec une FK vers `UTILISATEUR.id_utilisateur`.
La finalisation Sprint 1 ajoute deux tables additives :
`PASSWORD_RESET_OTP` (OTP de récupération + autorisation à usage unique) et
`ORGANIZER_ACTIVATION` (activation des comptes organisateurs). Toutes deux possèdent une FK
`restrictOnDelete` vers `UTILISATEUR`.
Aucune donnée existante n'est supprimée et aucune contrainte existante n'est changée.
Le code conserve la colonne historique de catégorie de `EVENEMENT` pour les données existantes,
mais le module et les formulaires d’événement ne l’exposent plus. Les catégories restent dans
le matériel. Le workflow de demandes de réservation est ajouté par
`2026_11_30_184446_create_demande_reservation_table.php`, migration additive qui ne remplace
aucun trigger. `DB_TIMEZONE=+00:00` aligne la session SQL sur PHP.
Les timestamps historiques ne sont pas réécrits.
Le journal Laravel `migrations` suit ces évolutions. Les migrations initiales
`0001_*` restent volontairement non exécutées : ne pas lancer une migration globale.
Les modèles Eloquent sont mappés explicitement :

| Modèle | Table | Clé primaire |
| --- | --- | --- |
| `User` | `UTILISATEUR` | `id_utilisateur` |
| `Etudiant` | `ETUDIANT` | `id_utilisateur` |
| `Organisateur` | `ORGANISATEUR` | `id_utilisateur` |
| `Administrateur` | `ADMINISTRATEUR` | `id_utilisateur` |
| `Club` | `CLUB` | `id_club` |
| `Adhesion` | `ADHESION` | `id_adhesion` |
| `DesignationResponsable` | `DESIGNATION_RESPONSABLE` | `id_designation` |
| `PasswordResetOtp` | `PASSWORD_RESET_OTP` | `id_utilisateur` |
| `OrganizerActivation` | `ORGANIZER_ACTIVATION` | `id_utilisateur` |

Le modèle `User` utilise `mot_de_passe` comme colonne de mot de passe
(`$authPasswordName`) et masque systématiquement ce champ dans les réponses API.

Les photos de profil sont enregistrées dans `backend/public/uploads/profile-photos`
et servies par Laravel (`APP_URL/uploads/...`), sans dépendre d’un lien symbolique.

Le moteur de session et le cache restent `file`.

### Installation des améliorations (migrations ciblées)

Depuis le dossier backend, sur une base existante :

```powershell
php artisan migrate --path=database/migrations/2026_11_11_100000_add_logo_to_club_table.php --force
php artisan migrate --path=database/migrations/2026_11_17_100000_create_student_email_verifications_table.php --force
php artisan migrate --path=database/migrations/2026_11_17_110000_create_password_reset_otps_table.php --force
php artisan migrate --path=database/migrations/2026_11_17_120000_create_organizer_activations_table.php --force
php artisan config:clear
```

Les logos sont servis par `GET /clubs/{id}/logo?v=...` via Laravel, ce qui fonctionne
aussi sur Windows sans dépendre de `public/storage`. `php artisan storage:link` reste
disponible pour l'accès standard au disque public. Les anciens fichiers sont supprimés
après remplacement ou retrait ; un club sans logo conserve une icône de repli.

### Configuration SMTP pour les codes OTP

Configurer dans `backend/.env` les valeurs fournies par votre prestataire SMTP :
`OTP_MAILER=smtp`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`,
`MAIL_SCHEME` (par exemple `smtps` sur 465) et `MAIL_FROM_ADDRESS` (expéditeur autorisé).
Sur 587, Symfony Mailer négocie STARTTLS si le serveur le propose.
Exécuter ensuite `php artisan config:clear`.

La configuration locale détectée utilise le SMTP Gmail (`smtp.gmail.com:587`) avec des
identifiants présents uniquement dans `backend/.env`. Un message de contrôle a été transmis
avec succès au serveur SMTP (réponse d’acceptation SMTP) vers l’adresse expéditrice
configurée ; la réception dans une boîte universitaire réelle n’a pas été validée
indépendamment. La délivrabilité finale dépend donc du compte Gmail, des règles anti-spam et
du réseau de l’université.
Le transport OTP est dédié : il refuse `log`, `failover` et les autres transports non SMTP.
Les tests utilisent exclusivement `Mail::fake()` et le transport mémoire `array`.
En cas de panne, le compte reste en attente, l'API n'annonce pas un envoi réussi et
le renvoi permet de récupérer après configuration du transport.

L'inscription n'ouvre plus de session. Elle retourne `verification_required`, `email`,
`mail_sent` et `resend_after`, jamais le code ni son empreinte. La vérification valide
l'adresse puis invite à se connecter. Le code est aléatoire (`random_int`), lié à
l'adresse par HMAC puis haché avec Laravel Hash ; sa valeur brute ne quitte le serveur
que dans l'e-mail, sans file d'attente ni journal applicatif.
Les essais et le renvoi sont sérialisés par verrou MySQL, les essais erronés persistent,
le succès invalide le code, et le renvoi remplace le précédent.

Les comptes antérieurs et ceux créés par la commande d'administration conservent leur
accès (aucun `verified_at` fictif n'est attribué). Tout nouveau compte public doit
vérifier son adresse. Un changement d'e-mail étudiant dans le profil impose le domaine
universitaire et le mot de passe actuel, invalide la vérification, ferme la session et
redirige vers l'écran OTP. Les sessions encore ouvertes sont bloquées par le middleware
`student.verified` jusqu'à validation.


## API REST

Toutes les routes protégées exigent une session Sanctum valide
(`auth:sanctum`). Les erreurs sont renvoyées en JSON avec un code HTTP approprié.
Les endpoints Sprint 2 sont décrits dans le
[rapport Sprint 2](documentation/sprint-2-report.md#api-effectivement-disponible).

| Méthode | Endpoint | Accès | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | public | Inscription étudiante |
| POST | `/api/auth/login` | public | Connexion |
| POST | `/api/auth/verify-email` | public, limité | Vérifier `{email, code}` |
| POST | `/api/auth/resend-otp` | public, limité | Renvoyer un code `{email}` |
| POST | `/api/auth/forgot-password` | public, limité | Demander un OTP de récupération |
| POST | `/api/auth/verify-reset-otp` | public, limité | Vérifier l’OTP de récupération |
| POST | `/api/auth/reset-password` | public, limité | Définir un nouveau mot de passe |
| POST | `/api/auth/organizer-activation/check` | public, limité | Valider un lien d’activation |
| POST | `/api/auth/activate-organizer` | public, limité | Activer un compte organisateur |
| POST | `/api/auth/logout` | authentifié | Déconnexion |
| GET | `/api/auth/me` | authentifié | Utilisateur connecté |
| GET | `/api/profile` | authentifié | Consulter son profil |
| PUT/POST | `/api/profile` | authentifié | Modifier son profil (POST pour la photo) |
| GET | `/api/dashboard/student` | étudiant | Données du tableau de bord étudiant |
| GET | `/api/dashboard/organizer` | organisateur | Données du tableau de bord organisateur |
| GET | `/api/dashboard/admin` | administrateur | Statistiques réelles + activités |
| GET | `/api/admin/users` | administrateur | Liste paginée + recherche/filtres |
| GET | `/api/admin/users/{id}` | administrateur | Fiche utilisateur |
| PATCH | `/api/admin/users/{id}` | administrateur | Modifier les champs autorisés |
| POST | `/api/admin/users/{id}/activate` | administrateur | Activer un compte |
| POST | `/api/admin/users/{id}/deactivate` | administrateur | Désactiver un compte |
| POST | `/api/admin/users/organisateurs` | administrateur | Créer un organisateur |
| POST | `/api/admin/users/{id}/activation-email` | administrateur | Renvoyer l’activation |
| GET | `/api/clubs` | authentifié | Clubs actifs (`?q=` recherche, admin : `?statut=tous`) |
| GET | `/api/clubs/{id}` | authentifié | Détail, membres, responsable, demandes |
| POST | `/api/clubs` | administrateur | Créer un club |
| PUT/POST | `/api/clubs/{id}` | administrateur | Modifier un club (POST multipart pour le logo) |
| GET | `/clubs/{id}/logo` | public | Image du logo uniquement |
| POST | `/api/clubs/{id}/archive` | administrateur | Archiver un club |
| GET | `/api/adhesions` | étudiant | Historique de ses adhésions |
| GET | `/api/adhesions/managed-clubs` | étudiant | Clubs dont il est responsable |
| POST | `/api/clubs/{id}/adhesions` | étudiant | Demander à rejoindre un club |
| POST | `/api/adhesions/{id}/leave` | étudiant | Quitter un club |
| GET | `/api/clubs/{id}/adhesions` | responsable / admin (phase initiale) | Demandes du club |
| POST | `/api/adhesions/{id}/decision` | responsable / admin (phase initiale) | Accepter ou refuser |
| GET | `/api/clubs/{id}/designation` | administrateur | Responsable actif, membres, historique |
| POST | `/api/clubs/{id}/designation` | administrateur | Désigner un responsable |
| POST | `/api/designations/{id}/terminate` | administrateur | Terminer une désignation |

Préflight CORS vérifié : `Access-Control-Allow-Origin: http://localhost:5173`,
`Access-Control-Allow-Credentials: true`, en-têtes `X-XSRF-TOKEN` autorisés.

## Tests et validations réalisés

### Tests automatisés backend

```bash
cd backend
php artisan config:clear
# Première utilisation seulement : créer une cible neuve, sans données personnelles.
php artisan edulink:prepare-test-database campusconnect_test_suite --no-interaction
# Si elle existe déjà, la commande refuse de la modifier ; poursuivre avec cette base de QA.
php artisan test --testsuite=Feature
```

Les résultats de la dernière validation sont consignés dans
`documentation/sprint-1-final-report.md` (rapport final) et
`documentation/implementation-verification.md` (historique OTP/logos).

Ils couvrent :

- inscription (rôle forcé à `etudiant`, hash du mot de passe, unicité email/CNE) ;
- connexion valide/invalide, compte désactivé, `/me`, déconnexion ;
- protection par rôle (étudiant interdit sur les routes admin) ;
- consultation/modification du profil et impossibilité de changer de rôle ;
- création, modification, archivage d’un club et refus pour un étudiant ;
- demandes d’adhésion, doublons bloqués, acceptation/refus, historique conservé ;
- passage de relais administrateur → responsable actif ;
- désignation d’un non-membre refusée, un seul responsable actif, historique, fin de désignation.
- logos : upload, URL publique, remplacement, suppression, validation et autorisations ;
- OTP : domaine universitaire, expiration, essais persistants, renvoi, ancien code invalidé,
  protection des endpoints, panne SMTP et reprise, changement d'adresse et limites de débit ;
- gestion utilisateurs : liste/recherche/filtres/pagination, fiche sans données sensibles,
  édition autorisée, refus de changement de rôle, activation/désactivation, auto-protection
  administrateur, protection du dernier administrateur, 403 pour étudiant et organisateur ;
- récupération de mot de passe : domaine universitaire, réponse générique, OTP haché,
  code correct/incorrect/expiré/réutilisé, cinq essais, renvoi après 60 s, limitation de débit,
  jeton de 15 minutes à usage unique, confirmation du mot de passe, ancien mot de passe refusé ;
- activation organisateur : création, lien valide/expiré/réutilisé, renvoi, mot de passe,
  blocage des ressources tant que l'activation est en attente.

Les tests utilisent maintenant une base **isolée `campusconnect_test_suite`**, avec les
structures et triggers métier réels et `DatabaseTransactions`. Le garde-fou de
`tests/TestCase.php` refuse toute connexion résolue hors `campusconnect_test_*`.
La commande de préparation ne copie que les structures/triggers et les métadonnées des
migrations ; elle refuse une cible existante. Aucun test n’a besoin de réinitialiser la
base applicative. Les prérequis synthétiques du navigateur restent dans une autre base
isolée `campusconnect_test_browser_*`.

### Vérifications effectuées

- Flux SPA réel testé en HTTP : cookie CSRF `204` → connexion → `/me` → statistiques
  admin → déconnexion.
- Vérification CORS et préflight navigateur.
- Build de production Vite : `137 modules`, CSS `46,45 kB`, JS `464,76 kB` (aucune erreur).
- Linter `oxlint` : **0 erreur**, 14 avertissements existants concernant les hooks/exports React.
- Parcours navigateur headless (Chrome) sur les pages publiques et administrateur, avec session
  réelle : OTP mobile sans débordement, validation OTP, récupération de mot de passe,
  lien d’activation invalide, connexion admin, logos existants, aperçu logo, gestion des
  utilisateurs, fiche utilisateur et responsive mobile ; **aucune exception JavaScript**.
- SMTP Gmail : message de contrôle accepté par le serveur SMTP configuré.


## Sécurité

- Mots de passe hachés avec `Hash` (bcrypt), jamais renvoyés par l’API.
- Validation systématique via Form Requests (messages en français).
- Autorisations serveur : middleware `role`, policies `ClubPolicy`, `AdhesionPolicy`,
  `DesignationResponsablePolicy`, `Gate`.
- CSRF et sessions Sanctum ; cookie de session `HttpOnly`.
- CORS limité à l’origine du frontend ; cookies `credentials` uniquement.
- Le champ `role` n’est jamais accepté depuis l’inscription ni depuis le profil.
- Protection contre les demandes multiples et les désignations invalides (règles métier +
  contraintes SQL).
- Erreurs SQL (triggers `45000`, doublons `23000`) converties en messages JSON lisibles,
  sans exposer la requête ni les données sensibles.
- Photos validées (type, taille) et ancien fichier supprimé au remplacement.

## Structure du projet

```text
CampusConnect/
├── backend/                    # API Laravel
│   ├── app/
│   │   ├── Console/Commands/   # edulink:create-user
│   │   ├── Http/
│   │   │   ├── Controllers/API # Auth, Profile, Club, Adhesion, Designation, Dashboard
│   │   │   ├── Middleware/     # EnsureRole
│   │   │   ├── Requests/       # Validation (FR)
│   │   │   └── Resources/      # Réponses API maîtrisées
│   │   ├── Models/             # Mapping des tables existantes
│   │   ├── Policies/           # Autorisations par ressource
│   │   └── Services/           # Transactions métier
│   ├── config/                 # cors.php, filesystems.php…
│   ├── routes/api.php
│   └── tests/Feature/          # Tests métier, logos et OTP (transactions)
├── documentation/screenshots/  # Captures de l’interface
├── frontend/                   # SPA React + Vite
│   ├── public/images/edulink-logo.png
│   └── src/
│       ├── components/         # Bibliothèque UI réutilisable
│       ├── contexts/           # AuthContext, ToastContext
│       ├── hooks/              # useAuth, useToast, useDebouncedValue
│       ├── layouts/            # AppLayout, AuthLayout
│       ├── pages/              # auth, student, organizer, admin, clubs, adhesions, profile
│       ├── routes/             # AppRoutes, ProtectedRoute
│       ├── services/           # api Axios + services par domaine
│       ├── styles/             # tokens et styles centralisés
│       └── utils/              # constantes, formatage
└── README.md
```

## Limites et suites (Sprints 2 et 3)

Le MVP 1 est finalisé pour les modules définis dans ce document. Voir
[`documentation/mvp1-final-report.md`](documentation/mvp1-final-report.md) pour les preuves et
limitations vérifiées :

- une validation native MySQL 8 et un benchmark multiprocessus restent à exécuter ;
- Sprint 3 non démarré : publications, commentaires, avis, signalements, documents privés,
  rapports et exports ; adaptation ciblée du SQL de modération administrateur à décider ;
- e-mails métier créés en base par les triggers sans nouveau worker d’envoi ;
- révocation globale de toutes les sessions existantes après réinitialisation : le schéma
  existant ne comporte pas de table `sessions` (révocation best-effort si elle est ajoutée) ;
- modification du rôle d’un utilisateur depuis l’interface : volontairement exclue du
  formulaire d’édition, une opération dédiée reste à concevoir pour un prochain sprint ;
- gestion fine des comptes désactivés au niveau des triggers métier existants.
- réception SMTP réelle à valider avec les identifiants de votre serveur de messagerie.

Le contrôle navigateur réexécutable est dans `frontend/scripts/browser-smoke.mjs`.
Avec les deux serveurs démarrés, définir `QA_EMAIL` et `QA_PASSWORD` pour un administrateur,
puis lancer `node scripts/browser-smoke.mjs` depuis le frontend. Il vérifie la page OTP
mobile, la validation, la connexion, les logos existants et l'aperçu sans enregistrer
de modification. Chrome installé et au moins un club avec logo sont nécessaires.

## Dépannage

| Problème | Solution |
| --- | --- |
| `419 CSRF token mismatch` | Démarrer les deux serveurs, ouvrir `http://localhost:5173`, vérifier `SANCTUM_STATEFUL_DOMAINS`, puis `php artisan config:clear` |
| CORS bloqué | Vérifier `FRONTEND_URL` dans `backend/.env` et redémarrer Laravel |
| Connexion impossible | Vérifier `DB_*` dans `backend/.env` et que MySQL est démarré |
| API inaccessible | `php artisan serve --host=localhost --port=8000` et `VITE_API_URL` correct |
| Photos non affichées | Vérifier les droits d’écriture sur `backend/public/uploads` |
| Session perdue après redémarrage | Le driver `file` stocke les sessions dans `backend/storage/framework/sessions` (normal, se reconnecter) |
| Tests | Utiliser une base isolée `campusconnect_test_*` préparée avec les structures et triggers ; aucune réinitialisation |

---

© 2026 EduLink — MVP 1 finalisé, fonctionnalités MVP 2 hors périmètre.

