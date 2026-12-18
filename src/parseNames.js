
const HEADER_RE = /name|participant|student|runner|attendee/i
const SERIAL_RE = /^(s\.?\s?no\.?|sr\.?\s?no\.?|sl\.?\s?no\.?|#|id|serial.*|email.*|phone.*|mobile.*)$/i

// Read a .csv / .xlsx / .xls file and return a clean list of names.
export async function parseNamesFromFile(file) {
  const XLSX = await import('xlsx')
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array' })
  const sheet = wb.Sheets[wb.SheetNames[0]]
  if (!sheet) return []
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false, defval: '' })
  if (!rows.length) return []

  const first = rows[0].map((c) => String(c).trim())
  let col = first.findIndex((c) => HEADER_RE.test(c))
  let start = 0
  if (col >= 0) start = 1
  else {
    // header without "name"? skip it if the first row is all non-name labels like "S.No"
    col = first.findIndex((c) => c && !SERIAL_RE.test(c) && !/^\d+$/.test(c))
    if (col < 0) col = 0
    if (first.some((c) => SERIAL_RE.test(c))) start = 1
  }
  return cleanNames(rows.slice(start).map((r) => r[col]))
}

export function cleanNames(list) {
  return list
    .map((v) => String(v ?? '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}
