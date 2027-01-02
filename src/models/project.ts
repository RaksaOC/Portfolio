export type BuiltAt = 'camcyber' | 'quicknews' | 'cadt'
/** What a project's shots are shown on. */
export type ShotFrame = 'none' | 'phone' | 'laptop'

export interface Project {
  number: number
  /** Its key in the texts (`projects.items.<key>`), once a page has filled in the visitor's language. */
  key?: string
  title: string
  description: string
  techStack: string[]
  year?: number
  builtAt?: BuiltAt
  frame?: ShotFrame
  mainImage?: string
  image?: string[]
  videos?: string[]
  /** Its video has sound worth hearing: the viewer shows a sound button. */
  sound?: boolean
  githubLink?: string
  ytLink?: string
}

/** What the viewer tells about a project; it shows only what is there. */
export interface ProjectDetails {
  summary?: string
  org?: string
  role?: string
  platform?: string
  users?: string
  highlights?: string[]
  /** Captions by file name. */
  shots?: Record<string, string>
}

export interface Tech {
  name: string
  image: string
}
export interface SkillGroup {
  key: string
  rows?: number[]
  items: Tech[]
}
export interface SocialLink {
  name: string
  href: string
  icon: string
  hero?: boolean
}
