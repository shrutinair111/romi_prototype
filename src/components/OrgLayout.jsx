import { Link, NavLink } from 'react-router-dom'
import { otherTrips } from '../data.js'
import { useApp } from '../state.jsx'
import { Icon } from './icons.jsx'
import { ErrorState, LoadingState, usePreviewState } from './states.jsx'
import { Logo } from './ui.jsx'

/**
 * Shell for the organizer's trip workspace (TM-06 to TM-10).
 * Desktop: dark sidebar with trips + trip navigation. Mobile: top bar + scrollable tab row.
 */
export default function OrgLayout({ title, lede, badge, actions, primary, hero, children, aside }) {
  const { trip, stats, travelers } = useApp()
  const preview = usePreviewState()
  const blocked = preview === 'loading' || preview === 'error'
  if (blocked) {
    // Title and navigation stay put, so people can still move around.
    children = preview === 'loading' ? <LoadingState what={title} /> : <ErrorState heading="We couldn't load this part of your trip" />
    lede = badge = actions = primary = aside = null
  }
  const pending = travelers.filter((t) => !t.you && (t.joined !== 'yes' || t.budget === 'pending' || !t.flight)).length
  const nav = [
    { to: '/trip', label: 'Overview', icon: 'overview', end: true },
    { to: '/trip/travelers', label: 'Travelers', icon: 'travelers', badge: pending },
    { to: '/trip/dates', label: 'Dates', icon: 'dates' },
    { to: '/trip/flights', label: 'Flights', icon: 'flights' },
  ]
  const soon = [
    { label: 'Budget', icon: 'budget' },
    { label: 'Stays', icon: 'stays' },
  ]
  const links = (
    <>
      {nav.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.end} className="org-nav__link">
          <Icon name={n.icon} />
          <span>{n.label}</span>
          {n.badge ? (
            <span className="org-nav__badge">
              {n.badge}
              <span className="sr-only"> need attention</span>
            </span>
          ) : null}
        </NavLink>
      ))}
      {soon.map((n) => (
        <span key={n.label} className="org-nav__link org-nav__link--soon" aria-disabled="true">
          <Icon name={n.icon} />
          <span>{n.label}</span>
          <span className="org-nav__soon">Soon</span>
        </span>
      ))}
    </>
  )

  return (
    <div className="shell shell--org">
      <aside className="sidebar" aria-label="Trips and navigation">
        <Link to="/" className="sidebar__logo" aria-label="Romi home">
          <Logo onDark height={44} />
        </Link>
        <section aria-labelledby="my-trips">
          <p id="my-trips" className="eyebrow eyebrow--dark">My trips</p>
          <ul className="trip-list">
            <li className="trip-list__item trip-list__item--active">
              <Link to="/trip" aria-current="true">
                <span className="trip-list__name">{trip.name}</span>
                <span className="trip-list__when">{trip.datesLong}</span>
                <span className="mini-bar" aria-hidden="true"><span style={{ width: `${stats.planning}%` }} /></span>
                <span className="sr-only">{stats.planning}% planned</span>
              </Link>
            </li>
            {otherTrips.map((t) => (
              <li key={t.name} className="trip-list__item">
                <span className="trip-list__name">{t.name}</span>
                <span className="trip-list__when">{t.when}</span>
                <span className="mini-bar" aria-hidden="true"><span style={{ width: `${t.progress * 100}%` }} /></span>
              </li>
            ))}
          </ul>
          <Link to="/new/basics" className="new-trip">+ New trip</Link>
        </section>
        <nav className="org-nav" aria-label={`${trip.name} sections`}>
          <p className="eyebrow eyebrow--dark">Barcelona</p>
          {links}
        </nav>
        <div className="sidebar__user">
          <span className="avatar" style={{ background: '#4A7A86' }} aria-hidden="true">A</span>
          <span>
            <span className="block strong-light">{trip.organizer}</span>
            <span className="sidebar__email">{trip.organizerEmail}</span>
          </span>
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar topbar--org">
          <Link to="/" className="topbar__logo" aria-label="Romi home">
            <Logo height={32} />
          </Link>
          <p className="topbar__count">{trip.name}</p>
        </header>
        <nav className="org-tabs" aria-label={`${trip.name} sections`}>
          {links}
        </nav>

        {hero}
        {title && (
          <div className="page-head">
            <div>
              <div className="page-head__title">
                <h1 className="h1-sm">{title}</h1>
                {badge}
              </div>
              {lede && <p className="muted">{lede}</p>}
            </div>
            <div className="page-head__actions">
              {actions}
              {primary && <div className="only-wide">{primary}</div>}
            </div>
          </div>
        )}
        <div className={`content content--org ${aside ? 'content--split content--org-split' : ''}`}>
          <main id="main" className="content__main">
            {children}
          </main>
          {aside && <aside className="content__aside">{aside}</aside>}
        </div>
        {/* On phones the main action sits in a bottom bar, last in the reading order. */}
        {primary && <div className="action-bar only-narrow">{primary}</div>}
      </div>
    </div>
  )
}
