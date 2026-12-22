-- ============================================================
-- CAMPUSCONNECT - Script SQL complet
-- SGBD : MySQL 8.0.16+ ou MariaDB 10.5+
-- Encodage : UTF-8 (utf8mb4)
-- ============================================================

CREATE DATABASE IF NOT EXISTS campusconnect
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE campusconnect;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- Pour réexécuter le script, les tables existantes sont supprimées.
DROP TABLE IF EXISTS NOTIFICATION;
DROP TABLE IF EXISTS DOCUMENT_CLUB;
DROP TABLE IF EXISTS COMMENTAIRE_PUBLICATION;
DROP TABLE IF EXISTS PUBLICATION;
DROP TABLE IF EXISTS SIGNALEMENT;
DROP TABLE IF EXISTS AVIS;
DROP TABLE IF EXISTS HISTORIQUE_ACTIVITE;
DROP TABLE IF EXISTS MESSAGE;
DROP TABLE IF EXISTS RESERVATION;
DROP TABLE IF EXISTS MATERIEL;
DROP TABLE IF EXISTS CATEGORIE;
DROP TABLE IF EXISTS INSCRIPTION;
DROP TABLE IF EXISTS EVENEMENT;
DROP TABLE IF EXISTS ADHESION;
DROP TABLE IF EXISTS DESIGNATION_RESPONSABLE;
DROP TABLE IF EXISTS CLUB;
DROP TABLE IF EXISTS ADMINISTRATEUR;
DROP TABLE IF EXISTS ORGANISATEUR;
DROP TABLE IF EXISTS ETUDIANT;
DROP TABLE IF EXISTS UTILISATEUR;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================
-- 1. UTILISATEURS ET ROLES
-- ============================================================

CREATE TABLE UTILISATEUR (
    id_utilisateur BIGINT UNSIGNED AUTO_INCREMENT,
    `role` ENUM('etudiant', 'organisateur', 'administrateur') NOT NULL,
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    email VARCHAR(190) NOT NULL,
    mot_de_passe VARCHAR(255) NOT NULL,
    telephone VARCHAR(30) NULL,
    photo_profil VARCHAR(500) NULL,
    date_creation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    statut ENUM('actif', 'desactive') NOT NULL DEFAULT 'actif',
    PRIMARY KEY (id_utilisateur),
    UNIQUE KEY uq_utilisateur_email (email),
    KEY idx_utilisateur_role_statut (`role`, statut)
) ENGINE=InnoDB;

CREATE TABLE ETUDIANT (
    id_utilisateur BIGINT UNSIGNED,
    CNE VARCHAR(30) NOT NULL,
    filiere VARCHAR(150) NULL,
    niveau VARCHAR(100) NULL,
    departement VARCHAR(150) NULL,
    PRIMARY KEY (id_utilisateur),
    UNIQUE KEY uq_etudiant_cne (CNE),
    CONSTRAINT fk_etudiant_utilisateur
        FOREIGN KEY (id_utilisateur) REFERENCES UTILISATEUR(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE ORGANISATEUR (
    id_utilisateur BIGINT UNSIGNED,
    fonction VARCHAR(150) NULL,
    organisme VARCHAR(150) NULL,
    PRIMARY KEY (id_utilisateur),
    CONSTRAINT fk_organisateur_utilisateur
        FOREIGN KEY (id_utilisateur) REFERENCES UTILISATEUR(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE ADMINISTRATEUR (
    id_utilisateur BIGINT UNSIGNED,
    niveau_acces VARCHAR(100) NULL,
    PRIMARY KEY (id_utilisateur),
    CONSTRAINT fk_administrateur_utilisateur
        FOREIGN KEY (id_utilisateur) REFERENCES UTILISATEUR(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ============================================================
-- 2. CLUBS, ADHESIONS ET DESIGNATION DES RESPONSABLES
-- ============================================================

CREATE TABLE CLUB (
    id_club BIGINT UNSIGNED AUTO_INCREMENT,
    nom VARCHAR(150) NOT NULL,
    description TEXT NULL,
    date_creation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    statut ENUM('actif', 'archive') NOT NULL DEFAULT 'actif',
    id_administrateur_createur BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (id_club),
    KEY idx_club_statut (statut),
    CONSTRAINT fk_club_administrateur_createur
        FOREIGN KEY (id_administrateur_createur) REFERENCES ADMINISTRATEUR(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE ADHESION (
    id_adhesion BIGINT UNSIGNED AUTO_INCREMENT,
    date_demande DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_decision DATETIME NULL,
    date_depart DATETIME NULL,
    statut ENUM('en_attente', 'acceptee', 'refusee', 'quitte') NOT NULL DEFAULT 'en_attente',
    id_etudiant BIGINT UNSIGNED NOT NULL,
    id_club BIGINT UNSIGNED NOT NULL,
    -- Une seule demande en attente ou adhesion active par etudiant et par club.
    id_etudiant_actif BIGINT UNSIGNED
        GENERATED ALWAYS AS (CASE WHEN statut IN ('en_attente', 'acceptee') THEN id_etudiant ELSE NULL END) STORED,
    id_club_actif BIGINT UNSIGNED
        GENERATED ALWAYS AS (CASE WHEN statut IN ('en_attente', 'acceptee') THEN id_club ELSE NULL END) STORED,
    PRIMARY KEY (id_adhesion),
    UNIQUE KEY uq_adhesion_active (id_etudiant_actif, id_club_actif),
    KEY idx_adhesion_club_statut (id_club, statut),
    KEY idx_adhesion_etudiant (id_etudiant),
    CONSTRAINT fk_adhesion_etudiant
        FOREIGN KEY (id_etudiant) REFERENCES ETUDIANT(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_adhesion_club
        FOREIGN KEY (id_club) REFERENCES CLUB(id_club)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_adhesion_dates CHECK (
        (date_decision IS NULL OR date_decision >= date_demande)
        AND (date_depart IS NULL OR date_depart >= date_demande)
    )
) ENGINE=InnoDB;

CREATE TABLE DESIGNATION_RESPONSABLE (
    id_designation BIGINT UNSIGNED AUTO_INCREMENT,
    date_designation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_fin DATETIME NULL,
    statut ENUM('active', 'terminee') NOT NULL DEFAULT 'active',
    id_administrateur BIGINT UNSIGNED NOT NULL,
    id_etudiant BIGINT UNSIGNED NOT NULL,
    id_club BIGINT UNSIGNED NOT NULL,
    id_club_actif BIGINT UNSIGNED
        GENERATED ALWAYS AS (CASE WHEN statut = 'active' THEN id_club ELSE NULL END) STORED,
    PRIMARY KEY (id_designation),
    -- Un seul responsable actif par club.
    UNIQUE KEY uq_designation_responsable_actif (id_club_actif),
    KEY idx_designation_etudiant (id_etudiant, statut),
    CONSTRAINT fk_designation_administrateur
        FOREIGN KEY (id_administrateur) REFERENCES ADMINISTRATEUR(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_designation_etudiant
        FOREIGN KEY (id_etudiant) REFERENCES ETUDIANT(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_designation_club
        FOREIGN KEY (id_club) REFERENCES CLUB(id_club)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_designation_dates CHECK (date_fin IS NULL OR date_fin >= date_designation)
) ENGINE=InnoDB;

-- ============================================================
-- 3. EVENEMENTS ET INSCRIPTIONS
-- ============================================================

CREATE TABLE EVENEMENT (
    id_evenement BIGINT UNSIGNED AUTO_INCREMENT,
    titre VARCHAR(200) NOT NULL,
    description TEXT NULL,
    date_debut DATE NOT NULL,
    date_fin DATE NOT NULL,
    heure_debut TIME NOT NULL,
    heure_fin TIME NOT NULL,
    lieu VARCHAR(255) NOT NULL,
    capacite_maximale INT UNSIGNED NOT NULL,
    statut ENUM('brouillon', 'publie', 'annule', 'termine') NOT NULL DEFAULT 'brouillon',
    date_creation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_modification DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    id_createur BIGINT UNSIGNED NOT NULL,
    id_club BIGINT UNSIGNED NULL,
    PRIMARY KEY (id_evenement),
    KEY idx_evenement_dates (date_debut, date_fin),
    KEY idx_evenement_statut (statut),
    KEY idx_evenement_club (id_club),
    KEY idx_evenement_createur (id_createur),
    CONSTRAINT fk_evenement_createur
        FOREIGN KEY (id_createur) REFERENCES UTILISATEUR(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_evenement_club
        FOREIGN KEY (id_club) REFERENCES CLUB(id_club)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_evenement_dates CHECK (date_fin >= date_debut),
    CONSTRAINT chk_evenement_heures CHECK (
        date_fin > date_debut OR heure_fin > heure_debut
    ),
    CONSTRAINT chk_evenement_capacite CHECK (capacite_maximale > 0)
) ENGINE=InnoDB;

CREATE TABLE INSCRIPTION (
    id_inscription BIGINT UNSIGNED AUTO_INCREMENT,
    date_inscription DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_desinscription DATETIME NULL,
    statut_inscription ENUM('confirmee', 'desinscrite', 'annulee_evenement') NOT NULL DEFAULT 'confirmee',
    statut_presence ENUM('en_attente', 'present', 'absent') NOT NULL DEFAULT 'en_attente',
    date_confirmation_presence DATETIME NULL,
    id_etudiant BIGINT UNSIGNED NOT NULL,
    id_evenement BIGINT UNSIGNED NOT NULL,
    id_confirme_par BIGINT UNSIGNED NULL,
    -- Autorise plusieurs anciennes inscriptions, mais une seule inscription active.
    id_etudiant_actif BIGINT UNSIGNED
        GENERATED ALWAYS AS (CASE WHEN statut_inscription = 'confirmee' THEN id_etudiant ELSE NULL END) STORED,
    id_evenement_actif BIGINT UNSIGNED
        GENERATED ALWAYS AS (CASE WHEN statut_inscription = 'confirmee' THEN id_evenement ELSE NULL END) STORED,
    PRIMARY KEY (id_inscription),
    UNIQUE KEY uq_inscription_active (id_etudiant_actif, id_evenement_actif),
    KEY idx_inscription_evenement_statut (id_evenement, statut_inscription),
    KEY idx_inscription_etudiant (id_etudiant),
    CONSTRAINT fk_inscription_etudiant
        FOREIGN KEY (id_etudiant) REFERENCES ETUDIANT(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_inscription_evenement
        FOREIGN KEY (id_evenement) REFERENCES EVENEMENT(id_evenement)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_inscription_confirme_par
        FOREIGN KEY (id_confirme_par) REFERENCES UTILISATEUR(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_inscription_dates CHECK (
        date_desinscription IS NULL OR date_desinscription >= date_inscription
    )
) ENGINE=InnoDB;

-- ============================================================
-- 4. MATERIEL ET RESERVATIONS
-- ============================================================

CREATE TABLE CATEGORIE (
    id_categorie BIGINT UNSIGNED AUTO_INCREMENT,
    nom_categorie VARCHAR(150) NOT NULL,
    description TEXT NULL,
    PRIMARY KEY (id_categorie),
    UNIQUE KEY uq_categorie_nom (nom_categorie)
) ENGINE=InnoDB;

CREATE TABLE MATERIEL (
    id_materiel BIGINT UNSIGNED AUTO_INCREMENT,
    nom VARCHAR(180) NOT NULL,
    description TEXT NULL,
    quantite_totale INT UNSIGNED NOT NULL DEFAULT 0,
    etat ENUM('disponible', 'maintenance', 'hors_service') NOT NULL DEFAULT 'disponible',
    id_categorie BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (id_materiel),
    KEY idx_materiel_categorie (id_categorie),
    CONSTRAINT fk_materiel_categorie
        FOREIGN KEY (id_categorie) REFERENCES CATEGORIE(id_categorie)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_materiel_quantite CHECK (quantite_totale >= 0)
) ENGINE=InnoDB;

CREATE TABLE RESERVATION (
    id_reservation BIGINT UNSIGNED AUTO_INCREMENT,
    date_reservation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_debut DATETIME NOT NULL,
    date_fin DATETIME NOT NULL,
    quantite INT UNSIGNED NOT NULL,
    statut ENUM('confirmee', 'refusee', 'annulee') NOT NULL DEFAULT 'confirmee',
    id_utilisateur BIGINT UNSIGNED NOT NULL,
    id_materiel BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (id_reservation),
    KEY idx_reservation_materiel_dates (id_materiel, date_debut, date_fin, statut),
    KEY idx_reservation_utilisateur (id_utilisateur),
    CONSTRAINT fk_reservation_utilisateur
        FOREIGN KEY (id_utilisateur) REFERENCES UTILISATEUR(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_reservation_materiel
        FOREIGN KEY (id_materiel) REFERENCES MATERIEL(id_materiel)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_reservation_dates CHECK (date_fin > date_debut),
    CONSTRAINT chk_reservation_quantite CHECK (quantite > 0)
) ENGINE=InnoDB;

-- ============================================================
-- 5. MESSAGERIE ET HISTORIQUE D'ACTIVITE
-- ============================================================

CREATE TABLE MESSAGE (
    id_message BIGINT UNSIGNED AUTO_INCREMENT,
    contenu TEXT NOT NULL,
    date_envoi DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    statut_lecture TINYINT(1) NOT NULL DEFAULT 0,
    id_expediteur BIGINT UNSIGNED NOT NULL,
    id_destinataire BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (id_message),
    KEY idx_message_conversation (id_expediteur, id_destinataire, date_envoi),
    KEY idx_message_destinataire_lecture (id_destinataire, statut_lecture),
    CONSTRAINT fk_message_expediteur
        FOREIGN KEY (id_expediteur) REFERENCES UTILISATEUR(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_message_destinataire
        FOREIGN KEY (id_destinataire) REFERENCES UTILISATEUR(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_message_lecture CHECK (statut_lecture IN (0, 1)),
    CONSTRAINT chk_message_destinataires CHECK (id_expediteur <> id_destinataire)
) ENGINE=InnoDB;

CREATE TABLE HISTORIQUE_ACTIVITE (
    id_historique BIGINT UNSIGNED AUTO_INCREMENT,
    type_activite VARCHAR(80) NOT NULL,
    description TEXT NOT NULL,
    date_activite DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    statut VARCHAR(60) NULL,
    details TEXT NULL,
    id_etudiant BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (id_historique),
    KEY idx_historique_etudiant_date (id_etudiant, date_activite),
    CONSTRAINT fk_historique_etudiant
        FOREIGN KEY (id_etudiant) REFERENCES ETUDIANT(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ============================================================
-- 6. AVIS ET SIGNALEMENTS
-- ============================================================

CREATE TABLE AVIS (
    id_avis BIGINT UNSIGNED AUTO_INCREMENT,
    note TINYINT UNSIGNED NOT NULL,
    commentaire TEXT NULL,
    date_avis DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_modification DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    statut_publication ENUM('publie', 'masque', 'supprime') NOT NULL DEFAULT 'publie',
    id_etudiant BIGINT UNSIGNED NOT NULL,
    id_evenement BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (id_avis),
    UNIQUE KEY uq_avis_etudiant_evenement (id_etudiant, id_evenement),
    KEY idx_avis_evenement_statut (id_evenement, statut_publication),
    CONSTRAINT fk_avis_etudiant
        FOREIGN KEY (id_etudiant) REFERENCES ETUDIANT(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_avis_evenement
        FOREIGN KEY (id_evenement) REFERENCES EVENEMENT(id_evenement)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_avis_note CHECK (note BETWEEN 1 AND 5)
) ENGINE=InnoDB;

CREATE TABLE SIGNALEMENT (
    id_signalement BIGINT UNSIGNED AUTO_INCREMENT,
    motif VARCHAR(180) NOT NULL,
    description TEXT NULL,
    date_signalement DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    statut ENUM('en_attente', 'traite', 'rejete') NOT NULL DEFAULT 'en_attente',
    date_traitement DATETIME NULL,
    action_traitement TEXT NULL,
    id_utilisateur BIGINT UNSIGNED NOT NULL,
    id_avis BIGINT UNSIGNED NOT NULL,
    id_administrateur_traitement BIGINT UNSIGNED NULL,
    PRIMARY KEY (id_signalement),
    KEY idx_signalement_statut_date (statut, date_signalement),
    KEY idx_signalement_avis (id_avis),
    CONSTRAINT fk_signalement_utilisateur
        FOREIGN KEY (id_utilisateur) REFERENCES UTILISATEUR(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_signalement_avis
        FOREIGN KEY (id_avis) REFERENCES AVIS(id_avis)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_signalement_administrateur
        FOREIGN KEY (id_administrateur_traitement) REFERENCES ADMINISTRATEUR(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_signalement_traitement CHECK (
        (statut = 'en_attente' AND id_administrateur_traitement IS NULL)
        OR statut <> 'en_attente'
    )
) ENGINE=InnoDB;

-- ============================================================
-- 7. PUBLICATIONS, COMMENTAIRES ET DOCUMENTS DES CLUBS
-- ============================================================

CREATE TABLE PUBLICATION (
    id_publication BIGINT UNSIGNED AUTO_INCREMENT,
    titre VARCHAR(200) NOT NULL,
    contenu TEXT NOT NULL,
    type_publication ENUM('actualite', 'annonce') NOT NULL,
    date_publication DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_modification DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    statut ENUM('publiee', 'masquee', 'supprimee') NOT NULL DEFAULT 'publiee',
    id_club BIGINT UNSIGNED NOT NULL,
    id_auteur BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (id_publication),
    KEY idx_publication_club_date (id_club, date_publication),
    KEY idx_publication_auteur (id_auteur),
    CONSTRAINT fk_publication_club
        FOREIGN KEY (id_club) REFERENCES CLUB(id_club)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_publication_auteur
        FOREIGN KEY (id_auteur) REFERENCES ETUDIANT(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE COMMENTAIRE_PUBLICATION (
    id_commentaire BIGINT UNSIGNED AUTO_INCREMENT,
    contenu TEXT NOT NULL,
    date_commentaire DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_modification DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    statut ENUM('visible', 'masque', 'supprime') NOT NULL DEFAULT 'visible',
    date_moderation DATETIME NULL,
    action_moderation VARCHAR(255) NULL,
    id_publication BIGINT UNSIGNED NOT NULL,
    id_auteur BIGINT UNSIGNED NOT NULL,
    id_moderateur BIGINT UNSIGNED NULL,
    PRIMARY KEY (id_commentaire),
    KEY idx_commentaire_publication_date (id_publication, date_commentaire),
    KEY idx_commentaire_auteur (id_auteur),
    CONSTRAINT fk_commentaire_publication
        FOREIGN KEY (id_publication) REFERENCES PUBLICATION(id_publication)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_commentaire_auteur
        FOREIGN KEY (id_auteur) REFERENCES ETUDIANT(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_commentaire_moderateur
        FOREIGN KEY (id_moderateur) REFERENCES ETUDIANT(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE DOCUMENT_CLUB (
    id_document BIGINT UNSIGNED AUTO_INCREMENT,
    nom_document VARCHAR(200) NOT NULL,
    description TEXT NULL,
    type_fichier VARCHAR(100) NOT NULL,
    chemin_fichier VARCHAR(500) NOT NULL,
    date_ajout DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    statut ENUM('actif', 'archive') NOT NULL DEFAULT 'actif',
    id_club BIGINT UNSIGNED NOT NULL,
    id_ajoute_par BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (id_document),
    KEY idx_document_club_date (id_club, date_ajout),
    CONSTRAINT fk_document_club
        FOREIGN KEY (id_club) REFERENCES CLUB(id_club)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_document_ajoute_par
        FOREIGN KEY (id_ajoute_par) REFERENCES ETUDIANT(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ============================================================
-- 8. NOTIFICATIONS
-- Une notification est enregistree par canal : in_app ou email.
-- ============================================================

CREATE TABLE NOTIFICATION (
    id_notification BIGINT UNSIGNED AUTO_INCREMENT,
    titre VARCHAR(200) NOT NULL,
    contenu TEXT NOT NULL,
    type_notification ENUM(
        'annulation_evenement',
        'confirmation_inscription',
        'rappel_evenement',
        'decision_adhesion',
        'decision_reservation',
        'nouveau_message',
        'nouvelle_publication'
    ) NOT NULL,
    date_creation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_envoi DATETIME NULL,
    statut_lecture TINYINT(1) NOT NULL DEFAULT 0,
    canal_envoi ENUM('in_app', 'email') NOT NULL,
    id_destinataire BIGINT UNSIGNED NOT NULL,
    id_evenement BIGINT UNSIGNED NULL,
    id_inscription BIGINT UNSIGNED NULL,
    id_adhesion BIGINT UNSIGNED NULL,
    id_reservation BIGINT UNSIGNED NULL,
    id_message BIGINT UNSIGNED NULL,
    id_publication BIGINT UNSIGNED NULL,
    PRIMARY KEY (id_notification),
    KEY idx_notification_destinataire (id_destinataire, statut_lecture, date_creation),
    KEY idx_notification_evenement (id_evenement),
    KEY idx_notification_inscription (id_inscription),
    KEY idx_notification_adhesion (id_adhesion),
    KEY idx_notification_reservation (id_reservation),
    KEY idx_notification_message (id_message),
    KEY idx_notification_publication (id_publication),
    CONSTRAINT fk_notification_destinataire
        FOREIGN KEY (id_destinataire) REFERENCES UTILISATEUR(id_utilisateur)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_notification_evenement
        FOREIGN KEY (id_evenement) REFERENCES EVENEMENT(id_evenement)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_notification_inscription
        FOREIGN KEY (id_inscription) REFERENCES INSCRIPTION(id_inscription)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_notification_adhesion
        FOREIGN KEY (id_adhesion) REFERENCES ADHESION(id_adhesion)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_notification_reservation
        FOREIGN KEY (id_reservation) REFERENCES RESERVATION(id_reservation)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_notification_message
        FOREIGN KEY (id_message) REFERENCES MESSAGE(id_message)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_notification_publication
        FOREIGN KEY (id_publication) REFERENCES PUBLICATION(id_publication)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_notification_lecture CHECK (statut_lecture IN (0, 1))
) ENGINE=InnoDB;

-- ============================================================
-- 9. TRIGGERS : CONTROLES METIER ET NOTIFICATIONS AUTOMATIQUES
-- ============================================================

DELIMITER $$

-- Chaque sous-type doit correspondre au role declare dans UTILISATEUR.
CREATE TRIGGER bi_etudiant_role
BEFORE INSERT ON ETUDIANT
FOR EACH ROW
BEGIN
    DECLARE v_role VARCHAR(30);
    SELECT `role` INTO v_role FROM UTILISATEUR WHERE id_utilisateur = NEW.id_utilisateur;
    IF v_role <> 'etudiant' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Le role de cet utilisateur n est pas etudiant.';
    END IF;
END$$

CREATE TRIGGER bi_organisateur_role
BEFORE INSERT ON ORGANISATEUR
FOR EACH ROW
BEGIN
    DECLARE v_role VARCHAR(30);
    SELECT `role` INTO v_role FROM UTILISATEUR WHERE id_utilisateur = NEW.id_utilisateur;
    IF v_role <> 'organisateur' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Le role de cet utilisateur n est pas organisateur.';
    END IF;
END$$

CREATE TRIGGER bi_administrateur_role
BEFORE INSERT ON ADMINISTRATEUR
FOR EACH ROW
BEGIN
    DECLARE v_role VARCHAR(30);
    SELECT `role` INTO v_role FROM UTILISATEUR WHERE id_utilisateur = NEW.id_utilisateur;
    IF v_role <> 'administrateur' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Le role de cet utilisateur n est pas administrateur.';
    END IF;
END$$

-- Le responsable designe doit etre membre actif du club.
CREATE TRIGGER bi_designation_responsable
BEFORE INSERT ON DESIGNATION_RESPONSABLE
FOR EACH ROW
BEGIN
    DECLARE v_count INT DEFAULT 0;
    IF NEW.statut = 'active' THEN
        SELECT COUNT(*) INTO v_count
        FROM ADHESION
        WHERE id_etudiant = NEW.id_etudiant
          AND id_club = NEW.id_club
          AND statut = 'acceptee';
        IF v_count = 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Le responsable doit etre membre actif du club.';
        END IF;
        SET NEW.date_fin = NULL;
    END IF;
END$$

CREATE TRIGGER bu_designation_responsable
BEFORE UPDATE ON DESIGNATION_RESPONSABLE
FOR EACH ROW
BEGIN
    DECLARE v_count INT DEFAULT 0;
    IF NEW.statut = 'active' THEN
        SELECT COUNT(*) INTO v_count
        FROM ADHESION
        WHERE id_etudiant = NEW.id_etudiant
          AND id_club = NEW.id_club
          AND statut = 'acceptee';
        IF v_count = 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Le responsable doit etre membre actif du club.';
        END IF;
        SET NEW.date_fin = NULL;
    ELSEIF OLD.statut = 'active' AND NEW.statut = 'terminee' AND NEW.date_fin IS NULL THEN
        SET NEW.date_fin = CURRENT_TIMESTAMP;
    END IF;
END$$

-- Un evenement independant est cree par un organisateur.
-- Un evenement de club est cree par le responsable actif de ce club.
-- La capacite ne peut pas etre reduite sous le nombre d'inscriptions confirmees.
CREATE TRIGGER bi_evenement_regles
BEFORE INSERT ON EVENEMENT
FOR EACH ROW
BEGIN
    DECLARE v_count INT DEFAULT 0;
    DECLARE v_role VARCHAR(30);
    IF NEW.id_club IS NULL THEN
        SELECT COUNT(*) INTO v_count
        FROM ORGANISATEUR WHERE id_utilisateur = NEW.id_createur;
        IF v_count = 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Un evenement independant doit etre cree par un organisateur.';
        END IF;
    ELSE
        SELECT COUNT(*) INTO v_count
        FROM DESIGNATION_RESPONSABLE
        WHERE id_club = NEW.id_club
          AND id_etudiant = NEW.id_createur
          AND statut = 'active';
        IF v_count = 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Seul le responsable actif du club peut creer son evenement.';
        END IF;
    END IF;
END$$

CREATE TRIGGER bu_evenement_regles
BEFORE UPDATE ON EVENEMENT
FOR EACH ROW
BEGIN
    DECLARE v_count INT DEFAULT 0;
    -- On revérifie le rôle uniquement si le créateur ou le club est changé.
    -- Le créateur initial conserve le droit de modifier/annuler son événement.
    IF NEW.id_createur <> OLD.id_createur OR NOT (NEW.id_club <=> OLD.id_club) THEN
        IF NEW.id_club IS NULL THEN
            SELECT COUNT(*) INTO v_count
            FROM ORGANISATEUR WHERE id_utilisateur = NEW.id_createur;
            IF v_count = 0 THEN
                SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Un evenement independant doit avoir un organisateur comme createur.';
            END IF;
        ELSE
            SELECT COUNT(*) INTO v_count
            FROM DESIGNATION_RESPONSABLE
            WHERE id_club = NEW.id_club
              AND id_etudiant = NEW.id_createur
              AND statut = 'active';
            IF v_count = 0 THEN
                SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Le createur doit etre le responsable actif du club.';
            END IF;
        END IF;
    END IF;

    SELECT COUNT(*) INTO v_count
    FROM INSCRIPTION
    WHERE id_evenement = NEW.id_evenement
      AND statut_inscription = 'confirmee';
    IF NEW.capacite_maximale < v_count THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La capacite ne peut pas etre inferieure aux inscriptions confirmees.';
    END IF;
END$$

-- Une inscription confirmee est possible uniquement sur un evenement publie
-- et tant qu'il reste des places.
CREATE TRIGGER bi_inscription_capacite
BEFORE INSERT ON INSCRIPTION
FOR EACH ROW
BEGIN
    DECLARE v_capacite INT DEFAULT 0;
    DECLARE v_statut_evenement VARCHAR(30);
    DECLARE v_count INT DEFAULT 0;
    IF NEW.statut_inscription = 'confirmee' THEN
        SELECT capacite_maximale, statut
          INTO v_capacite, v_statut_evenement
        FROM EVENEMENT WHERE id_evenement = NEW.id_evenement;
        IF v_statut_evenement <> 'publie' THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Inscription impossible : evenement non publie ou indisponible.';
        END IF;
        SELECT COUNT(*) INTO v_count
        FROM INSCRIPTION
        WHERE id_evenement = NEW.id_evenement
          AND statut_inscription = 'confirmee';
        IF v_count >= v_capacite THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Evenement complet : inscription refusee.';
        END IF;
    END IF;
END$$

CREATE TRIGGER bu_inscription_capacite
BEFORE UPDATE ON INSCRIPTION
FOR EACH ROW
BEGIN
    DECLARE v_capacite INT DEFAULT 0;
    DECLARE v_statut_evenement VARCHAR(30);
    DECLARE v_count INT DEFAULT 0;
    IF NEW.statut_inscription = 'confirmee'
       AND (OLD.statut_inscription <> 'confirmee' OR NEW.id_evenement <> OLD.id_evenement) THEN
        SELECT capacite_maximale, statut
          INTO v_capacite, v_statut_evenement
        FROM EVENEMENT WHERE id_evenement = NEW.id_evenement;
        IF v_statut_evenement <> 'publie' THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Reinscription impossible : evenement non publie ou indisponible.';
        END IF;
        SELECT COUNT(*) INTO v_count
        FROM INSCRIPTION
        WHERE id_evenement = NEW.id_evenement
          AND statut_inscription = 'confirmee'
          AND id_inscription <> OLD.id_inscription;
        IF v_count >= v_capacite THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Evenement complet : inscription refusee.';
        END IF;
    END IF;

    IF NEW.statut_presence IN ('present', 'absent')
       AND (OLD.statut_presence <> NEW.statut_presence OR OLD.id_confirme_par <> NEW.id_confirme_par) THEN
        IF NEW.id_confirme_par IS NULL THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Le responsable de la confirmation de presence est obligatoire.';
        END IF;
        IF NOT EXISTS (
            SELECT 1
            FROM EVENEMENT e
            WHERE e.id_evenement = NEW.id_evenement
              AND (
                  (e.id_club IS NULL AND e.id_createur = NEW.id_confirme_par)
                  OR
                  (e.id_club IS NOT NULL AND EXISTS (
                      SELECT 1
                      FROM DESIGNATION_RESPONSABLE d
                      WHERE d.id_club = e.id_club
                        AND d.id_etudiant = NEW.id_confirme_par
                        AND d.statut = 'active'
                  ))
              )
        ) THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Seul l organisateur ou le responsable actif du club peut confirmer la presence.';
        END IF;
        SET NEW.date_confirmation_presence = CURRENT_TIMESTAMP;
    END IF;
END$$

-- Les avis sont autorises uniquement apres confirmation de presence.
CREATE TRIGGER bi_avis_presence
BEFORE INSERT ON AVIS
FOR EACH ROW
BEGIN
    DECLARE v_count INT DEFAULT 0;
    SELECT COUNT(*) INTO v_count
    FROM INSCRIPTION
    WHERE id_etudiant = NEW.id_etudiant
      AND id_evenement = NEW.id_evenement
      AND statut_presence = 'present';
    IF v_count = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Un avis est autorise uniquement pour un etudiant present.';
    END IF;
END$$

CREATE TRIGGER bu_avis_presence
BEFORE UPDATE ON AVIS
FOR EACH ROW
BEGIN
    DECLARE v_count INT DEFAULT 0;
    SELECT COUNT(*) INTO v_count
    FROM INSCRIPTION
    WHERE id_etudiant = NEW.id_etudiant
      AND id_evenement = NEW.id_evenement
      AND statut_presence = 'present';
    IF v_count = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'L avis doit appartenir a un etudiant present a l evenement.';
    END IF;
END$$

-- Les reservations sont confirmees automatiquement si la quantite est disponible
-- sur toute la periode demandee ; sinon elles passent a refusee.
CREATE TRIGGER bi_reservation_disponibilite
BEFORE INSERT ON RESERVATION
FOR EACH ROW
BEGIN
    DECLARE v_total INT DEFAULT 0;
    DECLARE v_etat VARCHAR(30);
    DECLARE v_reserve INT DEFAULT 0;
    DECLARE v_role VARCHAR(30);
    SELECT quantite_totale, etat INTO v_total, v_etat
    FROM MATERIEL WHERE id_materiel = NEW.id_materiel;
    SELECT `role` INTO v_role FROM UTILISATEUR WHERE id_utilisateur = NEW.id_utilisateur;
    IF v_role = 'administrateur' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Les administrateurs ne peuvent pas reserver le materiel.';
    END IF;
    SELECT COALESCE(SUM(quantite), 0) INTO v_reserve
    FROM RESERVATION
    WHERE id_materiel = NEW.id_materiel
      AND statut = 'confirmee'
      AND date_debut < NEW.date_fin
      AND date_fin > NEW.date_debut;
    IF v_etat <> 'disponible' OR NEW.quantite + v_reserve > v_total THEN
        SET NEW.statut = 'refusee';
    ELSE
        SET NEW.statut = 'confirmee';
    END IF;
END$$

CREATE TRIGGER bu_reservation_disponibilite
BEFORE UPDATE ON RESERVATION
FOR EACH ROW
BEGIN
    DECLARE v_total INT DEFAULT 0;
    DECLARE v_etat VARCHAR(30);
    DECLARE v_reserve INT DEFAULT 0;
    DECLARE v_role VARCHAR(30);
    IF NEW.statut <> 'annulee' THEN
        SELECT quantite_totale, etat INTO v_total, v_etat
        FROM MATERIEL WHERE id_materiel = NEW.id_materiel;
        SELECT `role` INTO v_role FROM UTILISATEUR WHERE id_utilisateur = NEW.id_utilisateur;
        IF v_role = 'administrateur' THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Les administrateurs ne peuvent pas reserver le materiel.';
        END IF;
        SELECT COALESCE(SUM(quantite), 0) INTO v_reserve
        FROM RESERVATION
        WHERE id_materiel = NEW.id_materiel
          AND statut = 'confirmee'
          AND date_debut < NEW.date_fin
          AND date_fin > NEW.date_debut
          AND id_reservation <> OLD.id_reservation;
        IF v_etat <> 'disponible' OR NEW.quantite + v_reserve > v_total THEN
            SET NEW.statut = 'refusee';
        ELSE
            SET NEW.statut = 'confirmee';
        END IF;
    END IF;
END$$

-- Seuls les etudiants et les organisateurs peuvent echanger des messages.
CREATE TRIGGER bi_message_roles
BEFORE INSERT ON MESSAGE
FOR EACH ROW
BEGIN
    DECLARE v_role_expediteur VARCHAR(30);
    DECLARE v_role_destinataire VARCHAR(30);
    SELECT `role` INTO v_role_expediteur FROM UTILISATEUR WHERE id_utilisateur = NEW.id_expediteur;
    SELECT `role` INTO v_role_destinataire FROM UTILISATEUR WHERE id_utilisateur = NEW.id_destinataire;
    IF v_role_expediteur = 'administrateur' OR v_role_destinataire = 'administrateur' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La messagerie est reservee aux etudiants et organisateurs.';
    END IF;
END$$

-- Seul le responsable actif du club peut publier une actualite ou une annonce.
CREATE TRIGGER bi_publication_responsable
BEFORE INSERT ON PUBLICATION
FOR EACH ROW
BEGIN
    DECLARE v_count INT DEFAULT 0;
    SELECT COUNT(*) INTO v_count
    FROM DESIGNATION_RESPONSABLE
    WHERE id_club = NEW.id_club
      AND id_etudiant = NEW.id_auteur
      AND statut = 'active';
    IF v_count = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Seul le responsable actif du club peut publier.';
    END IF;
END$$

CREATE TRIGGER bu_publication_responsable
BEFORE UPDATE ON PUBLICATION
FOR EACH ROW
BEGIN
    DECLARE v_count INT DEFAULT 0;
    SELECT COUNT(*) INTO v_count
    FROM DESIGNATION_RESPONSABLE
    WHERE id_club = NEW.id_club
      AND id_etudiant = NEW.id_auteur
      AND statut = 'active';
    IF v_count = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Seul le responsable actif du club peut modifier la publication.';
    END IF;
END$$

-- Les membres etudiants commentent ; le moderateur doit etre le responsable du club.
CREATE TRIGGER bi_commentaire_moderation
BEFORE INSERT ON COMMENTAIRE_PUBLICATION
FOR EACH ROW
BEGIN
    DECLARE v_club BIGINT UNSIGNED;
    DECLARE v_count INT DEFAULT 0;
    IF NEW.id_moderateur IS NOT NULL THEN
        SELECT id_club INTO v_club FROM PUBLICATION WHERE id_publication = NEW.id_publication;
        SELECT COUNT(*) INTO v_count
        FROM DESIGNATION_RESPONSABLE
        WHERE id_club = v_club
          AND id_etudiant = NEW.id_moderateur
          AND statut = 'active';
        IF v_count = 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Seul le responsable actif du club peut moderer les commentaires.';
        END IF;
        SET NEW.date_moderation = CURRENT_TIMESTAMP;
    END IF;
END$$

CREATE TRIGGER bu_commentaire_moderation
BEFORE UPDATE ON COMMENTAIRE_PUBLICATION
FOR EACH ROW
BEGIN
    DECLARE v_club BIGINT UNSIGNED;
    DECLARE v_count INT DEFAULT 0;
    IF NEW.id_moderateur IS NOT NULL THEN
        SELECT id_club INTO v_club FROM PUBLICATION WHERE id_publication = NEW.id_publication;
        SELECT COUNT(*) INTO v_count
        FROM DESIGNATION_RESPONSABLE
        WHERE id_club = v_club
          AND id_etudiant = NEW.id_moderateur
          AND statut = 'active';
        IF v_count = 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Seul le responsable actif du club peut moderer les commentaires.';
        END IF;
        IF NEW.statut <> OLD.statut THEN
            SET NEW.date_moderation = CURRENT_TIMESTAMP;
        END IF;
    END IF;
END$$

-- Seul le responsable actif peut ajouter des documents au club.
CREATE TRIGGER bi_document_responsable
BEFORE INSERT ON DOCUMENT_CLUB
FOR EACH ROW
BEGIN
    DECLARE v_count INT DEFAULT 0;
    SELECT COUNT(*) INTO v_count
    FROM DESIGNATION_RESPONSABLE
    WHERE id_club = NEW.id_club
      AND id_etudiant = NEW.id_ajoute_par
      AND statut = 'active';
    IF v_count = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Seul le responsable actif du club peut ajouter des documents.';
    END IF;
END$$

-- Notifications : inscription confirmee (application + email).
CREATE TRIGGER ai_inscription_notification
AFTER INSERT ON INSCRIPTION
FOR EACH ROW
BEGIN
    IF NEW.statut_inscription = 'confirmee' THEN
        INSERT INTO NOTIFICATION
            (titre, contenu, type_notification, date_envoi, canal_envoi,
             id_destinataire, id_evenement, id_inscription)
        VALUES
            ('Inscription confirmee', 'Votre inscription a ete confirmee.',
             'confirmation_inscription', CURRENT_TIMESTAMP, 'in_app',
             NEW.id_etudiant, NEW.id_evenement, NEW.id_inscription),
            ('Inscription confirmee', 'Votre inscription a ete confirmee.',
             'confirmation_inscription', CURRENT_TIMESTAMP, 'email',
             NEW.id_etudiant, NEW.id_evenement, NEW.id_inscription);
    END IF;
END$$

-- Notifications : decision concernant une demande d'adhesion (application + email).
CREATE TRIGGER au_adhesion_notification
AFTER UPDATE ON ADHESION
FOR EACH ROW
BEGIN
    IF NEW.statut IN ('acceptee', 'refusee') AND NEW.statut <> OLD.statut THEN
        INSERT INTO NOTIFICATION
            (titre, contenu, type_notification, date_envoi, canal_envoi,
             id_destinataire, id_adhesion)
        VALUES
            ('Decision de votre demande d adhesion',
             CONCAT('Votre demande d adhesion a ete ', NEW.statut, '.'),
             'decision_adhesion', CURRENT_TIMESTAMP, 'in_app',
             NEW.id_etudiant, NEW.id_adhesion),
            ('Decision de votre demande d adhesion',
             CONCAT('Votre demande d adhesion a ete ', NEW.statut, '.'),
             'decision_adhesion', CURRENT_TIMESTAMP, 'email',
             NEW.id_etudiant, NEW.id_adhesion);
    END IF;
END$$

-- Notifications : decision de reservation (application + email).
CREATE TRIGGER ai_reservation_notification
AFTER INSERT ON RESERVATION
FOR EACH ROW
BEGIN
    INSERT INTO NOTIFICATION
        (titre, contenu, type_notification, date_envoi, canal_envoi,
         id_destinataire, id_reservation)
    VALUES
        (IF(NEW.statut = 'confirmee', 'Reservation confirmee', 'Reservation refusee'),
         IF(NEW.statut = 'confirmee', 'Votre reservation de materiel est confirmee.', 'Votre reservation de materiel a ete refusee.'),
         'decision_reservation', CURRENT_TIMESTAMP, 'in_app',
         NEW.id_utilisateur, NEW.id_reservation),
        (IF(NEW.statut = 'confirmee', 'Reservation confirmee', 'Reservation refusee'),
         IF(NEW.statut = 'confirmee', 'Votre reservation de materiel est confirmee.', 'Votre reservation de materiel a ete refusee.'),
         'decision_reservation', CURRENT_TIMESTAMP, 'email',
         NEW.id_utilisateur, NEW.id_reservation);
END$$

-- Notifications : nouveau message (application + email).
CREATE TRIGGER ai_message_notification
AFTER INSERT ON MESSAGE
FOR EACH ROW
BEGIN
    INSERT INTO NOTIFICATION
        (titre, contenu, type_notification, date_envoi, canal_envoi,
         id_destinataire, id_message)
    VALUES
        ('Nouveau message', 'Vous avez recu un nouveau message.',
         'nouveau_message', CURRENT_TIMESTAMP, 'in_app',
         NEW.id_destinataire, NEW.id_message),
        ('Nouveau message', 'Vous avez recu un nouveau message.',
         'nouveau_message', CURRENT_TIMESTAMP, 'email',
         NEW.id_destinataire, NEW.id_message);
END$$

-- Notifications : nouvelle publication de club (application uniquement).
CREATE TRIGGER ai_publication_notification
AFTER INSERT ON PUBLICATION
FOR EACH ROW
BEGIN
    INSERT INTO NOTIFICATION
        (titre, contenu, type_notification, date_envoi, canal_envoi,
         id_destinataire, id_publication)
    SELECT
        'Nouvelle publication du club',
        CONCAT('Une nouvelle publication a ete ajoutee au club : ', NEW.titre),
        'nouvelle_publication', CURRENT_TIMESTAMP, 'in_app',
        a.id_etudiant, NEW.id_publication
    FROM ADHESION a
    WHERE a.id_club = NEW.id_club
      AND a.statut = 'acceptee'
      AND a.id_etudiant <> NEW.id_auteur;
END$$

-- Annulation d'un evenement : notification des inscrits puis annulation des inscriptions.
CREATE TRIGGER au_evenement_annulation
AFTER UPDATE ON EVENEMENT
FOR EACH ROW
BEGIN
    IF NEW.statut = 'annule' AND OLD.statut <> 'annule' THEN
        INSERT INTO NOTIFICATION
            (titre, contenu, type_notification, date_envoi, canal_envoi,
             id_destinataire, id_evenement, id_inscription)
        SELECT
            'Evenement annule',
            CONCAT('L evenement "', NEW.titre, '" a ete annule.'),
            'annulation_evenement', CURRENT_TIMESTAMP, 'in_app',
            i.id_etudiant, NEW.id_evenement, i.id_inscription
        FROM INSCRIPTION i
        WHERE i.id_evenement = NEW.id_evenement
          AND i.statut_inscription = 'confirmee'
        UNION ALL
        SELECT
            'Evenement annule',
            CONCAT('L evenement "', NEW.titre, '" a ete annule.'),
            'annulation_evenement', CURRENT_TIMESTAMP, 'email',
            i.id_etudiant, NEW.id_evenement, i.id_inscription
        FROM INSCRIPTION i
        WHERE i.id_evenement = NEW.id_evenement
          AND i.statut_inscription = 'confirmee';

        UPDATE INSCRIPTION
        SET statut_inscription = 'annulee_evenement'
        WHERE id_evenement = NEW.id_evenement
          AND statut_inscription = 'confirmee';
    END IF;
END$$

DELIMITER ;

-- ============================================================
-- FIN DU SCRIPT
-- ============================================================
-- Remarques de gestion applicative :
-- 1. Le rappel avant evenement doit etre planifie par un cron / scheduler
--    de l'application, car le delai du rappel depend du parametre choisi.
-- 2. L'historique d'activite doit etre alimente par l'application lors des
--    inscriptions/desinscriptions, presences, adhesions et reservations.
-- 3. Les autorisations de modification/suppression d'un avis ou commentaire
--    doivent aussi etre verifiees dans le backend selon l'utilisateur connecte.
-- 4. Les notifications email doivent etre envoyees par le backend ; ce script
--    enregistre les notifications a envoyer, mais n'envoie pas lui-meme les emails.
-- 5. La disponibilite des reservations est calculee sur les periodes qui se
--    chevauchent ; aucun stock disponible statique n'est stocke.
