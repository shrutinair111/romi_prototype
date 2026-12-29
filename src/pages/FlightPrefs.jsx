import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { Icon } from '../components/icons.jsx'
import { Button, Note, listNames } from '../components/ui.jsx'
import { budgetRows } from '../budget.js'
import { arrivalTimes, flightPrefs, groupArrivals } from '../data.js'
import { useTraveler } from '../state.jsx'

function SearchSummary({ prefs, budget }) {
  // Listed in time order, whatever order they were picked in.
  const picked = arrivalTimes.filter((a) => prefs.arrival.includes(a.id)).map((a) => a.label.toLowerCase())
  const arrival = picked.length ? listNames(picked).replace(' and ', ' or ') : 'any time'
  const flightMax = budgetRows(budget).find((r) => r.id === 'flights').high
  const items = [
    `Departures from AUS${prefs.nearby ? ' or SAT' : ''}`,
    picked.length ? `Landing in BCN in the ${arrival}` : 'Landing in BCN at any time',
    prefs.checks.noRedEye && 'No red-eye flights',
    prefs.checks.direct && 'Direct flights only',
    "Within group's 2-hour landing window",
    budget.saved && budget.preset !== 'flexible' ? `Flights up to $${flightMax.toLocaleString('en-US')} (only you see this)` : 'Any price, since you have no limit set',
  ].filter(Boolean)
  return (
    <>
      <h2 className="eyebrow">What Romi will search for</h2>
      <div className="summary-card">
        <ul className="checklist">
          {items.map((t) => (
            <li key={t}>
              <span aria-hidden="true">✓</span> {t}
            </li>
          ))}
        </ul>
      </div>
      <h2 className="eyebrow">Group arrival sync</h2>
      <div className="sync-card">
        <p>5 travelers · land within 2 hrs</p>
        <div className="sync-card__avatars" aria-hidden="true">
          {groupArrivals.map((g) => (
            <span key={g.initial} className="avatar avatar--sm" style={{ background: g.color }}>{g.initial}</span>
          ))}
          <span className="avatar avatar--sm avatar--you">You</span>
        </div>
        <p>Romi pairs your arrival with the group's window, so no one waits alone at BCN.</p>
      </div>
      <Note>
        <strong>What Alex sees:</strong> arrival times only. Never your flight cost, never your departure city.
      </Note>
    </>
  )
}

export default function FlightPrefs() {
  const { prefs, setPrefs, budget, stats, log, notify } = useTraveler()
  const navigate = useNavigate()
  const toggleCheck = (id) => setPrefs({ ...prefs, checks: { ...prefs.checks, [id]: !prefs.checks[id] } })

  // An empty list means no preference, so the two can never contradict each other.
  const toggleArrival = (id) =>
    setPrefs({ ...prefs, arrival: prefs.arrival.includes(id) ? prefs.arrival.filter((a) => a !== id) : [...prefs.arrival, id] })

  return (
    <Layout
      step={2}
      backTo="/budget"
      progress={{ done: stats.flight, total: stats.total, label: 'have set flight preferences' }}
      aside={<SearchSummary prefs={prefs} budget={budget} />}
      actions={
        <div className="action-bar__buttons">
          <Button to="/budget" variant="secondary">Back</Button>
          <Button
            onClick={() => {
              setPrefs({ ...prefs, saved: true })
              log('marcus', 'set flight preferences')
              notify("You're all set. Romi will send your flight for review once Alex picks a package.")
              navigate('/approve')
            }}
          >
            Finish
          </Button>
        </div>
      }
    >
      <h1>Where are you flying from?</h1>
      <p className="lede">We'll line up arrivals so the group lands within a 2-hour window.</p>

      <h2 className="field__label">Home airport</h2>
      <div className="airport-card">
        <span className="airport-card__icon" aria-hidden="true"><Icon name="flights" /></span>
        <div>
          <p className="strong">Austin–Bergstrom (AUS)</p>
          <p className="muted small">Austin, Texas</p>
        </div>
        <span className="badge badge--green">Confirmed</span>
      </div>

      <div className="switch-row">
        <button
          type="button"
          role="switch"
          aria-checked={prefs.nearby}
          aria-labelledby="nearby-label"
          aria-describedby="nearby-note"
          className="switch"
          onClick={() => setPrefs({ ...prefs, nearby: !prefs.nearby })}
        >
          <span />
        </button>
        <div>
          <p id="nearby-label" className="strong">Include nearby airports</p>
          <p id="nearby-note" className="muted small">
            {prefs.nearby ? 'San Antonio (SAT) included, adds 1 alternate.' : 'Only AUS will be searched.'}
          </p>
        </div>
      </div>

      <fieldset>
        <legend className="field__label">When do you prefer to arrive? <span className="muted">Pick all that work.</span></legend>
        <div className="chip-row">
          {arrivalTimes.map((a) => (
            <label key={a.id} className="chip chip--stacked">
              <input
                type="checkbox"
                checked={prefs.arrival.includes(a.id)}
                onChange={() => toggleArrival(a.id)}
              />
              <span className="chip__label">{a.label}</span>
              <span className="chip__note">{a.note}</span>
              <span className="chip__check" aria-hidden="true"><Icon name="check" size={16} /></span>
            </label>
          ))}
          <label className="chip chip--stacked">
            <input type="checkbox" checked={prefs.arrival.length === 0} onChange={() => setPrefs({ ...prefs, arrival: [] })} />
            <span className="chip__label">No preference</span>
            <span className="chip__note">any time works</span>
            <span className="chip__check" aria-hidden="true"><Icon name="check" size={16} /></span>
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend className="field__label">Any preferences?</legend>
        <div className="stack stack--sm">
          {flightPrefs.map((p) => (
            <label key={p.id} className={`check-card ${p.id === 'ownFlight' ? 'check-card--dashed' : ''}`}>
              <input type="checkbox" checked={!!prefs.checks[p.id]} onChange={() => toggleCheck(p.id)} />
              <span className="check-card__box" aria-hidden="true" />
              <span>
                <span className="strong block">{p.label}</span>
                <span className="muted small">{p.note}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </Layout>
  )
}
