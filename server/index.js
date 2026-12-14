import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import cors from 'cors'

import './database.js'
import { config } from './config.js'
import { healthRouter } from './routes/health.js'
import { packageStorage } from './storage/packageStorage.js'
import { installationsRouter } from './routes/installations.js'
import { sharesRouter } from './routes/shares.js'

const app = express()

app.use(cors({
  origin: config.corsOrigins,
  credentials: true,
}))

app.use('/health', healthRouter)
app.use('/api/health', healthRouter)
app.use('/api/installations', installationsRouter)
app.use('/api/shares', sharesRouter)
app.use(express.json({ limit: '25mb' }))

app.get('/api', (_request, response) => {
  response.json({ status: 'ok', service: 'ContriLab API' })
})

if (fs.existsSync(config.clientDirectory)) {
  app.use(express.static(config.clientDirectory))

  app.use((request, response, next) => {
    if (request.path.startsWith('/api')) {
      response.status(404).json({ error: 'API route not found.' })
      return
    }
    if (request.method !== 'GET') {
      next()
      return
    }
    response.sendFile(path.join(config.clientDirectory, 'index.html'))
  })
}

app.listen(config.port, () => {
  console.log(`ContriLab server listening on http://127.0.0.1:${config.port}`)
})

export { packageStorage }
