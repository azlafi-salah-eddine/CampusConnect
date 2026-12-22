# EduLink / CampusConnect — MVP 1

**Documentation de passation développeur — 22 décembre 2026**

EduLink est une plateforme de vie associative universitaire. Le dossier et la base métier portent le nom `CampusConnect` / `campusconnect` ; l'interface utilise la marque **EduLink**. Le projet comprend une SPA React en français et une API Laravel connectée à un schéma SQL métier existant.

Ce document décrit l'état du code local à la date de passation. Il remplace les anciens README et rapports d'évolution. Les captures originales sont conservées dans [documentation screen shotes MVP1](<documentation screen shotes MVP1/>). Les consignes techniques `backend/AGENTS.md`, `backend/CLAUDE.md` et les fichiers de compétences sont conservés pour les outils de développement.

**Mise à jour du 22 décembre 2026 :** la fonctionnalité Niveaux est supprimée des écrans, formulaires, API et de la base locale. L'inscription étudiante nécessite uniquement une filière active. La migration `2026_12_22_164121_remove_academic_levels_from_database.php` supprime `NIVEAU`, `ETUDIANT.id_niveau`, `ETUDIANT.niveau` et `PENDING_REGISTRATION.id_niveau`, après retrait de leurs clés étrangères. Les données de niveau sont effacées ; leur récupération nécessite la sauvegarde antérieure. Le champ administrateur `niveau_acces` reste une information de permissions distincte.

## Sommaire

1. [Commencer la reprise](#1-commencer-la-reprise)
2. [Fonctionnalités et permissions](#2-fonctionnalités-et-permissions)
3. [Parcours métier à connaître](#3-parcours-métier-à-connaître)
4. [Architecture et fichiers de référence](#4-architecture-et-fichiers-de-référence)
5. [Installer et démarrer](#5-installer-et-démarrer)
6. [Base de données et migrations](#6-base-de-données-et-migrations)
7. [Pages et navigation](#7-pages-et-navigation)
8. [API et conventions des échanges](#8-api-et-conventions-des-échanges)
9. [Interface et médias](#9-interface-et-médias)
10. [Tests et vérifications](#10-tests-et-vérifications)
11. [Exploitation et dépannage](#11-exploitation-et-dépannage)
12. [Travail restant et points de vigilance](#12-travail-restant-et-points-de-vigilance)
13. [Éléments à transmettre](#13-éléments-à-transmettre)
14. [Captures du MVP 1](#14-captures-du-mvp-1)

## 1. Commencer la reprise

Pour reprendre une installation existante :

1. Récupérer le code complet, la sauvegarde de la base, les fichiers téléversés et la configuration transmise séparément.
2. Installer les dépendances avec `composer install` dans `backend` et `npm ci` dans `frontend`.
3. Configurer les deux `.env` ; conserver la clé `APP_KEY` d'origine avec une base existante.
4. Vérifier `php artisan migrate:status --no-interaction` ; appliquer uniquement les migrations métier manquantes décrites en section 6.
5. Démarrer l'API sur le port `8000` et le frontend sur `5173`, puis se connecter avec un compte fourni ou créer un administrateur local.
6. Préparer une base de tests isolée et effectuer les contrôles de la section 10 avant de modifier les parcours métier.

**Ne pas utiliser `composer run setup` pour cette reprise** : le script de squelette lance une migration globale et un build dans le dossier backend. Le frontend applicatif est dans `frontend` et le schéma métier doit recevoir des migrations ciblées. Le `DatabaseSeeder` contient encore un exemple de squelette ; utiliser les outils EduLink ci-dessous pour créer les comptes.

## 2. Fonctionnalités et permissions

Les rôles SQL sont `etudiant`, `organisateur` et `administrateur`. Un **responsable de club reste un étudiant**, associé à une désignation active ; ce n'est pas un quatrième rôle utilisateur.

| Domaine | Fonctionnement livré |
| --- | --- |
| Accueil public | Présentation, chiffres issus de la base, clubs actifs, événements publiés à venir et liens sociaux officiels. |
| Inscription étudiante | Adresse `@usms.ac.ma`, filière active, vérification OTP avant création du compte, connexion après vérification. |
| Inscription organisateur | Vérification OTP puis demande d'approbation administrateur ; création du compte après acceptation. |
| Authentification | Connexion/déconnexion, session SPA Sanctum, contrôle des comptes désactivés et accès selon le rôle. |
| Profil | Informations personnelles, photo, modification autorisée et changement de mot de passe ; informations spécifiques au rôle. |
| Centres d'intérêt | Fenêtre de bienvenue étudiante avec dix choix, enregistrement ou passage, puis modification depuis le profil. |
| Clubs | Catalogue, recherche, fiche, logo, membres et responsable ; création/modification/archivage par l'administration. |
| Adhésions | Demande, acceptation/refus, départ du club et historique ; gestion par le responsable actif ou l'admin pendant la phase initiale. |
| Désignations | L'admin désigne un membre accepté, termine une désignation et consulte l'historique. |
| Événements | Création, brouillon, publication, modification, annulation, images et informations du créateur. |
| Inscriptions et présences | Inscription étudiante, capacité, clôture, désinscription, participants, confirmation/correction des présences. |
| Historique | Activités personnelles de clubs et d'événements, recherche, pagination et partage public facultatif contrôlé. |
| Messagerie | Conversations privées étudiant–organisateur et organisateur–organisateur, compteurs et lecture. |
| Notifications | Liste personnelle, compteur, lecture individuelle/globale et demandes organisateurs pour les administrateurs. |
| Administration | Gestion des utilisateurs, activation/désactivation, demandes organisateurs, clubs, responsables et filières. |
| Tableaux de bord | Accueil étudiant orienté découverte ; espaces admin et organisateur avec actions et listes contextuelles. |

| Action | Étudiant | Responsable actif | Organisateur | Administrateur |
| --- | --- | --- | --- | --- |
| Consulter clubs/événements visibles | Oui | Oui | Oui | Oui |
| Demander une adhésion / s'inscrire à un événement | Oui | Oui | — | — |
| Créer un événement | — | Pour son club actif | Événement sans club | — |
| Modifier/annuler un événement | — | Pour son club | Ses propres événements sans club | Oui |
| Consulter les participants | — | Pour son club | Pour ses événements | Oui |
| Renseigner/corriger les présences | — | Pour son club | Pour ses événements | — |
| Traiter une adhésion | — | Pour son club | — | Club actif sans responsable actif |
| Gérer clubs, comptes, catalogues et désignations | — | — | — | Oui |
| Utiliser la messagerie | Avec les organisateurs | Comme étudiant | Avec étudiants/organisateurs | — |
| Consulter/partager son historique | Oui | Oui | — | — |

Les policies et services Laravel restent la référence des autorisations. Les boutons React utilisent les permissions renvoyées par l'API.

### Choix de périmètre déjà appliqués

- **CNE, département et téléphone** : retirés des parcours et des réponses API concernés ; les colonnes et valeurs historiques sont conservées. Le CNE est nullable.
- **Matériel, catégories de matériel et réservations** : retirés des pages et API actives. Certains modèles, factories, tables, migrations et triggers subsistent pour préserver l'historique.
- **Filière** : catalogue administrable, référencé par `id_filiere` ; désactivation plutôt qu'effacement des affectations. Le catalogue des niveaux et les anciennes valeurs de niveau ont été supprimés.
- **Navigation étudiante** : barre horizontale avec Accueil, Clubs, Événements ; fonctions personnelles regroupées dans le menu utilisateur.
- **Libellé « Événement indépendant »** : retiré des cartes authentifiées le 22 décembre 2026. Le nom du club apparaît lorsqu'il existe. Le modèle autorise toujours les événements organisateur avec `id_club = null`.

## 3. Parcours métier à connaître

### Inscription étudiante et vérification

1. `POST /api/auth/register` reçoit `nom`, `prenom`, `email`, `id_filiere`, `password` et `password_confirmation`. Le mot de passe comporte au moins huit caractères ; le domaine universitaire est obligatoire. Les anciens champs de niveau ne sont plus validés ni enregistrés.
2. Les informations sont enregistrées dans `PENDING_REGISTRATION`. Aucun utilisateur réel n'est créé à cette étape. Les mots de passe et codes ne sont pas stockés en clair.
3. L'envoi retourne notamment `verification_required`, `mail_sent` et `resend_after` dans `data`. Un statut HTTP `201` n'implique pas que le courriel a été envoyé : lire `mail_sent`.
4. `POST /api/auth/verify-email` avec `{email, code}` crée `UTILISATEUR`, `ETUDIANT` et la vérification après validation ; la session est ouverte et l'onboarding est proposé.
5. Les intérêts sont enregistrés dans `STUDENT_INTEREST`. `ETUDIANT.interests_completed_at` empêche la réapparition du popup après enregistrement ou passage. Les comptes étudiants anciens peuvent le voir une fois.

L'OTP d'inscription comporte six chiffres : validité **5 minutes**, **5 essais**, renvoi après **60 secondes**, jusqu'à **5 renvois** pour une inscription en attente. Le code précédent devient invalide après renvoi. Les limites et verrous sont côté serveur.

Le changement d'adresse d'un étudiant existant conserve un flux distinct : contrôle du domaine et du mot de passe actuel, fermeture de session, vérification obligatoire de la nouvelle adresse. `StudentEmailVerificationService` gère ce parcours historique.

### Inscription et activation des organisateurs

Deux parcours coexistent :

- **Auto-inscription** : `POST /api/auth/register-organizer` reçoit identité, adresse, mot de passe confirmé et éventuellement `fonction`/`organisme`. Le domaine universitaire n'est pas imposé. Après OTP, une ligne `ORGANIZER_REGISTRATION_REQUEST` est créée avec `statut = pending`. L'admin est averti en application et par courriel. L'acceptation crée le compte actif ; le refus conserve une demande `rejected`, avec motif facultatif de 500 caractères maximum. Une décision est définitive pour cette demande. Un échec du courriel de décision n'annule pas la décision : l'API expose `mail_sent`.
- **Création par l'admin** : la gestion utilisateurs permet de créer un organisateur puis d'envoyer un lien d'activation. Le lien expire après **72 heures** ; le parcours passe par `/activation-organisateur` et `OrganizerActivationService`.

Les demandes utilisent exactement `pending`, `approved` et `rejected`. Les erreurs de connexion incluent `EMAIL_NOT_VERIFIED`, `ORGANIZER_PENDING_APPROVAL`, `ORGANIZER_REQUEST_REJECTED` et `ORGANIZER_NOT_ACTIVATED` ; le frontend doit conserver ce traitement.

### Clubs, adhésions et responsables

L'administration crée le club. Les étudiants demandent l'adhésion. Tant qu'aucun responsable actif n'existe, l'admin peut traiter les premières demandes d'un club actif ; ensuite le responsable actif prend le relais. L'admin désigne un **membre accepté** et la désignation précédente est clôturée. Un seul responsable peut être actif par club.

Les adhésions utilisent `en_attente`, `acceptee`, `refusee`, `quitte`. Les demandes actives en double sont bloquées. Le départ et les nouvelles demandes conservent l'historique. Respecter les contraintes et triggers SQL en plus des vérifications applicatives.

### Événements, inscriptions et présences

- Un nouvel événement doit commencer dans le futur et être créé en `brouillon` ou `publie`. La fin est postérieure au début et la date limite d'inscription précède le début lorsqu'elle est définie.
- Transitions : `brouillon → publie/annule` ; `publie → annule/termine`. Un événement annulé ou terminé reste dans son état. La clôture en `termine` est refusée avant la fin.
- Le créateur initial est conservé. Un transfert de club et une modification du créateur par le client sont refusés. Après changement de responsable, le nouveau responsable gère les événements du club.
- Les inscriptions portent sur un événement publié, avant son début et avant la clôture. Doublons et capacité sont contrôlés sous transaction/verrou. On ne peut réduire la capacité sous le nombre d'inscriptions confirmées.
- La désinscription est possible avant le début pour une inscription confirmée. Statuts : `confirmee`, `desinscrite`, `annulee_evenement`.
- La présence est `en_attente`, `present` ou `absent`. Seul le responsable autorisé ou l'organisateur propriétaire peut saisir `present`/`absent`, après le début, pour un participant confirmé. Les corrections sont journalisées.
- `DELETE /api/events/{id}` **annule** l'événement et conserve ses données. Un événement terminé ne peut pas être annulé par cette action.

Le catalogue public liste les événements **publiés à venir**, associés à un club actif ou sans club. Les vues authentifiées suivent leurs propres règles de visibilité ; leurs listes peuvent donc différer.

### Historique et partage

`ActivityHistoryService` agrège les adhésions, décisions, départs, inscriptions, désinscriptions et présences/corrections. L'ancienne API `/api/participation-history` reste disponible, mais la page `/participations` utilise l'historique agrégé.

Le partage est désactivé par défaut. `PUT /api/activity-history/share` reçoit `{"actif": true}` ou `false`. L'activation génère un lien à jeton aléatoire ; la désactivation le révoque et une réactivation produit un nouveau lien.

La vue publique expose le nom, les activités de clubs visibles et les présences confirmées autorisées. Elle exclut coordonnées, demandes refusées/en attente, messages et détails privés. Une correction vers `absent` retire la participation. Les réponses de partage sont sans cache et portent des consignes de non-indexation. Le jeton de partage est stocké chiffré : conserver `APP_KEY` lors du transfert de la base.

### Mot de passe oublié

Le parcours public concerne les étudiants : demande d'OTP, vérification, puis réinitialisation. Il utilise `PASSWORD_RESET_OTP`, séparément de l'inscription : OTP de **5 minutes**, **5 essais**, renvoi après **60 secondes**, autorisation de réinitialisation à usage unique de **15 minutes**. La demande emploie une réponse générique.

## 4. Architecture et fichiers de référence

```text
CampusConnect/
├── mvp1.md
├── campusconnect.sql                 Schéma métier initial et triggers
├── documentation screen shotes MVP1/ Captures PNG et PDF
├── backend/
│   ├── app/Console/Commands/          Création de comptes, préparation des bases QA
│   ├── app/Http/Controllers/API/      Endpoints JSON
│   ├── app/Http/Controllers/          Lecture des images et logos
│   ├── app/Http/Middleware/           Rôle, vérification étudiant, activation organisateur
│   ├── app/Http/Requests/             Validation et autorisation des entrées
│   ├── app/Http/Resources/            Sérialisation des réponses
│   ├── app/Models/                    Mapping du schéma existant
│   ├── app/Policies/                  Permissions par ressource
│   ├── app/Services/                  Règles métier et transactions
│   ├── app/Mail/                     Courriels
│   ├── config/                       Sanctum, CORS, mail, disques et intérêts
│   ├── database/migrations/          Extensions du schéma métier
│   ├── resources/views/mail/         Modèles HTML des courriels
│   ├── routes/                       api.php, sprint2.php, web.php, console.php
│   └── tests/                        Feature, Unit et données synthétiques
└── frontend/
    ├── public/images/                Logos et images statiques
    ├── scripts/                      Tests Node et scénarios Chrome
    └── src/
        ├── components/               Composants réutilisables
        ├── contexts/                 Authentification, notifications, toasts
        ├── hooks/                    Chargement de listes/fiches et hooks communs
        ├── layouts/                  Espaces public, authentifié et connexion
        ├── pages/                    Écrans par domaine et rôle
        ├── routes/                   Routage et protection des pages
        ├── services/                 Client Axios et appels métier
        ├── styles/                   Tokens et feuilles CSS
        └── utils/                    Dates, constantes, intérêts et médias
```

| Besoin | Fichiers à lire en premier |
| --- | --- |
| Comprendre les endpoints | [api.php](backend/routes/api.php), [sprint2.php](backend/routes/sprint2.php), [web.php](backend/routes/web.php) |
| Session, CSRF et middleware | [bootstrap/app.php](backend/bootstrap/app.php), [cors.php](backend/config/cors.php), [api.js](frontend/src/services/api.js) |
| Inscription / OTP | [PendingRegistrationService.php](backend/app/Services/PendingRegistrationService.php), [EmailVerificationController.php](backend/app/Http/Controllers/API/EmailVerificationController.php), [AuthContext.jsx](frontend/src/contexts/AuthContext.jsx) |
| Validation des organisateurs | [OrganizerRegistrationService.php](backend/app/Services/OrganizerRegistrationService.php), [OrganizerRequestsPage.jsx](frontend/src/pages/admin/OrganizerRequestsPage.jsx) |
| Droits des événements | [EvenementPolicy.php](backend/app/Policies/EvenementPolicy.php), [EventService.php](backend/app/Services/EventService.php) |
| Clubs et responsabilités | `ClubService`, `AdhesionService`, `DesignationService` et les policies correspondantes dans `backend/app` |
| Historique / confidentialité | [ActivityHistoryService.php](backend/app/Services/ActivityHistoryService.php), [ActivityHistoryController.php](backend/app/Http/Controllers/API/ActivityHistoryController.php) |
| Modifier une page ou sa navigation | [AppRoutes.jsx](frontend/src/routes/AppRoutes.jsx), [constants.js](frontend/src/utils/constants.js), [StudentNavbar.jsx](frontend/src/components/StudentNavbar.jsx) |
| Réutiliser listes et formulaires | [useApiList.js](frontend/src/hooks/useApiList.js), `useApiRecord.js`, `AcademicCatalogPage.jsx`, `AcademicSelect.jsx` et les composants de formulaire |
| Modifier les intérêts proposés | [edulink.php](backend/config/edulink.php) et [interests.js](frontend/src/utils/interests.js), à garder cohérents |

Flux habituel : **page React → service Axios → route → Form Request/policy → service métier → modèles/SQL → Resource JSON → interface**. Les contrôles SQL complètent les règles du backend.

## 5. Installer et démarrer

### Versions et prérequis

Versions relevées sur l'environnement de passation le 22 décembre 2026 :

| Élément | Version / information |
| --- | --- |
| PHP | `8.5.11` ; utiliser PHP 8.5 pour reproduire cet environnement. |
| Laravel / Sanctum | `13.42.0` / `4.4.0`, figés par `backend/composer.lock`. |
| PHPUnit | `12.5.43`. |
| Node.js / npm | `24.18.0` / `10.8.0`. |
| React / React DOM | `19.3.1`. |
| React Router / Axios | `7.18.5` / `1.21.1`. |
| Vite / Oxlint | `8.3.8` / `1.93.0`, figés par `frontend/package-lock.json`. |
| Base | Pilote Laravel `mysql`. Les recettes historiques utilisent MariaDB `10.4.32` ; le script initial annonce MySQL `8.0.16+` ou MariaDB `10.5+`. Une validation native MySQL 8 reste à effectuer. |

Installer Composer 2, un serveur SQL et les extensions PHP requises. Vérifier avec `composer check-platform-reqs`, notamment PDO MySQL, Fileinfo et les extensions utilisées par Laravel ; GD est nécessaire aux tests générant des images. Le manifeste demande PHP `^8.3`, mais la vérification de plateforme des dépendances installées avec les outils de développement exige au moins `8.4.1`. Ne pas déduire la version suffisante du seul manifeste.

Vite installé accepte Node `^20.19.0 || >=22.12.0`. Les scripts Chrome utilisent les API WebSocket de Node et ont été exécutés avec un Node récent. Conserver les lockfiles et installer sans mettre à jour les versions pendant la reprise.

Les commandes suivantes sont écrites pour **PowerShell**, depuis la racine du projet sauf indication contraire.

### Préparer le backend

```powershell
Set-Location backend
composer install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
composer check-platform-reqs
```

Renseigner `backend/.env` à partir de cet exemple minimal, avec les valeurs locales adaptées :

```dotenv
APP_NAME=EduLink
APP_ENV=local
APP_DEBUG=true
APP_KEY=
APP_URL=http://localhost:8000
FRONTEND_URL=http://localhost:5173
FRONTEND_URL_ALT=http://127.0.0.1:5173
SANCTUM_STATEFUL_DOMAINS=localhost:5173,127.0.0.1:5173,localhost:8000,127.0.0.1:8000
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=campusconnect
DB_USERNAME=root
DB_PASSWORD=
DB_TIMEZONE=+00:00
SESSION_DRIVER=file
SESSION_DOMAIN=null
CACHE_STORE=file
FILESYSTEM_DISK=local
QUEUE_CONNECTION=sync
MAIL_MAILER=log
OTP_MAILER=smtp
MAIL_SCHEME=null
MAIL_HOST=smtp.votre-fournisseur.example
MAIL_PORT=587
MAIL_USERNAME=
MAIL_PASSWORD=
MAIL_FROM_ADDRESS=edulink@votre-domaine.example
MAIL_FROM_NAME=EduLink
```

Sur une **nouvelle installation sans clé**, exécuter `php artisan key:generate --no-interaction`. Avec une sauvegarde existante, reprendre sa clé `APP_KEY` et conserver les données chiffrées lisibles.

Préparer la base selon la section 6, puis :

```powershell
php artisan config:clear
php artisan migrate:status --no-interaction
php artisan serve --host=localhost --port=8000
```

### Préparer le frontend, dans un second terminal

```powershell
Set-Location frontend
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm run dev -- --host localhost --port 5173 --strictPort
```

Le `frontend/.env` doit contenir :

```dotenv
VITE_API_URL=http://localhost:8000
# Facultatif : compte officiel Instagram
VITE_EDULINK_INSTAGRAM_URL=
```

Ouvrir `http://localhost:5173`. Garder le même nom d'hôte pour la SPA et l'API ; mélanger `localhost` et `127.0.0.1` peut empêcher la session par cookies. `Ctrl+C` arrête chaque serveur.

LinkedIn et Facebook sont définis dans `frontend/src/utils/officialContacts.js` et utilisés par le footer public. La variable `VITE_EDULINK_LINKEDIN_URL` encore présente dans l'exemple d'environnement n'est pas utilisée par ce footer.

### Configurer les courriels

Les OTP, activations et décisions organisateur utilisent le transport dédié `OTP_MAILER` configuré dans `backend/config/edulink.php`. En fonctionnement normal, son transport doit être **SMTP**. `MAIL_MAILER=log` ne permet pas de recevoir les codes. Le transport mémoire `array` est réservé aux tests.

Renseigner les paramètres du fournisseur SMTP et l'expéditeur autorisé, puis vider le cache de configuration. Les modèles sont dans `backend/resources/views/mail` et les classes dans `backend/app/Mail`. Vérifier une réception réelle sur une boîte universitaire et une adresse organisateur : les tests simulés ne prouvent pas la délivrabilité.

### Créer le premier administrateur

Après installation du schéma et des migrations, depuis `backend` :

```powershell
php artisan edulink:create-user administrateur admin@example.invalid Nom Prenom --niveau-acces=standard
```

La commande demande le mot de passe de façon masquée si `--password` est absent. Adapter l'adresse ; celle en `.invalid` est un exemple local et ne reçoit aucun courriel. Aucun mot de passe universel ni compte de démonstration garanti n'est fourni.

Connecter l'admin et créer au moins une **filière active** avant de tester l'inscription étudiante sur une base neuve. La commande de création étudiante accepte son identifiant numérique :

```powershell
# Adapter l'adresse et l'identifiant à la filière réellement créée.
php artisan edulink:create-user etudiant prenom.nom@usms.ac.ma Nom Prenom --filiere=1
php artisan edulink:create-user organisateur organisateur@example.invalid Nom Prenom --fonction=Coordination --organisme=Universite
```

Ces commandes servent au bootstrap local et créent directement des comptes. Pour vérifier les parcours publics OTP/approbation, utiliser les écrans d'inscription.

## 6. Base de données et migrations

### Deux cas de reprise

**Base existante ou sauvegarde à jour.** Restaurer dans une instance dédiée à la reprise, avec les triggers et la table `migrations`. Ne pas réimporter le script initial. Vérifier les migrations manquantes et sauvegarder avant toute évolution. Les médias doivent être transmis séparément.

**Installation entièrement neuve.** Le fichier [campusconnect.sql](campusconnect.sql) contient les tables métier et les triggers initiaux, sans les extensions Laravel ultérieures. Il fixe `CREATE DATABASE ... campusconnect` et `USE campusconnect` et comporte des **`DROP TABLE IF EXISTS`**. L'importer uniquement sur une instance où la base `campusconnect` est absente/vide et peut être initialisée. Choisir un autre nom dans le client d'import ne neutralise pas le `USE` du fichier.

Exemple dans le client SQL interactif, avec un chemin local adapté et sans espaces :

```powershell
mysql -u root -p
```

```sql
SOURCE C:/projets/CampusConnect/campusconnect.sql;
EXIT;
```

L'import via phpMyAdmin est également possible sur cette installation neuve. Conserver les triggers, contraintes, clés et l'encodage `utf8mb4`. Appliquer ensuite les migrations métier ci-dessous. Le script initial ne constitue pas une sauvegarde des données et médias actuels.

### Migrations métier, dans l'ordre

Au 22 décembre 2026, les **16 migrations métier** du tableau sont appliquées sur la base locale, y compris la suppression des niveaux. Les trois migrations de squelette `0001_*` restent en attente. **Ne pas lancer une migration globale, `migrate:fresh`, `migrate:refresh` ou `db:wipe` sur la base de reprise.** Plusieurs méthodes `down()` refusent un retour arrière qui ferait perdre des données ; privilégier une migration corrective.

| Fichier dans `backend/database/migrations` | Effet |
| --- | --- |
| `2026_11_11_100000_add_logo_to_club_table.php` | Logo facultatif des clubs. |
| `2026_11_17_100000_create_student_email_verifications_table.php` | Vérification des adresses étudiantes. |
| `2026_11_17_110000_create_password_reset_otps_table.php` | Récupération du mot de passe étudiant. |
| `2026_11_17_120000_create_organizer_activations_table.php` | Activation des organisateurs créés par l'admin. |
| `2026_11_20_132153_add_category_and_registration_deadline_to_evenement.php` | Colonne historique de catégorie et clôture d'inscription. |
| `2026_11_30_184446_create_demande_reservation_table.php` | Table historique des demandes de réservation, module retiré. |
| `2026_12_03_202321_add_images_to_evenement_table.php` | Images des événements. |
| `2026_12_03_202322_add_history_sharing_to_etudiant_table.php` | Partage de l'historique étudiant. |
| `2026_12_04_223430_create_filieres_and_link_students.php` | Catalogue filières et liaison des étudiants. |
| `2026_12_04_230358_create_niveaux_and_link_students.php` | Création historique des niveaux ; retirés par la dernière migration. |
| `2026_12_04_230359_make_legacy_cne_nullable.php` | CNE historique nullable, valeurs conservées. |
| `2026_12_21_100000_create_pending_registrations_table.php` | Inscription avant vérification OTP, hors comptes réels. |
| `2026_12_21_100100_create_organizer_registration_requests_table.php` | Demandes organisateurs soumises à l'admin. |
| `2026_12_21_100200_add_interests_to_students.php` | Intérêts étudiants et état de l'onboarding. |
| `2026_12_21_100300_add_organizer_request_notification_type.php` | Ajout du type de notification `demande_organisateur`. |
| `2026_12_22_164121_remove_academic_levels_from_database.php` | Suppression définitive des niveaux, des affectations et de l'ancien texte étudiant. |

Pour chaque fichier manquant, depuis `backend`, utiliser son nom exact dans ces commandes, dans l'ordre du tableau :

```powershell
# Exemple : remplacer ce chemin par celui de la migration à appliquer.
php artisan migrate --path=database/migrations/2026_12_21_100000_create_pending_registrations_table.php --pretend --no-interaction
php artisan migrate --path=database/migrations/2026_12_21_100000_create_pending_registrations_table.php --no-interaction
php artisan migrate:status --no-interaction
```

Sur une base initialisée depuis le SQL, appliquer les seize fichiers dans l'ordre, y compris les migrations historiques puis celle de suppression des niveaux. Le SQL initial conserve son schéma d'origine pour permettre cette chaîne ; il ne représente pas à lui seul le schéma final. Sur une base complète, appliquer seulement les manquants. Si une colonne existe mais que la migration correspondante manque du journal, comparer le schéma avant de poursuivre ; ne pas forcer une deuxième création. La migration historique des réservations reste dans la chaîne de reproduction du schéma, même si le module est retiré.

### Tables et relations utiles

| Ensemble | Tables / relations |
| --- | --- |
| Identités | `UTILISATEUR.id_utilisateur` ; profils `ETUDIANT`, `ORGANISATEUR`, `ADMINISTRATEUR` avec le même identifiant. |
| Catalogue universitaire | `FILIERE.id_filiere` référencé par `ETUDIANT` ; le texte historique de filière reste conservé. La table et les colonnes de niveau sont supprimées. |
| Associations | `CLUB.id_club` ; `ADHESION` relie étudiant et club ; `DESIGNATION_RESPONSABLE` conserve les responsabilités et leur historique. |
| Événements | `EVENEMENT.id_evenement`, `id_createur`, `id_club` nullable ; `INSCRIPTION` relie un étudiant à l'événement et porte la présence. |
| Activités | `HISTORIQUE_ACTIVITE` journalise notamment les inscriptions et corrections de présence. |
| Communication | `MESSAGE` et `NOTIFICATION`. |
| Inscription / accès | `PENDING_REGISTRATION`, `STUDENT_EMAIL_VERIFICATION`, `PASSWORD_RESET_OTP`, `ORGANIZER_ACTIVATION`, `ORGANIZER_REGISTRATION_REQUEST`. |
| Préférences | `STUDENT_INTEREST` et `ETUDIANT.interests_completed_at`. |

Les modèles déclarent explicitement tables, clés et colonnes. `User` utilise `mot_de_passe` pour l'authentification ; plusieurs modèles n'utilisent pas les timestamps Laravel conventionnels. Respecter les noms et la casse des tables, particulièrement sur Linux.

Le schéma possède des triggers de rôle, responsabilité, capacité et notification. Des notifications peuvent être produites directement en SQL : contrôler les triggers avant d'ajouter des effets identiques dans un service. Les lignes SQL marquées pour le canal email n'assurent pas à elles seules l'envoi d'un courriel.

## 7. Pages et navigation

Référence : [AppRoutes.jsx](frontend/src/routes/AppRoutes.jsx). Les chemins du frontend sont distincts de ceux de l'API.

| Chemin frontend | Usage / accès |
| --- | --- |
| `/` | Accueil public. |
| `/clubs`, `/clubs/:clubId` | Catalogue et détail, adaptés aux visiteurs ou à la session. |
| `/evenements`, `/evenements/:eventId` | Catalogue et détail, adaptés aux visiteurs ou à la session. |
| `/register` | Inscription, onglets étudiant et organisateur. |
| `/login`, `/verify-email`, `/forgot-password` | Connexion, vérification et récupération. |
| `/activation-organisateur` | Activation par lien du parcours de création admin. |
| `/dashboard` | Redirection vers le tableau de bord correspondant au rôle. |
| `/dashboard/etudiant` | Accueil étudiant. |
| `/dashboard/organisateur` | Accueil organisateur. |
| `/dashboard/admin` | Accueil administrateur. |
| `/profile`, `/notifications` | Compte connecté. |
| `/messages` | Étudiants et organisateurs. |
| `/adhesions`, `/inscriptions`, `/participations` | Données personnelles étudiantes. |
| `/clubs/:clubId/requests` | Demandes du club, accès étudiant/admin puis contrôle métier serveur. |
| `/evenements/:eventId/participants` | Gestion des participants selon les permissions serveur. |
| `/admin/utilisateurs` | Gestion des comptes. |
| `/admin/organisateurs` | Demandes d'auto-inscription organisateur. |
| `/admin/clubs`, `/admin/responsables` | Gestion associative. |
| `/admin/filieres` | Catalogue des filières. |
| `/historique-partage/:token` | Historique partagé accessible sans connexion. |

`AppLayout` utilise `StudentNavbar` et `StudentOnboarding` pour l'étudiant, puis `Navbar` et `Sidebar` pour les deux autres rôles. Les entrées personnelles regroupent profil, messagerie, historique, notifications, adhésions, inscriptions et déconnexion. L'entrée « Paramètres du compte » a été retirée ; le profil conserve les fonctions nécessaires.

## 8. API et conventions des échanges

### Session, erreurs et pagination

Le client [api.js](frontend/src/services/api.js) configure Axios avec `withCredentials`, `withXSRFToken` et `Accept: application/json`. Avant une écriture, il demande `GET /sanctum/csrf-cookie`. L'application utilise une **session par cookies Sanctum**. Réutiliser ce client pour les nouveaux appels.

Les routes métier protégées appliquent `auth:sanctum`, `role`, `student.verified` et `organizer.activated`, puis les policies. `ProtectedRoute` améliore la navigation mais les autorisations métier sont vérifiées dans Laravel.

Codes usuels : `401` session requise, `403` accès refusé, `404` ressource absente/invisible, `409` conflit, `419` session/CSRF, `422` validation et `429` limitation. Les erreurs de formulaire sont dans `errors` ; des réponses d'authentification ajoutent `code` et `data`. Le client normalise ces erreurs pour l'interface.

Les listes métier utilisent généralement `q`, `page`, `per_page`, `statut` et parfois `mine`, `sort`, `direction`. `ListRequest` accepte `per_page` parmi `10, 20, 25, 50, 100` ; le catalogue public possède ses limites propres, jusqu'à 50. Les Resources paginées retournent habituellement `data`, `links`, `meta`. **La liste des demandes organisateurs utilise `data.requests`, `data.meta` et `data.counts`** : son service dédié traite cette différence.

### Endpoints publics et authentification

Tous les chemins ci-dessous commencent par `/api`, sauf le cookie CSRF, le logo et la sonde de santé.

| Méthode | Chemin | Objet |
| --- | --- | --- |
| GET | `/public/statistics` | Chiffres du campus. |
| GET | `/public/clubs`, `/public/clubs/{id}` | Clubs publics. |
| GET | `/public/events`, `/public/events/{id}` | Événements publics. |
| GET | `/public/filieres` | Choix actifs des formulaires d'inscription. |
| GET | `/public/activity-history/{token}` | Historique partagé filtré. |
| POST | `/auth/register`, `/auth/register-organizer` | Début d'inscription. |
| POST | `/auth/verify-email`, `/auth/resend-otp` | Vérification et renvoi. |
| POST | `/auth/login`, `/auth/logout` | Connexion / déconnexion ; logout exige la session. |
| GET | `/auth/me` | Utilisateur connecté et profil. |
| POST | `/auth/forgot-password`, `/auth/verify-reset-otp`, `/auth/reset-password` | Récupération étudiante. |
| POST | `/auth/organizer-activation/check`, `/auth/activate-organizer` | Activation par lien. |

### Compte, clubs et administration

| Méthode | Chemin après `/api` | Objet / permission |
| --- | --- | --- |
| GET / PUT / POST | `/profile` | Lire/modifier son profil ; POST pour une photo multipart. |
| GET | `/dashboard/student`, `/dashboard/organizer`, `/dashboard/admin` | Données du rôle correspondant. |
| GET | `/dashboard/operations` | Agrégats opérationnels conservés dans l'API. |
| GET / PUT | `/student/interests` | Lire/enregistrer ses intérêts. |
| POST | `/student/interests/skip` | Marquer l'onboarding comme passé. |
| GET | `/clubs`, `/clubs/{id}` | Clubs accessibles à la session. |
| POST | `/clubs`, `/clubs/{id}/archive` | Création et archivage admin. |
| PUT / POST | `/clubs/{id}` | Modification admin ; POST pour logo multipart. |
| GET | `/adhesions`, `/adhesions/managed-clubs` | Adhésions personnelles et clubs gérés. |
| POST | `/clubs/{id}/adhesions`, `/adhesions/{id}/leave` | Demande et départ étudiants. |
| GET | `/clubs/{id}/adhesions` | Demandes du club, accès selon policy. |
| POST | `/adhesions/{id}/decision` | Accepter/refuser selon policy. |
| GET / POST | `/clubs/{id}/designation` | Consulter/désigner un responsable, admin. |
| POST | `/designations/{id}/terminate` | Fin de désignation, admin. |
| GET | `/admin/users`, `/admin/users/{id}` | Liste et fiche utilisateurs. |
| PUT / PATCH | `/admin/users/{id}` | Édition contrôlée. |
| POST | `/admin/users/{id}/activate`, `/admin/users/{id}/deactivate` | Statut du compte. |
| POST | `/admin/users/organisateurs`, `/admin/users/{id}/activation-email` | Création/renvoi d'activation organisateur. |
| GET | `/admin/organizer-requests`, `/admin/organizer-requests/{id}` | Liste et détail des demandes. |
| POST | `/admin/organizer-requests/{id}/approve`, `/admin/organizer-requests/{id}/reject` | Décision admin ; rejet avec `reason` facultatif. |
| GET / POST | `/admin/filieres` | Liste/création de filières. |
| PUT / PATCH / DELETE | `/admin/filieres/{id}` | Modifier/désactiver ; réactivation par mise à jour. |

L'édition du profil et des utilisateurs ne permet pas de modifier le rôle. La désactivation protège notamment l'admin connecté et le dernier administrateur actif. Les anciennes API `/api/public/niveaux` et `/api/admin/niveaux` sont supprimées et renvoient 404.

### Événements, historique et communication

| Méthode | Chemin après `/api` | Objet |
| --- | --- | --- |
| GET / POST | `/events` | Liste/création selon droits. |
| GET | `/events/managed-clubs` | Clubs actifs gérés par l'étudiant. |
| GET / PUT / PATCH / POST / DELETE | `/events/{id}` | Lire, modifier ou annuler ; POST accepte les images multipart. |
| GET | `/events/{id}/images/{image}` | Lecture d'une image avec contrôle de visibilité. |
| GET | `/events/{id}/participants`, `/events/{id}/attendance-history` | Participants et journal de présence. |
| POST | `/events/{id}/registrations` | Inscription étudiante. |
| GET | `/registrations` | Inscriptions personnelles. |
| POST | `/registrations/{id}/cancel` | Désinscription. |
| PATCH | `/registrations/{id}/attendance` | Présence ; corps `{"statut_presence":"present"}` ou `absent`. |
| GET | `/activity-history`, `/participation-history` | Historique agrégé et ancienne API. |
| GET / PUT | `/activity-history/share` | Réglage du partage personnel. |
| GET | `/notifications` | Liste et compteur personnel. |
| POST | `/notifications/read-all`, `/notifications/{id}/read` | Marquer comme lu. |
| GET | `/messages/contacts`, `/messages/conversations`, `/messages/unread-count` | Contacts, conversations et compteur. |
| GET | `/messages/with/{contact}` | Conversation autorisée. |
| POST | `/messages/with/{contact}/read`, `/messages` | Lecture et envoi. |

Autres routes : `GET /clubs/{club}/logo` sert le logo via Laravel ; `GET /up` est la sonde de santé. Pour obtenir la liste exacte et les middlewares, depuis `backend` :

```powershell
php artisan route:list --path=api --except-vendor
php artisan route:list --path=api/events -v
```

Les échanges `interests` utilisent les clés du catalogue, par exemple `{"interests":["technologie","sport"]}`. Les événements utilisent notamment `titre`, `description`, `date_debut`/`date_fin` (`YYYY-MM-DD`), `heure_debut`/`heure_fin` (`HH:mm`), `lieu`, `capacite_maximale`, `statut`, `id_club` et `date_limite_inscription`. `id_createur` et `id_categorie` sont interdits dans les écritures d'événements.

## 9. Interface et médias

### Conventions frontend

Réutiliser les composants existants : `Button`, `Input`, `Select`, `Modal`, `ConfirmationDialog`, `Card`, `DataTable`, `ListToolbar`, `Pagination`, `Alert`, `EmptyState`, `LoadingSpinner` et les sélecteurs universitaires. Les pages prennent en charge chargement, erreur, absence de résultat et droits d'action. Les nouvelles pages sont souvent chargées à la demande par `lazyPage`.

Les styles sont centralisés dans `frontend/src/styles` et importés par `src/index.css`. `tokens.css` porte les variables ; `student-nav.css` la navigation étudiante ; `redesign.css` les ajustements de la dernière refonte. Les styles publics sont dans `public.css` et `landing.css`. Vérifier l'ordre des imports avant de corriger un style écrasé.

Palette : marine `#0A1C3A`, bleu `#0878F9`, cyan `#00DCE8`, corail `#FF7657`, blanc `#FFFFFF`, fond `#F4F8FD`. Les logos officiels sont dans `frontend/public/images`, notamment `edulink-logo.png` et `edulink-logo2.png`. Conserver leurs proportions.

Les compteurs de notifications/messages sont rafraîchis par interrogation HTTP : environ **30 secondes** pour les compteurs dans `NotificationContext` et **5 secondes** pour la conversation ouverte. Les rafraîchissements périodiques sont suspendus lorsque la page est masquée. Aucun serveur WebSocket n'est requis par ce fonctionnement.

### Stockage des fichiers

| Média | Emplacement backend | Accès |
| --- | --- | --- |
| Photos de profil | `public/uploads/profile-photos` | URL sous `/uploads/...`. |
| Logos de clubs | `storage/app/public/clubs` | Contrôleur `ClubLogoController`, route `/clubs/{id}/logo`. |
| Images d'événements | `storage/app/private/events` | `EventImageController` via `/api/events/{id}/images/{image}`. |

Les photos et logos acceptent JPG/JPEG, PNG et WEBP, avec une limite de **2 Mio**. Les événements acceptent **6 images**, **2 Mio par image**, **6 Mio de nouveaux fichiers par envoi**, dimensions maximales **8 000 × 8 000**. Les limites PHP et du serveur HTTP doivent accepter l'enveloppe multipart.

`EVENEMENT.images` contient des chemins relatifs ; l'API construit les URL. Utiliser `EventImages.jsx` et `utils/eventImages.js` pour la galerie et l'encodage `FormData` (`images[]`, `remove_images[]`). Le serveur nettoie les nouveaux fichiers après un échec de sauvegarde et retire les anciens après réussite.

Les images de brouillons restent protégées. **Conserver le dossier des images d'événements privé** : une publication directe de ce dossier contournerait le contrôleur. Les routes de logos et images ne nécessitent pas le lien symbolique `public/storage`.

## 10. Tests et vérifications

### État des validations

| Contrôle | État à la passation |
| --- | --- |
| Versions installées, routes API et migrations locales | Relues/vérifiées le **22 décembre 2026** ; 16 migrations métier appliquées, 3 migrations de squelette en attente. |
| `npm test` | Exécuté le **22 décembre 2026** : **6 tests réussis**, aucun échec. |
| `npm run lint` | Exécuté le **22 décembre 2026** : **0 erreur, 14 avertissements** React existants. |
| `npm run build` | Exécuté après suppression des niveaux le **22 décembre 2026** : build réussi, **182 modules** transformés. |
| Suite backend complète | Exécutée après suppression des niveaux le **22 décembre 2026** : **164 tests réussis, 1 601 assertions**, sur base isolée. Les tests de gestion des niveaux ont été remplacés par la couverture de leur retrait. |
| Migration sur données existantes | Testée sur étudiants et inscription en attente synthétiques, puis appliquée sur `campusconnect` après sauvegarde ; les données existantes hors niveaux sont conservées. |
| Scénario Chrome de refonte | Relancé le **22 décembre 2026** après retrait des niveaux : réussi, aucune exception JS, contrôles à 1440/1024/390/320 px et absence du sélecteur de niveau dans l'inscription et le profil étudiant. |
| SMTP et navigateurs supplémentaires | Réception réelle et recette exhaustive à refaire dans l'environnement de reprise. |

### Backend : base de tests obligatoire

Les tests utilisent MySQL/MariaDB, le schéma et les triggers métier. `backend/tests/TestCase.php` refuse une base dont le nom ne commence pas par `campusconnect_test_`. `phpunit.xml` cible `campusconnect_test_suite` ; les tests métier utilisent des transactions annulées. Une base SQLite ne reproduit pas ces contraintes.

Depuis `backend`, avec la configuration locale pointant encore vers la base source complète :

```powershell
# Une seule fois : la cible doit être absente.
php artisan edulink:prepare-test-database campusconnect_test_suite --no-interaction
php artisan test --compact

# Exemple de vérification ciblée après une modification.
php artisan test --compact --filter=OrganizerRegistrationTest
```

La commande copie uniquement structures, triggers et journal des migrations ; elle ne copie pas les comptes ni les données personnelles et refuse une cible existante. Elle exige le droit SQL de créer la base et les triggers. Si la base de tests existe déjà, vérifier son schéma plutôt que relancer sa création. Si elle doit être reconstruite, choisir un **nouveau nom** puis sélectionner ce nom pour l'exécution :

```powershell
php artisan edulink:prepare-test-database campusconnect_test_handover --no-interaction
$env:DB_DATABASE = 'campusconnect_test_handover'
try { php artisan test --compact }
finally { Remove-Item Env:DB_DATABASE -ErrorAction SilentlyContinue }
```

Vider un cache de configuration Laravel hérité avant les tests si nécessaire, puis vérifier que le garde-fou s'applique. Lors d'une nouvelle évolution du schéma, préparer une nouvelle base de tests depuis une source mise à jour, ou appliquer les migrations ciblées à la base de tests existante.

Les tests sont dans `backend/tests/Feature` et `Unit` : authentification/OTP, récupération, activation/approbation organisateur, utilisateurs, clubs/logos, adhésions, responsables, filières, retrait des niveaux, événements/images/créateurs, inscriptions/présences, historique/partage, intérêts et messagerie. Lire les consignes de test du dépôt avant d'en ajouter. Après une modification PHP, appliquer la commande de formatage prévue : `php vendor/bin/pint --dirty --format agent`.

### Frontend

Depuis `frontend` :

```powershell
npm test
npm run lint
npm run build
```

Les six tests Node couvrent les dates et clôtures, la validation/forme multipart des images et les contacts officiels. Ils ne remplacent pas une recette des écrans.

### Recette Chrome facultative sur base isolée

Le scénario le plus récent est [redesign-smoke.mjs](frontend/scripts/redesign-smoke.mjs). Il utilise Chrome via DevTools, l'API réelle et un fichier d'identifiants synthétiques. Les anciens scripts `sprint2-browser.mjs`, `evolution-browser.mjs` et `mvp1-browser.mjs` décrivent des étapes antérieures ; certains scénarios peuvent encore attendre des fonctions retirées.

Exemple reproductible, avec des terminaux QA distincts de ceux de l'application normale :

**Terminal 1, depuis `backend`** — partir d'une configuration non mise en cache et d'une source à jour ; choisir un nom de base QA encore absent :

```powershell
php artisan edulink:prepare-test-database campusconnect_test_browser_handover --no-interaction
$env:APP_ENV = 'testing'
$env:DB_DATABASE = 'campusconnect_test_browser_handover'
$env:OTP_MAILER = 'array'
$env:MAIL_MAILER = 'array'
$env:FRONTEND_URL = 'http://localhost:5195'
$env:FRONTEND_URL_ALT = 'http://127.0.0.1:5195'
$env:SANCTUM_STATEFUL_DOMAINS = 'localhost:5195,localhost:8025'
php artisan edulink:browser-fixture "$env:TEMP/edulink-redesign-fixture.json" --no-interaction
php artisan serve --host=localhost --port=8025
```

**Terminal 2, depuis `frontend`** :

```powershell
$env:VITE_API_URL = 'http://localhost:8025'
npm run dev -- --host localhost --port 5195 --strictPort
```

**Terminal 3, depuis `frontend`** :

```powershell
node scripts/redesign-smoke.mjs
```

Par défaut, le script attend `%TEMP%/edulink-redesign-fixture.json`, les ports `5195`/`8025` et Chrome dans son emplacement Windows standard. Options : `QA_BASE_URL`, `QA_API_URL`, `QA_FIXTURE`, `QA_ARTIFACTS_DIR`, `QA_CDP_PORT`, `CHROME_PATH`. Les captures sortent dans `%TEMP%/edulink-redesign-browser`. Le fichier de fixture contient des mots de passe QA : le garder hors du dépôt. Arrêter les serveurs et fermer les terminaux QA après la recette pour éliminer leurs variables d'environnement.

### Parcours de recette manuelle

1. Visiteur : accueil, catalogues, détails, images et invitation à se connecter pour participer.
2. Étudiant : inscription avec filière active sans niveau, OTP invalide/expiré/renvoyé, accès après validation, onboarding une seule fois et modification des intérêts.
3. Organisateur : OTP, attente sans accès, approbation/refus admin, courriel et connexion après décision.
4. Admin : créer un club, traiter la première adhésion, désigner un membre accepté, vérifier le transfert de gestion au responsable.
5. Responsable/organisateur : événement avec images, modification, capacité, inscriptions et annulation ; vérifier les accès croisés interdits.
6. Étudiant : inscription/désinscription ; gestionnaire : présence après le début et correction ; contrôler les historiques.
7. Partage : activation, consultation anonyme filtrée, révocation et ancien lien invalide.
8. Tous les rôles : profil/photo, mot de passe, notifications ; messagerie entre rôles autorisés ; comptes désactivés.
9. Affichage : bureau, tablette, 390 et 320 px, menus, modales, tableaux et absence de débordement horizontal.

## 11. Exploitation et dépannage

### Éléments nécessaires à une mise en ligne

La mise en production reste à adapter à l'hébergement choisi. `php artisan serve` et `npm run preview` sont des outils locaux. Construire `frontend/dist` avec la valeur de production de `VITE_API_URL`, servir la SPA avec repli vers `index.html` pour les routes React et configurer le serveur PHP avec `backend/public` comme racine.

Configurer HTTPS, les origines CORS, `APP_URL`, `FRONTEND_URL`, les domaines Sanctum et les cookies pour les domaines réellement utilisés. Désactiver `APP_DEBUG` en production. Les valeurs `VITE_*` sont intégrées au build et visibles dans le navigateur ; elles ne doivent pas contenir de secret.

Le fonctionnement actuel emploie sessions et cache sur fichiers, et `QUEUE_CONNECTION=sync`. Il exige des répertoires `storage`, `bootstrap/cache` et de téléversement inscriptibles. Un déploiement sur plusieurs instances nécessitera de revoir le stockage des sessions et des médias.

Sauvegarder ensemble **la base complète avec triggers et journal des migrations**, **`APP_KEY`**, les paramètres nécessaires et **les trois répertoires de médias**. Les dépendances et `dist` peuvent être reconstruits à partir des lockfiles. Ne pas publier le `.env`, la base de données ou les fichiers de fixture dans le dossier web.

### Dépannage courant

| Symptôme | Vérification |
| --- | --- |
| API injoignable | Serveur SQL/API démarré, port `8000` et `VITE_API_URL` ; relancer Vite après modification du `.env` frontend. |
| `419` / session absente | Même hôte SPA/API, obtention du cookie CSRF, domaines Sanctum, session et origine autorisée ; `php artisan config:clear` après changement de configuration. |
| Erreur CORS | Vérifier les origines exactes de `FRONTEND_URL` et `FRONTEND_URL_ALT`, port compris ; autoriser les credentials. |
| Inscription sans choix de filière | Appliquer les migrations et créer des filières actives ; aucun catalogue de niveaux n'est nécessaire. |
| Code OTP non reçu | Vérifier `mail_sent`, `OTP_MAILER=smtp`, connexion au fournisseur, expéditeur et spam ; respecter le délai de renvoi. |
| Organisateur sans accès | Distinguer OTP à vérifier, demande admin `pending/rejected` et activation par lien du parcours admin. |
| Image absente après transfert | Copier les fichiers physiques, vérifier les chemins en base, droits et `APP_URL` ; un brouillon peut être invisible au visiteur. |
| Upload refusé | Vérifier limites du fichier, total des images, types, dimensions, `upload_max_filesize`, `post_max_size` et limite du serveur HTTP. |
| Événements absents / inscriptions closes | Contrôler dates, heure, publication, clôture et statut du club ; les données de démonstration vieillissent. |
| Heure décalée | Backend configuré en UTC et `DB_TIMEZONE=+00:00` ; réutiliser les utilitaires de conversion et les tests de dates. |
| Refus de la suite PHP | Utiliser une base préparée nommée `campusconnect_test_*` ; vérifier un éventuel cache de configuration. |
| Table ou colonne manquante | Comparer `migrate:status` au tableau des migrations ; appliquer les fichiers manquants dans l'ordre. |
| `php artisan db:show` échoue sur MariaDB | Échec observé le 22 décembre sur `performance_schema.session_status` ; utiliser le client SQL et `migrate:status` pour l'inspection. Cette commande d'information n'est pas un prérequis de démarrage. |

Les logs Laravel sont sous `backend/storage/logs`. Consulter aussi la console et l'onglet réseau du navigateur pour différencier validation, session et panne API.

## 12. Travail restant et points de vigilance

| Priorité / sujet | Action pour la suite |
| --- | --- |
| Reprise du code | Récupérer la branche `main` à jour et vérifier `git status --short` avant de commencer les évolutions. |
| Reproduction sur une machine neuve | Exécuter import initial et migrations sur une instance vide dédiée ; ce parcours complet n'a pas été réexécuté pendant cette consolidation documentaire. |
| Validation de l'environnement cible | Relancer backend, navigateur et réception SMTP ; valider explicitement MySQL 8 si ce moteur est retenu. |
| Avertissements frontend | Corriger progressivement les 14 avertissements React actuels, principalement états dans les effets et exports de composants, sans modifier les parcours métier. |
| Automatisation de la recette | Mettre à jour les anciens scripts navigateur qui attendent les modules retirés et prévoir une exécution reproductible dans l'intégration continue. |
| Intérêts étudiants | Ils sont stockés et affichés. Un moteur de recommandation reste à concevoir si le produit le demande. |
| Notifications email / rappels | Aucun ordonnanceur de rappels d'événements ni traitement général des notifications SQL email n'est livré dans les routes console actuelles. Définir le besoin avant de compléter l'envoi. |
| Autres tables du schéma initial | Avis, signalements, publications, commentaires et documents de club existent dans le SQL initial ; ils n'ont pas de parcours/API actifs dans cette livraison. À cadrer comme évolutions futures. |
| Exploitation | Définir hébergement, sauvegardes/restauration, gestion des médias et charge attendue avant une mise en service partagée. |

Les captures illustrent les écrans à un instant donné ; elles ne prouvent pas le fonctionnement d'un parcours complet. Les résultats de tests historiques ci-dessus ne constituent pas une recette exhaustive de tous les navigateurs ni un test de charge.

## 13. Éléments à transmettre

- [x] Sources complets `backend` et `frontend`, lockfiles, migrations, tests, `campusconnect.sql`, ce document et dossier de captures inclus dans la livraison Git.
- [x] État Git relu ; fichiers sources, migrations, documentation et captures rassemblés pour la passation sur `main`.
- [ ] Sauvegarde actuelle de la base avec triggers et table `migrations`, à transmettre par un canal adapté ; le SQL initial seul ne suffit pas pour retrouver les données existantes.
- [ ] Photos de profil, logos et images d'événements copiés avec leurs chemins.
- [ ] `APP_KEY` et paramètres d'environnement transmis séparément, ainsi que les accès à l'hébergement/SQL/SMTP nécessaires au repreneur.
- [ ] Compte administrateur de reprise identifié ; aucun mot de passe réel ajouté à ce document ou au dépôt.
- [ ] Démarrage et contrôles de la section 10 rejoués sur la machine du repreneur ; limites restantes consignées dans son suivi de travail.

## 14. Captures du MVP 1

Les **sept PNG et le PDF** fournis restent dans leur dossier d'origine. Le PDF de la landing page est disponible [ici](<documentation screen shotes MVP1/landing page.pdf>). Les images ci-dessous servent de référence visuelle pour la reprise ; conserver les noms si ce dossier est déplacé avec le projet.

<details>
<summary>Créer un compte</summary>

![Créer un compte](<documentation screen shotes MVP1/Créer un compte.png>)

</details>

<details>
<summary>Vérifier mon adresse email</summary>

![Vérifier mon adresse email](<documentation screen shotes MVP1/Vérifier mon adresse email.png>)

</details>

<details>
<summary>Accueil étudiant</summary>

![Accueil étudiant](<documentation screen shotes MVP1/landing page pour etudiant.png>)

</details>

<details>
<summary>Clubs pour l'étudiant</summary>

![Clubs pour l'étudiant](<documentation screen shotes MVP1/partie club pour etudiant.png>)

</details>

<details>
<summary>Événements pour l'étudiant</summary>

![Événements pour l'étudiant](<documentation screen shotes MVP1/partie evenement pour etudiant.png>)

</details>

<details>
<summary>Tableau de bord administrateur</summary>

![Tableau de bord administrateur](<documentation screen shotes MVP1/Tableau de bord pour admin.png>)

</details>

<details>
<summary>Tableau de bord organisateur</summary>

![Tableau de bord organisateur](<documentation screen shotes MVP1/Tableau de bord pour organisateur.png>)

</details>
