import test from 'node:test'
import assert from 'node:assert/strict'
import { toDateTimeInput, toIsoDateTime } from '../src/utils/format.js'

process.env.TZ = 'Etc/GMT-2'

test('une date locale est envoyée en UTC sans changer l’instant choisi', () => {
  assert.equal(toIsoDateTime('2026-11-20T10:30'), '2026-11-20T08:30:00.000Z')
})

test('une clôture chargée puis enregistrée conserve la même heure', () => {
  const value = '2026-11-20T08:30:00+00:00'
  assert.equal(toDateTimeInput(value), '2026-11-20T10:30')
  assert.equal(toIsoDateTime(toDateTimeInput(value)), '2026-11-20T08:30:00.000Z')
})

test('les dates absentes ou invalides ne produisent pas une date trompeuse', () => {
  for (const value of ['', null, undefined, 'invalide']) {
    assert.equal(toIsoDateTime(value), null)
    assert.equal(toDateTimeInput(value), '')
  }
})
