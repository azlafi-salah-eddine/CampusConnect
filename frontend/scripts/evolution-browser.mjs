// Real Chrome journeys against an isolated database prepared by edulink:browser-fixture.
import { spawn } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const baseURL = process.env.QA_BASE_URL || 'http://localhost:5193'
const apiURL = process.env.QA_API_URL || 'http://localhost:8019'
const fixture = JSON.parse(await readFile(process.env.QA_FIXTURE || join(tmpdir(), 'edulink-evolution-fixture.json'), 'utf8'))
const artifacts = resolve(process.env.QA_ARTIFACTS_DIR || join(tmpdir(), 'edulink-evolution-browser'))
await mkdir(artifacts, { recursive: true })
const profile = await mkdtemp(join(tmpdir(), 'edulink-evolution-chrome-'))
const port = Number(process.env.QA_CDP_PORT || 9453)
const chrome = spawn(process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore', windowsHide: true })
const pause = (ms) => new Promise((done) => setTimeout(done, ms))
const checks = []
const errors = []
let ws
let screenshot

try {
  let target
  for (let i = 0; i < 40; i++) {
    try { target = await (await fetch(`http://localhost:${port}/json/new?about:blank`, { method: 'PUT' })).json(); break }
    catch { await pause(200) }
  }
  assert(target, 'Chrome DevTools unavailable')
  ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((done, reject) => { ws.addEventListener('open', done, { once: true }); ws.addEventListener('error', reject, { once: true }) })
  let sequence = 0
  const pending = new Map()
  ws.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    if (message.id && pending.has(message.id)) {
      const item = pending.get(message.id)
      pending.delete(message.id)
      clearTimeout(item.timeout)
      if (message.error) item.reject(new Error(message.error.message)); else item.done(message.result)
    }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text)
  })
  const send = (method, params = {}) => new Promise((done, reject) => {
    const id = ++sequence
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)) }, 15000)
    pending.set(id, { done, reject, timeout })
    ws.send(JSON.stringify({ id, method, params }))
  })
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    assert(!result.exceptionDetails, result.exceptionDetails?.exception?.description || result.exceptionDetails?.text)
    return result.result.value
  }
  const wait = async (expression) => {
    for (let i = 0; i < 70; i++) {
      if (await evaluate(expression)) return
      await pause(150)
    }
    throw new Error('Page condition failed: ' + expression + '\n' + await evaluate('document.body.innerText.slice(0,1800)'))
  }
  const visit = async (path) => { await send('Page.navigate', { url: baseURL + path }); await pause(250) }
  const input = async (selector, value) => evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw new Error('Missing input');
    const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(String(value))});
    el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true}));
  })()`)
  const button = async (label) => {
    const expression = `[...document.querySelectorAll('button')].find(el => el.textContent.trim() === ${JSON.stringify(label)} && !el.disabled)`
    await wait(`!!(${expression})`)
    await evaluate(`(${expression}).click()`)
  }
  const fillLabel = async (label, value) => {
    const id = await evaluate(`[...document.querySelectorAll('.modal label')].find(el => el.textContent.trim().startsWith(${JSON.stringify(label)}))?.htmlFor`)
    assert(id, 'Missing label: ' + label)
    await input('[id=' + JSON.stringify(id) + ']', value)
  }
  const request = async (path, method = 'GET', data) => {
    return evaluate(`(async () => {
      const response = await fetch(${JSON.stringify(apiURL + path)}, {method:${JSON.stringify(method)}, credentials:'include',
        headers:{'Accept':'application/json','Content-Type':'application/json','X-Requested-With':'XMLHttpRequest',
          'X-XSRF-TOKEN':decodeURIComponent(document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] || '')},
        ${data === undefined ? '' : 'body:JSON.stringify(' + JSON.stringify(data) + '),'}
      });
      return {status:response.status, body:await response.json()};
    })()`)
  }
  const login = async (role) => {
    if (await evaluate('location.origin') === baseURL) await request('/api/auth/logout', 'POST').catch(() => {})
    await send('Page.navigate', { url: 'about:blank' })
    await wait(`location.href === 'about:blank' && document.readyState === 'complete'`)
    await pause(150)
    await send('Storage.clearCookies')
    await visit('/login')
    await wait('!!document.querySelector("input[name=email]")')
    await input('input[name=email]', fixture.users[role].email)
    await input('input[name=password]', fixture.users[role].password)
    await evaluate('document.querySelector("form").requestSubmit()')
    await wait('!!document.querySelector(".operations-dashboard")')
  }
  const attach = async (files) => {
    const { root } = await send('DOM.getDocument')
    const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: '.modal input[type=file]' })
    assert(nodeId)
    await send('DOM.setFileInputFiles', { nodeId, files })
  }
  screenshot = async (name) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
    await writeFile(join(artifacts, name + '.png'), Buffer.from(data, 'base64'))
  }
  const viewport = async (width) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: false })
    await pause(150)
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), true, 'Overflow at ' + width)
  }
  await send('Page.enable')
  await send('Runtime.enable')
  await viewport(1440)
  await visit('/')
  await wait('!!document.querySelector(".public-footer")')
  const social = await evaluate(`[...document.querySelectorAll('.public-footer__social a')].map(el => ({url:el.href,target:el.target,rel:el.rel}))`)
  for (const url of ['https://www.linkedin.com/in/edu-link-321526453/', 'https://www.facebook.com/profile.php?id=61596809623672']) {
    const link = social.find((item) => item.url === url)
    assert(link); assert.equal(link.target, '_blank'); assert.match(link.rel, /noopener/); assert.match(link.rel, /noreferrer/)
  }
  checks.push('Official LinkedIn/Facebook links and safe new tabs')

  const imageFiles = [resolve('public/images/edulink-logo.png'), resolve('public/images/edulink-logo2.png')]
  const future = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10)
  const title = 'QA Galerie événement ' + fixture.users.etudiant.id
  const payload = { titre: title, date_debut: future, date_fin: future, heure_debut: '10:00', heure_fin: '12:00', lieu: 'Campus QA', capacite_maximale: 30, statut: 'publie' }
  const createInEditor = async (name, club = false) => {
    await visit('/evenements')
    await button('Créer un événement')
    await wait('!!document.querySelector(".modal input[name=titre]")')
    for (const [key, value] of Object.entries({ titre: name, date_debut: future, date_fin: future, lieu: 'Campus QA' })) await input('.modal input[name=' + key + ']', value)
    await fillLabel('Statut', 'publie')
    if (club) {
      await wait(`!!document.querySelector('.modal .lookup-select select option[value="${fixture.club_id}"]')`)
      await fillLabel('Club', fixture.club_id)
    }
    await attach(club ? imageFiles.slice(0, 1) : imageFiles)
    await wait(`document.querySelectorAll('.modal .event-image-picker img').length === ${club ? 1 : 2} && [...document.querySelectorAll('.modal .event-image-picker img')].every(img => img.naturalWidth > 0)`)
    await screenshot(club ? 'club-event-editor' : 'organizer-event-editor')
    await evaluate('document.querySelector(".modal form").requestSubmit()')
    await wait('!document.querySelector(".modal")')
    await wait(`document.body.innerText.includes(${JSON.stringify(name)})`)
    const result = await request('/api/events?q=' + encodeURIComponent(name))
    assert.equal(result.status, 200)
    assert.equal(result.body.data.length, 1)
    return result.body.data[0]
  }

  await login('organisateur')
  let event = await createInEditor(title)
  assert.equal(event.images.length, 2)
  assert.equal(event.createur.role, 'organisateur')
  checks.push('Organizer creates an event with two real uploads and previews')
  await visit('/evenements/' + event.id_evenement)
  await wait('document.querySelectorAll(".event-gallery__thumbnails button").length === 2')
  await evaluate('document.querySelectorAll(".event-gallery__thumbnails button")[1].click()')
  assert.equal(await evaluate('document.querySelectorAll(".event-gallery__thumbnails button")[1].getAttribute("aria-pressed")'), 'true')
  assert.equal(await evaluate('document.querySelector(".event-gallery__main img").src'), event.images[1].url)
  checks.push('Gallery selection displays the selected image')
  const oldImage = event.images[0].url
  await button('Modifier')
  await wait('document.querySelectorAll(".event-image-picker input[type=checkbox]").length === 2')
  await evaluate('document.querySelector(".event-image-picker input[type=checkbox]").click()')
  await attach(imageFiles.slice(1))
  await wait('document.querySelectorAll(".event-image-picker img").length === 3')
  await evaluate('document.querySelector(".modal form").requestSubmit()')
  await wait('!document.querySelector(".modal")')
  event = (await request('/api/events/' + event.id_evenement)).body.data
  assert.equal(event.images.length, 2)
  assert.equal(await evaluate(`fetch(${JSON.stringify(oldImage)}, {credentials:'include'}).then(response => response.status)`), 404)
  checks.push('Image replacement deletes the old file and keeps the remaining image')
  for (const width of [1440, 390, 320]) {
    await viewport(width)
    await screenshot('organizer-event-' + width)
  }
  checks.push('Event gallery fits desktop and mobile widths')

  await viewport(1440)
  await login('etudiant')
  const clubEvent = await createInEditor('QA Événement du club ' + fixture.users.etudiant.id, true)
  assert.equal(clubEvent.createur.role, 'responsable_club')
  assert.equal(clubEvent.club.id_club, fixture.club_id)
  checks.push('Active club responsible creates a club event with an image')
  await visit('/evenements/' + event.id_evenement)
  await button('M’inscrire')
  await wait('document.body.innerText.includes("Annuler mon inscription")')
  const registrations = (await request('/api/registrations')).body.data
  const registration = registrations.find((item) => item.id_evenement === event.id_evenement)
  assert(registration)
  checks.push('Student registration uses the real API')

  await login('organisateur')
  const past = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
  const moved = await request('/api/events/' + event.id_evenement, 'PUT', { ...payload, date_debut: past, date_fin: past })
  assert.equal(moved.status, 200)
  assert.equal(moved.body.data.images.length, 2)
  const attendance = await request('/api/registrations/' + registration.id_inscription + '/attendance', 'PATCH', { statut_presence: 'present' })
  assert.equal(attendance.status, 200)
  checks.push('Attendance confirmation and JSON event updates preserve images')

  await login('etudiant')
  await visit('/participations')
  await wait('!!document.querySelector(".data-table") && document.body.innerText.includes("Présent")')
  assert.equal(await evaluate('document.body.innerText.includes("Club scientifique QA")'), true)
  await button('Activer le partage public')
  await wait('!!document.querySelector("#history-share-url")')
  const sharedURL = await evaluate('document.querySelector("#history-share-url").value')
  const sharedPath = new URL(sharedURL).pathname
  assert.equal(new URL(sharedURL).origin, baseURL)
  await send('Browser.grantPermissions', { origin: baseURL, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] })
  await send('Page.bringToFront')
  const copyButton = await evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find(el => el.textContent.trim() === 'Copier le lien');
    button.scrollIntoView({block:'center'});
    const rect = button.getBoundingClientRect(); return {x:rect.x + rect.width / 2, y:rect.y + rect.height / 2};
  })()`)
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...copyButton, button: 'left', clickCount: 1 })
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...copyButton, button: 'left', clickCount: 1 })
  await wait('document.body.innerText.includes("Lien copié")')
  assert.equal(await evaluate('navigator.clipboard.readText()'), sharedURL)
  checks.push('The public link is copied to the clipboard')
  for (const width of [1440, 390, 320]) {
    await viewport(width)
    await screenshot('private-history-' + width)
  }
  checks.push('Personal history includes clubs, registrations and attendance on desktop/mobile')
  checks.push('Student enables a public link through the interface')

  await send('Page.navigate', { url: 'about:blank' })
  await send('Storage.clearCookies')
  await visit(sharedPath)
  await wait('!!document.querySelector(".data-table")')
  assert.equal(await evaluate('document.querySelectorAll(".data-table tbody tr").length'), 2)
  assert.equal(await evaluate('document.body.innerText.includes("Projecteur QA")'), false)
  assert.equal(await evaluate('document.body.innerText.includes("Demande de matériel")'), false)
  assert.equal(await evaluate('document.querySelector("meta[name=robots]").content'), 'noindex, nofollow')
  assert.equal(await evaluate('document.querySelector("meta[name=referrer]").content'), 'no-referrer')
  for (const width of [1440, 390, 320]) {
    await viewport(width)
    await screenshot('public-history-' + width)
  }
  checks.push('Anonymous shared history only shows joined clubs and confirmed public attendance')

  await viewport(1440)
  await login('etudiant')
  await visit('/participations')
  await button('Désactiver le partage public')
  await wait('!document.querySelector("#history-share-url")')
  await send('Page.navigate', { url: 'about:blank' })
  await send('Storage.clearCookies')
  await visit(sharedPath)
  await wait('!!document.querySelector(".alert--error")')
  assert.equal(await evaluate('!!document.querySelector(".data-table")'), false)
  checks.push('Disabling sharing invalidates the public link for guests')

  await visit('/evenements/' + clubEvent.id_evenement)
  await wait('!!document.querySelector(".event-gallery__main img") && document.querySelector(".event-gallery__main img").naturalWidth > 0')
  assert.equal(await evaluate('document.body.innerText.includes("Responsable de club")'), true)
  checks.push('Public event details show the image, creator role and club')
  await login('administrateur')
  for (const [id, role] of [[event.id_evenement, 'Organisateur'], [clubEvent.id_evenement, 'Responsable de club']]) {
    await visit('/evenements/' + id)
    await wait(`!!document.querySelector('.detail-hero') && document.body.innerText.includes(${JSON.stringify(role)})`)
  }
  checks.push('Administrator can consult both creator types')
  assert.deepEqual(errors, [])
  console.log(JSON.stringify({ result: 'passed', checks: checks.length, scenarios: checks, exceptions: errors, screenshots: artifacts }))
} catch (error) {
  if (screenshot) await screenshot('failure').catch(() => {})
  console.error(error)
  process.exitCode = 1
} finally {
  ws?.close()
  chrome.kill()
  await pause(300)
  const resolvedProfile = resolve(profile)
  assert.equal(dirname(resolvedProfile), resolve(tmpdir()))
  assert(basename(resolvedProfile).startsWith('edulink-evolution-chrome-'))
  await rm(resolvedProfile, { recursive: true, force: true, maxRetries: 4, retryDelay: 300 })
}
