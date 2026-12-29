import { useNavigate } from 'react-router-dom'
import { useApp } from '../state.jsx'
import { concernText } from './ConcernDialog.jsx'
import { Button, countsText, focusOn } from './ui.jsx'

export function useConcernTitle() {
  const { concern, lockedWindow, selectedPackage, profile } = useApp()
  return concern && lockedWindow ? concernText(concern, profile.name.trim().split(' ')[0], lockedWindow.short, selectedPackage) : ''
}

// Organizer side. This is a judgment about people, so Romi lays out both options
// with the same weight and does not recommend one.
export default function ConcernDecision() {
  const { concern, resolveConcern, lockedWindow, selectedPackage, stats, notify } = useApp()
  const navigate = useNavigate()
  const others = stats.heat.filter((w) => w.id !== lockedWindow.id)

  const keep = () => {
    resolveConcern('kept')
    notify(`Keeping Package ${selectedPackage}. Romi will tell that traveler privately.`, {
      actionLabel: 'Undo',
      onAction: () => { resolveConcern('open'); focusOn('keep-title') },
    })
    focusOn('sent-title')
  }
  const explore = () => {
    resolveConcern('exploring')
    navigate('/trip/dates')
  }

  return (
    <>
      {concern.note && (
        <figure className="concern-note">
          <figcaption className="small">They added</figcaption>
          <blockquote>"{concern.note}"</blockquote>
        </figure>
      )}
      <div className="options-two">
        <section className="option" aria-labelledby="keep-title">
          <h2 id="keep-title" className="h3">Keep this package</h2>
          <p>Everyone else stays as planned for {lockedWindow.short}. Romi lets that traveler know privately.</p>
          <p className="small strong">Now: {countsText(lockedWindow.counts)}</p>
          <Button variant="secondary" onClick={keep}>Keep Package {selectedPackage}</Button>
        </section>
        <section className="option" aria-labelledby="explore-title">
          <h2 id="explore-title" className="h3">Explore other dates</h2>
          <p>Compare the {others.length} other options by group fit and price tier. Nothing changes until you lock one.</p>
          <ul className="small strong">
            {others.map((w) => <li key={w.id}>{w.short}: {w.counts.yes} free, {w.tier} fares</li>)}
          </ul>
          <Button variant="secondary" onClick={explore}>Compare dates</Button>
        </section>
      </div>
    </>
  )
}
