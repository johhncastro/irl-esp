import { useState, useCallback } from 'react'
import CameraSelect from './components/CameraSelect'
import CameraView from './components/CameraView'
import LogPanel from './components/LogPanel'
import type { LogEntry } from './types'

export type VideoSource =
  | { type: 'device'; deviceId: string; label: string }
  | { type: 'kawaii-cam3ds'; url: string }

function App() {
  const [source, setSource] = useState<VideoSource | null>(null)
  const [logs, setLogs] = useState<LogEntry[]>([])

  const appendLog = useCallback((message: string) => {
    const entry: LogEntry = {
      id: crypto.randomUUID(),
      time: new Date(),
      message,
    }
    setLogs((prev) => [...prev, entry])
  }, [])

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">IRL ESP</h1>
        <CameraSelect
          source={source}
          onSourceChange={setSource}
          onLog={appendLog}
        />
      </header>
      <main className="app-main">
        <section className="camera-section">
          <CameraView source={source} onLog={appendLog} />
        </section>
        <section className="log-section">
          <LogPanel logs={logs} />
        </section>
      </main>
    </div>
  )
}

export default App
