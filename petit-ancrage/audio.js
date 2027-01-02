export function createSound({ announce, isSoundEnabled }) {
  let audio

  return function sound(kind) {
    if (!isSoundEnabled()) return
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)()
      void audio.resume()
      const notes = {
        tap: [[440, 0, .05]],
        lock: [[523, 0, .12], [659, .1, .14]],
        error: [[155, 0, .14], [130, .12, .12]],
      }[kind]
      for (const [frequency, delay, duration] of notes) {
        const oscillator = audio.createOscillator()
        const gain = audio.createGain()
        const start = audio.currentTime + delay
        oscillator.type = kind === 'error' ? 'triangle' : 'sine'
        oscillator.frequency.value = frequency
        gain.gain.setValueAtTime(.0001, start)
        gain.gain.exponentialRampToValueAtTime(.08, start + .01)
        gain.gain.exponentialRampToValueAtTime(.0001, start + duration)
        oscillator.connect(gain).connect(audio.destination)
        oscillator.start(start)
        oscillator.stop(start + duration + .02)
      }
    } catch { announce('Sound is unavailable in this browser. Practice still works.') }
  }
}
