import type {
  AuthResponse,
  BookingRecord,
  BookingResult,
  Fare,
  Train,
  TrainOption,
} from './types'

const API_BASE = '/api'

interface ApiErrorResponse {
  error?: string
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response

  try {
    response = await fetch(`${API_BASE}${path}`, init)
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : ''
    throw new Error(`Could not connect to the server.${detail}`, { cause: error })
  }

  let data: unknown
  try {
    data = await response.json()
  } catch {
    throw new Error('The server returned an invalid response.')
  }

  if (!response.ok) {
    const message = isApiErrorResponse(data)
      ? data.error ?? `Request failed with status ${response.status}.`
      : `Request failed with status ${response.status}.`
    throw new Error(message)
  }

  function isApiErrorResponse(data: unknown): data is ApiErrorResponse {
    return (
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      (typeof data.error === 'string' || typeof data.error === 'undefined')
    )
  }

  return data as T
}

function jsonRequest<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function login(email: string, password: string) {
  return jsonRequest<AuthResponse>('/auth/login', { email, password })
}

export function register(name: string, email: string, password: string) {
  return jsonRequest<AuthResponse>('/auth/register', { name, email, password })
}

export function getTrains(signalOrSearch?: AbortSignal | { from?: string; to?: string; date?: string; id?: string; ids?: string[]; region?: string }, maybeSignal?: AbortSignal) {
  let signal: AbortSignal | undefined
  let query = ''
  if (signalOrSearch instanceof AbortSignal) {
    signal = signalOrSearch
  } else if (signalOrSearch) {
    const params = new URLSearchParams()
    if (signalOrSearch.from) params.set('from', signalOrSearch.from)
    if (signalOrSearch.to) params.set('to', signalOrSearch.to)
    if (signalOrSearch.date) params.set('date', signalOrSearch.date)
    if (signalOrSearch.id) params.set('id', signalOrSearch.id)
    if (signalOrSearch.ids?.length) params.set('ids', signalOrSearch.ids.join(','))
    if (signalOrSearch.region) params.set('region', signalOrSearch.region)
    query = params.size ? `?${params.toString()}` : ''
    signal = maybeSignal
  }
  return request<Train[]>(`/trains${query}`, { signal })
}

export function getStations(query: string, signal?: AbortSignal) {
  return request<string[]>(`/trains/stations?${new URLSearchParams({ q: query })}`, { signal })
}

export function getTrainOptions(signal?: AbortSignal) {
  return request<TrainOption[]>('/trains/options', { signal })
}

export function createBooking(
  token: string,
  input: {
    trainId: string
    seatClass?: string
    coachId?: string
    from?: string
    to?: string
    travelDate?: string
    passengers: Array<string | { name: string; preference: string }>
  },
) {
  return request<{ message: string; booking: BookingResult }>('/bookings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  })
}

export function getBookings(token: string, signal?: AbortSignal) {
  return request<BookingRecord[]>('/bookings', {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  })
}

export function getFareQuote(
  trainId: string,
  input: { from: string; to: string; date: string; coach: string },
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    from: input.from,
    to: input.to,
    date: input.date,
    coach: input.coach,
  })
  return request<{
    trainId: string
    fromStation: string
    toStation: string
    travelDate: string
    coach: { identifier: string; type: string; available: number | null }
    fare: Fare
  }>(`/trains/${encodeURIComponent(trainId)}/quote?${params.toString()}`, { signal })
}
