import { expect, test } from '@playwright/test'
import {
  emptyProgress,
  loadProgress,
  loadProofreaderQueue,
  normalizeProgress,
  normalizeProofreaderQueue,
  recordProofreaderReview,
  saveProgress,
  saveProofreaderQueue,
} from '../petit-ancrage/progress.js'

test('normalizes progress and drops legacy gamification fields', () => {
  expect(normalizeProgress({
    completed: ['time_frames', 'time_frames', 42, 'negation_sandwich'],
    sound: true,
    stars: 99,
    history: ['old'],
  })).toEqual({
    completed: ['time_frames', 'negation_sandwich'],
    sound: true,
  })
  expect(normalizeProgress(null)).toEqual(emptyProgress())
})

test('progress storage degrades to session-only mode', () => {
  const storage = {
    getItem: () => 'not-json',
    setItem: () => { throw new Error('blocked') },
  }
  expect(loadProgress(storage)).toEqual({
    progress: emptyProgress(),
    available: false,
  })
  expect(saveProgress(storage, { completed: ['time_frames'], sound: true })).toEqual({
    progress: { completed: ['time_frames'], sound: true },
    available: false,
  })
})

test('proofreader queue validates records and advances due reviews', () => {
  expect(normalizeProofreaderQueue({
    queue: [
      { chapter_id: 'questions', rule_tag: 'question', box: 2, due: 100 },
      { chapter_id: 'questions', rule_tag: 'bad-box', box: 8, due: 100 },
      null,
    ],
  })).toEqual([
    { chapter_id: 'questions', rule_tag: 'question', box: 2, due: 100 },
  ])

  const now = 1_700_000_000_000
  let queue = recordProofreaderReview([], 'questions', 'question', true, now)
  expect(queue).toEqual([
    { chapter_id: 'questions', rule_tag: 'question', box: 0, due: now },
  ])

  queue = recordProofreaderReview(queue, 'questions', 'question', false, now)
  expect(queue).toEqual([
    { chapter_id: 'questions', rule_tag: 'question', box: 1, due: now + 86400000 },
  ])

  queue = recordProofreaderReview(queue, 'questions', 'question', true, now)
  queue = recordProofreaderReview(queue, 'questions', 'question', false, now)
  expect(queue[0].box).toBe(1)
  expect(queue[0].due).toBe(now + 86400000)
  queue = recordProofreaderReview(queue, 'questions', 'question', false, now + 86400000)
  expect(queue[0].box).toBe(2)
  expect(queue[0].due).toBe(now + 86400000 + 3 * 86400000)
  queue = recordProofreaderReview(queue, 'questions', 'question', true, now)
  expect(queue[0].box).toBe(0)
})

test('proofreader storage does not fail or save unfinished answers', () => {
  const storage = {
    getItem: () => JSON.stringify({ queue: [{ chapter_id: 'questions', rule_tag: 'question', box: 1, due: 100 }] }),
  }
  expect(loadProofreaderQueue(storage).available).toBe(true)

  storage.setItem = () => { throw new Error('blocked') }
  expect(saveProofreaderQueue(storage, [{ chapter_id: 'questions', rule_tag: 'question', box: 1, due: 100 }])).toEqual({
    queue: [{ chapter_id: 'questions', rule_tag: 'question', box: 1, due: 100 }],
    available: false,
  })
})
