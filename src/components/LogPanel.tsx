import { useEffect, useRef } from 'react'
import type { LogEntry } from '../types'

export default function LogPanel({ logs }: { logs: LogEntry[] }) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs])

  return (
    <div className="log-panel">
      {logs.length === 0 ? (
        <div className="log-placeholder">— log —</div>
      ) : (
        <>
          {logs.map((e) => (
            <div key={e.id} className="log-entry">
              <span className="ts">[{e.time.toLocaleTimeString('en-GB', { hour12: false })}]</span>
              {e.message}
            </div>
          ))}
          <div ref={bottomRef} />
        </>
      )}
    </div>
  )
}
