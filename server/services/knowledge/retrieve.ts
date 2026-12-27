// Which docs fit a question.
import { BY_ID, DOCS, tokens, type KnowledgeDoc } from './docs.js'

// rarer words count more (a word in every doc, like "raksa" or "stack", says little about which to pick)
const DF = new Map<string, number>()
for (const d of DOCS) for (const w of d.terms) DF.set(w, (DF.get(w) || 0) + 1)
const idf = (w: string) => Math.log((DOCS.length + 1) / ((DF.get(w) || 0) + 0.5))

/** The docs that best match the question (+ a little weight for the last turns). */
export function retrieve(question: string, recent = '', k = 4): KnowledgeDoc[] {
  const q = [...new Set(tokens(question))]
  const r = [...new Set(tokens(recent))]
  const scored = DOCS.filter((d) => d.id !== 'profile')
    .map((d) => {
      let s = 0
      for (const w of q) s += (d.key.has(w) ? 2 : d.terms.has(w) ? 1 : 0) * idf(w)
      for (const w of r) s += (d.key.has(w) ? 0.6 : d.terms.has(w) ? 0.25 : 0) * idf(w)
      return { d, s }
    })
    .filter((x) => x.s >= 1.2)
    .sort((a, b) => b.s - a.s)
  // keep the strong matches only (anything far below the best one is noise)
  const top = scored[0]?.s || 0
  const picked = scored
    .filter((x) => x.s >= top * 0.35)
    .slice(0, k)
    .map((x) => x.d)
  // nothing specific matched: give the overview docs so general questions still work
  if (!picked.length) picked.push(BY_ID.experience, BY_ID.projects)
  return picked
}
