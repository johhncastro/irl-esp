import express from 'express'
import https from 'https'
import http from 'http'

const ALLOWED_PROTOCOLS = ['http:', 'https:']

function getAllowPrivate() {
  return process.env.ALLOW_PRIVATE === '1'
}

function getAllowedHosts() {
  const raw = process.env.STREAM_PROXY_ALLOWED_HOSTS
  if (!raw) return null
  return new Set(raw.split(',').map((h) => h.trim().toLowerCase()))
}

function isPrivateOrLocal(hostname) {
  if (!hostname || hostname === 'localhost') return true
  if (hostname.startsWith('127.') || hostname.startsWith('0.') || hostname.startsWith('10.') || hostname.endsWith('.local')) return true
  if (hostname.startsWith('192.168.') || hostname.startsWith('172.16.') || hostname.startsWith('172.17.') || hostname.startsWith('172.18.') || hostname.startsWith('172.19.') || hostname.startsWith('172.2') || hostname.startsWith('172.30.') || hostname.startsWith('172.31.')) return true
  return false
}

function parseAndValidateUrl(raw) {
  try {
    const url = new URL(raw)
    if (!ALLOWED_PROTOCOLS.includes(url.protocol)) return { error: 'Invalid protocol' }
    const host = url.hostname?.toLowerCase()
    if (!getAllowPrivate() && isPrivateOrLocal(host)) return { error: 'Private/local URLs not allowed' }
    const allowedHosts = getAllowedHosts()
    if (allowedHosts && host && !allowedHosts.has(host)) return { error: 'Host not in allowlist' }
    return { url }
  } catch {
    return { error: 'Invalid URL' }
  }
}

const FORWARD_HEADERS = ['content-type', 'content-length', 'cache-control', 'accept-ranges']

export function createProxyRoute() {
  const router = express.Router()

  router.get('/', async (req, res) => {
    const raw = req.query.url
    console.log(`[proxy] Request: url=${raw} ALLOW_PRIVATE=${process.env.ALLOW_PRIVATE}`)

    if (!raw || typeof raw !== 'string') {
      console.log('[proxy] Rejected: missing url param')
      res.status(400).json({ error: 'Missing or invalid url parameter' })
      return
    }

    const parsed = parseAndValidateUrl(raw)
    if (parsed.error) {
      console.log(`[proxy] Rejected: ${parsed.error}`)
      res.status(400).json({ error: parsed.error })
      return
    }

    const url = parsed.url
    console.log(`[proxy] Proxying to: ${url.href}`)
    const client = url.protocol === 'https:' ? https : http

    const proxyReq = client.request(
      url,
      { method: 'GET' },
      (proxyRes) => {
        console.log(`[proxy] Upstream responded: ${proxyRes.statusCode} content-type=${proxyRes.headers['content-type']}`)
        res.status(proxyRes.statusCode)
        for (const name of FORWARD_HEADERS) {
          const v = proxyRes.headers[name]
          if (v) res.setHeader(name, v)
        }
        proxyRes.pipe(res)
      }
    )

    proxyReq.on('error', (err) => {
      console.error(`[proxy] Upstream error: ${err.message}`)
      if (!res.headersSent) res.status(502).json({ error: 'Proxy request failed' })
    })

    req.on('close', () => proxyReq.destroy())
    proxyReq.end()
  })

  return router
}
