import crypto from 'node:crypto'
import { db } from '../database.js'

export function authenticateInstallation(request, response, next) {
  const header = request.get('authorization') || ''
  const match = /^Bearer (.+)$/i.exec(header)
  if (!match) {
    response.status(401).json({ error: 'Bearer authentication is required.' })
    return
  }

  const tokenHash = crypto.createHash('sha256').update(match[1]).digest('hex')
  const installation = db.prepare(`
    SELECT id, revoked_at
    FROM installations
    WHERE token_hash = ?
  `).get(tokenHash)

  if (!installation || installation.revoked_at) {
    response.status(401).json({ error: 'Installation is invalid or revoked.' })
    return
  }

  db.prepare(`
    UPDATE installations
    SET last_seen_at = ?
    WHERE id = ?
  `).run(new Date().toISOString(), installation.id)

  request.installation = installation
  next()
}
