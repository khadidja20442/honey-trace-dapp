import { useEffect, useRef, useState } from 'react'
import { heroMedia } from '../config/heroMedia.js'
import { useReducedMotion } from '../hooks/useReducedMotion.js'

export default function HoneyBackdrop({ media = heroMedia }) {
  const reducedMotion = useReducedMotion()
  const videoRef = useRef(null)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const source = reducedMotion || failed ? null : media.videoSrc

  useEffect(() => {
    const video = videoRef.current
    if (!video || !source) return undefined
    function updatePlayback() {
      if (document.hidden) video.pause()
      else video.play().catch(() => setReady(false))
    }
    updatePlayback()
    document.addEventListener('visibilitychange', updatePlayback)
    return () => { document.removeEventListener('visibilitychange', updatePlayback); video.pause() }
  }, [source])

  return (
    <div className="honey-backdrop" aria-hidden="true">
      <img className="honey-backdrop-image" src={media.poster} alt="" fetchPriority="high" />
      {source && <video ref={videoRef} className={`honey-backdrop-video${ready ? ' is-ready' : ''}`} muted loop playsInline preload="metadata" poster={media.poster} onPlaying={() => setReady(true)} onError={() => { setFailed(true); setReady(false) }}><source src={source} type="video/mp4" /></video>}
    </div>
  )
}
