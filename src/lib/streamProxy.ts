const API_BASE = '/api'

/**
 * Returns the proxy URL for the given stream URL.
 * The frontend uses this to load the stream same-origin so pose detection can run.
 */
export function getProxyStreamUrl(url: string): string {
  const encoded = encodeURIComponent(url)
  return `${API_BASE}/stream-proxy?url=${encoded}`
}
