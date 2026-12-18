# Certificate Generator

Static React + Tailwind app (Vite). Type names or import CSV/Excel, preview, and download certificates as PNG/PDF (ZIP for many). Runs fully in the browser — no backend.

## Develop
```
npm install
npm run dev
```

## Deploy to Vercel
**Option A – CLI (fastest)**
```
npx vercel --prod
```
Accept the defaults (Vercel detects Vite; settings come from `vercel.json`).

**Option B – GitHub**
Push this folder to a GitHub repo → vercel.com/new → import the repo → Deploy.

## Notes
- Certificate template: `public/template.png` (sample name removed). Name position/size constants are in `src/certificate.js`.
- Build output: `dist/` (any static host works).
