import { Link } from 'react-router-dom'
import Icon from '../../components/Icons'
import { ClubCard, ContentState, EventCard, SectionHeading } from '../../components/public/PublicContent'
import useApiList from '../../hooks/useApiList'
import useApiRecord from '../../hooks/useApiRecord'
import useAuth from '../../hooks/useAuth'
import usePageMetadata from '../../hooks/usePageMetadata'
import { dashboardPath } from '../../utils/constants'

const number = new Intl.NumberFormat('fr-FR')
const statistics = [
  ['etudiants_inscrits', 'Étudiants inscrits', 'graduation', 'blue'],
  ['clubs_actifs', 'Clubs actifs', 'clubs', 'coral'],
  ['evenements_publies', 'Événements publiés', 'calendar', 'cyan'],
  ['participations', 'Participations', 'checkCircle', 'blue'],
]
const heroStatistics = [
  ['etudiants_actifs', 'Étudiants actifs', 'graduation', 'blue'],
  ['evenements_organises', 'Événements organisés', 'calendar', 'coral'],
  ['clubs_actifs', 'Clubs universitaires', 'clubs', 'cyan'],
]
const steps = [
  ['clubs', 'blue', 'Découvrez les clubs', 'Explorez les clubs universitaires et leurs activités.'],
  ['userPlus', 'coral', 'Rejoignez une communauté', 'Faites une demande d’adhésion au club de votre choix.'],
  ['calendar', 'cyan', 'Participez aux événements', 'Inscrivez-vous et vivez des expériences enrichissantes.'],
]
const features = [
  ['search', 'blue', 'Découverte des clubs', 'Trouvez les clubs qui correspondent à vos centres d’intérêt.'],
  ['adhesions', 'coral', 'Gestion des adhésions', 'Suivez vos demandes d’adhésion et votre participation aux clubs.'],
  ['calendar', 'cyan', 'Événements universitaires', 'Explorez les activités du campus et inscrivez-vous aux événements.'],
  ['clubs', 'blue', 'Communauté connectée', 'Gardez le lien avec vos clubs et retrouvez leurs prochaines activités.'],
]

function HeroSection({ stats, accountUrl, signedIn }) {
  return <section className="public-hero" id="accueil" aria-labelledby="public-hero-title" tabIndex={-1}>
    <div className="public-wrap public-hero__grid">
      <div className="public-hero__copy">
        <p className="public-hero__label"><span aria-hidden="true" />Plateforme de la vie associative universitaire</p>
        <h1 id="public-hero-title">Vivez pleinement votre vie universitaire avec <em>Edu<span>Link</span></em>.</h1>
        <p className="public-hero__lead">Une plateforme unique pour découvrir les clubs universitaires, participer aux événements, rejoindre des communautés dynamiques et enrichir votre parcours étudiant.</p>
        <div className="public-hero__actions">
          <Link className="public-button public-button--primary" to="/#clubs">Découvrir les clubs <Icon name="arrowUpRight" size={19} /></Link>
          <Link className="public-button public-button--coral" to={accountUrl}>{signedIn ? 'Mon espace EduLink' : 'Rejoindre EduLink'}</Link>
        </div>
        <ul className="public-hero__benefits">
          {[['clubs', 'Clubs étudiants'], ['calendar', 'Événements'], ['checkCircle', 'Communauté active']].map(([icon, label]) =>
            <li key={icon}><Icon name={icon} size={16} />{label}</li>)}
        </ul>
      </div>
      <figure className="public-hero__media">
        <img className="public-hero__image" src="/images/campus-hero-1000.webp"
          srcSet="/images/campus-hero-640.webp 640w, /images/campus-hero-1000.webp 1000w"
          sizes="(max-width: 740px) 92vw, (max-width: 1300px) 48vw, 600px"
          width="1000" height="668" fetchPriority="high"
          alt="Trois étudiants échangent autour d’un ordinateur portable sur les marches du campus." />
        {stats && <ul className="public-hero__numbers" aria-label="EduLink en chiffres">
          {heroStatistics.filter(([key]) => Number.isInteger(stats[key])).map(([key, label, icon, tone]) =>
            <li className={'tone-' + tone} key={key}>
              <span className="public-icon"><Icon name={icon} size={18} /></span>
              <div><strong>{number.format(stats[key])}</strong><span>{label}</span></div>
            </li>)}
        </ul>}
        <figcaption className="public-hero__caption"><span />LA VIE DE CAMPUS</figcaption>
      </figure>
    </div>
  </section>
}

function PlatformStats({ stats }) {
  return <section className="public-stats" aria-label="Statistiques de la plateforme"><div className="public-wrap">
    {stats.error ? <ContentState error={stats.error} retry={stats.refresh} /> : <dl className="public-stats__grid" aria-busy={stats.loading}>
      {statistics.map(([key, label, icon, tone]) => <div key={key} className={'public-stat tone-' + tone}>
        <span className="public-icon"><Icon name={icon} size={22} /></span>
        <div><dt>{label}</dt><dd>{stats.loading ? <span className="public-stat__loading" aria-label="Chargement" /> :
          Number.isInteger(stats.data?.[key]) ? number.format(stats.data[key]) : '—'}</dd></div>
      </div>)}
    </dl>}
  </div></section>
}

function FeaturedClubs() {
  const clubs = useApiList('/api/public/clubs', { per_page: 4 })
  return <section id="clubs" className="public-section public-section--mist" aria-labelledby="public-clubs-title" tabIndex={-1}>
    <div className="public-wrap">
      <SectionHeading index="01" eyebrow="VIE ASSOCIATIVE" title="Découvrir les clubs" id="public-clubs-title"
        description="Explorez les clubs universitaires, leurs missions et leurs activités."
        action={{ to: '/clubs', label: 'Voir tous les clubs' }} />
      <ContentState {...clubs} retry={clubs.refresh} empty={!clubs.rows.length} title="Les clubs arrivent bientôt"
        description="Les clubs actifs seront affichés ici dès qu’ils seront disponibles." icon="clubs" count={4} grid="public-club-grid" />
      {!clubs.loading && !clubs.error && <div className="public-club-grid">
        {clubs.rows.map((club, index) => <ClubCard key={club.id_club} club={club} index={index} />)}
      </div>}
    </div>
  </section>
}

function UpcomingEvents() {
  const events = useApiList('/api/public/events', { per_page: 3 })
  return <section id="evenements" className="public-section" aria-labelledby="public-events-title" tabIndex={-1}>
    <div className="public-wrap">
      <SectionHeading index="02" eyebrow="AGENDA DU CAMPUS" title="Événements à venir" id="public-events-title"
        description="Ne manquez pas les prochains événements organisés par les clubs."
        action={{ to: '/evenements', label: 'Voir tous les événements' }} />
      <ContentState {...events} retry={events.refresh} empty={!events.rows.length} title="Le prochain rendez-vous se prépare"
        description="Revenez bientôt pour découvrir les prochains événements du campus." icon="calendar" count={3} grid="public-event-grid" />
      {!events.loading && !events.error && <div className="public-event-grid">
        {events.rows.map((event, index) => <EventCard key={event.id_evenement} event={event} index={index} />)}
      </div>}
    </div>
  </section>
}

function AboutSections() {
  return <>
    <section className="public-section public-section--mist" id="a-propos" aria-labelledby="public-steps-title" tabIndex={-1}>
      <div className="public-wrap">
        <SectionHeading index="03" eyebrow="À VOUS DE JOUER" title="Comment fonctionne EduLink ?" id="public-steps-title" centered />
        <ol className="public-steps">
          {steps.map(([icon, tone, title, text], index) => <li className={'public-step tone-' + tone} key={title}>
            <span className="public-icon"><Icon name={icon} size={26} /></span>
            <span className="public-step__number" aria-hidden="true">0{index + 1}</span>
            <h3>{title}</h3><p>{text}</p>
            {index < steps.length - 1 && <span className="public-step__next" aria-hidden="true"><Icon name="chevronRight" size={19} /></span>}
          </li>)}
        </ol>
      </div>
    </section>
    <section className="public-section" aria-labelledby="public-features-title">
      <div className="public-wrap">
        <SectionHeading index="04" eyebrow="UNE PLATEFORME POUR VOTRE CAMPUS"
          title="Tout ce dont vous avez besoin pour vivre votre campus" id="public-features-title" />
        <div className="public-features">
          {features.map(([icon, tone, title, text]) => <article className={'public-feature tone-' + tone} key={title}>
            <span className="public-icon"><Icon name={icon} size={22} /></span>
            <h3>{title}</h3><p>{text}</p>
          </article>)}
        </div>
      </div>
    </section>
  </>
}

function CallToAction({ accountUrl, signedIn }) {
  return <section className="public-cta" aria-labelledby="public-cta-title">
    <div className="public-wrap public-cta__inner">
      <div>
        <p className="public-eyebrow"><Icon name="graduation" size={18} /> LA COMMUNAUTÉ EDULINK</p>
        <h2 id="public-cta-title">Rejoignez dès maintenant la communauté EduLink !</h2>
        <p>{signedIn ? 'Retrouvez vos activités et les outils de votre espace EduLink.' : 'Créez votre compte étudiant et accédez à toutes les fonctionnalités de la plateforme.'}</p>
      </div>
      <Link to={accountUrl} className="public-button public-button--coral">{signedIn ? 'Mon tableau de bord' : 'Créer un compte gratuitement'} <Icon name="arrowUpRight" size={18} /></Link>
    </div>
  </section>
}

export default function LandingPage() {
  usePageMetadata('EduLink — La vie associative universitaire, connectée',
    'Découvrez les clubs universitaires, participez aux événements et rejoignez la communauté de votre campus avec EduLink.')
  const stats = useApiRecord('/api/public/statistics')
  const { user } = useAuth()
  const accountUrl = user ? dashboardPath(user.role) : '/register'

  return <>
    <HeroSection stats={stats.data} accountUrl={accountUrl} signedIn={Boolean(user)} />
    <PlatformStats stats={stats} />
    <FeaturedClubs />
    <UpcomingEvents />
    <AboutSections />
    <CallToAction accountUrl={accountUrl} signedIn={Boolean(user)} />
  </>
}
