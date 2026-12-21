import { getControledMihomoConfig } from '../config'
import { IPPURE_ENDPOINT } from '../../shared/ip-risk'
import { get as httpGet, type RequestOptions } from './chromeRequest'

export async function fetchIPInfo(url: string): Promise<unknown> {
  const options: RequestOptions = { timeout: 10000, responseType: 'json' }
  if (url === IPPURE_ENDPOINT) {
    const config = await getControledMihomoConfig()
    const httpPort = config['mixed-port'] || config.port
    const port = httpPort || config['socks-port']
    if (!port || !Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('IPPure requires an enabled Clash HTTP, mixed or SOCKS proxy port')
    }
    options.proxy = { protocol: httpPort ? 'http' : 'socks5', host: '127.0.0.1', port }
    options.headers = { 'Cache-Control': 'no-cache' }
    options.followRedirect = false
  }
  const res = await httpGet<unknown>(url, options)
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`IP lookup failed (HTTP ${res.status})`)
  }
  return res.data
}
