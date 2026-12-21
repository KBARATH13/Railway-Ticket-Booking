import { useEffect, useState } from 'react'
import { RailwayLayout } from './components/RailwayLayout'
import { BookingPage } from './pages/BookingPage'
import { BookingHistoryPage } from './pages/BookingHistoryPage'
import { HomePage } from './pages/HomePage'
import { LoginPage, RegisterPage } from './pages/AuthPage'
import { TrainsPage } from './pages/TrainsPage'
import './App.css'

function getLocation() {
  return `${window.location.pathname}${window.location.search}`
}

function App() {
  const [location, setLocation] = useState(getLocation)
  const [navigationKey, setNavigationKey] = useState(0)

  useEffect(() => {
    const updateLocation = () => {
      setLocation(getLocation())
      setNavigationKey((key) => key + 1)
    }
    window.addEventListener('popstate', updateLocation)
    return () => window.removeEventListener('popstate', updateLocation)
  }, [])

  const url = new URL(location, window.location.origin)
  const path = url.pathname.toLowerCase()

  let page
  let activePath = path

  if (path.endsWith('/login.html') || path.endsWith('/login')) {
    page = <LoginPage search={url.search} />
  } else if (path.endsWith('/register.html') || path.endsWith('/register')) {
    page = <RegisterPage />
  } else if (path.endsWith('/trains.html') || path.endsWith('/trains')) {
    page = <TrainsPage search={url.search} />
  } else if (path.endsWith('/book.html') || path.endsWith('/book')) {
    page = <BookingPage search={url.search} />
  } else if (path.endsWith('/booking-history.html') || path.endsWith('/booking-history')) {
    page = <BookingHistoryPage />
  } else {
    activePath = '/index.html'
    page = <HomePage />
  }

  return (
    <RailwayLayout key={navigationKey} activePath={activePath}>
      {page}
    </RailwayLayout>
  )
}

export default App
