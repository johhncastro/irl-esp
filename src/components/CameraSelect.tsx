import { useState } from 'react'
import type { VideoSource } from '../App'
import { useCameras } from '../hooks/useCameras'

const KAWAII_VALUE = '__kawaii_cam3ds__'

interface CameraSelectProps {
  source: VideoSource | null
  onSourceChange: (source: VideoSource | null) => void
  onLog: (message: string) => void
}

export default function CameraSelect({ source, onSourceChange, onLog }: CameraSelectProps) {
  const { devices } = useCameras()
  const [kawaiiUrl, setKawaiiUrl] = useState('')
  const isKawaii = source?.type === 'kawaii-cam3ds'
  const selectValue = source?.type === 'device' ? source.deviceId : KAWAII_VALUE

  const handleSelectChange = (value: string) => {
    if (value === KAWAII_VALUE) {
      onSourceChange(null)
      return
    }
    const device = devices.find((d) => d.deviceId === value)
    if (device) {
      onSourceChange({ type: 'device', deviceId: device.deviceId, label: device.label })
      onLog(`Camera selected: ${device.label}`)
    }
  }

  const handleKawaiiSubmit = () => {
    let url = kawaiiUrl.trim()
    if (!url) return
    if (!url.endsWith('/stream')) {
      url = url.replace(/\/+$/, '') + '/stream'
    }
    onSourceChange({ type: 'kawaii-cam3ds', url })
    onLog(`Source: kawaii-cam3ds — URL: ${url}`)
  }

  return (
    <div className="camera-select-wrap">
      <label htmlFor="camera-select">Source</label>
      <select
        id="camera-select"
        value={source?.type === 'device' ? source.deviceId : KAWAII_VALUE}
        onChange={(e) => handleSelectChange(e.target.value)}
      >
        <option value={KAWAII_VALUE}>kawaii-cam3ds</option>
        {devices.map((d) => (
          <option key={d.deviceId} value={d.deviceId}>
            {d.label}
          </option>
        ))}
      </select>

      {selectValue === KAWAII_VALUE && (
        <div className="kawaii-url-row">
          <input
            type="url"
            placeholder="e.g. http://192.168.1.x:8080 (/stream added automatically)"
            value={kawaiiUrl}
            onChange={(e) => setKawaiiUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleKawaiiSubmit()}
          />
          <button
            type="button"
            onClick={handleKawaiiSubmit}
            className="btn-primary"
          >
            Load
          </button>
        </div>
      )}

      {isKawaii && source.type === 'kawaii-cam3ds' && (
        <span className="kawaii-active">Active: {source.url}</span>
      )}
    </div>
  )
}
