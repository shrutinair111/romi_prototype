import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { usePreviewState } from '../components/states.jsx'
import { Button, Note } from '../components/ui.jsx'
import { windows } from '../data.js'
import { useTraveler } from '../state.jsx'

const OPTIONS = [
  { value: 'yes', label: "Yes, I'm free", note: 'all dates work', icon: '✓' },
  { value: 'maybe', label: 'Maybe', note: 'might shift things', icon: '~' },
  { value: 'no', label: "Can't do it", note: 'conflict', icon: '✗' },
]

export default function Availability() {
  const { concern, availability: saved, setAvailability, stats, log, notify } = useTraveler()
  const navigate = useNavigate()
  const preview = usePreviewState()
  const availability = preview === 'empty' ? {} : preview === 'success' ? { A: 'yes', B: 'maybe', C: 'no' } : saved
  const answered = windows.filter((w) => availability[w.id]).length
  const missing = windows.filter((w) => !availability[w.id]).map((w) => `Window ${w.id}`)

  // Coming from a private note, this is a quick edit, so go straight back instead of through the steps.
  const editing = !!concern
  const submit = () => {
    log('romi', 'updated the date counts')
    notify('Availability saved. Alex only sees group counts.')
    navigate(editing ? '/approve' : '/budget')
  }

  return (
    <Layout
      step={0}
      backTo={editing ? '/approve' : '/join'}
      progress={{ done: stats.dates, total: stats.total, label: 'have submitted availability' }}
      actions={
        <>
          <p className="action-bar__status" aria-live="polite">
            You've answered <strong>{answered} of {windows.length} windows</strong>.
            {missing.length === 0 && ' You\'re all set.'}
            {missing.length > 0 && ` ${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} still blank, you can submit now and answer later.`}
          </p>
          <div className="action-bar__buttons">
            <Button to={editing ? '/approve' : '/join'} variant="secondary">Back</Button>
            <Button onClick={submit} disabled={answered === 0}>{editing ? 'Save and go back' : 'Submit and continue'}</Button>
          </div>
        </>
      }
    >
      <h1>When can you travel?</h1>
      <p className="lede">
        Alex has narrowed it to <strong>3 windows</strong>. Pick one response per window. It takes about 30 seconds.
      </p>

      <div className="stack stack--lg">
        {windows.map((w) => {
          const value = availability[w.id]
          return (
            <fieldset key={w.id} className={`window window--${value || 'empty'}`}>
              <legend className="sr-only">
                Window {w.id}: {w.label}. Are you free?
              </legend>
              <div className="window__head">
                <div>
                  <p className="window__title">
                    <span className="tag" aria-hidden="true">{w.id}</span>
                    <span aria-hidden="true">{w.label}</span>
                    {w.popular && <span className="badge badge--teal">Most popular so far</span>}
                    {!value && <span className="badge badge--outline">Not answered yet</span>}
                  </p>
                  <p className="muted">{w.detail}</p>
                </div>
                <p className="window__price small">Your flight, estimated: <strong>{w.flight}</strong></p>
              </div>
              <div className="choice-row">
                {OPTIONS.map((o) => (
                  <label key={o.value} className={`choice choice--${o.value}`}>
                    <input
                      type="radio"
                      name={`window-${w.id}`}
                      value={o.value}
                      checked={value === o.value}
                      onChange={() => setAvailability({ ...availability, [w.id]: o.value })}
                    />
                    <span className="choice__icon" aria-hidden="true">{o.icon}</span>
                    <span>
                      <span className="choice__label">{o.label}</span>
                      <span className="choice__note">{o.note}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )
        })}
      </div>

      <Note>
        <strong>Your individual response is never shown to other travelers.</strong> Alex only sees how many people are
        free for each window, never who said no.
      </Note>
    </Layout>
  )
}
