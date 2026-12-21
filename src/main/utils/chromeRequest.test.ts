import { EventEmitter } from 'events'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { get } from './chromeRequest'

class MockClientRequest extends EventEmitter {
  headers: Record<string, string> = {}
  aborted = false
  ended = false
  setHeader(key: string, value: string): void {
    this.headers[key] = value
  }
  abort(): void {
    this.aborted = true
    this.emit('abort')
  }
  write = vi.fn()
  end(): void {
    this.ended = true
  }
}

class MockIncomingMessage extends EventEmitter {
  statusCode: number
  statusMessage: string
  rawHeaders: string[]
  constructor(statusCode: number, statusMessage = '', rawHeaders: string[] = []) {
    super()
    this.statusCode = statusCode
    this.statusMessage = statusMessage
    this.rawHeaders = rawHeaders
  }
}

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  fromPartition: vi.fn()
}))

vi.mock('electron', () => ({
  net: { request: mocks.request },
  session: {
    defaultSession: {},
    fromPartition: mocks.fromPartition
  }
}))

describe('chromeRequest', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('aborts immediately when followRedirect is false and a redirect occurs', async () => {
    const req = new MockClientRequest()
    mocks.request.mockReturnValue(req)

    const promise = get('https://example.com', { followRedirect: false, timeout: 10000 })
    await Promise.resolve()
    req.emit('redirect', 302, 'GET', 'https://other.example.com')

    await expect(promise).rejects.toThrow('Redirects are disabled')
    expect(req.aborted).toBe(true)
  })

  it('returns non-JSON error bodies with HTTP status on non-2xx JSON requests', async () => {
    const req = new MockClientRequest()
    mocks.request.mockReturnValue(req)

    const promise = get('https://example.com/api', { responseType: 'json' })
    await Promise.resolve()
    const res = new MockIncomingMessage(403, 'Forbidden')
    req.emit('response', res)
    res.emit('data', Buffer.from('<html>Access Denied</html>'))
    res.emit('end')

    await expect(promise).resolves.toMatchObject({
      status: 403,
      data: '<html>Access Denied</html>'
    })
  })

  it('still rejects invalid JSON on 2xx responses', async () => {
    const req = new MockClientRequest()
    mocks.request.mockReturnValue(req)

    const promise = get('https://example.com/api', { responseType: 'json' })
    await Promise.resolve()
    const res = new MockIncomingMessage(200, 'OK')
    req.emit('response', res)
    res.emit('data', Buffer.from('<html>challenge</html>'))
    res.emit('end')

    await expect(promise).rejects.toThrow('Failed to parse response')
  })
})
