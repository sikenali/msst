/**
 * 号码标签 —— 用 CanvasTexture 生成精灵(Sprite)，避免依赖外部字体/模型。
 * 在深色球体上方悬浮显示 01..33 或说明文字。
 */
import {
  CanvasTexture,
  LinearFilter,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
} from 'three'

const FONT = '"JetBrains Mono", "Noto Sans SC", monospace'

export interface LabelOptions {
  size?: number
  color?: string
  bg?: string
  bold?: boolean
}

/** 生成一个带文字的 Sprite（贴图自适应尺寸，宽高比约 2:1） */
export function makeTextSprite(
  text: string,
  { size = 128, color = '#e8e6e3', bg = 'rgba(0,0,0,0)', bold = false }: LabelOptions = {},
): Sprite {
  const pad = 8
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.font = `${bold ? '700' : '500'} ${size}px ${FONT}`
  const metrics = ctx.measureText(text)
  const w = Math.ceil(metrics.width) + pad * 2
  const h = Math.ceil(size * 1.3) + pad * 2
  canvas.width = w
  canvas.height = h
  const c2 = canvas.getContext('2d')!
  c2.font = `${bold ? '700' : '500'} ${size}px ${FONT}`
  c2.textAlign = 'center'
  c2.textBaseline = 'middle'
  if (bg !== 'rgba(0,0,0,0)' && bg) {
    c2.fillStyle = bg
    c2.fillRect(0, 0, w, h)
  }
  c2.fillStyle = color
  c2.fillText(text, w / 2, h / 2 + size * 0.05)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.minFilter = LinearFilter
  texture.generateMipmaps = false

  const material = new SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
  const sprite = new Sprite(material)
  const scale = 0.01
  sprite.scale.set(w * scale, h * scale, 1)
  return sprite
}

/** 两位补零 */
export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}
