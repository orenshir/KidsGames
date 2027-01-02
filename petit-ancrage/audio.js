import { $ } from './dom.js'

export function createAudio({ announce, isSoundEnabled }) {
  let audio
  let utterance = null
  let stopWaitingForVoice = null

  function stopSpeech() {
    stopWaitingForVoice?.()
    if (!utterance) return
    utterance = null
    window.speechSynthesis.cancel()
  }

  function speechNotice(message, note = $('#speech-note')) {
    if (note) {
      note.textContent = message
      note.hidden = false
    }
    announce(message)
  }

  function localVoice(language) {
    const voices = window.speechSynthesis.getVoices().filter((voice) =>
      voice.localService && new RegExp(`^${language}(?:[-_]|$)`, 'i').test(voice.lang))
    return voices.find((voice) => new RegExp(`^${language}[-_]CA$`, 'i').test(voice.lang)) || voices[0]
  }

  function listen(text, note = $('#speech-note'), language = 'fr') {
    stopSpeech()
    const languageName = language === 'en' ? 'English' : 'French'
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      speechNotice(`Text-to-speech is unavailable on this device. You can still read the ${language === 'en' ? 'explanation' : 'French'} aloud.`, note)
      return
    }
    try {
      const voice = localVoice(language)
      if (!voice) {
        speechNotice(`Loading on-device ${languageName} voices…`, note)
        const synthesis = window.speechSynthesis
        const checkVoice = (finished = false) => {
          try {
            if (!note?.isConnected || (note.closest('dialog') && !note.closest('dialog').open)) {
              stopSpeech()
              return
            }
            if (localVoice(language)) {
              stopWaitingForVoice()
              listen(text, note, language)
            } else if (finished) {
              stopWaitingForVoice()
              speechNotice(synthesis.getVoices().length
                ? `No on-device ${languageName} voice is ready. Enable or download a ${languageName} voice in your phone’s speech settings, then try again.`
                : `Your browser has not provided any speech voices. Try again, or check that a ${languageName} voice is enabled in your phone’s speech settings.`, note)
            }
          } catch {
            stopSpeech()
            speechNotice('Text-to-speech is unavailable right now. Check your phone’s speech settings and try again.', note)
          }
        }
        const onVoicesChanged = () => checkVoice()
        const timer = setTimeout(() => checkVoice(true), 2000)
        stopWaitingForVoice = () => {
          clearTimeout(timer)
          synthesis.removeEventListener('voiceschanged', onVoicesChanged)
          stopWaitingForVoice = null
        }
        synthesis.addEventListener('voiceschanged', onVoicesChanged)
        return
      }
      const sentence = new SpeechSynthesisUtterance(text)
      sentence.voice = voice
      sentence.lang = voice.lang
      sentence.onend = () => { if (utterance === sentence) utterance = null }
      sentence.onerror = () => {
        if (utterance !== sentence) return
        utterance = null
        speechNotice('The sentence could not be spoken. Check your phone’s speech settings and try again.', note)
      }
      if (note) note.hidden = true
      utterance = sentence
      window.speechSynthesis.speak(sentence)
    } catch {
      stopSpeech()
      speechNotice('Text-to-speech is unavailable right now. Check your phone’s speech settings and try again.', note)
    }
  }

  function sound(kind) {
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

  return { stopSpeech, listen, sound }
}
