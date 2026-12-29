import { useState } from 'react'
import { Link } from 'react-router-dom'
import ConcernDecision, { useConcernTitle } from '../../components/ConcernDecision.jsx'
import OrgLayout from '../../components/OrgLayout.jsx'
import { EmptyState } from '../../components/states.jsx'
import { Avatar, Button, FlightPath, InfoTip, focusOn } from '../../components/ui.jsx'
import { useApp } from '../../state.jsx'

const ADJUST = ['Allow nearby airports', 'Drop "non-stop only"', 'Require a tighter arrival match']
const TIER_ORDER = { low: 0, average: 1, high: 2 }
const SORTS = {
  fit: { label: "Romi's order", fn: (a, b) => b.rank - a.rank },
  price: { label: 'Lowest price tier', fn: (a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier] },
  spread: { label: 'Closest arrivals', fn: (a, b) => a.spreadMin - b.spreadMin },
}
const minutes = (t) => {
  const [, h, m] = t.match(/(\d+):(\d+)/)
  return Number(h) * 60 + Number(m)
}

// One package. Arrival times are shared, everything about money, airlines and
// home cities stays with each traveler (audit fix C1).
function PackageCard({ p, selected, onSelect, open, onToggle, travelers, withinHours }) {
  const flights = [...p.flights].sort((a, b) => minutes(a.arrives) - minutes(b.arrives))
  const outside = p.spreadMin > withinHours * 60
  return (
    <li className={`package ${selected ? 'is-selected' : ''}`}>
      <label className="package__pick">
        <input type="radio" name="package" checked={selected} onChange={onSelect} aria-describedby={`pkg-${p.id}-facts`} />
        <span className="radio-dot" aria-hidden="true" />
        <span className="package__text">
          <span className="package__title">
            <span>Package {p.id}: {p.title}</span>
            {p.pick && <span className="badge badge--suggest">Romi's suggestion</span>}
          </span>
          <span className="small block">{p.summary}</span>
        </span>
      </label>
      <dl className="facts" id={`pkg-${p.id}-facts`}>
        <div><dt>Everyone lands within</dt><dd>{p.spread}{outside && <span className="facts__warn"> over your {withinHours}-hour limit</span>}</dd></div>
        <div><dt>Price for this route</dt><dd className="cap">{p.tier}</dd></div>
      </dl>
      <button type="button" className="btn btn--ghost package__toggle" aria-expanded={open} aria-controls={`pkg-${p.id}-body`} onClick={onToggle}>
        {open ? 'Hide arrival times' : 'See arrival times'}
        <span className="sr-only"> for package {p.id}</span>
      </button>
      <div id={`pkg-${p.id}-body`} hidden={!open}>
        <ul className="arrivals">
          {flights.map((f) => {
            const t = travelers.find((x) => x.id === f.who)
            return (
              <li key={f.who}>
                <Avatar person={t} size="sm" />
                <span>{t.name.split(' ')[0]}{t.you && ' (you)'}</span>
                <strong>{f.arrives}</strong>
              </li>
            )
          })}
        </ul>
        <p className="muted small">Local time in Barcelona, the day after departure. Airlines, routes and fares are private to each traveler.</p>
      </div>
    </li>
  )
}

// TM-08 · Flight coordination
export default function Flights() {
  const { travelers, stats, packages, datesLocked, lockedWindow, selectedPackage, setSelectedPackage, packageSent, setPackageSent, concern, notify, log } = useApp()
  const concernTitle = useConcernTitle()
  const [sort, setSort] = useState('fit')
  const [expanded, setExpanded] = useState({})
  const [adjust, setAdjust] = useState({})
  const [within, setWithin] = useState('2')
  const [search, setSearch] = useState(null) // null | 'loading' | 'none'
  const searchAgain = () => {
    if (search === 'loading') return
    setSearch('loading')
    setTimeout(() => setSearch('none'), 1200)
  }
  const changes = Object.values(adjust).filter(Boolean).length

  if (!datesLocked) {
    return (
      <OrgLayout title="Flights">
        <EmptyState title="Lock your dates first" action={<Button to="/trip/dates">Go to dates</Button>}>
          Romi compares flights once the group has dates. {stats.dates} of {stats.total} travelers have answered so far.
        </EmptyState>
      </OrgLayout>
    )
  }

  if (concern?.status === 'open') {
    return (
      <OrgLayout title={concernTitle} lede="Private to you. The group hasn't been told, and booking is on hold until you choose.">
        <ConcernDecision />
      </OrgLayout>
    )
  }

  const sorted = [...packages].sort(SORTS[sort].fn)
  const fits = packages.filter((p) => p.spreadMin <= Number(within) * 60).length
  const send = () => {
    setPackageSent(true)
    log('you', `sent Package ${selectedPackage} to the group`)
    notify(`Package ${selectedPackage} sent to all ${stats.total} travelers for approval.`, {
      actionLabel: 'Undo',
      onAction: () => {
        setPackageSent(false)
        focusOn('packages-title')
      },
    })
    focusOn('sent-title')
  }

  return (
    <OrgLayout
      title={packageSent ? 'Flight approvals' : 'Choose a flight package'}
      lede={packageSent ? `Dates are locked for ${lockedWindow.short}.` : `For ${lockedWindow.short}. Everyone approves their own flight before Romi books.`}
      primary={
        packageSent ? (
          <Button to="/approve" variant="secondary">See the traveler's view</Button>
        ) : (
          <Button onClick={send}>Send Package {selectedPackage} to the group</Button>
        )
      }
    >
      {packageSent && (
        <section className="sent" aria-labelledby="sent-title">
          <FlightPath />
          <h2 id="sent-title" className="h3" tabIndex={-1}>{stats.approved === stats.total ? `Everyone approved Package ${selectedPackage}` : `Package ${selectedPackage} is with the group`}</h2>
          {concern?.status === 'exploring' && <p>You're comparing other dates privately. <Link to="/trip/dates" className="link">Back to comparing</Link></p>}
          <p><strong className="big-num">{stats.approved}</strong> of {stats.total} have approved. {stats.approved === stats.total ? 'Ready to book.' : 'Romi books once everyone signs off.'}</p>
          <span className="mini-bar mini-bar--light" aria-hidden="true"><span style={{ width: `${(stats.approved / stats.total) * 100}%` }} /></span>
          {stats.approved < stats.total && <p className="small">Need someone to move faster? <Link to="/trip/travelers" className="link">Go to travelers</Link></p>}
        </section>
      )}

      <section aria-labelledby="packages-title">
        <div className="split-head">
          <h2 id="packages-title" className="h3" tabIndex={-1}>3 packages</h2>
          <InfoTip label="How Romi orders these">Packages where everyone lands close together come first. Romi also checks each option against private budgets, and never says whose.</InfoTip>
        </div>
        <div className="filters">
          <label className="field">
            <span className="field__label">Sort by</span>
            <select className="input" value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field__label">Everyone lands within</span>
            <select className="input" value={within} onChange={(e) => setWithin(e.target.value)}>
              <option value="1">1 hour</option>
              <option value="2">2 hours</option>
              <option value="3">3 hours</option>
            </select>
          </label>
        </div>
        <p className="muted small" role="status">{fits === 0 ? 'No package is that close together.' : `${fits} of ${packages.length} packages ${fits === 1 ? 'fits' : 'fit'}.`} Ranked from sample data.</p>
        <fieldset>
          <legend className="sr-only">Choose a package</legend>
          <ul className="package-list">
            {sorted.map((p) => (
              <PackageCard
                key={p.id}
                p={p}
                travelers={travelers}
                withinHours={Number(within)}
                selected={selectedPackage === p.id}
                onSelect={() => {
                  setSelectedPackage(p.id)
                  if (packageSent) {
                    setPackageSent(false)
                    notify(`Package ${selectedPackage} was withdrawn. Send Package ${p.id} when you're ready.`)
                  }
                }}
                open={!!expanded[p.id]}
                onToggle={() => setExpanded({ ...expanded, [p.id]: !expanded[p.id] })}
              />
            ))}
          </ul>
        </fieldset>
      </section>

      <section className="adjust" aria-labelledby="adjust-title">
        <h2 id="adjust-title" className="h3">Nothing quite right?</h2>
        <div className="chip-row">
          {ADJUST.map((a) => (
            <button key={a} type="button" className="toggle-chip" aria-pressed={!!adjust[a]} onClick={() => { setAdjust({ ...adjust, [a]: !adjust[a] }); setSearch(null) }}>
              {a}
            </button>
          ))}
        </div>
        {changes > 0 && (
          <Button variant="secondary" aria-disabled={search === 'loading'} onClick={searchAgain}>
            {search === 'loading' ? 'Searching' : `Search again with ${changes} change${changes > 1 ? 's' : ''}`}
          </Button>
        )}
        <p role="status" className="small">
          {search === 'loading' && 'Checking the sample flights.'}
          {search === 'none' && 'No other packages in the sample data match. These 3 are the full set.'}
        </p>
      </section>
    </OrgLayout>
  )
}
