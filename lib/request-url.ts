/**
 * URL absolut untuk redirect. Di cPanel (Passenger + server.js) request.url berisi alamat
 * internal (mis. https://0.0.0.0:3000), jadi host diambil dari header yang dikirim browser.
 */
export function absoluteUrl(request: Request, path: string) {
  const headers = request.headers
  const host = (headers.get('x-forwarded-host') || headers.get('host') || '').split(',')[0].trim()
  if (!host) return new URL(path, request.url)
  const forwardedProto = (headers.get('x-forwarded-proto') || '').split(',')[0].trim()
  const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/.test(host)
  const proto = forwardedProto || (isLocal ? 'http' : 'https')
  return new URL(path, `${proto}://${host}`)
}
