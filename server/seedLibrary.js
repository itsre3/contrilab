import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import './database.js'
import { db } from './database.js'
import { packageStorage } from './storage/packageStorage.js'
import { validateClabPackage } from '../src/utils/clabPackage.js'

const seedCandidates = [
  {
    stableId: 'chm-acid-base',
    title: 'Acid-Base Titration',
    knownFiles: [
      'c15b4a51-0c18-4c81-a4d2-3ad5b3470e51.clab',
      'cabb67c1-d111-49ec-8a12-a51cd007e85a.clab',
      'f3718689-019a-482c-97aa-c5f9eb4cbaed.clab',
    ],
  },
  {
    stableId: 'mcb-gram-staining',
    title: 'Gram Staining',
    knownFiles: [
      'd40d5f70-d327-4dbc-a875-b0e3b1cfd6d9.clab',
      'd40d5f70-d327-4dbc-a875-b8b363442486.clab',
      'd462d47e-2286-41b0-856b-ccfcd02e072e.clab',
    ],
  },
]

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex')
}

function getPackagePath(filename) {
  const candidate = path.join('server/storage/packages/packages', filename)
  return fs.existsSync(candidate) ? candidate : null
}

const now = new Date().toISOString()

for (const seed of seedCandidates) {
  let packagePath = null
  let filename = null

  for (const candidate of seed.knownFiles) {
    const found = getPackagePath(candidate)
    if (found) {
      packagePath = found
      filename = candidate
      break
    }
  }

  if (!packagePath) {
    console.log(`Missing original package: ${seed.title}`)
    continue
  }

  let packageData
  try {
    packageData = validateClabPackage(JSON.parse(fs.readFileSync(packagePath, 'utf8')))
  } catch (error) {
    console.log(`Invalid original package for ${seed.title}: ${error.message}`)
    continue
  }

  const stableId = packageData.experiment.stableId
  const prepared = packageData.experiment.prepared
  const preparedId = prepared.id
  const title = prepared.title
  const revision = Number(packageData.experiment.revision?.number || prepared.version || 1)

  if (stableId !== seed.stableId || preparedId !== stableId || title !== seed.title) {
    console.log(`Package identity mismatch: ${seed.title}`)
    continue
  }

  const content = fs.readFileSync(packagePath)
  const hash = sha256(content)
  const storageKey = `packages/${filename}`

  if (!packageStorage.exists(storageKey)) packageStorage.save(storageKey, content)

  const existing = db.prepare('SELECT id FROM practicals WHERE id = ?').get(stableId)
  if (!existing) {
    db.prepare(`
      INSERT INTO practicals (
        id, title, description, code, department, duration, academic_session,
        version, status, origin_installation_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published', NULL, ?, ?)
    `).run(
      stableId,
      title,
      prepared.description || '',
      prepared.code || '',
      prepared.department || '',
      prepared.duration || '',
      prepared.academicSession || '',
      revision,
      now,
      now,
    )
  } else {
    db.prepare(`
      UPDATE practicals
      SET title = ?, description = ?, code = ?, department = ?, duration = ?,
          academic_session = ?, version = ?, status = 'published', updated_at = ?
      WHERE id = ?
    `).run(
      title,
      prepared.description || '',
      prepared.code || '',
      prepared.department || '',
      prepared.duration || '',
      prepared.academicSession || '',
      revision,
      now,
      stableId,
    )
  }

  const existingVersion = db.prepare(`
    SELECT id FROM practical_package_versions
    WHERE practical_id = ? AND sha256 = ?
  `).get(stableId, hash)

  if (!existingVersion) {
    db.prepare(`
      INSERT INTO practical_package_versions (
        id, practical_id, revision, sha256, storage_key, file_size,
        title, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?)
    `).run(
      crypto.randomUUID(),
      stableId,
      revision,
      hash,
      storageKey,
      content.length,
      title,
      now,
    )
  }

  console.log(`Seeded: ${title} (${stableId})`)
}

const existingShares = db.prepare(`
  SELECT s.id, s.installation_id, s.storage_key, s.status, s.package_version_id
  FROM shares s
  WHERE s.package_version_id IS NULL
`).all()

for (const share of existingShares) {
  if (!share.storage_key || !packageStorage.exists(share.storage_key)) continue
  try {
    const content = packageStorage.retrieve(share.storage_key)
    const packageData = validateClabPackage(JSON.parse(content.toString('utf8')))
    const stableId = packageData.experiment.stableId
    const prepared = packageData.experiment.prepared
    if (!stableId || prepared.id !== stableId || !prepared.title) continue

    const revision = Number(packageData.experiment.revision?.number || prepared.version || 1)
    const hash = sha256(content)
    let practical = db.prepare('SELECT id FROM practicals WHERE id = ?').get(stableId)
    if (!practical) {
      db.prepare(`
        INSERT INTO practicals (
          id, title, description, code, department, duration, academic_session,
          version, status, origin_installation_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?)
      `).run(
        stableId,
        prepared.title,
        prepared.description || '',
        prepared.code || '',
        prepared.department || '',
        prepared.duration || '',
        prepared.academicSession || '',
        revision,
        share.installation_id,
        now,
        now,
      )
    }

    let version = db.prepare(`
      SELECT id FROM practical_package_versions
      WHERE practical_id = ? AND sha256 = ?
    `).get(stableId, hash)
    if (!version) {
      const versionId = crypto.randomUUID()
      db.prepare(`
        INSERT INTO practical_package_versions (
          id, practical_id, revision, sha256, storage_key, file_size,
          title, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?)
      `).run(
        versionId,
        stableId,
        revision,
        hash,
        share.storage_key,
        content.length,
        prepared.title,
        now,
      )
      version = { id: versionId }
    }

    db.prepare(`
      UPDATE shares
      SET package_version_id = ?, stable_id = ?, title = ?, description = ?,
          code = ?, department = ?, duration = ?, academic_session = ?,
          version = ?, practical_status = 'published', sha256 = ?, file_size = ?
      WHERE id = ?
    `).run(
      version.id,
      stableId,
      prepared.title,
      prepared.description || '',
      prepared.code || '',
      prepared.department || '',
      prepared.duration || '',
      prepared.academicSession || '',
      revision,
      hash,
      content.length,
      share.id,
    )
  } catch {
    continue
  }
}

console.log('Missing original package: Ohm’s Law and Resistance Measurements')
db.close()
