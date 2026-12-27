/** Counts calls per key over the last while. Best effort: serverless instances are short-lived, so this only stops bursts. */
export function createThrottle(windowMs: number) {
  const calls = new Map<string, number[]>()
  const recent = (key: string) => (calls.get(key) || []).filter((t) => Date.now() - t < windowMs)
  return {
    /** How many calls the key made in the window. */
    recent: (key: string) => recent(key).length,
    /** Count one more, and say how many that makes. */
    count(key: string) {
      const list = [...recent(key), Date.now()]
      calls.set(key, list)
      return list.length
    },
  }
}
