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

function createShareCode() {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  let code
  do {
    const bytes = crypto.randomBytes(6)
    const suffix = [...bytes].map((byte) => alphabet[byte % alphabet.length]).join('')
    code = `CLAB-${suffix}`
  } while (db.prepare('SELECT 1 FROM shares WHERE id = ? COLLATE NOCASE').get(code))
  return code
}

function isValidShareCode(code) {
  return /^CLAB-[A-Z0-9]{6}$/.test(code) || /^[A-Z0-9_-]{12}$/.test(code)
}

function catalogueMetadata(packageData) {
  const practical = packageData.experiment.prepared
  return {
    stable_id: packageData.experiment.stableId,
    title: practical.title || '',
    description: practical.description || '',
    code: practical.code || '',
    department: practical.department || '',
    duration: practical.duration || '',
    academic_session: practical.academicSession || '',
    version: Number(packageData.experiment.revision?.number || practical.version || 1),
    practical_status: packageData.experiment.revision?.status || practical.status || 'draft',
  }
}

function backfillCatalogueMetadata() {
  const candidates = db.prepare(`
    SELECT id, storage_key
    FROM shares
    WHERE stable_id IS NULL
  `).all()
  const updateMetadata = db.prepare(`
    UPDATE shares
    SET stable_id = ?, title = ?, description = ?, code = ?, department = ?,
        duration = ?, academic_session = ?, version = ?, practical_status = ?
    WHERE id = ?
  `)

  for (const share of candidates) {
    try {
      const packageData = JSON.parse(packageStorage.retrieve(share.storage_key).toString('utf8'))
      validateClabPackage(packageData)
      const metadata = catalogueMetadata(packageData)
      updateMetadata.run(
        metadata.stable_id,
        metadata.title,
        metadata.description,
        metadata.code,
        metadata.department,
        metadata.duration,
        metadata.academic_session,
        metadata.version,
        metadata.practical_status,
        share.id,
      )
    } catch {
      continue
    }
  }
}

backfillCatalogueMetadata()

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

sharesRouter.post('/', express.json({ limit: '25kb' }), authenticateInstallation, (request, response) => {
  const filename = typeof request.body?.filename === 'string'
    ? request.body.filename.trim().replace(/[\0\r\n"]/g, '')
    : ''
  const safeFilename = filename ? filename.slice(0, 255) : 'experiment.clab'

  if (!safeFilename.toLowerCase().endsWith('.clab')) {
    response.status(400).json({ error: 'A .clab filename is required.' })
    return
  }

  const packageHash = request.body?.packageHash
  if (packageHash !== undefined && !/^[a-f0-9]{64}$/i.test(packageHash)) {
    response.status(400).json({ error: 'A valid package hash is required.' })
    return
  }
  if (packageHash) {
    const existing = db.prepare(`
      SELECT id
      FROM shares
      WHERE installation_id = ? AND sha256 = ? AND status = 'confirmed'
        AND revoked_at IS NULL
      ORDER BY confirmed_at DESC
      LIMIT 1
    `).get(request.installation.id, packageHash.toLowerCase())
    if (existing) {
      response.json({ id: existing.id, code: existing.id, status: 'confirmed', reused: true })
      return
    }
  }

  const shareId = createShareCode()
  const storageKey = `packages/${crypto.randomUUID()}.clab`
  const now = new Date().toISOString()

  db.prepare(`
    INSERT INTO shares (
      id, installation_id, filename, storage_key, status, created_at
    ) VALUES (?, ?, ?, ?, 'pending', ?)
  `).run(shareId, request.installation.id, safeFilename, storageKey, now)

  response.status(201).json({
    id: shareId,
  })
})

sharesRouter.get('/contributors', (_request, response) => {
  const contributions = db.prepare(`
    SELECT p.id, p.title, p.code, p.created_at
    FROM practicals p
    WHERE p.origin_installation_id IS NOT NULL
    ORDER BY p.created_at DESC
  `).all()
  const contributorCount = db.prepare(`
    SELECT COUNT(DISTINCT origin_installation_id) AS count
    FROM practicals
    WHERE origin_installation_id IS NOT NULL
  `).get().count
  response.json({
    contributorCount,
    contributions: contributions.map((item) => ({
      practicalId: item.id,
      title: item.title,
      code: item.code,
      createdAt: item.created_at,
    })),
  })
})

sharesRouter.get('/catalogue', (_request, response) => {
  const rows = db.prepare(`
    SELECT p.id, p.title, p.description, p.code, p.department, p.duration,
           p.academic_session, p.version, p.status,
           pv.id AS package_version_id, pv.storage_key, pv.file_size, pv.created_at,
           (SELECT s.id FROM shares s
            WHERE s.package_version_id = pv.id AND s.status = 'confirmed' AND s.revoked_at IS NULL
            ORDER BY s.confirmed_at DESC LIMIT 1) AS share_id
    FROM practicals p
    JOIN practical_package_versions pv ON pv.id = (
      SELECT pv2.id FROM practical_package_versions pv2
      WHERE pv2.practical_id = p.id
      ORDER BY pv2.revision DESC, pv2.created_at DESC LIMIT 1
    )
    WHERE p.status = 'published'
      AND p.title != ''
    ORDER BY p.title COLLATE NOCASE
  `).all()
  const practicals = rows.flatMap((row) => {
    if (!packageStorage.exists(row.storage_key)) return []
    return [{
      id: row.id,
      packageVersionId: row.package_version_id,
      shareId: row.share_id || null,
      filename: `${row.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'experiment'}.clab`,
      title: row.title,
      description: row.description,
      code: row.code,
      department: row.department,
      duration: row.duration,
      academicSession: row.academic_session,
      version: row.version,
      fileSize: row.file_size,
      confirmedAt: row.created_at,
    }]
  })
  response.json({ practicals })
})

sharesRouter.get('/package/:stableId/download', (request, response) => {
  const row = db.prepare(`
    SELECT pv.storage_key, pv.file_size, pv.sha256, p.title
    FROM practicals p
    JOIN practical_package_versions pv ON pv.id = (
      SELECT pv2.id FROM practical_package_versions pv2
      WHERE pv2.practical_id = p.id
      ORDER BY pv2.revision DESC, pv2.created_at DESC LIMIT 1
    )
    WHERE p.id = ? AND p.status = 'published'
  `).get(request.params.stableId)
  if (!row || !packageStorage.exists(row.storage_key)) {
    response.status(404).json({ error: 'Practical package not found.' })
    return
  }
  const content = packageStorage.retrieve(row.storage_key)
  if (content.length !== row.file_size || sha256(content) !== row.sha256) {
    response.status(409).json({ error: 'The stored package could not be verified.' })
    return
  }
  const filename = `${row.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'experiment'}.clab`
  response.setHeader('Content-Type', 'application/vnd.contriblab.clab+json')
  response.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  response.send(content)
})

sharesRouter.get('/code/:code/download', (request, response) => {
  const code = String(request.params.code || '').trim().toUpperCase()
  if (!isValidShareCode(code)) {
    response.status(400).json({ error: 'Enter a valid share code, such as CLAB-7K92PX.' })
    return
  }

  const share = db.prepare(`
    SELECT id, filename, storage_key, file_size, sha256, status, revoked_at
    FROM shares
    WHERE id = ? COLLATE NOCASE
  `).get(code)
  if (!share || share.status !== 'confirmed' || share.revoked_at) {
    response.status(404).json({ error: 'No active practical package was found for this code.' })
    return
  }
  if (!packageStorage.exists(share.storage_key)) {
    response.status(404).json({ error: 'The practical package is unavailable on the server.' })
    return
  }

  const content = packageStorage.retrieve(share.storage_key)
  if (content.length !== share.file_size || sha256(content) !== share.sha256) {
    response.status(409).json({ error: 'The stored practical package could not be verified.' })
    return
  }
  response.setHeader('Content-Type', 'application/vnd.contriblab.clab+json')
  response.setHeader('Content-Disposition', `attachment; filename="${share.filename.replaceAll('"', '')}"`)
  response.send(content)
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
    const metadata = catalogueMetadata(packageData)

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

    const hash = sha256(request.body)
    const stableId = metadata.stable_id
    const preparedId = packageData.experiment.prepared.id
    const title = packageData.experiment.prepared.title
    if (!stableId || preparedId !== stableId || !title) {
      response.status(400).json({ error: 'The package is missing its stable practical identity or title.' })
      return
    }

    const now = new Date().toISOString()
    let practical = db.prepare('SELECT id FROM practicals WHERE id = ?').get(stableId)
    if (!practical) {
      db.prepare(`
        INSERT INTO practicals (
          id, title, description, code, department, duration, academic_session,
          version, status, origin_installation_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        stableId,
        metadata.title,
        metadata.description,
        metadata.code,
        metadata.department,
        metadata.duration,
        metadata.academic_session,
        metadata.version,
        metadata.practical_status,
        request.installation.id,
        now,
        now,
      )
    } else {
      db.prepare(`
        UPDATE practicals
        SET title = ?, description = ?, code = ?, department = ?, duration = ?,
            academic_session = ?, version = ?, status = ?, updated_at = ?
        WHERE id = ?
      `).run(
        metadata.title,
        metadata.description,
        metadata.code,
        metadata.department,
        metadata.duration,
        metadata.academic_session,
        metadata.version,
        metadata.practical_status,
        now,
        stableId,
      )
    }

    let packageVersion = db.prepare(`
      SELECT id, storage_key, file_size, sha256
      FROM practical_package_versions
      WHERE practical_id = ? AND sha256 = ?
    `).get(stableId, hash)

    if (!packageVersion) {
      try {
        packageStorage.save(share.storage_key, request.body)
      } catch {
        response.status(500).json({ error: 'The package could not be stored.' })
        return
      }
      const packageVersionId = crypto.randomUUID()
      db.prepare(`
        INSERT INTO practical_package_versions (
          id, practical_id, revision, sha256, storage_key, file_size, title, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        packageVersionId,
        stableId,
        metadata.version,
        hash,
        share.storage_key,
        request.body.length,
        metadata.title,
        metadata.practical_status,
        now,
      )
      packageVersion = { id: packageVersionId, storage_key: share.storage_key, file_size: request.body.length, sha256: hash }
    } else if (packageStorage.exists(share.storage_key)) {
      packageStorage.delete(share.storage_key)
    }

    db.prepare(`
      UPDATE shares
      SET package_version_id = ?, storage_key = ?, file_size = ?, sha256 = ?, stable_id = ?,
          title = ?, description = ?, code = ?, department = ?, duration = ?,
          academic_session = ?, version = ?, practical_status = ?
      WHERE id = ?
    `).run(
      packageVersion.id,
      packageVersion.storage_key,
      packageVersion.file_size,
      packageVersion.sha256,
      stableId,
      metadata.title,
      metadata.description,
      metadata.code,
      metadata.department,
      metadata.duration,
      metadata.academic_session,
      metadata.version,
      metadata.practical_status,
      request.params.id,
    )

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
      code: share.id,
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

    response.json({ id: share.id, status: 'revoked', revokedAt: now })
  },
)
