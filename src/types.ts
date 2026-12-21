export interface UserProfile {
  name: string
  email: string
}

export interface AuthResponse extends UserProfile {
  _id?: string
  token: string
}

export interface SeatClass {
  class: string
  totalRows: number
  seatsPerRow: number
  total: number
  available: number
  bookedSeats?: string[]
}

export interface RouteStop {
  station: string
  code?: string
  arrival?: string | null
  departure?: string | null
  dayOffset: number | null
  distanceKm: number | null
}

export interface Berth {
  seatId: string
  position: string
  berthType: string
  row: number
  column: number
}

export interface CoachLayout {
  rows: number
  columns: number
  berths: Berth[]
}

export interface Coach {
  identifier: string
  type: string
  baseFare: number
  farePerKm: number
  layout: CoachLayout
  available?: number
  reservations?: unknown[]
  quote?: Fare
}

export interface Fare {
  currency: string
  distanceKm: number | null
  baseFare: number
  farePerKm: number
  amount: number
}

export interface JourneySelection {
  fromStation: string
  toStation: string
  fromStopIndex: number
  toStopIndex: number
  travelDate: string | null
  distanceKm: number | null
}

export interface Train {
  id: string
  name: string
  from: string
  to: string
  departure: string
  arrival: string
  seats: SeatClass[]
  runningDays?: number[]
  scheduleSource?: string
  region?: string
  route?: RouteStop[]
  coaches?: Coach[]
  search?: JourneySelection
}

export type TrainOption = Pick<Train, 'id' | 'name' | 'from' | 'to'>

export interface Passenger {
  seatId: string
  name: string
  berthType?: string
  preference?: string
}

export interface BookingResult {
  bookingId: string
  trainName: string
  from: string
  to: string
  departure: string
  arrival: string
  seatClass: string
  seatsBooked: number
  passengers: Passenger[]
  bookedAt: string
  allBookedSeats: string[]
  totalRows: number
  seatsPerRow: number
  trainId?: string
  travelDate?: string
  serviceDate?: string
  coachId?: string
  fare?: Fare
  layout?: CoachLayout
  journey?: {
    fromStation: string
    toStation: string
    travelDate: string
    departure: string
    arrival: string
    dayOffset: number
  }
}

export interface BookingRecord {
  bookingId: string
  trainName: string
  trainId: string
  seatClass: string
  seatsBooked: number
  passengers: Passenger[]
  bookedAt: string
  coachId?: string | null
  coachType?: string | null
  journey?: {
    fromStation?: string
    toStation?: string
    travelDate?: string
    serviceDate?: string
    departure?: string
    arrival?: string
    dayOffset?: number
  } | null
  fare?: Fare | null
}
