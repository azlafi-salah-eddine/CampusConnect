import { Link } from 'react-router-dom'
import Icon from '../../components/Icons'
import { ClubCard, ContentState, EventCard, SectionHeading } from '../../components/public/PublicContent'
import useApiList from '../../hooks/useApiList'
import useApiRecord from '../../hooks/useApiRecord'
import useAuth from '../../hooks/useAuth'
import usePageMetadata from '../../hooks/usePageMetadata'
import { dashboardPath } from '../../utils/constants'
import '../../styles/landing.css'

const number = new Intl.NumberFormat('fr-FR')
const statistics = [
  ['etudiants_inscrits', 'Étudiants inscrits', 'graduation', 'blue'],
  ['clubs_actifs', 'Clubs actifs', 'clubs', 'coral'],
  ['evenements_publies', 'Événements publiés', 'calendar', 'cyan'],
  ['evenements_organises', 'Événements organisés', 'checkCircle', 'blue'],
]
const steps = [
  ['search', 'Explorez à votre rythme', 'Découvrez librement les clubs et les événements du campus. Trouvez ce qui vous donne envie de participer.'],
  ['userPlus', 'Créez votre compte étudiant', 'Rejoignez EduLink pour demander une adhésion, vous inscrire et accéder à votre espace personnel.'],
  ['sparkles', 'Faites vivre vos envies', 'Participez, échangez avec les organisateurs et retrouvez vos engagements dans votre historique.'],
]
const features = [
  ['calendar', 'blue', 'Des événements à vivre', 'Les organisateurs et responsables de club publient leurs événements. Retrouvez les détails et inscrivez-vous en quelques clics.', 'ÉVÉNEMENTS'],
  ['checkCircle', 'coral', 'Un parcours qui vous ressemble', 'Inscrivez-vous, suivez vos présences et gardez une trace de vos engagements dans votre historique personnel.', 'INSCRIPTIONS & PARTICIPATIONS'],
  ['clubs', 'cyan', 'Des clubs qui vous rassemblent', 'Découvrez les clubs actifs, rejoignez une communauté et suivez vos demandes d’adhésion depuis votre compte.', 'VIE ASSOCIATIVE'],
  ['mail', 'blue', 'Les bons échanges, au bon endroit', 'Posez vos questions et échangez directement avec les organisateurs grâce à la messagerie de la plateforme.', 'COMMUNICATION'],
]

function HeroSection({ stats, accountUrl, signedIn }) {
  return <section className="public-hero" id="accueil" aria-labelledby="public-hero-title" tabIndex={-1}>
    <div className="public-wrap public-hero__grid">
      <div className="public-hero__copy">
        <p className="public-hero__label"><span aria-hidden="true" />LES ENVIES SE RENCONTRENT ICI</p>
        <h1 id="public-hero-title">Votre campus,<br /><em>en mieux.</em></h1>
        <p className="public-hero__lead">Des clubs à rejoindre, des événements à vivre, des projets à partager. EduLink connecte votre vie universitaire, simplement.</p>
        <div className="public-hero__actions">
          <Link className="public-button public-button--primary" to="/#clubs">Découvrir les clubs <Icon name="arrowUpRight" size={19} /></Link>
          <Link className="public-button public-button--coral" to={accountUrl}>{signedIn ? 'Mon espace EduLink' : 'Rejoindre EduLink'} <Icon name="userPlus" size={18} /></Link>
        </div>
        <p className="public-hero__note"><Icon name="checkCircle" size={15} />Explorez librement. Connectez-vous pour participer.</p>
        <ul className="public-hero__benefits">
          {[['clubs', 'Trouvez votre communauté'], ['sparkles', 'Enrichissez votre parcours']].map(([icon, label]) =>
            <li key={icon}><Icon name={icon} size={16} />{label}</li>)}
        </ul>
      </div>
      <figure className="public-hero__media">
        <div className="public-hero__frame">
          <img className="public-hero__image" src="/images/campus-hero-1000.webp"
            srcSet="/images/campus-hero-640.webp 640w, /images/campus-hero-1000.webp 1000w"
            sizes="(max-width: 800px) calc(100vw - 48px), (max-width: 1300px) 48vw, 620px"
            width="1000" height="450" fetchPriority="high" loading="eager"
            alt="Vue des bâtiments du campus universitaire sous un ciel bleu." />
        </div>
        <div className="public-hero__campus-label"><Icon name="graduation" size={20} /><span>Votre campus, votre communauté.</span></div>
        {Number.isInteger(stats?.clubs_actifs) && <ul className="public-hero__numbers" aria-label="Clubs actifs sur EduLink">
          <li><span className="public-icon"><Icon name="clubs" size={24} /></span>
            <div><strong>{number.format(stats.clubs_actifs)} <span>clubs actifs</span></strong><span>Une communauté à découvrir</span></div>
            <Icon name="arrowUpRight" size={20} />
          </li>
        </ul>}
        <figcaption className="public-hero__caption"><span>ICI, TOUT COMMENCE</span><strong>Un campus.<br />Des possibilités.</strong></figcaption>
      </figure>
    </div>
  </section>
}

function PlatformStats({ stats }) {
  return <section className="public-stats" aria-label="Statistiques de la plateforme"><div className="public-wrap">
    <p className="public-stats__intro"><span>LE CAMPUS EN CHIFFRES</span>Une communauté qui se construit, chaque jour.</p>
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
      <SectionHeading index="02" eyebrow="TROUVEZ VOTRE COMMUNAUTÉ" title="Un club. De nouvelles possibilités." id="public-clubs-title"
        description="Des passions communes, des idées à faire grandir. Découvrez les clubs qui font vivre votre campus."
        action={{ to: '/clubs', label: 'Voir tous les clubs' }} />
      <ContentState {...clubs} retry={clubs.refresh} empty={!clubs.rows.length} title="Les clubs arrivent bientôt"
        description="Les clubs actifs seront affichés ici dès qu’ils seront disponibles." icon="clubs" count={4} grid="public-club-grid" />
      {!clubs.loading && !clubs.error && <div className="public-club-grid">
        {clubs.rows.map((club, index) => <ClubCard key={club.id_club} club={club} index={index} featured />)}
      </div>}
    </div>
  </section>
}

function UpcomingEvents() {
  const events = useApiList('/api/public/events', { per_page: 3 })
  return <section id="evenements" className="public-section public-section--agenda" aria-labelledby="public-events-title" tabIndex={-1}>
    <div className="public-wrap">
      <SectionHeading index="03" eyebrow="À NOTER DANS VOTRE AGENDA" title="Votre prochain rendez-vous est ici." id="public-events-title"
        description="Les prochains événements publiés par les organisateurs et les clubs. À vous de choisir la suite."
        action={{ to: '/evenements', label: 'Voir tous les événements' }} />
      <ContentState {...events} retry={events.refresh} empty={!events.rows.length} title="Le prochain rendez-vous se prépare"
        description="Revenez bientôt pour découvrir les prochains événements du campus." icon="calendar" count={3} grid="public-event-grid" />
      {!events.loading && !events.error && <div className="public-event-grid">
        {events.rows.map((event, index) => <EventCard key={event.id_evenement} event={event} index={index} featured />)}
      </div>}
    </div>
  </section>
}

function PlatformFeatures() {
  return <section className="public-section public-platform" id="a-propos" aria-labelledby="public-features-title" tabIndex={-1}>
    <div className="public-wrap">
      <SectionHeading index="01" eyebrow="MOINS DE DÉMARCHES, PLUS DE VIE ÉTUDIANTE"
        title="Tout le campus, à portée de main." id="public-features-title"
        description="Vos activités, vos échanges et vos engagements réunis au même endroit. Plus de place pour ce qui compte vraiment." centered />
      <div className="landing-features">
        <article className="landing-feature landing-feature--community">
          <span className="landing-feature__eyebrow">CLUBS UNIVERSITAIRES</span>
          <div className="landing-feature__motif" aria-hidden="true"><span><Icon name="clubs" size={36} /></span><span><Icon name="graduation" size={25} /></span><span><Icon name="sparkles" size={24} /></span></div>
          <h3>Le bon club.<br />Votre prochaine équipe.</h3>
          <p>Explorez les associations du campus, demandez votre adhésion et suivez vos clubs depuis votre espace.</p>
          <Link to="/#clubs" className="public-text-link">Trouver mon club <Icon name="arrowUpRight" size={18} /></Link>
        </article>
        {features.map(([icon, tone, title, text, category]) => <article className={'landing-feature tone-' + tone} key={category}>
          <span className="public-icon"><Icon name={icon} size={24} /></span>
          <span className="landing-feature__eyebrow">{category}</span>
          <h3>{title}</h3><p>{text}</p>
        </article>)}
      </div>
    </div>
  </section>
}

function HowItWorks({ accountUrl, signedIn }) {
  return <section className="public-section landing-how" id="comment-ca-marche" aria-labelledby="public-steps-title" tabIndex={-1}>
      <div className="public-wrap">
        <div className="landing-how__intro">
          <p className="public-eyebrow"><span aria-hidden="true">04</span>VOTRE PLACE VOUS ATTEND</p>
          <h2 id="public-steps-title">Quelques clics.<br /><em>De belles rencontres.</em></h2>
          <p>Pas besoin de tout prévoir. Commencez par une envie, un club ou un événement. EduLink vous accompagne pour la suite.</p>
          <Link to={accountUrl} className="public-button public-button--primary">{signedIn ? 'Retrouver mon espace' : 'Rejoindre EduLink'} <Icon name="arrowUpRight" size={18} /></Link>
        </div>
        <ol className="landing-steps">
          {steps.map(([icon, title, text], index) => <li className="landing-step" key={title}>
            <span className="landing-step__number" aria-hidden="true">0{index + 1}</span>
            <div><h3>{title}</h3><p>{text}</p></div>
            <Icon name={icon} size={23} />
          </li>)}
        </ol>
      </div>
    </section>
}

function CallToAction({ accountUrl, signedIn }) {
  return <section className="public-cta public-wrap" aria-labelledby="public-cta-title">
    <div className="public-cta__inner">
      <div>
        <p className="public-eyebrow"><Icon name="graduation" size={18} /> LA COMMUNAUTÉ EDULINK</p>
        <h2 id="public-cta-title">Votre prochaine aventure<br />commence sur le campus.</h2>
        <p>{signedIn ? 'Vos clubs, vos activités et vos prochains projets vous attendent dans votre espace EduLink.' : 'Un club à rejoindre. Une idée à partager. Des rencontres à faire. Créez votre compte et donnez une nouvelle dimension à votre vie étudiante.'}</p>
      </div>
      <Link to={accountUrl} className="public-button public-button--coral">{signedIn ? 'Mon tableau de bord' : 'Rejoindre EduLink'} <Icon name="arrowUpRight" size={19} /></Link>
    </div>
  </section>
}

export default function LandingPage() {
  usePageMetadata('EduLink — La vie associative universitaire, connectée',
    'Découvrez les clubs universitaires, participez aux événements et rejoignez la communauté de votre campus avec EduLink.')
  const stats = useApiRecord('/api/public/statistics')
  const { user } = useAuth()
  const accountUrl = user ? dashboardPath(user.role) : '/register'

  return <div className="landing-page">
    <HeroSection stats={stats.data} accountUrl={accountUrl} signedIn={Boolean(user)} />
    <PlatformStats stats={stats} />
    <PlatformFeatures />
    <FeaturedClubs />
    <UpcomingEvents />
    <HowItWorks accountUrl={accountUrl} signedIn={Boolean(user)} />
    <CallToAction accountUrl={accountUrl} signedIn={Boolean(user)} />
  </div>
}
