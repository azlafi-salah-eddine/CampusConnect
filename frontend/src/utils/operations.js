export const EVENT_STATUSES = [
  { value: 'brouillon', label: 'Brouillon' }, { value: 'publie', label: 'Publié' },
  { value: 'annule', label: 'Annulé' }, { value: 'termine', label: 'Terminé' },
]
export const OPERATION_STATUSES = {
  brouillon: ['Brouillon', 'muted'], publie: ['Publié', 'blue'], annule: ['Annulé', 'coral'], termine: ['Terminé', 'navy'],
  confirmee: ['Confirmée', 'cyan'], desinscrite: ['Désinscrite', 'muted'], annulee_evenement: ['Événement annulé', 'coral'],
  en_attente: ['En attente', 'coral'], present: ['Présent', 'cyan'], absent: ['Absent', 'navy'],
  acceptee: ['Acceptée', 'cyan'],
  disponible: ['Disponible', 'cyan'], maintenance: ['Maintenance', 'coral'], hors_service: ['Hors service', 'muted'],
  refusee: ['Refusée', 'coral'], annulee: ['Annulée', 'muted'],
}
export const operationStatus = (status) => {
  const [label, tone] = OPERATION_STATUSES[status] || [status, 'muted']
  return { label, tone }
}
export const operationOptions = (keys) => keys.map((value) => ({ value, label: operationStatus(value).label }))
export const notifyRefresh = () => window.dispatchEvent(new Event('edulink:notifications'))
export const contactName = (contact) => contact?.nom_complet || [contact?.prenom, contact?.nom].filter(Boolean).join(' ') || 'Utilisateur'
