const TERMINAL_TOKEN_KEY = 'coprolink-terminal-token'

/**
 * Jeton de terminal.
 *
 * Il est conservé dans le localStorage de la tablette uniquement, jamais dans un
 * cookie : il ne doit accompagner que les appels du mode écran, et jamais une
 * requête faite depuis une session copropriétaire ou syndic.
 */
export const terminalToken = {
  read: () => {
    try { return localStorage.getItem(TERMINAL_TOKEN_KEY) } catch { return null }
  },
  save: token => {
    try { localStorage.setItem(TERMINAL_TOKEN_KEY, token) } catch { /* stockage indisponible */ }
  },
  clear: () => {
    try { localStorage.removeItem(TERMINAL_TOKEN_KEY) } catch { /* stockage indisponible */ }
  },
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/**
 * `terminal: true` ajoute l'en-tête de jeton de terminal. Les appels des espaces
 * authentifiés s'appuient sur le cookie `nf_jwt` posé par Netlify Identity.
 */
async function request(path, { method = 'GET', body, form, terminal = false, extraHeaders } = {}) {
  const headers = { ...extraHeaders }
  if (body !== undefined) headers['content-type'] = 'application/json'

  if (terminal) {
    const token = terminalToken.read()
    if (!token) throw new ApiError(401, 'Aucun jeton de terminal enregistré sur cet appareil')
    headers['x-terminal-token'] = token
  }

  const response = await fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
  })

  if (response.status === 204) return null

  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(response.status, payload?.error || messageForStatus(response.status))
  }
  return payload
}

const messageForStatus = status => {
  if (status === 413) return 'Fichier ou requête trop volumineux.'
  if (status === 429) return 'Trop de demandes. Réessayez dans quelques minutes.'
  if (status >= 500) return 'Le service est momentanément indisponible. Réessayez dans un instant.'
  return `Erreur ${status}`
}

/** Construit un FormData de dépôt de document. */
const documentForm = ({ file, name, access }) => {
  const form = new FormData()
  form.append('file', file)
  if (name !== undefined) form.append('name', name)
  if (access !== undefined) form.append('access', access)
  return form
}

/**
 * Récupère un fichier protégé par un en-tête (terminal) sous forme d'URL locale,
 * car une simple balise <a> ne peut pas porter d'en-tête.
 */
const fetchAsObjectUrl = async (path, headers) => {
  const response = await fetch(path, { headers, credentials: 'same-origin' })
  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    throw new ApiError(response.status, payload?.error || messageForStatus(response.status))
  }
  const blob = await response.blob()
  return { url: URL.createObjectURL(blob), type: blob.type }
}

const CONTRACTOR_HEADER = 'x-contractor-token'


const buildingQuery = slug => (slug ? `?building=${encodeURIComponent(slug)}` : '')

export const api = {
  session: () => request('/api/session'),
  terminalSession: () => request('/api/session', { terminal: true }),

  workspace: slug => request(`/api/workspace${buildingQuery(slug)}`),
  display: () => request('/api/display', { terminal: true }),

  createTicket: (slug, data) =>
    request(`/api/tickets${buildingQuery(slug)}`, { method: 'POST', body: data }),
  reportFromTerminal: data =>
    request('/api/tickets', { method: 'POST', body: data, terminal: true }),
  updateTicketStatus: (slug, reference, status, note = '') =>
    request(`/api/tickets/${encodeURIComponent(reference)}${buildingQuery(slug)}`, {
      method: 'PATCH',
      body: { status, note },
    }),

  publishAnnouncement: (slug, data) =>
    request(`/api/announcements${buildingQuery(slug)}`, { method: 'POST', body: data }),
  deleteAnnouncement: (slug, id) =>
    request(`/api/announcements/${id}${buildingQuery(slug)}`, { method: 'DELETE' }),
  createEvent: (slug, data) =>
    request(`/api/events${buildingQuery(slug)}`, { method: 'POST', body: data }),
  deleteEvent: (slug, id) =>
    request(`/api/events/${id}${buildingQuery(slug)}`, { method: 'DELETE' }),

  updateBuilding: (slug, data) =>
    request(`/api/building${buildingQuery(slug)}`, { method: 'PATCH', body: data }),

  documentUrl: (slug, id, { download = false } = {}) => {
    const params = new URLSearchParams()
    if (slug) params.set('building', slug)
    if (download) params.set('download', '1')
    const q = params.toString()
    return `/api/documents/${id}/file${q ? `?${q}` : ''}`
  },
  openTerminalDocument: id => {
    const token = terminalToken.read()
    return fetchAsObjectUrl(`/api/documents/${id}/file`, token ? { 'x-terminal-token': token } : {})
  },
  uploadDocument: (slug, data) =>
    request(`/api/documents${buildingQuery(slug)}`, { method: 'POST', form: documentForm(data) }),
  replaceDocumentFile: (slug, id, file) =>
    request(`/api/documents/${id}/file${buildingQuery(slug)}`, { method: 'PUT', form: documentForm({ file }) }),
  updateDocument: (slug, id, data) =>
    request(`/api/documents/${id}${buildingQuery(slug)}`, { method: 'PATCH', body: data }),
  deleteDocument: (slug, id) =>
    request(`/api/documents/${id}${buildingQuery(slug)}`, { method: 'DELETE' }),

  listContractorLinks: (slug, reference) =>
    request(`/api/tickets/${encodeURIComponent(reference)}/contractor-links${buildingQuery(slug)}`),
  createContractorLink: (slug, reference, data) =>
    request(`/api/tickets/${encodeURIComponent(reference)}/contractor-links${buildingQuery(slug)}`, { method: 'POST', body: data }),
  revokeContractorLink: (slug, id) =>
    request(`/api/contractor-links/${id}${buildingQuery(slug)}`, { method: 'DELETE' }),

  contractorView: token => request('/api/contractor', { extraHeaders: { [CONTRACTOR_HEADER]: token } }),
  contractorAction: (token, data) =>
    request('/api/contractor', { method: 'POST', body: data, extraHeaders: { [CONTRACTOR_HEADER]: token } }),

  exportMyDataUrl: '/api/me/export',

  listTerminals: slug => request(`/api/terminals${buildingQuery(slug)}`),
  createTerminal: (slug, data) =>
    request(`/api/terminals${buildingQuery(slug)}`, { method: 'POST', body: data }),
  setTerminalReporting: (slug, id, canReport) =>
    request(`/api/terminals/${id}${buildingQuery(slug)}`, { method: 'PATCH', body: { canReport } }),
  revokeTerminal: (slug, id) =>
    request(`/api/terminals/${id}${buildingQuery(slug)}`, { method: 'DELETE' }),

  listMembers: slug => request(`/api/members${buildingQuery(slug)}`),
  /** Crée le compte Identity si besoin, envoie l'invitation et accorde le rôle. */
  inviteMember: (slug, data) =>
    request(`/api/members${buildingQuery(slug)}`, { method: 'POST', body: data }),
  resendMemberInvite: (slug, id) =>
    request(`/api/members/${id}${buildingQuery(slug)}`, { method: 'PATCH', body: { resendInvite: true } }),
  /** Nouvelle tentative de création du compte pour une invitation en attente. */
  retryPendingInvite: (slug, pendingId) =>
    request(`/api/members/pending/${pendingId}${buildingQuery(slug)}`, { method: 'PATCH', body: {} }),
  cancelPendingInvite: (slug, pendingId) =>
    request(`/api/members/pending/${pendingId}${buildingQuery(slug)}`, { method: 'DELETE' }),
  updateMember: (slug, id, data) =>
    request(`/api/members/${id}${buildingQuery(slug)}`, { method: 'PATCH', body: data }),
  removeMember: (slug, id) =>
    request(`/api/members/${id}${buildingQuery(slug)}`, { method: 'DELETE' }),

  setupBuilding: ({ setupToken, ...data }) =>
    request('/api/setup', {
      method: 'POST',
      body: data,
      extraHeaders: setupToken ? { 'x-setup-token': setupToken } : undefined,
    }),
}
