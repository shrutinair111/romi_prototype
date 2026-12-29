import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ErrorState, LoadingState, usePreviewState } from '../components/states.jsx'
import { ErrorText, Logo } from '../components/ui.jsx'
import { useApp } from '../state.jsx'

const AVATARS = { Alex: '#4A7A86', Priya: '#8B61B8', Jamie: '#5A7796', Dev: '#A84E14' }

function validate({ name, contact }) {
  const errors = {}
  if (!name.trim()) errors.name = 'Enter your name so the group knows who joined.'
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
  const phone = /^[+()\d\s-]{7,}$/
  if (!contact.trim()) errors.contact = 'Enter an email or phone number so Romi can send you updates.'
  else if (!email.test(contact.trim()) && !phone.test(contact.trim()))
    errors.contact = 'Enter a valid email or phone number, like marcus@email.com'
  return errors
}

export default function Join() {
  const { profile, setProfile, trip } = useApp()
  const preview = usePreviewState()
  const [form, setForm] = useState(preview === 'empty' ? { name: '', contact: '' } : profile)
  const [errors, setErrors] = useState({})
  const navigate = useNavigate()

  const submit = (e) => {
    e.preventDefault()
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) {
      document.getElementById(found.name ? 'name' : 'contact')?.focus()
      return
    }
    setProfile(form)
    navigate('/availability')
  }

  if (preview === 'loading' || preview === 'error') {
    return (
      <div className="join-page">
        <main id="main" className="join-card">
          {preview === 'loading' ? <LoadingState heading="Finding your trip" what="your invite" /> : <ErrorState asTitle heading="We couldn't open this invite" />}
        </main>
      </div>
    )
  }

  return (
    <div className="join-page">
      <div className="join-bg" aria-hidden="true" />
      <main id="main" className="join-card">
        <Link to="/" aria-label="Romi home" className="join-card__logo">
          <Logo height={32} />
        </Link>
        <section className="trip-card" aria-labelledby="trip-title">
          <p className="small">{trip.organizer} invited you to</p>
          <h2 id="trip-title" className="trip-card__title">{trip.name}</h2>
          <p className="small">{trip.destination} · {trip.dates} · {trip.nights} nights</p>
          <p className="trip-card__others">
            <span className="avatar-stack" aria-hidden="true">
              {trip.others.map((n) => (
                <span key={n} className="avatar avatar--sm" style={{ background: AVATARS[n] }}>{n[0]}</span>
              ))}
            </span>
            <span>{trip.others.slice(0, -1).join(', ')} and {trip.others.at(-1)}</span>
          </p>
        </section>

        <h1 className="join-card__title">Join this trip</h1>

        <form onSubmit={submit} noValidate className="stack stack--sm">
          <div className="field">
            <label htmlFor="name" className="field__label">Your name</label>
            <input
              id="name"
              className="input"
              autoComplete="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? 'name-error' : undefined}
            />
            {errors.name && <ErrorText id="name-error">{errors.name}</ErrorText>}
          </div>
          <div className="field">
            <label htmlFor="contact" className="field__label">Email or phone</label>
            <input
              id="contact"
              className="input"
              autoComplete="email"
              inputMode="email"
              value={form.contact}
              onChange={(e) => setForm({ ...form, contact: e.target.value })}
              aria-invalid={!!errors.contact}
              aria-describedby={errors.contact ? 'contact-error' : 'contact-hint'}
            />
            {errors.contact ? (
              <ErrorText id="contact-error">{errors.contact}</ErrorText>
            ) : (
              <p id="contact-hint" className="field__hint">No account or app download needed.</p>
            )}
          </div>
          <button type="submit" className="btn btn--primary btn--block">Join trip</button>
        </form>
        <p className="center small">
          Already have an account? <Link to="/" className="link">Sign in</Link>
        </p>
      </main>
    </div>
  )
}
