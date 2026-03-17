import { useRef, useEffect, useCallback } from 'react'
import { PoseLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'
import type { VideoSource } from '../App'
import { getProxyStreamUrl } from '../lib/streamProxy'
import { POSE_CONNECTIONS } from '../lib/poseConnections'

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'

const LOG_THROTTLE_MS = 5000
const ERROR_LOG_THROTTLE_MS = 10000

interface CameraViewProps {
  source: VideoSource | null
  onLog: (message: string) => void
}

type PoseLandmark = { x: number; y: number; z?: number; visibility?: number }
type PoseLandmarkerResult = { landmarks: PoseLandmark[][] }

interface PoseLandmarkerVideo {
  detectForVideo(video: HTMLVideoElement, timestamp: number): PoseLandmarkerResult
}
interface PoseLandmarkerImage {
  detect(image: HTMLImageElement | HTMLCanvasElement): PoseLandmarkerResult
}

export default function CameraView({ source, onLog }: CameraViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const poseLandmarkerVideoRef = useRef<PoseLandmarkerVideo | null>(null)
  const poseLandmarkerImageRef = useRef<PoseLandmarkerImage | null>(null)
  const lastDetectLogRef = useRef(0)
  const lastErrorLogRef = useRef(0)
  const rafRef = useRef<number>(0)
  const onLogRef = useRef(onLog)
  onLogRef.current = onLog

  const log = useCallback((msg: string) => onLogRef.current(msg), [])

  const drawSkeleton = useCallback(
    (ctx: CanvasRenderingContext2D, landmarks: PoseLandmark[], width: number, height: number) => {
      ctx.strokeStyle = '#00ff41'
      ctx.lineWidth = 2
      ctx.shadowColor = 'rgba(0, 255, 65, 0.5)'
      ctx.shadowBlur = 4

      for (const [i, j] of POSE_CONNECTIONS) {
        const a = landmarks[i]
        const b = landmarks[j]
        if (!a || !b || (a.visibility !== undefined && a.visibility < 0.5) || (b.visibility !== undefined && b.visibility < 0.5)) continue
        ctx.beginPath()
        ctx.moveTo(a.x * width, a.y * height)
        ctx.lineTo(b.x * width, b.y * height)
        ctx.stroke()
      }

      ctx.shadowBlur = 0
      ctx.fillStyle = '#00ff41'
      for (const p of landmarks) {
        if (p.visibility !== undefined && p.visibility < 0.5) continue
        ctx.beginPath()
        ctx.arc(p.x * width, p.y * height, 3, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    []
  )

  // Source setup: connect to device camera or kawaii-cam3ds stream
  useEffect(() => {
    const video = videoRef.current
    const img = imgRef.current
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    if (!source) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
        streamRef.current = null
      }
      if (video) {
        video.srcObject = null
        video.removeAttribute('src')
      }
      if (img) img.removeAttribute('src')
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      return
    }

    if (source.type === 'device') {
      if (img) img.removeAttribute('src')
      if (!video) return
      navigator.mediaDevices
        .getUserMedia({ video: { deviceId: source.deviceId } })
        .then((stream) => {
          if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop())
          streamRef.current = stream
          video.srcObject = stream
          video.play().catch((e) => log(`Video play error: ${e}`))
        })
        .catch((e) => log(`Camera error: ${e instanceof Error ? e.message : String(e)}`))
      return () => {
        streamRef.current?.getTracks().forEach((t) => t.stop())
        streamRef.current = null
      }
    }

    if (source.type === 'kawaii-cam3ds') {
      if (!img) return
      const proxyUrl = getProxyStreamUrl(source.url)
      log(`Connecting to stream: ${source.url}`)
      img.src = proxyUrl
      const onError = () => {
        const now = Date.now()
        if (now - lastErrorLogRef.current >= ERROR_LOG_THROTTLE_MS) {
          lastErrorLogRef.current = now
          log(`Stream load error — check proxy is running and 3DS is reachable`)
        }
      }
      img.addEventListener('error', onError)
      return () => {
        img.removeEventListener('error', onError)
        img.removeAttribute('src')
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source])

  // Canvas resize
  useEffect(() => {
    const video = videoRef.current
    const img = imgRef.current
    const canvas = canvasRef.current
    if (!canvas) return

    if (source?.type === 'device' && video) {
      const resize = () => {
        const w = video.videoWidth || 640
        const h = video.videoHeight || 480
        canvas.width = w
        canvas.height = h
      }
      video.addEventListener('loadedmetadata', resize)
      resize()
      return () => video.removeEventListener('loadedmetadata', resize)
    }
    if (source?.type === 'kawaii-cam3ds' && img) {
      const resize = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          canvas.width = img.naturalWidth
          canvas.height = img.naturalHeight
        }
      }
      img.addEventListener('load', resize)
      resize()
      return () => img.removeEventListener('load', resize)
    }
  }, [source])

  // Pose model init — only re-run when source changes
  useEffect(() => {
    if (!source) {
      poseLandmarkerVideoRef.current = null
      poseLandmarkerImageRef.current = null
      return
    }
    let cancelled = false
    const mode = source.type === 'kawaii-cam3ds' ? 'IMAGE' : 'VIDEO'
    const initPose = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_URL)
        const landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL },
          runningMode: mode,
          numPoses: 2,
        })
        if (cancelled) return
        if (mode === 'VIDEO') {
          poseLandmarkerVideoRef.current = landmarker as unknown as PoseLandmarkerVideo
          poseLandmarkerImageRef.current = null
        } else {
          poseLandmarkerImageRef.current = landmarker as unknown as PoseLandmarkerImage
          poseLandmarkerVideoRef.current = null
        }
        log('Pose model loaded')
      } catch (e) {
        log(`Pose model load failed: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
    initPose()
    return () => {
      cancelled = true
      poseLandmarkerVideoRef.current = null
      poseLandmarkerImageRef.current = null
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source])

  // Detection loop
  useEffect(() => {
    const video = videoRef.current
    const img = imgRef.current
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const loop = () => {
      rafRef.current = requestAnimationFrame(loop)

      if (source?.type === 'device' && video && poseLandmarkerVideoRef.current) {
        if (video.readyState < 2) return
        const w = video.videoWidth
        const h = video.videoHeight
        if (w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)) {
          canvas.width = w
          canvas.height = h
        }
        let result: PoseLandmarkerResult
        try {
          result = poseLandmarkerVideoRef.current.detectForVideo(video, performance.now())
        } catch {
          return
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        if (result.landmarks?.length) {
          for (const landmarks of result.landmarks) {
            drawSkeleton(ctx, landmarks, canvas.width, canvas.height)
          }
          const now = Date.now()
          if (now - lastDetectLogRef.current >= LOG_THROTTLE_MS) {
            lastDetectLogRef.current = now
            log(`Human detected (${result.landmarks.length} pose(s))`)
          }
        }
        return
      }

      if (source?.type === 'kawaii-cam3ds' && img && poseLandmarkerImageRef.current) {
        if (img.naturalWidth === 0 || img.naturalHeight === 0) return
        if (canvas.width !== img.naturalWidth || canvas.height !== img.naturalHeight) {
          canvas.width = img.naturalWidth
          canvas.height = img.naturalHeight
        }
        let result: PoseLandmarkerResult
        try {
          result = poseLandmarkerImageRef.current.detect(img)
        } catch {
          return
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        if (result.landmarks?.length) {
          for (const landmarks of result.landmarks) {
            drawSkeleton(ctx, landmarks, canvas.width, canvas.height)
          }
          const now = Date.now()
          if (now - lastDetectLogRef.current >= LOG_THROTTLE_MS) {
            lastDetectLogRef.current = now
            log(`Human detected (${result.landmarks.length} pose(s))`)
          }
        }
      }
    }

    loop()
    return () => cancelAnimationFrame(rafRef.current)
  }, [source, drawSkeleton, log])

  if (!source) {
    return (
      <div className="camera-view-wrap">
        <span className="camera-view-placeholder">Select a camera or enter kawaii-cam3ds URL</span>
      </div>
    )
  }

  return (
    <div className="camera-view-wrap">
      {source.type === 'device' && <video ref={videoRef} muted playsInline />}
      {source.type === 'kawaii-cam3ds' && <img ref={imgRef} alt="Stream" />}
      <canvas ref={canvasRef} />
    </div>
  )
}
