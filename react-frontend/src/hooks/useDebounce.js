import { useEffect, useRef, useState } from 'react'

export default function useDebounce(value, delayMs = 250) {
  const [debounced, setDebounced] = useState(value)
  const timerRef = useRef(null)

  useEffect(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current)
    }
    timerRef.current = window.setTimeout(() => {
      setDebounced(value)
    }, delayMs)
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [value, delayMs])

  return debounced
}
