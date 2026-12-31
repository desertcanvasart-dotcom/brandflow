/** The in-app timer that publishes scheduled posts. */
import { afterEach, beforeEach, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { publisherStatus, startPublisher } from '@/lib/social/publisher'
import { register } from '@/instrumentation'

const store = globalThis as { __publisher?: unknown }
const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve() }
const env = { ...process.env }

beforeEach(() => { delete store.__publisher; mock.timers.enable({ apis: ['setTimeout'] }) })
afterEach(() => { mock.timers.reset(); process.env = { ...env } })

test('runs every interval, survives a failed run, and starts once', async () => {
  let runs = 0
  const run = async () => { if (++runs === 1) throw new Error('database is down') }
  startPublisher(run, 1000)
  startPublisher(run, 1000)
  assert.equal(runs, 0)
  mock.timers.tick(1000); await settle()
  assert.equal(runs, 1)
  assert.equal(publisherStatus().lastError, 'database is down')
  assert.equal(publisherStatus().lastSuccessAt, null)
  mock.timers.tick(1000); await settle()
  assert.equal(runs, 2)
  assert.equal(publisherStatus().lastError, null)
  assert.ok(publisherStatus().lastSuccessAt)
})

test('a slow run is never overlapped', async () => {
  let runs = 0
  let finish = () => {}
  startPublisher(() => { runs++; return new Promise<void>((r) => { finish = r }) }, 1000)
  mock.timers.tick(1000); await settle()
  mock.timers.tick(5000); await settle()
  assert.equal(runs, 1)
  finish(); await settle()
  mock.timers.tick(1000); await settle()
  assert.equal(runs, 2)
})

test('starts only on a Railway server, never on a laptop or in a build', async () => {
  const start = async (vars: Record<string, string>) => {
    delete store.__publisher
    for (const k of ['NEXT_RUNTIME', 'RAILWAY_ENVIRONMENT_ID', 'NEXT_PHASE']) delete process.env[k]
    Object.assign(process.env, vars)
    await register()
    return publisherStatus().running
  }
  assert.equal(await start({ NEXT_RUNTIME: 'nodejs' }), false)
  assert.equal(await start({ NEXT_RUNTIME: 'edge', RAILWAY_ENVIRONMENT_ID: 'x' }), false)
  assert.equal(await start({ NEXT_RUNTIME: 'nodejs', RAILWAY_ENVIRONMENT_ID: 'x', NEXT_PHASE: 'phase-production-build' }), false)
  assert.equal(await start({ NEXT_RUNTIME: 'nodejs', RAILWAY_ENVIRONMENT_ID: 'x' }), true)
})
