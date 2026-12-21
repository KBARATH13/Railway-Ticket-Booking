import type { MouseEvent, ReactNode } from 'react'
import type { UserProfile } from '../types'
import '../Styles/RailwayLayout.css'

interface RailwayLayoutProps {
  activePath: string
  children: ReactNode
}

interface RailwayLinkProps {
  href: string
  className?: string
  children: ReactNode
  'aria-current'?: 'page'
}

function navigate(to: string): void {
  window.history.pushState(null, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function getUser(): UserProfile | null {
  const rawUser = window.localStorage.getItem('user')
  if (!rawUser) return null

  try {
    const user: unknown = JSON.parse(rawUser)
    if (
      typeof user === 'object' &&
      user !== null &&
      'name' in user &&
      typeof user.name === 'string' &&
      'email' in user &&
      typeof user.email === 'string'
    ) {
      return { name: user.name, email: user.email }
    }
  } catch {
    return null
  }

  return null
}

function clearSession(): void {
  window.localStorage.removeItem('token')
  window.localStorage.removeItem('user')
}

export function RailwayLink({
  href,
  className,
  children,
  'aria-current': ariaCurrent,
}: RailwayLinkProps) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }

    const destination = new URL(href, window.location.origin)
    if (destination.origin !== window.location.origin) return

    event.preventDefault()
    navigate(`${destination.pathname}${destination.search}${destination.hash}`)
  }

  return (
    <a
      href={href}
      className={className}
      aria-current={ariaCurrent}
      onClick={handleClick}
    >
      {children}
    </a>
  )
}

const authenticatedLinks = [
  { href: '/trains.html', label: 'Book Tickets', active: '/trains.html' },
  { href: '/book.html', label: 'Trains', active: '/book.html' },
  {
    href: '/booking-history.html',
    label: 'History',
    active: '/booking-history.html',
  },
]

export function RailwayLayout({ activePath, children }: RailwayLayoutProps) {
  const user = getUser()
  const signedIn = Boolean(window.localStorage.getItem('token') && user?.name)
  const onAuthPage =
    activePath.endsWith('/login.html') ||
    activePath.endsWith('/login') ||
    activePath.endsWith('/register.html') ||
    activePath.endsWith('/register')

  function logout() {
    clearSession()
    navigate('/index.html')
  }

  return (
    <>
      <header className="site-header">
        <div className="header-top">
          <RailwayLink className="brand" href="/index.html">
            BARATH RAILWAY
          </RailwayLink>
          {signedIn && user && (
            <div className="user-profile">
              <span className="user-name">Hi, {user.name}</span>
              <button className="logout-link" type="button" onClick={logout}>
                Logout
              </button>
            </div>
          )}
        </div>
        <nav className="site-nav" aria-label="Main navigation">
          <RailwayLink
            className={`nav-link${activePath.endsWith('/index.html') ? ' active' : ''}`}
            href="/index.html"
            aria-current={activePath.endsWith('/index.html') ? 'page' : undefined}
          >
            Home
          </RailwayLink>
          {signedIn &&
            authenticatedLinks.map((link) => (
              <RailwayLink
                key={link.href}
                className={`nav-link${activePath.endsWith(link.active) ? ' active' : ''}`}
                href={link.href}
                aria-current={
                  activePath.endsWith(link.active) ? 'page' : undefined
                }
              >
                {link.label}
              </RailwayLink>
            ))}
          {!signedIn && !onAuthPage && (
            <RailwayLink
              className="nav-link"
              href={`/login.html?redirect=${encodeURIComponent(activePath)}`}
            >
              Login / Register
            </RailwayLink>
          )}
        </nav>
      </header>
      <main className="site-main">{children}</main>
      <footer className="site-footer">
        <p>© 2026 Barath Railway Booking Platform. All rights reserved.</p>
      </footer>
    </>
  )
}
