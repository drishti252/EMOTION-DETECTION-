import { useCallback, useEffect, useRef, useState } from 'react'
import type { SelectedImage } from '../lib/image'

/** Selected-image state that revokes its object URL when replaced or unmounted. */
export function useSelectedImage() {
  const [image, setImage] = useState<SelectedImage | null>(null)
  const ref = useRef<SelectedImage | null>(null)
  const set = useCallback((next: SelectedImage | null) => {
    if (ref.current && ref.current.url !== next?.url) URL.revokeObjectURL(ref.current.url)
    ref.current = next
    setImage(next)
  }, [])
  useEffect(
    () => () => {
      if (ref.current) URL.revokeObjectURL(ref.current.url)
    },
    [],
  )
  return [image, set] as const
}
