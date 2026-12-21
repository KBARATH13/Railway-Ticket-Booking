import { useEffect, useState } from 'react'
import { getTrains } from '../api'
import { RailwayLink } from '../components/RailwayLayout'
import { StationInput } from '../components/StationInput'
import type { Train } from '../types'
import '../Styles/TrainsPage.css'

function navigate(to: string): void {
  window.history.pushState(null, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function todayInIndia(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const featuredIds = ['train-4', 'train-5', 'train-9', 'train-8', 'train-13']
const filters = [
  { id: 'featured', label: 'Hotpicks', heading: 'Featured tourist journeys', landscape: 'rose' },
  { id: 'north-south', label: 'North to South', heading: 'North to South trains', landscape: 'hills' },
  { id: 'east-west', label: 'East to West', heading: 'East to West trains', landscape: 'rivers' },
  { id: 'east-south', label: 'East to South', heading: 'East to South trains', landscape: 'land' },
  { id: 'west-south', label: 'West to South', heading: 'West to South trains', landscape: 'desert' },
] as const

type JourneySearch = { from: string; to: string; date: string }
type Filter = (typeof filters)[number]['id']

export function TrainsPage({ search: searchParams }: { search: string }) {
  const params = new URLSearchParams(searchParams)
  const initialFrom = params.get('from') ?? ''
  const initialTo = params.get('to') ?? ''
  const initialDate = params.get('date') ?? ''
  const initialFilter = filters.find((item) => item.id === params.get('filter'))?.id ?? 'featured'
  const [trains, setTrains] = useState<Train[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [from, setFrom] = useState(initialFrom)
  const [to, setTo] = useState(initialTo)
  const [date, setDate] = useState(initialDate)
  const search: JourneySearch | null = initialFrom && initialTo && initialDate
    ? { from: initialFrom, to: initialTo, date: initialDate }
    : null
  const [filter, setFilter] = useState<Filter>(initialFilter)
  const [expandedTrainId, setExpandedTrainId] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const request = initialFrom && initialTo && initialDate
      ? getTrains({ from: initialFrom, to: initialTo, date: initialDate }, controller.signal)
      : getTrains(filter === 'featured' ? { ids: featuredIds } : { region: filter }, controller.signal)
    request
      .then((loaded) => {
        if (!controller.signal.aborted) setTrains(loaded)
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : 'Could not load trains.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [initialFrom, initialTo, initialDate, filter])

  const displayedTrains = search
    ? trains
    : filter === 'featured'
      ? featuredIds.flatMap((id) => {
          const train = trains.find((item) => item.id === id)
          return train ? [train] : []
        })
      : trains.filter((train) => train.region === filter)
  const heading = search ? 'Search results' : filters.find((item) => item.id === filter)?.heading

  return (
    <>
      <h1 className="page-heading">Available Trains</h1>
      <form
        className="journey-search"
        onSubmit={(event) => {
          event.preventDefault()
          if (!from.trim() || !to.trim() || !date) {
            setFormError('Enter a departure station, destination station, and travel date.')
            return
          }
          if (from.trim().toLowerCase() === to.trim().toLowerCase()) {
            setFormError('Departure and destination stations must be different.')
            return
          }
          if (date < todayInIndia()) {
            setFormError('Travel date cannot be in the past.')
            return
          }
          setFormError('')
          setLoading(true)
          setError('')
          setExpandedTrainId(null)
          navigate(`/trains.html?${new URLSearchParams({ from: from.trim(), to: to.trim(), date })}`)
        }}
      >
        <div className="form-group">
          <label htmlFor="journey-from">From</label>
          <StationInput id="journey-from" className="form-control" value={from} onChange={setFrom} placeholder="Departure station" required />
        </div>
        <div className="form-group">
          <label htmlFor="journey-to">To</label>
          <StationInput id="journey-to" className="form-control" value={to} onChange={setTo} placeholder="Destination station" required />
        </div>
        <div className="form-group">
          <label htmlFor="journey-date">Travel date</label>
          <input id="journey-date" className="form-control" type="date" min={todayInIndia()} value={date} onChange={(event) => setDate(event.target.value)} required />
        </div>
        <button className="button" type="submit">Search</button>
      </form>
      {formError && <p className="feedback" role="alert">{formError}</p>}
      <div className="train-filters" role="group" aria-label="Browse trains">
        {filters.map((item) => (
          <button
            className={`button train-filter train-filter-${item.landscape}${!search && filter === item.id ? '' : ' button-secondary'}`}
            type="button"
            key={item.id}
            aria-pressed={!search && filter === item.id}
            onClick={() => {
              setExpandedTrainId(null)
              setFormError('')
              if (search) {
                navigate(`/trains.html?${new URLSearchParams({ filter: item.id })}`)
              } else if (item.id !== filter) {
                setLoading(true)
                setError('')
                setFilter(item.id)
              }
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      {loading && <p className="loading-state" role="status">Loading trains…</p>}
      {error && <p className="feedback" role="alert">{error}</p>}
      {!loading && !error && (
        <h2>{heading}</h2>
      )}
      {!loading && !error && displayedTrains.length === 0 && (
        <p className="empty-state">{search ? 'No trains found for this journey and date.' : 'No trains are currently available in this category.'}</p>
      )}
      {!loading && !error && displayedTrains.length > 0 && (
        <section className="train-list" aria-label={heading}>
          {displayedTrains.map((train) => (
            <article className="surface-card train-card" key={train.id}>
              <div className="train-header">
                <h2>
                  {search ? train.name : (
                    <button
                      type="button"
                      className="train-name-button"
                      aria-expanded={expandedTrainId === train.id}
                      onClick={() => setExpandedTrainId(expandedTrainId === train.id ? null : train.id)}
                    >
                      {train.name}
                    </button>
                  )}
                </h2>
                <span className="route-badge">{train.from} → {train.to}</span>
              </div>
              <div className="train-meta">
                <span>🕐 Departure: <strong>{train.departure}</strong></span>
                <span>🕔 Arrival: <strong>{train.arrival}</strong></span>
                {train.runningDays && train.runningDays.length > 0 && (
                  <span>Runs in this app: <strong>{train.runningDays.map((day) => weekdayNames[day]).join(', ')}</strong> (check NTES for actual days)</span>
                )}
              </div>
              {train.scheduleSource && (
                <p className="train-meta">
                  Schedule: {train.scheduleSource}. Arrival may be on a later day; check NTES for current details.
                </p>
              )}
              {!search && (
                <button
                  type="button"
                  className="button button-secondary train-details-button"
                  aria-expanded={expandedTrainId === train.id}
                  onClick={() => setExpandedTrainId(expandedTrainId === train.id ? null : train.id)}
                >
                  {expandedTrainId === train.id ? 'Hide details' : 'View details and booking'}
                </button>
              )}
              {(search || expandedTrainId === train.id) && train.coaches && train.coaches.length > 0 && (
                <div className="coach-grid" aria-label="Available coach types">
                  {train.coaches.map((coach) => (
                    <article className="coach-card" key={coach.identifier}>
                      <div>
                        <strong>{coach.type}</strong>
                        <span>{coach.identifier}</span>
                      </div>
                      <div>
                        <span>{train.search?.travelDate ? `${coach.available ?? coach.layout.berths.length} available` : `${coach.layout.berths.length} seats (select a date)`}</span>
                        {coach.quote && (
                          <strong>₹{coach.quote.amount.toFixed(2)}</strong>
                        )}
                      </div>
                      {(coach.available ?? coach.layout.berths.length) > 0 ? (
                        <RailwayLink
                          className="button book-button"
                          href={`/book.html?train=${encodeURIComponent(train.id)}&class=${encodeURIComponent(coach.type)}&coach=${encodeURIComponent(coach.identifier)}&from=${encodeURIComponent(train.search?.fromStation ?? train.from)}&to=${encodeURIComponent(train.search?.toStation ?? train.to)}&date=${encodeURIComponent(train.search?.travelDate ?? '')}`}
                        >
                          Book
                        </RailwayLink>
                      ) : (
                        <span className="sold-out">Sold Out</span>
                      )}
                    </article>
                  ))}
                </div>
              )}
              {(search || expandedTrainId === train.id) && !train.coaches?.length && (
                <p>Schedule only; booking is not available for this train.</p>
              )}
            </article>
          ))}
        </section>
      )}
    </>
  )
}
