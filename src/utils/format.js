/**
 * Whole number with Indian digit grouping (1819 → 1,819; 245000 → 2,45,000), a true minus sign,
 * and never "-0".
 */
export const num = (n) => (Math.round(n) || 0).toLocaleString('en-IN').replace('-', '−')

/** Change as a signed percentage: 0.048 → "+4.8%", -0.05 → "−5.0%". A rounded zero has no sign. */
export function signedPct(ratio, digits = 1) {
  const text = Math.abs(ratio * 100).toFixed(digits)
  return `${Number(text) === 0 ? '' : ratio > 0 ? '+' : '−'}${text}%`
}
