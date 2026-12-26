import 'server-only'
import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import type { Order } from './schemas/orders'

/* ── In-memory fallback store when DATABASE_URL is not configured ── */
export interface MockStore {
  orders: Map<string, Order>
  settings: Map<string, string>
}

const globalForMock = globalThis as unknown as { __ffMockStore?: MockStore }

export function getMockStore(): MockStore {
  if (!globalForMock.__ffMockStore) {
    globalForMock.__ffMockStore = {
      orders: new Map<string, Order>(),
      settings: new Map<string, string>(),
    }
  }
  return globalForMock.__ffMockStore
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim())
}

function getDbUrl(): string {
  const url = process.env.DATABASE_URL || ''
  if (!url) {
    throw new Error('DATABASE_URL is not set')
  }
  return url
}

function buildClient(): postgres.Sql {
  const url = getDbUrl()
  // Enable SSL for known external cloud providers
  const isExternalCloud = /neon\.tech|supabase|amazonaws|render\.com|railway\.app/i.test(url)
  return postgres(url, {
    prepare: false,
    max: 1,            // serverless-safe: one connection per invocation
    idle_timeout: 20,
    connect_timeout: 3,
    ssl: isExternalCloud ? 'require' : false,
  })
}

const noopRawClient = (async () => []) as unknown as postgres.Sql

// Per-request client — no globalThis caching (serverless / Netlify Functions are ephemeral)
export function getRawClient(): postgres.Sql {
  if (!isDatabaseConfigured()) {
    return noopRawClient
  }
  try {
    return buildClient()
  } catch {
    console.warn('[AI Studio] Database not connected — using mock raw client')
    return noopRawClient
  }
}

function createChainableMockDb(): ReturnType<typeof drizzle> {
  const makeChain = (result: unknown = []): unknown => {
    const fn = () => makeChain(result)
    return new Proxy(fn, {
      get(_target, prop) {
        if (prop === 'then') {
          return (resolve: (v: unknown) => void) => resolve(result)
        }
        if (prop === 'catch' || prop === 'finally') {
          return () => Promise.resolve(result)
        }
        return () => makeChain(result)
      },
      apply() {
        return makeChain(result)
      },
    })
  }

  return new Proxy({} as ReturnType<typeof drizzle>, {
    get(_target, prop) {
      if (prop === 'query') {
        return new Proxy({}, {
          get: () => ({
            findMany: async () => [],
            findFirst: async () => null,
            findUnique: async () => null,
          }),
        })
      }
      if (prop === 'execute') {
        return async () => []
      }
      return () => makeChain([])
    },
  })
}

export function getActiveDb() {
  if (!isDatabaseConfigured()) {
    return createChainableMockDb()
  }
  try {
    return drizzle(buildClient())
  } catch {
    console.warn('[AI Studio] Database not connected — using mock')
    return createChainableMockDb()
  }
}

export function getActiveDbUrl(): string {
  const url = process.env.DATABASE_URL || ''
  if (!url) return 'In-Memory Mock (no DATABASE_URL)'
  return url.replace(/\/\/([^:]+):([^@]+)@/, '//$1:••••••••@')
}
