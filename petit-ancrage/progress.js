export const STORAGE_KEY = 'bc-french-anchor-progress-v1'
export const PROOFREADER_KEY = 'bc-french-proofreader-v1'

export function emptyProgress() {
  return { completed: [], sound: false }
}

export function normalizeProgress(saved) {
  if (!saved || !Array.isArray(saved.completed)) return emptyProgress()
  return {
    completed: [...new Set(saved.completed.filter((id) => typeof id === 'string'))],
    sound: saved.sound === true,
  }
}

export function loadProgress(storage) {
  try {
    return {
      progress: normalizeProgress(JSON.parse(storage.getItem(STORAGE_KEY))),
      available: true,
    }
  } catch {
    return { progress: emptyProgress(), available: false }
  }
}

export function saveProgress(storage, progress) {
  try {
    const normalized = normalizeProgress(progress)
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized))
    return { progress: normalized, available: true }
  } catch {
    return { progress: normalizeProgress(progress), available: false }
  }
}

export function normalizeProofreaderQueue(saved) {
  if (!saved || !Array.isArray(saved.queue)) return []
  return saved.queue.filter((item) => item &&
    typeof item.chapter_id === 'string' &&
    typeof item.rule_tag === 'string' &&
    Number.isInteger(item.box) && item.box >= 0 && item.box <= 5 &&
    Number.isFinite(item.due) && item.due >= 0)
}

export function loadProofreaderQueue(storage) {
  try {
    return {
      queue: normalizeProofreaderQueue(JSON.parse(storage.getItem(PROOFREADER_KEY))),
      available: true,
    }
  } catch {
    return { queue: [], available: false }
  }
}

export function saveProofreaderQueue(storage, queue) {
  try {
    storage.setItem(PROOFREADER_KEY, JSON.stringify({ queue: normalizeProofreaderQueue({ queue }) }))
    return { queue: normalizeProofreaderQueue({ queue }), available: true }
  } catch {
    return { queue: normalizeProofreaderQueue({ queue }), available: false }
  }
}

export function recordProofreaderReview(queue, chapterId, ruleTag, missed, now = Date.now()) {
  const next = queue.map((item) => ({ ...item }))
  let review = next.find((item) => item.chapter_id === chapterId && item.rule_tag === ruleTag)
  if (missed) {
    if (!review) {
      review = { chapter_id: chapterId, rule_tag: ruleTag, box: 0, due: now }
      next.push(review)
    }
    review.box = 0
    review.due = now
  } else if (review && review.due <= now) {
    review.box = Math.min(5, review.box + 1)
    review.due = now + [0, 1, 3, 7, 14, 30][review.box] * 86400000
  }
  return next
}
