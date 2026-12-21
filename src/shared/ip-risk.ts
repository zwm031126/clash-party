import validator from 'validator'

export const IPPURE_ENDPOINT = 'https://my.ippure.com/v1/info'

export interface IPPureInfo {
  ip: string
  country?: string
  countryCode?: string
  city?: string
  region?: string
  asn?: number
  org?: string
  timezone?: string
  latitude?: number
  longitude?: number
  fraudScore?: number
  isResidential?: boolean
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function coordinate(value: unknown, limit: number): number | undefined {
  if (typeof value !== 'number' && typeof value !== 'string') return undefined
  if (typeof value === 'string' && !value.trim()) return undefined
  const number = Number(value)
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : undefined
}

export function parseIPPure(value: unknown): IPPureInfo {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid IPPure response')
  }
  const data = value as Record<string, unknown>
  const ip = text(data.ip)
  if (!ip || !validator.isIP(ip)) throw new Error('Invalid IPPure IP address')
  const score = data.fraudScore
  const countryCode = text(data.countryCode)
  return {
    ip,
    country: text(data.country),
    countryCode: countryCode && /^[a-z]{2}$/i.test(countryCode) ? countryCode : undefined,
    city: text(data.city),
    region: text(data.region),
    asn:
      typeof data.asn === 'number' && Number.isInteger(data.asn) && data.asn > 0
        ? data.asn
        : undefined,
    org: text(data.asOrganization),
    timezone: text(data.timezone),
    latitude: coordinate(data.latitude, 90),
    longitude: coordinate(data.longitude, 180),
    fraudScore:
      typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 100
        ? score
        : undefined,
    isResidential: typeof data.isResidential === 'boolean' ? data.isResidential : undefined
  }
}
