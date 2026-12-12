import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { NAV_LINKS } from '../../data/project'
import { HealthPill } from './HealthPill'
import { Logo } from './Logo'

function linkClass({ isActive }: { isActive: boolean }) {
  return [
    'relative rounded-lg px-3 py-2 text-sm font-medium transition-colors',
    isActive ? 'text-white after:absolute after:inset-x-3 after:-bottom-[13px] after:h-[3px] after:rounded-full after:bg-accent-500' : 'text-slate-300 hover:text-white',
  ].join(' ')
}

function mobileLinkClass({ isActive }: { isActive: boolean }) {
  return [
    'block rounded-lg px-3 py-2.5 text-base font-medium',
    isActive ? 'bg-navy-800 text-white' : 'text-slate-300 hover:bg-navy-800 hover:text-white',
  ].join(' ')
}

export function Navbar() {
  const [open, setOpen] = useState(false)
  const location = useLocation()

  // Close the mobile menu after navigating.
  useEffect(() => setOpen(false), [location.pathname])

  return (
    <header className="on-dark sticky top-0 z-40 border-b border-navy-800 bg-navy-900">
      <nav className="container-page flex h-16 items-center justify-between gap-4" aria-label="Main">
        <Link to="/" className="shrink-0 rounded-lg" aria-label="EmotionLens home">
          <Logo />
        </Link>

        <ul className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((l) => (
            <li key={l.to}>
              <NavLink to={l.to} end={l.end} className={linkClass}>
                {l.label}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <HealthPill />
          <button
            type="button"
            className="rounded-lg p-2 text-slate-200 hover:bg-navy-800 md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {open && (
        <div id="mobile-nav" className="border-t border-navy-800 md:hidden">
          <ul className="container-page space-y-1 py-3">
            {NAV_LINKS.map((l) => (
              <li key={l.to}>
                <NavLink to={l.to} end={l.end} className={mobileLinkClass}>
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </header>
  )
}
