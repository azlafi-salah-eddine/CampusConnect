import Avatar from './Avatar'
import Icon from './Icons'
import { formatLongDate } from '../utils/format'

export default function DashboardWelcome({ user, context, message, children }) {
  return (
    <header className="dashboard-welcome">
      <div className="dashboard-welcome__content">
        <div className="dashboard-welcome__text">
          <div aria-hidden="true">
            <Avatar user={user} className="dashboard-welcome__avatar" />
          </div>
          <div>
            <p className="dashboard-welcome__eyebrow">{context || 'Votre espace EduLink'}</p>
            <h1 className="dashboard-welcome__title">Bonjour, {user?.prenom}</h1>
            <p className="dashboard-welcome__subtitle">{formatLongDate()}</p>
          </div>
        </div>
        {message ? <p className="dashboard-welcome__message">{message}</p> : null}
        <div className="dashboard-welcome__actions">{children}</div>
      </div>
      <div className="dashboard-welcome__visual" aria-hidden="true">
        <Icon name="graduation" size={104} strokeWidth={1.2} />
      </div>
    </header>
  )
}
