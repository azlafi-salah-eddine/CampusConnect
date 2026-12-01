export const ROLE_LABELS = {
  etudiant: 'Étudiant',
  organisateur: 'Organisateur',
  administrateur: 'Administrateur',
}

export const DASHBOARD_PATHS = {
  etudiant: '/dashboard/etudiant',
  organisateur: '/dashboard/organisateur',
  administrateur: '/dashboard/admin',
}

export const dashboardPath = (role) => DASHBOARD_PATHS[role] || '/login'

const ACTIVITY_NAV = [
  { label: 'Événements', to: '/evenements', icon: 'calendar' },
  { label: 'Matériel', to: '/materiel', icon: 'briefcase' },
  { label: 'Réservations', to: '/reservations', icon: 'adhesions' },
  { label: 'Notifications', to: '/notifications', icon: 'bell' },
]
const MESSAGES_NAV = { label: 'Messagerie', to: '/messages', icon: 'mail' }

export const NAV_ITEMS = {
  etudiant: [
    { label: 'Tableau de bord', to: '/dashboard/etudiant', icon: 'dashboard' },
    { label: 'Clubs', to: '/clubs', icon: 'clubs' },
    { label: 'Mes adhésions', to: '/adhesions', icon: 'adhesions' },
    ...ACTIVITY_NAV,
    { label: 'Mes inscriptions', to: '/inscriptions', icon: 'calendar' },
    MESSAGES_NAV,
    { label: 'Mon profil', to: '/profile', icon: 'profile' },
  ],
  organisateur: [
    { label: 'Tableau de bord', to: '/dashboard/organisateur', icon: 'dashboard' },
    { label: 'Clubs', to: '/clubs', icon: 'clubs' },
    ...ACTIVITY_NAV,
    MESSAGES_NAV,
    { label: 'Mon profil', to: '/profile', icon: 'profile' },
  ],
  administrateur: [
    { label: 'Tableau de bord', to: '/dashboard/admin', icon: 'dashboard' },
    { label: 'Utilisateurs', to: '/admin/utilisateurs', icon: 'user' },
    { label: 'Clubs', to: '/clubs', icon: 'clubs' },
    { label: 'Gestion des clubs', to: '/admin/clubs', icon: 'settings' },
    { label: 'Responsables', to: '/admin/responsables', icon: 'shield' },
    { label: 'Demandes de réservation', to: '/admin/reservations', icon: 'briefcase' },
    ...ACTIVITY_NAV,
    { label: 'Mon profil', to: '/profile', icon: 'profile' },
  ],
}

const PAGE_META = {
  '/evenements': { title: 'Événements', subtitle: 'Activités et rencontres du campus' },
  '/inscriptions': { title: 'Mes inscriptions', subtitle: 'Événements et présences' },
  '/participations': { title: 'Historique de participation', subtitle: 'Vos activités sur le campus' },
  '/materiel': { title: 'Matériel', subtitle: 'Ressources et disponibilité' },
  '/reservations': { title: 'Réservations', subtitle: 'Suivi des demandes de matériel' },
  '/notifications': { title: 'Notifications', subtitle: 'Les informations qui vous concernent' },
  '/messages': { title: 'Messagerie', subtitle: 'Échanges entre étudiants et organisateurs' },
  '/dashboard/etudiant': {
    title: 'Tableau de bord',
    subtitle: 'Votre espace étudiant en un coup d’œil',
  },
  '/dashboard/organisateur': {
    title: 'Tableau de bord',
    subtitle: 'Espace organisateur EduLink',
  },
  '/dashboard/admin': {
    title: 'Tableau de bord',
    subtitle: 'Pilotage de la plateforme EduLink',
  },
  '/clubs': {
    title: 'Clubs',
    subtitle: 'Découvrez la vie associative de votre campus',
  },
  '/adhesions': {
    title: 'Mes adhésions',
    subtitle: 'Suivez vos demandes et vos clubs',
  },
  '/profile': {
    title: 'Mon profil',
    subtitle: 'Gérez vos informations personnelles',
  },
  '/admin/clubs': {
    title: 'Gestion des clubs',
    subtitle: 'Créez, modifiez et archivez les clubs',
  },
  '/admin/utilisateurs': {
    title: 'Gestion des utilisateurs',
    subtitle: 'Comptes étudiants, organisateurs et administrateurs',
  },
  '/admin/responsables': {
    title: 'Désignation des responsables',
    subtitle: 'Désignez un membre accepté comme responsable de club',
  },
  '/admin/reservations': {
    title: 'Demandes de réservation',
    subtitle: 'Décisions sur les réservations de matériel',
  },
}

export function getPageMeta(pathname) {
  if (/^\/evenements\/[^/]+\/participants\/?$/.test(pathname)) return { title: 'Participants et présences', subtitle: 'Gestion des inscriptions à l’événement' }
  if (/^\/evenements\/[^/]+\/?$/.test(pathname)) return { title: 'Détails de l’événement', subtitle: 'Informations et inscriptions' }
  if (/^\/materiel\/[^/]+\/?$/.test(pathname)) return { title: 'Détails du matériel', subtitle: 'Disponibilité et réservation' }
  if (/^\/clubs\/[^/]+\/requests\/?$/.test(pathname)) {
    return {
      title: 'Demandes d’adhésion',
      subtitle: 'Traitement des candidatures de votre club',
    }
  }

  if (/^\/clubs\/[^/]+\/?$/.test(pathname)) {
    return {
      title: 'Détails du club',
      subtitle: 'Présentation, membres et responsable',
    }
  }

  return PAGE_META[pathname] || { title: 'EduLink', subtitle: '' }
}

export const ADHESION_STATUTS = {
  en_attente: { label: 'En attente', tone: 'coral' },
  acceptee: { label: 'Acceptée', tone: 'cyan' },
  refusee: { label: 'Refusée', tone: 'navy' },
  quitte: { label: 'Quittée', tone: 'muted' },
}

export const CLUB_STATUTS = {
  actif: { label: 'Actif', tone: 'cyan' },
  archive: { label: 'Archivé', tone: 'muted' },
}

export const statusMeta = (statut) =>
  ADHESION_STATUTS[statut] || { label: statut, tone: 'muted' }

export const clubStatusMeta = (statut) =>
  CLUB_STATUTS[statut] || { label: statut, tone: 'muted' }
