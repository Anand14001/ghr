// Certificate renderer: the supplied design is the template (public/template.png, 1600x1194,
// blank dotted line). The recipient name is drawn on top at the exact original position/size.
export const BASE_W = 1600
export const BASE_H = 1194
export const SCALE = 1 // export at the template's native 1600 x 1194

// Geometry measured from the supplied design (ink bounds of the original sample name)
const NAME_CENTER_X = 800 // page centre
const NAME_BASELINE_Y = 488 // sits just above the dotted line (y=496)
const NAME_REF_TEXT = 'Thanishka'
const NAME_REF_WIDTH = 228 // ink width (px) of the reference name at this size
const NAME_MAX_WIDTH = 820 // keeps clear of "Thank you" on the left of the dotted line
const NAME_COLOR = '#1c1c1c'
const FONT = '"Noto Serif"'

let templatePromise
export function loadTemplate() {
  templatePromise ??= (async () => {
    // Never let a slow font block rendering: wait at most 2.5s, then fall back to serif.
    await Promise.race([
      Promise.all([
        document.fonts.load(`italic 400 100px ${FONT}`, NAME_REF_TEXT),
        document.fonts.load(`italic 700 100px ${FONT}`, NAME_REF_TEXT),
        document.fonts.load(`italic 700 100px ${FONT}`, 'ĀāŞş'),
      ]).catch(() => {}),
      new Promise((r) => setTimeout(r, 2500)),
    ])
    const img = new Image()
    img.src = `${import.meta.env.BASE_URL}template.png`
    await img.decode()
    return img
  })()
  return templatePromise
}

const inkWidth = (m) => m.actualBoundingBoxLeft + m.actualBoundingBoxRight

function nameFontSize(ctx, name) {
  // size is calibrated on the original (regular) sample, then the name is drawn bold
  ctx.font = `italic 400 100px ${FONT}`
  const base = (NAME_REF_WIDTH / inkWidth(ctx.measureText(NAME_REF_TEXT))) * 100
  ctx.font = `italic 700 ${base}px ${FONT}`
  const w = inkWidth(ctx.measureText(name))
  return w > NAME_MAX_WIDTH ? base * (NAME_MAX_WIDTH / w) : base
}

export async function drawCertificate(canvas, name, scale = SCALE) {
  const img = await loadTemplate()
  canvas.width = BASE_W * scale
  canvas.height = BASE_H * scale
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const text = name.trim()
  if (!text) return
  ctx.save()
  ctx.scale(scale, scale)
  const size = nameFontSize(ctx, text)
  ctx.font = `italic 700 ${size}px ${FONT}, serif`
  ctx.fillStyle = NAME_COLOR
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  const m = ctx.measureText(text)
  // centre the visible ink (not the advance box) on the original name's centre
  ctx.fillText(text, NAME_CENTER_X - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, NAME_BASELINE_Y)
  ctx.restore()
}

const toBlob = (canvas, type, q) => new Promise((res) => canvas.toBlob(res, type, q))

export async function renderBlob(name, format) {
  const canvas = document.createElement('canvas')
  await drawCertificate(canvas, name)
  if (format === 'pdf') {
    const { jsPDF } = await import('jspdf')
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [BASE_W, BASE_H], compress: true })
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, BASE_W, BASE_H)
    return pdf.output('blob')
  }
  return toBlob(canvas, 'image/png')
}

export const safeFileName = (name) =>
  name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'certificate'

// e.g. "Asha Raman" -> "Asha-Raman-ghr-2026-certificate.png"; `n` > 1 disambiguates duplicate names
export const certificateFileName = (name, format, n = 1) =>
  `${safeFileName(name).replace(/\s+/g, '-')}${n > 1 ? `-${n}` : ''}-ghr-2026-certificate.${format}`
