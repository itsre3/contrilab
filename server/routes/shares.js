import crypto from 'node:crypto'
import express from 'express'
import { Router } from 'express'
import { db } from '../database.js'
import { config } from '../config.js'
import { authenticateInstallation } from '../middleware/auth.js'
import { packageStorage } from '../storage/packageStorage.js'
import { validateClabPackage } from '../../src/utils/clabPackage.js'

export const sharesRouter = Router()

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex')
}

function publicShare(row) {
  return {
    id: row.id,
    filename: row.filename,
    fileSize: row.file_size,
    status: row.status,
    createdAt: row.created_at,
    confirmedAt: row.confirmed_at,
  }
}

function shareUrl(request, shareId) {
  if (config.publicBaseUrl) return `${config.publicBaseUrl.replace(/\/$/, '')}/practical/${shareId}`
  return `${request.protocol}://${request.get('host')}/practical/${shareId}`
}

sharesRouter.post('/', express.json({ limit: '25kb' }), authenticateInstallation, (request, response) => {
  const filename = typeof request.body?.filename === 'string'
    ? request.body.filename.trim().replace(/[\0\r\n"]/g, '')
    : ''
  const safeFilename = filename ? filename.slice(0, 255) : 'experiment.clab'

  if (!safeFilename.toLowerCase().endsWith('.clab')) {
    response.status(400).json({ error: 'A .clab filename is required.' })
    return
  }

  const shareId = crypto.randomBytes(9).toString('base64url')
  const storageKey = `packages/${crypto.randomUUID()}.clab`
  const now = new Date().toISOString()

  db.prepare(`
    INSERT INTO shares (
      id, installation_id, filename, storage_key, status, created_at
    ) VALUES (?, ?, ?, ?, 'pending', ?)
  `).run(shareId, request.installation.id, safeFilename, storageKey, now)

  response.status(201).json({
    id: shareId,
    shareUrl: shareUrl(request, shareId),
  })
})

sharesRouter.post('/:id/upload',
  express.raw({
    type: () => true,
    limit: config.maxPackageBytes,
  }),
  authenticateInstallation,
  (request, response) => {
    if (!Buffer.isBuffer(request.body) || request.body.length === 0) {
      response.status(400).json({ error: 'The .clab package file is required.' })
      return
    }
    if (request.body.length > config.maxPackageBytes) {
      response.status(413).json({ error: 'The package exceeds the upload size limit.' })
      return
    }

    let packageData
    try {
      packageData = JSON.parse(request.body.toString('utf8'))
      validateClabPackage(packageData)
    } catch (error) {
      response.status(400).json({ error: error.message || 'Invalid .clab package.' })
      return
    }

    const share = db.prepare(`
      SELECT id, installation_id, storage_key, status
      FROM shares
      WHERE id = ?
    `).get(request.params.id)

    if (!share) {
      response.status(404).json({ error: 'Share not found.' })
      return
    }
    if (share.installation_id !== request.installation.id) {
      response.status(403).json({ error: 'You do not own this share.' })
      return
    }
    if (share.status !== 'pending') {
      response.status(409).json({ error: 'This share is no longer pending.' })
      return
    }

    try {
      packageStorage.save(share.storage_key, request.body)
    } catch {
      response.status(500).json({ error: 'The package could not be stored.' })
      return
    }

    db.prepare(`
      UPDATE shares
      SET file_size = ?, sha256 = ?
      WHERE id = ?
    `).run(request.body.length, sha256(request.body), request.params.id)

    response.json({
      id: share.id,
      fileSize: request.body.length,
      sha256: sha256(request.body),
      status: 'uploaded',
    })
  },
)

sharesRouter.post('/:id/confirm',
  express.json({ limit: '25kb' }),
  authenticateInstallation,
  (request, response) => {
    const share = db.prepare(`
      SELECT id, installation_id, storage_key, file_size, sha256, status
      FROM shares
      WHERE id = ?
    `).get(request.params.id)

    if (!share) {
      response.status(404).json({ error: 'Share not found.' })
      return
    }
    if (share.installation_id !== request.installation.id) {
      response.status(403).json({ error: 'You do not own this share.' })
      return
    }
    if (share.status !== 'pending') {
      response.status(409).json({ error: 'This share is no longer pending.' })
      return
    }
    if (!packageStorage.exists(share.storage_key) || !share.sha256 || !share.file_size) {
      response.status(409).json({ error: 'The package upload is incomplete.' })
      return
    }

    const content = packageStorage.retrieve(share.storage_key)
    if (content.length !== share.file_size || sha256(content) !== share.sha256) {
      response.status(409).json({ error: 'The stored package could not be verified.' })
      return
    }

    const now = new Date().toISOString()
    db.prepare(`
      UPDATE shares
      SET status = 'confirmed', confirmed_at = ?
      WHERE id = ?
    `).run(now, share.id)

    response.json({
      id: share.id,
      shareUrl: shareUrl(request, share.id),
      status: 'confirmed',
    })
  },
)

sharesRouter.get('/:id',
  (request, response) => {
    const share = db.prepare(`
      SELECT id, filename, file_size, sha256, status, created_at, confirmed_at, revoked_at
      FROM shares
      WHERE id = ?
    `).get(request.params.id)

    if (!share || share.status !== 'confirmed' || share.revoked_at) {
      response.status(404).json({ error: 'Share not found or unavailable.' })
      return
    }

    response.json(publicShare(share))
  },
)

sharesRouter.get('/:id/download',
  (request, response) => {
    const share = db.prepare(`
      SELECT id, filename, storage_key, file_size, sha256, status, revoked_at
      FROM shares
      WHERE id = ?
    `).get(request.params.id)

    if (!share || share.status !== 'confirmed' || share.revoked_at) {
      response.status(404).json({ error: 'Share not found or unavailable.' })
      return
    }
    if (!packageStorage.exists(share.storage_key)) {
      response.status(404).json({ error: 'Package file not found.' })
      return
    }

    const content = packageStorage.retrieve(share.storage_key)
    if (content.length !== share.file_size || sha256(content) !== share.sha256) {
      response.status(409).json({ error: 'The stored package could not be verified.' })
      return
    }

    response.setHeader('Content-Type', 'application/vnd.contriblab.clab+json')
    response.setHeader('Content-Disposition', `attachment; filename="${share.filename.replaceAll('"', '')}"`)
    response.send(content)
  },
)

sharesRouter.delete('/:id',
  authenticateInstallation,
  (request, response) => {
    const share = db.prepare(`
      SELECT id, installation_id, storage_key, status
      FROM shares
      WHERE id = ?
    `).get(request.params.id)

    if (!share) {
      response.status(404).json({ error: 'Share not found.' })
      return
    }
    if (share.installation_id !== request.installation.id) {
      response.status(403).json({ error: 'You do not own this share.' })
      return
    }
    if (share.status === 'revoked') {
      response.status(409).json({ error: 'Share is already revoked.' })
      return
    }

    const now = new Date().toISOString()
    db.prepare(`
      UPDATE shares
      SET status = 'revoked', revoked_at = ?
      WHERE id = ?
    `).run(now, share.id)

    try {
      packageStorage.delete(share.storage_key)
    } catch {
      response.status(500).json({ error: 'Share was revoked but the package file could not be deleted.' })
      return
    }

    response.json({ id: share.id, status: 'revoked', revokedAt: now })
  },
)
