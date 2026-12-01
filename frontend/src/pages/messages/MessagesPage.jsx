import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Alert from '../../components/Alert'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import EmptyState from '../../components/EmptyState'
import Input from '../../components/Input'
import LoadingSpinner from '../../components/LoadingSpinner'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import useApiList from '../../hooks/useApiList'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import api from '../../services/api'
import { formatDateTime } from '../../utils/format'
import { contactName, notifyRefresh } from '../../utils/operations'

export default function MessagesPage() {
  const { user } = useAuth()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const contactId = searchParams.get('contact') || ''
  const contacts = useApiList('/api/messages/contacts', { mine: user?.role === 'organisateur' ? 1 : 0 })
  const conversation = useApiList(contactId ? '/api/messages/with/' + contactId : null)
  const { rows: messages, refresh: refreshConversation } = conversation
  const messagePage = conversation.filters.page
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [readError, setReadError] = useState('')
  const threadRef = useRef(null)
  const visibleContacts = contacts.rows.filter((contact) => user.role !== 'etudiant' || contact.role === 'organisateur')
  const selected = visibleContacts.find((contact) => String(contact.id_utilisateur) === contactId)
  useEffect(() => {
    if (!contactId) return undefined
    const timer = window.setInterval(() => { if (!document.hidden) refreshConversation() }, 5000)
    return () => window.clearInterval(timer)
  }, [contactId, refreshConversation])
  useEffect(() => {
    if (messagePage === 1 && threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight
    if (contactId && messages.some((message) => !message.statut_lecture && Number(message.id_destinataire) === Number(user.id_utilisateur))) {
      api.post('/api/messages/with/' + contactId + '/read').then(() => { setReadError(''); notifyRefresh(); refreshConversation() }).catch((err) => setReadError(err.message))
    }
  }, [messages, messagePage, refreshConversation, contactId, user.id_utilisateur])
  const send = async (event) => {
    event.preventDefault()
    if (!text.trim() || !contactId) return
    setSending(true)
    try {
      await api.post('/api/messages', { id_destinataire: Number(contactId), contenu: text.trim() })
      setText('')
      notifyRefresh()
      await conversation.refresh()
      await contacts.refresh()
    } catch (err) { toast.error('Envoi impossible', err.message) }
    finally { setSending(false) }
  }
  return <div className="stack">
    <PageHeader eyebrow="Échanges du campus" title="Messagerie" subtitle={user.role === 'etudiant' ? 'Discutez avec les organisateurs autorisés du campus.' : 'Discutez avec les étudiants et les organisateurs.'} />
    <div className="messaging-layout">
      <Card className="conversation-directory">
        <div className="card__body stack stack--sm">
          <Input type="search" label="Rechercher un contact" placeholder="Nom ou prénom…" value={contacts.filters.q} onChange={(e) => contacts.filter('q', e.target.value)} />
          {user.role === 'organisateur' ? <div className="tabs" role="group" aria-label="Liste des contacts">
            <button type="button" className={'tab ' + (contacts.filters.mine ? 'is-active' : '')} aria-pressed={Boolean(contacts.filters.mine)} onClick={() => contacts.filter('mine', 1)}>Conversations</button>
            <button type="button" className={'tab ' + (!contacts.filters.mine ? 'is-active' : '')} aria-pressed={!contacts.filters.mine} onClick={() => contacts.filter('mine', 0)}>Contacts</button>
          </div> : null}
        </div>
        {contacts.error ? <Alert variant="error">{contacts.error}</Alert> : null}
        {contacts.loading ? <LoadingSpinner /> : !visibleContacts.length ? <EmptyState icon="mail" title={contacts.filters.mine ? 'Aucun échange' : user.role === 'etudiant' ? 'Aucun organisateur actif' : 'Aucun contact'} description={contacts.filters.mine ? 'Ouvrez Contacts pour commencer une conversation.' : 'Aucun contact ne correspond à votre recherche.'} /> :
          <div className="conversation-list">{visibleContacts.map((contact) => <button type="button" className={'conversation-item ' + (String(contact.id_utilisateur) === contactId ? 'is-active' : '')} key={contact.id_utilisateur}
            onClick={() => { setSearchParams({ contact: String(contact.id_utilisateur) }); conversation.filter('page', 1); setText('') }}>
            <Avatar user={contact} size="sm" /><span className="conversation-item__details"><span className="conversation-item__name">{contactName(contact)}</span>{contact.fonction ? <span className="conversation-item__function">{contact.fonction}</span> : null}</span>
            {Number(contact.non_lus) > 0 ? <Badge tone="coral">{contact.non_lus}</Badge> : null}
          </button>)}</div>}
        <Pagination {...contacts} label="contacts" />
      </Card>
      <Card className="conversation-thread">
        {!contactId ? <EmptyState icon="mail" title="Votre messagerie EduLink" description="Choisissez un contact pour consulter ou commencer un échange." /> : <>
          <div className="card__header"><div><h2 className="card__title">{selected ? contactName(selected) : 'Conversation'}</h2><p className="card__subtitle">Échange privé entre les deux participants</p></div></div>
          {conversation.error || readError ? <Alert variant="error">{conversation.error || readError}</Alert> : null}
          <div className="message-list" ref={threadRef} role="log" aria-label="Messages de la conversation">
            {conversation.loading && !conversation.rows.length ? <LoadingSpinner /> : !conversation.rows.length ? <EmptyState icon="mail" title="Commencez la conversation" description="Envoyez un premier message." /> :
              [...conversation.rows].reverse().map((message) => <article key={message.id_message} className={'message-bubble ' + (Number(message.id_expediteur) === Number(user.id_utilisateur) ? 'message-bubble--own' : '')}>
                <p>{message.contenu}</p><p className="message-bubble__time">{formatDateTime(message.date_envoi)}{Number(message.id_expediteur) === Number(user.id_utilisateur) ? (message.statut_lecture ? ' · Lu' : ' · Envoyé') : ''}</p>
              </article>)}
          </div>
          <Pagination {...conversation} label="messages" />
          <form className="message-composer" onSubmit={send}>
            <label className="sr-only" htmlFor="message-content">Votre message</label>
            <textarea id="message-content" className="textarea" placeholder="Écrivez votre message…" maxLength={10000} required value={text} onChange={(e) => setText(e.target.value)} />
            <Button type="submit" icon="mail" loading={sending} disabled={!text.trim() || Boolean(conversation.error)}>Envoyer</Button>
          </form>
        </>}
      </Card>
    </div>
  </div>
}
