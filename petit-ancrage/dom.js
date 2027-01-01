export const $ = (selector) => document.querySelector(selector)
export const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]))
export const action = (name, label, className = '', attributes = '') =>
  `<button data-action="${name}" class="${className}" ${attributes}>${label}</button>`
