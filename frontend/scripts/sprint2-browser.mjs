// Real browser journeys against a dedicated test database. No API mocking.
// Start the isolated servers; run: node scripts/sprint2-browser.mjs
import { spawn } from 'node:child_process'
import { mkdtemp, mkdir, rm, writeFile, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const baseURL = process.env.QA_BASE_URL || 'http://localhost:5191'
const artifacts = resolve(process.env.QA_ARTIFACTS_DIR || join(tmpdir(), 'edulink-sprint2-real-browser'))
await mkdir(artifacts, { recursive: true })
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const profile = await mkdtemp(join(tmpdir(), 'edulink-ui-'))
const port = 9441
const chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', '--no-first-run',
  '--hide-scrollbars', '--force-color-profile=srgb',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore', windowsHide: true })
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
    if (process.env.QA_DEBUG && event.method === 'Network.requestWillBeSent' && /csrf-cookie|login|auth\/me/.test(event.params.request.url)) {
      const headers = event.params.request.headers
      console.log({ request: event.params.request.url, method: event.params.request.method,
        xsrfHeader: Object.keys(headers).some(key => key.toLowerCase() === 'x-xsrf-token') })
    }
    if (process.env.QA_DEBUG && event.method === 'Network.responseReceived' && /csrf-cookie|login|auth\/me/.test(event.params.response.url)) {
      console.log({ response: event.params.response.url, status: event.params.response.status })
    }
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
    console.log(await evaluate('({ url: location.href, text: document.body.innerText.slice(0,2500) })'), errors)
    if (process.env.QA_DEBUG) console.log({ cookies: (await send('Network.getAllCookies')).cookies.map(({name,domain,path,httpOnly,sameSite,secure}) => ({name,domain,path,httpOnly,sameSite,secure})) })
    throw new Error('Page condition failed: ' + expression)
  }
  const visit = async (path) => {
    await send('Page.navigate', { url: baseURL + path })
    await pause(350)
  }
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Network.enable')


  const fixture = JSON.parse(await readFile(process.env.QA_FIXTURE || join(tmpdir(), 'edulink-sprint2-browser-fixture.json'), 'utf8'))
  const apiBase = process.env.QA_API_URL || 'http://localhost:8001'
  const apiGet = async (path) => evaluate('(async () => { const response = await fetch(' + JSON.stringify(apiBase + path) + ', { credentials: "include", headers: { Accept: "application/json" } }); return { status: response.status, body: await response.json() } })()')
  const loginWithSession = async (role) => {
    await send('Storage.clearCookies')
    await visit('/login')
    await wait('!!document.querySelector("input[name=email]")')
    await input('input[name=email]', fixture.users[role].email)
    await input('input[name=password]', fixture.users[role].password)
    await evaluate('document.querySelector("form").requestSubmit()')
    await wait('!!document.querySelector(".operations-dashboard")')
  }
  const input = async (selector, value) => evaluate('(() => { const element = document.querySelector(' + JSON.stringify(selector) + '); if (!element) throw new Error("Champ absent"); const proto = element.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : element.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto,"value").set.call(element,' + JSON.stringify(String(value)) + '); element.dispatchEvent(new Event("input",{bubbles:true})); element.dispatchEvent(new Event("change",{bubbles:true})); })()')
  const fillLabel = async (label, value) => {
    const id = await evaluate('[...document.querySelectorAll(".modal label")].find(el => el.textContent.trim().startsWith(' + JSON.stringify(label) + '))?.htmlFor')
    assert(id, 'Missing field label: ' + label)
    await input('[id=' + JSON.stringify(id) + ']', value)
  }
  const button = async (text) => {
    await wait('[...document.querySelectorAll("button")].some(el => el.textContent.trim() === ' + JSON.stringify(text) + ' && !el.disabled)')
    return evaluate('(() => { const button = [...document.querySelectorAll("button")].find(el => el.textContent.trim() === ' + JSON.stringify(text) + ' && !el.disabled); if (!button) throw new Error("Bouton absent"); button.click(); })()')
  }
  const login = async (role) => {
    await send('Page.navigate', { url: 'about:blank' })
    await pause(150)
    await send('Storage.clearCookies')
    await visit('/login')
    await wait('!!document.querySelector("input[name=email]")')
    await input('input[name=email]', fixture.users[role].email)
    await input('input[name=password]', fixture.users[role].password)
    await evaluate('document.querySelector("form").requestSubmit()')
    await wait('!!document.querySelector(".operations-dashboard")')
  }
  const visitReady = async (path, selector) => {
    await visit(path)
    await wait('!!document.querySelector(' + JSON.stringify(selector) + ') && !document.querySelector(".page-loader")')
    await pause(120)
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), true, path + ' overflow')
    assert.equal(await evaluate('!!document.querySelector("vite-error-overlay")'), false, path + ' Vite error')
    assert.equal(await evaluate('!!document.querySelector(".alert--error")'), false, path + ' application error')
  }
  const capture = async (name, full = false) => {
    let options = { format: 'png' }
    if (full) {
      const { cssContentSize } = await send('Page.getLayoutMetrics')
      options = { ...options, captureBeyondViewport: true, clip: { ...cssContentSize, scale: 1 } }
    }
    const screenshot = await send('Page.captureScreenshot', options)
    await writeFile(join(artifacts, name + '.png'), Buffer.from(screenshot.data, 'base64'))
  }
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  const publicWidths = [[1440,970],[1024,900],[768,1024],[390,844],[320,770]]
  const publicPaths = [
    ['/', '.public-hero__image', '.public-club-card', '.public-event-card'],
    ['/clubs', '.public-club-card'],
    ['/clubs/' + fixture.club_id, '.public-detail__head'],
    ['/evenements', '.public-event-card'],
    ['/evenements/' + fixture.event_id, '.public-detail__head'],
  ]
  await send('Storage.clearCookies')
  for (const [width, height] of publicWidths) {
    await send('Emulation.setDeviceMetricsOverride', {width,height,deviceScaleFactor:1,mobile:width<500})
    for (const [path, ...selectors] of publicPaths) {
      await visitReady(path, selectors[0])
      await wait(selectors.map((selector) => '!!document.querySelector(' + JSON.stringify(selector) + ')').join(' && '))
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), true, 'public ' + path + ' overflow at ' + width)
      assert.equal(await evaluate('!!document.querySelector(".public-footer") && !document.querySelector(".sidebar")'), true, path)
      if (path === '/') {
        await wait('document.querySelector(".public-hero__image").naturalWidth > 0 && !!document.querySelector(".public-hero__numbers")')
        assert.equal(await evaluate('document.querySelectorAll(".public-stats dd").length'), 4)
        assert.equal(await evaluate('[...document.querySelectorAll(".public-brand img")].every(img => img.complete && img.naturalWidth > 0)'), true)
        assert.equal(await evaluate('document.querySelectorAll(".landing-feature").length'), 5)
        assert.equal(await evaluate('document.querySelectorAll(".landing-step").length'), 3)
        assert.equal(await evaluate('document.querySelectorAll("h1").length'), 1)
        assert.equal(await evaluate('document.querySelector(".public-hero__actions a:last-child").getAttribute("href")'), '/register')
        const stats = (await apiGet('/api/public/statistics')).body.data
        const displayedStats = await evaluate('[...document.querySelectorAll(".public-stats dd")].map(el => el.textContent.replace(/\\D/g,""))')
        assert.deepEqual(displayedStats, ['etudiants_inscrits','clubs_actifs','evenements_publies','evenements_organises'].map(key => String(stats[key])))
        const realClubs = (await apiGet('/api/public/clubs?per_page=4')).body.data
        const displayedClubs = await evaluate('[...document.querySelectorAll("#clubs .public-club-card h3")].map(el => el.textContent)')
        assert.deepEqual(displayedClubs, realClubs.map(club => club.nom))
        const realEvents = (await apiGet('/api/public/events?per_page=3')).body.data
        const displayedEvents = await evaluate('[...document.querySelectorAll("#evenements .public-event-card")].map(el => ({title:el.querySelector("h3").textContent,creator:el.querySelector(".public-event-author p").textContent.replace(/^Créé par /,""),role:el.querySelector(".public-event-author > div > span").textContent,club:el.querySelector(".public-tag").textContent}))')
        assert.deepEqual(displayedEvents, realEvents.map(event => ({title:event.titre,creator:event.createur.nom_complet,role:event.createur.role_libelle,club:event.club?.nom || 'Événement universitaire'})))
        const coverCount = realEvents.filter(event => event.images?.[0]?.url).length
        if (coverCount) {
          await evaluate('document.querySelector("#evenements").scrollIntoView({behavior:"instant",block:"start"})')
          await wait('[...document.querySelectorAll("#evenements .public-event-visual img")].every(img => img.complete && img.naturalWidth > 0)')
          assert.equal(await evaluate('document.querySelectorAll("#evenements .public-event-visual img").length'), coverCount)
          await evaluate('window.scrollTo({top:0,behavior:"instant"})')
        }
        const hero = await evaluate('({src:document.querySelector(".public-hero__image").currentSrc,alt:document.querySelector(".public-hero__image").alt,priority:document.querySelector(".public-hero__image").fetchPriority})')
        assert.match(hero.src, /campus-hero-(640|1000)\.webp$/)
        assert.match(hero.alt, /campus universitaire/)
        assert.equal(hero.priority, 'high')
        const contacts = await evaluate('[...document.querySelectorAll(".public-footer__social a")].map(el => ({href:el.href,target:el.target,rel:el.rel}))')
        for (const href of ['https://www.linkedin.com/in/edu-link-321526453/','https://www.facebook.com/profile.php?id=61596809623672']) {
          const contact = contacts.find(item => item.href === href)
          assert(contact)
          assert.equal(contact.target, '_blank')
          assert.match(contact.rel, /noopener/)
          assert.match(contact.rel, /noreferrer/)
        }
        if (width < 941) {
          await evaluate('(() => { const menu = document.querySelector(".public-menu-toggle"); menu.focus(); menu.click() })()')
          await wait('document.querySelector("#public-mobile-nav").hidden === false')
          await wait('!!document.querySelector(\'#public-mobile-nav a[href="/register"]\')')
          await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' })
          await wait('document.querySelector("#public-mobile-nav").hidden === true')
        }
        await capture('public-accueil-' + width)
        if (width === 1440 || width === 390) await capture('public-page-' + width, true)
        await evaluate('document.querySelector(".public-hero__actions a").click()')
        await wait('location.hash === "#clubs" && Math.abs(document.querySelector("#clubs").getBoundingClientRect().top - document.querySelector(".public-header").offsetHeight) <= 20')
      }
    }
  }
  await visitReady('/clubs/' + fixture.club_id, '.public-detail__action a')
  await evaluate('document.querySelector(".public-detail__action a").click()')
  await wait('location.pathname === "/login" && document.querySelector(".alert--info")?.textContent.includes("demande d’adhésion")')
  await visitReady('/evenements/' + fixture.event_id, '.public-detail__action a')
  await evaluate('document.querySelector(".public-detail__action a").click()')
  await wait('location.pathname === "/login" && document.querySelector(".alert--info")?.textContent.includes("vous inscrire")')
  await visitReady('/register', 'form')
  await visit('/dashboard/etudiant')
  await wait('location.pathname === "/login" && !!document.querySelector("form")')
    await login('administrateur')
    await visitReady('/dashboard/admin', '.operations-dashboard')
    await visitReady('/admin/clubs', '.club-management-table')
    await wait('location.pathname === "/admin/clubs" && document.querySelectorAll(".club-management-table tbody tr").length > 0')
    await button('Nouveau club')
    await wait('!!document.querySelector(".modal[role=dialog]")')
    assert.equal(await evaluate('Number(getComputedStyle(document.querySelector(".modal-overlay")).zIndex) > Number(getComputedStyle(document.querySelector(".sidebar")).zIndex)'), true)
    assert.equal(await evaluate('document.elementFromPoint(20,200)?.closest(".modal-overlay") !== null'), true, 'Modal must cover the sidebar')
    assert.equal(await evaluate('document.elementFromPoint(innerWidth-10,20)?.closest(".modal-overlay") !== null'), true, 'Modal must cover the navbar')
    await evaluate('document.querySelector(".modal__close").click()')
    await wait('!document.querySelector(".modal-overlay")')
    for (const [width, height] of [[1440, 970], [1024, 860], [768, 1024], [560, 900], [390, 844]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 })
      await pause(180)
      const layout = await evaluate('(() => { const wrap=document.querySelector(".club-management-table"), table=wrap.querySelector("table"), header=[...table.tHead.rows[0].cells].map(cell=>({name:cell.innerText,width:cell.getBoundingClientRect().width,height:cell.getBoundingClientRect().height})), cells=[...table.tBodies[0].rows].map(row=>[...row.cells].map(cell=>({label:cell.querySelector(".data-table__label")?.innerText||"Club",value:cell.querySelector(".data-table__value")?.innerText||cell.innerText, width:cell.getBoundingClientRect().width,height:cell.getBoundingClientRect().height}))); return {viewport:innerWidth,document:document.documentElement.scrollWidth,wrap:wrap.getBoundingClientRect().width,table:table.getBoundingClientRect().width,header,cells}; })()')
      assert(layout.document <= width + 1, 'Club table causes horizontal overflow at ' + width)
      assert(layout.header.every((cell) => cell.height < 90), 'Club table header is excessively tall at ' + width)
      assert(layout.cells.every((row) => row[3].height < 100 && !row[3].value.includes('\n')), 'Responsible column text wraps vertically at ' + width)
      if (width === 1440 || width === 390) await capture('club-management-' + width)
    }
  await send('Storage.clearCookies')
  let statisticsRequest
  const recordStatisticsRequest = ({ data }) => {
    const event = JSON.parse(data)
    if (event.method === 'Fetch.requestPaused') statisticsRequest = event.params.requestId
  }
  ws.addEventListener('message', recordStatisticsRequest)
  await send('Fetch.enable', { patterns: [{ urlPattern: apiBase + '/api/public/statistics' }] })
  await visitReady('/', '.public-hero__image')
  await wait('document.querySelectorAll(".public-stat__loading").length === 4')
  assert(statisticsRequest, 'The statistics request should be in flight')
  await send('Fetch.disable')
  ws.removeEventListener('message', recordStatisticsRequest)
  await wait('!!document.querySelector(".public-hero__numbers")')
  await send('Network.setBlockedURLs', { urls: [apiBase + '/api/public/statistics'] })
  await visitReady('/', '.public-hero__image')
  await wait('!!document.querySelector(".public-stats [role=alert]")')
  await send('Network.setBlockedURLs', { urls: [] })
  await evaluate('document.querySelector(".public-stats button").click()')
  await wait('!!document.querySelector(".public-hero__numbers")')
  if (process.env.QA_EMPTY_PUBLIC_URL) {
    await send('Page.navigate', { url: process.env.QA_EMPTY_PUBLIC_URL })
    await wait('document.querySelector("#evenements .public-state")?.textContent.includes("Le prochain rendez-vous se prépare")')
    await wait('document.querySelector("#clubs .public-state")?.textContent.includes("Les clubs arrivent bientôt")')
    await wait('!document.querySelector(".public-stat__loading") && document.querySelectorAll(".public-stats dd").length === 4')
    assert.equal(await evaluate('document.querySelectorAll(".public-event-card, .public-club-card").length'), 0)
    assert.deepEqual(await evaluate('[...document.querySelectorAll(".public-stats dd")].map(el => el.textContent.trim())'), ['0','0','0','0'])
  }
  if (process.env.QA_PUBLIC_ONLY === '1') {
    await send('Emulation.setDeviceMetricsOverride', {width:1440,height:970,deviceScaleFactor:1,mobile:false})
    const eventPath = '/evenements/' + fixture.event_id
    await visitReady(eventPath, '.public-detail__action a')
    await evaluate('document.querySelector(".public-detail__action a").click()')
    await wait('!!document.querySelector("input[name=email]")')
    await input('input[name=email]', fixture.users.etudiant.email)
    await input('input[name=password]', fixture.users.etudiant.password)
    await evaluate('document.querySelector("form").requestSubmit()')
    await wait('location.pathname === ' + JSON.stringify(eventPath) + ' && !!document.querySelector(".detail-hero")')
    for (const role of ['etudiant','organisateur','administrateur']) {
      await send('Page.navigate', { url: 'about:blank' })
      await pause(150)
      await loginWithSession(role)
      await visitReady(eventPath, '.detail-hero')
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
      await visitReady('/', '.landing-page')
      const dashboard = {etudiant:'/dashboard/etudiant',organisateur:'/dashboard/organisateur',administrateur:'/dashboard/admin'}[role]
      await wait('document.querySelector(".public-hero__actions a:last-child")?.getAttribute("href") === ' + JSON.stringify(dashboard))
      assert.equal(await evaluate('document.querySelector(".public-cta a").getAttribute("href")'), dashboard)
      assert.equal(await evaluate('getComputedStyle(document.querySelector(".public-hero__media")).animationName'), 'public-enter')
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    }
    assert.deepEqual(errors, [])
    console.log(JSON.stringify({ publicPages: publicPaths.length, widths: publicWidths.map(([width]) => width),
      roles: 3, guestRedirects: true, returnedToEvent: true, emptySearch: true, loading: true, retry: true,
      signedInLanding: true,
      realData: true, eventCovers: true, creatorRoles: true, officialContacts: true, featureCards: 5, emptyAgenda: Boolean(process.env.QA_EMPTY_PUBLIC_URL),
      exceptions: errors, screenshots: artifacts }))
    await send('Browser.close')
  } else {
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 970, deviceScaleFactor: 1, mobile: false })
  await login('etudiant')
  await visitReady('/evenements/' + fixture.event_id, '.detail-hero')
  const registered = (await apiGet('/api/registrations')).body.data.some(item => item.id_evenement === fixture.event_id && item.statut_inscription === 'confirmee')
  if (!registered) await button('M’inscrire')
  await wait('[...document.querySelectorAll("button")].some(el=>el.textContent.includes("Annuler mon inscription"))')
  assert.equal((await apiGet('/api/registrations')).body.data.length, 1)
  await visitReady('/inscriptions', '.data-table')
  await visitReady('/notifications', '.data-table')
  await button('Tout marquer comme lu')
  await wait('[...document.querySelectorAll(".data-table .badge")].every(el=>el.textContent==="Lue")')
  assert.equal((await apiGet('/api/notifications')).body.unread_count, 0)
  await visitReady('/messages', '.messaging-layout')
  await wait('document.querySelectorAll(".conversation-item").length > 0')
  const directory = (await apiGet('/api/messages/contacts?per_page=20')).body.data
  assert(directory.every(contact => contact.role === 'organisateur'), 'Student directory contains an unauthorized role')
  const contactIndex = directory.findIndex(contact => Number(contact.id_utilisateur) === fixture.users.organisateur.id)
  assert(contactIndex >= 0)
  await evaluate('document.querySelectorAll(".conversation-item")[' + contactIndex + '].click()')
  await wait('!!document.querySelector("#message-content")')
  const message = 'Message de vérification réelle ' + Date.now()
  await input('#message-content', message)
  await evaluate('document.querySelector(".message-composer").requestSubmit()')
  await wait('document.querySelector(".message-list").textContent.includes(' + JSON.stringify(message) + ')')
  await capture('messages-desktop')
  await login('organisateur')
  assert.equal((await apiGet('/api/messages/unread-count')).body.data.unread_count, 1)
  await visitReady('/messages?contact=' + fixture.users.etudiant.id, '.message-composer')
  await wait('document.querySelector(".message-list").textContent.includes(' + JSON.stringify(message) + ')')
  await wait('(async()=>{const r=await fetch(' + JSON.stringify(apiBase + '/api/messages/unread-count') + ',{credentials:"include",headers:{Accept:"application/json"}});return (await r.json()).data.unread_count===0})()')
  await visitReady('/evenements/' + fixture.past_event_id + '/participants', '.data-table')
  await button('Absent')
  await wait('document.querySelector(".data-table tbody tr td:nth-child(3) .badge")?.textContent === "Absent"')
  await button('Présent')
  await wait('document.querySelector(".data-table tbody tr td:nth-child(3) .badge")?.textContent === "Présent"')
  const participants = (await apiGet('/api/events/' + fixture.past_event_id + '/participants')).body
  assert.equal(participants.data[0].statut_presence, 'present')
  assert.equal((await apiGet('/api/events/' + fixture.past_event_id + '/attendance-history?statut=present')).body.data[0].details.avant, 'absent')
  await visitReady('/evenements', '.event-card')
  await button('Créer un événement')
  await wait('!!document.querySelector(".modal form")')
  assert.equal(await evaluate('[...document.querySelectorAll(".modal label")].some(el => /catégorie/i.test(el.textContent))'), false, 'Event form must not include equipment categories')
  const eventTitle = 'Événement créé dans Chrome ' + Date.now()
  await fillLabel('Titre', eventTitle)
  const eventDate = new Date(Date.now() + 8 * 86400000).toISOString().slice(0,10)
  await fillLabel('Date de début', eventDate)
  await fillLabel('Date de fin', eventDate)
  await fillLabel('Lieu', 'Amphithéâtre de vérification')
  await fillLabel('Capacité maximale', '20')
  await fillLabel('Statut', 'publie')
  await evaluate('document.querySelector(".modal form").requestSubmit()')
  await wait('!document.querySelector(".modal")')
  const events = (await apiGet('/api/events?mine=1&q=' + encodeURIComponent(eventTitle))).body
  assert.equal(events.data.length, 1)
  await login('administrateur')
  const checks = []
  for (const [width,height] of [[1440,970],[768,1024],[390,844],[320,770]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500})
    for (const [role, dashboard] of [['administrateur','admin'],['organisateur','organisateur'],['etudiant','etudiant']]) {
      await login(role)
      for (const [path,selector] of [
        ['/dashboard/' + dashboard,'.operations-dashboard'],
        ['/evenements','.event-card'],
        ['/evenements/' + fixture.event_id,'.detail-hero'],
        ['/notifications','.pagination'],
        ...(role === 'administrateur' ? [['/admin/utilisateurs','.data-table'],['/admin/filieres','.data-table'],['/admin/responsables','.designation-layout']] : [['/messages','.messaging-layout']]),
        ...(role === 'etudiant' ? [['/inscriptions','.data-table'],['/participations','.pagination']] : []),
        ...(role === 'etudiant' ? [['/adhesions','.pagination'],['/clubs/' + fixture.club_id, '.member-list'],['/clubs/' + fixture.club_id + '/requests', '.pagination']] : []),
        ...(role === 'etudiant' ? [] : [['/evenements/' + fixture.past_event_id + '/participants','.data-table']]),
      ]) {
        await visitReady(path,selector)
        assert.equal(await evaluate('[...document.querySelectorAll(".table-wrap")].every(w=>w.scrollWidth<=w.clientWidth+1)'),true,path+' table overflow')
        checks.push(width+' '+role+' '+path)
        if ((width===1440 || width===390) && path.startsWith('/dashboard/')) await capture('dashboard-'+role+'-'+width)
      }
      if (role !== 'etudiant') {
      await evaluate('document.querySelector(".notification-center__toggle").click()')
      await wait('!!document.querySelector(".notification-panel")')
      assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true,'Notification popover overflow')
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'})
      await wait('!document.querySelector(".notification-panel")')
      }
      if(width<1025 && role !== 'etudiant'){
        await evaluate('document.querySelector(".navbar__menu").click()')
        await wait('!!document.querySelector(".sidebar.is-open") && document.querySelector(".sidebar").getBoundingClientRect().left>=-1')
        assert.equal(await evaluate('getComputedStyle(document.querySelector(".sidebar")).backgroundColor'),'rgb(10, 28, 58)')
        assert.equal(await evaluate('getComputedStyle(document.querySelector(".sidebar__brand .logo")).backgroundColor'),'rgba(0, 0, 0, 0)')
        await evaluate('document.querySelector(".sidebar-overlay").click()')
      }
    }
  }
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({ realApi:true, schema:'isolated browser database', pagesChecked:checks.length, eventCreation:true, registration:true, attendance:true, removedEquipment:true, messaging:true, notifications:true, roles:3, widths:[1440,768,390,320], exceptions:errors, screenshots:artifacts }))

  console.log('Screenshots: ' + artifacts)
  await send('Browser.close')
  }
} finally {
  ws?.close()
  chrome.kill()
  await pause(500)
  const resolvedProfile = resolve(profile)
  assert.equal(dirname(resolvedProfile), resolve(tmpdir()))
  assert(basename(resolvedProfile).startsWith('edulink-ui-'))
  await rm(resolvedProfile, { recursive: true, force: true, maxRetries: 3 }).catch(() => {})
}
