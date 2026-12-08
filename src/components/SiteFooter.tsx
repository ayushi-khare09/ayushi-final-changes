import { useAuth } from '../auth/AuthContext'

/**
 * One line, with no links: the top bar (signed out) and the sidebar (signed in) already
 * carry the navigation, so the footer does not repeat it.
 */
export function SiteFooter() {
  const { user } = useAuth()
  return (
    <footer className={user ? 'site-footer' : 'site-footer site-footer-public'}>
      <div className="site-footer-inner">
        <p>© {new Date().getFullYear()} Stratum.{!user && ' Plan, build and document your academic project with an AI mentor.'}</p>
      </div>
    </footer>
  )
}
