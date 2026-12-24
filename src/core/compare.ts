import type { Analysis } from './parser'

export type Expectations = { wallet: string; token: string; amount: string }
export const blank: Expectations = { wallet: '', token: '', amount: '' }

const scale = 10n ** 18n
export function display(value: bigint) {
  const digits = (value % scale).toString().padStart(18, '0').replace(/0+$/, '')
  return String(value / scale) + (digits ? '.' + digits : '')
}

export function units(value: string): bigint | null {
  if (value.length > 97 || !/^\d+(\.\d{1,18})?$/.test(value)) return null
  const [whole, frac = ''] = value.split('.')
  const result = BigInt(whole) * scale + BigInt(frac.padEnd(18, '0'))
  return result >= 1n << 256n ? null : result
}

export function compare(a: Analysis, expected: Expectations) {
  const { wallet, amount, token } = expected
  const n = units(amount)
  const fields = {
    wallet: !wallet
      ? 'Omitted'
      : !/^0x[\da-fA-F]{40}$/.test(wallet)
        ? 'Invalid'
        : wallet.toLowerCase() === a.wallet?.toLowerCase()
          ? 'Matches'
          : 'Differs',
    token: !token ? 'Omitted' : token === a.token ? 'Matches' : 'Differs',
    amount: !amount ? 'Omitted' : n === null ? 'Invalid' : a.amount === n ? 'Matches' : 'Differs',
  }
  const invalid = Object.values(fields).includes('Invalid')
  const differs = Object.values(fields).includes('Differs')
  const difference =
    fields.amount === 'Differs' && n !== null && a.amount !== undefined && fields.token !== 'Differs'
      ? display(n > a.amount ? n - a.amount : a.amount - n) +
        ' ' +
        a.token +
        (n > a.amount ? ' less than expected' : ' more than expected')
      : ''
  return { fields, invalid, differs, difference, review: invalid || differs }
}
