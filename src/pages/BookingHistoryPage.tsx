import { useEffect, useState } from 'react'
import { getBookings } from '../api'
import { RailwayLink } from '../components/RailwayLayout'
import type { BookingRecord } from '../types'
import '../Styles/BookingHistoryPage.css'

export function BookingHistoryPage() {
  const [bookings, setBookings] = useState<BookingRecord[]>([])
  const token = window.localStorage.getItem('token')
  const [loading, setLoading] = useState(Boolean(token))
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) return

    const controller = new AbortController()
    getBookings(token, controller.signal)
      .then(setBookings)
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        setError(
          cause instanceof Error
            ? cause.message
            : 'Error loading bookings.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [token])

  const visibleError = error || (!token ? 'Please login to view your booking history.' : '')

  return (
    <section className="history-container">
      <h1 className="page-heading">Booking History</h1>
      {loading && <p className="loading-state" role="status">Loading your bookings…</p>}
      {visibleError && <p className="feedback" role="alert">{visibleError}</p>}
      {!loading && !visibleError && bookings.length === 0 && (
        <div className="surface-card empty-state">
          <div className="empty-state-icon" aria-hidden="true">🎫</div>
          <h2>No bookings yet</h2>
          <p>Start by booking a train ticket today!</p>
          <RailwayLink className="button-link" href="/book.html">
            Book a Ticket
          </RailwayLink>
        </div>
      )}
      {!loading && !visibleError && bookings.length > 0 && (
        <section className="booking-list" aria-label="Your bookings">
          {bookings.map((booking) => (
            <article className="surface-card booking-card" key={booking.bookingId}>
              <div className="booking-header">
                <h2 className="booking-train-name">{booking.trainName || 'Train'}</h2>
                <span className="status-badge">✓ Booked</span>
              </div>
              <div className="booking-details">
                <div className="detail-item">
                  <div className="detail-label">Booking ID</div>
                  <div className="detail-value">{booking.bookingId || 'N/A'}</div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Train Class</div>
                  <div className="detail-value">{booking.seatClass || 'N/A'}</div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Journey</div>
                  <div className="detail-value">
                    {booking.journey?.fromStation && booking.journey?.toStation
                      ? `${booking.journey.fromStation} → ${booking.journey.toStation}`
                      : 'Unavailable for legacy booking'}
                  </div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Travel Date</div>
                  <div className="detail-value">
                    {booking.journey?.travelDate || booking.journey?.serviceDate || 'Unavailable for legacy booking'}
                  </div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Coach</div>
                  <div className="detail-value">{booking.coachId || booking.coachType || 'Unavailable for legacy booking'}</div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Fare</div>
                  <div className="detail-value">
                    {booking.fare ? `${booking.fare.currency} ${booking.fare.amount.toFixed(2)}` : 'Unavailable for legacy booking'}
                  </div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Number of Seats</div>
                  <div className="detail-value">{booking.seatsBooked || 0}</div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Seat Numbers</div>
                  <div className="detail-value">
                    {booking.passengers?.length
                      ? booking.passengers.map((passenger) => passenger.seatId).join(', ')
                      : 'N/A'}
                  </div>
                </div>
              </div>
              {booking.passengers?.length > 0 && (
                <div className="passengers-list">
                  <div className="detail-label">Passengers</div>
                  {booking.passengers.map((passenger, index) => (
                    <div className="passenger-item" key={`${passenger.seatId}-${index}`}>
                      {index + 1}. {passenger.name || 'N/A'} — {passenger.seatId}
                      {passenger.berthType ? ` (${passenger.berthType})` : ''}
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </section>
  )
}
