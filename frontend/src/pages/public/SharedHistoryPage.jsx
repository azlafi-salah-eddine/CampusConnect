import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import Alert from '../../components/Alert'
import Card from '../../components/Card'
import ActivityHistoryTable from '../../components/ActivityHistoryTable'
import Pagination from '../../components/Pagination'
import useApiList from '../../hooks/useApiList'
import usePageMetadata from '../../hooks/usePageMetadata'

export default function SharedHistoryPage() {
  const { token } = useParams()
  const list = useApiList('/api/public/activity-history/' + encodeURIComponent(token))
  usePageMetadata('Parcours partagé | EduLink', 'Parcours associatif partagé volontairement par un étudiant.')
  useEffect(() => {
    const tags = ['robots', 'referrer'].map((name) => {
      const existing = document.querySelector('meta[name="' + name + '"]')
      const tag = existing || document.createElement('meta')
      const previous = tag.content
      tag.name = name
      tag.content = name === 'robots' ? 'noindex, nofollow' : 'no-referrer'
      if (!existing) document.head.appendChild(tag)
      return { tag, previous, existing }
    })
    return () => tags.forEach(({ tag, previous, existing }) => { if (existing) tag.content = previous; else tag.remove() })
  }, [])
  return <div className="public-wrap public-detail stack">
    <header><p className="public-eyebrow">PARCOURS ASSOCIATIF</p><h1>Historique partagé</h1>
      {list.extra.etudiant && <p>{list.extra.etudiant.nom_complet}</p>}
      <p>Clubs rejoints et présences confirmées. Ce partage est contrôlé par l’étudiant.</p>
    </header>
    {list.error ? <Alert variant="error" title="Historique indisponible">Ce lien est invalide, désactivé ou temporairement indisponible.</Alert> :
      <Card><ActivityHistoryTable label="Parcours associatif public" rows={list.rows} loading={list.loading} empty={{ title: 'Aucune activité partageable' }} />
        <Pagination {...list} label="activités" /></Card>}
  </div>
}
