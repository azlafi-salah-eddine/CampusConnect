// Smoke test navigateur de la refonte EduLink (base de test isolée + serveurs QA).
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const baseURL = process.env.QA_BASE_URL || 'http://localhost:5195'
const apiURL = process.env.QA_API_URL || 'http://localhost:8025'
const fixture = JSON.parse(await readFile(process.env.QA_FIXTURE || join(tmpdir(), 'edulink-redesign-fixture.json'), 'utf8'))
const artifacts = process.env.QA_ARTIFACTS_DIR || join(tmpdir(), 'edulink-redesign-browser')
await mkdir(artifacts, { recursive: true })
const profile = await mkdtemp(join(tmpdir(), 'edulink-redesign-chrome-'))
const port = Number(process.env.QA_CDP_PORT || 9466)
const chrome = spawn(process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore', windowsHide: true })

const pause = (ms) => new Promise((done) => setTimeout(done, ms))
const checks = []
const errors = []
let ws

try {
  let target
  for (let i = 0; i < 40; i++) {
    try { target = await (await fetch(`http://localhost:${port}/json/new?about:blank`, { method: 'PUT' })).json(); break }
    catch { await pause(200) }
  }
  assert(target, 'Chrome DevTools indisponible')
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
  await send('Page.enable')
  await send('Runtime.enable')

  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    assert(!result.exceptionDetails, result.exceptionDetails?.exception?.description || result.exceptionDetails?.text)
    return result.result.value
  }
  const wait = async (expression, attempts = 80) => {
    for (let i = 0; i < attempts; i++) {
      if (await evaluate(expression)) return
      await pause(150)
    }
    throw new Error('Condition échouée: ' + expression + '\n' + await evaluate('document.body.innerText.slice(0, 1400)'))
  }
  const visit = async (path) => { await send('Page.navigate', { url: baseURL + path }); await pause(300) }
  const metrics = (width) => send('Emulation.setDeviceMetricsOverride', {
    width, height: width <= 480 ? 844 : 900, deviceScaleFactor: 1, mobile: width <= 480,
  })

  const input = async (selector, value) => evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw new Error('Champ introuvable: ' + ${JSON.stringify(selector)});
    const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(String(value))});
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  })()`)
  const clickText = async (label) => {
    const expr = `[...document.querySelectorAll('button, a')].find((el) => el.textContent.trim() === ${JSON.stringify(label)} && !el.disabled)`
    await wait(`!!(${expr})`)
    await evaluate(`(${expr}).click()`)
  }
  const login = async (role) => {
    await visit('/login')
    await wait(`!!document.querySelector('input[name=email]') && !!document.querySelector('input[name=password]')`)
    await input('input[name=email]', fixture.users[role].email)
    await input('input[name=password]', fixture.users[role].password)
    await evaluate(`document.querySelector('form').requestSubmit()`)
    await wait(`location.pathname.startsWith('/dashboard')`)
    await pause(500)
  }
  const apiLogout = async () => {
    await evaluate(`(async () => {
      const xsrf = decodeURIComponent(document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] || '');
      await fetch(${JSON.stringify(apiURL + '/api/auth/logout')}, { method: 'POST', credentials: 'include',
        headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-XSRF-TOKEN': xsrf } });
    })()`)
    await send('Page.navigate', { url: 'about:blank' })
  }
  const shot = async (name) => {
    const result = await send('Page.captureScreenshot', { format: 'png' })
    await writeFile(join(artifacts, name), Buffer.from(result.data, 'base64'))
  }
  const assertNoOverflow = async (path, widths, label, { waitText, noSidebar = false } = {}) => {
    for (const width of widths) {
      await metrics(width)
      await visit(path)
      await wait(`document.readyState === 'complete' && !document.querySelector('.page-loader') && document.body.innerText.trim().length > 30`)
      if (waitText) await wait(`document.body.innerText.includes(${JSON.stringify(waitText)})`)
      await pause(600)
      const info = await evaluate(`({ inner: window.innerWidth, scroll: document.documentElement.scrollWidth })`)
      assert(info.scroll <= info.inner + 1, `${label} ${path} déborde à ${width}px: ${JSON.stringify(info)}`)
      if (noSidebar) assert.equal(await evaluate(`Boolean(document.querySelector('.sidebar'))`), false, `${label}: sidebar inattendue sur ${path}`)
    }
    await metrics(1440)
    checks.push(`${label}: ${path} sans débordement horizontal (${widths.join(', ')}px)`)
  }

  await metrics(1440)

  // 1. Étudiant : popup d'intérêts, navbar, profil, pages clés.
  await login('etudiant')
  await wait(`location.pathname === '/dashboard/etudiant' && document.body.innerText.includes('Bienvenue sur EduLink')`)
  await wait(`document.querySelectorAll('.interest-option').length >= 10`)
  assert((await evaluate(`document.querySelectorAll('.interest-option').length`)) >= 10, 'Centres d’intérêt manquants')
  await shot('student-onboarding.png')
  await evaluate(`(() => { const b = [...document.querySelectorAll('.interest-option')]; b[0].click(); b[1].click(); })()`)
  await clickText('Enregistrer mes intérêts (2)')
  await wait(`!document.querySelector('.modal') && document.querySelectorAll('.student-hero .chip').length === 2`)
  checks.push('Étudiant: popup de bienvenue, sélection multiple et enregistrement des centres d’intérêt')

  const mainLinks = await evaluate(`[...document.querySelectorAll('.student-nav__links a')].map((a) => a.textContent.trim())`)
  assert.deepEqual(mainLinks, ['Accueil', 'Clubs', 'Événements'])
  await evaluate(`document.querySelector('.student-nav__account').click()`)
  await wait(`!!document.querySelector('#student-profile-menu')`)
  const menuText = await evaluate(`document.querySelector('#student-profile-menu').textContent`)
  const menuCount = await evaluate(`document.querySelectorAll('#student-profile-menu a').length`)
  assert.equal(menuCount, 6)
  for (const label of ['Messagerie', 'Historique', 'Notifications']) assert(menuText.includes(label), 'Menu personnel incomplet: ' + label)
  assert.equal(/Paramètres du compte/i.test(menuText), false)
  await evaluate(`document.querySelector('.student-nav__account').click()`)
  checks.push('Étudiant: navbar Accueil/Clubs/Événements + menu personnel regroupé (6 liens, sans Paramètres du compte)')
  await shot('student-home.png')

  await visit('/profile')
  await wait(`document.body.innerText.includes('Centres d’intérêt') && document.body.innerText.includes('Mes clubs')`)
  assert.equal(await evaluate(`Boolean(document.querySelector('[name=id_niveau]'))`), false, 'Le profil ne doit plus proposer de niveau')
  assert.equal(await evaluate(`document.querySelectorAll('.interest-option.is-selected').length`), 2)
  await pause(400)
  await shot('student-profile.png')
  await send('Page.reload')
  await wait(`document.readyState === 'complete' && document.body.innerText.includes('Centres d’intérêt')`)
  await pause(600)
  assert.equal(await evaluate(`Boolean(document.querySelector('.modal'))`), false, 'La popup ne doit pas réapparaître')
  checks.push('Étudiant: popup affichée une seule fois, intérêts visibles et modifiables dans le profil, clubs/activités présents')

  await metrics(390)
  await visit('/dashboard/etudiant')
  await wait(`document.body.innerText.includes('Clubs à découvrir')`)
  await pause(400)
  await shot('student-home-mobile.png')
  for (const path of ['/dashboard/etudiant', '/profile', '/clubs', '/evenements', '/messages', '/notifications']) {
    await assertNoOverflow(path, [1440, 1024, 390, 320], 'Étudiant', { noSidebar: true })
  }

  await evaluate(`document.querySelector('.student-nav__account').click()`)
  await wait(`!!document.querySelector('#student-profile-menu')`)
  await clickText('Se déconnecter')
  await wait(`location.pathname === '/login'`)
  await send('Page.navigate', { url: 'about:blank' })


  // 2. Administrateur : tableau de bord simplifié + demandes organisateurs.
  await login('administrateur')
  await wait(`location.pathname === '/dashboard/admin' && document.body.innerText.includes('Administration EduLink')`)
  await wait(`document.body.innerText.includes('Demandes organisateurs')`)
  assert.equal(await evaluate(`Boolean(document.querySelector('.operations-dashboard'))`), false)
  await shot('admin-dashboard.png')
  checks.push('Administrateur: tableau de bord simplifié avec accès direct aux demandes organisateurs')

  await visit('/admin/organisateurs')
  await wait(`!!document.querySelector('.tabs') && document.body.innerText.includes('Demandes d’inscription organisateur')`)
  const tabText = await evaluate(`document.querySelector('.tabs').textContent`)
  for (const label of ['En attente', 'Acceptées', 'Refusées', 'Toutes']) assert(tabText.includes(label), 'Onglet manquant: ' + label)
  await wait(`document.body.innerText.includes('Aucune demande')`)
  await shot('admin-organizer-requests.png')
  await metrics(390)
  await visit('/admin/organisateurs')
  await wait(`!!document.querySelector('.tabs') && document.body.innerText.includes('Demandes d’inscription organisateur')`)
  await pause(600)
  await shot('admin-organizer-requests-mobile.png')
  for (const path of ['/dashboard/admin', '/admin/utilisateurs', '/admin/organisateurs', '/admin/clubs', '/admin/responsables', '/admin/filieres']) {
    await assertNoOverflow(path, [1440, 1024, 390], 'Administrateur')
  }
  await apiLogout()

  // 3. Organisateur : tableau de bord simplifié et pages clés.
  await login('organisateur')
  await wait(`location.pathname === '/dashboard/organisateur' && document.body.innerText.includes('Mes prochains événements')`)
  assert.equal(await evaluate(`document.querySelectorAll('.quick-link').length`), 4)
  await shot('organizer-dashboard.png')
  for (const path of ['/dashboard/organisateur', '/evenements', '/messages', '/profile']) {
    await assertNoOverflow(path, [1440, 390], 'Organisateur')
  }
  checks.push('Organisateur: tableau de bord simplifié avec 4 accès rapides, pages clés responsives')
  await apiLogout()

  // 4. Inscription publique : onglets Étudiant / Organisateur + page d'accueil publique.
  await metrics(1440)
  await visit('/register')
  await wait(`Boolean(document.querySelector('select[name=id_filiere]'))`)
  assert.equal(await evaluate(`Boolean(document.querySelector('[name=id_niveau]'))`), false, 'L’inscription ne doit plus demander de niveau')
  await wait(`document.body.innerText.includes('Rejoignez EduLink') && document.querySelectorAll('.auth-role').length === 2`)
  await evaluate(`document.querySelectorAll('.auth-role')[1].click()`)
  await wait(`document.body.innerText.includes('Validation par l’administration')`)
  await shot('register-organizer.png')
  await assertNoOverflow('/register', [1440, 390], 'Inscription')
  checks.push('Inscription: onglets Étudiant / Organisateur, message de validation administrateur, responsive')

  await metrics(1440)
  await visit('/')
  await wait(`document.body.innerText.includes('Votre campus')`)
  await assertNoOverflow('/', [1440, 390], 'Landing publique')
  await shot('landing.png')
  checks.push('Landing Page publique préservée et responsive')

  assert.deepEqual(errors, [], 'Erreurs JavaScript détectées')
} catch (error) {
  errors.push(String(error?.stack || error))
  process.exitCode = 1
} finally {
  try { await send('Browser.close') } catch { /* ignore */ }
  try { ws?.close() } catch { /* ignore */ }
  chrome.kill()
  await pause(200)
  await rm(profile, { recursive: true, force: true }).catch(() => {})
  console.log(JSON.stringify({ result: process.exitCode ? 'failed' : 'passed', checks, errors, artifacts }, null, 2))
}
