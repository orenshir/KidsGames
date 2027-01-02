export const $ = (selector) => document.querySelector(selector)
export const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]))
export const action = (name, label, className = '', attributes = '') =>
  `<button data-action="${name}" class="${className}" ${attributes}>${label}</button>`

function explanationCues(text) {
  return text.split(/(\b(?:before|after|use|keep|person|action|not|never|now)\b)/iu).map((part) => {
    const cue = /^(?:before|after|use|keep|person|action|not|never|now)$/iu.test(part)
    const kind = /^(?:person|action)$/iu.test(part) ? part.toLowerCase() : 'direction'
    return cue ? `<strong class="explanation-cue explanation-${kind}">${escape(part)}</strong>` : escape(part)
  }).join('')
}

export function explanationMarkup(text) {
  if (!text) return ''
  const lines = text.split(/(?<=[.!?])\s+(?=\p{Lu})/u).flatMap((sentence) => {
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
