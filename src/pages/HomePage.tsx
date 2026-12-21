import { useState } from 'react'
import { RailwayLink } from '../components/RailwayLayout'
import { StationInput } from '../components/StationInput'
import '../Styles/HomePage.css'

const offerings = [
  {
    icon: '🚆',
    title: 'Our Premium Fleet',
    description:
      'Travel in comfort with high-speed expresses and thoughtfully designed sleeper coaches.',
    details: ['High-speed connectivity', 'Comfortable seating', 'Live seat availability'],
    landscape: 'hills',
  },
  {
    icon: '🎟️',
    title: 'Smart Booking',
    description:
      'Our seat allocation system prioritizes keeping groups and families together in the same row.',
    details: ['Same-row priority', 'Visual seat map', 'Instant confirmation'],
    landscape: 'rivers',
  },
  {
    icon: '⭐',
    title: 'Premium Service',
    description:
      'Enjoy attentive service throughout your journey, from booking to arrival.',
    details: ['Gourmet dining', 'Quiet zones', '24/7 concierge'],
    landscape: 'desert',
  },
]

export function HomePage() {
  const rawUser = window.localStorage.getItem('user')
  let signedIn = false
  if (rawUser && window.localStorage.getItem('token')) {
    try {
      const user = JSON.parse(rawUser) as { name?: unknown }
      signedIn = typeof user.name === 'string'
    } catch {
      signedIn = false
    }
  }
  const [destination, setDestination] = useState('')

  return (
    <>
      <section className="hero">
        <h2>Experience Luxury Travel</h2>
        <p>Seamless booking, premium service, and unforgettable journeys.</p>
        <div className="hero-actions">
          {signedIn ? (
            <RailwayLink className="button-link" href="/book.html">
              Start Your Journey
            </RailwayLink>
          ) : (
            <RailwayLink className="button-link" href="/login.html">
              Login to Book Tickets
            </RailwayLink>
          )}
        </div>
      </section>

      {signedIn && (
        <section className="search-panel" aria-label="Find a train">
          <label className="sr-only" htmlFor="destination-search">
            Where do you want to go?
          </label>
          <StationInput
            id="destination-search"
            placeholder="Where do you want to go?"
            value={destination}
            onChange={setDestination}
          />
          <RailwayLink className="button-link" href={destination.trim() ? `/trains.html?${new URLSearchParams({ to: destination.trim() })}` : '/trains.html'}>
            Search Trains
          </RailwayLink>
        </section>
      )}

      <section className="action-grid" aria-label="Railway services">
        {offerings.map((offering) => (
          <article
            className={`surface-card action-card action-card-landscape-${offering.landscape}`}
            key={offering.title}
          >
            <span className="action-icon" aria-hidden="true">
              {offering.icon}
            </span>
            <h3>{offering.title}</h3>
            <p>{offering.description}</p>
            <ul className="detail-list">
              {offering.details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>
    </>
  )
}
