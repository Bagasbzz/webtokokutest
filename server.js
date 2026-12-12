// Startup file for cPanel "Setup Node.js App" (Phusion Passenger) or any plain
// Node host. Vercel does not use this file; it keeps running `next build` and
// its own runtime.
//
// Run `npm run build` first, then point the panel's "Application startup file"
// at server.js (or run `npm run start:server`).
const { createServer } = require('http')
const next = require('next')

const port = parseInt(process.env.PORT || '3000', 10)
// Not HOSTNAME: Linux shells often export the machine name under that variable.
const hostname = process.env.LISTEN_HOST || '0.0.0.0'

const app = next({ dev: false, hostname, port })
const handle = app.getRequestHandler()

// lib/rate-limit.ts reads the client IP from headers. Outside Vercel a visitor
// could send x-vercel-forwarded-for / x-real-ip themselves and dodge the limit,
// so drop those and set x-real-ip from what the proxy in front of us saw: the
// right-most X-Forwarded-For entry (appended by Apache/LiteSpeed/Passenger),
// else the socket address. cf-connecting-ip is only trusted when the site
// really sits behind Cloudflare (BEHIND_CLOUDFLARE=true).
function setClientIp(req) {
  delete req.headers['x-vercel-forwarded-for']
  delete req.headers['x-real-ip']
  if (process.env.BEHIND_CLOUDFLARE !== 'true') delete req.headers['cf-connecting-ip']

  const forwarded = String(req.headers['x-forwarded-for'] || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  const ip = forwarded[forwarded.length - 1] || req.socket.remoteAddress || ''
  if (ip) req.headers['x-real-ip'] = ip
}

app
  .prepare()
  .then(() => {
    createServer((req, res) => {
      setClientIp(req)
      handle(req, res)
    }).listen(port, hostname, () => {
      console.log(`> webtokoku ready on http://${hostname}:${port}`)
    })
  })
  .catch((err) => {
    console.error('Failed to start webtokoku:', err)
    process.exit(1)
  })
