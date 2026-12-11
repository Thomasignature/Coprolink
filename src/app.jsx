import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { handleAuthCallback, logout, onAuthChange } from '@netlify/identity'
import { api, ApiError, terminalToken } from './api.js'
import { LoginView, NoAccessView, SetupView, TerminalEnrollView } from './auth-views.jsx'
import { DisplayView, ErrorPanel, ResidentView, Spinner, SyndicView } from './views.jsx'
import { LegalView } from './legal.jsx'
import { ContractorView } from './contractor.jsx'

/* ------------------------------------------------------------------ *
 * Routage par hash.
 * ------------------------------------------------------------------ */

const readRoute = () => {
  const raw = location.hash.replace(/^#/, '')
  const [path, query] = raw.split('?')
  return {
    path: path.replace(/^\/+|\/+$/g, '') || '',
    params: new URLSearchParams(query || ''),
  }
}

const go = path => { location.hash = path }

/** Chemin d'un espace, en conservant l'immeuble sélectionné. */
export const spacePath = (space, slug) => `/${space}${slug ? `?building=${encodeURIComponent(slug)}` : ''}`

/**
 * Filet de sécurité : une erreur de rendu inattendue affiche un écran de reprise
 * au lieu d'une page blanche.
 */
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Erreur d\'affichage', error, info)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <ErrorPanel
        title="Un problème d'affichage est survenu"
        message="Rechargez la page pour reprendre. Vos données ne sont pas perdues."
        retryLabel="Recharger"
        onRetry={() => location.reload()}
      />
    )
  }
}

const useRoute = () => {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => {
    const onChange = () => setRoute(readRoute())
    addEventListener('hashchange', onChange)
    return () => removeEventListener('hashchange', onChange)
  }, [])
  return route
}

/** Espace naturel d'un membre selon son rôle sur l'immeuble. */
const homeFor = role => (role === 'manager' || role === 'platform_admin' ? '/syndic' : '/resident')

function Toast({ message }) {
  if (!message) return null
  return <div className="toast" role="status" aria-live="polite">{message}</div>
}

const useToast = () => {
  const [message, setMessage] = useState('')
  const timer = useRef(null)
  const setToast = useCallback(text => {
    setMessage(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMessage(''), 3600)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  return [message, setToast]
}

/* ------------------------------------------------------------------ *
 * Application.
 * ------------------------------------------------------------------ */

export default function App() {
  const route = useRoute()
  const [toast, setToast] = useToast()

  // Jetons Identity (confirmation, invitation, récupération) arrivant dans le
  // hash. Traités avant tout routage, sinon le hash serait interprété comme une
  // route inconnue.
  const [authCallback, setAuthCallback] = useState({ done: false, mode: null, inviteToken: null })
  const [session, setSession] = useState({ status: 'loading', data: null, error: null })

  const loadSession = useCallback(async () => {
    try {
      const data = await api.session()
      setSession({ status: 'ready', data, error: null })
      return data.authenticated === true && data.kind === 'user'
    } catch (error) {
      setSession({ status: 'error', data: null, error: error.message })
      return false
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      let mode = null
      let inviteToken = null
      try {
        const result = await handleAuthCallback()
        // Récupération : la session est ouverte mais le mot de passe doit être
        // remplacé. Invitation : aucune session, un mot de passe doit être créé.
        if (result?.type === 'recovery') mode = 'reset'
        if (result?.type === 'invite') { mode = 'invite'; inviteToken = result.token ?? null }
      } catch (error) {
        if (!cancelled) setToast(error?.message || 'Ce lien d\'authentification est invalide ou expiré.')
      }
      if (cancelled) return
      setAuthCallback({ done: true, mode, inviteToken })
      await loadSession()
    })()
    return () => { cancelled = true }
  }, [loadSession, setToast])

  // Une déconnexion dans un autre onglet doit vider cet onglet aussi.
  useEffect(() => onAuthChange(event => {
    if (event === 'logout' || event === 'login') loadSession()
  }), [loadSession])

  const onLogout = useCallback(async () => {
    try { await logout() } catch { /* la session locale est purgée quand même */ }
    setSession({ status: 'ready', data: { authenticated: false }, error: null })
    go('/')
  }, [])

  // Pages publiques : accessibles sans session, sans attendre la résolution.
  if (route.path.startsWith('legal')) {
    return <LegalView page={route.path.split('/')[1] || 'privacy'} />
  }

  if (route.path === 'intervention') {
    return (
      <>
        <ContractorView token={route.params.get('token')} setToast={setToast} />
        <Toast message={toast} />
      </>
    )
  }

  // La vue des communs est indépendante de toute session utilisateur : elle
  // n'attend donc pas la résolution de la session.
  if (route.path === 'display') {
    return (
      <>
        <TerminalRoute route={route} setToast={setToast} />
        <Toast message={toast} />
      </>
    )
  }

  if (!authCallback.done || session.status === 'loading') return <Spinner label="Chargement de votre espace…" />

  if (session.status === 'error') {
    return <ErrorPanel title="Service indisponible" message={session.error} onRetry={loadSession} />
  }

  const data = session.data
  const pendingAuthFlow = authCallback.mode !== null

  if (pendingAuthFlow || !data.authenticated || data.kind !== 'user') {
    return (
      <>
        <LoginView
          mode={authCallback.mode ?? (route.path === 'signup' ? 'signup' : 'login')}
          inviteToken={authCallback.inviteToken}
          onAuthenticated={async () => {
            const ok = await loadSession()
            if (ok) setAuthCallback(c => ({ ...c, mode: null, inviteToken: null }))
            return ok
          }}
        />
        <Toast message={toast} />
      </>
    )
  }

  if (data.needsSetup) {
    return (
      <>
        {data.canBootstrap
          ? (
            <SetupView
              email={data.user.email}
              onLogout={onLogout}
              onCreated={async payload => {
                const created = await api.setupBuilding(payload)
                await loadSession()
                setToast(`${created.buildingName} est prêt`)
                go(spacePath(homeFor(created.role).slice(1), created.buildingSlug))
              }}
            />
          )
          : <NoAccessView email={data.user.email} onLogout={onLogout} onRetry={loadSession} />}
        <Toast message={toast} />
      </>
    )
  }

  return (
    <>
      <MemberRoutes route={route} session={data} onLogout={onLogout} setToast={setToast} reloadSession={loadSession} />
      <Toast message={toast} />
    </>
  )
}

/* ------------------------------------------------------------------ *
 * Espaces authentifiés.
 * ------------------------------------------------------------------ */

function MemberRoutes({ route, session, onLogout, setToast, reloadSession }) {
  const memberships = session.memberships
  const requested = route.params.get('building')
  const membership = useMemo(
    () => memberships.find(m => m.buildingSlug === requested) ?? memberships[0],
    [memberships, requested],
  )
  const slug = membership.buildingSlug

  const [workspace, setWorkspace] = useState({ status: 'loading', data: null, error: null })

  const load = useCallback(async () => {
    setWorkspace(w => ({ ...w, status: w.data ? 'refreshing' : 'loading' }))
    try {
      const data = await api.workspace(slug)
      setWorkspace({ status: 'ready', data, error: null })
    } catch (error) {
      setWorkspace({ status: 'error', data: null, error: error.message })
    }
  }, [slug])

  useEffect(() => { load() }, [load])

  /**
   * Mutations. Chacune recharge l'espace de travail : le serveur reste seul
   * juge de ce que le porteur a le droit de voir après le changement.
   */
  const actions = useMemo(() => ({
    createTicket: async payload => {
      const ticket = await api.createTicket(slug, payload)
      await load()
      return ticket
    },
    updateTicketStatus: async (reference, status) => {
      const ticket = await api.updateTicketStatus(slug, reference, status)
      await load()
      return ticket
    },
    updateTicket: async (reference, status, note) => {
      const ticket = await api.updateTicketStatus(slug, reference, status, note)
      await load()
      return ticket
    },
    publishAnnouncement: async payload => { await api.publishAnnouncement(slug, payload); await load() },
    deleteAnnouncement: async id => { await api.deleteAnnouncement(slug, id); await load() },
    createEvent: async payload => { await api.createEvent(slug, payload); await load() },
    deleteEvent: async id => { await api.deleteEvent(slug, id); await load() },
    updateBuilding: async payload => { await api.updateBuilding(slug, payload); await load(); await reloadSession() },
    uploadDocument: async payload => { await api.uploadDocument(slug, payload); await load() },
    replaceDocumentFile: async (id, file) => { await api.replaceDocumentFile(slug, id, file); await load() },
    updateDocument: async (id, payload) => { await api.updateDocument(slug, id, payload); await load() },
    deleteDocument: async id => { await api.deleteDocument(slug, id); await load() },
    documentUrl: (id, options) => api.documentUrl(slug, id, options),
    listContractorLinks: reference => api.listContractorLinks(slug, reference),
    createContractorLink: (reference, payload) => api.createContractorLink(slug, reference, payload),
    revokeContractorLink: id => api.revokeContractorLink(slug, id),
    refresh: async () => { await load(); await reloadSession() },
    listTerminals: () => api.listTerminals(slug),
    createTerminal: payload => api.createTerminal(slug, payload),
    setTerminalReporting: (id, canReport) => api.setTerminalReporting(slug, id, canReport),
    revokeTerminal: id => api.revokeTerminal(slug, id),
    listMembers: () => api.listMembers(slug),
    inviteMember: payload => api.inviteMember(slug, payload),
    resendMemberInvite: id => api.resendMemberInvite(slug, id),
    retryPendingInvite: pendingId => api.retryPendingInvite(slug, pendingId),
    cancelPendingInvite: pendingId => api.cancelPendingInvite(slug, pendingId),
    updateMember: (id, payload) => api.updateMember(slug, id, payload),
    removeMember: id => api.removeMember(slug, id),
  }), [slug, load, reloadSession])

  const nav = useMemo(() => ({
    slug,
    memberships,
    switchBuilding: (nextSlug, space) => go(spacePath(space, nextSlug)),
    goSpace: space => go(spacePath(space, slug)),
  }), [slug, memberships])

  if (workspace.status === 'loading') return <Spinner label="Chargement de l'immeuble…" />
  if (workspace.status === 'error') {
    return <ErrorPanel title="Immeuble inaccessible" message={workspace.error} onRetry={load} />
  }

  const data = workspace.data
  const isManager = data.capabilities.includes('tickets:update')
  // Une racine sans espace explicite mène à l'espace correspondant au rôle
  // réellement accordé sur cet immeuble.
  const wants = route.path === 'syndic' || (route.path !== 'resident' && isManager)
    ? 'syndic'
    : 'resident'

  // Garde de route : la capacité renvoyée par le serveur décide, pas l'URL.
  if (wants === 'syndic' && !isManager) {
    return (
      <ErrorPanel
        title="Espace réservé au gestionnaire"
        message="Votre rôle sur cet immeuble ne permet pas d'accéder à l'espace syndic."
        retryLabel="Aller à mon espace"
        onRetry={() => go(spacePath('resident', slug))}
      />
    )
  }

  if (wants === 'syndic') {
    return (
      <SyndicView
        data={data} session={session} actions={actions} nav={nav}
        onLogout={onLogout} setToast={setToast}
      />
    )
  }

  return (
    <ResidentView
      data={data} session={session} setToast={setToast} onLogout={onLogout}
      onReport={actions.createTicket} actions={actions} nav={nav} isManager={isManager}
    />
  )
}

/* ------------------------------------------------------------------ *
 * Écran des communs.
 * ------------------------------------------------------------------ */

/**
 * Mode tablette. Le jeton arrive une seule fois par l'URL d'enrôlement
 * (`#/display?token=…`), est stocké sur l'appareil, puis retiré de l'URL pour
 * ne pas rester lisible à l'écran ni dans l'historique.
 */
function TerminalRoute({ route, setToast }) {
  const urlToken = route.params.get('token')
  const [state, setState] = useState({ status: 'loading', data: null, error: null })

  useEffect(() => {
    if (urlToken) {
      terminalToken.save(urlToken)
      history.replaceState(null, '', `${location.pathname}#/display`)
    }
  }, [urlToken])

  const load = useCallback(async () => {
    if (!terminalToken.read()) {
      setState({ status: 'enroll', data: null, error: null })
      return
    }
    try {
      const data = await api.display()
      setState({ status: 'ready', data, error: null })
    } catch (error) {
      // Un jeton révoqué ou invalide est effacé : la tablette redemande un
      // enrôlement plutôt que de boucler sur une erreur.
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        terminalToken.clear()
        setState({ status: 'enroll', data: null, error: error.message })
        return
      }
      setState({ status: 'error', data: null, error: error.message })
    }
  }, [])

  useEffect(() => { load() }, [load, urlToken])

  if (state.status === 'loading') return <Spinner label="Connexion de l'écran…" />

  if (state.status === 'enroll') {
    return (
      <TerminalEnrollView
        error={state.error}
        onSubmit={token => {
          terminalToken.save(token)
          setState({ status: 'loading', data: null, error: null })
          load()
        }}
      />
    )
  }

  if (state.status === 'error') {
    return <ErrorPanel title="Écran hors ligne" message={state.error} onRetry={load} />
  }

  return (
    <DisplayView
      data={state.data}
      onRefresh={load}
      setToast={setToast}
      onReport={async payload => {
        const ticket = await api.reportFromTerminal(payload)
        await load()
        return ticket
      }}
    />
  )
}
