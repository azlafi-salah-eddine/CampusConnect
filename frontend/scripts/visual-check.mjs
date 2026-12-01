// Checks the existing UI against browser-only API fixtures. No backend or database calls.
// Start Vite on port 5181; run: node scripts/visual-check.mjs
import { spawn } from 'node:child_process'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const baseURL = process.env.QA_BASE_URL || 'http://127.0.0.1:5181'
const apiURL = process.env.QA_API_URL || 'http://localhost:8000'
const modalOnly = process.env.QA_MODAL_ONLY === '1'
const artifacts = resolve(process.env.QA_ARTIFACTS_DIR || join(tmpdir(), 'edulink-visual-check'))
await mkdir(artifacts, { recursive: true })
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const profile = await mkdtemp(join(tmpdir(), 'edulink-ui-'))
const port = 9433
const chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', '--no-first-run',
  '--hide-scrollbars', '--force-color-profile=srgb',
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
    const timeout = setTimeout(() => reject(new Error('CDP timeout: ' + method)), 15000)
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
    throw new Error('Page condition failed: ' + expression)
  }
  const visit = async (path) => {
    await send('Page.navigate', { url: baseURL + path })
    await pause(350)
  }
  await send('Page.enable')
  await send('Runtime.enable')

  const date = '2026-11-18T15:30:00Z'
  const profiles = {
    administrateur: { niveau_acces: 'Complet' },
    organisateur: { fonction: 'Chargée de la vie associative', organisme: 'Université Sultan Moulay Slimane' },
    etudiant: { CNE: 'N123456789', filiere: 'Sciences informatiques', niveau: 'Master 1', departement: 'Informatique' },
  }
  const labels = { administrateur: 'Administrateur', organisateur: 'Organisateur', etudiant: 'Étudiant' }
  const person = (role, id, prenom = 'Nadia', nom = 'El Mansouri') => ({
    id_utilisateur: id, role, prenom, nom, nom_complet: prenom + ' ' + nom, role_label: labels[role],
    email: 'nadia.elmansouri.' + 'correspondance.etudiante.tres.longue'.repeat(2) + id + '@usms.ac.ma',
    statut: 'actif', statut_label: 'Actif', profil: profiles[role], ...profiles[role],
    email_verification: { status: 'en_attente', label: 'Adresse e-mail en attente de vérification' },
    organizer_activation: { status: 'en_attente', label: 'Activation en attente' },
    date_creation: date,
  })
  const student = person('etudiant', 3)
  const clubs = ['Club des ingénieurs et de la recherche scientifique', 'Club des arts', 'Éco Campus'].map((nom, index) => ({
    id_club: index + 1, nom, description: 'Ateliers, rencontres et projets proposés aux étudiants de tous les départements du campus.',
    membres_count: 12 + index, statut: index === 2 ? 'archive' : 'actif', date_creation: date,
    responsable: index === 1 ? null : student, peut_rejoindre: index === 1,
  }))
  const demandes = [
    { id_adhesion: 1, statut: 'en_attente', date_demande: date, club: clubs[0], etudiant: student },
    { id_adhesion: 2, statut: 'acceptee', date_demande: date, date_decision: date, club: clubs[1], etudiant: student },
  ]
  const designation = { id_designation: 1, statut: 'active', date_designation: date, etudiant: student }
  const userRows = [
    person('organisateur', 5, 'Yasmine', 'Benjelloun'),
    person('etudiant', 3, 'Nadia', 'El Mansouri'),
    person('administrateur', 1, 'Samir', 'Idrissi'),
  ]
  let role = null
  let lastUsersQuery = null
  const unhandled = []
  const mock = (url, method) => {
    assert.equal(method, 'GET', 'UI verification must not write to the backend')
    if (url.pathname === '/sanctum/csrf-cookie') return {}
    if (url.pathname === '/api/auth/me') return role ? { user: person(role, 91) } : null
    if (url.pathname === '/api/notifications') return { data: [], unread_count: 0 }
    if (url.pathname === '/api/messages/unread-count') return { unread_count: 0 }
    if (url.pathname === '/api/profile') return { user: person(role, 91) }
    if (url.pathname === '/api/dashboard/student') return {
      stats: { clubs_rejoints: 4, demandes_en_attente: 2, clubs_disponibles: 15, responsabilites: 1 },
      clubs_disponibles: [{ ...clubs[0], adhesion_statut: 'en_attente' }, clubs[1], clubs[2]],
      activites_recentes: demandes.map((item) => ({ id: item.id_adhesion, titre: 'Demande d’adhésion', date: date, club: item.club.nom, statut: item.statut })),
    }
    if (url.pathname === '/api/dashboard/organizer') return {
      user: person(role, 91),
      stats: { clubs_actifs: 15, etudiants: 127, adhesions_acceptees: 265 },
    }
    if (url.pathname === '/api/dashboard/admin') return {
      stats: { utilisateurs: 192, etudiants: 127, clubs: 18, clubs_actifs: 15, clubs_archives: 3, demandes_en_attente: 9, organisateurs: 40, administrateurs: 25, responsables_actifs: 12, adhesions_acceptees: 265 },
      clubs_recents: clubs,
      demandes_recentes: demandes.slice(0, 1),
    }
    if (url.pathname === '/api/clubs') return clubs
    if (url.pathname === '/api/clubs/1') return { club: clubs[0], membres: [student], demandes_en_attente: demandes, permissions: {} }
    if (url.pathname === '/api/clubs/1/designation') return {
      club: clubs[0], historique: [designation, { ...designation, id_designation: 2, statut: 'terminee', date_fin: date }],
      membres: [student], responsable: designation,
    }
    if (url.pathname === '/api/adhesions') return demandes
    if (url.pathname === '/api/adhesions/managed-clubs') return [clubs[0]]
    if (url.pathname === '/api/clubs/1/adhesions') return { club: clubs[0], demandes }
    if (url.pathname === '/api/admin/users/5') return { user: userRows[0] }
    if (url.pathname === '/api/admin/users') {
      lastUsersQuery = Object.fromEntries(url.searchParams)
      const page = Number(lastUsersQuery.page || 1)
      const filtered = userRows.filter((row) => (!lastUsersQuery.q || row.nom_complet.toLowerCase().includes(lastUsersQuery.q.toLowerCase()))
        && (!lastUsersQuery.role || row.role === lastUsersQuery.role))
      return {
        users: filtered,
        meta: { from: page === 1 ? 1 : 11, to: page === 1 ? filtered.length : 13, total: lastUsersQuery.q || lastUsersQuery.role ? filtered.length : 13, current_page: page, last_page: lastUsersQuery.q || lastUsersQuery.role ? 1 : 2 },
      }
    }
    unhandled.push(method + ' ' + url.pathname)
    return null
  }
  const mockErrors = []
  ws.addEventListener('message', async ({ data }) => {
    const event = JSON.parse(data)
    if (event.method !== 'Fetch.requestPaused') return
    const { requestId, request } = event.params
    try {
      const payload = request.method === 'OPTIONS' ? {} : mock(new URL(request.url), request.method)
      const responseHeaders = Object.entries({
        'Access-Control-Allow-Origin': new URL(baseURL).origin,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'x-requested-with, accept, content-type',
        'Content-Type': 'application/json',
      }).map(([name, value]) => ({ name, value }))
      await send('Fetch.fulfillRequest', {
        requestId, responseHeaders, responseCode: payload ? 200 : 401,
        body: Buffer.from(JSON.stringify({ data: payload })).toString('base64'),
      })
    } catch (error) {
      mockErrors.push(error.message)
    }
  })
  await send('Fetch.enable', { patterns: [{ urlPattern: apiURL + '/*' }] })
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  const inspect = async (route, selector) => {
    await visit(route)
    await wait('!!document.querySelector(' + JSON.stringify(selector) + ')')
    const result = await evaluate('({ width: innerWidth, scroll: document.documentElement.scrollWidth, tables: Array.from(document.querySelectorAll(".table-wrap")).map(w => ({ width: w.clientWidth, scroll: w.scrollWidth, threshold: w.classList.contains("table-wrap--wide") ? 900 : 600, mode: getComputedStyle(w.firstElementChild).display, actionCount: w.querySelectorAll(".data-table__actions button, .data-table__actions a").length })), pills: [...document.querySelectorAll(".badge")].filter(el => el.scrollWidth > el.clientWidth + 1).length, badgeDetails: [...document.querySelectorAll(".badge")].filter(el => el.scrollWidth > el.clientWidth + 1).map(el => ({ text: el.textContent, width: el.clientWidth, scroll: el.scrollWidth })) })')
    assert(result.scroll <= result.width + 1, route + ' page overflow ' + JSON.stringify(result))
    assert.equal(result.pills, 0, route + ' badge overflow ' + JSON.stringify(result))
    assert.equal(await evaluate('(() => { const left = document.querySelector(".navbar__left"); const right = document.querySelector(".navbar__right"); return !left || left.getBoundingClientRect().right <= right.getBoundingClientRect().left })()'), true, route + ' navigation overlap')
    for (const table of result.tables) {
      assert(table.scroll <= table.width + 1, route + ' table overflow ' + JSON.stringify(table))
      assert.equal(table.mode, table.width > table.threshold ? 'table' : 'block', route + ' responsive mode')
    }
    return result
  }
  const capture = async (name) => {
    const result = await send('Page.captureScreenshot', { format: 'png' })
    await writeFile(join(artifacts, name + '.png'), Buffer.from(result.data, 'base64'))
  }
  const listed = []
  const viewports = modalOnly ? [[1440, 970]] : [[1440, 970], [1280, 900], [1024, 900], [768, 1024], [390, 844], [320, 770]]
  for (const [width, height] of viewports) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 })
    const routeSuites = modalOnly ? [
      ['administrateur', [['/admin/utilisateurs', '.data-table']]],
    ] : [
      ['etudiant', [['/dashboard/etudiant', '.stat-card'], ['/adhesions', '.data-table'], ['/clubs/1/requests', '.data-table'], ['/clubs', '.club-card'], ['/clubs/1', '.detail-hero'], ['/profile', '.profile-summary']]],
      ['organisateur', [['/dashboard/organisateur', '.stat-card']]],
      ['administrateur', [['/dashboard/admin', '.data-table'], ['/admin/utilisateurs', '.data-table'], ['/admin/clubs', '.data-table'], ['/admin/responsables', '.data-table']]],
      [null, [['/login', 'input[name=email]'], ['/register', 'form'], ['/verify-email', '.otp-input'], ['/forgot-password', 'form'], ['/activation-organisateur', 'h1']]],
    ]
    for (const [testRole, routeList] of routeSuites) {
      role = testRole
      for (const [route, selector] of routeList) {
        const metrics = await inspect(route, selector)
        listed.push(width + ' ' + route + ' ' + metrics.tables.map((table) => table.mode))
        if (width === 1440 && route === '/admin/utilisateurs') {
          await evaluate('[...document.querySelectorAll(".data-table button")].find(button => button.textContent.includes("Détails")).click()')
          await wait('!!document.querySelector(".modal[role=dialog]")')
          assert.equal(await evaluate('document.elementFromPoint(20,200)?.closest(".modal-overlay") !== null'), true, 'Modal must cover the desktop sidebar')
          assert.equal(await evaluate('document.elementFromPoint(innerWidth-10,20)?.closest(".modal-overlay") !== null'), true, 'Modal must cover the desktop navbar')
          await evaluate('document.querySelector(".modal__close").click()')
          await wait('!document.querySelector(".modal-overlay")')
        }
        if ((width === 1440 && ['/dashboard/admin', '/admin/utilisateurs'].includes(route)) || (width === 768 && ['/dashboard/organisateur', '/admin/utilisateurs'].includes(route)) ||
            (width === 390 && ['/admin/utilisateurs', '/dashboard/etudiant'].includes(route))) await capture(route.split('/').at(-1) + '-' + width)
      }
    }
  }
  if (!modalOnly) {
  role = 'administrateur'
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
  await inspect('/admin/utilisateurs', '.data-table')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".sidebar")).visibility'), 'hidden')
  await evaluate('document.querySelector(".navbar__menu").click()')
  await wait('!!document.querySelector(".sidebar.is-open") && getComputedStyle(document.querySelector(".sidebar")).visibility === "visible"')
  await evaluate('document.querySelector(".sidebar-overlay").click()')
  await wait('!document.querySelector(".sidebar.is-open")')
  await evaluate('[...document.querySelectorAll(".pagination button")].find(button => button.textContent.includes("Suivant")).click()')
  await wait('document.querySelector(".pagination__page").textContent.includes("2 / 2")')
  assert.equal(lastUsersQuery.page, '2')
  await evaluate('document.querySelector(".toolbar input").focus()')
  await send('Input.insertText', { text: 'Yasmine' })
  await wait('document.querySelectorAll(".data-table tbody tr").length === 1')
  assert.equal(lastUsersQuery.q, 'Yasmine')
  await evaluate('document.querySelector(".toolbar select").value = "etudiant"; document.querySelector(".toolbar select").dispatchEvent(new Event("change", { bubbles: true }))')
  await wait('!!document.querySelector(".empty-state")')
  await evaluate('document.querySelector(".toolbar__reset").click()')
  await wait('document.querySelectorAll(".data-table tbody tr").length === 3')
  await evaluate('[...document.querySelectorAll(".data-table button")].find(button => button.textContent.includes("Détails")).click()')
  await wait('!!document.querySelector(".modal .user-detail__name")')
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, 'User detail mobile overflow')
  await evaluate('document.querySelector(".modal__close").click()')
  await evaluate('[...document.querySelectorAll(".data-table button")].find(button => button.textContent.includes("Modifier")).click()')
  await wait('!!document.querySelector(".modal input")')
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, 'Edit modal mobile overflow')
  await evaluate('document.querySelector(".modal__close").click()')
  role = 'etudiant'
  await inspect('/clubs/1/requests', '.data-table')
  await evaluate('[...document.querySelectorAll(".tab")].find(button => button.textContent.includes("Acceptées")).click()')
  await wait('document.querySelector(".data-table tbody").textContent.includes("Acceptée")')
  assert.equal(await evaluate('document.querySelectorAll(".data-table__actions button").length'), 0)
  }
  assert.deepEqual(unhandled, [])
  assert.deepEqual(mockErrors, [])
  assert.deepEqual(errors, [])
  console.log((modalOnly ? 'Modal layer check passed: ' : 'Routes viewport checks passed: ') + listed.length)
  console.log(listed.filter((line) => !line.endsWith(' ')).join('\n'))
  if (!modalOnly) console.log('Pagination, search, filter, reset, user modal, and requests filter passed.')

  console.log('Screenshots: ' + artifacts)
  await send('Browser.close')
} finally {
  ws?.close()
  chrome.kill()
  await pause(500)
  await rm(profile, { recursive: true, force: true, maxRetries: 3 }).catch(() => {})
}
