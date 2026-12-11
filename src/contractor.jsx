import React, { useCallback, useEffect, useState } from 'react'
import { CalendarDays, Check, Clock3, MapPin, Phone, PlayCircle, StickyNote, Wrench } from 'lucide-react'
import { api } from './api.js'
import { longDate, metaFor, timelineDate } from './format.js'
import { ErrorPanel, Logo, Spinner } from './views.jsx'
import { LegalLinks } from './legal.jsx'

/**
 * Page ouverte par un prestataire depuis le lien que lui a remis le syndic.
 * Aucun compte : le jeton du lien suffit, et ne donne accès qu'à cette
 * intervention.
 */
export function ContractorView({ token, setToast }) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null })
  const [busy, setBusy] = useState(false)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [note, setNote] = useState('')

  const load = useCallback(async () => {
    if (!token) {
      setState({ status: 'error', data: null, error: 'Lien d\'intervention incomplet. Ouvrez le lien exact reçu du syndic.' })
      return
    }
    try {
      setState({ status: 'ready', data: await api.contractorView(token), error: null })
    } catch (error) {
      setState({ status: 'error', data: null, error: error.message })
    }
  }, [token])

  useEffect(() => { load() }, [load])

  const act = async (payload, done) => {
    if (busy) return
    setBusy(true)
    try {
      const data = await api.contractorAction(token, payload)
      setState({ status: 'ready', data, error: null })
      setNote('')
      setToast(done)
    } catch (error) {
      setToast(error.message)
    } finally {
      setBusy(false)
    }
  }

  if (state.status === 'loading') return <Spinner label="Chargement de l'intervention…" />
  if (state.status === 'error') {
    return <ErrorPanel title="Lien d'intervention indisponible" message={state.error} onRetry={token ? load : undefined} />
  }

  const { ticket, building, contractorName, expiresAt } = state.data
  const m = metaFor(ticket.status)
  const closed = ticket.status === 'resolved'

  return (
    <main className="contractor-shell">
      <header className="contractor-top">
        <Logo />
        <span className="subtle">Intervention confiée à <strong>{contractorName}</strong></span>
      </header>

      <section className="card contractor-card">
        <div className="ticket-top">
          <div>
            <span className="overline">{ticket.reference} · {ticket.category}</span>
            <h1>{ticket.title}</h1>
          </div>
          <span className={'status ' + m.cls}>{m.label}</span>
        </div>
        <div className="info-pairs">
          <span><small>Immeuble</small><strong>{building.name}</strong></span>
          <span><small><MapPin size={12} /> Lieu</small><strong>{ticket.location || '—'}</strong></span>
          <span><small>Adresse</small><strong>{building.address || '—'}</strong></span>
          <span><small><Phone size={12} /> Contact</small><strong>{building.emergencyPhone || building.managerName || '—'}</strong></span>
        </div>
        {ticket.description && <p className="modal-description">{ticket.description}</p>}
        <div className="ticket-next"><Clock3 /><span>{ticket.nextStep}</span></div>
      </section>

      {!closed && (
        <section className="card contractor-card">
          <span className="overline">Mettre à jour</span>
          <form
            className="contractor-form"
            onSubmit={e => { e.preventDefault(); if (date) act({ action: 'schedule', date, time, note }, 'Passage confirmé au syndic') }}
          >
            <h3><CalendarDays size={18} /> Confirmer une date de passage</h3>
            <div className="field-row">
              <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} required /></label>
              <label>Heure<input type="time" value={time} onChange={e => setTime(e.target.value)} /></label>
            </div>
            <button className="secondary-btn" disabled={busy || !date}>Confirmer le passage</button>
          </form>

          <label className="contractor-note">
            Note pour le syndic <small>(facultatif)</small>
            <textarea rows={3} maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder="Pièce commandée, accès nécessaire, constat…" />
          </label>

          <div className="contractor-actions">
            <button className="secondary-btn" disabled={busy} onClick={() => act({ action: 'start', note }, 'Intervention démarrée')}>
              <PlayCircle size={18} /> Je suis sur place
            </button>
            <button className="secondary-btn" disabled={busy || !note.trim()} onClick={() => act({ action: 'note', note }, 'Note transmise')}>
              <StickyNote size={18} /> Envoyer la note
            </button>
            <button className="primary-btn" disabled={busy} onClick={() => act({ action: 'resolve', note }, 'Intervention clôturée, merci !')}>
              <Check size={18} /> Intervention terminée
            </button>
          </div>
        </section>
      )}

      {closed && (
        <section className="card contractor-card success-panel">
          <div className="success-icon"><Check /></div>
          <h3>Intervention clôturée</h3>
          <p>Merci. Le syndic et les occupants voient désormais ce dossier comme résolu.</p>
        </section>
      )}

      <section className="card contractor-card">
        <span className="overline">Historique</span>
        <div className="mini-timeline">
          {ticket.timeline.map((step, i) => (
            <div key={i}>
              <span />
              <p><strong>{step.label}</strong><small>{timelineDate(step.date)}</small>{step.note ? <em>{step.note}</em> : null}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="contractor-foot">
        <p className="subtle"><Wrench size={14} /> Lien personnel valable jusqu'au {longDate(expiresAt)}. Ne le transférez pas.</p>
        <LegalLinks />
      </footer>
    </main>
  )
}
