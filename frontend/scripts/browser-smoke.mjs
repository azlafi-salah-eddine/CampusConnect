// Read-only UI checks. Start Laravel and Vite first, then supply QA_EMAIL/QA_PASSWORD.
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const profile = await mkdtemp(join(tmpdir(), 'edulink-ui-'))
const port = 9347
const chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', '--no-first-run',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' })
const pause = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms))
let ws
const errors = []

try {
  let target
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const response = await fetch(`http://localhost:${port}/json/new?about:blank`, { method: 'PUT' })
      target = await response.json()
      break
    } catch { await pause(250) }
  }
  assert(target, 'Chrome DevTools unavailable')
  ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolvePromise, reject) => {
    ws.addEventListener('open', resolvePromise, { once: true })
    ws.addEventListener('error', reject, { once: true })
  })
  let sequence = 0
  const pending = new Map()
  ws.addEventListener('message', ({ data }) => {
    const event = JSON.parse(data)
    if (event.id && pending.has(event.id)) {
      const item = pending.get(event.id)
      pending.delete(event.id)
      clearTimeout(item.timeout)
      if (event.error) item.reject(new Error(event.error.message))
      else item.resolvePromise(event.result)
    }
    if (event.method === 'Runtime.exceptionThrown') errors.push(event.params.exceptionDetails.text)
  })
  const send = (method, params = {}) => new Promise((resolvePromise, reject) => {
    const id = ++sequence
    const timeout = setTimeout(() => reject(new Error(`CDP timeout: ${method}`)), 15000)
    pending.set(id, { resolvePromise, reject, timeout })
    ws.send(JSON.stringify({ id, method, params }))
  })
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    assert(!result.exceptionDetails, result.exceptionDetails?.text)
    return result.result.value
  }
  const wait = async (expression) => {
    for (let attempt = 0; attempt < 60; attempt++) {
      if (await evaluate(expression)) return
      await pause(200)
    }
    throw new Error(`Page condition failed: ${expression}`)
  }
  const visit = async (path) => {
    await send('Page.navigate', { url: `http://localhost:5173${path}` })
    await pause(500)
  }
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
  await visit('/verify-email')
  await wait("!!document.querySelector('input[autocomplete=\"one-time-code\"]')")
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, 'OTP mobile overflow')
  await evaluate("document.querySelector('form').requestSubmit()")
  await wait("document.body.innerText.includes('Vérification impossible')")
  await visit('/register')
  await wait("!!document.querySelector('input[placeholder=\"prenom.nom@usms.ac.ma\"]')")

  // Parcours de récupération (adresse universitaire inconnue : aucune donnée modifiée).
  await visit('/forgot-password')
  await wait("!!document.querySelector('input[name=email]')")
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, 'Forgot password mobile overflow')
  await evaluate("document.querySelector('input[name=email]').focus()")
  await send('Input.insertText', { text: `qa.unknown.${Date.now()}@usms.ac.ma` })
  await evaluate("document.querySelector('form').requestSubmit()")
  await wait("!!document.querySelector('.otp-input')")
  await wait("document.body.innerText.includes('Si cette adresse correspond à un compte éligible')")

  // Lien d'activation incomplet : message explicite, pas d'exception.
  await visit('/activation-organisateur')
  await wait("document.body.innerText.includes('Activation impossible')")


  assert(process.env.QA_EMAIL && process.env.QA_PASSWORD, 'Set QA_EMAIL and QA_PASSWORD for admin checks')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false })
  await visit('/login')
  await wait("!!document.querySelector('input[name=email]')")
  for (const [name, value] of [['email', process.env.QA_EMAIL], ['password', process.env.QA_PASSWORD]]) {
    await evaluate(`document.querySelector('input[name=${name}]').focus()`)
    await send('Input.insertText', { text: value })
  }
  await evaluate("document.querySelector('form').requestSubmit()")
  await wait("location.pathname === '/dashboard/admin'")
  await visit('/clubs')
  await wait("!!document.querySelector('.club-card') && !document.querySelector('.spinner')")
  await wait("[...document.querySelectorAll('.club-logo img')].every(img => img.complete && img.naturalWidth > 0)")
  const logos = await evaluate("[...document.querySelectorAll('.club-logo img')].map(img => ({ loaded: img.naturalWidth > 0, fit: getComputedStyle(img).objectFit }))")
  assert(logos.length > 0, 'No existing club logo available for read-only check')
  assert(logos.every((logo) => logo.loaded && logo.fit === 'contain'))
  await visit('/admin/clubs')
  await wait("[...document.querySelectorAll('button')].some(b => b.textContent.includes('Nouveau club'))")
  await evaluate("[...document.querySelectorAll('button')].find(b => b.textContent.includes('Nouveau club')).click()")
  await wait("!!document.querySelector('#club-logo-input')")
  const doc = await send('DOM.getDocument')
  const input = await send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#club-logo-input' })
  await send('DOM.setFileInputFiles', { nodeId: input.nodeId, files: [resolve('public/images/edulink-logo.png')] })
  await wait("!!document.querySelector('.logo-upload img') && document.querySelector('.logo-upload img').naturalWidth > 0")
  await evaluate("document.querySelector('.modal__close').click()")
  await visit('/admin/utilisateurs')
  await wait("document.body.innerText.includes('Gestion des utilisateurs')")
  await wait("[...document.querySelectorAll('button')].some(b => b.textContent.includes('Détails'))")
  assert.equal(await evaluate("document.querySelectorAll('.data-table tbody tr').length > 0"), true, 'No user rows')
  await evaluate("[...document.querySelectorAll('button')].find(b => b.textContent.includes('Détails')).click()")
  await wait("!!document.querySelector('.modal') && document.body.innerText.includes('Détails de l’utilisateur')")
  await wait("document.body.innerText.includes('Aucun mot de passe')")
  await evaluate("document.querySelector('.modal__close').click()")
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
  await visit('/admin/utilisateurs')
  await wait("!!document.querySelector('.data-table')")
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, 'Users mobile overflow')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false })

  assert.deepEqual(errors, [])
  console.log(JSON.stringify({ otpMobile: true, otpValidation: true, universityHint: true,
    forgotPasswordFlow: true, activationInvalidLink: true, adminLogin: true, publicLogos: logos.length,
    logoPreview: true, adminUsers: true, userDetail: true, usersMobile: true,
    mutationsSaved: false, exceptions: errors }))
  await send('Browser.close')
} finally {
  ws?.close()
  chrome.kill()
  await pause(500)
  await rm(profile, { recursive: true, force: true, maxRetries: 3 }).catch(() => {})
}