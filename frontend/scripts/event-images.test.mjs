import test from 'node:test'
import assert from 'node:assert/strict'
import { eventFormData, validateEventImages, MAX_IMAGE_BYTES } from '../src/utils/eventImages.js'
import { officialContacts } from '../src/utils/officialContacts.js'

const photo = (overrides = {}) => ({ name: 'photo.jpg', type: 'image/jpeg', size: 100, ...overrides })

test('valide les formats, tailles par image, taille totale et nombre existant', () => {
  assert.equal(validateEventImages([photo(), photo({ name: 'photo.webp', type: 'image/webp' })]), '')
  assert.notEqual(validateEventImages([photo({ name: 'script.php' })]), '')
  assert.notEqual(validateEventImages([photo({ name: 'vector.svg', type: 'image/svg+xml' })]), '')
  assert.notEqual(validateEventImages([photo({ size: MAX_IMAGE_BYTES + 1 })]), '')
  assert.notEqual(validateEventImages([photo()], 6), '')
  assert.notEqual(validateEventImages(Array.from({ length: 4 }, () => photo({ size: MAX_IMAGE_BYTES }))), '')
  assert.equal(validateEventImages([photo()], 5), '')
  assert.equal(validateEventImages([]), '')
})

test('encode les ajouts, suppressions et champs vides du formulaire multipart', () => {
  const image = new File(['photo'], 'photo.png', { type: 'image/png' })
  const data = eventFormData({ titre: 'Rencontre', id_club: null, date_limite_inscription: null, capacite_maximale: 30 }, [image], ['old.jpg'])
  assert.equal(data.get('titre'), 'Rencontre')
  assert.equal(data.get('id_club'), '')
  assert.equal(data.get('date_limite_inscription'), '')
  assert.equal(data.get('capacite_maximale'), '30')
  assert.equal(data.getAll('images[]')[0].name, 'photo.png')
  assert.deepEqual(data.getAll('remove_images[]'), ['old.jpg'])
})

test('les contacts officiels correspondent aux liens fournis', () => {
  assert.deepEqual(officialContacts.map(({ label, url }) => [label, url]), [
    ['LinkedIn', 'https://www.linkedin.com/in/edu-link-321526453/'],
    ['Facebook', 'https://www.facebook.com/profile.php?id=61596809623672'],
  ])
})
