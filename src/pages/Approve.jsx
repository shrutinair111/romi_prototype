import { useCallback, useRef, useState } from 'react'
import ConcernDialog from '../components/ConcernDialog.jsx'
import { Icon } from '../components/icons.jsx'
import Layout from '../components/Layout.jsx'
import { EmptyState, usePreviewState } from '../components/states.jsx'
import { Button, Dialog, FlightPath, focusOn } from '../components/ui.jsx'
import { useTraveler } from '../state.jsx'

const START = 6
const END = 12
const pos = (h) => `${((h - START) / (END - START)) * 100}%`
const ticks = ['6 AM', '7 AM', '8 AM', '9 AM', '10 AM', '11 AM', 'noon']

function ArrivalCheck() {
  const { trip, myFlight: f } = useTraveler()
  return (
    <section className="arrival-check" aria-labelledby="ac-title">
      <div className="split-head">
        <p className="eyebrow eyebrow--green">Group arrival check</p>
        <p className="muted small">BCN · {f.to.date}</p>
      </div>
      <h2 id="ac-title" className="h3">
        {f.waitMin ? <>You land {f.waitMin} minutes after the group.</> : <>You land <span className="text-green">with the group</span>.</>}
      </h2>
      {/* Visual timeline is decorative; the sentence below carries the same information. */}
      <div className="timeline" aria-hidden="true">
        <div className="timeline__window" style={{ left: pos(f.groupWindow.start), right: `calc(100% - ${pos(f.groupWindow.end)})` }}>
          <span>Group window · {f.groupWindow.label}</span>
        </div>
        <div className="timeline__line" />
        {f.others.map((g) => (
          <span key={g.id} className="avatar avatar--sm timeline__dot" style={{ left: pos(g.hour), background: g.color }}>
            {g.initial}
          </span>
        ))}
        <span className="avatar timeline__you" style={{ left: pos(f.arrivalHour) }}>{f.traveler[0]}</span>
        <span className="timeline__you-label" style={{ left: pos(f.arrivalHour) }}>You · {f.to.time}</span>
        <div className="timeline__ticks">
          {ticks.map((t, i) => (
            <span key={t} style={{ left: `${(i / 6) * 100}%` }}>{t}</span>
          ))}
        </div>
      </div>
      <p className="callout">
        The rest of the group lands between {f.groupWindow.label} and you land at {f.to.time}. Romi will share a meet-up spot once all {trip.travelerCount} travelers approve.
      </p>
    </section>
  )
}

function BoardingPass() {
  const { trip, myFlight: f } = useTraveler()
  return (
    <section className="pass" aria-label={`Your flight: ${f.airline} ${f.number}`}>
      <div className="pass__head">
        <div>
          <p className="pass__eyebrow">Boarding pass · {f.traveler}</p>
          <p className="pass__trip">{trip.name}</p>
        </div>
        <p className="pass__number">{f.number}</p>
      </div>
      <div className="pass__route">
        <div>
          <p className="pass__label">From</p>
          <p className="pass__code">{f.from.code}</p>
          <p className="muted small">{f.from.city}</p>
          <p className="strong">{f.from.time}</p>
          <p className="muted small">{f.from.date}</p>
        </div>
        <div className="pass__mid">
          <p className="pass__dur">{f.duration} · {f.stops}</p>
          <span className="pass__path" aria-hidden="true" />
          <p className="muted small">{f.airline}</p>
        </div>
        <div className="right">
          <p className="pass__label">To</p>
          <p className="pass__code">{f.to.code}</p>
          <p className="muted small">{f.to.city}</p>
          <p className="strong">{f.to.time} <span className="muted small">local</span></p>
          <p className="muted small">{f.to.date}</p>
        </div>
      </div>
      <dl className="pass__details">
        <div><dt>Class</dt><dd>{f.cabin}</dd></div>
        <div><dt>Baggage</dt><dd>{f.baggage}</dd></div>
        <div><dt>Seat</dt><dd>{f.seat}</dd></div>
        <div><dt>Your cost</dt><dd className="text-green big">${f.cost}</dd></div>
      </dl>
    </section>
  )
}

export default function Approve() {
  const { approval, setApproval, undoLeft, concern, takeBackConcern, packageSent, playToApproval, prefs, selectedPackage, stats, myFlight: f, notify, log, trip } = useTraveler()
  const waiting = usePreviewState() === 'empty' || !packageSent
  const [mode, setMode] = useState(null) // null | 'note'
  const [note, setNote] = useState('')
  const [concernOpen, setConcernOpen] = useState(false)
  const closeConcern = useCallback(() => setConcernOpen(false), [])
  const [confirmOpen, setConfirmOpen] = useState(false)
  const backRef = useRef(null)
  const approvedCount = stats.approved

  const closeDialog = useCallback(() => setConfirmOpen(false), [])

  const undo = () => {
    setApproval(null)
    notify('Approval undone. Nothing was booked.')
    focusOn('resp-title')
  }
  const confirm = () => {
    setApproval('approved')
    setConfirmOpen(false)
    setMode(null)
    log('romi', 'counted a new flight approval')
    notify('Flight approved. You can undo for 10 minutes.', { actionLabel: 'Undo', onAction: undo })
    focusOn('approved-title')
  }

  if (waiting) {
    return (
      <Layout title={trip.name}>
        <h1>{prefs.saved ? "You're all set" : 'No flight to review yet'}</h1>
        <EmptyState title="Alex is choosing with everyone's answers" action={<Button variant="secondary" to="/approve" onClick={() => { playToApproval(); focusOn('your-flight') }}>Skip ahead (demo)</Button>}>
          You don't need to do anything. Romi sends your flight here when Alex picks one, and nothing is booked until you approve it.
        </EmptyState>
      </Layout>
    )
  }

  return (
    <Layout
      actions={
        approval !== 'approved' && (!concern || concern.status === 'kept') && (
          <>
            <p className="action-bar__status">Nothing is booked until you confirm.</p>
            <div className="action-bar__buttons">
              <Button onClick={() => setConfirmOpen(true)}>Approve this flight</Button>
            </div>
          </>
        )
      }
      title={
        <>
          <span className="hide-sm">{approval === 'approved' ? 'You approved · ' : 'Your turn · '}</span>
          <strong>{approvedCount} of {trip.travelerCount} approved</strong>
        </>
      }
      progress={{ done: approvedCount, total: trip.travelerCount, label: 'have approved their flight' }}
    >
      <h1 id="your-flight">Your flight to Barcelona</h1>

      <div className="banner">
        <span className="avatar" style={{ background: '#4A7A86' }} aria-hidden="true">A</span>
        <div>
          <p>
            <strong>Alex picked Package {selectedPackage}</strong> for the group. Review your flight and respond. Romi books only once
            everyone signs off.
          </p>
          <p className="muted small">{approvedCount} of {trip.travelerCount} have approved so far</p>
        </div>
      </div>

      <BoardingPass />
      <ArrivalCheck />

      <section aria-labelledby="resp-title">
        <h2 id="resp-title" className="h3">Your response</h2>
        {approval === 'approved' ? (
          <div className="approved-card">
            <span className="approved-card__icon" aria-hidden="true"><Icon name="check" /></span>
            <div>
              <h3 id="approved-title" className="strong">You approved this flight</h3>
              <FlightPath />
              <p className="muted small">
                Romi books it once all {trip.travelerCount} travelers approve.{' '}
                {undoLeft > 0 ? `You can undo for ${undoLeft} more minute${undoLeft === 1 ? '' : 's'}.` : 'The 10-minute undo window has closed. Message Alex if something changes.'} {note && `Your note to Alex: "${note}"`}
              </p>
            </div>
            {undoLeft > 0 && <Button variant="secondary" onClick={undo}>Undo</Button>}
          </div>
        ) : concern && concern.status !== 'kept' ? (
          <div className="state">
            <h3 id="concern-title" className="strong">Alex has your note</h3>
            <p>Only Alex can see it{concern.named ? ', with your name' : ', without your name'}. Nothing is booked while they decide, and the group hasn't been told.</p>
            <Button variant="secondary" onClick={() => { takeBackConcern(); notify('Note taken back. Alex no longer sees it.'); focusOn('resp-title') }}>Take it back</Button>
          </div>
        ) : (
          <div className="response-actions">
            {concern?.status === 'kept' && (
              <div className="state">
                <h3 className="strong">Alex is keeping {trip.dates}</h3>
                <p>They saw your note and chose to stay with these dates and flights. You can still join by approving. If you can't, nothing is booked for you.</p>
              </div>
            )}
            <button type="button" className="btn btn--secondary" aria-expanded={mode === 'note'} aria-controls="note-panel" onClick={() => setMode(mode === 'note' ? null : 'note')}>
              Add a note for Alex
            </button>
            <div id="note-panel" className="inline-panel" hidden={mode !== 'note'}>
              <label htmlFor="note" className="field__label">Note for Alex</label>
              <textarea id="note" className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} aria-describedby="note-hint" />
              <p id="note-hint" className="field__hint">Sent with your approval. Alex sees that it's from you.</p>
            </div>
            {!concern && (
              <button type="button" className="btn btn--ghost" onClick={() => setConcernOpen(true)}>This doesn't work for me</button>
            )}
          </div>
        )}
      </section>

      <ConcernDialog open={concernOpen} onClose={closeConcern} />
      <Dialog
        open={confirmOpen}
        onClose={closeDialog}
        labelledBy="confirm-title"
        describedBy="confirm-desc"
        initialFocusRef={backRef}
      >
        <p className="eyebrow">Before Romi books</p>
        <h2 id="confirm-title" className="h2">Confirm your flight and payment</h2>
        <p id="confirm-desc" className="lede">
          Approving means Romi can charge your card once all {trip.travelerCount} travelers approve. Check the details below.
        </p>
        <dl className="summary">
          <div><dt>Flight</dt><dd>{f.airline} {f.number} · {f.from.code} → {f.to.code}{f.via}</dd></div>
          <div><dt>Departs</dt><dd>{f.from.date} · {f.from.time} (Austin)</dd></div>
          <div><dt>Arrives</dt><dd>{f.to.date} · {f.to.time} (Barcelona)</dd></div>
          <div><dt>Fare</dt><dd>{f.cabin} · {f.baggage}</dd></div>
          <div><dt>Payment</dt><dd>Card on file {f.card}</dd></div>
          <div className="summary__total"><dt>Your total</dt><dd>${f.cost}.00 incl. taxes</dd></div>
        </dl>
        {note.trim() && <p className="callout">Your note to Alex: "{note.trim()}"</p>}
        <p className="callout callout--info">
          Free cancellation for 24 hours after booking. After that, changes cost $75 plus any fare difference. You can undo
          this approval for 10 minutes.
        </p>
        <div className="dialog__actions">
          <button type="button" ref={backRef} className="btn btn--secondary" onClick={closeDialog}>Back to review</button>
          <button type="button" className="btn btn--primary" onClick={confirm}>Approve for ${f.cost}</button>
        </div>
      </Dialog>

    </Layout>
  )
}
