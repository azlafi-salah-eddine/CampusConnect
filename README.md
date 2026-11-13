# EduLink — Plateforme universitaire (Sprint 1)

EduLink centralise la vie associative d’un campus : les étudiants découvrent les clubs et
suivent leurs demandes d’adhésion, les responsables traitent les candidatures, et
l’administration pilote les clubs et les désignations de responsables.

Ce dépôt contient le **Sprint 1 complet et fonctionnel** : backend Laravel, frontend React,
authentification Sanctum, connexion réelle à la base MySQL `campusconnect`.

![Page de connexion](documentation/screenshots/login.png)

## Sommaire

- [Stack technique](#stack-technique)
- [Fonctionnalités livrées](#fonctionnalités-livrées)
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
| Base de données | MySQL 8 (`campusconnect`) — schéma existant conservé |
| Authentification | Session SPA + cookies, CSRF Sanctum, mots de passe hachés |
| Styles | CSS moderne centralisé (tokens EduLink, aucun framework UI ajouté) |

## Fonctionnalités livrées

### Authentification (Module A)

- Inscription publique **étudiante uniquement** (nom, prénom, email, CNE, téléphone,
  filière, niveau, département, mot de passe).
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
- Palette officielle : Navy `#0B1B4B`, Blue `#0875E8`, Cyan `#00C7D9`, Coral `#F4775B`,
  blanc dominant.
- Sidebar et navbar blanches, cartes à bordures fines, ombres légères, animations discrètes.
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

## Comptes de démonstration

Créés avec la commande de bootstrap `edulink:create-user` (les inscriptions publiques ne
créent que des étudiants). **Changez ces mots de passe avant toute mise en production.**

| Rôle | Email | Mot de passe |
| --- | --- | --- |
| Administrateur | `admin@edulink.ma` | `Admin@12345` |
| Organisateur | `organisateur@edulink.ma` | `Organisateur@12345` |
| Étudiant | `etudiant@edulink.ma` | `Etudiant@12345` |

Créer un autre compte privilégié :

```bash
cd backend
php artisan edulink:create-user administrateur prenom.nom@universite.ma Nom Prenom --password="MotDePasse@123" --niveau-acces="super administrateur"
php artisan edulink:create-user organisateur prenom.nom@universite.ma Nom Prenom --password="MotDePasse@123" --fonction="Chargé de la vie associative" --organisme="Université"
php artisan edulink:create-user etudiant prenom.nom@universite.ma Nom Prenom --password="MotDePasse@123" --cne="CNE-2026-001" --filiere="Informatique" --niveau="3ème année" --departement="Informatique"
```
## Installation et démarrage

### Prérequis

- PHP **8.3+** (testé avec PHP 8.5) avec l’extension `pdo_mysql`
- Composer 2
- Node.js **20+** et npm
- MySQL 8 avec la base `campusconnect` existante

### 1. Backend Laravel (port 8000)

```bash
cd backend
composer install
# Si .env n'existe pas : copier .env.example vers .env puis générer la clé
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

Le schéma existant `database/campusconnect.sql` est utilisé tel quel :

- tables principales : `UTILISATEUR`, `ETUDIANT`, `ORGANISATEUR`, `ADMINISTRATEUR`,
  `CLUB`, `ADHESION`, `DESIGNATION_RESPONSABLE` ;
- clés primaires personnalisées (`id_utilisateur`, `id_club`, `id_adhesion`,
  `id_designation`) ;
- contraintes, index uniques conditionnels et triggers SQL conservés.

**Aucune migration, aucun `migrate:fresh`, aucun `db:wipe`, aucun `DROP` ou `TRUNCATE`
n’a été exécuté.** Les modèles Eloquent sont mappés explicitement :

| Modèle | Table | Clé primaire |
| --- | --- | --- |
| `User` | `UTILISATEUR` | `id_utilisateur` |
| `Etudiant` | `ETUDIANT` | `id_utilisateur` |
| `Organisateur` | `ORGANISATEUR` | `id_utilisateur` |
| `Administrateur` | `ADMINISTRATEUR` | `id_utilisateur` |
| `Club` | `CLUB` | `id_club` |
| `Adhesion` | `ADHESION` | `id_adhesion` |
| `DesignationResponsable` | `DESIGNATION_RESPONSABLE` | `id_designation` |

Le modèle `User` utilise `mot_de_passe` comme colonne de mot de passe
(`$authPasswordName`) et masque systématiquement ce champ dans les réponses API.

Les photos de profil sont enregistrées dans `backend/public/uploads/profile-photos`
et servies par Laravel (`APP_URL/uploads/...`), sans dépendre d’un lien symbolique.

Le moteur de session est `file` et le cache `file` afin de ne créer aucune table
supplémentaire dans la base existante.


## API REST

Toutes les routes protégées exigent une session Sanctum valide
(`auth:sanctum`). Les erreurs sont renvoyées en JSON avec un code HTTP approprié.

| Méthode | Endpoint | Accès | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | public | Inscription étudiante |
| POST | `/api/auth/login` | public | Connexion |
| POST | `/api/auth/logout` | authentifié | Déconnexion |
| GET | `/api/auth/me` | authentifié | Utilisateur connecté |
| GET | `/api/profile` | authentifié | Consulter son profil |
| PUT/POST | `/api/profile` | authentifié | Modifier son profil (POST pour la photo) |
| GET | `/api/dashboard/student` | étudiant | Données du tableau de bord étudiant |
| GET | `/api/dashboard/organizer` | organisateur | Données du tableau de bord organisateur |
| GET | `/api/dashboard/admin` | administrateur | Statistiques réelles + activités |
| GET | `/api/clubs` | authentifié | Clubs actifs (`?q=` recherche, admin : `?statut=tous`) |
| GET | `/api/clubs/{id}` | authentifié | Détail, membres, responsable, demandes |
| POST | `/api/clubs` | administrateur | Créer un club |
| PUT | `/api/clubs/{id}` | administrateur | Modifier un club |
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
php artisan test --testsuite=Feature
```

Résultat : **22 tests, 22 réussis, 120 assertions**.

Ils couvrent :

- inscription (rôle forcé à `etudiant`, hash du mot de passe, unicité email/CNE) ;
- connexion valide/invalide, compte désactivé, `/me`, déconnexion ;
- protection par rôle (étudiant interdit sur les routes admin) ;
- consultation/modification du profil et impossibilité de changer de rôle ;
- création, modification, archivage d’un club et refus pour un étudiant ;
- demandes d’adhésion, doublons bloqués, acceptation/refus, historique conservé ;
- passage de relais administrateur → responsable actif ;
- désignation d’un non-membre refusée, un seul responsable actif, historique, fin de désignation.

Les tests utilisent MySQL avec `DatabaseTransactions` : **chaque test est annulé
automatiquement**, aucune donnée de la base n’est supprimée ou conservée.

### Vérifications effectuées

- Flux SPA réel testé en HTTP : cookie CSRF `204` → connexion → `/me` → statistiques
  admin → déconnexion.
- Vérification CORS et préflight navigateur.
- Build de production Vite : `129 modules`, CSS `37 kB`, JS `422 kB` (aucune erreur).
- Linter `oxlint` : **0 erreur**.
- Parcours navigateur headless (Chrome) sur 12 pages avec sessions réelles des trois rôles :
  tableaux de bord, clubs, gestion, responsables, profil, adhésions ; redirections de rôle
  et protection après déconnexion vérifiées ; **aucune exception JavaScript**.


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
│   └── tests/Feature/          # 22 tests (transactions)
├── database/campusconnect.sql  # Schéma existant (non modifié)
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

Hors périmètre du Sprint 1, volontairement non développé :

- événements de club, inscriptions et présences ;
- réservations de matériel, messagerie, publications, avis et signalements ;
- écran de notifications (les triggers SQL créent déjà les lignes `NOTIFICATION`) ;
- réinitialisation de mot de passe et vérification d’email ;
- pagination serveur (volumes actuels faibles) et gestion fine des comptes désactivés ;
- tests d’interface automatisés livrés dans le dépôt (le parcours headless a été exécuté
  pour la validation, les scripts temporaires n’ont pas été conservés).

## Dépannage

| Problème | Solution |
| --- | --- |
| `419 CSRF token mismatch` | Démarrer les deux serveurs, ouvrir `http://localhost:5173`, vérifier `SANCTUM_STATEFUL_DOMAINS`, puis `php artisan config:clear` |
| CORS bloqué | Vérifier `FRONTEND_URL` dans `backend/.env` et redémarrer Laravel |
| Connexion impossible | Vérifier `DB_*` dans `backend/.env` et que MySQL est démarré |
| API inaccessible | `php artisan serve --host=localhost --port=8000` et `VITE_API_URL` correct |
| Photos non affichées | Vérifier les droits d’écriture sur `backend/public/uploads` |
| Session perdue après redémarrage | Le driver `file` stocke les sessions dans `backend/storage/framework/sessions` (normal, se reconnecter) |
| Tests | Les tests utilisent `campusconnect` avec annulation des transactions ; ne pas lancer `migrate:fresh` |

---

© 2026 EduLink — Sprint 1. Interface et API prêtes à être testées et présentées.

