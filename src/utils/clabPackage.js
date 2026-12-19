export const CLAB_FORMAT = 'contrilab.experiment'
export const CLAB_FORMAT_VERSION = 1

export function createClabPackage({ practical, workingRecord = null, source = 'local' }) {
  const revision = Number(practical?.revision?.number || practical?.version || 1)
  const now = new Date().toISOString()

  return {
    format: CLAB_FORMAT,
    formatVersion: CLAB_FORMAT_VERSION,
    kind: 'experiment-package',
    exportedAt: now,
    source,
    experiment: {
      stableId: practical.id,
      revision: {
        number: revision,
        updatedAt: practical.updatedAt || practical.session?.updatedAt || now,
        status: practical.status || 'draft',
      },
      globalTemplateId: practical.globalTemplateId || null,
      template: practical.templateSnapshot || null,
      prepared: { ...practical, revision: { number: revision, updatedAt: practical.updatedAt || now } },
      working: workingRecord ? {
        ...workingRecord,
        practicalId: practical.id,
        experimentRevision: revision,
        updatedAt: workingRecord.updatedAt || now,
      } : null,
    },
  }
}

export function validateClabPackage(value) {
  if (!value || typeof value !== 'object') throw new Error('This is not a valid .clab package.')
  if (value.format !== CLAB_FORMAT) throw new Error('Unsupported ContriLab package format.')
  if (value.formatVersion !== CLAB_FORMAT_VERSION) throw new Error(`Unsupported .clab format version: ${value.formatVersion}.`)
  if (!value.experiment?.stableId || !value.experiment?.prepared) throw new Error('The .clab package is missing experiment metadata.')
  if (!value.experiment.prepared.id) throw new Error('The prepared experiment is missing a stable identifier.')
  return value
}

export async function readClabFile(file) {
  if (!file.name.toLowerCase().endsWith('.clab')) throw new Error('Choose a file with the .clab extension.')
  const text = await file.text()
  let value
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('The .clab package is not valid JSON.')
  }
  return validateClabPackage(value)
}

export function clabFileName(practical) {
  const name = (practical.title || 'experiment')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${name || 'experiment'}.clab`
}

export function createClabBlob(packageData) {
  return new Blob([JSON.stringify(packageData, null, 2)], {
    type: 'application/vnd.contriblab.clab+json',
  })
}

export function downloadClabPackage(packageData, practical) {
  const url = URL.createObjectURL(createClabBlob(packageData))
  const link = document.createElement('a')
  link.href = url
  link.download = clabFileName(practical)
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export async function shareClabPackage(packageData, practical) {
  const blob = createClabBlob(packageData)
  const file = new File([blob], clabFileName(practical), { type: blob.type })

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      title: practical.title,
      text: 'ContriLab experiment package',
      files: [file],
    })
    return 'shared'
  }

  downloadClabPackage(packageData, practical)
  return 'downloaded'
}
