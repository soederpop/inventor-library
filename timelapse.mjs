// Time-lapse for the calendar machines: the crank turned once a day, as fast as you like, so
// months, years and the leap year go by on the model. It runs the machine's own rule (how far
// its lever falls in each month, where its year wheel stands) beside the real calendar, so the
// page can show when a machine is right and when it drifts: the annual calendar has no leap
// year and runs a day ahead after 28 February of one. This is a picture of the mechanism's
// logic, posed with the same joint conventions as its motion test. The proof is the motion proof
// and the sim; the time-lapse adds nothing to them.
import { solvePose } from './kinematics.mjs'

const PITCH = 360 / 31
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
// Leap years are the year wheel's position 0. 2028 is a leap year, so year y is at (y - 2028) mod 4.
const LEAP_BASE = 2028

// Lever rest angle behind home for each month length, from the annual and perpetual
// calendars' motion tests: a quarter pitch behind each catch position.
const DEPTH = { 31: -2.9029, 30: -14.5164, 29: -26.129, 28: -37.7417 }

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
const span = (crank, from, to) => ease((crank - from) / (to - from)) // crank in degrees turned, 0..360

/**
 * Machines the time-lapse knows. `step` is the part of the crank turn, in degrees turned,
 * where the finger moves the date wheel one tooth (and the carry moves the month on 31 to 1).
 * `lever` marks a machine with month lengths; `year` one with the four-year wheel.
 */
export const CALENDARS = {
  'simple-calendar': { step: [168, 203], lever: false, year: false, start: '2027-01-26', note: 'Every month has 31 days: the date wheel carries the month only from 31 to 1. Real months of 30 or 28 days need a hand correction.' },
  'annual-calendar': { step: [280, 352], lever: true, year: false, start: '2028-02-20', note: 'Months of 30 and 31 days and February of 28 are right with no correction. It has no leap year: after 28 February of a leap year it runs one day ahead.' },
  'perpetual-calendar': { step: [280, 352], lever: true, year: true, start: '2027-02-20', note: 'Every month length and the leap year, with no correction: the year wheel stops the lever one tooth short in the February of year 4.' },
}

export const SPEEDS = [0.25, 0.5, 1, 2, 5, 15, 30, 90, 365] // days a second

/** The machine's state after `days` crank turns from the start date, and the real date. */
function stateAt(spec, start, days) {
  // Walk month by month: a run of years is a few hundred steps, fast enough per frame.
  const real = new Date(start.getTime() + days * 86400000)
  let date = start.getUTCDate(), month = start.getUTCMonth(), year = start.getUTCFullYear(), monthsTurned = 0, yearTurns = 0
  let left = days
  const lengthOf = (m, y) => {
    if (!spec.lever) return 31
    if (m !== 1) return LENGTHS[m]
    return spec.year && ((((y - LEAP_BASE) % 4) + 4) % 4) === 0 ? 29 : 28
  }
  while (left > 0) {
    const len = lengthOf(month, year)
    const toEnd = len - date + 1 // turns until this month carries
    if (left < toEnd) { date += left; left = 0; break }
    left -= toEnd
    date = 1; month++; monthsTurned++
    if (month === 12) { month = 0; year++; yearTurns++ }
  }
  return { date, month, year, monthsTurned, yearTurns, real, len: lengthOf(month, year) }
}

/**
 * Year wheel angle, counted on from the leap year 2028 so it only grows: 90° a year, 0 (mod 360)
 * in a leap year. The Geneva turns it in three steps: 15° on 1 November, 60° on 1 December, 15° on 1 January.
 */
function yearAngle(year, month) {
  return 90 * (year - LEAP_BASE) + (month === 10 ? 15 : month === 11 ? 75 : 0)
}

export function createTimelapse(model, slug) {
  const spec = CALENDARS[slug]
  if (!spec) return null
  const start = new Date(spec.start + 'T00:00:00Z')
  const names = model.parts.map((p) => p.name)
  const has = new Set((model.joints || []).map((j) => j.name))
  let days = 0, speed = 2

  function values(dayFloat, restOnly) {
    const n = Math.floor(dayFloat)
    const crank = restOnly ? 0 : (dayFloat - n) * 360
    const s = stateAt(spec, start, n)
    const v = {}
    const catchDay = spec.lever && s.date === s.len && s.len < 31 // the click fetches the date to 31
    const lastDay = s.date === s.len
    const step = span(crank, spec.step[0], spec.step[1])

    // Date wheel: on a short month's last day the click carries it to 31 first, then the finger steps it to 1.
    let wheel = (s.date - 1) * PITCH
    if (catchDay) wheel += (30 - (s.date - 1)) * PITCH * span(crank, 140, 280)
    wheel += PITCH * step
    v.wheel = wheel

    // Month wheel: the carry pin steps it on 31 to 1, during the same part of the turn.
    const monthsBase = -30 * (s.month + 12 * (s.year - start.getUTCFullYear()))
    v.month = monthsBase - (lastDay ? 30 * step : 0)

    if (spec.lever) {
      const depth = DEPTH[s.len]
      v.lever = crank <= 140 ? depth * span(crank, 0, 140) : depth * (1 - span(crank, 140, 280))
      // The click rides the drum, and drops behind its step on a short month's last day and on the 31st.
      v.click = s.date === 31 || (catchDay && crank > 110) ? 0 : 6
    }
    if (spec.year) {
      const now = yearAngle(s.year, s.month)
      const nextMonth = s.month === 11 ? 0 : s.month + 1, nextYear = s.month === 11 ? s.year + 1 : s.year
      const next = yearAngle(nextYear, nextMonth)
      v.year = now + (lastDay ? (next - now) * step : 0)
    }
    v.crank = restOnly ? 0 : -crank - 360 * n
    for (const k of Object.keys(v)) if (!has.has(k)) delete v[k]
    return { v, s }
  }

  return {
    spec,
    get speed() { return SPEEDS[speed] },
    faster() { speed = Math.min(SPEEDS.length - 1, speed + 1); return SPEEDS[speed] },
    slower() { speed = Math.max(0, speed - 1); return SPEEDS[speed] },
    advance(dt) { days += dt * SPEEDS[speed] },
    frame() {
      // Above a few days a second a turning crank only flickers: show each day at rest.
      const restOnly = SPEEDS[speed] > 5
      const { v, s } = values(days, restOnly)
      const M = solvePose(model, v)
      const machine = `${s.date} ${MONTHS[s.month]}${spec.year ? ` · year ${(((s.year - LEAP_BASE) % 4) + 4) % 4 || 4} of 4${(((s.year - LEAP_BASE) % 4) + 4) % 4 === 0 ? ' (leap)' : ''}` : ''}`
      const realText = s.real.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
      const agrees = s.date === s.real.getUTCDate() && s.month === s.real.getUTCMonth()
      return {
        parts: Object.fromEntries(names.map((n) => [n, { matrix: M.get(n), offset: [0, 0, 0], visible: true }])),
        values: v,
        days,
        machine,
        real: realText,
        agrees,
        restOnly,
      }
    },
  }
}
