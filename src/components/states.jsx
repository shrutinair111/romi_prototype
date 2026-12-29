import { useLocation, useNavigate } from 'react-router-dom'
import { Icon } from './icons.jsx'
import { Button } from './ui.jsx'

export const PREVIEW_STATES = ['loading', 'error', 'empty', 'success']

// Any screen can be opened in a given state with ?state=loading, error, empty or success.
// There is no backend to fail or wait for, so this is how each state is designed and tested.
export function usePreviewState() {
  const value = new URLSearchParams(useLocation().search).get('state')
  return PREVIEW_STATES.includes(value) ? value : null
}

export function PreviewBar() {
  const state = usePreviewState()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  if (!state) return null
  return (
    <div className="preview-bar">
      <p>Prototype preview: {state} state</p>
      <button type="button" onClick={() => { navigate(pathname); focusHeading() }}>Back to live</button>
    </div>
  )
}

function focusHeading() {
  setTimeout(() => {
    const h1 = document.querySelector('h1')
    h1?.setAttribute('tabindex', '-1')
    h1?.focus()
  }, 30)
}

// Shapes match the real layout, so nothing jumps when content arrives.
export function LoadingState({ what = 'this page', heading }) {
  return (
    <div className="skeleton" aria-busy="true">
      {heading && <h1>{heading}</h1>}
      <p role="status" className="sr-only">Loading {what}</p>
      <div aria-hidden="true">
        <span className="skeleton__line" />
        <span className="skeleton__line skeleton__line--short" />
        <span className="skeleton__card" />
        <span className="skeleton__card" />
      </div>
    </div>
  )
}

// Says what happened, that nothing was lost, and gives one way forward.
export function ErrorState({ heading, asTitle }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const Title = asTitle ? 'h1' : 'h2'
  return (
    <div className="state state--error" role="alert">
      <Icon name="alert" size={24} />
      <Title className="h3">{heading}</Title>
      <p>This is on us, not you. Nothing you entered was lost.</p>
      <Button onClick={() => { navigate(pathname); focusHeading() }}>Try again</Button>
    </div>
  )
}

export function EmptyState({ id, title, children, action }) {
  return (
    <div className="state">
      <h2 id={id} className="h3">{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  )
}
