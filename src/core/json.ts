// JSON.parse discards earlier values for repeated keys. Check the original
// token stream too, including keys written with different escape sequences.
export function readJSON(text: string): unknown {
  const invalid = () => new SyntaxError('Invalid or ambiguous JSON')
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw invalid()
  }
  const stack: (Set<string> | null)[] = []
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}\[\]]/g)) {
    if (token === '{') stack.push(new Set())
    else if (token === '[') stack.push(null)
    else if (token === '}' || token === ']') stack.pop()
    else if (token.endsWith(':')) {
      const key: string = JSON.parse(token.slice(0, -1))
      const keys = stack.at(-1)
      if (!keys || keys.has(key)) throw invalid()
      keys.add(key)
    }
    if (stack.length > 64) throw invalid()
  }
  return value
}
