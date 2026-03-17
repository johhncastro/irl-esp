import express from 'express'
import { createProxyRoute } from './stream-proxy.js'

const app = express()
const PORT = process.env.PORT || 3001

app.use('/api/stream-proxy', createProxyRoute())

app.listen(PORT, () => {
  console.log(`IRL ESP proxy server on http://localhost:${PORT}`)
})
