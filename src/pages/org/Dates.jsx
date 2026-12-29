import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useConcernTitle } from '../../components/ConcernDecision.jsx'
import NudgeDialog from '../../components/NudgeDialog.jsx'
import OrgLayout from '../../components/OrgLayout.jsx'
import { EmptyState } from '../../components/states.jsx'
import { Button, Dialog, FlightPath, InfoTip, SeatBar, countsText, focusOn, listNames } from '../../components/ui.jsx'
import { useApp } from '../../state.jsx'

function WindowOption({ w, checked, suggested, onChange }) {
  return (
    <label className={`window-pick ${suggested ? 'window-pick--suggested' : ''}`}>
      <input type="radio" name="window" checked={checked} onChange={onChange} />
      <span className="radio-dot" aria-hidden="true" />
      <span className="window-pick__body">
        {suggested && <span className="small">Romi's suggestion</span>}
        <span className="window-pick__date nowrap">{w.short}</span>
        <span className="muted small">{w.detail}</span>
        <SeatBar counts={w.counts} />
        <span className="window-pick__counts small">{countsText(w.counts)}</span>
        <span className="muted small">Flights are <strong>{w.tier}</strong> for this route</span>
      </span>
    </label>
  )
}

// TM-07 · Group availability. Counts only, never who answered what (audit fix C1).
// The windows are radios, so there is one Lock button and it always names its dates.
export default function Dates() {
  const { travelers, stats, datesLocked, setDatesLocked, lockedWindow, packageSent, setPackageSent, concern, resolveConcern, notify, log } = useApp()
  const concernTitle = useConcernTitle()
  const exploring = concern?.status === 'exploring'
  const [picked, setPicked] = useState(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [nudgeFor, setNudgeFor] = useState([])
  const keepRef = useRef(null)
  const navigate = useNavigate()
  const closeConfirm = useCallback(() => setConfirmOpen(false), [])
  const closeNudge = useCallback(() => setNudgeFor([]), [])

  // While exploring, compare only the other windows. The locked one stays locked.
  const pool = exploring ? stats.heat.filter((w) => w.id !== datesLocked) : stats.heat
  const best = [...pool].sort((a, b) => b.fit - a.fit || b.counts.yes - a.counts.yes)[0]
  const choice = pool.find((w) => w.id === picked) || best
  const options = [best, ...pool.filter((w) => w.id !== best.id)]
  const noReply = travelers.filter((t) => !Object.keys(t.availability || {}).length)
  const waitingOn = listNames(noReply.map((t) => t.name.split(' ')[0]))

  const lock = () => {
    setDatesLocked(choice.id)
    setPackageSent(false)
    setConfirmOpen(false)
    log('you', `${exploring ? 'moved the trip to' : 'locked'} ${choice.short}`)
    notify(exploring ? `Trip moved to ${choice.short}. The group sees new dates, not the reason.` : `Dates locked: ${choice.short}. All ${stats.total} travelers notified.`)
    navigate('/trip/flights')
  }
  const unlock = () => {
    const was = { dates: datesLocked, sent: packageSent }
    setDatesLocked(false)
    setPackageSent(false)
    log('you', 'reopened date voting')
    notify('Dates unlocked. Voting is open again.', {
      actionLabel: 'Undo',
      onAction: () => {
        setDatesLocked(was.dates)
        setPackageSent(was.sent)
        focusOn('locked-title')
      },
    })
    focusOn('options-title')
  }

  if (datesLocked && !exploring) {
    return (
      <OrgLayout title="Dates are locked" lede="Everyone has been told. You can unlock within 24 hours if plans change." primary={<Button to="/trip/flights">Go to flights</Button>} actions={<Button variant="secondary" onClick={unlock}>Unlock dates</Button>}>
        <section className="window-pick window-pick--locked window-list" aria-labelledby="locked-title">
          <div className="window-pick__body">
            <FlightPath />
            <h2 id="locked-title" className="h2" tabIndex={-1}>{lockedWindow.short}</h2>
            <p className="muted small">{lockedWindow.detail}</p>
            <SeatBar counts={lockedWindow.counts} />
            <p className="window-pick__counts small">{countsText(lockedWindow.counts)}</p>
          </div>
        </section>
      </OrgLayout>
    )
  }

  if (stats.dates === 0) {
    return (
      <OrgLayout title="Choose the dates">
        <EmptyState title="No answers yet" action={<Button onClick={() => setNudgeFor(noReply.filter((t) => !t.you))}>Remind everyone</Button>}>
          Date options appear here ranked by group fit as soon as the first person answers. It takes them about 30 seconds.
        </EmptyState>
        <NudgeDialog people={nudgeFor} onClose={closeNudge} />
      </OrgLayout>
    )
  }

  return (
    <OrgLayout
      title={exploring ? 'Compare other dates' : 'Choose the dates'}
      lede={exploring ? `${concernTitle}. Only you can see this. The group still sees ${lockedWindow.short}.` : `${stats.dates} of ${stats.total} have answered. ${noReply.length ? `Lock now, or wait for ${waitingOn}.` : 'You have everything you need.'}`}
      primary={<Button onClick={() => setConfirmOpen(true)}>{exploring ? 'Move to' : 'Lock'} {choice.short}</Button>}
      actions={exploring && <Button variant="secondary" onClick={() => { resolveConcern('kept'); notify(`Keeping ${lockedWindow.short}. Romi will tell that traveler privately.`); focusOn('locked-title') }}>Keep {lockedWindow.short}</Button>}
      aside={
        noReply.length > 0 && (
          <section className="mini-card" aria-labelledby="wait-title">
            <h2 id="wait-title" className="h4">Waiting on {waitingOn}</h2>
            <p className="small">Romi last reminded them 18 hours ago. If you lock now, they'll see the dates as decided.</p>
            <Button variant="secondary" onClick={() => setNudgeFor(noReply)}>Nudge {waitingOn}</Button>
          </section>
        )
      }
    >
      <fieldset>
        <legend id="options-title" className="sr-only" tabIndex={-1}>Date options</legend>
        <div className="window-list">
          {options.map((w) => (
            <WindowOption key={w.id} w={w} suggested={w.id === best.id} checked={choice.id === w.id} onChange={() => setPicked(w.id)} />
          ))}
        </div>
      </fieldset>
      <p className="muted small">
        You see counts, never who answered what, so people can say no honestly.{' '}
        <InfoTip label="How Romi ranks dates">Who is free counts most, then maybes, then flight cost. It is a fixed formula run on this prototype's sample data, not a live AI model.</InfoTip>
      </p>

      <Dialog open={confirmOpen} onClose={closeConfirm} labelledBy="lock-title" describedBy="lock-desc" initialFocusRef={keepRef}>
        <h2 id="lock-title" className="h2">{exploring ? 'Move everyone to' : 'Lock'} {choice.short}{exploring ? '?' : ' for everyone?'}</h2>
        <p id="lock-desc">
          {exploring
            ? `This replaces ${lockedWindow.short}. Everyone gets the new dates and approves a new flight. Romi won't say why the dates changed.`
            : `All ${stats.total} travelers get a notification and Romi starts comparing flights.`}
          {noReply.length > 0 && ` ${waitingOn} ${noReply.length > 1 ? "haven't" : "hasn't"} replied yet, so they'll see these dates as decided.`}
          {choice.counts.no > 0 && ` ${choice.counts.no} traveler${choice.counts.no > 1 ? 's' : ''} can't make these dates.`}
        </p>
        <p className="callout callout--info">You can unlock within 24 hours. After that, unlocking means rebooking flights.</p>
        <div className="dialog__actions">
          <button type="button" ref={keepRef} className="btn btn--secondary" onClick={closeConfirm}>{exploring ? 'Not yet' : 'Keep voting open'}</button>
          <button type="button" className="btn btn--primary" onClick={lock}>{exploring ? 'Move the trip' : 'Lock dates and tell everyone'}</button>
        </div>
      </Dialog>
      <NudgeDialog people={nudgeFor} onClose={closeNudge} />
    </OrgLayout>
  )
}
