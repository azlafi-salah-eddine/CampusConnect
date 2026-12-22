import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../../components/Icons'
import Pagination from '../../components/Pagination'
import EventImages from '../../components/EventImages'
import { ClubCard, ClubLogo, ContentState, EventCard, EventFacts, EventVisual } from '../../components/public/PublicContent'
import useApiList from '../../hooks/useApiList'
import useApiRecord from '../../hooks/useApiRecord'
import usePageMetadata from '../../hooks/usePageMetadata'
import { formatDate, pluralize } from '../../utils/format'
import { eventStatus } from '../../utils/publicCatalog'

const catalog = {
  clubs: { api: '/api/public/clubs', path: '/clubs', singular: 'Club', label: 'clubs', title: 'Découvrir les clubs',
    description: 'Explorez les clubs universitaires, leurs missions et leurs activités.', icon: 'clubs' },
  events: { api: '/api/public/events', path: '/evenements', singular: 'Événement', label: 'événements', title: 'Événements à venir',
    description: 'Retrouvez les prochains rendez-vous publiés sur le campus.', icon: 'calendar' },
}

function BrowsePage({ config, clubs }) {
  usePageMetadata(config.title + ' | EduLink', config.description)
  const [params] = useSearchParams()
  const result = useApiList(config.api, { q: (params.get('q') || '').slice(0, 100), per_page: 10 })
  const grid = clubs ? 'public-club-grid' : 'public-event-grid'
  return <>
    <header className="public-catalog-head"><div className="public-wrap">
      <Link className="public-text-link" to="/"><Icon name="arrowLeft" size={17} /> Accueil</Link>
      <p className="public-eyebrow"><Icon name={config.icon} size={19} /> CATALOGUE DU CAMPUS</p>
      <h1>{config.title}</h1><p className="public-lede">{config.description}</p>
    </div></header>
    <section className="public-section public-catalog-body" aria-label={'Liste des ' + config.label}>
      <div className="public-wrap">
        <label className="public-search">
          <Icon name="search" size={19} /><span className="sr-only">Rechercher parmi les {config.label}</span>
          <input type="search" value={result.filters.q} maxLength={100} placeholder={clubs ? 'Rechercher un club' : 'Rechercher un événement'}
            onChange={(event) => result.filter('q', event.target.value)} />
        </label>
        <ContentState {...result} retry={result.refresh} empty={!result.rows.length}
          title={result.filters.q ? 'Aucun résultat pour cette recherche' : 'Rien à afficher pour le moment'}
          description={result.filters.q ? 'Essayez un autre mot-clé.' : 'Revenez bientôt pour découvrir les nouveautés du campus.'}
          icon={config.icon} count={clubs ? 4 : 3} grid={grid} />
        {!result.loading && !result.error && result.rows.length > 0 && <div className={grid}>
          {result.rows.map((row, index) => clubs ? <ClubCard key={row.id_club} club={row} index={index} />
            : <EventCard key={row.id_evenement} event={row} index={index} />)}
        </div>}
        {!result.error && (result.meta.total > 0 || result.filters.page > 1) && <Pagination {...result} label={config.label} />}
      </div>
    </section>
  </>
}

function DetailPage({ config, clubs }) {
  const { clubId, eventId } = useParams()
  const { pathname } = useLocation()
  const record = useApiRecord(config.api + '/' + encodeURIComponent(clubs ? clubId : eventId))
  const item = record.data
  const title = item?.nom || item?.titre
  usePageMetadata((title || config.singular) + ' | EduLink', item?.description?.slice(0, 155) || config.description)
  const canApply = clubs || item?.inscriptions_statut === 'ouvertes'
  return <div className="public-wrap public-detail">
    <Link className="public-text-link" to={config.path}><Icon name="arrowLeft" size={17} /> {config.title}</Link>
    {!item && <ContentState {...record} error={record.status === 404 ? '' : record.error} retry={record.refresh} empty={!record.loading && (!record.error || record.status === 404)}
      title="Cette fiche n’est pas disponible" description={'Retrouvez les ' + config.label + ' dans le catalogue.'} icon={config.icon} />}
    {item && <>
      <header className="public-detail__head">
        {clubs ? <ClubLogo key={clubId} club={item} eager /> : <EventVisual key={eventId} event={item} />}
        <div>
          <p className="public-eyebrow">{clubs ? 'CLUB UNIVERSITAIRE' : 'AGENDA DU CAMPUS'}</p>
          <h1>{title}</h1>
          {clubs ? <p className="public-detail__facts">
            <span><Icon name="user" size={17} />{pluralize(item.membres_count, 'membre')}</span>
            {item.date_creation && <span><Icon name="calendar" size={17} />Créé le {formatDate(item.date_creation + 'T12:00:00')}</span>}
          </p> : <>
            <p>{item.club ? <Link className="public-text-link" to={'/clubs/' + item.club.id_club}>{item.club.nom}</Link> : 'Événement universitaire'}</p>
            <EventFacts event={item} />
            <p className="event-creator">Créé par {item.createur?.nom_complet || 'un membre du campus'} · {item.createur?.role_libelle || 'Créateur'}</p>
          </>}
        </div>
      </header>
      {!clubs && <EventImages event={item} />}
      <div className="public-detail__body">
        <section aria-labelledby="public-description"><h2 id="public-description">Présentation</h2>
          <p>{item.description || 'La présentation sera disponible prochainement.'}</p>
        </section>
        <aside className="public-detail__action" aria-label={clubs ? 'Adhésion' : 'Inscriptions'}>
          <span className="public-icon tone-blue"><Icon name={clubs ? 'userPlus' : 'calendar'} size={22} /></span>
          <h2>{clubs ? 'Rejoindre le club' : eventStatus[item.inscriptions_statut] || 'Inscriptions'}</h2>
          {canApply && <>
            <p>{clubs ? 'Connectez-vous avec votre compte étudiant pour déposer une demande d’adhésion.' :
              'Connectez-vous avec votre compte étudiant pour vous inscrire à cet événement.'}</p>
            <Link className="public-button public-button--primary" to="/login" state={{ from: pathname, message: clubs
              ? 'Connectez-vous pour envoyer votre demande d’adhésion à ce club.'
              : 'Connectez-vous pour vous inscrire à cet événement.' }}>
              {clubs ? 'Rejoindre' : 'S’inscrire'} <Icon name="arrowUpRight" size={17} />
            </Link>
          </>}
        </aside>
      </div>
    </>}
  </div>
}

export default function PublicCatalogPage({ kind, detail }) {
  const config = catalog[kind]
  const Page = detail ? DetailPage : BrowsePage
  return <Page config={config} clubs={kind === 'clubs'} />
}
