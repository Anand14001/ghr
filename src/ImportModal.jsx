import { useEffect, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { Icon, ICONS } from './Icon.jsx'
import { parseNamesFromFile } from './parseNames.js'

const SAMPLE = [['S.No', 'Name'], [1, 'Asha Raman'], [2, 'Ravi Kumar']]

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
const templateCsv = () => saveBlob(new Blob(['\ufeff' + SAMPLE.map((r) => r.join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), 'certificate-names-template.csv')
function templateXlsx() {
  const ws = XLSX.utils.aoa_to_sheet(SAMPLE)
  ws['!cols'] = [{ wch: 8 }, { wch: 36 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Names')
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  saveBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'certificate-names-template.xlsx')
}

export default function ImportModal({ onClose, onAdd }) {
  const [rows, setRows] = useState([]) // [{id, name}]
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef(null)
  const idRef = useRef(0)
  const listEnd = useRef(null)
  const mk = (name) => ({ id: ++idRef.current, name })

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  async function handleFile(file) {
    if (!file) return
    setError('')
    if (!/\.(csv|xlsx|xls)$/i.test(file.name)) return setError('Please choose a .csv, .xlsx or .xls file.')
    try {
      const list = await parseNamesFromFile(file)
      if (!list.length) throw new Error('empty')
      setRows(list.map(mk)); setFileName(file.name)
    } catch {
      setError('No names found. Use the template: names go in the “Name” column.')
    }
  }

  const update = (id, name) => setRows((r) => r.map((x) => (x.id === id ? { ...x, name } : x)))
  const remove = (id) => setRows((r) => r.filter((x) => x.id !== id))
  const add = () => { setRows((r) => [...r, mk('')]); setTimeout(() => listEnd.current?.scrollIntoView({ block: 'nearest' }), 0) }
  const valid = rows.map((r) => r.name.replace(/\s+/g, ' ').trim()).filter(Boolean)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="imp-title" className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <h2 id="imp-title" className="text-base font-semibold">Import names</h2>
          <button onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-lg text-stone-500 hover:bg-stone-100"><Icon d={ICONS.clear} /></button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <div>
            <p className="mb-2 text-sm font-medium"><span className="mr-1.5 inline-grid size-5 place-items-center rounded-full bg-brand-100 text-xs text-brand-700">1</span>Download a template</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={templateCsv} className="flex items-center justify-center gap-2 rounded-xl border border-stone-300 px-3 py-2.5 text-sm font-medium hover:bg-stone-50"><Icon d={ICONS.file} className="size-4 text-brand-600" />CSV template</button>
              <button onClick={templateXlsx} className="flex items-center justify-center gap-2 rounded-xl border border-stone-300 px-3 py-2.5 text-sm font-medium hover:bg-stone-50"><Icon d={ICONS.file} className="size-4 text-brand-600" />Excel template</button>
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium"><span className="mr-1.5 inline-grid size-5 place-items-center rounded-full bg-brand-100 text-xs text-brand-700">2</span>Upload your filled file</p>
            <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" hidden onChange={(e) => { handleFile(e.target.files[0]); e.target.value = '' }} />
            <button type="button" onClick={() => fileRef.current.click()}
              onDragOver={(e) => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]) }}
              className={`flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-4 text-sm transition ${dragging ? 'border-brand-500 bg-brand-50' : 'border-stone-300 hover:border-brand-500 hover:bg-brand-50/60'}`}>
              <Icon d={ICONS.upload} className="size-5 text-brand-600" />
              <span className="font-medium">{fileName ? `${fileName} · choose another` : 'Choose or drop a CSV / Excel file'}</span>
            </button>
            {error && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-medium"><span className="mr-1.5 inline-grid size-5 place-items-center rounded-full bg-brand-100 text-xs text-brand-700">3</span>Review &amp; edit {rows.length > 0 && <span className="font-normal text-stone-500">· {valid.length} name{valid.length === 1 ? '' : 's'}</span>}</p>
              <button onClick={add} className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"><Icon d={ICONS.plus} className="size-4" />Add row</button>
            </div>
            {rows.length === 0 ? (
              <p className="rounded-xl bg-stone-50 px-4 py-6 text-center text-sm text-stone-500">Uploaded names will appear here so you can fix typos, remove or add rows.</p>
            ) : (
              <ul className="max-h-72 divide-y divide-stone-100 overflow-y-auto rounded-xl border border-stone-200">
                {rows.map((r, i) => (
                  <li key={r.id} className="flex items-center gap-2 py-1 pl-3 pr-1.5">
                    <span className="w-7 shrink-0 text-xs tabular-nums text-stone-400">{i + 1}</span>
                    <input value={r.name} onChange={(e) => update(r.id, e.target.value)} aria-label={`Name ${i + 1}`} placeholder="Name"
                      className="min-w-0 flex-1 rounded-md bg-transparent px-2 py-2 text-[15px] focus:bg-stone-50 focus:outline-2 focus:outline-brand-500" />
                    <button onClick={() => remove(r.id)} aria-label={`Remove ${r.name || 'row'}`} className="grid size-8 shrink-0 place-items-center rounded-md text-stone-400 hover:bg-red-50 hover:text-red-600"><Icon d={ICONS.trash} className="size-4" /></button>
                  </li>
                ))}
                <li ref={listEnd} />
              </ul>
            )}
          </div>
        </div>

        <div className="flex gap-2 border-t border-stone-200 bg-stone-50 px-5 py-3">
          <button onClick={onClose} className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium hover:bg-stone-100">Cancel</button>
          <button onClick={() => onAdd(valid)} disabled={!valid.length}
            className="flex-1 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-stone-300">
            {valid.length ? `Add ${valid.length} name${valid.length === 1 ? '' : 's'} to list` : 'Add to list'}
          </button>
        </div>
      </div>
    </div>
  )
}
