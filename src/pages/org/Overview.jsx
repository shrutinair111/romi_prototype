import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { useConcernTitle } from '../../components/ConcernDecision.jsx'
import NudgeDialog from '../../components/NudgeDialog.jsx'
import OrgLayout from '../../components/OrgLayout.jsx'
import { Icon } from '../../components/icons.jsx'
import { Avatar, Button, listNames } from '../../components/ui.jsx'
import { TODAY } from '../../data.js'
import { useApp } from '../../state.jsx'

const WORD = { done: 'Done', pending: 'Pending', no: 'Not yet', skipped: 'Skipped' }

export function personStates(t) {
  if (t.joined !== 'yes') return { dates: 'no', budget: 'no', flight: 'no' }
  return {
    dates: Object.keys(t.availability || {}).length ? 'done' : 'pending',
    budget: t.budget === 'done' ? 'done' : t.budget === 'skipped' ? 'skipped' : 'pending',
    flight: t.flight ? 'done' : 'pending',
  }
}

export function ActivityFeed() {
  const { activity, travelers } = useApp()
  if (travelers.length === 1) return <p className="muted small">Nothing yet. Answers and approvals show up here.</p>
  return (
    <ul className="activity">
      {activity.slice(0, 5).map((a) => {
        const p = travelers.find((t) => t.id === a.who)
        const name = a.who === 'you' ? 'You' : a.who === 'romi' ? 'Romi' : p?.name.split(' ')[0]
        return (
          <li key={a.id}>
            {a.who === 'romi' ? (
              <span className="avatar avatar--sm avatar--romi" aria-hidden="true">R</span>
            ) : (
              <Avatar person={a.who === 'you' ? { initial: 'Y', color: '#4A7A86' } : p} size="sm" />
            )}
            <span>
              <span className="block"><strong>{name}</strong> {a.text}</span>
              <span className="muted small">{a.when}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

// TM-10 · Trip overview dashboard. The top card is always the single next decision.
export default function Overview() {
  const { trip, travelers, stats, datesLocked, lockedWindow, packageSent, selectedPackage, concern, draft, resent, setResent, notify, log } = useApp()
  const [nudgeFor, setNudgeFor] = useState([])
  const closeNudge = useCallback(() => setNudgeFor([]), [])

  const days = Math.round((new Date(`${(lockedWindow || stats.best).start}T12:00:00`) - TODAY) / 86400000)
  const first = (t) => t.name.split(' ')[0]
  const notOpened = travelers.filter((t) => t.joined !== 'yes')
  const budgetPending = travelers.filter((t) => t.joined === 'yes' && t.budget === 'pending')

  const resend = (t) => {
    setResent((r) => ({ ...r, [t.id]: true }))
    log('you', `re-sent ${first(t)}'s invite by text`)
    notify(`Invite re-sent to ${first(t)} by text message.`)
  }

  const concernTitle = useConcernTitle()
  const next = concern?.status === 'open'
    ? { private: true, title: concernTitle, body: "The group hasn't been told. Keep the package, or look at other dates.", action: <Button to="/trip/flights">Decide privately</Button> }
    : travelers.length === 1
    ? { title: 'Invite your group', body: 'Add at least one person and Romi starts collecting dates.', action: <Button to="/trip/travelers">Add travelers</Button> }
    : !datesLocked
    ? { title: 'Lock your trip dates', body: `${stats.dates} of ${stats.total} have answered. Romi suggests ${stats.best.short}.`, action: <Button to="/trip/dates">Choose the dates</Button> }
    : !packageSent
      ? { title: 'Pick a flight package', body: `Romi compared 3 for ${lockedWindow.short}. Your pick goes to the group for approval.`, action: <Button to="/trip/flights">Compare packages</Button> }
      : stats.approved < stats.total
        ? { calm: true, title: 'Waiting on flight approvals', body: `${stats.approved} of ${stats.total} have approved Package ${selectedPackage}. Nothing for you to do right now.`, action: <Button to="/trip/flights" variant="secondary">View approvals</Button> }
        : { calm: true, title: 'Everyone approved', body: `Package ${selectedPackage} is ready to book for all ${stats.total} travelers.`, action: <Button to="/trip/flights" variant="secondary">View package</Button> }

  const waiting = [
    budgetPending.length > 0 && {
      id: 'budget',
      title: `${listNames(budgetPending.map(first))} ${budgetPending.length > 1 ? "haven't" : "hasn't"} set a budget`,
      body: 'Romi reminds them again in 4 hours.',
      action: <Button size="sm" variant="secondary" onClick={() => setNudgeFor(budgetPending)}>{budgetPending.length === 2 ? 'Nudge both' : 'Nudge'}<span className="sr-only"> about budget</span></Button>,
    },
    ...notOpened.map((t) => ({
      id: `open-${t.id}`,
      title: `${first(t)} hasn't opened the invite`,
      body: resent[t.id] ? 'Re-sent by text just now.' : 'A text might reach them faster.',
      action: <Button size="sm" variant="secondary" onClick={() => resend(t)} disabled={!!resent[t.id]}>{resent[t.id] ? 'Sent' : 'Re-send'}<span className="sr-only"> invite to {first(t)}</span></Button>,
    })),
  ].filter(Boolean)

  const progress = [['Joined', stats.joined], ['Dates', stats.dates], ['Budget', stats.budgetDone + stats.budgetSkipped], ['Flight prefs', stats.flight]]
  const plan = [
    { id: 'dates', name: 'Dates', to: '/trip/dates', line: datesLocked ? `Locked for ${lockedWindow.short}` : `${stats.dates} of ${stats.total} have answered` },
    { id: 'flights', name: 'Flights', to: datesLocked ? '/trip/flights' : null, line: !datesLocked ? 'Starts once dates are locked' : packageSent ? `Package ${selectedPackage}, ${stats.approved} of ${stats.total} approved` : '3 packages to compare' },
    { id: 'budget', name: 'Budget', line: `${stats.budgetDone} of ${stats.total} set, private to each person` },
    { id: 'stays', name: 'Stays', line: draft.tools.stays ? 'Starts once flights are picked' : 'Add anytime' },
    { id: 'itinerary', name: 'Itinerary', line: draft.tools.itinerary ? 'Starts once dates are locked' : 'Add anytime' },
    { id: 'expenses', name: 'Expenses', line: draft.tools.expenses ? 'Starts when you travel' : 'Add anytime' },
  ]

  return (
    <OrgLayout
      title={trip.name}
      lede={`${trip.destination} · ${trip.datesLong} · ${stats.total} traveler${stats.total === 1 ? '' : 's'}`}
      actions={
        <>
          <Button variant="secondary" to="/trip/travelers">Add traveler</Button>
          <Button variant="secondary" onClick={() => notify(`Update shared: ${stats.dates} of ${stats.total} have answered on dates.`)}>Share update</Button>
        </>
      }
      aside={
        <>
          <section aria-labelledby="status-title">
            <h2 id="status-title" className="eyebrow">Who has done what</h2>
            <table className="status-table">
              <caption className="sr-only">What each traveler has completed, not what they answered</caption>
              <thead>
                <tr><th scope="col">Traveler</th><th scope="col">Dates</th><th scope="col">Budget</th><th scope="col">Flight</th></tr>
              </thead>
              <tbody>
                {travelers.map((t) => {
                  const s = personStates(t)
                  return (
                    <tr key={t.id}>
                      <th scope="row"><Avatar person={t} size="sm" />{first(t)}</th>
                      {['dates', 'budget', 'flight'].map((k) => <td key={k} className={`word--${s[k]}`}>{WORD[s[k]]}</td>)}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
          <section aria-labelledby="activity-title">
            <h2 id="activity-title" className="eyebrow">Recent activity</h2>
            <ActivityFeed />
          </section>
        </>
      }
    >
      <section className={`next ${next.calm ? 'next--calm' : ''}`} aria-labelledby="next-title">
        <div>
          <p className="small">{next.private ? 'Private to you' : next.calm ? 'On track' : 'Your next step'}</p>
          <h2 id="next-title">{next.title}</h2>
          <p>{next.body}</p>
        </div>
        {next.action}
      </section>

      {waiting.length > 0 && (
        <section aria-labelledby="waiting-title">
          <h2 id="waiting-title" className="h3">Waiting on others</h2>
          <ul className="rows">
            {waiting.map((n) => (
              <li key={n.id}>
                <span className="rows__text"><span className="strong block">{n.title}</span><span className="small">{n.body}</span></span>
                {n.action}
              </li>
            ))}
          </ul>
        </section>
      )}

      {travelers.length > 1 && <section aria-labelledby="progress-title">
        <div className="split-head">
          <h2 id="progress-title" className="h3">{stats.planning}% planned</h2>
          <p className="small">{days} days to go</p>
        </div>
        <ul className="progress-grid">
          {progress.map(([label, n]) => (
            <li key={label}>
              <span className="split-head"><span>{label}</span><strong>{n} of {stats.total}</strong></span>
              <span className="mini-bar mini-bar--light" aria-hidden="true"><span style={{ width: `${(n / stats.total) * 100}%` }} /></span>
            </li>
          ))}
        </ul>
      </section>}

      <section aria-labelledby="tools-title">
        <div className="split-head">
          <h2 id="tools-title" className="h3">The plan</h2>
          <Button variant="ghost" to="/new/tools">Add a tool</Button>
        </div>
        <ul className="rows">
          {plan.map((m) => {
            const text = <><span className="strong block">{m.name}</span><span className="small">{m.line}</span></>
            return (
              <li key={m.id}>
                <Icon name={m.id} />
                {m.to ? <Link to={m.to} className="rows__text">{text}</Link> : <span className="rows__text">{text}</span>}
              </li>
            )
          })}
        </ul>
      </section>

      <NudgeDialog people={nudgeFor} onClose={closeNudge} />
    </OrgLayout>
  )
}
