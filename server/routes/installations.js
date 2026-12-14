import crypto from 'node:crypto'
import { Router } from 'express'
import { db } from '../database.js'
import { authenticateInstallation } from '../middleware/auth.js'
import { packageStorage } from '../storage/packageStorage.js'

export const installationsRouter = Router()

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex')
}

installationsRouter.post('/register', (_request, response) => {
  const installationId = crypto.randomUUID()
  const token = crypto.randomBytes(32).toString('base64url')
  const now = new Date().toISOString()

  db.prepare(`
    INSERT INTO installations (id, token_hash, created_at, last_seen_at)
    VALUES (?, ?, ?, ?)
  `).run(installationId, sha256(token), now, now)

  response.status(201).json({ installationId, token })
})

installationsRouter.post('/revoke', authenticateInstallation, (request, response) => {
  const now = new Date().toISOString()
  db.prepare(`
    UPDATE installations
    SET revoked_at = ?, last_seen_at = ?
    WHERE id = ?
  `).run(now, now, request.installation.id)

  db.prepare(`
    UPDATE shares
    SET status = 'revoked', revoked_at = COALESCE(revoked_at, ?)
    WHERE installation_id = ? AND status != 'revoked'
  `).run(now, request.installation.id)

  const activeShares = db.prepare(`
    SELECT storage_key
    FROM shares
    WHERE installation_id = ? AND revoked_at = ?
  `).all(request.installation.id, now)

  activeShares.forEach((share) => {
    packageStorage.delete(share.storage_key)
  })

  response.json({ installationId: request.installation.id, revokedAt: now })
})
