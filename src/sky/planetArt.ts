import type { SkyPoint } from '../astro/sky.ts'

export const colors = {
  sun: '#ffd171', moon: '#edeeee', mercury: '#cfbbb0', venus: '#ffdda2', earth: '#56ccff',
  mars: '#ff906a', jupiter: '#ffba82', saturn: '#edcf98', rahu: '#a7a2ff', ketu: '#f3a8c4', ascendant: '#78ebcd',
}

const textures = new Map<string, ImageData>()

export async function loadPlanets() {
  await Promise.all(['sun', 'moon', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn'].map(async id => {
    if (textures.has(id)) return
    const image = new Image()
    image.src = import.meta.env.BASE_URL + 'sky/' + id + '.jpg'
    try {
      await image.decode()
      const surface = document.createElement('canvas')
      surface.width = 512
      surface.height = 256
      const ctx = surface.getContext('2d')!
      ctx.drawImage(image, 0, 0, 512, 256)
      textures.set(id, ctx.getImageData(0, 0, 512, 256))
    } catch {
      // A solid sphere still marks the position if the texture is unavailable.
    }
  }))
}

export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, size)
  light.addColorStop(0, color)
  light.addColorStop(1, 'transparent')
  ctx.fillStyle = light
  ctx.fillRect(x - size, y - size, 2 * size, 2 * size)
}

export function space(ctx: CanvasRenderingContext2D, width: number, height: number) {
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

const sprite = document.createElement('canvas')
const surface = sprite.getContext('2d')!
sprite.width = sprite.height = 96
const pixels = surface.createImageData(96, 96)

// Orthographic sphere normals give both the texture coordinates and the lighting.
function sphere(ctx: CanvasRenderingContext2D, id: SkyPoint, radius: number, light: number[], yaw: number, tilt: number) {
  const map = textures.get(id)
  if (!map) {
    ctx.fillStyle = colors[id]
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.fill()
    return
  }
  const size = Math.min(96, Math.ceil(radius * 4))
  const sin = Math.sin(tilt)
  const cos = Math.cos(tilt)
  for (let row = 0; row < size; row++) {
    const y = (row + 0.5) * 2 / size - 1
    for (let column = 0; column < size; column++) {
      const x = (column + 0.5) * 2 / size - 1
      const index = (row * pixels.width + column) * 4
      const z2 = 1 - x * x - y * y
      if (z2 < 0) {
        pixels.data[index + 3] = 0
        continue
      }
      const z = Math.sqrt(z2)
      const longitude = Math.atan2(-y * cos + z * sin, x) - yaw
      const latitude = Math.asin(y * sin + z * cos)
      const u = Math.floor((1.5 + longitude / (2 * Math.PI)) * map.width) & (map.width - 1)
      const v = Math.min(map.height - 1, Math.floor((0.5 - latitude / Math.PI) * map.height))
      const source = (v * map.width + u) * 4
      const brightness = id === 'sun' ? 1.38 : 0.53 + 0.8 * Math.max(0, x * light[0] + y * light[1] + z * light[2])
      for (let channel = 0; channel < 3; channel++) {
        pixels.data[index + channel] = map.data[source + channel] * brightness + (1 - z) ** 3 * 42
      }
      pixels.data[index + 3] = Math.min(255, z2 * size * 110)
    }
  }
  surface.clearRect(0, 0, size + 1, size + 1)
  surface.putImageData(pixels, 0, 0, 0, 0, size, size)
  ctx.drawImage(sprite, 0, 0, size, size, -radius, -radius, 2 * radius, 2 * radius)
}

export function drawBody(ctx: CanvasRenderingContext2D, id: SkyPoint, x: number, y: number, radius: number,
  light = [-0.5, -0.5, 0.7], yaw = 0, tilt = 1.35) {
  ctx.save()
  ctx.translate(x, y)
  if (id === 'sun' || id === 'earth') {
    glow(ctx, 0, 0, radius * 2.4, id === 'sun' ? '#ff9900e0' : '#1e95ff88')
    if (id === 'sun') glow(ctx, 0, 0, radius * 4.7, '#ff88234a')
  }
  if (id === 'ascendant' || id === 'rahu' || id === 'ketu') {
    ctx.fillStyle = colors[id]
    ctx.font = 'bold ' + radius * 2.5 + 'px "Segoe UI Symbol", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText({ ascendant: '↑', rahu: '☊', ketu: '☋' }[id], 0, 0)
  } else {
    const rings = (start: number) => {
      for (let band = 0; band < 3; band++) {
        ctx.beginPath()
        ctx.ellipse(0, 0, radius * (1.3 + band * 0.23), radius * (0.38 + band * 0.065), -0.35, start, start + Math.PI)
        ctx.strokeStyle = ['#c4ad8b99', '#ffdfadc9', '#d7c8b2aa'][band]
        ctx.lineWidth = Math.max(1, radius * 0.12)
        ctx.stroke()
      }
    }
    if (id === 'saturn') rings(Math.PI)
    sphere(ctx, id, radius, light, yaw, tilt)
    if (id === 'saturn') rings(0)
  }
  ctx.restore()
}
