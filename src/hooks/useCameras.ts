import { useState, useEffect, useCallback } from 'react'

export interface CameraDevice {
  deviceId: string
  label: string
}

export function useCameras() {
  const [devices, setDevices] = useState<CameraDevice[]>([])
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      stream.getTracks().forEach((t) => t.stop())
      const all = await navigator.mediaDevices.enumerateDevices()
      const videoInputs = all
        .filter((d) => d.kind === 'videoinput')
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${i + 1}`,
        }))
      setDevices(videoInputs)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to list cameras')
      setDevices([])
    }
  }, [])

  useEffect(() => {
    refresh()
    navigator.mediaDevices?.addEventListener?.('devicechange', refresh)
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', refresh)
  }, [refresh])

  return { devices, error, refresh }
}
