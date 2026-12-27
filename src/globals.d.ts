/// <reference types="vite/client" />
import type { Object3D } from 'three'
import type { PageTrack, Vec3 } from './models'

declare global {
  interface ImportMetaEnv {
    /** 'true': the chat answers with canned demo text. */
    readonly VITE_CHAT_MOCK?: string
  }
  interface Navigator {
    readonly userAgentData?: { mobile: boolean; brands?: { brand: string; version: string }[] }
    readonly connection?: { saveData?: boolean }
  }
  /** Prioritised tasks, where the browser has them. */
  var scheduler:
    { postTask: (fn: () => void, options?: { priority: 'user-blocking' | 'user-visible' | 'background' }) => Promise<void> } | undefined

  /** Handles for tests, for the film recorder (scripts/films) and for looking at a scene by hand. */
  interface Window {
    __filming?: boolean
    __bgStats?: () => object
    /** The Living World on screen. */
    __scene?: { track: PageTrack } & Record<string, unknown>
    __touch?: object
    __camAt?: { p: Vec3; l: Vec3 }
    __boats?: Object3D[]
    __deviceSurf?: object
    __deviceSpin?: object
    __jpCount?: Record<string, unknown>
    __jpBoxes?: object
  }
}

declare module 'vue' {
  /** The shape of an svg path, set from CSS so it can glide from one to the next. */
  interface CSSProperties {
    d?: string
  }
}
