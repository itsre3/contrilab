import path from 'node:path'
import { fileURLToPath } from 'node:url'

const serverDirectory = path.dirname(fileURLToPath(import.meta.url))
const projectDirectory = path.resolve(serverDirectory, '..')

export const config = {
  port: Number(process.env.PORT || 3001),
  publicBaseUrl: process.env.PUBLIC_BASE_URL || null,
  maxPackageBytes: Number(process.env.CONTRILAB_MAX_PACKAGE_BYTES || 25 * 1024 * 1024),
  databasePath: process.env.CONTRILAB_DATABASE_PATH || path.join(projectDirectory, 'contrilab.db'),
  storageDirectory: process.env.CONTRILAB_STORAGE_DIR
    ? path.resolve(process.env.CONTRILAB_STORAGE_DIR)
    : path.join(serverDirectory, 'storage', 'packages'),
  clientDirectory: path.join(projectDirectory, 'dist'),
  corsOrigins: (process.env.CONTRILAB_CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
}
