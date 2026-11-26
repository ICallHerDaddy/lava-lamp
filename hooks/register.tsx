import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// ---------------------------------------------------------------------------
// Time of day → lava color
// ---------------------------------------------------------------------------

type RGB = [number, number, number]

/**
 * Each phase is fully in at `at` (minutes after local midnight). The 30
 * minutes before `at` blend from the previous phase's color into this one.
 */
const PHASES: { name: string; at: number; color: RGB }[] = [
  { name: 'midnight blue', at: 0 * 60, color: [0x22, 0x4c, 0xff] }, // blue by midnight
  { name: 'morning baby blue', at: 6 * 60, color: [0x89, 0xcf, 0xf0] },
  { name: 'daytime green', at: 11 * 60, color: [0x3c, 0xd0, 0x5a] },
  { name: 'evening orange', at: 17 * 60, color: [0xff, 0x8a, 0x1f] },
  { name: 'after-sunset purple', at: 19 * 60 + 30, color: [0x9d, 0x4d, 0xff] },
]

const FADE_MINUTES = 30
const DAY = 24 * 60

function lerp(a: RGB, b: RGB, t: number): RGB {
  return [0, 1, 2].map(i => Math.round(a[i]! + (b[i]! - a[i]!) * t)) as RGB
}

function hex([r, g, b]: RGB): string {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')
}

/** The lava color for a given minute of the local day. */
export function lavaColor(minute: number): { color: RGB; label: string } {
  // Sort phases by start, find the latest whose start (fade end) has passed.
  const sorted = [...PHASES].sort((a, b) => a.at - b.at)
  for (let i = 0; i < sorted.length; i++) {
    const phase = sorted[i]!
    const prev = sorted[(i - 1 + sorted.length) % sorted.length]!
    const fadeStart = (phase.at - FADE_MINUTES + DAY) % DAY
    const sinceFade = (minute - fadeStart + DAY) % DAY
    if (sinceFade < FADE_MINUTES) {
      const t = sinceFade / FADE_MINUTES
      const eased = t * t * (3 - 2 * t)
      return { color: lerp(prev.color, phase.color, eased), label: `${prev.name} → ${phase.name}` }
    }
  }
  // Not fading: the most recent phase holds.
  let current = sorted[sorted.length - 1]!
  for (const phase of sorted) {
    if (phase.at <= minute) current = phase
  }
  return { color: current.color, label: current.name }
}

// ---------------------------------------------------------------------------
// The scene
// ---------------------------------------------------------------------------

// Matte black: lifted off pure black, with a hint of warmth, so it reads as
// a flat painted wall instead of a glossy void.
const WALL = '#151413'

type Blob = { cx: number; cy: number; r: number; tone: 0 | 1 | 2; dur: number; rise: number; drift: number }

// tone: 0 base, 1 lighter, 2 deeper. Durations are long so the motion stays slow.
const BLOBS: Blob[] = [
  { cx: 260, cy: 820, r: 210, tone: 0, dur: 74, rise: -620, drift: 90 },
  { cx: 620, cy: 260, r: 170, tone: 1, dur: 88, rise: 560, drift: -70 },
  { cx: 980, cy: 900, r: 240, tone: 2, dur: 96, rise: -700, drift: 60 },
  { cx: 1340, cy: 300, r: 190, tone: 0, dur: 81, rise: 600, drift: -110 },
  { cx: 1480, cy: 860, r: 150, tone: 1, dur: 67, rise: -540, drift: -60 },
  { cx: 420, cy: 120, r: 130, tone: 2, dur: 59, rise: 520, drift: 80 },
  { cx: 820, cy: 560, r: 160, tone: 1, dur: 103, rise: -420, drift: 140 },
  { cx: 1180, cy: 620, r: 120, tone: 0, dur: 71, rise: 380, drift: -90 },
]

export function buildScene(nowMs: number, minute: number): string {
  const { color } = lavaColor(minute)
  const base = hex(color)
  const light = hex(lerp(color, [255, 255, 255], 0.35))
  const deep = hex(lerp(color, [0, 0, 0], 0.35))
  const tones = [base, light, deep]

  const seconds = nowMs / 1000
  const keyframes: string[] = []
  const blobs: string[] = []

  BLOBS.forEach((b, i) => {
    // A negative delay picks up the animation where wall-clock time says it
    // is, so a redraw continues the motion rather than restarting it.
    const delay = (-(seconds % b.dur)).toFixed(2)
    keyframes.push(
      `@keyframes f${i} {` +
        ` 0% { transform: translate(0px, 0px) scale(1, 1); }` +
        ` 25% { transform: translate(${b.drift}px, ${b.rise * 0.45}px) scale(1.12, 0.9); }` +
        ` 50% { transform: translate(${b.drift * 0.4}px, ${b.rise}px) scale(0.88, 1.16); }` +
        ` 75% { transform: translate(${-b.drift * 0.6}px, ${b.rise * 0.5}px) scale(1.08, 0.94); }` +
        ` 100% { transform: translate(0px, 0px) scale(1, 1); } }`,
    )
    // The outer group places the blob; the inner one moves it, so its scale
    // stretches around the blob's own center. A soft radial gradient stands
    // in for a blur filter, which is far cheaper to animate.
    blobs.push(
      `<g transform="translate(${b.cx} ${b.cy})"><g class="b" style="animation: f${i} ${b.dur}s ease-in-out ${delay}s infinite;">` +
        `<circle r="${Math.round(b.r * 1.6)}" fill="url(#t${b.tone})"/></g></g>`,
    )
  })

  const gradients = tones
    .map(
      (c, t) =>
        `<radialGradient id="t${t}"><stop offset="0%" stop-color="${c}" stop-opacity="1"/>` +
        `<stop offset="40%" stop-color="${c}" stop-opacity="0.8"/>` +
        `<stop offset="100%" stop-color="${c}" stop-opacity="0"/></radialGradient>`,
    )
    .join('')

  // The halftone is a still black screen laid over the lava, with a round
  // hole in each tile. Slightly translucent, so a faint glow leaks through.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
.b { will-change: transform; }
${keyframes.join('\n')}
</style>
<defs>
${gradients}
<radialGradient id="heat" cx="50%" cy="100%" r="75%">
<stop offset="0%" stop-color="${base}" stop-opacity="0.5"/>
<stop offset="100%" stop-color="${base}" stop-opacity="0"/>
</radialGradient>
<pattern id="screen" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
<path fill="${WALL}" fill-rule="evenodd" d="M0 0H11V11H0Z M2.1 5.5a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0Z"/>
</pattern>
</defs>
<rect width="1600" height="1000" fill="${WALL}"/>
<rect width="1600" height="1000" fill="url(#heat)"/>
<g opacity="0.9">${blobs.join('')}</g>
<rect width="1600" height="1000" fill="url(#screen)" opacity="0.94"/>
</svg>`
}

// ---------------------------------------------------------------------------
// The look: black wall, dark mode
// ---------------------------------------------------------------------------

const { theme, problems } = makeColors({
  label: 'Lava lamp',
  only: 'dark',
  roles: { accent: '#8fb8ff', danger: '#ff6b6b', success: '#5fd07a', warning: '#f2a93b', pro: '#b38cff' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#151413',
        'surface-1': '#1a1918',
        'surface-2': '#1f1e1c',
        'surface-3': '#252422',
        'text-primary': '#f2f2f2',
        'text-secondary': '#c8c8cc',
        'text-muted': '#9a9aa2',
      },
    },
  },
})

const LOOK: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: 'lava', glass: { blur: 20, tint: '#151413', opacity: 0.5 } },
}

function localMinute(nowMs: number): number {
  const d = new Date(nowMs)
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }

    const set = await $.theme.set(LOOK)
    if (!set.isDrawn) {
      $.ui.log(`lava-lamp: ${set.reason}`)
    }

    // Recolor once a minute, so a 30-minute fade moves in small steps.
    $.clock.every(60_000, () => $.ui.invalidate('ui.render'))

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== 'lava') {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    const now = await $.clock.now()
    const { label } = lavaColor(localMinute(now))

    return <Svg source={buildScene(now, localMinute(now))} alt={`A blurry lava lamp glowing ${label} through a halftone screen`} isInteractive />
  })
}
