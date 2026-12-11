import React, { useState } from 'react'
import { refreshSession, updateUser } from '@netlify/identity'
import { Download, KeyRound, UserRound, X } from 'lucide-react'
import { api } from './api.js'
import { Modal } from './views.jsx'
import { LegalLinks } from './legal.jsx'

/**
 * « Mon compte » : nom affiché, mot de passe et export des données personnelles
 * (droit d'accès et de portabilité RGPD). Le mot de passe est envoyé
 * directement à Netlify Identity, jamais à nos fonctions.
 */
export function AccountModal({ session, onClose, onUpdated, setToast }) {
  const [fullName, setFullName] = useState(session.user.fullName || '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (action, done) => {
    if (busy) return
    setBusy(true)
    try {
      await action()
      await refreshSession().catch(() => null)
      setToast(done)
      await onUpdated?.()
    } catch (error) {
      setToast(error?.message || 'La mise à jour a échoué')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal onClose={onClose} className="modal-card compose" labelledBy="account-title">
      <div className="modal-head">
        <div><span className="overline">{session.user.email}</span><h2 id="account-title">Mon compte</h2></div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer"><X /></button>
      </div>

      <form
        className="account-block"
        onSubmit={e => {
          e.preventDefault()
          if (fullName.trim()) run(() => updateUser({ data: { full_name: fullName.trim() } }), 'Nom mis à jour')
        }}
      >
        <h3><UserRound size={17} /> Profil</h3>
        <label>Nom affiché<input value={fullName} onChange={e => setFullName(e.target.value)} maxLength={120} autoComplete="name" required /></label>
        <button className="secondary-btn" disabled={busy}>Enregistrer</button>
      </form>

      <form
        className="account-block"
        onSubmit={e => {
          e.preventDefault()
          if (password.length < 8) return setToast('Le mot de passe doit contenir au moins 8 caractères.')
          if (password !== confirm) return setToast('Les deux mots de passe ne correspondent pas.')
          run(async () => { await updateUser({ password }); setPassword(''); setConfirm('') }, 'Mot de passe modifié')
        }}
      >
        <h3><KeyRound size={17} /> Mot de passe</h3>
        <div className="field-row">
          <label>Nouveau<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} autoComplete="new-password" required /></label>
          <label>Confirmation<input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} minLength={8} autoComplete="new-password" required /></label>
        </div>
        <button className="secondary-btn" disabled={busy}>Changer le mot de passe</button>
      </form>

      <div className="account-block">
        <h3><Download size={17} /> Mes données</h3>
        <p className="muted-p">
          Téléchargez toutes les données personnelles liées à votre compte (format JSON). Pour supprimer votre
          compte, adressez-vous à votre syndic : il retirera votre accès et vos données seront effacées
          selon la politique de confidentialité.
        </p>
        <a className="secondary-btn" href={api.exportMyDataUrl} download>Télécharger mes données</a>
      </div>

      <LegalLinks />
    </Modal>
  )
}
