import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { createBooking, getFareQuote, getTrainOptions, getTrains } from '../api'
import { RailwayLink } from '../components/RailwayLayout'
import type { BookingResult, Coach, Fare, Train, TrainOption } from '../types'
import '../Styles/BookingPage.css'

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

function getToken(): string | null {
  return window.localStorage.getItem('token')
}

interface BookingPageProps {
  search: string
}

function SeatMap({ booking }: { booking: BookingResult }) {
  const mySeats = new Set(booking.passengers.map((passenger) => passenger.seatId))
  const bookedSeats = new Set(booking.allBookedSeats)
  if (booking.layout) {
    const mySeatDetails = new Map(
      booking.passengers.map((passenger) => [passenger.seatId, passenger]),
    )
    return (
      <>
        <div
          className="berth-grid"
          style={{ gridTemplateColumns: `repeat(${booking.layout.columns}, minmax(0, 1fr))` }}
          aria-label={`${booking.seatClass} coach layout`}
        >
          {booking.layout.berths.map((berth) => {
            const isMine = mySeatDetails.has(berth.seatId)
            const isBooked = bookedSeats.has(berth.seatId)
            return (
              <div
                className={`berth ${isMine ? 'my-berth' : isBooked ? 'booked-berth' : ''}`}
                key={berth.seatId}
                title={`${berth.seatId} - ${berth.position} (${berth.berthType})`}
                style={{ gridRow: berth.row, gridColumn: berth.column }}
              >
                <strong>{berth.seatId}</strong>
                <span>{berth.berthType}</span>
              </div>
            )
          })}
        </div>
        <div className="seat-map-legend">
          <span className="legend-item"><span className="legend-dot legend-dot-own" /> Your Berths</span>
          <span className="legend-item"><span className="legend-dot legend-dot-booked" /> Reserved</span>
          <span className="legend-item"><span className="legend-dot legend-dot-available" /> Available</span>
        </div>
      </>
    )
  }
  const cells = []

  for (let row = 1; row <= booking.totalRows; row += 1) {
    for (let column = 1; column <= booking.seatsPerRow; column += 1) {
      const seatId = `R${row}-S${column}`
      const seatClass = mySeats.has(seatId)
        ? 'seat my-seat'
        : bookedSeats.has(seatId)
          ? 'seat booked-other'
          : 'seat'

      cells.push(
        <div className={seatClass} key={seatId} title={seatId}>
          {mySeats.has(seatId) ? '✓' : !bookedSeats.has(seatId) ? column : ''}
        </div>,
      )
    }
  }

  return (
    <>
      <div
        className="seat-grid"
        style={{ gridTemplateColumns: `repeat(${booking.seatsPerRow}, minmax(0, 1fr))` }}
        aria-label={`Seat map, ${booking.totalRows} rows by ${booking.seatsPerRow} seats`}
      >
        {cells}
      </div>
      <div className="seat-map-legend">
        <span className="legend-item">
          <span className="legend-dot legend-dot-own" /> Your Seats
        </span>
        <span className="legend-item">
          <span className="legend-dot legend-dot-booked" /> Booked
        </span>
        <span className="legend-item">
          <span className="legend-dot legend-dot-available" /> Available
        </span>
      </div>
    </>
  )
}

function LayoutPreview({ coach }: { coach: Coach }) {
  return (
    <details>
      <summary>View {coach.type} sample layout</summary>
      <div
        className="berth-grid"
        style={{ gridTemplateColumns: `repeat(${coach.layout.columns}, minmax(0, 1fr))` }}
        aria-label={`${coach.type} sample layout`}
      >
        {coach.layout.berths.map((berth) => (
          <div
            className="berth"
            key={berth.seatId}
            style={{ gridRow: berth.row, gridColumn: berth.column }}
            title={`${berth.seatId} - ${berth.position} (${berth.berthType})`}
          >
            <strong>{berth.seatId}</strong><span>{berth.berthType}</span>
          </div>
        ))}
      </div>
    </details>
  )
}

export function BookingPage({ search }: BookingPageProps) {
  const params = useMemo(() => new URLSearchParams(search), [search])
  const [trains, setTrains] = useState<TrainOption[]>([])
  const [selectedTrainId, setSelectedTrainId] = useState(params.get('train') ?? '')
  const [selectedTrain, setSelectedTrain] = useState<Train | null>(null)
  const [trainLoading, setTrainLoading] = useState(Boolean(params.get('train')))
  const initialSelectionHandled = useRef(false)
  const [selectedClassName, setSelectedClassName] = useState(params.get('coach') ?? params.get('class') ?? '')
  const [step, setStep] = useState(1)
  const [seatCount, setSeatCount] = useState('')
  const [passengers, setPassengers] = useState<string[]>([])
  const [preferences, setPreferences] = useState<string[]>([])
  const [journeyFrom, setJourneyFrom] = useState(params.get('from') ?? '')
  const [journeyTo, setJourneyTo] = useState(params.get('to') ?? '')
  const [travelDate, setTravelDate] = useState(params.get('date') ?? '')
  const [quote, setQuote] = useState<{ key: string; fare: Fare; available: number | null } | null>(null)
  const [quoteError, setQuoteError] = useState<{ key: string; message: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [booking, setBooking] = useState<BookingResult | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [quoteRefreshKey, setQuoteRefreshKey] = useState(0)

  const selectedCoach: Coach | null =
    selectedTrain?.coaches?.find((coach) =>
      coach.identifier === selectedClassName ||
      coach.type === selectedClassName
    ) ?? null
  const quoteKey = `${selectedTrain?.id}|${selectedCoach?.identifier}|${journeyFrom}|${journeyTo}|${travelDate}`
  const currentQuote = quote?.key === quoteKey ? quote : null
  const fare = currentQuote?.fare ?? null
  const canQuote = Boolean(selectedTrain && selectedCoach && journeyFrom && journeyTo && travelDate)
  const quotePending = canQuote && !currentQuote && quoteError?.key !== quoteKey
  const maxSeats = selectedCoach
    ? Math.min(10, currentQuote?.available ?? selectedCoach.layout.berths.length)
    : 0

  useEffect(() => {
    const controller = new AbortController()

    getTrainOptions(controller.signal)
      .then((loadedTrains) => {
        setTrains(loadedTrains)
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        setError(
          cause instanceof Error
            ? cause.message
            : 'Could not load train data.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [params, reloadKey])

  useEffect(() => {
    if (!selectedTrainId) return
    const controller = new AbortController()
    getTrains({ id: selectedTrainId }, controller.signal)
      .then(([train]) => {
        if (controller.signal.aborted) return
        if (!train) {
          setError('Train not found.')
          return
        }
        setSelectedTrain(train)
        if (!initialSelectionHandled.current && params.get('train') === train.id) {
          initialSelectionHandled.current = true
          const queryCoach = params.get('coach')
          const queryClass = params.get('class')
          const initialCoach = train.coaches?.find((coach) =>
            queryCoach ? coach.identifier === queryCoach : coach.type === queryClass,
          )
          const queryDate = params.get('date')
          setJourneyFrom(params.get('from') ?? train.from)
          setJourneyTo(params.get('to') ?? train.to)
          setTravelDate(queryDate ?? '')
          if (initialCoach && (initialCoach.available ?? initialCoach.layout.berths.length) > 0) {
            setSelectedClassName(initialCoach.identifier)
            setStep(queryDate ? 2 : 1)
          } else {
            setSelectedClassName('')
          }
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : 'Could not load train details.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setTrainLoading(false)
      })
    return () => controller.abort()
  }, [selectedTrainId, params])

  useEffect(() => {
    if (!selectedTrain || !selectedCoach || !journeyFrom || !journeyTo || !travelDate) {
      return
    }
    const controller = new AbortController()
    getFareQuote(
      selectedTrain.id,
      {
        from: journeyFrom,
        to: journeyTo,
        date: travelDate,
        coach: selectedCoach.identifier,
      },
      controller.signal,
    )
      .then((result) => {
      if (controller.signal.aborted) return
        setQuote({ key: quoteKey, fare: result.fare, available: result.coach.available })
        setQuoteError(null)
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setQuoteError({ key: quoteKey, message: cause instanceof Error ? cause.message : 'Could not load fare.' })
        }
      })
    return () => controller.abort()
  }, [selectedTrain, selectedCoach, journeyFrom, journeyTo, travelDate, quoteKey, quoteRefreshKey])

  function refreshAvailability() {
    setQuote(null)
    setQuoteError(null)
    setError('')
    setQuoteRefreshKey((key) => key + 1)
  }

  function handleTrainChange(trainId: string) {
    setSelectedTrainId(trainId)
    setSelectedTrain(null)
    setTrainLoading(Boolean(trainId))
    setSelectedClassName('')
    const train = trains.find((item) => item.id === trainId)
    setJourneyFrom(train?.from ?? '')
    setJourneyTo(train?.to ?? '')
    setError('')
  }

  function handleSeatCountChange(value: string) {
    setSeatCount(value)
    const count = Number.parseInt(value, 10)
    setPassengers((current) =>
      count > 0 && count <= 10 ? [...current.slice(0, count), ...Array(Math.max(0, count - current.length)).fill('')] : [],
    )
    setPreferences((current) =>
      count > 0 && count <= 10 ? [...current.slice(0, count), ...Array(Math.max(0, count - current.length)).fill('No Preference')] : [],
    )
    setError('')
  }

  function goToPassengerStep() {
    if (!selectedTrain || !selectedCoach) return
    if (!journeyFrom.trim() || !journeyTo.trim() || !travelDate) {
      setError('Enter departure station, destination station, and travel date.')
      return
    }
    if (journeyFrom.trim().toLowerCase() === journeyTo.trim().toLowerCase()) {
      setError('Departure and destination stations must be different.')
      return
    }
    if (travelDate < todayInIndia()) {
      setError('Travel date cannot be in the past.')
      return
    }
    if (!currentQuote) {
      setError(quoteError?.key === quoteKey ? quoteError.message : 'Wait for a valid fare quote before continuing.')
      return
    }
    if (currentQuote.available === 0) {
      setError('No seats are available for this journey.')
      return
    }
    setError('')
    setStep(2)
  }

  async function handleConfirmBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (journeyFrom.trim() && journeyFrom.trim().toLowerCase() === journeyTo.trim().toLowerCase()) {
      setError('Departure and destination stations must be different.')
      return
    }
    if (travelDate && travelDate < todayInIndia()) {
      setError('Travel date cannot be in the past.')
      return
    }
    const count = Number.parseInt(seatCount, 10)
    if (
      !selectedTrain ||
      !selectedCoach ||
      (selectedCoach && (!journeyFrom || !journeyTo || !travelDate)) ||
      (selectedCoach && !currentQuote) ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > maxSeats
    ) {
      setError(`Choose between 1 and ${maxSeats} available seats.`)
      return
    }

    const names = passengers.map((name) => name.trim())
    const emptyPassengerIndex = names.findIndex((name) => !name)
    if (emptyPassengerIndex !== -1) {
      setError(`Please enter the name for Passenger ${emptyPassengerIndex + 1}.`)
      return
    }

    const token = getToken()
    if (!token) {
      const bookingParams = new URLSearchParams({
        train: selectedTrain.id,
        class: selectedCoach.type,
      })
      if (selectedCoach) {
        bookingParams.set('coach', selectedCoach.identifier)
        bookingParams.set('from', journeyFrom)
        bookingParams.set('to', journeyTo)
        bookingParams.set('date', travelDate)
      }
      navigate(`/login.html?redirect=${encodeURIComponent(`/book.html?${bookingParams.toString()}`)}`)
      return
    }

    setSubmitting(true)
    try {
      const response = await createBooking(token, {
        trainId: selectedTrain.id,
        coachId: selectedCoach.identifier,
        seatClass: selectedCoach.type,
        from: journeyFrom,
        to: journeyTo,
        travelDate,
        passengers: names.map((name, index) => ({
          name,
          preference: preferences[index] ?? 'No Preference',
        })),
      })
      setBooking(response.booking)
      setStep(3)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Booking failed.')
    } finally {
      setSubmitting(false)
    }
  }

  function startNewBooking() {
    setBooking(null)
    setSelectedTrainId('')
    setSelectedClassName('')
    setSeatCount('')
    setPassengers([])
    setError('')
    setStep(1)
    setLoading(true)
    navigate('/book.html')
    setReloadKey((key) => key + 1)
  }

  return (
    <section className="surface-card booking-container">
      {(loading || trainLoading) && <p className="loading-state" role="status">Loading trains…</p>}
      {!loading && !trainLoading && step === 1 && (
        <div>
          <div className="booking-step-header">
            <h1 className="step-title">Step 1 — Select Train &amp; Class</h1>
            <button type="button" className="button button-secondary refresh-availability" onClick={refreshAvailability} disabled={!canQuote || quotePending || submitting} aria-label="Refresh availability">
              ↻ Refresh
            </button>
          </div>
          {error && <p className="feedback" role="alert">{error}</p>}
          <div className="form-group">
            <label htmlFor="train-select">Select Train</label>
            <select
              className="form-control"
              id="train-select"
              value={selectedTrainId}
              onChange={(event) => handleTrainChange(event.target.value)}
            >
              <option value="">-- Choose a Train --</option>
              {trains.map((train) => (
                <option key={train.id} value={train.id}>
                  {train.name} ({train.from} → {train.to})
                </option>
              ))}
            </select>
          </div>
          {selectedTrain && Boolean(selectedTrain.coaches?.length) && (
            <>
              {selectedTrain.coaches && selectedTrain.coaches.length > 0 ? (
                <>
                  <div className="form-grid">
                    <div className="form-group">
                      <label htmlFor="journey-from">From station</label>
                      <input id="journey-from" className="form-control" value={journeyFrom} onChange={(event) => setJourneyFrom(event.target.value)} />
                    </div>
                    <div className="form-group">
                      <label htmlFor="journey-to">To station</label>
                      <input id="journey-to" className="form-control" value={journeyTo} onChange={(event) => setJourneyTo(event.target.value)} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label htmlFor="travel-date">Travel date</label>
                    <input id="travel-date" className="form-control" type="date" min={todayInIndia()} value={travelDate} onChange={(event) => setTravelDate(event.target.value)} />
                  </div>
                </>
              ) : null}
              <div className="form-group">
                <label htmlFor="class-select">Select Coach</label>
                <select
                  className="form-control"
                  id="class-select"
                  value={selectedClassName}
                  onChange={(event) => {
                    const coachId = event.target.value
                    const coach = selectedTrain.coaches?.find((item) => item.identifier === coachId)
                    setSelectedClassName(coachId)
                    setPreferences((current) => current.map((preference) =>
                      preference === 'No Preference' || coach?.layout.berths.some((berth) => berth.berthType === preference)
                        ? preference : 'No Preference',
                    ))
                    setError('')
                  }}
                >
                  <option value="">-- Choose a Coach --</option>
                  {selectedTrain.coaches?.map((coach) => (
                        <option key={coach.identifier} value={coach.identifier} disabled={(coach.available ?? coach.layout.berths.length) === 0}>
                          {coach.type} - {coach.identifier} ({coach.layout.berths.length} seats; select a date for availability)
                        </option>
                      ))}
                </select>
              </div>
            </>
          )}
          {selectedTrain && !selectedTrain.coaches?.length && (
            <p>Schedule only; booking is not available for this train.</p>
          )}
          {selectedCoach && (
            <p className="seat-info">
              🪑 {quotePending
                  ? 'Checking availability…'
                  : currentQuote?.available != null
                  ? `${currentQuote.available} seat(s) available on ${travelDate}`
                  : canQuote && quoteError?.key === quoteKey
                    ? 'Availability could not be loaded.'
                    : `${selectedCoach.layout.berths.length} seats; select a date for availability`}
              {fare ? ` · Estimated fare: ₹${fare.amount.toFixed(2)}` : ''}
            </p>
          )}
          {selectedCoach && <LayoutPreview coach={selectedCoach} />}
          {quoteError?.key === quoteKey && <p className="feedback" role="alert">{quoteError.message}</p>}
          <button
            className="button"
            type="button"
            disabled={!selectedTrain || !selectedCoach}
            onClick={goToPassengerStep}
          >
            Next →
          </button>
        </div>
      )}

      {!loading && !trainLoading && step === 2 && selectedCoach && (
        <form onSubmit={handleConfirmBooking}>
          <div className="booking-step-header">
            <h1 className="step-title">Step 2 — Passenger Details</h1>
            <button type="button" className="button button-secondary refresh-availability" onClick={refreshAvailability} disabled={!canQuote || quotePending || submitting} aria-label="Refresh availability">
              ↻ Refresh
            </button>
          </div>
          {error && <p className="feedback" role="alert">{error}</p>}
          {selectedCoach && <LayoutPreview coach={selectedCoach} />}
          {quoteError?.key === quoteKey && <p className="feedback" role="alert">{quoteError.message}</p>}
          <p className="seat-info" role="status">
            {quotePending ? 'Checking availability…' : currentQuote?.available != null
              ? `${currentQuote.available} seat(s) available on ${travelDate}`
              : 'Availability could not be loaded.'}
          </p>
          <div className="form-group">
            <label htmlFor="num-seats">Number of Seats</label>
            <input
              className="form-control"
              id="num-seats"
              type="number"
              min="1"
              max={maxSeats}
              value={seatCount}
              placeholder="How many seats?"
              onChange={(event) => handleSeatCountChange(event.target.value)}
            />
          </div>
          {Number.parseInt(seatCount, 10) > maxSeats && (
            <p className="warn-text">Only {maxSeats} seat(s) available.</p>
          )}
          {passengers.map((name, index) => (
            <div className="form-group passenger-row" key={index}>
              <label htmlFor={`passenger-${index + 1}`}>
                Passenger {index + 1} Name
              </label>
              <input
                className="form-control"
                id={`passenger-${index + 1}`}
                type="text"
                placeholder="Enter full name"
                value={name}
                onChange={(event) => {
                  const updated = [...passengers]
                  updated[index] = event.target.value
                  setPassengers(updated)
                  setError('')
                }}
              />
              {selectedCoach && (
                <>
                  <label htmlFor={`preference-${index + 1}`}>Berth Preference</label>
                  <select
                    className="form-control"
                    id={`preference-${index + 1}`}
                    value={preferences[index] ?? 'No Preference'}
                    onChange={(event) => {
                      const updated = [...preferences]
                      updated[index] = event.target.value
                      setPreferences(updated)
                    }}
                  >
                    {['No Preference', ...new Set(selectedCoach.layout.berths.map((berth) => berth.berthType))].map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </>
              )}
            </div>
          ))}
          {selectedCoach && fare && (
            <div className="fare-review" aria-label="Fare review">
              <div><span>Journey</span><strong>{journeyFrom} → {journeyTo}</strong></div>
              <div><span>Travel date</span><strong>{travelDate}</strong></div>
              <div><span>Coach</span><strong>{selectedCoach.type} ({selectedCoach.identifier})</strong></div>
              <div><span>Estimated fare per passenger</span><strong>₹{fare.amount.toFixed(2)}</strong></div>
              <div><span>Total estimated fare</span><strong>₹{(fare.amount * (Number.parseInt(seatCount, 10) || 0)).toFixed(2)}</strong></div>
            </div>
          )}
          <div className="booking-actions">
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setError('')
                setStep(1)
              }}
            >
              ← Back
            </button>
            <button
              className="button"
              type="submit"
              disabled={
                submitting ||
                !seatCount ||
                Number.parseInt(seatCount, 10) > maxSeats ||
                passengers.length === 0
                || Boolean(selectedCoach && !currentQuote)
              }
            >
              {submitting ? 'Please wait…' : 'Confirm Booking ✓'}
            </button>
          </div>
        </form>
      )}

      {!loading && !trainLoading && step === 3 && booking && (
        <div className="confirmation">
          <div className="success-icon" aria-hidden="true">✓</div>
          <h1 className="step-title">Booking Confirmed!</h1>
          <div className="confirmation-box">
            <div className="confirm-row"><span>Train</span><strong>{booking.trainName}</strong></div>
            <div className="confirm-row"><span>Route</span><strong>{booking.from} → {booking.to}</strong></div>
            {booking.travelDate && <div className="confirm-row"><span>Travel Date</span><strong>{booking.travelDate}</strong></div>}
            <div className="confirm-row"><span>Departure</span><strong>{booking.departure}</strong></div>
            <div className="confirm-row"><span>Arrival</span><strong>{booking.arrival}</strong></div>
            <div className="confirm-row"><span>Class / Coach</span><strong>{booking.seatClass}{booking.coachId ? ` · ${booking.coachId}` : ''}</strong></div>
            {booking.fare && <div className="confirm-row"><span>Fare</span><strong>{booking.fare.currency} {booking.fare.amount.toFixed(2)}</strong></div>}
            <div className="confirm-row"><span>Seats Booked</span><strong>{booking.seatsBooked}</strong></div>
            <hr />
            <h3>{booking.layout ? 'Coach Berth Layout' : `Seat Map (Row ${booking.totalRows} × ${booking.seatsPerRow})`}</h3>
            <SeatMap booking={booking} />
            <hr />
            <h3>Passengers</h3>
            {booking.passengers.map((passenger) => (
              <div className="confirm-row" key={passenger.seatId}>
                <span>Seat {passenger.seatId}</span>
                <strong>{passenger.name}</strong>
              </div>
            ))}
            <div className="booking-id">Booking ID: {booking.bookingId}</div>
          </div>
          <button className="button" type="button" onClick={startNewBooking}>
            Book Another Ticket
          </button>
        </div>
      )}
      {!loading && !trainLoading && step === 2 && !selectedCoach && (
        <div>
          <p className="feedback" role="alert">Select a train and class to continue.</p>
          <RailwayLink className="button-link" href="/trains.html">Browse Trains</RailwayLink>
        </div>
      )}
    </section>
  )
}
