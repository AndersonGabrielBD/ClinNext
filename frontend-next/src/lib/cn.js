/** Junta classes condicionalmente (sem dependência externa). */
export function cn(...parts) {
  const out = []
  for (const p of parts) {
    if (!p) continue
    if (typeof p === 'string') out.push(p)
    else if (Array.isArray(p)) out.push(cn(...p))
    else if (typeof p === 'object') {
      for (const [k, v] of Object.entries(p)) if (v) out.push(k)
    }
  }
  return out.join(' ')
}

export default cn
