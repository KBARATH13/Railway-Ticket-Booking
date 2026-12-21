import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const rawPort = process.argv[2] ?? process.env.PORT ?? '5173'
const port = Number(rawPort)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new RangeError(`Invalid frontend port: ${rawPort}`)
}

const server = await createServer({
  root,
  server: {
    host: '127.0.0.1',
    port,
    strictPort: true,
  },
})

await server.listen()
server.printUrls()
console.log('Proxying /api/* and /health to http://127.0.0.1:3000')

let closing = false

async function closeServer() {
  if (closing) return
  closing = true

  try {
    await server.close()
  } catch (error) {
    console.error('Could not shut down the Vite dev server cleanly:', error)
    process.exitCode = 1
  }
}

process.once('SIGINT', closeServer)
process.once('SIGTERM', closeServer)
