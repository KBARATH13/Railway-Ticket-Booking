import { useEffect, useState } from 'react'
import { getStations } from '../api'

interface StationInputProps {
  id: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  required?: boolean
}

export function StationInput({ id, value, onChange, placeholder, className, required }: StationInputProps) {
  const [result, setResult] = useState<{ query: string; stations: string[]; error: string } | null>(null)

  useEffect(() => {
    const query = value.trim()
    if (!query) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      getStations(query, controller.signal)
        .then((stations) => setResult({ query, stations, error: '' }))
        .catch((cause: unknown) => {
          if (!controller.signal.aborted) {
            setResult({ query, stations: [], error: cause instanceof Error ? cause.message : 'Could not load station suggestions.' })
          }
        })
    }, 200)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [value])

  const current = result?.query === value.trim() ? result : null
  const errorId = `${id}-suggestions-error`
  return (
    <>
      <input id={id} className={className} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} required={required} list={`${id}-suggestions`} aria-describedby={current?.error ? errorId : undefined} autoComplete="off" />
      <datalist id={`${id}-suggestions`}>
        {current?.stations.map((station) => <option key={station} value={station} />)}
      </datalist>
      {current?.error && <span id={errorId} className="feedback" role="alert">{current.error}</span>}
    </>
  )
}
