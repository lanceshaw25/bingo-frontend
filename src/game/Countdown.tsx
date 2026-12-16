import { useEffect, useState } from 'react'

interface CountdownProps {
  /** When the time runs out (ISO-8601, from the server). */
  until: string
}

// Seconds left until `until`, counting down live. It assumes this computer's clock roughly agrees
// with the server's; a few seconds off only shifts the number shown, since the server decides
// when claims close.
export function Countdown({ until }: CountdownProps) {
  const end = Date.parse(until)
  // State that changes on its own, not because of anything the user did: the current time.
  // (Passing a function means Date.now() runs only on the first render, not every redraw.)
  const [now, setNow] = useState(() => Date.now())
  const done = now >= end

  // Tick a few times a second until time is up. Each tick sets new state, so React redraws the
  // number. The effect depends on [end, done], not on `now`: it starts one timer and keeps it,
  // and the cleanup stops it once time is up, `end` changes, or the countdown disappears.
  useEffect(() => {
    if (done) return
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [end, done])

  const seconds = Math.max(0, Math.ceil((end - now) / 1000))
  return <span className="countdown">{seconds}s</span>
}
