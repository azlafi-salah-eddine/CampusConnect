// Real Chrome journeys against an isolated database prepared by edulink:browser-fixture.
import { spawn } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const baseURL = process.env.QA_BASE_URL || 'http://localhost:5195'
const apiURL = process.env.QA_API_URL || 'http://localhost:8025'
const fixture = JSON.parse(await readFile(process.env.QA_FIXTURE || join(tmpdir(), 'edulink-final-fixture.json'), 'utf8'))
const artifacts = resolve(process.env.QA_ARTIFACTS_DIR || join(tmpdir(), 'edulink-final-browser'))
await mkdir(artifacts, { recursive: true })
const profile = await mkdtemp(join(tmpdir(), 'edulink-mvp1-chrome-'))
const port = Number(process.env.QA_CDP_PORT || 9455)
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
    const expression = `[...(document.querySelector('.modal') || document).querySelectorAll('button')].find(el => el.textContent.trim() === ${JSON.stringify(label)} && !el.disabled)`
    await wait(`!!(${expression})`)
    await evaluate(`(${expression}).click()`)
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
  await login('administrateur')
  for (const [kind,id,nom] of [['filieres',fixture.filiere_id,'Informatique QA']]) {
    assert.equal((await request('/api/admin/'+kind+'/'+id,'PUT',{nom,active:true})).status,200)
  }
  const originalStudent = (await request('/api/admin/users/'+fixture.users.etudiant.id)).body.data.user
  assert.equal((await request('/api/admin/users/'+fixture.users.etudiant.id,'PUT',{nom:originalStudent.nom,prenom:originalStudent.prenom,email:originalStudent.email,id_filiere:fixture.filiere_id})).status,200)
  await send('Page.navigate',{url:'about:blank'})
  await send('Storage.clearCookies')
  await visit('/register')
  await wait(`[...document.querySelectorAll('select[name=id_filiere]')].length === 1 && [...document.querySelectorAll('select')].every(el=>el.options.length>1&&!el.disabled)`)
  assert.equal(await evaluate('!!document.querySelector("input[name=telephone],input[name=departement],input[name=CNE],input[name=niveau],input[name=filiere]")'),false)
  for (const [name,value] of Object.entries({nom:'Inscription',prenom:'Campus',email:`final-${Date.now()}@usms.ac.ma`,password:'Password@123',password_confirmation:'Password@123'})) await input(`input[name=${name}]`,value)
  await input('select[name=id_filiere]',fixture.filiere_id)
  await evaluate('document.querySelector("form").requestSubmit()')
  await wait('location.pathname === "/verify-email"')
  checks.push('Registration uses two database selects without CNE, department or phone and reaches OTP')

  const rowButton = async (name,label) => evaluate(`(() => {
    const row=[...document.querySelectorAll('tbody tr')].find(el=>el.textContent.includes(${JSON.stringify(name)}));
    const button=[...row.querySelectorAll('button')].find(el=>el.textContent.trim()===${JSON.stringify(label)});
    if(!button) throw new Error('Missing row action'); button.click();
  })()`)
  await login('administrateur')
  const created = {}
  for (const [kind,add,key] of [['filieres','Ajouter une filière','id_filiere']]) {
    await visit('/admin/'+kind)
    await wait('document.querySelectorAll("tbody tr").length > 0')
    assert.equal(await evaluate('!!document.querySelector(".sidebar") && !document.querySelector(".student-nav")'),true)
    const name=kind+' navigateur '+Date.now()
    await button(add)
    await wait('!!document.querySelector(".modal input[name=nom]")')
    await input('.modal input[name=nom]',name)
    await evaluate('document.querySelector(".modal form").requestSubmit()')
    await wait(`!document.querySelector('.modal')&&document.body.innerText.includes(${JSON.stringify(name)})`)
    created[kind]=(await request('/api/admin/'+kind+'?q='+encodeURIComponent(name))).body.data[0]
    assert(created[kind]?.[key])
    await rowButton(name,'Modifier')
    await wait('!!document.querySelector(".modal input[name=nom]")')
    await input('.modal input[name=nom]',name+' modifié')
    await evaluate('document.querySelector(".modal form").requestSubmit()')
    await wait(`!document.querySelector('.modal')&&document.body.innerText.includes(${JSON.stringify(name+' modifié')})`)
    await rowButton(name,'Désactiver')
    await button('Désactiver')
    await wait('!document.querySelector(".modal")')
    assert.equal((await request('/api/public/'+kind)).body.data.some(item=>item[key]===created[kind][key]),false)
    await rowButton(name,'Modifier')
    await wait('!!document.querySelector(".modal select[name=active]")')
    await input('.modal select[name=active]','1')
    await evaluate('document.querySelector(".modal form").requestSubmit()')
    await wait('!document.querySelector(".modal")')
    assert.equal((await request('/api/public/'+kind)).body.data.some(item=>item[key]===created[kind][key]),true)
  }
  checks.push('The program catalogue supports creation, renaming, deactivation and reactivation through the UI')

  await visit('/admin/utilisateurs')
  await wait('document.querySelectorAll("tbody tr").length>0')
  await input('input[type=search]',fixture.users.etudiant.email)
  await wait(`document.querySelectorAll('tbody tr').length===1&&document.querySelector('tbody tr').textContent.includes(${JSON.stringify(fixture.users.etudiant.email)})`)
  await evaluate('document.querySelector("tbody .data-table__name").click()')
  await wait('!!document.querySelector(".user-detail")')
  assert.equal(await evaluate(`/CNE|département|téléphone/i.test(document.querySelector('.user-detail').textContent)`),false)
  assert.equal(await evaluate(`document.querySelector('.user-detail').textContent.includes('Licence 3 QA')`),true)
  await evaluate('document.querySelector(".modal__close").click()')
  await button('Modifier')
  await wait('document.querySelectorAll(".modal select[name=id_filiere]").length===1&&[...document.querySelectorAll(".modal select")].every(el=>!el.disabled)')
  assert.equal(await evaluate('!!document.querySelector(".modal input[name=CNE],.modal input[name=departement],.modal input[name=telephone],.modal input[name=niveau]")'),false)
  await input('.modal input[name=prenom]','Étudiant QA')
  await evaluate('document.querySelector(".modal form").requestSubmit()')
  await wait('!document.querySelector(".modal")')
  assert.equal((await request('/api/admin/users/'+fixture.users.etudiant.id)).body.data.user.prenom,'Étudiant QA')
  checks.push('Admin student detail and edit use the program catalogue and save without retired fields')

  for (const width of [1440,390]) {
    await viewport(width)
    for (const path of ['/admin/filieres','/admin/utilisateurs','/admin/responsables','/dashboard/admin','/profile']) {
      await visit(path)
      await wait('!!document.querySelector("main")&&!document.querySelector(".spinner,.page-loader")')
      await pause(200)
      assert.equal(await evaluate('/\bCNE\b|département|téléphone/i.test(document.body.innerText)'),false,path)
      assert.equal(await evaluate('!!document.querySelector(".alert--error")'),false,path)
    }
  }
  await viewport(1440)
  for(const [kind,id] of [['filieres',fixture.filiere_id]]) assert.equal((await request('/api/admin/'+kind+'/'+id,'DELETE')).status,200)
  checks.push('Admin pages omit retired fields; deactivating linked catalogues retains student relations')

  await login('organisateur')
  assert.equal(await evaluate('!!document.querySelector(".sidebar")&&!document.querySelector(".student-nav")'),true)
  assert.equal((await request('/api/messages','POST',{id_destinataire:fixture.users.etudiant.id,contenu:'Message finalisation MVP 1'})).status,201)
  await visit('/profile')
  await wait('!!document.querySelector("form")')
  assert.equal(await evaluate('/\bCNE\b|département|téléphone/i.test(document.body.innerText)'),false)
  checks.push('Organizer keeps the sidebar and the remaining messaging/profile features')

  await login('etudiant')
  await wait('!!document.querySelector(".student-nav__avatar .student-nav__badge")')
  await visit('/profile')
  await wait('document.querySelectorAll("select[name=id_filiere]").length===1&&[...document.querySelectorAll("select")].every(el=>!el.disabled)')
  await input('input[name=nom]','Profil final '+Date.now())
  await evaluate('document.querySelector("form").requestSubmit()')
  await wait('document.body.innerText.includes("Profil mis à jour")')
  let student=(await request('/api/profile')).body.data.user
  assert.equal(student.profil.id_filiere,fixture.filiere_id)
  await input('select[name=id_filiere]',created.filieres.id_filiere)
  await evaluate('document.querySelector("form").requestSubmit()')
  await wait(`(async()=>{const response=await fetch(${JSON.stringify(apiURL+'/api/profile')},{credentials:'include',headers:{Accept:'application/json'}});return (await response.json()).data.user.profil.id_filiere===${created.filieres.id_filiere}})()`)
  checks.push('Student profile retains inactive assignments and can select a new active program')

  await evaluate('(() => { const button = document.querySelector(".student-nav__account"); button.focus(); button.click() })()')
  await wait('!!document.querySelector("#student-profile-menu")')
  assert.equal(await evaluate('document.querySelectorAll("#student-profile-menu a").length'),6)
  assert.equal(await evaluate('/Paramètres du compte/i.test(document.querySelector("#student-profile-menu").textContent)'),false)
  assert.equal(await evaluate('document.querySelectorAll(".student-nav__actions > a").length'),0)
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'})
  await wait('!document.querySelector("#student-profile-menu")&&document.activeElement.classList.contains("student-nav__account")')
  for (const path of ['/messages','/participations','/notifications','/profile']) {
    await evaluate('(() => { const button = document.querySelector(".student-nav__account"); button.focus(); button.click() })()')
    await wait('!!document.querySelector("#student-profile-menu")')
    await evaluate(`document.querySelector('#student-profile-menu a[href="${path}"]').click()`)
    await wait(`location.pathname===${JSON.stringify(path)}&&!document.querySelector('#student-profile-menu')`)
  }
  checks.push('One personal menu groups profile, messages, history and notifications; badges, links and Escape work')

  const managedDate = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10)
  const managedResponse = await request('/api/events', 'POST', {titre:'Gestion de club QA '+Date.now(),id_club:fixture.club_id,date_debut:managedDate,date_fin:managedDate,heure_debut:'10:00',heure_fin:'12:00',lieu:'Campus QA',capacite_maximale:20,statut:'publie'})
  assert.equal(managedResponse.status,201)
  const managedPath = '/evenements/'+managedResponse.body.data.id_evenement+'/participants'

  const paths=['/dashboard/etudiant','/clubs','/clubs/'+fixture.club_id,'/evenements','/evenements/'+fixture.event_id,'/adhesions','/inscriptions','/participations','/messages','/notifications','/profile','/clubs/'+fixture.club_id+'/requests',managedPath]
  let pages=0
  for(const width of [1440,1024,768,390,320]) {
    for(const path of paths) {
      await visit(path)
      await wait('!!document.querySelector(".student-nav")&&!document.querySelector(".spinner,.page-loader")')
      await pause(150)
      await viewport(width)
      assert.equal(await evaluate('!!document.querySelector(".sidebar,.sidebar-overlay,vite-error-overlay,.alert--error")'),false,path)
      assert.equal(await evaluate('/\bCNE\b|matériel|réservations|département|téléphone/i.test(document.body.innerText)'),false,path)
      assert.equal(await evaluate('!!document.querySelector("input[name=CNE],input[name=niveau],input[name=filiere]")'),false,path)
      if(path.startsWith('/evenements')) assert.equal(await evaluate('/places? (restantes?|disponibles?)|capacité maximale|\\d+ participants? inscrits?/i.test(document.body.innerText)'),false,path)
      pages++
    }
    await visit('/dashboard/etudiant')
    await wait('!!document.querySelector(".operations-dashboard")')
    if(width<=1024) {
      await evaluate('(() => { const button = document.querySelector(".student-nav__toggle"); button.focus(); button.click() })()')
      assert.equal(await evaluate('getComputedStyle(document.querySelector("#student-main-menu")).display'),'flex')
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'})
      await wait('document.querySelector(".student-nav__toggle").getAttribute("aria-expanded")==="false"')
    }
    await evaluate('(() => { const button = document.querySelector(".student-nav__account"); button.focus(); button.click() })()')
    await wait('!!document.querySelector("#student-profile-menu")')
    await viewport(width)
    await screenshot('personal-menu-'+width)
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'})
    await screenshot('student-navbar-'+width)
    await evaluate('window.scrollTo(0,500)')
    assert.equal(await evaluate('Math.round(document.querySelector(".student-nav").getBoundingClientRect().top)'),0)
  }
  checks.push(`${pages} student views at five widths use the new sticky navbar without overflow or sidebar`)
  checks.push('Mobile navigation and grouped personal menu fit at 320, 390, 768, 1024 and 1440px')
  for(const path of ['/materiel','/materiel/1','/reservations','/admin/reservations']) {
    await visit(path)
    await wait('/404/.test(document.body.innerText)')
  }
  checks.push('Retired equipment and reservation pages remain inaccessible')
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({result:'passed',checks:checks.length,scenarios:checks,exceptions:errors,screenshots:artifacts}))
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
  assert(basename(resolvedProfile).startsWith('edulink-mvp1-chrome-'))
  await rm(resolvedProfile, { recursive: true, force: true, maxRetries: 4, retryDelay: 300 })
}
