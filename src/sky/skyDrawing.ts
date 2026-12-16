import type { HoroscopeReport } from '../astro/horoscope.ts'
import { project, solarScale, type Camera, type SkyPoint, type localSky, type orbitPaths, type solarPositions } from '../astro/sky.ts'
import type { HoroscopeTerms } from '../shared/language.ts'
import { drawBody, glow } from './planetArt.ts'

export type Scene =
  | { kind: 'system'; planets: ReturnType<typeof solarPositions>; paths: ReturnType<typeof orbitPaths>; camera: Camera; trueScale: boolean; follow: boolean }
  | { kind: 'zodiac'; positions: HoroscopeReport['positions']; birth: HoroscopeReport['positions']; compare: boolean }
  | { kind: 'sky'; sky: ReturnType<typeof localSky>; directions: string[]; lines: boolean }

interface Point { x: number; y: number }
interface Marker extends Point {
  id: SkyPoint
  radius: number
  light?: number[]
}
export interface Target extends Point { id: SkyPoint; width: number; height: number }
const tau = 2 * Math.PI
const sizes = { sun: 24, moon: 10, mercury: 7, venus: 10, earth: 12, mars: 9, jupiter: 19, saturn: 15, rahu: 9, ketu: 9, ascendant: 9 }

function polar(degrees: number, radius: number) {
  const angle = degrees * tau / 360
  return { x: Math.cos(angle) * radius, y: -Math.sin(angle) * radius }
}

function circle(ctx: CanvasRenderingContext2D, radius: number, color: string, x = 0, y = 0) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, tau)
  ctx.strokeStyle = color
  ctx.stroke()
}

function line(ctx: CanvasRenderingContext2D, start: Point, end: Point, color: string) {
  ctx.strokeStyle = color
  ctx.beginPath()
  ctx.moveTo(start.x, start.y)
  ctx.lineTo(end.x, end.y)
  ctx.stroke()
}

function space(ctx: CanvasRenderingContext2D, width: number, height: number) {
  glow(ctx, -width * 0.3, height * 0.25, width * 0.7, '#15407052')
  glow(ctx, width * 0.35, -height * 0.25, width * 0.6, '#45357246')
  let seed = 423
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < width * height / 440; i++) {
    const x = (random() - 0.5) * width
    const y = (random() - 0.5) * height
    const power = random() ** 6
    if (power > 0.94) glow(ctx, x, y, 5, '#92c4ff50')
    ctx.fillStyle = 'rgba(204,224,255,' + (0.18 + power * 0.58) + ')'
    ctx.fillRect(x, y, 0.7 + power, 0.7 + power)
  }
}

function solarSystem(ctx: CanvasRenderingContext2D, scene: Extract<Scene, { kind: 'system' }>,
  selected: SkyPoint, width: number, height: number) {
  const { camera, trueScale, planets, paths } = scene
  const radius = Math.min(width * 0.435, height * 0.67, height * 0.41 / Math.abs(Math.cos(camera.tilt)))
  const size = Math.min(1.25, width / 560) * Math.min(2.6, Math.sqrt(camera.zoom)) * (trueScale ? 0.48 : 1)
  const earth = planets.find(p => p.id === 'earth')!
  const projectedEarth = project(solarScale(earth.point, trueScale), camera)
  const bodies = planets.map(({ id, point }) => {
    let projected = project(solarScale(point, trueScale), camera)
    if (id === 'moon' && !trueScale) {
      // Magnify the Earth–Moon displacement, preserving the direction and phase.
      const relative = project({ x: point.x - earth.point.x, y: point.y - earth.point.y, z: point.z - earth.point.z }, camera)
      projected = {
        x: projectedEarth.x + relative.x * 49,
        y: projectedEarth.y + relative.y * 49,
        z: projectedEarth.z + relative.z * 49,
      }
    }
    return { id, point, projected }
  })
  const target = scene.follow && bodies.find(({ id }) => id === selected)
  const center = target ? target.projected : { x: 0, y: 0 }
  const screen = (point: Point) => ({ x: (point.x - center.x) * radius, y: (point.y - center.y) * radius })
  for (const path of paths) {
    ctx.beginPath()
    for (const point of path.points) {
      const { x, y } = screen(project(solarScale(point, trueScale), camera))
      ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.lineWidth = path.id === selected ? 1.5 : 1
    ctx.strokeStyle = path.id === selected ? '#f3ca82b0' : '#a3bfed50'
    ctx.stroke()
  }
  ctx.lineWidth = 1
  const markers = bodies.map(({ id, point, projected }) => {
    const { x, y, z } = project(point, { ...camera, zoom: 1 })
    const distance = Math.hypot(x, y, z)
    const bodySize = id === 'moon' ? 6 : sizes[id]
    return { id, ...screen(projected), depth: projected.z, radius: bodySize * size, light: [-x / distance, -y / distance, -z / distance] }
  })
  const sun = { id: 'sun' as const, ...screen({ x: 0, y: 0 }), radius: sizes.sun * size, depth: 0 }
  const destination = selected === 'sun' ? sun : markers.find(p => p.id === selected)
  if (destination && selected !== 'earth') {
    ctx.setLineDash([3, 5])
    line(ctx, screen(projectedEarth), destination, '#7bcffeac')
    ctx.setLineDash([])
  }
  return [...markers, sun].sort((a, b) => a.depth - b.depth)
}

function zodiac(ctx: CanvasRenderingContext2D, scene: Extract<Scene, { kind: 'zodiac' }>,
  selected: SkyPoint, radius: number, words: HoroscopeTerms) {
  const current = scene.positions.find(({ id }) => id === selected)!
  const birth = scene.birth.find(({ id }) => id === selected)!
  const ring = radius - (radius > 200 ? 41 : 32)
  const origin = { x: 0, y: 0 }
  const gold = '#ffdb96'
  const band = (index: number, count: number, inner: number, outer: number, color: string) => {
    ctx.beginPath()
    ctx.arc(0, 0, outer, -(index + 1) * tau / count, -index * tau / count)
    ctx.arc(0, 0, inner, -index * tau / count, -(index + 1) * tau / count, true)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
  }
  band(current.sign, 12, 0, radius, '#ffc46617')
  band(current.nakshatra, 27, ring - 9, ring, gold)
  for (const r of [ring - 9, ring, radius]) circle(ctx, r, '#81a5d373')
  ctx.font = '600 ' + (radius > 200 ? 12 : 11) + 'px "Segoe UI", "Noto Sans Kannada Variable", "Noto Sans Devanagari Variable", sans-serif'
  for (let index = 0; index < 12; index++) {
    const angle = index * 30
    line(ctx, polar(angle, 25), polar(angle, radius), '#97b4d845')
    const position = polar(angle + 15, (radius + ring) / 2)
    ctx.save()
    ctx.translate(position.x, position.y)
    ctx.rotate((90 - angle - 15 + (index >= 6 ? 180 : 0)) * tau / 360)
    ctx.fillStyle = current.sign === index ? gold : '#d7e4fa'
    ctx.fillText((radius > 185 ? words.signs : words.signShort)[index], 0, 0, radius * 0.39)
    ctx.restore()
  }
  for (let index = 0; index < 27; index++) {
    const angle = index * 360 / 27
    line(ctx, polar(angle, ring - 9), polar(angle, ring), '#aecbee')
  }
  if (scene.compare && birth.longitude !== current.longitude) {
    const anchor = polar(birth.longitude, ring - 12)
    ctx.setLineDash([4, 4])
    line(ctx, origin, anchor, '#86e8ff')
    ctx.setLineDash([])
    circle(ctx, 4, '#86e8ff', anchor.x, anchor.y)
  }
  line(ctx, origin, polar(current.longitude, ring), gold)
  drawBody(ctx, 'earth', 0, 0, radius * 0.095)
  const markers: Marker[] = []
  for (const position of scene.positions) {
    const size = Math.min(1, radius / 205)
    const bodyRadius = Math.min(13, sizes[position.id]) * size
    const limit = ring - 18 - bodyRadius
    const lanes = [limit, limit - 39 * size, limit - 78 * size, limit - 117 * size]
    const candidates = lanes.filter(r => r > radius * 0.16).map(r => polar(position.longitude, r))
    const clearance = (p: Point) => Math.min(...markers.map(m => Math.hypot(p.x - m.x, p.y - m.y)))
    const point = candidates.find(p => clearance(p) > 36 * size) ?? candidates.sort((a, b) => clearance(b) - clearance(a))[0]
    markers.push({ id: position.id, ...point, radius: bodyRadius })
  }
  return markers.sort((a, b) => Number(a.id === selected) - Number(b.id === selected))
}

function horizon(ctx: CanvasRenderingContext2D, scene: Extract<Scene, { kind: 'sky' }>, radius: number, selected: SkyPoint) {
  const { points, planets, lines } = scene.sky
  ctx.save()
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, tau)
  ctx.clip()
  glow(ctx, 0, 0, radius * 1.6, '#143662aa')
  for (const r of [radius / 3, radius * 2 / 3, radius]) circle(ctx, r, '#7bbcf044')
  for (let angle = 0; angle < 180; angle += 45) line(ctx, polar(angle, radius), polar(angle + 180, radius), '#7bbcf02c')
  if (scene.lines) {
    ctx.strokeStyle = '#77b9eb59'
    ctx.beginPath()
    for (const path of lines) {
      path.forEach((index, i) => {
        const p = points[index]
        if (i && (p.above || points[path[i - 1]].above)) ctx.lineTo(p.x * radius, p.y * radius)
        else ctx.moveTo(p.x * radius, p.y * radius)
      })
    }
    ctx.stroke()
  }
  for (const p of points) {
    if (!p.above) continue
    const x = p.x * radius
    const y = p.y * radius
    const size = Math.max(0.45, (5.9 - p.magnitude) * 0.36)
    if (p.name) glow(ctx, x, y, size * 4, '#9ad9ff90')
    ctx.fillStyle = '#ebf6ff'
    ctx.beginPath()
    ctx.arc(x, y, size, 0, tau)
    ctx.fill()
  }
  ctx.restore()
  circle(ctx, radius, '#799dc4')
  ctx.fillStyle = '#d9eaff'
  ctx.font = 'bold 13px "Segoe UI", "Noto Sans Kannada Variable", "Noto Sans Devanagari Variable", sans-serif'
  scene.directions.forEach((direction, index) => {
    const { x, y } = polar(90 + index * 90, radius + 15)
    ctx.fillText(direction, x, y)
  })
  return planets.filter(p => p.altitude >= 0).map(({ id, altitude, azimuth }) => ({
    id, ...polar(90 + azimuth, radius * (1 - altitude / 90)), radius: Math.min(11, sizes[id]),
  })).sort((a, b) => Number(a.id === selected) - Number(b.id === selected))
}

export function drawScene(ctx: CanvasRenderingContext2D, width: number, height: number, scene: Scene,
  selected: SkyPoint, words: HoroscopeTerms, earth: string) {
  ctx.fillStyle = '#060e20'
  ctx.fillRect(0, 0, width, height)
  ctx.translate(width / 2, height / 2)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (scene.kind !== 'sky') space(ctx, width, height)
  const extent = Math.min(width, height) / 2
  let markers: Marker[]
  if (scene.kind === 'system') markers = solarSystem(ctx, scene, selected, width, height)
  else if (scene.kind === 'zodiac') markers = zodiac(ctx, scene, selected, extent - 10, words)
  else markers = horizon(ctx, scene, extent - 30, selected)
  const targets: Target[] = []
  const blocked = scene.kind === 'zodiac' ? [{ x: 0, y: 0, width: extent * 0.21, height: extent * 0.21 }] : []
  const fits = (p: Point, w: number, h: number) => blocked.every(t =>
    Math.abs(t.x - p.x) > (t.width + w) / 2 || Math.abs(t.y - p.y) > (t.height + h) / 2)
  for (const { id, x, y, radius, light } of markers) {
    const camera = scene.kind === 'system' ? scene.camera : undefined
    drawBody(ctx, id, x, y, radius, light, camera?.yaw, camera?.tilt)
    if (id === selected) circle(ctx, radius + 5, '#ffdd94', x, y)
    const hit = Math.max(15, radius + 3)
    targets.push({ id, x, y, width: hit * 2, height: hit * 2 })
    blocked.push({ x, y, width: radius * (id === 'saturn' ? 3.6 : 2) + 3, height: radius * 2 + 3 })
  }
  // Place labels after the spheres, giving the selected point first choice of space.
  ctx.font = '600 ' + (width < 440 ? 11 : 12) + 'px "Segoe UI", "Noto Sans Kannada Variable", "Noto Sans Devanagari Variable", sans-serif'
  for (const marker of markers.sort((a, b) => Number(b.id === selected) - Number(a.id === selected))) {
    const { id, x, y, radius } = marker
    if (Math.abs(x) > width / 2 || Math.abs(y) > height / 2) continue
    const name = id === 'earth' ? earth : (scene.kind === 'zodiac' ? words.planetShort[id] : words.planets[id])
    const w = ctx.measureText(name).width + 10
    const h = 19
    const dy = radius + 15
    const dx = radius + w / 2 + 6
    const choices = [[0, dy], [0, -dy], [dx, 0], [-dx, 0], [dx, dy], [-dx, -dy], [-dx, dy], [dx, -dy]]
    if (id === selected) choices.push([0, dy + 20], [0, -dy - 20], [dx + 18, 0], [-dx - 18, 0])
    const label = choices.map(([mx, my]) => ({ x: x + mx, y: y + my })).find(p =>
      Math.abs(p.x) < (width - w) / 2 && Math.abs(p.y) < (height - h) / 2 &&
      (scene.kind !== 'zodiac' || Math.hypot(p.x, p.y) < extent - 58) &&
      fits(p, w, h))
    if (!label) continue
    if (Math.hypot(label.x - x, label.y - y) > radius + 23) {
      const angle = Math.atan2(label.y - y, label.x - x)
      line(ctx, { x: x + radius * Math.cos(angle), y: y + radius * Math.sin(angle) }, label, '#9eb8d486')
    }
    ctx.fillStyle = '#071024c9'
    ctx.beginPath()
    ctx.roundRect(label.x - w / 2, label.y - h / 2, w, h, 4)
    ctx.fill()
    ctx.fillStyle = id === selected ? '#ffdd94' : '#e1eafa'
    ctx.fillText(name, label.x, label.y)
    targets.push({ id, ...label, width: w, height: h })
    blocked.push({ ...label, width: w, height: h })
  }
  if (scene.kind === 'sky') {
    const radius = extent - 30
    ctx.font = '11px "Segoe UI", sans-serif'
    ctx.fillStyle = '#b0cbea'
    for (const star of scene.sky.points) {
      if (!star.above || !star.name || (radius <= 170 && star.magnitude >= 0.6)) continue
      const width = ctx.measureText(star.name).width + 4
      const x = star.x * radius
      const y = star.y * radius
      const label = [11, -11].map(offset => ({ x, y: y + offset })).find(p =>
        Math.hypot(Math.abs(p.x) + width / 2, Math.abs(p.y) + 7) < radius && fits(p, width, 14))
      if (!label) continue
      ctx.fillText(star.name, label.x, label.y)
      blocked.push({ ...label, width, height: 14 })
    }
  }
  return targets
}
