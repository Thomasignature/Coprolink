import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Politique de sécurité du contenu, ajoutée uniquement au build de production :
 * le serveur de développement injecte des scripts en ligne (rechargement à
 * chaud) qu'elle bloquerait.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob:",
  "frame-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const cspPlugin = {
  name: 'coprolink-csp',
  apply: 'build',
  transformIndexHtml: html =>
    html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
}

export default defineConfig({
  plugins: [react(), cspPlugin],
})
