import { describe, expect, it } from 'vitest'
import { parseIPPure } from './ip-risk'

describe('IPPure response normalization', () => {
  it('keeps zero risk and false residential status, and converts string coordinates', () => {
    expect(
      parseIPPure({
        ip: '192.0.2.1',
        fraudScore: 0,
        isResidential: false,
        latitude: '34.05223',
        longitude: '-118.24368'
      })
    ).toMatchObject({
      ip: '192.0.2.1',
      fraudScore: 0,
      isResidential: false,
      latitude: 34.05223,
      longitude: -118.24368
    })
  })
  it('supports IPv6 and the upper score boundary', () => {
    expect(parseIPPure({ ip: '2001:db8::1', fraudScore: 100, isResidential: true })).toMatchObject({
      ip: '2001:db8::1',
      fraudScore: 100,
      isResidential: true
    })
  })
  it.each([undefined, null, '', '0', false, -1, 101, NaN, Infinity])(
    'does not turn invalid score %s into a clean result',
    (fraudScore) => {
      expect(parseIPPure({ ip: '192.0.2.1', fraudScore }).fraudScore).toBeUndefined()
    }
  )
  it.each([undefined, null, 'false', 0])('does not guess residential status from %s', (value) => {
    expect(parseIPPure({ ip: '192.0.2.1', isResidential: value }).isResidential).toBeUndefined()
  })
  it.each([null, [], {}, { ip: 'invalid' }, { ip: 123 }, '<html>challenge</html>'])(
    'rejects invalid response %s',
    (value) => expect(() => parseIPPure(value)).toThrow()
  )
  it('ignores invalid coordinates and does not infer native IP from isBroadcast', () => {
    const result = parseIPPure({
      ip: '192.0.2.1',
      latitude: '',
      longitude: 200,
      isBroadcast: false
    })
    expect(result.latitude).toBeUndefined()
    expect(result.longitude).toBeUndefined()
    expect(result).not.toHaveProperty('isNative')
  })
})
