interface ColorStop {
  force: number
  rgb: readonly [number, number, number]
}

type Rgb = readonly [number, number, number]

const STOPS = [
  { force: 0, rgb: [125, 211, 252] },
  { force: 2, rgb: [34, 211, 238] },
  { force: 4, rgb: [52, 211, 153] },
  { force: 6, rgb: [251, 191, 36] },
  { force: 8, rgb: [249, 115, 22] },
  { force: 10, rgb: [239, 68, 68] },
  { force: 12, rgb: [190, 24, 93] },
] as const satisfies readonly ColorStop[]

const MAX_FORCE = 12

function clampForce(force: number): number {
  if (!Number.isFinite(force)) return 0
  return Math.max(0, Math.min(MAX_FORCE, force))
}

function mix(from: Rgb, to: Rgb, t: number): Rgb {
  return [
    Math.round(from[0] + (to[0] - from[0]) * t),
    Math.round(from[1] + (to[1] - from[1]) * t),
    Math.round(from[2] + (to[2] - from[2]) * t),
  ]
}

function rgbForForce(force: number): Rgb {
  const f = clampForce(force)
  let lower: ColorStop = STOPS[0]
  let upper: ColorStop = STOPS[0]

  for (const stop of STOPS) {
    if (stop.force <= f) {
      lower = stop
      upper = stop
    } else {
      upper = stop
      break
    }
  }

  const span = upper.force - lower.force
  const t = span === 0 ? 0 : (f - lower.force) / span
  return mix(lower.rgb, upper.rgb, t)
}

export function windColor(force: number): string {
  const [r, g, b] = rgbForForce(force)
  const hex = (value: number) => value.toString(16).padStart(2, '0')
  return `#${hex(r)}${hex(g)}${hex(b)}`
}

export function windColorAlpha(force: number, alpha: number): string {
  const [r, g, b] = rgbForForce(force)
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`
}

export function windIntensity(force: number): number {
  return clampForce(force) / MAX_FORCE
}
