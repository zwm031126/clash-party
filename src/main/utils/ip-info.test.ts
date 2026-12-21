import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IPPURE_ENDPOINT } from '../../shared/ip-risk'
import { fetchIPInfo } from './ip-info'

const mocks = vi.hoisted(() => ({ config: vi.fn(), get: vi.fn() }))
vi.mock('../config', () => ({ getControledMihomoConfig: mocks.config }))
vi.mock('./chromeRequest', () => ({ get: mocks.get }))

describe('IP information requests', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.config.mockResolvedValue({ 'mixed-port': 7890 })
    mocks.get.mockResolvedValue({ status: 200, data: { ip: '192.0.2.1', fraudScore: 0 } })
  })
  it('retrieves IP and risk in one request through Clash', async () => {
    await expect(fetchIPInfo(IPPURE_ENDPOINT)).resolves.toEqual({ ip: '192.0.2.1', fraudScore: 0 })
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith(
      IPPURE_ENDPOINT,
      expect.objectContaining({
        proxy: { protocol: 'http', host: '127.0.0.1', port: 7890 },
        timeout: 10000,
        headers: { 'Cache-Control': 'no-cache' },
        followRedirect: false
      })
    )
  })
  it.each([
    [{ port: 7892 }, 'http', 7892],
    [{ 'socks-port': 7891 }, 'socks5', 7891]
  ])('supports available proxy ports (%s)', async (config, protocol, port) => {
    mocks.config.mockResolvedValue(config)
    await fetchIPInfo(IPPURE_ENDPOINT)
    expect(mocks.get).toHaveBeenCalledWith(
      IPPURE_ENDPOINT,
      expect.objectContaining({
        proxy: { protocol, host: '127.0.0.1', port }
      })
    )
  })
  it('does not fall back to direct when no proxy port is enabled', async () => {
    mocks.config.mockResolvedValue({ 'mixed-port': 0, port: 0, 'socks-port': 0 })
    await expect(fetchIPInfo(IPPURE_ENDPOINT)).rejects.toThrow('proxy port')
    expect(mocks.get).not.toHaveBeenCalled()
  })
  it('does not retry directly after a network failure', async () => {
    mocks.get.mockRejectedValue(new Error('Request timeout'))
    await expect(fetchIPInfo(IPPURE_ENDPOINT)).rejects.toThrow('timeout')
    expect(mocks.get).toHaveBeenCalledTimes(1)
  })
  it.each([302, 403, 429, 500])('rejects HTTP %s responses', async (status) => {
    mocks.get.mockResolvedValue({ status, data: {} })
    await expect(fetchIPInfo(IPPURE_ENDPOINT)).rejects.toThrow(`HTTP ${status}`)
  })
  it('preserves the request route for existing providers', async () => {
    await fetchIPInfo('https://api.ip.sb/geoip')
    expect(mocks.config).not.toHaveBeenCalled()
    expect(mocks.get).toHaveBeenCalledWith('https://api.ip.sb/geoip', {
      timeout: 10000,
      responseType: 'json'
    })
  })
})
