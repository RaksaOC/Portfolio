// Where things are and what to listen on. Settings come from the environment, or from .env.local / .env in the project
// folder (same keys as .env.example).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** The project folder: this file is server/config.ts, or part of build/server.js once built. */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export const DIST = path.join(ROOT, 'dist')

/** Read .env.local and .env. Never overrides what the environment already sets. */
export function loadEnv() {
  for (const name of ['.env.local', '.env']) {
    const file = path.join(ROOT, name)
    if (fs.existsSync(file)) process.loadEnvFile(file)
  }
}

export const listenOn = () => ({ port: Number(process.env.PORT || 3000), host: process.env.HOST || '127.0.0.1' })
