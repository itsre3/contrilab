import fs from 'node:fs'
import path from 'node:path'
import { config } from '../config.js'

export class PackageStorage {
  constructor(directory = config.storageDirectory) {
    this.directory = directory
    fs.mkdirSync(this.directory, { recursive: true })
  }

  getPath(filename) {
    if (!filename || filename.includes('\0')) throw new Error('Package storage key is required.')
    const normalized = path.posix.normalize(filename.replaceAll('\\', '/'))
    if (normalized.startsWith('../') || normalized === '..' || path.posix.isAbsolute(normalized)) {
      throw new Error('Invalid package storage key.')
    }
    return path.join(this.directory, ...normalized.split('/'))
  }

  save(filename, content) {
    const packagePath = this.getPath(filename)
    fs.mkdirSync(path.dirname(packagePath), { recursive: true })
    fs.writeFileSync(packagePath, content)
    return packagePath
  }

  retrieve(filename) {
    const packagePath = this.getPath(filename)
    if (!fs.existsSync(packagePath)) throw new Error(`Package not found: ${filename}`)
    return fs.readFileSync(packagePath)
  }

  exists(filename) {
    return fs.existsSync(this.getPath(filename))
  }

  delete(filename) {
    const packagePath = this.getPath(filename)
    if (fs.existsSync(packagePath)) fs.unlinkSync(packagePath)
  }
}

export const packageStorage = new PackageStorage()
