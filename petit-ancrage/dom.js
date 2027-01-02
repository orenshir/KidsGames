export const $ = (selector) => document.querySelector(selector)
export const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]))
export const action = (name, label, className = '', attributes = '') =>
  `<button data-action="${name}" class="${className}" ${attributes}>${label}</button>`

export function explanationSpeech(text, french) {
  if (!Array.isArray(french) || french.some((part) =>
    typeof part !== 'string' || !part.trim() || !text.includes(part))) {
    throw new Error('Explanation speech: provide exact French substrings.')
  }
  const terms = [...french].sort((a, b) => b.length - a.length)
  const segments = []
  let start = 0
  for (let index = 0; index < text.length;) {
    const match = terms.find((term) => text.startsWith(term, index) &&
      !/\p{L}/u.test(text[index - 1] || '') &&
      !/\p{L}/u.test(text[index + term.length] || ''))
    if (!match) { index++; continue }
    if (start < index) segments.push({ text: text.slice(start, index), language: 'en' })
    segments.push({ text: match, language: 'fr' })
    index += match.length
    start = index
  }
  if (start < text.length) segments.push({ text: text.slice(start), language: 'en' })
  return segments.reduce((result, part, index) => {
    const previous = result.at(-1)
    const language = /[\p{L}\p{N}]/u.test(part.text) ? part.language
      : previous?.language || segments[index + 1]?.language || 'en'
    if (previous?.language === language) previous.text += part.text
    else result.push({ text: part.text, language })
    return result
  }, [])
}

function explanationCues(text) {
  return text.split(/(\b(?:before|after|person|action|not|never|now)\b)/iu).map((part) => {
    const cue = /^(?:before|after|person|action|not|never|now)$/iu.test(part)
    const kind = /^(?:before|after|now)$/iu.test(part) ? 'sequence'
      : /^(?:not|never)$/iu.test(part) ? 'negation' : part.toLowerCase()
    return cue ? `<strong class="explanation-cue explanation-${kind}">${escape(part)}</strong>` : escape(part)
  }).join('')
}

export function explanationMarkup(text) {
  if (!text) return ''
  const sentences = String(text).replace(/\r\n?/g, '\n').split(/\n+/u).flatMap((paragraph) =>
    paragraph.trim().split(/(?<=[.!?])\s+(?=[\p{Lu}\p{N}])/u)
  )
  const lines = sentences.flatMap((sentence) => {
    let exampleContinues = false
    return sentence.split(/(?<=\S;)\s+/u).flatMap((part) => {
      const example = part.match(/^(.+?:)\s+(\p{L}.*)$/u)
      if (!example) return [{ text: part, example: exampleContinues }]
      exampleContinues = true
      return [{ text: example[1], example: false }, { text: example[2], example: true }]
    })
  })
  return `<ul class="explanation-lines">${lines.map((line) => {
    const content = line.text.split(/(\([^()]*\))/u).map((part) => /^\([^()]*\)$/u.test(part)
      ? `<span class="explanation-meaning">${escape(part)}</span>`
      : line.example ? `<strong>${escape(part)}</strong>` : explanationCues(part)).join('')
    return `<li class="${line.example ? 'explanation-example' : 'explanation-step'}">${content}</li>`
  }).join('\n')}</ul>`
}
