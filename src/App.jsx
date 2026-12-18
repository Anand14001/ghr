import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { drawCertificate, renderBlob, certificateFileName, safeFileName, loadTemplate } from './certificate.js'
import { cleanNames } from './parseNames.js'
import { Icon, ICONS } from './Icon.jsx'
const ImportModal = lazy(() => import('./ImportModal.jsx')) // loads the Excel parser only when needed

function download(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export default function App() {
  const [text, setText] = useState(() => new URLSearchParams(location.search).get('name') ?? '')
  const [index, setIndex] = useState(0)
  const [format, setFormat] = useState('png')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [notice, setNotice] = useState(null)
  const [importOpen, setImportOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const canvasRef = useRef(null)

  const names = useMemo(() => cleanNames(text.split('\n')), [text])
  const current = names[Math.min(index, names.length - 1)] ?? ''
  const previewName = current || 'Your Name'

  useEffect(() => { loadTemplate().then(() => setReady(true)).catch(() => setNotice({ type: 'error', msg: 'Could not load the certificate template.' })) }, [])
  useEffect(() => { if (index > names.length - 1) setIndex(Math.max(0, names.length - 1)) }, [names.length, index])
  useEffect(() => {
    if (!ready || !canvasRef.current) return
    let stale = false
    const t = setTimeout(() => { if (!stale) drawCertificate(canvasRef.current, previewName, 2).catch((e) => setNotice({ type: 'error', msg: 'Render failed: ' + e.message })) }, 60)
    return () => { stale = true; clearTimeout(t) }
  }, [previewName, ready])

  function addImported(list) {
    setText((prev) => [...cleanNames(prev.split('\n')), ...list].join('\n'))
    setImportOpen(false)
    setNotice({ type: 'ok', msg: `Added ${list.length} name${list.length === 1 ? '' : 's'} to the list.` })
  }

  async function downloadCurrent() {
    if (!current) return
    setBusy(true)
    try { download(await renderBlob(current, format), certificateFileName(current, format)) }
    finally { setBusy(false) }
  }

  async function downloadAll() {
    if (!names.length) return
    if (names.length === 1) return downloadCurrent()
    setBusy(true); setProgress(0); setNotice(null)
    try {
      const { default: JSZip } = await import('jszip')
      const zip = new JSZip()
      const used = new Map()
      for (let i = 0; i < names.length; i++) {
        const base = safeFileName(names[i])
        const n = (used.get(base.toLowerCase()) ?? 0) + 1
        used.set(base.toLowerCase(), n)
        zip.file(certificateFileName(names[i], format, n), await renderBlob(names[i], format))
        setProgress(Math.round(((i + 1) / names.length) * 100))
        await new Promise((r) => setTimeout(r, 0)) // keep UI responsive
      }
      download(await zip.generateAsync({ type: 'blob' }), 'certificates.zip')
      setNotice({ type: 'ok', msg: `Downloaded ${names.length} certificates in certificates.zip.` })
    } catch {
      setNotice({ type: 'error', msg: 'Something went wrong while generating. Try fewer names at once.' })
    } finally { setBusy(false) }
  }

  const multi = names.length > 1

  return (
    <div className="min-h-screen">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4 sm:px-6">
          <span className="grid size-9 place-items-center rounded-lg bg-brand-100 text-brand-700"><Icon d={ICONS.leaf} /></span>
          <div>
            <h1 className="text-base font-semibold leading-tight sm:text-lg">Certificate Generator</h1>
            <p className="text-xs text-stone-500 sm:text-sm">Green Heartfulness Run · Global Run Participation</p>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[380px_1fr] lg:items-start lg:py-8">
        {/* Controls */}
        <section className="space-y-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm lg:order-1">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="names" className="text-sm font-medium">Names</label>
              {names.length > 0 && (
                <button onClick={() => { setText(''); setNotice(null) }} className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-brand-500 rounded">
                  <Icon d={ICONS.clear} className="size-3.5" /> Clear all
                </button>
              )}
            </div>
            <textarea
              id="names"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={7}
              placeholder={'Type a name, or paste a list.\nOne name per line.'}
              className="w-full resize-y rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-3 text-[15px] leading-relaxed placeholder:text-stone-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-500/15"
            />
            <p className="mt-1.5 text-xs text-stone-500">{names.length ? `${names.length} certificate${names.length === 1 ? '' : 's'} ready` : 'Each line becomes one certificate.'}</p>
          </div>

          <div className="flex items-center gap-3 text-xs text-stone-400"><span className="h-px flex-1 bg-stone-200" />or<span className="h-px flex-1 bg-stone-200" /></div>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed border-stone-300 px-4 py-5 text-center transition hover:border-brand-500 hover:bg-brand-50/60 focus-visible:outline-2 focus-visible:outline-brand-500"
          >
            <Icon d={ICONS.upload} className="size-6 text-brand-600" />
            <span className="text-sm font-medium">Import CSV or Excel</span>
            <span className="text-xs text-stone-500">Download a template, fill it in, upload and review</span>
          </button>

          {notice && (
            <p role="status" className={`rounded-lg px-3 py-2 text-sm ${notice.type === 'ok' ? 'bg-brand-50 text-brand-700' : 'bg-red-50 text-red-700'}`}>{notice.msg}</p>
          )}

          <div>
            <span className="mb-1.5 block text-sm font-medium">Download as</span>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1" role="radiogroup" aria-label="File format">
              {[['png', 'PNG image'], ['pdf', 'PDF']].map(([v, label]) => (
                <button key={v} role="radio" aria-checked={format === v} onClick={() => setFormat(v)}
                  className={`rounded-lg py-2 text-sm font-medium transition ${format === v ? 'bg-white text-brand-700 shadow-sm' : 'text-stone-500 hover:text-stone-800'}`}>{label}</button>
              ))}
            </div>
          </div>

          <button
            onClick={downloadAll}
            disabled={!names.length || busy}
            className="relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-brand-600 px-4 py-3 text-[15px] font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:bg-stone-300"
          >
            {busy && multi && <span className="absolute inset-y-0 left-0 bg-white/20 transition-all" style={{ width: `${progress}%` }} />}
            <Icon d={ICONS.download} className="relative size-5" />
            <span className="relative">
              {busy ? (multi ? `Generating… ${progress}%` : 'Generating…') : multi ? `Download all ${names.length} (.zip)` : 'Download certificate'}
            </span>
          </button>
        </section>

        {/* Preview */}
        <section className="min-w-0 lg:order-2 lg:sticky lg:top-6">
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white p-2 shadow-sm sm:p-3">
            <canvas ref={canvasRef} className={`block h-auto w-full rounded-lg ${current ? '' : 'opacity-60'}`} style={{ aspectRatio: '989 / 738' }} aria-label={`Certificate preview for ${previewName}`} />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            {multi ? (
              <div className="flex items-center gap-2">
                <button onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} aria-label="Previous name" className="grid size-9 place-items-center rounded-lg border border-stone-300 bg-white hover:bg-stone-100 disabled:opacity-40"><Icon d={ICONS.left} /></button>
                <span className="min-w-28 text-center text-sm text-stone-600">{index + 1} of {names.length}</span>
                <button onClick={() => setIndex((i) => Math.min(names.length - 1, i + 1))} disabled={index >= names.length - 1} aria-label="Next name" className="grid size-9 place-items-center rounded-lg border border-stone-300 bg-white hover:bg-stone-100 disabled:opacity-40"><Icon d={ICONS.right} /></button>
              </div>
            ) : (
              <span className="text-sm text-stone-500">{current ? 'Live preview' : 'Preview · type a name to begin'}</span>
            )}
            {multi && (
              <button onClick={downloadCurrent} disabled={busy} className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium hover:bg-stone-100 disabled:opacity-50">
                Download this one only
              </button>
            )}
          </div>
        </section>
      </main>

      {importOpen && (
        <Suspense fallback={null}>
          <ImportModal onClose={() => setImportOpen(false)} onAdd={addImported} />
        </Suspense>
      )}

      <footer className="pb-8 text-center text-xs text-stone-400">Everything runs in your browser — no data is uploaded.</footer>
    </div>
  )
}
