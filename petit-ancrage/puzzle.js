export const today = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function hash(text) {
  let seed = 2166136261
  for (const char of text) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619)
  return seed >>> 0
}

export function shuffle(items, seed) {
  const result = [...items]
  let value = hash(seed)
  for (let index = result.length - 1; index > 0; index--) {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    const target = value % (index + 1)
    ;[result[index], result[target]] = [result[target], result[index]]
  }
  return result
}

export function sentenceBits(sentence) {
  const words = []
  let pending = ''
  for (const token of sentence.trim().split(/\s+/).filter(Boolean)) {
    if (/[\p{L}\p{N}]/u.test(token)) {
      words.push(pending ? `${pending} ${token}` : token)
      pending = ''
    } else if (words.length) {
      words[words.length - 1] += ` ${token}`
    } else {
      pending = pending ? `${pending} ${token}` : token
    }
  }
  if (words.length < 8) return []
  return Array.from({ length: 8 }, (_, index) =>
    words.slice(Math.floor(index * words.length / 8), Math.floor((index + 1) * words.length / 8)).join(' '))
}

export function adjacentCells(index) {
  return Array.from({ length: 9 }, (_, cell) => cell).filter((cell) =>
    Math.abs(Math.floor(cell / 3) - Math.floor(index / 3)) + Math.abs(cell % 3 - index % 3) === 1)
}
