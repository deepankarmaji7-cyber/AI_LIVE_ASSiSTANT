import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Load .env from the same folder as server.mjs
const envResult = dotenv.config({
  path: path.join(__dirname, '.env'),
  override: true
})

if (envResult.error) {
  console.error('Failed to load .env:', envResult.error.message)
}

console.log(
  'API key detected:',
  Boolean(process.env.OPENAI_API_KEY)
)

const app = express()
const PORT = 3002

app.use(cors({ origin: 'http://localhost:5179' }))
app.use(express.json())

// Backend health check
app.get('/health', (req, res) => {
  res.json({ status: 'Backend is running' })
})
app.get('/test', (req, res) => {
  console.log('TEST ROUTE REACHED')
  res.json({ test: 'working' })
})

app.get('/token', async (req, res) => {
  const apiKey = process.env.OPENAI_API_KEY

  console.log('TOKEN ROUTE REACHED')
  console.log('Token route sees API key:', Boolean(apiKey))

  if (!apiKey) {
    return res.status(500).json({
      error: 'OPENAI_API_KEY is missing from .env'
    })
  }

  try {
    const response = await fetch(
      'https://api.openai.com/v1/realtime/client_secrets',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          session: {
            type: 'realtime',
            model: 'gpt-realtime',
            audio: {
              output: { voice: 'marin' }
            }
          }
        })
      }
    )

    const data = await response.json()

    if (!response.ok) {
      console.error('OpenAI error:', response.status, data)

      return res.status(response.status).json({
        error:
          data.error?.message ||
          'OpenAI could not create the voice session.'
      })
    }

    if (!data.value) {
      console.error('Client secret missing from OpenAI response')

      return res.status(502).json({
        error: 'OpenAI did not return a client secret.'
      })
    }

    return res.json({ value: data.value })
  } catch (error) {
    console.error('Request failed:', error.message)

    return res.status(500).json({
      error: 'Voice session request failed.'
    })
  }
})
console.log('SERVER FILE CHECK: LiveAIAssistant server.mjs')

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Backend running at http://localhost:${PORT}`)
})