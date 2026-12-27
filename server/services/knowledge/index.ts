// Knowledge base + rules for the portfolio AI assistant (server/api/chat.ts).
//
// Instead of sending everything on every request, the knowledge is split into small docs (profile,
// experience, skills, contact, the site itself, one per project, a projects overview). Each request gets:
//   - the rules
//   - an index of every doc title (so the model knows what exists)
//   - the core profile
//   - the few docs that best match the question (and the last turns, for follow-ups like "tell me more")
// Docs are built from the same data the site renders, so the assistant can't drift from the page.

export { retrieve } from './retrieve.js'
export { GUARD, systemPrompt } from './prompt.js'
