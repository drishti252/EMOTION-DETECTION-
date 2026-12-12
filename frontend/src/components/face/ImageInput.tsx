import { Camera, ImagePlus, Loader2, RefreshCw, ScanFace, Trash2, Upload } from 'lucide-react'
import { useEffect, useId, useRef, useState, type DragEvent } from 'react'
import { ACCEPT_ATTR, canDecode, validateImageFile, type SelectedImage } from '../../lib/image'
import { Callout } from '../ui/Callout'
import { CardTitle, Switch } from '../ui/primitives'
import { SampleFaces } from './SampleFaces'
import { WebcamCapture } from './WebcamCapture'

export type InputTab = 'upload' | 'webcam'

interface Props {
  tab: InputTab
  onTabChange: (t: InputTab) => void
  uploadImage: SelectedImage | null
  webcamImage: SelectedImage | null
  onUploadImage: (img: SelectedImage | null) => void
  onWebcamImage: (img: SelectedImage | null) => void
  autoCrop: boolean
  onAutoCropChange: (v: boolean) => void
  onAnalyse?: () => void
  busy: boolean
  maxBytes: number
  /** Hide the card's own Analyse button. */
  hideAnalyse?: boolean
  title?: string
}

function UploadZone({ onFile, disabled }: { onFile: (f: File) => void; disabled?: boolean }) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const hintId = useId()

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files?.[0]
    if (f) onFile(f)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
        dragging ? 'border-brand-600 bg-brand-50' : 'border-slate-300 bg-slate-50 hover:border-brand-300'
      }`}
    >
      <span className="rounded-full bg-white p-3 text-brand-600 shadow-sm">
        <ImagePlus className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mt-3 font-medium text-slate-800">Drag and drop a face image here</p>
      <p id={hintId} className="mt-1 text-xs text-slate-500">
        JPG, PNG or WebP · up to 5 MB
      </p>
      <button type="button" className="btn-secondary mt-4" onClick={() => inputRef.current?.click()} disabled={disabled} aria-describedby={hintId}>
        <Upload className="h-4 w-4" aria-hidden="true" /> Choose a file
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTR}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onFile(f)
          e.target.value = '' // allow choosing the same file again
        }}
      />
    </div>
  )
}

/** Input card (spec 6.2): Upload | Webcam tabs, auto-crop toggle, sample faces and Analyse button. */
export function ImageInput(p: Props) {
  const [fileError, setFileError] = useState('')
  const replaceRef = useRef<HTMLInputElement>(null)
  const image = p.tab === 'upload' ? p.uploadImage : p.webcamImage

  useEffect(() => setFileError(''), [p.tab])

  const handleFile = async (file: File) => {
    const err = validateImageFile(file, p.maxBytes)
    if (err) {
      setFileError(err)
      return
    }
    if (!(await canDecode(file))) {
      setFileError(`“${file.name}” could not be read as an image. It may be corrupt or not really a JPG, PNG or WebP file.`)
      return
    }
    setFileError('')
    p.onUploadImage({ blob: file, url: URL.createObjectURL(file), name: file.name, source: 'upload' })
  }

  const tabs: Array<{ id: InputTab; label: string; icon: typeof Upload }> = [
    { id: 'upload', label: 'Upload', icon: Upload },
    { id: 'webcam', label: 'Webcam', icon: Camera },
  ]

  return (
    <div className="card card-face flex h-full flex-col gap-5 p-5 sm:p-6">
      <CardTitle title={p.title ?? 'Input image'} subtitle="Upload a photo or capture one with your webcam." />

      <div>
        <div role="tablist" aria-label="Image source" className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
          {tabs.map((t) => {
            const active = p.tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={active}
                aria-controls={`panel-${t.id}`}
                onClick={() => p.onTabChange(t.id)}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors ${
                  active ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                <t.icon className="h-4 w-4" aria-hidden="true" /> {t.label}
              </button>
            )
          })}
        </div>

        <div role="tabpanel" id={`panel-${p.tab}`} aria-labelledby={`tab-${p.tab}`} className="mt-4">
          {p.tab === 'upload' ? (
            p.uploadImage ? (
              <div className="space-y-3">
                <div className="overflow-hidden rounded-xl bg-slate-100">
                  <img src={p.uploadImage.url} alt="Selected image preview" className="mx-auto max-h-72 w-auto" />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-sm text-slate-600" title={p.uploadImage.name}>
                    {p.uploadImage.name}
                  </p>
                  <div className="flex gap-2">
                    <button type="button" className="btn-secondary px-3 py-2" onClick={() => replaceRef.current?.click()} disabled={p.busy}>
                      <RefreshCw className="h-4 w-4" aria-hidden="true" /> Replace
                    </button>
                    <button type="button" className="btn-ghost px-3 py-2" onClick={() => p.onUploadImage(null)} disabled={p.busy} aria-label="Remove image">
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <input
                    ref={replaceRef}
                    type="file"
                    accept={ACCEPT_ATTR}
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden="true"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) handleFile(f)
                      e.target.value = ''
                    }}
                  />
                </div>
              </div>
            ) : (
              <UploadZone onFile={handleFile} disabled={p.busy} />
            )
          ) : (
            <WebcamCapture captured={p.webcamImage} onCapture={p.onWebcamImage} onRetake={() => p.onWebcamImage(null)} disabled={p.busy} />
          )}
          {fileError && (
            <Callout tone="error" role="alert" className="mt-3">
              {fileError}
            </Callout>
          )}
        </div>
      </div>

      {p.tab === 'upload' && <SampleFaces onPick={(img) => p.onUploadImage(img)} disabled={p.busy} />}

      <div className="mt-auto space-y-4 border-t border-slate-100 pt-4">
        <Switch
          checked={p.autoCrop}
          onChange={p.onAutoCropChange}
          label="Auto-crop face"
          description="Detect the largest face and crop around it before prediction (recommended)."
          disabled={p.busy}
        />
        {!p.hideAnalyse && (
          <>
            <button type="button" className="btn-primary w-full py-3 text-base" onClick={p.onAnalyse} disabled={!image || p.busy}>
              {p.busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ScanFace className="h-5 w-5" aria-hidden="true" />}
              {p.busy ? 'Analysing…' : 'Analyse emotion'}
            </button>
            {!image && <p className="-mt-2 text-center text-xs text-slate-500">Add an image to enable analysis.</p>}
          </>
        )}
      </div>
    </div>
  )
}
