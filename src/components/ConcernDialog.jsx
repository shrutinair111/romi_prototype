import { useState } from 'react'
import { useApp } from '../state.jsx'
import { Dialog, Switch, focusOn } from './ui.jsx'

const KINDS = [['dates', 'The dates'], ['flights', 'The flights'], ['both', 'Both']]

// The exact sentence the organizer reads. The traveler previews this same text
// before sending, so what was promised and what is shown cannot drift apart.
export function concernText({ kind, named }, name, dates, pkg) {
  const who = named ? name : 'One traveler'
  if (kind === 'flights') return `Package ${pkg} doesn't work for ${named ? name : 'one traveler'}`
  if (kind === 'both') return `${who} can't make ${dates} or these flights`
  return `${who} can't make ${dates}`
}

function ConcernForm({ onClose }) {
  const { sendConcern, lockedWindow, selectedPackage, profile, notify, takeBackConcern } = useApp()
  const [kind, setKind] = useState('dates')
  const [note, setNote] = useState('')
  const [named, setNamed] = useState(false)
  const name = profile.name.trim().split(' ')[0]

  const send = (e) => {
    e.preventDefault()
    sendConcern({ kind, note: note.trim(), named })
    onClose()
    notify('Sent to Alex privately.', { actionLabel: 'Undo', onAction: () => { takeBackConcern(); focusOn('your-flight') } })
    focusOn('concern-title')
  }

  return (
    <form className="stack" onSubmit={send}>
      <div>
        <h2 id="cf-title" className="h2">What doesn't work for you?</h2>
        <p id="cf-desc">Only Alex hears about this. The rest of the group won't know.</p>
      </div>
      <fieldset>
        <legend className="sr-only">What doesn't work</legend>
        <div className="stack stack--sm">
          {KINDS.map(([id, label]) => (
            <label key={id} className="radio-row">
              <input type="radio" name="concern" checked={kind === id} onChange={() => setKind(id)} />
              <span className="radio-dot" aria-hidden="true" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="cf-note" className="field__label">Anything that would help? (optional)</label>
        <textarea id="cf-note" className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} aria-describedby="cf-hint" />
        <p id="cf-hint" className="field__hint">{named ? 'Alex reads this with your name.' : 'Leave out personal details if you want to stay anonymous.'}</p>
      </div>
      <div className="name-switch">
        <div>
          <p id="cf-name" className="strong">Include my name</p>
          <p id="cf-name-note" className="small">{named ? `Alex will know it's ${name}.` : 'Off, so Alex sees "one traveler".'}</p>
        </div>
        <Switch checked={named} onChange={setNamed} labelledBy="cf-name" describedBy="cf-name-note" />
      </div>
      <div className="concern-preview" role="status">
        <p className="small">What Alex will see</p>
        <p className="strong">{concernText({ kind, named }, name, lockedWindow.short, selectedPackage)}.</p>
        {note.trim() && <p className="small">"{note.trim()}"</p>}
      </div>
      <div className="dialog__actions">
        <button type="button" className="btn btn--secondary" onClick={onClose}>Back to my flight</button>
        <button type="submit" className="btn btn--primary">Tell Alex privately</button>
      </div>
    </form>
  )
}

// Traveler side of "this doesn't work for me".
export default function ConcernDialog({ open, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} labelledBy="cf-title" describedBy="cf-desc">
      <ConcernForm onClose={onClose} />
    </Dialog>
  )
}
