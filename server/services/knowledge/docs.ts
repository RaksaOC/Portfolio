// The assistant's knowledge, as small docs built from the data the site renders.
import en from '../../../src/i18n/en.js'
import { en as detailsEn } from '../../../src/i18n/projectDetails.js'
import { projects, descKeys, featuredProjectNumbers } from '../../../src/data/projects.js'
import { skillGroups } from '../../../src/data/skills.js'
import type { ProjectDetails } from '../../../src/models/project.js'

const details: Record<string, ProjectDetails> = detailsEn.details
/** A text by a key that comes from the data. */
export const label = (texts: Record<string, string>, key: string) => texts[key]

// the groups as the Skills section shows them (src/data/skills.ts)
const SKILLS = () => skillGroups.map((g) => `${label(en.skills.groups, g.key)}: ${g.items.map((i) => i.name).join(', ')}`)

// Khmer words visitors are likely to use -> English search terms
const KM_TERMS: Record<string, string> = {
  គម្រោង: 'project projects work',
  ជំនាញ: 'skills',
  បច្ចេកវិទ្យា: 'stack tech skills',
  បទពិសោធន៍: 'experience job',
  ការងារ: 'experience job work',
  ទាក់ទង: 'contact',
  អ៊ីមែល: 'contact email',
  ប្រវត្តិរូប: 'cv resume contact',
  ក្រសួង: 'ministry government',
  រដ្ឋាភិបាល: 'government',
  ទូរសព្ទ: 'mobile app',
  វេប: 'web',
  សិក្សា: 'study student cadt education',
  ហ្គេម: 'game',
  រក្សា: 'raksa about',
  នរណា: 'who about',
  គិលានុបដ្ឋាក: 'nurse ccn',
  ធនធានមនុស្ស: 'hr hrm',
  ទេសចរណ៍: 'tourism phumiyerng',
  ស្ថិតិ: 'statistics nis',
}

const STOP = new Set(
  'a an and are as at be but by can do does for from has have he her him his how i in is it its me my of on or our she so that the their them they this to was we what when where which who why will with you your about tell show give list any some more much did raksa chanraksa ory'.split(
    ' ',
  ),
)

/** The words of a text worth matching on. */
export function tokens(text: string) {
  let t = String(text || '').toLowerCase()
  for (const [km, eng] of Object.entries(KM_TERMS)) if (t.includes(km)) t += ` ${eng}`
  return t
    .replace(/[^a-z0-9.+#\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
}

export interface KnowledgeDoc {
  id: string
  title: string
  text: string
  /** Its words, and those of its title and keywords, which count double. */
  terms: Set<string>
  key: Set<string>
}

function buildDocs() {
  const docs: KnowledgeDoc[] = []
  const add = (id: string, title: string, keywords: string, text: string) =>
    docs.push({ id, title, text, terms: new Set(tokens(`${title} ${keywords} ${text}`)), key: new Set(tokens(`${title} ${keywords}`)) })

  add(
    'profile',
    'Profile',
    'raksa chanraksa ory about who engineer developer phnom penh cambodia',
    `Ory Chanraksa ("Raksa") is a full-stack software engineer based in Phnom Penh, Cambodia. ${en.about.p1} ${en.about.p2} ${en.about.p3} ${en.about.studying}: ${en.about.program}, ${en.about.programAt}.`,
  )

  add(
    'experience',
    'Experience',
    'experience job work career company role camcyber quicknews freelance cadt trainer student education study satellite space fast-track gis remote sensing',
    Object.values(en.experience.items)
      .map((e) => `- ${e.role} at ${e.place} (${e.duration}): ${e.desc}`)
      .join('\n'),
  )

  add(
    'skills',
    'Skills and tech stack',
    'skills stack tech technologies languages frameworks tools frontend backend mobile database devops',
    SKILLS()
      .map((s) => `- ${s}`)
      .join('\n'),
  )

  add(
    'contact',
    'Contact and resume',
    'contact hire email reach message cv resume request availability work together',
    'Visitors can reach Raksa with the contact form at the bottom of the site, or get his resume emailed to them with the "Request CV" button. Do not make up an email address, phone number, salary or availability.',
  )

  add(
    'site',
    'This website',
    'website site portfolio themes settings theme dark light khmer english grid list viewer chat',
    'This portfolio has 23 visual themes (a random one on each visit, changeable in Settings), light and dark mode, English and Khmer, a Projects section with list and grid views where any project opens a full-screen viewer with screenshots and details, and this AI assistant.',
  )

  const featured = new Set(featuredProjectNumbers)
  add(
    'projects',
    'All projects (overview)',
    'projects project portfolio work built featured list all overview',
    projects
      .map((p) => {
        const d = details[descKeys[p.number]] || {}
        return `- ${p.title} (${p.year})${featured.has(p.number) ? ' [featured]' : ''}: ${d.summary || ''} Stack: ${(p.techStack || []).join(', ')}`
      })
      .join('\n'),
  )

  for (const p of projects) {
    const key = descKeys[p.number]
    const d = details[key] || {}
    const lines = [
      label(en.projects.items, key) || p.description || '',
      d.org && `Organisation: ${d.org}`,
      p.builtAt && `Built at: ${en.projects.builtAt[p.builtAt]}`,
      d.role && `Raksa's role: ${d.role}`,
      d.platform && `Platform: ${d.platform}`,
      d.users && `Users: ${d.users}`,
      d.highlights?.length && `Highlights: ${d.highlights.join('; ')}`,
      p.techStack?.length && `Stack: ${p.techStack.join(', ')}`,
      p.githubLink && `Code: ${p.githubLink}`,
      p.ytLink && `Live / demo: ${p.ytLink}`,
    ].filter(Boolean)
    add(
      `project:${key}`,
      `Project: ${p.title} (${p.year})`,
      `${p.title} ${key} project ${(p.techStack || []).join(' ')} ${d.org || ''} ${d.platform || ''} ${p.builtAt === 'cadt' ? 'cadt school' : ''}`,
      lines.join('\n'),
    )
  }
  return docs
}

export const DOCS = buildDocs()
export const BY_ID: Record<string, KnowledgeDoc> = Object.fromEntries(DOCS.map((d) => [d.id, d]))
