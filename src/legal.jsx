import React from 'react'
import { ArrowLeft } from 'lucide-react'
import { Logo } from './views.jsx'

/**
 * Pages légales publiques.
 *
 * MODÈLES À COMPLÉTER : chaque champ entre crochets doit être remplacé par
 * l'éditeur de la plateforme avant l'ouverture au public. Les valeurs sont
 * centralisées dans `LEGAL` pour n'avoir qu'un seul endroit à modifier.
 */
export const LEGAL = {
  publisher: '[Nom de la société éditrice]',
  legalForm: '[Forme juridique, ex. SRL]',
  address: '[Adresse du siège social]',
  companyNumber: '[Numéro BCE / TVA]',
  email: '[adresse e-mail de contact]',
  dpoEmail: '[adresse e-mail dédiée à la protection des données]',
  director: '[Nom du responsable de la publication]',
  updatedOn: '[date de dernière mise à jour]',
  jurisdiction: '[Tribunaux de l\'arrondissement judiciaire de …]',
}

const LEGAL_PAGES = [
  ['privacy', 'Confidentialité'],
  ['terms', 'Conditions d\'utilisation'],
  ['notice', 'Mentions légales'],
]

export function LegalLinks({ className = 'legal-links' }) {
  return (
    <nav className={className} aria-label="Informations légales">
      {LEGAL_PAGES.map(([key, label]) => <a key={key} href={`#/legal/${key}`}>{label}</a>)}
    </nav>
  )
}

const Fill = ({ children }) => <mark className="legal-fill">{children}</mark>

function Privacy() {
  return (
    <>
      <h1>Politique de confidentialité</h1>
      <p className="subtle">Dernière mise à jour : <Fill>{LEGAL.updatedOn}</Fill></p>

      <h2>1. Qui traite vos données ?</h2>
      <p>
        CoproLink est une plateforme mise à disposition par <Fill>{LEGAL.publisher}</Fill>,{' '}
        <Fill>{LEGAL.address}</Fill>, <Fill>{LEGAL.companyNumber}</Fill>.
      </p>
      <p>
        Pour les données propres à une copropriété (signalements, situation financière d'un lot, documents,
        liste des copropriétaires), le <strong>responsable du traitement</strong> est l'association des
        copropriétaires (ACP), représentée par son syndic. L'éditeur de CoproLink agit en qualité de
        <strong> sous-traitant</strong> au sens de l'article 28 du RGPD, sur instruction du syndic, dans le
        cadre d'un contrat de sous-traitance.
      </p>

      <h2>2. Quelles données ?</h2>
      <ul>
        <li><strong>Compte</strong> : adresse e-mail, nom, mot de passe (haché, jamais lisible), dates de connexion.</li>
        <li><strong>Appartenance</strong> : immeuble, rôle, lot, quotité, appel de fonds et solde enregistrés par le syndic.</li>
        <li><strong>Signalements</strong> : catégorie, lieu, description, statut et historique des interventions.</li>
        <li><strong>Journal d'activité</strong> : actions effectuées sur la plateforme (qui, quoi, quand), conservé pour la mémoire de l'immeuble.</li>
        <li><strong>Documents</strong> déposés par le syndic.</li>
      </ul>
      <p>
        L'écran installé dans les communs n'affiche <strong>aucune donnée nominative</strong> : ni nom, ni lot,
        ni solde, ni description libre saisie par un occupant. Un prestataire disposant d'un lien d'intervention
        ne voit que la fiche technique de l'intervention qui lui est confiée.
      </p>

      <h2>3. Pourquoi et sur quelle base ?</h2>
      <ul>
        <li>Gestion de la copropriété et suivi des interventions : exécution du mandat du syndic et obligations légales de l'ACP (art. 6.1.b et 6.1.c RGPD).</li>
        <li>Sécurité de la plateforme et traçabilité : intérêt légitime (art. 6.1.f RGPD).</li>
      </ul>
      <p>Aucune donnée n'est vendue, ni utilisée à des fins publicitaires ou de profilage.</p>

      <h2>4. Durées de conservation</h2>
      <ul>
        <li>Compte et appartenance : tant que vous êtes membre de l'immeuble, puis supprimés sur demande ou au plus tard <Fill>[durée, ex. 12 mois]</Fill> après le retrait de l'accès.</li>
        <li>Signalements, historique et journal d'activité : durée de vie de la copropriété, ces éléments constituant sa mémoire technique, sauf instruction contraire du syndic.</li>
        <li>Documents : selon les règles de conservation fixées par le syndic et la loi.</li>
      </ul>

      <h2>5. Destinataires et hébergement</h2>
      <p>
        Les données sont accessibles au syndic et, selon leur rôle, aux membres du conseil de copropriété.
        La plateforme est hébergée par Netlify, Inc. (hébergement, base de données, authentification).
        Les transferts éventuels hors de l'Espace économique européen sont encadrés par les clauses
        contractuelles types de la Commission européenne et/ou le Data Privacy Framework.
      </p>

      <h2>6. Cookies et stockage local</h2>
      <p>
        CoproLink n'utilise <strong>aucun cookie publicitaire ni de mesure d'audience</strong>. Seuls sont
        utilisés : le cookie de session d'authentification (strictement nécessaire), et, sur les tablettes des
        communs, un jeton d'appareil conservé localement. Aucun consentement n'est requis pour ces éléments
        strictement nécessaires. Les polices de caractères sont servies depuis la plateforme elle-même.
      </p>

      <h2>7. Vos droits</h2>
      <p>
        Vous disposez des droits d'accès, de rectification, d'effacement, de limitation, d'opposition et de
        portabilité. Depuis votre espace, le menu <em>Mon compte</em> permet de modifier votre nom, votre mot de
        passe et de <strong>télécharger l'ensemble de vos données</strong>. Pour toute autre demande, contactez
        votre syndic ou <Fill>{LEGAL.dpoEmail}</Fill>.
      </p>
      <p>
        Vous pouvez introduire une réclamation auprès de l'Autorité de protection des données
        (Rue de la Presse 35, 1000 Bruxelles — www.autoriteprotectiondonnees.be).
      </p>

      <h2>8. Sécurité</h2>
      <p>
        Les échanges sont chiffrés (HTTPS). Les droits sont vérifiés côté serveur à chaque requête, les jetons
        d'appareil et de prestataire ne sont stockés que sous forme hachée et sont révocables à tout moment.
      </p>
    </>
  )
}

function Terms() {
  return (
    <>
      <h1>Conditions d'utilisation</h1>
      <p className="subtle">Dernière mise à jour : <Fill>{LEGAL.updatedOn}</Fill></p>

      <h2>1. Objet</h2>
      <p>
        Les présentes conditions encadrent l'utilisation de CoproLink, plateforme de communication et de suivi
        des interventions pour copropriétés, éditée par <Fill>{LEGAL.publisher}</Fill>.
      </p>

      <h2>2. Accès</h2>
      <p>
        L'accès est réservé aux personnes invitées par le syndic d'un immeuble. Chaque compte est personnel :
        vous êtes responsable de la confidentialité de votre mot de passe. Le syndic peut modifier ou retirer un
        accès à tout moment.
      </p>

      <h2>3. Usage attendu</h2>
      <ul>
        <li>Les signalements doivent être sincères et concerner l'immeuble.</li>
        <li>Il est interdit de publier des propos injurieux, diffamatoires ou des données personnelles de tiers dans les champs libres.</li>
        <li>CoproLink ne remplace pas les services d'urgence : en cas de danger, appelez le 112 ou le numéro d'urgence de l'immeuble.</li>
      </ul>

      <h2>4. Rôle de la plateforme</h2>
      <p>
        CoproLink est un outil de communication. Les décisions de gestion, les montants financiers et les
        documents publiés restent sous la responsabilité du syndic et de l'ACP. Les informations financières
        affichées sont indicatives ; seuls les décomptes officiels du syndic font foi.
      </p>

      <h2>5. Disponibilité</h2>
      <p>
        L'éditeur met en œuvre des moyens raisonnables pour assurer la disponibilité du service, sans garantie
        d'absence d'interruption, notamment pour maintenance.
      </p>

      <h2>6. Données personnelles</h2>
      <p>Voir la <a href="#/legal/privacy">politique de confidentialité</a>.</p>

      <h2>7. Droit applicable</h2>
      <p>Droit belge. Compétence : <Fill>{LEGAL.jurisdiction}</Fill>.</p>

      <h2>8. Contact</h2>
      <p><Fill>{LEGAL.email}</Fill></p>
    </>
  )
}

function Notice() {
  return (
    <>
      <h1>Mentions légales</h1>
      <h2>Éditeur</h2>
      <p>
        <Fill>{LEGAL.publisher}</Fill>, <Fill>{LEGAL.legalForm}</Fill><br />
        Siège : <Fill>{LEGAL.address}</Fill><br />
        BCE / TVA : <Fill>{LEGAL.companyNumber}</Fill><br />
        Contact : <Fill>{LEGAL.email}</Fill><br />
        Responsable de la publication : <Fill>{LEGAL.director}</Fill>
      </p>
      <h2>Hébergement</h2>
      <p>Netlify, Inc. — 101 2nd Street, Suite 400, San Francisco, CA 94105, États-Unis — www.netlify.com</p>
      <h2>Propriété intellectuelle</h2>
      <p>
        La plateforme, son code et sa présentation sont protégés. Les contenus publiés par un syndic
        (communications, documents) restent la propriété de l'ACP concernée.
      </p>
    </>
  )
}

export function LegalView({ page }) {
  const Content = page === 'terms' ? Terms : page === 'notice' ? Notice : Privacy
  return (
    <main className="legal-shell">
      <header className="legal-top">
        <Logo />
        <button className="ghost-btn" onClick={() => (history.length > 1 ? history.back() : (location.hash = '/'))}>
          <ArrowLeft size={16} /> Retour
        </button>
      </header>
      <LegalLinks className="legal-tabs" />
      <article className="legal-body">
        <Content />
      </article>
    </main>
  )
}
