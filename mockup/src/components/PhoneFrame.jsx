import { useEffect, useState } from 'react'

const W = 393
const H = 852

// iPhone 15/16 Pro-sized frame that scales down to fit the browser window.
export default function PhoneFrame({ children, dark }) {
  const [scale, setScale] = useState(1)

  useEffect(() => {
    const fit = () => {
      const s = Math.min(1, (window.innerHeight - 48) / (H + 28), (window.innerWidth - 32) / (W + 28))
      setScale(Math.max(0.5, s))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  const now = new Date()
  const time = `${now.getHours() % 12 || 12}:${String(now.getMinutes()).padStart(2, '0')}`

  return (
    <div className="phone-wrap" style={{ width: (W + 28) * scale, height: (H + 28) * scale }}>
      <div className="phone" style={{ transform: `scale(${scale})` }}>
        <div className="screen">
          <div className={`statusbar ${dark ? 'on-scene' : ''}`}>
            <span className="sb-time">{time}</span>
            <span className="sb-icons">
              <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden>
                <rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor" />
                <rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor" />
                <rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor" />
                <rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor" />
              </svg>
              <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden>
                <path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0L8 11.5Z" fill="currentColor" />
                <path d="M3.4 6.8a6.5 6.5 0 0 1 9.2 0l-1.4 1.4a4.5 4.5 0 0 0-6.4 0L3.4 6.8Z" fill="currentColor" />
                <path d="M1.2 4.6a9.6 9.6 0 0 1 13.6 0l-1.4 1.4a7.6 7.6 0 0 0-10.8 0L1.2 4.6Z" fill="currentColor" />
              </svg>
              <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden>
                <rect x="0.5" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".4" />
                <rect x="2" y="2" width="16" height="9" rx="2" fill="currentColor" />
                <path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" fill="currentColor" opacity=".4" />
              </svg>
            </span>
          </div>
          <div className="island" />
          {children}
          <div className="home-indicator" />
        </div>
      </div>
    </div>
  )
}
