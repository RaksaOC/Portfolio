// Shared state for the project image viewer (ImageLightbox.vue, mounted once in App.vue).
import { reactive } from 'vue'

import type { Project } from '../models'

interface LightboxState {
  open: boolean
  images: string[]
  index: number
  title: string
  project: Project | null
  origin: DOMRect | null
}
export const lightbox = reactive<LightboxState>({
  open: false,
  images: [],
  index: 0,
  title: '',
  project: null, // project shown alongside the cover (first) image, with its details panel
  origin: null, // DOMRect of the thumbnail it opened from (the genie pours out of / back into it)
})

/** Open `images` at `index`, growing out of the clicked element. */
export function openLightbox(
  images: string[] | undefined,
  index: number,
  fromEl?: Element | null,
  title = '',
  project: Project | null = null,
) {
  if (!images?.length) return
  lightbox.images = images
  lightbox.index = Math.max(0, Math.min(index, images.length - 1))
  lightbox.title = title
  lightbox.project = project
  lightbox.origin = fromEl?.getBoundingClientRect?.() || null
  lightbox.open = true
}

export const isVideo = (src: string | null | undefined) => /\.mp4$/i.test(src || '')
/** Every project video has a still next to it: /videos/projects/x.mp4 -> x.jpg */
export const posterOf = (src: string) => src.replace(/\.mp4$/i, '.jpg')

/** A project's slides: its cover first (shown with the project's details), then its videos and screenshots. */
export function projectSlides(project: Project) {
  const cover = project.mainImage || (Array.isArray(project.image) ? project.image[0] : null)
  const rest = Array.isArray(project.image) ? project.image : []
  return [...new Set([cover, ...(project.videos || []), ...rest].filter(Boolean) as string[])]
}

/** Open a project in the viewer at `src` (default: its cover). */
export function openProject(project: Project, fromEl?: Element | null, src: string | null = null) {
  const slides = projectSlides(project)
  openLightbox(slides, Math.max(0, src ? slides.indexOf(src) : 0), fromEl, project.title, project)
}
