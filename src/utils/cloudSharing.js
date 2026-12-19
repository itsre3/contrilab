const INSTALLATION_KEY = 'contrilab-installation'

export function getInstallationIdentity() {
  try {
    const value = JSON.parse(localStorage.getItem(INSTALLATION_KEY) || 'null')
    return value?.installationId && value?.token ? value : null
  } catch {
    return null
  }
}

export function clearInstallationIdentity() {
  localStorage.removeItem(INSTALLATION_KEY)
}

async function registerInstallation() {
  const response = await fetch('/api/installations/register', {
    method: 'POST',
  })
  if (!response.ok) throw new Error((await response.json()).error || 'Could not register this installation.')

  const identity = await response.json()
  localStorage.setItem(INSTALLATION_KEY, JSON.stringify(identity))
  return identity
}

export async function ensureInstallationIdentity() {
  return getInstallationIdentity() || registerInstallation()
}

async function apiRequest(path, options = {}, identity = null) {
  const activeIdentity = identity || await ensureInstallationIdentity()
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${activeIdentity.token}`,
    },
  })

  if (response.status === 401) {
    clearInstallationIdentity()
    const retriedIdentity = await registerInstallation()
    const retriedResponse = await fetch(path, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${retriedIdentity.token}`,
      },
    })
    if (!retriedResponse.ok) throw new Error((await retriedResponse.json()).error || 'The cloud operation failed.')
    return retriedResponse
  }

  if (!response.ok) throw new Error((await response.json()).error || 'The cloud operation failed.')
  return response
}

export async function createCloudShare(packageData, filename) {
  const identity = await ensureInstallationIdentity()
  const packageText = JSON.stringify(packageData, null, 2)
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(packageText))
  const packageHash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  const initiated = await apiRequest('/api/shares', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename, packageHash }),
  }, identity)
  const share = await initiated.json()
  if (share.reused) return share

  const blob = new Blob([packageText], {
    type: 'application/vnd.contriblab.clab+json',
  })
  const uploaded = await apiRequest(`/api/shares/${encodeURIComponent(share.id)}/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: blob,
  }, identity)
  await uploaded.json()

  const confirmed = await apiRequest(`/api/shares/${encodeURIComponent(share.id)}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  }, identity)

  return confirmed.json()
}

export async function revokeInstallation() {
  const identity = await ensureInstallationIdentity()
  const response = await apiRequest('/api/installations/revoke', {
    method: 'POST',
  }, identity)
  clearInstallationIdentity()
  return response.json()
}
