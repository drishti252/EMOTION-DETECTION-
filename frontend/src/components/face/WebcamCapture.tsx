import { Camera, CameraOff, RefreshCw, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { SelectedImage } from '../../lib/image'

type State = 'starting' | 'live' | 'error'

function describeError(err: unknown): string {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    return 'Webcam access needs a secure page (https:// or http://localhost). Open the site on localhost or use Upload instead.'
  }
  const name = err instanceof DOMException ? err.name : ''
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera permission was denied. Allow camera access for this site in your browser settings (the camera icon in the address bar), then click Try again.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found. Connect a webcam, or use the Upload tab instead.'
    case 'NotReadableError':
    case 'AbortError':
      return 'The camera is being used by another application. Close it, then click Try again.'
    default:
      return 'The camera could not be started. Click Try again, or use the Upload tab instead.'
  }
}

/**
 * Live webcam preview with Capture / Retake. Permission is requested only when this component
 * mounts (i.e. when the Webcam tab is opened); the stream is stopped after capture, on tab change
 * and on unmount.
 */
export function WebcamCapture({
  captured,
  onCapture,
  onRetake,
  disabled,
}: {
  captured: SelectedImage | null
  onCapture: (img: SelectedImage) => void
  onRetake: () => void
  disabled?: boolean
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [state, setState] = useState<State>('starting')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (captured) return
    let cancelled = false
    setState('starting')
    setError('')

    const stop = () => {
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
      if (videoRef.current) videoRef.current.srcObject = null
    }

    ;(async () => {
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error('insecure')
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        const video = videoRef.current
        if (video) {
          video.srcObject = stream
          await video.play().catch(() => undefined)
        }
        setState('live')
      } catch (err) {
        if (!cancelled) {
          setError(describeError(err))
          setState('error')
        }
      }
    })()

    return () => {
      cancelled = true
      stop()
    }
  }, [captured, attempt])

  const capture = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    // Mirror like the live preview, so the frozen frame looks exactly like what the user saw.
    ctx.translate(canvas.width, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(video, 0, 0)
    canvas.toBlob(
      (blob) => {
        if (!blob) return
        onCapture({ blob, url: URL.createObjectURL(blob), name: 'webcam-capture.jpg', source: 'webcam' })
      },
      'image/jpeg',
      0.92,
    )
  }

  if (captured) {
    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl bg-slate-900">
          <img src={captured.url} alt="Captured webcam frame" className="mx-auto max-h-72 w-auto" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-slate-500">Frame captured. The camera is off.</p>
          <button type="button" className="btn-secondary" onClick={onRetake} disabled={disabled}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Retake
          </button>
        </div>
      </div>
    )
  }

  if (state === 'error') {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center">
        <CameraOff className="h-8 w-8 text-red-500" aria-hidden="true" />
        <p className="max-w-sm text-sm text-red-900">{error}</p>
        <button type="button" className="btn-secondary" onClick={() => setAttempt((a) => a + 1)}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-900">
        <video ref={videoRef} playsInline muted className="h-full w-full -scale-x-100 object-cover" aria-label="Live webcam preview" />
        {state === 'starting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-slate-300">
            <Camera className="h-8 w-8 animate-pulse" aria-hidden="true" />
            Waiting for camera permission…
          </div>
        )}
        {state === 'live' && (
          <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" aria-hidden="true" /> Live
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Centre your face and hold an expression.</p>
        <button type="button" className="btn-primary" onClick={capture} disabled={state !== 'live' || disabled}>
          <Camera className="h-4 w-4" aria-hidden="true" /> Capture
        </button>
      </div>
    </div>
  )
}
