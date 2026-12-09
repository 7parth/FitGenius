import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'

export function usePoseVoice() {
  const contextRef = useRef<AudioContext | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)
  const requestRef = useRef<AbortController | null>(null)
  const audioCacheRef = useRef(new Map<string, AudioBuffer>())
  const [error, setError] = useState('')

  const isSupported = typeof window !== 'undefined' && 'AudioContext' in window

  const getAudioContext = useCallback(() => {
    if (!contextRef.current) contextRef.current = new AudioContext()
    return contextRef.current
  }, [])

  const activate = useCallback(() => {
    try {
      const context = getAudioContext()
      if (context.state === 'suspended') void context.resume().catch(() => undefined)
    } catch {
      // The voice control is disabled when the browser has no AudioContext.
    }
  }, [getAudioContext])

  const cancelSpeech = useCallback(() => {
    requestRef.current?.abort()
    requestRef.current = null
    const source = sourceRef.current
    sourceRef.current = null
    if (source) {
      source.onended = null
      try {
        source.stop()
      } catch {
        // A source that has already finished cannot be stopped again.
      }
    }
  }, [])

  const speak = useCallback(async (text: string) => {
    const cue = text.trim()
    if (!cue || cue.length > 200 || requestRef.current || sourceRef.current) return

    const controller = new AbortController()
    requestRef.current = controller
    setError('')
    try {
      const context = getAudioContext()
      if (context.state === 'suspended') await context.resume()

      let buffer = audioCacheRef.current.get(cue)
      if (!buffer) {
        const response = await api.post<ArrayBuffer>(
          '/pose/voice',
          { text: cue },
          { responseType: 'arraybuffer', signal: controller.signal },
        )
        if (requestRef.current !== controller) return
        buffer = await context.decodeAudioData(response.data.slice(0))
        if (requestRef.current !== controller) return
        if (audioCacheRef.current.size >= 20) {
          const oldestCue = audioCacheRef.current.keys().next().value
          if (oldestCue) audioCacheRef.current.delete(oldestCue)
        }
        audioCacheRef.current.set(cue, buffer)
      }

      if (requestRef.current !== controller) return
      const source = context.createBufferSource()
      source.buffer = buffer
      source.connect(context.destination)
      source.onended = () => {
        if (sourceRef.current !== source) return
        sourceRef.current = null
        requestRef.current = null
      }
      sourceRef.current = source
      source.start()
    } catch {
      if (requestRef.current === controller) {
        requestRef.current = null
        setError('Could not generate a voice cue. Check the Groq voice service.')
      }
    }
  }, [getAudioContext])

  useEffect(() => () => {
    cancelSpeech()
    void contextRef.current?.close()
  }, [cancelSpeech])

  return { isSupported, activate, speak, cancelSpeech, error }
}
