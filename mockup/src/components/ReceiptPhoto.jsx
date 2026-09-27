import { useEffect, useRef, useState } from 'react'

const MAX_SIDE = 1400 // plenty to read a receipt, small enough to keep in memory

/** Shrink a photo to a JPEG data URL (phone photos are often 5–12 MB). */
export function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * k)
      canvas.height = Math.round(img.height * k)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read that photo'))
    }
    img.src = url
  })
}

/**
 * Camera button with an iOS-style action menu: take a photo (opens the phone's
 * camera) or choose one from the photo library. Calls onPick with a data URL.
 */
export function PhotoPicker({ onPick, onError, placement = 'up', className = '', label, children }) {
  const [menu, setMenu] = useState(false)
  const camera = useRef(null)
  const library = useRef(null)
  const wrap = useRef(null)

  // Close the menu when tapping anywhere else.
  useEffect(() => {
    if (!menu) return
    const off = (e) => !wrap.current?.contains(e.target) && setMenu(false)
    document.addEventListener('pointerdown', off)
    return () => document.removeEventListener('pointerdown', off)
  }, [menu])

  const onFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // allow picking the same file again
    setMenu(false)
    if (!file) return
    try {
      onPick(await compressPhoto(file))
    } catch (err) {
      onError?.(err.message)
    }
  }

  return (
    <div className="photo-picker" ref={wrap}>
      <button type="button" className={className} onClick={() => setMenu((m) => !m)} aria-label={label} aria-expanded={menu}>
        {children}
      </button>
      {menu && (
        <div className={`photo-pop ${placement}`} role="menu">
          <button type="button" role="menuitem" onClick={() => camera.current.click()}>
            <CameraIcon size={20} /> Take photo
          </button>
          <button type="button" role="menuitem" onClick={() => library.current.click()}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
              <rect x="3" y="4.5" width="18" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
              <circle cx="9" cy="10" r="1.8" fill="currentColor" />
              <path d="m4.5 17.5 5-5 3.5 3.5 2.5-2.5 4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            </svg>
            Choose from Photos
          </button>
        </div>
      )}
      {/* capture="environment" opens the rear camera on phones; desktops fall back to a file picker */}
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
      <input ref={library} type="file" accept="image/*" hidden onChange={onFile} />
    </div>
  )
}

/** Full-screen receipt viewer. Tap the photo to zoom in, drag to look around. */
export function PhotoViewer({ src, title, onClose, onRetake, onRemove }) {
  const [zoom, setZoom] = useState(false)
  return (
    <div className="photo-viewer" role="dialog" aria-label="Receipt photo">
      <header>
        <button type="button" className="pv-close" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </button>
        <b>{title}</b>
        <span />
      </header>
      <div className={`pv-stage ${zoom ? 'zoomed' : ''}`}>
        <img src={src} alt="Receipt" onClick={() => setZoom((z) => !z)} draggable={false} />
      </div>
      <footer>
        <span className="pv-hint">{zoom ? 'Tap to fit' : 'Tap to zoom'}</span>
        {onRetake && (
          <PhotoPicker onPick={onRetake} placement="up" className="pv-btn" label="Replace photo">
            <CameraIcon size={18} /> Replace
          </PhotoPicker>
        )}
        {onRemove && (
          <button type="button" className="pv-btn danger" onClick={onRemove}>
            Remove
          </button>
        )}
      </footer>
    </div>
  )
}

export function CameraIcon({ size = 22 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path
        d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.3l1.4-2h5.6l1.4 2h1.3A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12.5" r="3.4" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}
