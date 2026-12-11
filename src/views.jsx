import React, { useEffect, useRef, useState } from 'react'
import {
  Activity, ArrowLeft, Bell, BookOpen, Building2, CalendarDays, Check, ChevronRight, CircleDashed,
  CircleCheckBig, Clock3, Copy, ExternalLink, FileText, Gauge, Home, Info, LayoutDashboard, Link2, LogOut, Mail,
  MessageSquareText, Pencil, Phone, Plus, Repeat, Search, Settings, ShieldCheck, Smartphone, Sparkles, TicketCheck,
  Trash2, Upload, UserRound, Users, WalletCards, Wrench, X,
} from 'lucide-react'
import { api } from './api.js'
import { AccountModal } from './account.jsx'
import { LegalLinks } from './legal.jsx'
import {
  dayAndTime, dayNumber, fileSize, isUpcoming, longDate, metaFor, money, monthShort, roleLabel, shortDate,
  statusMeta, timelineDate,
} from './format.js'

export function Logo({ compact = false }) {
  return (
    <div className="logo-lockup">
      <div className="logo-mark"><Building2 size={compact ? 18 : 22} /></div>
      {!compact && <div><strong>CoproLink</strong><span>Building OS</span></div>}
    </div>
  )
}

/**
 * Enveloppe commune des fenêtres modales : fermeture au clavier, rôle ARIA et
 * focus initial. Sans cela, l'application était inutilisable au clavier et
 * inaudible pour un lecteur d'écran.
 */
export function Modal({ onClose, labelledBy, className = 'modal-card', backdropClass = 'modal-backdrop', children }) {
  const panel = useRef(null)
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className={backdropClass} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className={className} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} ref={panel}>
        {children}
      </div>
    </div>
  )
}

export function Spinner({ label = 'Chargement…' }) {
  return <div className="loading-panel" role="status" aria-live="polite"><span className="loading-dot" />{label}</div>
}

export function ErrorPanel({ title = 'Une erreur est survenue', message, onRetry, retryLabel = 'Réessayer' }) {
  return (
    <div className="error-panel" role="alert">
      <h3>{title}</h3>
      <p>{message}</p>
      {onRetry && <button className="primary-btn" onClick={onRetry}>{retryLabel}</button>}
    </div>
  )
}

export function EmptyState({ icon, title, text }) {
  return <div className="empty-state">{icon}<h3>{title}</h3><p>{text}</p></div>
}

function Clock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="clock">
      <strong>{new Intl.DateTimeFormat('fr-BE', { hour: '2-digit', minute: '2-digit' }).format(now)}</strong>
      <span>{new Intl.DateTimeFormat('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)}</span>
    </div>
  )
}

function PageTitle({ kicker, title, onBack }) {
  return (
    <div className="page-title">
      <button className="icon-btn" onClick={onBack} aria-label="Retour"><ArrowLeft /></button>
      <div><span className="section-kicker">{kicker}</span><h2>{title}</h2></div>
    </div>
  )
}

function DockButton({ icon, label, active, onClick }) {
  return (
    <button className={'dock-btn ' + (active ? 'active' : '')} onClick={onClick} aria-current={active ? 'page' : undefined}>
      {icon}<span>{label}</span>
    </button>
  )
}

function NavItem({ icon, label, badge, active, onClick }) {
  return (
    <button className={'nav-item ' + (active ? 'active' : '')} onClick={onClick} aria-current={active ? 'page' : undefined}>
      {icon}<span>{label}</span>{badge > 0 && <b>{badge}</b>}
    </button>
  )
}

function AgendaRow({ e, onDelete, past = false }) {
  return (
    <div className={'agenda-row' + (past ? ' past' : '') + (onDelete ? ' with-action' : '')}>
      <div className="agenda-date"><strong>{dayNumber(e.eventDate)}</strong><span>{monthShort(e.eventDate)}</span></div>
      <div><strong>{e.title}</strong><p>{e.detail}{e.isPublic === false ? ' · non affiché dans les communs' : ''}</p></div>
      <time>{e.eventTime}</time>
      {onDelete && (
        <button className="icon-btn sm" onClick={() => onDelete(e)} aria-label={`Supprimer ${e.title}`}><Trash2 size={16} /></button>
      )}
    </div>
  )
}

/** Agenda séparé en dates à venir et dates passées. */
function AgendaList({ events, onDelete, emptyText = "L'agenda est vide pour le moment." }) {
  const upcoming = events.filter(e => isUpcoming(e.eventDate))
  const past = events.filter(e => !isUpcoming(e.eventDate)).reverse()
  if (events.length === 0) return <EmptyState icon={<CalendarDays />} title="Aucune date" text={emptyText} />
  return (
    <div className="agenda-list">
      {upcoming.length === 0 && <p className="muted-p">Aucune date à venir.</p>}
      {upcoming.map(e => <AgendaRow key={e.id} e={e} onDelete={onDelete} />)}
      {past.length > 0 && (
        <details className="past-events">
          <summary>Dates passées ({past.length})</summary>
          {past.map(e => <AgendaRow key={e.id} e={e} onDelete={onDelete} past />)}
        </details>
      )}
    </div>
  )
}

function DocumentTile({ d, onOpen, href }) {
  const meta = `${d.fileType}${d.sizeBytes ? ` · ${fileSize(d.sizeBytes)}` : ''} · mis à jour le ${longDate(d.updatedOn)}${d.access === 'private' ? ' · réservé aux copropriétaires' : ''}`
  const body = (
    <>
      <div className="doc-icon"><FileText /></div>
      <div>
        <strong>{d.name}</strong>
        <span>{d.available ? meta : 'Fichier en attente de dépôt par le syndic'}</span>
      </div>
      {d.available && <ExternalLink size={18} />}
    </>
  )
  if (href && d.available) {
    return <a className="document-tile" href={href} target="_blank" rel="noopener">{body}</a>
  }
  return (
    <button className={'document-tile' + (d.available ? '' : ' unavailable')} onClick={() => onOpen?.(d)} disabled={!d.available}>
      {body}
    </button>
  )
}

/** Visionneuse plein écran pour la tablette des communs (pas d'onglet, pas de téléchargement). */
function DocumentViewer({ doc, onClose }) {
  useEffect(() => () => URL.revokeObjectURL(doc.url), [doc.url])
  return (
    <Modal onClose={onClose} className="modal-card viewer-card" labelledBy="viewer-title">
      <div className="modal-head">
        <div><span className="overline">Document</span><h2 id="viewer-title">{doc.name}</h2></div>
        <button className="icon-btn" onClick={onClose} aria-label="Fermer"><X /></button>
      </div>
      {doc.type.startsWith('image/')
        ? <img className="viewer-frame" src={doc.url} alt={doc.name} />
        : <iframe className="viewer-frame" src={doc.url} title={doc.name} />}
    </Modal>
  )
}

function MiniTimeline({ timeline = [] }) {
  if (timeline.length === 0) return <p className="muted-p">Historique en cours de constitution.</p>
  return (
    <div className="mini-timeline">
      {timeline.map((step, i) => (
        <div key={i}>
          <span />
          <p><strong>{step.label}</strong><small>{timelineDate(step.date)}</small>{step.note ? <em>{step.note}</em> : null}</p>
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Écran des communs. Alimenté par /api/display et un jeton de terminal.
 * ------------------------------------------------------------------ */

export function DisplayView({ data, onReport, onRefresh, setToast }) {
  const [tab, setTab] = useState('home')
  const [reportOpen, setReportOpen] = useState(false)
  const [selected, setSelected] = useState(null)
  const [viewer, setViewer] = useState(null)
  const active = data.tickets

  const openDocument = async d => {
    try {
      const file = await api.openTerminalDocument(d.id)
      setViewer({ ...file, name: d.name })
    } catch (error) {
      setToast(error.message)
    }
  }

  useEffect(() => {
    let timer
    const reset = () => {
      clearTimeout(timer)
      timer = setTimeout(() => { setTab('home'); setReportOpen(false); setSelected(null); setViewer(null) }, 120000)
    }
    const handlers = ['pointerdown', 'keydown']
    handlers.forEach(e => addEventListener(e, reset))
    reset()
    return () => { clearTimeout(timer); handlers.forEach(e => removeEventListener(e, reset)) }
  }, [])

  // Rafraîchissement périodique : la tablette reflète les changements du syndic
  // sans intervention sur place.
  useEffect(() => {
    const t = setInterval(onRefresh, 60000)
    return () => clearInterval(t)
  }, [onRefresh])

  const headline = active.length === 0
    ? 'Aucune intervention en cours'
    : `${active.length} intervention${active.length > 1 ? 's' : ''} suivie${active.length > 1 ? 's' : ''} dans la résidence.`

  return (
    <main className="display-shell">
      <header className="display-top">
        <Logo />
        <div className="display-building">
          <span>{data.building.name}</span>
          <small>{data.building.address}</small>
        </div>
        {data.building.emergencyPhone && (
          <div className="display-emergency"><Phone size={16} /><span>Urgence</span><strong>{data.building.emergencyPhone}</strong></div>
        )}
        <Clock />
      </header>
      <section className="display-main">
        <div className="display-content">
          {tab === 'home' && (
            <>
              <div className="building-status">
                <div>
                  <span className={'pulse-dot' + (active.length ? ' busy' : '')} />
                  <strong>{active.length ? 'Interventions suivies par le syndic' : 'Tout fonctionne normalement'}</strong>
                </div>
                <p>{headline}</p>
              </div>
              <div className="display-grid">
                <div className="big-panel">
                  <div className="section-head">
                    <div><span className="section-kicker">Suivi en cours</span><h2>Ce qui se passe dans l'immeuble</h2></div>
                    <button className="text-btn" onClick={() => setTab('tickets')}>Tout voir <ChevronRight size={17} /></button>
                  </div>
                  <div className="ticket-stack">
                    {active.length === 0
                      ? <EmptyState icon={<TicketCheck />} title="Rien à signaler" text="Aucune intervention publique en cours." />
                      : active.slice(0, 3).map(t => <DisplayTicket key={t.reference} t={t} onClick={() => setSelected(t)} />)}
                  </div>
                </div>
                <div className="side-stack">
                  {data.announcements[0]
                    ? <AnnouncementCard item={data.announcements[0]} />
                    : <EmptyState icon={<Bell />} title="Aucune communication" text="Les informations du syndic s'afficheront ici." />}
                  {data.events[0] && <NextEvent event={data.events[0]} />}
                </div>
              </div>
            </>
          )}
          {tab === 'tickets' && (
            <div className="big-panel full">
              <PageTitle kicker="Interventions" title="Suivi de la résidence" onBack={() => setTab('home')} />
              <div className="ticket-stack">
                {active.length === 0
                  ? <EmptyState icon={<TicketCheck />} title="Rien à signaler" text="Aucune intervention publique en cours." />
                  : active.map(t => <DisplayTicket key={t.reference} t={t} onClick={() => setSelected(t)} />)}
              </div>
            </div>
          )}
          {tab === 'agenda' && (
            <div className="big-panel full">
              <PageTitle kicker="Agenda" title="Prochaines dates" onBack={() => setTab('home')} />
              <AgendaList events={data.events} />
            </div>
          )}
          {tab === 'docs' && (
            <div className="big-panel full">
              <PageTitle kicker="Documents publics" title="Informations pratiques" onBack={() => setTab('home')} />
              <div className="document-grid">
                {data.documents.length === 0
                  ? <EmptyState icon={<FileText />} title="Aucun document" text="Les documents publics apparaîtront ici." />
                  : data.documents.map(d => <DocumentTile key={d.id} d={d} onOpen={openDocument} />)}
              </div>
            </div>
          )}
        </div>
        <nav className="display-dock">
          <DockButton active={tab === 'home'} icon={<Home />} label="Accueil" onClick={() => setTab('home')} />
          <DockButton active={tab === 'tickets'} icon={<Wrench />} label="Interventions" onClick={() => setTab('tickets')} />
          {data.terminal.canReport
            ? <button className="report-fab" onClick={() => setReportOpen(true)}><Plus size={26} /><span>Signaler</span></button>
            : <span className="report-fab disabled" aria-hidden="true"><Plus size={26} /><span>Signaler</span></span>}
          <DockButton active={tab === 'agenda'} icon={<CalendarDays />} label="Agenda" onClick={() => setTab('agenda')} />
          <DockButton active={tab === 'docs'} icon={<FileText />} label="Documents" onClick={() => setTab('docs')} />
        </nav>
      </section>
      {reportOpen && (
        <ReportModal onClose={() => setReportOpen(false)} onSubmit={onReport} setToast={setToast} />
      )}
      {selected && <TicketModal ticket={selected} onClose={() => setSelected(null)} publicView />}
      {viewer && <DocumentViewer doc={viewer} onClose={() => setViewer(null)} />}
    </main>
  )
}

function DisplayTicket({ t, onClick }) {
  const m = metaFor(t.status)
  return (
    <button className="display-ticket" onClick={onClick}>
      <div className="ticket-icon"><Wrench /></div>
      <div className="ticket-copy">
        <div><strong>{t.title}</strong><span className={'status ' + m.cls}>{m.label}</span></div>
        <p>{t.nextStep}</p>
        <small>{t.location}</small>
      </div>
      <ChevronRight />
    </button>
  )
}

function AnnouncementCard({ item }) {
  return (
    <article className="notice-card">
      <div className="notice-icon"><Bell /></div>
      <span className="section-kicker">À savoir</span>
      <h3>{item.title}</h3>
      <p>{item.body}</p>
      <small>Publié le {longDate(item.publishedOn)}</small>
    </article>
  )
}

function NextEvent({ event }) {
  return (
    <article className="next-event">
      <div className="date-block"><strong>{dayNumber(event.eventDate)}</strong><span>{monthShort(event.eventDate)}</span></div>
      <div>
        <span className="section-kicker">Prochaine intervention</span>
        <h3>{event.title}</h3>
        <p>{event.detail}{event.eventTime ? ` · ${event.eventTime}` : ''}</p>
      </div>
    </article>
  )
}

/* ------------------------------------------------------------------ *
 * Espace copropriétaire.
 * ------------------------------------------------------------------ */

/** Sélecteur d'immeuble, visible seulement pour un compte rattaché à plusieurs immeubles. */
function BuildingSwitcher({ nav, space }) {
  if (!nav || nav.memberships.length < 2) return null
  return (
    <label className="building-switcher">
      <span className="overline">Immeuble</span>
      <select value={nav.slug} onChange={e => nav.switchBuilding(e.target.value, space)} aria-label="Changer d'immeuble">
        {nav.memberships.map(m => <option key={m.buildingSlug} value={m.buildingSlug}>{m.buildingName}</option>)}
      </select>
    </label>
  )
}

function SideFooter({ onLogout, onAccount, switchLabel, onSwitch }) {
  return (
    <div className="side-bottom">
      {onSwitch && <button onClick={onSwitch}><Repeat /> {switchLabel}</button>}
      <button onClick={onAccount}><UserRound /> Mon compte</button>
      <button onClick={onLogout}><LogOut /> Se déconnecter</button>
      <LegalLinks className="legal-links small" />
    </div>
  )
}

function ActivityFeed({ activity, limit }) {
  const rows = limit ? activity.slice(0, limit) : activity
  if (rows.length === 0) return <p className="muted-p">Aucune activité enregistrée.</p>
  return (
    <div className="activity-feed">
      {rows.map(a => (
        <div key={a.id}><span /><p>{a.summary}<small>{a.actorLabel} · {dayAndTime(a.createdAt)}</small></p></div>
      ))}
    </div>
  )
}

export function ResidentView({ data, session, onReport, onLogout, setToast, actions, nav, isManager }) {
  const [section, setSection] = useState('overview')
  const [report, setReport] = useState(false)
  const [account, setAccount] = useState(false)
  const openCount = data.myTickets.filter(t => t.status !== 'resolved').length
  const canSeeJournal = data.capabilities.includes('audit:read')

  return (
    <main className="app-shell">
      <aside className="side-nav">
        <Logo />
        <div className="nav-building">
          <Building2 />
          <div><strong>{data.building.name}</strong><span>{data.member?.unitLabel || roleLabel(data.role)}</span></div>
        </div>
        <BuildingSwitcher nav={nav} space="resident" />
        <nav>
          <NavItem icon={<LayoutDashboard />} label="Vue d'ensemble" active={section === 'overview'} onClick={() => setSection('overview')} />
          <NavItem icon={<Wrench />} label="Mes demandes" badge={openCount} active={section === 'tickets'} onClick={() => setSection('tickets')} />
          <NavItem icon={<FileText />} label="Documents" active={section === 'documents'} onClick={() => setSection('documents')} />
          <NavItem icon={<WalletCards />} label="Finances" active={section === 'finance'} onClick={() => setSection('finance')} />
          <NavItem icon={<CalendarDays />} label="Agenda" active={section === 'agenda'} onClick={() => setSection('agenda')} />
          {canSeeJournal && <NavItem icon={<Activity />} label="Journal" active={section === 'journal'} onClick={() => setSection('journal')} />}
        </nav>
        <SideFooter
          onLogout={onLogout}
          onAccount={() => setAccount(true)}
          switchLabel="Espace syndic"
          onSwitch={isManager ? () => nav.goSpace('syndic') : null}
        />
      </aside>
      <section className="app-content">
        <MobileHeader title={data.building.name} onExit={onLogout} onAccount={() => setAccount(true)} />
        <div className="content-wrap">
          {section === 'overview' && <ResidentOverview data={data} session={session} setSection={setSection} setReport={setReport} />}
          {section === 'tickets' && <ResidentTickets tickets={data.myTickets} onReport={() => setReport(true)} />}
          {section === 'documents' && <DocumentsSection docs={data.documents} hrefFor={d => actions.documentUrl(d.id)} />}
          {section === 'finance' && <ResidentFinance data={data} />}
          {section === 'agenda' && <AgendaSection events={data.events} />}
          {section === 'journal' && (
            <>
              <div className="content-heading"><div><span className="overline">Journal</span><h1>La mémoire de l'immeuble.</h1><p>Les 25 dernières actions enregistrées.</p></div></div>
              <section className="card"><ActivityFeed activity={data.activity} /></section>
            </>
          )}
          <LegalLinks className="legal-links mobile-only" />
        </div>
        <MobileNav section={section} setSection={setSection} />
      </section>
      {report && <ReportModal onClose={() => setReport(false)} onSubmit={onReport} setToast={setToast} allowPrivate />}
      {account && <AccountModal session={session} onClose={() => setAccount(false)} setToast={setToast} onUpdated={actions.refresh} />}
    </main>
  )
}

function MobileHeader({ title, onExit, onAccount }) {
  return (
    <header className="mobile-header">
      <Logo compact /><strong>{title}</strong>
      {onAccount && <button className="icon-btn" onClick={onAccount} aria-label="Mon compte"><UserRound /></button>}
      <button className="icon-btn" onClick={onExit} aria-label="Se déconnecter"><LogOut /></button>
    </header>
  )
}

function MobileNav({ section, setSection }) {
  return (
    <nav className="mobile-bottom-nav">
      <button className={section === 'overview' ? 'active' : ''} onClick={() => setSection('overview')}><Home /><span>Accueil</span></button>
      <button className={section === 'tickets' ? 'active' : ''} onClick={() => setSection('tickets')}><Wrench /><span>Demandes</span></button>
      <button className={section === 'documents' ? 'active' : ''} onClick={() => setSection('documents')}><FileText /><span>Documents</span></button>
      <button className={section === 'finance' ? 'active' : ''} onClick={() => setSection('finance')}><WalletCards /><span>Finances</span></button>
    </nav>
  )
}

function ResidentOverview({ data, session, setSection, setReport }) {
  const open = data.buildingTickets.filter(t => t.status !== 'resolved')
  const nextEvent = data.events.find(e => isUpcoming(e.eventDate))
  const firstName = (session.user.fullName || session.user.email).split(' ')[0]

  return (
    <>
      <div className="content-heading">
        <div><span className="overline">Bonjour {firstName}</span><h1>Votre résidence, en un coup d'œil.</h1></div>
        <button className="primary-btn" onClick={() => setReport(true)}><Plus /> Signaler un problème</button>
      </div>
      <div className="resident-grid">
        <section className="span-2 card welcome-card">
          <div>
            <div className="eyebrow soft"><ShieldCheck /> {roleLabel(data.role)}</div>
            <h2>{data.building.name}</h2>
            <p>
              {open.length} intervention{open.length > 1 ? 's' : ''} en cours.
              {nextEvent ? ` La prochaine date est le ${longDate(nextEvent.eventDate)}.` : ' Aucune date planifiée.'}
            </p>
          </div>
          {data.building.healthScore > 0 && (
            <div className="health-ring"><strong>{data.building.healthScore}</strong><span>/100</span><small>Indice bâtiment</small></div>
          )}
        </section>
        <MetricCard icon={<WalletCards />} label="Prochain appel de fonds" value={money(data.member?.quarterlyCall)} helper="Montant enregistré par le syndic" />
        <MetricCard
          icon={<CircleCheckBig />}
          label="Situation"
          value={Number(data.member?.balance) > 0 ? money(data.member.balance) : 'À jour'}
          helper={Number(data.member?.balance) > 0 ? 'Solde ouvert' : 'Aucun solde à payer'}
          positive={!(Number(data.member?.balance) > 0)}
        />
        <section className="card span-2">
          <div className="card-head">
            <div><span className="overline">Interventions</span><h3>En cours dans l'immeuble</h3></div>
            <button className="text-btn" onClick={() => setSection('tickets')}>Mes demandes <ChevronRight /></button>
          </div>
          <div className="compact-tickets">
            {open.length === 0
              ? <EmptyState icon={<TicketCheck />} title="Aucune intervention" text="Rien n'est en cours dans les communs." />
              : open.slice(0, 3).map(t => <CompactTicket key={t.reference} t={t} />)}
          </div>
        </section>
        {data.announcements[0] && (
          <section className="card">
            <div className="card-head"><div><span className="overline">Communication</span><h3>{data.announcements[0].title}</h3></div></div>
            <p className="muted-p">{data.announcements[0].body}</p>
            <small className="subtle">{longDate(data.announcements[0].publishedOn)}</small>
          </section>
        )}
        {nextEvent && (
          <section className="card">
            <div className="card-head"><div><span className="overline">Prochaine date</span><h3>{nextEvent.title}</h3></div><CalendarDays /></div>
            <p className="event-big">{shortDate(nextEvent.eventDate)} <span>· {nextEvent.eventTime}</span></p>
            <small className="subtle">{nextEvent.detail}</small>
          </section>
        )}
      </div>
    </>
  )
}

function MetricCard({ icon, label, value, helper, positive }) {
  return (
    <article className="card metric">
      <div className={'metric-icon ' + (positive ? 'positive' : '')}>{icon}</div>
      <span>{label}</span><strong>{value}</strong><small>{helper}</small>
    </article>
  )
}

function CompactTicket({ t }) {
  const m = metaFor(t.status)
  return (
    <div className="compact-ticket">
      <div className="ticket-icon sm"><Wrench /></div>
      <div><strong>{t.title}</strong><span>{t.nextStep}</span></div>
      <span className={'status ' + m.cls}>{m.label}</span>
    </div>
  )
}

function ResidentTickets({ tickets, onReport }) {
  return (
    <>
      <div className="content-heading">
        <div>
          <span className="overline">Demandes</span><h1>Suivez vos signalements.</h1>
          <p>Plus besoin de relancer pour savoir où en est une intervention.</p>
        </div>
        <button className="primary-btn" onClick={onReport}><Plus /> Nouveau signalement</button>
      </div>
      <section className="card">
        <div className="timeline-list">
          {tickets.length
            ? tickets.map(t => <ResidentTicket key={t.reference} t={t} />)
            : <EmptyState icon={<TicketCheck />} title="Aucune demande" text="Vos signalements personnels apparaîtront ici." />}
        </div>
      </section>
    </>
  )
}

function ResidentTicket({ t }) {
  const m = metaFor(t.status)
  // Les étapes atteintes sont déduites de l'historique réellement écrit en base.
  const reachedLabels = new Set((t.timeline ?? []).map(s => s.label))
  const steps = [
    { label: 'Signalé', done: true },
    { label: 'Pris en charge', done: reachedLabels.has('Pris en charge') || reachedLabels.has('En attente d\'un tiers') || reachedLabels.has('Rendez-vous confirmé') || t.status === 'resolved' },
    { label: 'Planifié', done: reachedLabels.has('Rendez-vous confirmé') || t.status === 'resolved' },
    { label: 'Résolu', done: t.status === 'resolved' },
  ]

  return (
    <article className="resident-ticket">
      <div className="ticket-top">
        <div><span className="overline">{t.reference} · {t.location}</span><h3>{t.title}</h3></div>
        <span className={'status ' + m.cls}>{m.label}</span>
      </div>
      <p>{t.description}</p>
      <div className="steps">
        {steps.map(s => (
          <div className={s.done ? 'done' : ''} key={s.label}>
            <span>{s.done ? <Check /> : <CircleDashed />}</span><small>{s.label}</small>
          </div>
        ))}
      </div>
      <div className="ticket-next"><Clock3 /><span>{t.nextStep}</span></div>
      {t.timeline?.some(step => step.note) && (
        <details className="ticket-history">
          <summary>Historique détaillé</summary>
          <MiniTimeline timeline={t.timeline} />
        </details>
      )}
    </article>
  )
}

function DocumentsSection({ docs, hrefFor }) {
  return (
    <>
      <div className="content-heading">
        <div>
          <span className="overline">Documents</span><h1>Tout retrouver au même endroit.</h1>
          <p>Documents de l'ACP et documents réservés aux copropriétaires.</p>
        </div>
      </div>
      <div className="document-list">
        {docs.length === 0
          ? <EmptyState icon={<FileText />} title="Aucun document" text="Le syndic n'a publié aucun document." />
          : docs.map(d => <DocumentTile key={d.id} d={d} href={hrefFor(d)} />)}
      </div>
    </>
  )
}

function ResidentFinance({ data }) {
  const { yearlyBudget, yearlySpent, reserveFund } = data.building
  const pct = yearlyBudget > 0 ? Math.round((yearlySpent / yearlyBudget) * 100) : 0
  const balance = Number(data.member?.balance) || 0

  return (
    <>
      <div className="content-heading">
        <div>
          <span className="overline">Finances</span><h1>Comprendre avant de payer.</h1>
          <p>Une vue simple des principaux éléments financiers de la copropriété.</p>
        </div>
      </div>
      <div className="finance-grid">
        <section className="card finance-hero">
          <span className="overline">Votre situation</span>
          {balance > 0
            ? <div className="paid-badge open"><Clock3 /> Solde ouvert</div>
            : <div className="paid-badge"><CircleCheckBig /> À jour</div>}
          <h2>{money(data.member?.quarterlyCall)}</h2>
          <p>Prochain appel enregistré pour {data.member?.unitLabel || 'votre lot'}{data.member?.shareLabel ? ` · quotité ${data.member.shareLabel}` : ''}</p>
          {balance > 0 && <p className="muted-p">Solde ouvert : <strong>{money(balance)}</strong></p>}
        </section>
        <section className="card">
          <span className="overline">Fonds de réserve ACP</span>
          <h2 className="big-money">{money(reserveFund)}</h2>
          <p className="muted-p">Réserve disponible pour anticiper les travaux importants.</p>
        </section>
        <section className="card span-2">
          <div className="card-head">
            <div><span className="overline">Budget annuel</span><h3>{money(yearlySpent)} consommés sur {money(yearlyBudget)}</h3></div>
            <strong>{pct}%</strong>
          </div>
          <div className="progress"><span style={{ width: pct + '%' }} /></div>
          <p className="muted-p">Les détails comptables restent issus du logiciel métier du syndic.</p>
        </section>
      </div>
    </>
  )
}

function AgendaSection({ events }) {
  return (
    <>
      <div className="content-heading"><div><span className="overline">Agenda</span><h1>Les dates qui comptent.</h1></div></div>
      <section className="card"><AgendaList events={events} /></section>
    </>
  )
}

/* ------------------------------------------------------------------ *
 * Espace syndic.
 * ------------------------------------------------------------------ */

const SYNDIC_SECTIONS = [
  ['dashboard', 'Pilotage', LayoutDashboard],
  ['tickets', 'Demandes', TicketCheck],
  ['comms', 'Communications', MessageSquareText],
  ['agenda', 'Agenda', CalendarDays],
  ['docs', 'Documents', FileText],
  ['terminals', 'Écrans', Gauge],
  ['members', 'Accès', Users],
  ['building', 'Immeuble', Settings],
]

const confirmAction = text => window.confirm(text)

export function SyndicView({ data, session, actions, nav, onLogout, setToast }) {
  const [section, setSection] = useState('dashboard')
  const [selected, setSelected] = useState(null)
  const [compose, setCompose] = useState(false)
  const [eventOpen, setEventOpen] = useState(false)
  const [account, setAccount] = useState(false)

  const tickets = data.buildingTickets
  const open = tickets.filter(t => t.status !== 'resolved')
  const counts = {
    new: tickets.filter(t => t.status === 'new').length,
    waiting: tickets.filter(t => t.status === 'waiting').length,
    scheduled: tickets.filter(t => t.status === 'scheduled').length,
    resolved: tickets.filter(t => t.status === 'resolved').length,
  }

  const changeStatus = async (ticket, status, note = '') => {
    try {
      const updated = await actions.updateTicket(ticket.reference, status, note)
      setSelected(updated)
      setToast(status === ticket.status ? 'Note ajoutée à l\'historique' : 'Statut mis à jour pour tous les utilisateurs')
      return true
    } catch (error) {
      setToast(error.message)
      return false
    }
  }

  const removeAnnouncement = async a => {
    if (!confirmAction(`Retirer la communication « ${a.title} » de l'app et de l'écran ?`)) return
    try { await actions.deleteAnnouncement(a.id); setToast('Communication retirée') } catch (error) { setToast(error.message) }
  }

  const removeEvent = async e => {
    if (!confirmAction(`Supprimer « ${e.title} » de l'agenda ?`)) return
    try { await actions.deleteEvent(e.id); setToast('Date supprimée') } catch (error) { setToast(error.message) }
  }

  const current = selected ? tickets.find(t => t.reference === selected.reference) ?? selected : null

  return (
    <main className="app-shell syndic-shell">
      <aside className="side-nav">
        <Logo />
        <div className="nav-building">
          <Building2 />
          <div><strong>{data.building.name}</strong><span>{data.building.lots} lots</span></div>
        </div>
        <BuildingSwitcher nav={nav} space="syndic" />
        <nav>
          {SYNDIC_SECTIONS.map(([key, label, Icon]) => (
            <NavItem
              key={key} icon={<Icon />} label={label} active={section === key} onClick={() => setSection(key)}
              badge={key === 'tickets' ? open.length : 0}
            />
          ))}
        </nav>
        <div className="automation-note">
          <Sparkles />
          <div><strong>{roleLabel(data.role)}</strong><span>{session.user.email}</span></div>
        </div>
        <SideFooter
          onLogout={onLogout}
          onAccount={() => setAccount(true)}
          switchLabel="Vue copropriétaire"
          onSwitch={() => nav.goSpace('resident')}
        />
      </aside>
      <section className="app-content">
        <MobileHeader title="Espace syndic" onExit={onLogout} onAccount={() => setAccount(true)} />
        <nav className="syndic-mobile-nav" aria-label="Sections">
          {SYNDIC_SECTIONS.map(([key, label, Icon]) => (
            <button key={key} className={section === key ? 'active' : ''} onClick={() => setSection(key)} aria-current={section === key ? 'page' : undefined}>
              <Icon /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="content-wrap syndic-wrap">
          {section === 'dashboard' && (
            <SyndicDashboard
              data={data} counts={counts} open={open}
              setSelected={setSelected} setSection={setSection} setCompose={setCompose}
            />
          )}
          {section === 'tickets' && <SyndicTickets tickets={tickets} setSelected={setSelected} />}
          {section === 'comms' && <SyndicComms data={data} setCompose={setCompose} onDelete={removeAnnouncement} />}
          {section === 'agenda' && <SyndicAgenda events={data.events} onAdd={() => setEventOpen(true)} onDelete={removeEvent} />}
          {section === 'docs' && <DocumentsAdmin docs={data.documents} actions={actions} setToast={setToast} />}
          {section === 'terminals' && <TerminalsPanel actions={actions} setToast={setToast} />}
          {section === 'members' && <MembersPanel actions={actions} setToast={setToast} />}
          {section === 'building' && <BuildingSettings building={data.building} actions={actions} setToast={setToast} />}
          <LegalLinks className="legal-links mobile-only" />
        </div>
      </section>
      {current && (
        <SyndicTicketDrawer
          ticket={current} onClose={() => setSelected(null)} changeStatus={changeStatus}
          actions={actions} setToast={setToast}
        />
      )}
      {compose && (
        <ComposeModal
          onClose={() => setCompose(false)}
          onPublish={async payload => {
            try {
              await actions.publishAnnouncement(payload)
              setCompose(false)
              setToast(payload.isPublic ? 'Communication publiée sur l\'app et l\'écran' : 'Communication publiée dans l\'app')
            } catch (error) { setToast(error.message) }
          }}
        />
      )}
      {eventOpen && (
        <EventModal
          onClose={() => setEventOpen(false)}
          onCreate={async payload => {
            try {
              await actions.createEvent(payload)
              setEventOpen(false)
              setToast('Date ajoutée à l\'agenda')
            } catch (error) { setToast(error.message) }
          }}
        />
      )}
      {account && <AccountModal session={session} onClose={() => setAccount(false)} setToast={setToast} onUpdated={actions.refresh} />}
    </main>
  )
}

function SyndicDashboard({ data, counts, open, setSelected, setSection, setCompose }) {
  return (
    <>
      <div className="content-heading">
        <div>
          <span className="overline">Pilotage · {data.building.name}</span>
          <h1>Voici ce qui mérite votre attention.</h1>
          <p>File opérationnelle et dernières activités enregistrées.</p>
        </div>
        <div className="heading-actions">
          <button className="secondary-btn" onClick={() => setCompose(true)}><Mail /> Nouvelle communication</button>
          <button className="primary-btn" onClick={() => setSection('tickets')}><TicketCheck /> Traiter les demandes</button>
        </div>
      </div>
      <div className="manager-metrics">
        <ManagerMetric label="Nouvelles demandes" value={counts.new} helper="à qualifier" tone="blue" />
        <ManagerMetric label="En attente" value={counts.waiting} helper="d'un tiers" tone="violet" />
        <ManagerMetric label="Planifiées" value={counts.scheduled} helper="avec date confirmée" tone="teal" />
        <ManagerMetric label="Résolues" value={counts.resolved} helper="dossiers clôturés" tone="green" />
      </div>
      <div className="manager-grid">
        <section className="card span-2">
          <div className="card-head">
            <div><span className="overline">À traiter</span><h3>File opérationnelle</h3></div>
            <button className="text-btn" onClick={() => setSection('tickets')}>Voir tout <ChevronRight /></button>
          </div>
          <div className="manager-ticket-list">
            {open.length === 0
              ? <EmptyState icon={<TicketCheck />} title="File vide" text="Aucune demande ouverte." />
              : open.slice(0, 4).map(t => (
                <button key={t.reference} onClick={() => setSelected(t)}>
                  <div className="ticket-icon sm"><Wrench /></div>
                  <div><strong>{t.title}</strong><span>{t.reference} · {t.location}</span></div>
                  <span className={'status ' + metaFor(t.status).cls}>{metaFor(t.status).label}</span>
                  <ChevronRight />
                </button>
              ))}
          </div>
        </section>
        <section className="card">
          <div className="card-head"><div><span className="overline">Activité</span><h3>Journal de l'immeuble</h3></div><Activity /></div>
          <ActivityFeed activity={data.activity} limit={6} />
        </section>
        <section className="card">
          <div className="card-head"><div><span className="overline">Diffusion</span><h3>Une saisie, trois canaux</h3></div><Sparkles /></div>
          <div className="channel-list">
            <span><Smartphone /> App copropriétaires <Check /></span>
            <span><Gauge /> Écran du hall <Check /></span>
            <span><BookOpen /> Journal d'audit ACP <Check /></span>
          </div>
          <p className="muted-p">Chaque changement de statut est écrit une fois et lu partout.</p>
        </section>
      </div>
    </>
  )
}

function ManagerMetric({ label, value, helper, tone }) {
  return <article className={'manager-metric ' + tone}><span>{label}</span><strong>{value}</strong><small>{helper}</small></article>
}

function SyndicTickets({ tickets, setSelected }) {
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const visible = tickets.filter(t =>
    (filter === 'all' || t.status === filter) &&
    `${t.reference} ${t.title} ${t.location}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <>
      <div className="content-heading">
        <div><span className="overline">Demandes</span><h1>Une file claire, sans e-mails dispersés.</h1></div>
      </div>
      <div className="toolbar">
        <div className="search-box">
          <Search />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher un ticket…" aria-label="Rechercher un ticket" />
        </div>
        <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filtrer par statut">
          <option value="all">Tous les statuts</option>
          {Object.entries(statusMeta).map(([key, m]) => <option key={key} value={key}>{m.label}</option>)}
        </select>
      </div>
      <section className="card table-card">
        <div className="ticket-table">
          <div className="ticket-row head"><span>Demande</span><span>Lieu</span><span>Statut</span><span>Suite</span><span /></div>
          {visible.length === 0
            ? <EmptyState icon={<TicketCheck />} title="Aucun résultat" text="Aucune demande ne correspond à ce filtre." />
            : visible.map(t => (
              <button className="ticket-row" key={t.reference} onClick={() => setSelected(t)}>
                <span><strong>{t.title}</strong><small>{t.reference} · {longDate(t.createdAt)}</small></span>
                <span>{t.location}</span>
                <span><i className={'status ' + metaFor(t.status).cls}>{metaFor(t.status).label}</i></span>
                <span>{t.nextStep}</span>
                <ChevronRight />
              </button>
            ))}
        </div>
      </section>
    </>
  )
}

function SyndicComms({ data, setCompose, onDelete }) {
  return (
    <>
      <div className="content-heading">
        <div>
          <span className="overline">Communications</span><h1>Informer une fois, partout.</h1>
          <p>Une publication marquée publique alimente aussi l'écran des communs.</p>
        </div>
        <button className="primary-btn" onClick={() => setCompose(true)}><Plus /> Nouvelle communication</button>
      </div>
      <div className="communication-list">
        {data.announcements.length === 0
          ? <EmptyState icon={<MessageSquareText />} title="Aucune communication" text="Publiez une première information." />
          : data.announcements.map(a => (
            <article className="card" key={a.id}>
              <div className="card-head">
                <div><span className="overline">Publié le {longDate(a.publishedOn)}</span><h3>{a.title}</h3></div>
                <div className="row-actions">
                  {a.priority === 'important' && <span className="status status-amber">Important</span>}
                  <button className="icon-btn sm" onClick={() => onDelete(a)} aria-label={`Retirer ${a.title}`}><Trash2 size={16} /></button>
                </div>
              </div>
              <p className="muted-p pre-line">{a.body}</p>
              <div className="distribution">
                <span><Smartphone /> App</span>
                {a.isPublic && <span><Gauge /> Écran</span>}
                <span><BookOpen /> Journal</span>
              </div>
            </article>
          ))}
      </div>
    </>
  )
}

function SyndicAgenda({ events, onAdd, onDelete }) {
  return (
    <>
      <div className="content-heading">
        <div><span className="overline">Agenda</span><h1>Les dates qui comptent.</h1></div>
        <button className="primary-btn" onClick={onAdd}><Plus /> Ajouter une date</button>
      </div>
      <section className="card">
        <AgendaList events={events} onDelete={onDelete} emptyText="Ajoutez une première date à l'agenda." />
      </section>
    </>
  )
}

function SyndicTicketDrawer({ ticket, onClose, changeStatus, actions, setToast }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const apply = async status => {
    if (busy) return
    if (status === ticket.status && !note.trim()) return
    setBusy(true)
    const ok = await changeStatus(ticket, status, note.trim())
    if (ok) setNote('')
    setBusy(false)
  }

  return (
    <Modal onClose={onClose} className="drawer" backdropClass="modal-backdrop drawer-backdrop" labelledBy="drawer-title">
      <div className="drawer-head">
        <div><span className="overline">{ticket.reference}</span><h2 id="drawer-title">{ticket.title}</h2></div>
        <button className="icon-btn" onClick={onClose} aria-label="Fermer"><X /></button>
      </div>
      <div className="drawer-section">
        <span className={'status ' + metaFor(ticket.status).cls}>{metaFor(ticket.status).label}</span>
        <p className="pre-line">{ticket.description}</p>
        <div className="info-pairs">
          <span><small>Lieu</small><strong>{ticket.location}</strong></span>
          <span><small>Signalé par</small><strong>{ticket.reporterLabel || '—'}</strong></span>
          <span><small>Créé le</small><strong>{longDate(ticket.createdAt)}</strong></span>
          <span><small>Visibilité</small><strong>{ticket.isPublic ? 'Publique' : 'Privée'}</strong></span>
        </div>
      </div>
      <div className="drawer-section">
        <span className="overline">Mettre à jour</span>
        <label className="drawer-note">
          Note jointe <small>(visible par le signalant et dans l'historique)</small>
          <textarea rows={2} maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder="Ex. Technicien attendu jeudi matin" />
        </label>
        <div className="status-actions">
          {Object.entries(statusMeta).map(([key, m]) => (
            <button key={key} disabled={busy} className={ticket.status === key ? 'selected' : ''} onClick={() => apply(key)}>
              <span className={'status-dot ' + m.cls} />{m.label}{ticket.status === key && <Check />}
            </button>
          ))}
        </div>
        {note.trim() && (
          <button className="secondary-btn" disabled={busy} onClick={() => apply(ticket.status)}>Ajouter la note sans changer le statut</button>
        )}
      </div>
      <ContractorLinks ticket={ticket} actions={actions} setToast={setToast} />
      <div className="drawer-section">
        <span className="overline">Historique</span>
        <MiniTimeline timeline={ticket.timeline} />
      </div>
      <div className="drawer-foot">
        <p><Info /> Chaque changement de statut est horodaté et conservé dans le journal de l'immeuble.</p>
      </div>
    </Modal>
  )
}

/** Liens d'intervention remis aux prestataires pour ce ticket. */
function ContractorLinks({ ticket, actions, setToast }) {
  const [links, setLinks] = useState(null)
  const [name, setName] = useState('')
  const [days, setDays] = useState('14')
  const [issued, setIssued] = useState(null)
  const [busy, setBusy] = useState(false)

  const reload = async () => {
    try { setLinks((await actions.listContractorLinks(ticket.reference)).links) } catch (error) { setToast(error.message); setLinks([]) }
  }
  useEffect(() => { setIssued(null); reload() }, [ticket.reference])

  const create = async e => {
    e.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true)
    try {
      const created = await actions.createContractorLink(ticket.reference, { contractorName: name.trim(), expiresInDays: Number(days) })
      setIssued({ ...created, url: `${location.origin}/#/intervention?token=${created.token}` })
      setName('')
      reload()
    } catch (error) { setToast(error.message) } finally { setBusy(false) }
  }

  const revoke = async link => {
    if (!confirmAction(`Révoquer le lien de ${link.contractorName} ?`)) return
    try { await actions.revokeContractorLink(link.id); setToast('Lien révoqué'); reload() } catch (error) { setToast(error.message) }
  }

  const copy = async text => {
    try { await navigator.clipboard.writeText(text); setToast('Lien copié') } catch { setToast('Copie impossible : sélectionnez le lien manuellement') }
  }

  return (
    <div className="drawer-section">
      <span className="overline">Prestataire</span>
      <p className="muted-p small">
        Un lien sécurisé permet au prestataire, sans compte, de confirmer son passage, d'ajouter une note et de
        clôturer l'intervention. Il ne voit que cette fiche, jamais le nom du signalant.
      </p>
      {ticket.status !== 'resolved' && (
        <form className="inline-form compact" onSubmit={create}>
          <label className="grow">Prestataire<input value={name} onChange={e => setName(e.target.value)} placeholder="Ex. Électricité Martin" maxLength={120} required /></label>
          <label>Validité
            <select value={days} onChange={e => setDays(e.target.value)}>
              <option value="7">7 jours</option><option value="14">14 jours</option><option value="30">30 jours</option><option value="90">90 jours</option>
            </select>
          </label>
          <button className="secondary-btn" disabled={busy}><Link2 size={16} /> Créer le lien</button>
        </form>
      )}
      {issued && (
        <div className="token-card inline">
          <p className="muted-p small">Transmettez ce lien à <strong>{issued.contractorName}</strong>. Il ne sera plus affiché ensuite.</p>
          <code className="token-value">{issued.url}</code>
          <div className="modal-actions">
            <button className="secondary-btn" onClick={() => copy(issued.url)}><Copy size={16} /> Copier</button>
            <a className="secondary-btn" href={`mailto:?subject=${encodeURIComponent(`Intervention ${ticket.reference} – ${ticket.title}`)}&body=${encodeURIComponent(`Bonjour,\n\nVoici le lien pour suivre et mettre à jour l'intervention ${ticket.reference} (${ticket.location}) :\n${issued.url}\n\nMerci.`)}`}><Mail size={16} /> E-mail</a>
          </div>
        </div>
      )}
      {links && links.length > 0 && (
        <div className="terminal-list">
          {links.map(l => (
            <div className={'terminal-row' + (l.active ? '' : ' revoked')} key={l.id}>
              <div>
                <strong>{l.contractorName}</strong>
                <small>
                  {l.revokedAt ? 'Révoqué' : l.active ? `Valable jusqu'au ${longDate(l.expiresAt)}` : 'Expiré'}
                  {l.lastUsedAt ? ` · ouvert le ${dayAndTime(l.lastUsedAt)}` : ' · jamais ouvert'}
                </small>
              </div>
              {l.active && <button className="danger-btn" onClick={() => revoke(l)}><Trash2 size={16} /> Révoquer</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Documents et fiche immeuble (syndic).
 * ------------------------------------------------------------------ */

function DocumentsAdmin({ docs, actions, setToast }) {
  const [file, setFile] = useState(null)
  const [name, setName] = useState('')
  const [access, setAccess] = useState('private')
  const [busy, setBusy] = useState(false)
  const fileInput = useRef(null)
  const replaceInput = useRef(null)
  const [replacing, setReplacing] = useState(null)

  const MAX = 5 * 1024 * 1024
  const ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.txt'

  const guard = f => {
    if (!f) return false
    if (f.size > MAX) { setToast('Fichier trop volumineux (5 Mo maximum)'); return false }
    return true
  }

  const upload = async e => {
    e.preventDefault()
    if (!guard(file) || busy) return
    setBusy(true)
    try {
      await actions.uploadDocument({ file, name: name.trim(), access })
      setFile(null); setName(''); if (fileInput.current) fileInput.current.value = ''
      setToast('Document publié')
    } catch (error) { setToast(error.message) } finally { setBusy(false) }
  }

  const replace = async f => {
    const target = replacing
    setReplacing(null)
    if (!target || !guard(f)) return
    try { await actions.replaceDocumentFile(target.id, f); setToast('Nouvelle version déposée') } catch (error) { setToast(error.message) }
  }

  const rename = async d => {
    const next = window.prompt('Nouveau nom du document', d.name)
    if (!next || !next.trim() || next.trim() === d.name) return
    try { await actions.updateDocument(d.id, { name: next.trim() }); setToast('Document renommé') } catch (error) { setToast(error.message) }
  }

  return (
    <>
      <div className="content-heading">
        <div>
          <span className="overline">Documents</span><h1>Publier sans pièces jointes dispersées.</h1>
          <p>Un document public s'affiche aussi sur l'écran des communs ; un document privé est réservé aux copropriétaires connectés.</p>
        </div>
      </div>

      <section className="card">
        <div className="card-head"><div><span className="overline">Nouveau</span><h3>Déposer un document</h3></div></div>
        <form className="inline-form" onSubmit={upload}>
          <label className="grow">
            Fichier <small>(PDF, image, Word, Excel – 5 Mo max.)</small>
            <input
              ref={fileInput} type="file" accept={ACCEPT} required
              onChange={e => { const f = e.target.files?.[0] ?? null; setFile(f); if (f && !name) setName(f.name.replace(/\.[^.]+$/, '')) }}
            />
          </label>
          <label className="grow">Nom affiché<input value={name} onChange={e => setName(e.target.value)} placeholder="PV Assemblée générale 2026" maxLength={120} /></label>
          <label>
            Visibilité
            <select value={access} onChange={e => setAccess(e.target.value)}>
              <option value="private">Copropriétaires uniquement</option>
              <option value="public">Public (écran des communs)</option>
            </select>
          </label>
          <button className="primary-btn" disabled={busy || !file}><Upload /> {busy ? 'Envoi…' : 'Publier'}</button>
        </form>
      </section>

      <input ref={replaceInput} type="file" accept={ACCEPT} hidden onChange={e => { replace(e.target.files?.[0]); e.target.value = '' }} />

      <section className="card table-card">
        <div className="card-head"><div><span className="overline">Bibliothèque</span><h3>Documents de l'immeuble</h3></div></div>
        {docs.length === 0
          ? <EmptyState icon={<FileText />} title="Aucun document" text="Déposez un premier document." />
          : (
            <div className="terminal-list">
              {docs.map(d => (
                <div className="terminal-row doc-row" key={d.id}>
                  <div>
                    <strong>{d.name}</strong>
                    <small>
                      {d.available ? `${d.fileType} · ${fileSize(d.sizeBytes)} · ${longDate(d.updatedOn)}` : 'Fichier à déposer'}
                    </small>
                  </div>
                  <select
                    value={d.access}
                    aria-label={`Visibilité de ${d.name}`}
                    onChange={async e => {
                      try { await actions.updateDocument(d.id, { access: e.target.value }); setToast('Visibilité mise à jour') } catch (error) { setToast(error.message) }
                    }}
                  >
                    <option value="private">Privé</option>
                    <option value="public">Public</option>
                  </select>
                  <div className="row-actions">
                    {d.available && (
                      <a className="icon-btn sm" href={actions.documentUrl(d.id)} target="_blank" rel="noopener" aria-label={`Ouvrir ${d.name}`}><ExternalLink size={16} /></a>
                    )}
                    <button className="icon-btn sm" onClick={() => rename(d)} aria-label={`Renommer ${d.name}`}><Pencil size={16} /></button>
                    <button className="icon-btn sm" onClick={() => { setReplacing(d); replaceInput.current?.click() }} aria-label={`Remplacer le fichier de ${d.name}`}><Upload size={16} /></button>
                    <button
                      className="icon-btn sm danger"
                      aria-label={`Supprimer ${d.name}`}
                      onClick={async () => {
                        if (!confirmAction(`Supprimer définitivement « ${d.name} » ?`)) return
                        try { await actions.deleteDocument(d.id); setToast('Document supprimé') } catch (error) { setToast(error.message) }
                      }}
                    ><Trash2 size={16} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
      </section>
    </>
  )
}

function BuildingSettings({ building, actions, setToast }) {
  const [form, setForm] = useState(() => ({
    name: building.name,
    address: building.address,
    lots: String(building.lots ?? ''),
    managerName: building.managerName,
    emergencyPhone: building.emergencyPhone,
    reserveFund: String(building.reserveFund ?? 0),
    yearlyBudget: String(building.yearlyBudget ?? 0),
    yearlySpent: String(building.yearlySpent ?? 0),
    healthScore: String(building.healthScore ?? 0),
  }))
  const [busy, setBusy] = useState(false)
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }))

  const submit = async e => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      await actions.updateBuilding({
        ...form,
        lots: Number(form.lots) || 0,
        healthScore: Math.max(0, Math.min(100, Number(form.healthScore) || 0)),
      })
      setToast('Fiche de l\'immeuble enregistrée')
    } catch (error) { setToast(error.message) } finally { setBusy(false) }
  }

  return (
    <>
      <div className="content-heading">
        <div>
          <span className="overline">Immeuble</span><h1>La fiche de la copropriété.</h1>
          <p>Ces informations alimentent l'espace copropriétaire, l'écran des communs et les liens prestataires.</p>
        </div>
      </div>
      <form className="settings-grid" onSubmit={submit}>
        <section className="card">
          <div className="card-head"><div><span className="overline">Identité</span><h3>Coordonnées</h3></div></div>
          <div className="stack-form">
            <label>Nom de l'immeuble<input value={form.name} onChange={set('name')} required maxLength={120} /></label>
            <label>Adresse<input value={form.address} onChange={set('address')} maxLength={200} /></label>
            <div className="field-row">
              <label>Nombre de lots<input type="number" min="0" max="5000" value={form.lots} onChange={set('lots')} /></label>
              <label>Téléphone d'urgence<input value={form.emergencyPhone} onChange={set('emergencyPhone')} maxLength={40} placeholder="+32 …" /></label>
            </div>
            <label>Syndic / gestionnaire<input value={form.managerName} onChange={set('managerName')} maxLength={120} /></label>
          </div>
        </section>
        <section className="card">
          <div className="card-head"><div><span className="overline">Finances ACP</span><h3>Chiffres affichés aux copropriétaires</h3></div></div>
          <div className="stack-form">
            <div className="field-row">
              <label>Budget annuel (€)<input type="number" step="0.01" min="0" value={form.yearlyBudget} onChange={set('yearlyBudget')} /></label>
              <label>Dépensé à ce jour (€)<input type="number" step="0.01" min="0" value={form.yearlySpent} onChange={set('yearlySpent')} /></label>
            </div>
            <label>Fonds de réserve (€)<input type="number" step="0.01" min="0" value={form.reserveFund} onChange={set('reserveFund')} /></label>
            <label>Indice bâtiment <small>(0 à 100, 0 = masqué)</small><input type="number" min="0" max="100" value={form.healthScore} onChange={set('healthScore')} /></label>
            <p className="muted-p small">La situation de chaque lot (appel de fonds, solde) se règle dans l'onglet <strong>Accès</strong>.</p>
          </div>
        </section>
        <div className="settings-actions">
          <button className="primary-btn" disabled={busy}><Check /> {busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </form>
    </>
  )
}

/* ------------------------------------------------------------------ *
 * Écrans et accès (syndic).
 * ------------------------------------------------------------------ */

function TerminalsPanel({ actions, setToast }) {
  const [state, setState] = useState({ loading: true, error: null, terminals: [] })
  const [label, setLabel] = useState('')
  const [canReport, setCanReport] = useState(true)
  const [issued, setIssued] = useState(null)

  const reload = async () => {
    setState(s => ({ ...s, loading: true }))
    try {
      const data = await actions.listTerminals()
      setState({ loading: false, error: null, terminals: data.terminals })
    } catch (error) {
      setState({ loading: false, error: error.message, terminals: [] })
    }
  }

  useEffect(() => { reload() }, [])

  const create = async e => {
    e.preventDefault()
    if (!label.trim()) return
    try {
      const created = await actions.createTerminal({ label: label.trim(), canReport })
      setIssued(created)
      setLabel('')
      reload()
    } catch (error) { setToast(error.message) }
  }

  return (
    <>
      <div className="content-heading">
        <div>
          <span className="overline">Écrans des communs</span><h1>Jetons de terminal.</h1>
          <p>Chaque tablette reçoit son propre jeton, révocable, sans compte copropriétaire.</p>
        </div>
      </div>

      <div className="notice-inline">
        <ShieldCheck size={16} />
        <span>
          Un jeton de terminal est en lecture seule : il n'accède à aucune donnée nominative,
          à aucun document privé, et ne peut modifier aucun enregistrement existant.
        </span>
      </div>

      <section className="card">
        <div className="card-head"><div><span className="overline">Nouveau</span><h3>Créer un jeton</h3></div></div>
        <form className="inline-form" onSubmit={create}>
          <label className="grow">
            Emplacement de l'écran
            <input value={label} onChange={e => setLabel(e.target.value)} placeholder="Ex. Hall d'entrée bloc A" maxLength={80} required />
          </label>
          <label className="checkbox">
            <input type="checkbox" checked={canReport} onChange={e => setCanReport(e.target.checked)} />
            Autoriser les signalements depuis cet écran
          </label>
          <button className="primary-btn"><Plus /> Créer</button>
        </form>
      </section>

      {issued && (
        <section className="card token-card">
          <div className="card-head"><div><span className="overline">Jeton créé</span><h3>{issued.label}</h3></div></div>
          <p className="muted-p">
            Ouvrez cette adresse une seule fois sur la tablette. Le jeton est ensuite conservé sur
            l'appareil et retiré de l'URL. Il n'est plus affichable après avoir quitté cette page.
          </p>
          <code className="token-value">{`${location.origin}/#/display?token=${issued.token}`}</code>
          <div className="modal-actions">
            <button
              className="secondary-btn"
              onClick={() => {
                navigator.clipboard?.writeText(`${location.origin}/#/display?token=${issued.token}`)
                setToast('Adresse copiée')
              }}
            >Copier l'adresse</button>
            <button className="primary-btn" onClick={() => setIssued(null)}>J'ai enregistré le jeton</button>
          </div>
        </section>
      )}

      <section className="card table-card">
        <div className="card-head"><div><span className="overline">Parc</span><h3>Écrans enregistrés</h3></div></div>
        {state.loading && <Spinner />}
        {state.error && <ErrorPanel message={state.error} onRetry={reload} />}
        {!state.loading && !state.error && (
          state.terminals.length === 0
            ? <EmptyState icon={<Gauge />} title="Aucun écran" text="Créez un premier jeton de terminal." />
            : (
              <div className="terminal-list">
                {state.terminals.map(t => (
                  <div className={'terminal-row ' + (t.revokedAt ? 'revoked' : '')} key={t.id}>
                    <div>
                      <strong>{t.label}</strong>
                      <small>Jeton …{t.tokenHint} · {t.lastSeenAt ? `vu le ${dayAndTime(t.lastSeenAt)}` : 'jamais connecté'}</small>
                    </div>
                    <span className={'status ' + (t.revokedAt ? 'status-violet' : 'status-green')}>
                      {t.revokedAt ? 'Révoqué' : 'Actif'}
                    </span>
                    {!t.revokedAt && (
                      <>
                        <label className="checkbox tight">
                          <input
                            type="checkbox"
                            checked={t.canReport}
                            onChange={async e => {
                              try {
                                await actions.setTerminalReporting(t.id, e.target.checked)
                                reload()
                              } catch (error) { setToast(error.message) }
                            }}
                          />
                          Signalements
                        </label>
                        <button
                          className="danger-btn"
                          onClick={async () => {
                            if (!confirmAction(`Révoquer le jeton de « ${t.label} » ? La tablette sera déconnectée immédiatement.`)) return
                            try {
                              await actions.revokeTerminal(t.id)
                              setToast('Jeton révoqué')
                              reload()
                            } catch (error) { setToast(error.message) }
                          }}
                        ><Trash2 size={16} /> Révoquer</button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )
        )}
      </section>
    </>
  )
}

function MembersPanel({ actions, setToast }) {
  const [state, setState] = useState({
    loading: true, error: null, members: [], pending: [], roles: [], identityAdminAvailable: true,
  })
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState('resident')
  const [unitLabel, setUnitLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(null)

  const reload = async () => {
    setState(s => ({ ...s, loading: true }))
    try {
      const data = await actions.listMembers()
      setState({
        loading: false,
        error: null,
        members: data.members,
        pending: data.pendingMembers ?? [],
        roles: data.assignableRoles,
        identityAdminAvailable: data.identityAdminAvailable !== false,
      })
    } catch (error) {
      setState({
        loading: false, error: error.message, members: [], pending: [], roles: [], identityAdminAvailable: true,
      })
    }
  }

  useEffect(() => { reload() }, [])

  const add = async e => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      const result = await actions.inviteMember({
        email: email.trim(), fullName: fullName.trim(), role, unitLabel: unitLabel.trim(),
      })
      setEmail(''); setFullName(''); setUnitLabel('')
      // Le serveur formule lui-même le résultat : compte créé et invitation
      // envoyée, accès accordé à un compte existant, ou mise en attente.
      setToast(result?.message || 'Accès accordé')
      reload()
    } catch (error) {
      setToast(error.message)
      reload()
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="content-heading">
        <div>
          <span className="overline">Accès</span><h1>Qui peut voir quoi.</h1>
          <p>Le rôle est attribué par immeuble et vérifié côté serveur à chaque requête.</p>
        </div>
      </div>

      <div className="notice-inline">
        <Info size={16} />
        <span>
          {state.identityAdminAvailable
            ? `Indiquez simplement l'adresse e-mail : le compte est créé automatiquement et la personne
               reçoit une invitation pour choisir son mot de passe. Rien à faire ailleurs.`
            : `L'envoi automatique d'invitations est momentanément indisponible. Les personnes ajoutées
               ici sont enregistrées comme copropriétaires en attente : leur accès s'active dès leur
               première connexion avec cette adresse ; relancez l'invitation depuis la liste d'attente.`}
        </span>
      </div>

      <section className="card">
        <div className="card-head"><div><span className="overline">Nouvel accès</span><h3>Inviter un copropriétaire</h3></div></div>
        <form className="inline-form" onSubmit={add}>
          <label className="grow">
            E-mail
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="personne@exemple.be" required />
          </label>
          <label>
            Nom <small>(facultatif)</small>
            <input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Claire Dubois" maxLength={120} />
          </label>
          <label>
            Rôle
            <select value={role} onChange={e => setRole(e.target.value)}>
              {(state.roles.length ? state.roles : ['resident', 'council_member', 'manager']).map(r => (
                <option key={r} value={r}>{roleLabel(r)}</option>
              ))}
            </select>
          </label>
          <label>
            Lot
            <input value={unitLabel} onChange={e => setUnitLabel(e.target.value)} placeholder="Appartement B23" maxLength={80} />
          </label>
          <button className="primary-btn" disabled={busy}><Plus /> {busy ? 'Envoi…' : 'Inviter'}</button>
        </form>
      </section>

      {state.pending.length > 0 && (
        <section className="card table-card">
          <div className="card-head">
            <div>
              <span className="overline">En attente</span><h3>Accès préparés</h3>
              <p className="subtle">
                L'accès devient actif à la première connexion de ces adresses. Relancez l'invitation
                pour réessayer l'envoi de l'e-mail.
              </p>
            </div>
          </div>
          <div className="terminal-list">
            {state.pending.map(p => (
              <div className="terminal-row" key={`pending-${p.id}`}>
                <div>
                  <strong>{p.fullName || p.email}</strong>
                  <small>{p.email} · {roleLabel(p.role)}{p.unitLabel ? ` · ${p.unitLabel}` : ''} · en attente d'activation</small>
                </div>
                <button
                  className="ghost-btn"
                  onClick={async () => {
                    try {
                      const result = await actions.retryPendingInvite(p.id)
                      setToast(result?.message || 'Invitation relancée')
                    } catch (error) { setToast(error.message) }
                    reload()
                  }}
                ><Mail size={16} /> Relancer l'invitation</button>
                <button
                  className="danger-btn"
                  onClick={async () => {
                    try {
                      await actions.cancelPendingInvite(p.id)
                      setToast('Invitation annulée')
                    } catch (error) { setToast(error.message) }
                    reload()
                  }}
                ><Trash2 size={16} /> Annuler</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card table-card">
        <div className="card-head"><div><span className="overline">Membres</span><h3>Accès en vigueur</h3></div></div>
        {state.loading && <Spinner />}
        {state.error && <ErrorPanel message={state.error} onRetry={reload} />}
        {!state.loading && !state.error && (
          state.members.length === 0
            ? <EmptyState icon={<Users />} title="Aucun membre" text="Invitez un premier copropriétaire." />
            : (
              <div className="terminal-list">
                {state.members.map(m => (
                  <div className="terminal-row" key={m.id}>
                    <div>
                      <strong>{m.fullName || m.email}</strong>
                      <small>
                        {m.email}{m.unitLabel ? ` · ${m.unitLabel}` : ''}
                        {Number(m.balance) > 0 ? ` · solde ${money(m.balance)}` : ''}
                        {m.activated === false ? ' · invitation non encore acceptée' : ''}
                      </small>
                    </div>
                    {m.activated === false && (
                      <button
                        className="ghost-btn"
                        onClick={async () => {
                          try {
                            const result = await actions.resendMemberInvite(m.id)
                            setToast(result?.message || 'Invitation renvoyée')
                          } catch (error) { setToast(error.message) }
                          reload()
                        }}
                      ><Mail size={16} /> Renvoyer</button>
                    )}
                    <select
                      value={m.role}
                      aria-label={`Rôle de ${m.email}`}
                      onChange={async e => {
                        try {
                          await actions.updateMember(m.id, { role: e.target.value })
                          setToast('Rôle mis à jour')
                          reload()
                        } catch (error) { setToast(error.message); reload() }
                      }}
                    >
                      {(state.roles.length ? state.roles : ['resident', 'council_member', 'manager']).map(r => (
                        <option key={r} value={r}>{roleLabel(r)}</option>
                      ))}
                    </select>
                    <button className="ghost-btn" onClick={() => setEditing(m)}><Pencil size={16} /> Lot & finances</button>
                    <button
                      className="danger-btn"
                      onClick={async () => {
                        if (!confirmAction(`Retirer l'accès de ${m.fullName || m.email} à cet immeuble ?`)) return
                        try {
                          await actions.removeMember(m.id)
                          setToast('Accès retiré')
                          reload()
                        } catch (error) { setToast(error.message) }
                      }}
                    ><Trash2 size={16} /> Retirer</button>
                  </div>
                ))}
              </div>
            )
        )}
      </section>
      {editing && (
        <MemberModal
          member={editing}
          onClose={() => setEditing(null)}
          onSave={async payload => {
            try {
              await actions.updateMember(editing.id, payload)
              setEditing(null)
              setToast('Fiche du copropriétaire enregistrée')
              reload()
            } catch (error) { setToast(error.message) }
          }}
        />
      )}
    </>
  )
}

function MemberModal({ member, onClose, onSave }) {
  const [unitLabel, setUnitLabel] = useState(member.unitLabel || '')
  const [shareLabel, setShareLabel] = useState(member.shareLabel || '')
  const [quarterlyCall, setQuarterlyCall] = useState(String(member.quarterlyCall ?? 0))
  const [balance, setBalance] = useState(String(member.balance ?? 0))
  const [busy, setBusy] = useState(false)

  return (
    <Modal onClose={onClose} className="modal-card compose" labelledBy="member-title">
      <form
        onSubmit={async e => {
          e.preventDefault()
          if (busy) return
          setBusy(true)
          await onSave({ unitLabel: unitLabel.trim(), shareLabel: shareLabel.trim(), quarterlyCall, balance })
          setBusy(false)
        }}
      >
        <div className="modal-head">
          <div><span className="overline">{member.email}</span><h2 id="member-title">{member.fullName || member.email}</h2></div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer"><X /></button>
        </div>
        <div className="field-row">
          <label>Lot<input value={unitLabel} onChange={e => setUnitLabel(e.target.value)} maxLength={80} placeholder="Appartement B23" /></label>
          <label>Quotité<input value={shareLabel} onChange={e => setShareLabel(e.target.value)} maxLength={40} placeholder="125/10000" /></label>
        </div>
        <div className="field-row">
          <label>Prochain appel de fonds (€)<input type="number" step="0.01" value={quarterlyCall} onChange={e => setQuarterlyCall(e.target.value)} /></label>
          <label>Solde ouvert (€)<input type="number" step="0.01" value={balance} onChange={e => setBalance(e.target.value)} /></label>
        </div>
        <p className="muted-p small">Ces montants ne sont visibles que par ce copropriétaire. Un solde à 0 s'affiche « À jour ».</p>
        <div className="modal-actions">
          <button type="button" className="secondary-btn" onClick={onClose}>Annuler</button>
          <button className="primary-btn" disabled={busy}><Check /> {busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </form>
    </Modal>
  )
}

/* ------------------------------------------------------------------ *
 * Fenêtres modales partagées.
 * ------------------------------------------------------------------ */

const CATEGORIES = [
  ['Éclairage', '💡'], ['Ascenseur', '🛗'], ['Garage', '🚗'],
  ['Eau / fuite', '💧'], ['Nettoyage', '🧹'], ['Autre', '•••'],
]

function ReportModal({ onClose, onSubmit, setToast, allowPrivate = false }) {
  const [step, setStep] = useState(1)
  const [category, setCategory] = useState('Éclairage')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState('')

  const submit = async () => {
    if (!location.trim() || !description.trim() || busy) return
    setBusy(true)
    try {
      const ticket = await onSubmit({
        title: category,
        category,
        location: location.trim(),
        description: description.trim(),
        isPublic: allowPrivate ? isPublic : true,
      })
      setResult(ticket.reference)
      setStep(3)
      setToast('Signalement transmis')
    } catch (error) {
      setToast(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal onClose={onClose} className="modal-card report-modal" labelledBy="report-title">
      <div className="modal-head">
        <div>
          <span className="overline">Signalement rapide</span>
          <h2 id="report-title">{step === 3 ? 'Merci, c\'est transmis.' : 'Que se passe-t-il ?'}</h2>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Fermer"><X /></button>
      </div>

      {step === 1 && (
        <>
          <div className="category-grid">
            {CATEGORIES.map(([c, ico]) => (
              <button key={c} className={category === c ? 'selected' : ''} onClick={() => setCategory(c)}>
                <span>{ico}</span><strong>{c}</strong>
              </button>
            ))}
          </div>
          <button className="primary-btn full-btn" onClick={() => setStep(2)}>Continuer <ChevronRight /></button>
        </>
      )}

      {step === 2 && (
        <>
          <div className="selected-category">
            <span>{CATEGORIES.find(x => x[0] === category)?.[1]}</span>
            <strong>{category}</strong>
            <button onClick={() => setStep(1)}>Modifier</button>
          </div>
          <label>
            Où ?
            <input value={location} onChange={e => setLocation(e.target.value)} placeholder="Ex. Hall d'entrée, niveau -1…" maxLength={80} />
          </label>
          <label>
            Décrivez brièvement le problème
            <textarea rows={4} value={description} onChange={e => setDescription(e.target.value)} placeholder="Quelques mots suffisent pour permettre la prise en charge…" maxLength={250} />
          </label>
          {allowPrivate && (
            <label className="checkbox">
              <input type="checkbox" checked={isPublic} onChange={e => setIsPublic(e.target.checked)} />
              Visible par les autres occupants et sur l'écran du hall
            </label>
          )}
          <button className="primary-btn full-btn" disabled={!location.trim() || !description.trim() || busy} onClick={submit}>
            {busy ? 'Envoi…' : 'Envoyer le signalement'}
          </button>
        </>
      )}

      {step === 3 && (
        <div className="success-panel">
          <div className="success-icon"><Check /></div>
          <h3>Référence {result}</h3>
          <p>Le signalement est enregistré et visible dans la file du gestionnaire. Son statut pourra être suivi sans nouvelle relance.</p>
          <button className="primary-btn full-btn" onClick={onClose}>Terminer</button>
        </div>
      )}
    </Modal>
  )
}

function TicketModal({ ticket, onClose, publicView = false }) {
  return (
    <Modal onClose={onClose} labelledBy="ticket-title">
      <div className="modal-head">
        <div><span className="overline">{ticket.reference}</span><h2 id="ticket-title">{ticket.title}</h2></div>
        <button className="icon-btn" onClick={onClose} aria-label="Fermer"><X /></button>
      </div>
      <span className={'status ' + metaFor(ticket.status).cls}>{metaFor(ticket.status).label}</span>
      {/* En vue publique, la description libre n'est pas transmise par l'API. */}
      {!publicView && ticket.description && <p className="modal-description">{ticket.description}</p>}
      <div className="ticket-next big"><Clock3 /><span>{ticket.nextStep}</span></div>
      <MiniTimeline timeline={ticket.timeline} />
    </Modal>
  )
}

function ComposeModal({ onClose, onPublish }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [important, setImportant] = useState(false)
  const [busy, setBusy] = useState(false)

  return (
    <Modal onClose={onClose} className="modal-card compose" labelledBy="compose-title">
      <form
        onSubmit={async e => {
          e.preventDefault()
          if (!title.trim() || !body.trim() || busy) return
          setBusy(true)
          await onPublish({ title: title.trim(), body: body.trim(), isPublic, priority: important ? 'important' : 'normal' })
          setBusy(false)
        }}
      >
        <div className="modal-head">
          <div><span className="overline">Communication</span><h2 id="compose-title">Publier une information</h2></div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer"><X /></button>
        </div>
        <label>Titre<input value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex. Coupure d'eau programmée" required maxLength={80} /></label>
        <label>Message<textarea value={body} onChange={e => setBody(e.target.value)} rows={5} placeholder="Information utile aux occupants…" required maxLength={500} /></label>
        <label className="checkbox">
          <input type="checkbox" checked={isPublic} onChange={e => setIsPublic(e.target.checked)} />
          Diffuser aussi sur l'écran des communs
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={important} onChange={e => setImportant(e.target.checked)} />
          Marquer comme importante
        </label>
        <div className="publish-preview">
          <Check />
          <span>Publication sur <strong>l'app{isPublic ? ', l\'écran du hall' : ''} et le journal de l'immeuble</strong>.</span>
        </div>
        <div className="modal-actions">
          <button type="button" className="secondary-btn" onClick={onClose}>Annuler</button>
          <button className="primary-btn" disabled={busy}><Mail /> {busy ? 'Publication…' : 'Publier'}</button>
        </div>
      </form>
    </Modal>
  )
}

function EventModal({ onClose, onCreate }) {
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [eventTime, setEventTime] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [busy, setBusy] = useState(false)

  return (
    <Modal onClose={onClose} className="modal-card compose" labelledBy="event-title">
      <form
        onSubmit={async e => {
          e.preventDefault()
          if (!title.trim() || !eventDate || busy) return
          setBusy(true)
          await onCreate({ title: title.trim(), detail: detail.trim(), eventDate, eventTime, isPublic })
          setBusy(false)
        }}
      >
        <div className="modal-head">
          <div><span className="overline">Agenda</span><h2 id="event-title">Ajouter une date</h2></div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer"><X /></button>
        </div>
        <label>Intitulé<input value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex. Maintenance ascenseur" required maxLength={80} /></label>
        <label>Détail<input value={detail} onChange={e => setDetail(e.target.value)} placeholder="Ex. Entretien trimestriel" maxLength={200} /></label>
        <div className="field-row">
          <label>Date<input type="date" value={eventDate} onChange={e => setEventDate(e.target.value)} required /></label>
          <label>Heure<input type="time" value={eventTime} onChange={e => setEventTime(e.target.value)} /></label>
        </div>
        <label className="checkbox">
          <input type="checkbox" checked={isPublic} onChange={e => setIsPublic(e.target.checked)} />
          Afficher sur l'écran des communs
        </label>
        <div className="modal-actions">
          <button type="button" className="secondary-btn" onClick={onClose}>Annuler</button>
          <button className="primary-btn" disabled={busy}><CalendarDays /> {busy ? 'Ajout…' : 'Ajouter'}</button>
        </div>
      </form>
    </Modal>
  )
}
