import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import { app } from 'electron'
import type { Edition } from '../shared/types'
import { FeatureGate } from '../shared/license/feature-gate'

interface LicenseState {
  edition: Edition
}

const DEFAULT: LicenseState = { edition: 'demo' }

function isDevelopmentMode(): boolean {
  // electron-vite dev sets ELECTRON_RENDERER_URL; app.isPackaged can be true in some dev setups
  return Boolean(process.env.ELECTRON_RENDERER_URL) || !app.isPackaged
}

export class LicenseService {
  private state: LicenseState
  private readonly path: string
  readonly gate: FeatureGate

  constructor() {
    const dir = join(app.getPath('userData'), 'config')
    mkdirSync(dir, { recursive: true })
    this.path = join(dir, 'license.json')
    this.state = isDevelopmentMode() ? { edition: 'full' } : this.load()
    this.gate = new FeatureGate(this.state.edition)
  }

  private load(): LicenseState {
    if (!existsSync(this.path)) return { ...DEFAULT }
    try {
      return JSON.parse(readFileSync(this.path, 'utf-8')) as LicenseState
    } catch {
      return { ...DEFAULT }
    }
  }

  getEdition(): Edition {
    return this.state.edition
  }

  setEdition(edition: Edition): void {
    this.state = { edition }
    writeFileSync(this.path, JSON.stringify(this.state, null, 2), 'utf-8')
    this.gate.setEdition(edition)
  }

  /** Dev / future IAP: unlock full edition */
  unlockFull(): void {
    this.setEdition('full')
  }
}
