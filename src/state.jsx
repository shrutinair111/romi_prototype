import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { usePreviewState } from './components/states.jsx'
import { typicalSplit } from './budget.js'
import { initialActivity, myFlight as baseFlight, myFlightInC, packages as basePackages, people, priceTier, trip as tripData, windows } from './data.js'

export const UNDO_MINUTES = 10

const hourOf = (time) => {
  const [, h, m, half] = time.match(/(\d+):(\d+) (AM|PM)/)
  return (Number(h) % 12) + Number(m) / 60 + (half === 'PM' ? 12 : 0)
}
const clock = (hour) => {
  const m = Math.round(hour * 60)
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
}
const day = (iso, plus = 0) => {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + plus)
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

const AppContext = createContext(null)

/**
 * One store for both sides of the prototype.
 * The traveler flow (Marcus) and the organizer flow (Alex) read the same data,
 * so answering availability as Marcus changes the counts Alex sees on the heatmap.
 */
export function AppProvider({ children }) {
  const preview = usePreviewState()
  const { pathname } = useLocation()
  // ----- Traveler (Marcus) -----
  const [profile, setProfile] = useState({ name: 'Marcus Bell', contact: 'marcus.b@email.com' })
  const [availability, setAvailability] = useState({ A: 'yes', C: 'maybe' })
  const [budget, setBudget] = useState({ min: 600, max: 1200, preset: 'custom', split: typicalSplit, saved: false, skipped: false })
  const [prefs, setPrefs] = useState({ airport: 'AUS', nearby: true, arrival: ['morning'], checks: { noRedEye: true }, saved: false })
  // An approval belongs to the exact package and dates it was given for.
  // "This doesn't work for me": status is 'open' | 'kept' | 'exploring'. It belongs to one offer,
  // so choosing new dates or another package clears it.
  const [concernState, setConcern] = useState(null)
  const [approvedFor, setApprovedFor] = useState(null) // null | { key, at }
  const [now, setNow] = useState(() => Date.now())

  // ----- Organizer (Alex) -----
  // Opening the approval link directly means Alex has already sent a flight.
  const [opensOnApprove] = useState(pathname === '/approve')
  const [draft, setDraft] = useState({
    name: tripData.name,
    destination: tripData.destination,
    occasion: 'fun',
    dateMode: 'specific',
    start: '2026-03-10',
    end: '2026-04-15',
    duration: 'week',
    constraints: { weekend: true },
    invitees: [
      { id: 'marcus', name: 'Marcus Bell', contact: 'marcus.b@email.com' },
      { id: 'priya', name: 'Priya Shah', contact: '+1 (415) 555-0148' },
      { id: 'dev', name: 'Dev Patel', contact: 'dev.patel@email.com' },
      { id: 'jamie', name: 'Jamie Wu', contact: 'jamie@email.com' },
    ],
    tools: { dates: true, flights: true, budget: true },
  })
  const [lockedState, setDatesLocked] = useState(opensOnApprove ? 'A' : false)
  const [selectedPackage, setSelectedPackage] = useState('A')
  const [sentState, setPackageSent] = useState(opensOnApprove)
  const [autoRemind, setAutoRemind] = useState(true)
  const [resent, setResent] = useState({})
  const [nudged, setNudged] = useState({})
  const [activity, setActivity] = useState(initialActivity)
  const [added, setAdded] = useState([])

  // ----- Global toast -----
  const [toast, setToast] = useState(null)
  const notify = useCallback((message, action) => setToast({ message, ...action, key: Date.now() }), [])
  const dismissToast = useCallback(() => setToast(null), [])
  const log = useCallback((who, text) => setActivity((a) => [{ id: String(Date.now()), who, text, when: 'Just now' }, ...a]), [])

  // Preview states change what screens read, never what is stored, so leaving one restores live data.
  const allDone = preview === 'success' && pathname.startsWith('/trip')
  const nobody = preview === 'empty' && pathname.startsWith('/trip')
  const approvedPreview = preview === 'success' && pathname === '/approve'
  const datesLocked = (allDone && pathname !== '/trip/dates') || approvedPreview ? lockedState || 'A' : nobody ? false : lockedState
  const packageSent = (allDone && pathname !== '/trip/dates') || approvedPreview || (!nobody && sentState)

  const offerKey = `${datesLocked}-${selectedPackage}`
  const concern = packageSent && !preview && concernState?.key === offerKey ? concernState : null

  // Travelers with Marcus's live status merged in.
  const travelers = useMemo(() => {
    const live = [
      ...people.map((p) => {
        if (p.id !== 'marcus') return { ...p, nudged: !!nudged[p.id], resent: !!resent[p.id] }
        const budgetState = budget.saved ? 'done' : budget.skipped ? 'skipped' : 'pending'
        const note = budgetState === 'pending' ? 'Joined 2d ago · budget still open' : 'Joined 2d ago'
        const name = profile.name.trim() || p.name
        return { ...p, name, initial: name[0].toUpperCase(), contact: profile.contact || p.contact, availability, budget: budgetState, flight: prefs.saved, note, nudged: !!nudged.marcus }
      }),
      ...added.map((a, i) => ({
        ...a,
        initial: a.name[0].toUpperCase(),
        color: ['#4A6584', '#7A45AE', '#2F6B4C'][i % 3],
        joined: 'invite',
        availability: {},
        budget: 'pending',
        flight: false,
        note: 'Invite sent just now',
        nudged: !!nudged[a.id],
        resent: !!resent[a.id],
      })),
    ]
    if (nobody) return pathname === '/trip/dates' ? live.map((t) => ({ ...t, availability: {} })) : live.filter((t) => t.you)
    if (allDone) return live.map((t) => ({ ...t, joined: 'yes', availability: { A: 'yes', B: 'maybe', C: 'maybe', ...t.availability }, budget: 'done', flight: true, note: 'All set' }))
    return live
  },
    [nobody, allDone, pathname, profile, availability, budget.saved, budget.skipped, prefs.saved, nudged, resent, added],
  )

  const approval = approvedPreview || (packageSent && approvedFor?.key === offerKey) ? 'approved' : null
  const undoLeft = approval && approvedFor ? Math.max(0, Math.ceil(UNDO_MINUTES - (now - approvedFor.at) / 60000)) : 0
  const setApproval = useCallback(
    (v) => {
      setNow(Date.now())
      setApprovedFor(v ? { key: offerKey, at: Date.now() } : null)
    },
    [offerKey],
  )
  // Count the undo window down, then stop offering it (audit fix C3).
  useEffect(() => {
    if (!approval || undoLeft === 0) return
    const t = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(t)
  }, [approval, undoLeft])

  const stats = useMemo(() => {
    const total = travelers.length
    const joined = travelers.filter((t) => t.joined === 'yes').length
    const dates = travelers.filter((t) => Object.keys(t.availability || {}).length > 0).length
    const budgetDone = travelers.filter((t) => t.budget === 'done').length
    const budgetSkipped = travelers.filter((t) => t.budget === 'skipped').length
    const flight = travelers.filter((t) => t.flight).length
    const approved = allDone ? total : packageSent ? 2 + (approval ? 1 : 0) : 0
    const heat = windows.map((w) => {
      const c = { yes: 0, maybe: 0, no: 0, none: 0 }
      travelers.forEach((t) => c[t.availability?.[w.id] || 'none']++)
      const cheapest = Math.min(...windows.map((x) => x.price))
      const fit = Math.min(10, Math.round(((c.yes * 2 + c.maybe) / (total * 2)) * 10 + (w.price === cheapest ? 2 : w.price < 600 ? 1 : 0)))
      return { ...w, tier: priceTier(w.price), counts: c, match: Math.round(((c.yes + c.maybe) / total) * 100), fit }
    })
    const best = [...heat].sort((a, b) => b.fit - a.fit || b.counts.yes - a.counts.yes)[0]
    const planning = Math.round(((joined + dates + budgetDone + budgetSkipped + flight) / (total * 4)) * 100)
    return { total, joined, dates, budgetDone, budgetSkipped, flight, approved, heat, best, planning }
  }, [travelers, packageSent, approval, allDone])

  const lockedWindow = datesLocked ? stats.heat.find((w) => w.id === datesLocked) : null
  // Before dates are locked there are only options, so no screen may name a date as decided.
  const trip = useMemo(
    () => ({
      ...tripData,
      name: draft.name.trim() || tripData.name,
      dates: lockedWindow ? lockedWindow.short : `${windows.length} date options`,
      datesLong: lockedWindow ? lockedWindow.label : `${windows.length} date options, Mar to Apr 2026`,
    }),
    [draft.name, lockedWindow],
  )

  // Fares move with the chosen dates. Only the tier leaves this function for organizers.
  const fareShift = (lockedWindow?.price ?? windows[0].price) - windows[0].price
  const packages = useMemo(
    () => basePackages.map((p) => ({ ...p, tier: priceTier(p.avg + fareShift), rank: p.match - p.overBudget * 10 })),
    [fareShift],
  )

  // The traveler's own flight in whichever package was sent, for whichever dates were locked.
  const myFlight = useMemo(() => {
    const start = (lockedWindow || windows[0]).start
    const own = selectedPackage === 'C' ? myFlightInC : { ...baseFlight, departs: baseFlight.from.time, arrives: baseFlight.to.time }
    const others = packages
      .find((p) => p.id === selectedPackage)
      .flights.filter((f) => f.who !== 'marcus')
      .map((f) => ({ ...people.find((p) => p.id === f.who), hour: hourOf(f.arrives) }))
      .sort((a, b) => a.hour - b.hour)
    const first = others[0].hour
    const last = others.at(-1).hour
    const hour = hourOf(own.arrives)
    return {
      ...baseFlight,
      traveler: profile.name.trim() || baseFlight.traveler,
      airline: own.airline, number: own.number, duration: own.duration, stops: own.stops, via: own.via,
      cost: own.cost + fareShift,
      from: { ...baseFlight.from, time: own.departs, date: day(start) },
      to: { ...baseFlight.to, time: own.arrives, date: day(start, 1) },
      arrivalHour: hour,
      others,
      waitMin: Math.round(Math.max(0, first - hour, hour - last) * 60),
      groupWindow: { start: first, end: last, label: `${clock(first)}–${clock(last)} AM` },
    }
  }, [lockedWindow, selectedPackage, packages, fareShift, profile.name])

  const sendConcern = useCallback(
    (c) => {
      setApprovedFor(null)
      // "The dates don't work" is also an answer, so the counts change with it.
      // Keep the old answer so taking the note back restores it.
      const window = c.kind === 'flights' ? null : datesLocked
      setConcern({ ...c, status: 'open', key: offerKey, before: window && { window, answer: availability[window] } })
      if (window) setAvailability((a) => ({ ...a, [window]: 'no' }))
      // The feed never names who wrote in, even though the store knows.
      log('romi', 'passed you a private note')
    },
    [offerKey, datesLocked, availability, log],
  )
  const before = concernState?.before
  const takeBackConcern = useCallback(() => {
    if (before) setAvailability((a) => ({ ...a, [before.window]: before.answer }))
    setConcern(null)
    setActivity((a) => a.filter((x) => x.text !== 'passed you a private note'))
  }, [before])
  const resolveConcern = useCallback((status) => setConcern((c) => c && { ...c, status }), [])

  // Jump the shared story to the moment a flight is with the group. Used by the screen index.
  const playToApproval = useCallback(() => {
    setDatesLocked((d) => d || 'A')
    setPackageSent(true)
  }, [])

  const value = {
    playToApproval, concern, sendConcern, takeBackConcern, resolveConcern,
    trip, travelers, stats, packages, myFlight, undoLeft,
    profile, setProfile, availability, setAvailability, budget, setBudget, prefs, setPrefs, approval, setApproval,
    draft, setDraft, datesLocked, setDatesLocked, lockedWindow, selectedPackage, setSelectedPackage,
    packageSent, setPackageSent, autoRemind, setAutoRemind, resent, setResent, nudged, setNudged,
    activity, log, toast, notify, dismissToast, added, setAdded,
  }
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  return useContext(AppContext)
}

// Kept for the traveler screens.
export const useTraveler = useApp
