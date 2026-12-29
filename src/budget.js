import { breakdown, budgetLimits } from './data.js'

// Budget math. One rule: the categories always add up to the total.
const round10 = (n) => Math.round(n / 10) * 10
const sum = (list) => list.reduce((a, b) => a + b, 0)
export const typicalSplit = Object.fromEntries(breakdown.map((b) => [b.id, b.share]))

// Divide a total by the split, in tens. The largest category takes the rounding
// difference, so the parts never add up to more or less than the total.
function divide(total, split) {
  const parts = breakdown.map((b) => round10(total * split[b.id]))
  const largest = parts.indexOf(Math.max(...parts))
  parts[largest] += total - sum(parts)
  return parts
}

export function budgetRows({ min, max, split }) {
  const lows = divide(min, split)
  const highs = divide(max, split)
  return breakdown.map((b, i) => ({ ...b, low: Math.min(lows[i], highs[i]), high: highs[i] }))
}

// Moving one category leaves the others alone and changes the total.
// The low end keeps its proportion, so the range stays as wide as it was.
export function moveCategory(budget, id, wanted) {
  const { min: floor, max: ceiling, gap } = budgetLimits
  const highs = Object.fromEntries(budgetRows(budget).map((r) => [r.id, r.high]))
  const others = sum(Object.values(highs)) - highs[id]
  const amount = Math.min(ceiling - others, Math.max(floor + gap - others, 0, wanted))
  const max = others + amount
  const min = Math.min(max - gap, Math.max(floor, round10(max * (budget.min / budget.max))))
  const split = Object.fromEntries(Object.entries({ ...highs, [id]: amount }).map(([k, v]) => [k, v / max]))
  return { ...budget, min, max, split, preset: 'custom' }
}
