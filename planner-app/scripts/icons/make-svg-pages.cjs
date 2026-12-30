const fs = require('fs')
const path = require('path')

const outDir = __dirname
const renderDir = path.join(outDir, 'render')
fs.mkdirSync(renderDir, { recursive: true })

const wrapSvg = (inner, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" style="display:block">${defs}${inner}</svg>`

const variants = [
  {
    n: 1,
    title: 'Объёмный синий + мятная галочка',
    desc: 'Современный глубокий градиент, многослойный календарь и объёмный бейдж выполненной задачи.',
    bgColor: '#2743D6',
    bg: `
      <rect width="1024" height="1024" fill="url(#bgGrad1)"/>
      <rect width="1024" height="1024" fill="url(#bgGlow1)"/>
      <circle cx="860" cy="880" r="360" fill="#6A8CFF" opacity="0.14"/>
      <circle cx="140" cy="140" r="220" fill="#9DB8FF" opacity="0.10"/>
    `,
    defs: `
      <linearGradient id="bgGrad1" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#4668FF"/>
        <stop offset="0.55" stop-color="#2743D6"/>
        <stop offset="1" stop-color="#17257E"/>
      </linearGradient>
      <radialGradient id="bgGlow1" cx="0.25" cy="0.18" r="0.75">
        <stop offset="0" stop-color="#9BB5FF" stop-opacity="0.42"/>
        <stop offset="1" stop-color="#9BB5FF" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="bodyGrad1" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0" stop-color="#FFFFFF"/>
        <stop offset="1" stop-color="#E7EDFF"/>
      </linearGradient>
      <linearGradient id="headGrad1" x1="0" y1="0" x2="1" y2="0.3">
        <stop offset="0" stop-color="#2B55FF"/>
        <stop offset="1" stop-color="#5482FF"/>
      </linearGradient>
      <linearGradient id="tabGrad1" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#FFFFFF"/>
        <stop offset="1" stop-color="#C9D6FF"/>
      </linearGradient>
      <linearGradient id="badgeGrad1" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#45F2B5"/>
        <stop offset="1" stop-color="#0AB589"/>
      </linearGradient>
      <filter id="cardShadow1" x="-30%" y="-30%" width="160%" height="170%">
        <feDropShadow dx="0" dy="24" stdDeviation="26" flood-color="#0B1647" flood-opacity="0.34"/>
      </filter>
      <filter id="badgeShadow1" x="-40%" y="-40%" width="180%" height="180%">
        <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#0B1647" flood-opacity="0.28"/>
      </filter>
    `,
    fg: `
      <rect x="282" y="292" width="468" height="460" rx="88" fill="#18369F" opacity="0.85"/>
      <g filter="url(#cardShadow1)">
        <rect x="244" y="262" width="488" height="472" rx="88" fill="url(#bodyGrad1)"/>
      </g>
      <path d="M332 262 H644 A88 88 0 0 1 732 350 V408 H244 V350 A88 88 0 0 1 332 262 Z" fill="url(#headGrad1)"/>
      <rect x="346" y="218" width="46" height="96" rx="23" fill="url(#tabGrad1)"/>
      <rect x="632" y="218" width="46" height="96" rx="23" fill="url(#tabGrad1)"/>
      <rect x="306" y="456" width="42" height="42" rx="13" fill="#DCE6FF"/>
      <rect x="368" y="465" width="180" height="24" rx="12" fill="#CFDCFF"/>
      <rect x="306" y="530" width="42" height="42" rx="13" fill="#DCE6FF"/>
      <rect x="368" y="539" width="140" height="24" rx="12" fill="#CFDCFF"/>
      <g filter="url(#badgeShadow1)">
        <circle cx="664" cy="666" r="118" fill="url(#badgeGrad1)" stroke="#FFFFFF" stroke-width="18"/>
        <path d="M610 668 l36 36 l72 -76" fill="none" stroke="#FFFFFF" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    `,
  },
  {
    n: 2,
    title: 'Графит + неоновый лайм',
    desc: 'Строгий тёмный минимализм (как тёмная тема приложения), крупная геометрия, максимальный контраст.',
    bgColor: '#141821',
    bg: `
      <rect width="1024" height="1024" fill="url(#bgGrad2)"/>
    `,
    defs: `
      <radialGradient id="bgGrad2" cx="0.5" cy="0.45" r="0.75">
        <stop offset="0" stop-color="#232C3E"/>
        <stop offset="1" stop-color="#11151D"/>
      </radialGradient>
      <filter id="neonGlow2" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="20"/>
      </filter>
      <filter id="frameShadow2" x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#000000" flood-opacity="0.35"/>
      </filter>
    `,
    fg: `
      <g filter="url(#frameShadow2)">
        <rect x="252" y="296" width="520" height="464" rx="84" fill="#161C28" stroke="#F4F6FB" stroke-width="40"/>
      </g>
      <line x1="264" y1="416" x2="760" y2="416" stroke="#F4F6FB" stroke-width="32"/>
      <line x1="376" y1="236" x2="376" y2="338" stroke="#F4F6FB" stroke-width="42" stroke-linecap="round"/>
      <line x1="648" y1="236" x2="648" y2="338" stroke="#F4F6FB" stroke-width="42" stroke-linecap="round"/>
      <path d="M374 570 l78 78 l196 -198" fill="none" stroke="#C6F542" stroke-width="68" stroke-linecap="round" stroke-linejoin="round" opacity="0.35" filter="url(#neonGlow2)"/>
      <path d="M374 570 l78 78 l196 -198" fill="none" stroke="#C6F542" stroke-width="62" stroke-linecap="round" stroke-linejoin="round"/>
    `,
  },
  {
    n: 3,
    title: 'Тёплый крем + терракота',
    desc: 'Мягкая скандинавская палитра: кремовый фон, тёплый терракотовый календарь, шалфейная галочка и солнышко.',
    bgColor: '#F6EFE2',
    bg: `
      <rect width="1024" height="1024" fill="#F6EFE2"/>
      <rect width="1024" height="1024" fill="url(#bgGrad3)"/>
    `,
    defs: `
      <radialGradient id="bgGrad3" cx="0.3" cy="0.25" r="0.85">
        <stop offset="0" stop-color="#FFFBF2"/>
        <stop offset="1" stop-color="#F1E7D5"/>
      </radialGradient>
      <linearGradient id="cardGrad3" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0" stop-color="#EB8268"/>
        <stop offset="1" stop-color="#D65A43"/>
      </linearGradient>
      <filter id="cardShadow3" x="-30%" y="-30%" width="160%" height="170%">
        <feDropShadow dx="0" dy="24" stdDeviation="26" flood-color="#8C3A25" flood-opacity="0.24"/>
      </filter>
    `,
    fg: `
      <g filter="url(#cardShadow3)">
        <rect x="264" y="276" width="496" height="476" rx="92" fill="url(#cardGrad3)"/>
      </g>
      <rect x="368" y="224" width="52" height="104" rx="26" fill="#B94934"/>
      <rect x="604" y="224" width="52" height="104" rx="26" fill="#B94934"/>
      <rect x="314" y="410" width="396" height="292" rx="44" fill="#FFFDF8"/>
      <path d="M366 552 l50 50 l108 -108" fill="none" stroke="#5A8F64" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="630" cy="482" r="26" fill="#F4B942"/>
      <rect x="606" y="548" width="48" height="18" rx="9" fill="#F6D7CE"/>
      <rect x="594" y="582" width="60" height="18" rx="9" fill="#F6D7CE"/>
    `,
  },
  {
    n: 4,
    title: 'Монограмма «П» + золотая галочка',
    desc: 'Фирменная буква «П» от слова «Планер» на сочном бирюзово-синем градиенте с акцентным бейджем.',
    bgColor: '#1585C7',
    bg: `
      <rect width="1024" height="1024" fill="url(#bgGrad4)"/>
    `,
    defs: `
      <linearGradient id="bgGrad4" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#0EA5A4"/>
        <stop offset="0.55" stop-color="#1D7BD8"/>
        <stop offset="1" stop-color="#2548E8"/>
      </linearGradient>
      <linearGradient id="goldGrad4" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FDE047"/>
        <stop offset="1" stop-color="#F59E0B"/>
      </linearGradient>
      <filter id="monoShadow4" x="-30%" y="-30%" width="160%" height="170%">
        <feDropShadow dx="0" dy="22" stdDeviation="24" flood-color="#08345E" flood-opacity="0.32"/>
      </filter>
    `,
    fg: `
      <path d="M280 752 Q280 772 300 772 H392 Q412 772 412 752 V382 H612 V752 Q612 772 632 772 H724 Q744 772 744 752 V292 Q744 264 716 264 H308 Q280 264 280 292 Z"
        fill="#FFFFFF" filter="url(#monoShadow4)"/>
      <circle cx="668" cy="684" r="104" fill="url(#goldGrad4)" stroke="#FFFFFF" stroke-width="14" filter="url(#monoShadow4)"/>
      <path d="M622 688 l30 30 l64 -68" fill="none" stroke="#0F3D5C" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/>
    `,
  },
]

const htmlPage = (svg, transparent) => `<!doctype html>
<html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;width:1024px;height:1024px;overflow:hidden;background:${transparent ? 'transparent' : '#000'};}
</style></head><body>${svg}</body></html>`

for (const v of variants) {
  const fullInner = v.bg + '\n' + v.fg
  fs.writeFileSync(path.join(outDir, `icon-${v.n}.svg`), wrapSvg(fullInner, v.defs), 'utf8')
  fs.writeFileSync(path.join(renderDir, `full-${v.n}.html`), htmlPage(wrapSvg(fullInner, v.defs), false), 'utf8')
  fs.writeFileSync(path.join(renderDir, `bg-${v.n}.html`), htmlPage(wrapSvg(v.bg, v.defs), false), 'utf8')
  fs.writeFileSync(path.join(renderDir, `fg-${v.n}.html`), htmlPage(wrapSvg(v.fg, v.defs), true), 'utf8')
}
fs.writeFileSync(path.join(outDir, 'variants-meta.json'), JSON.stringify(variants.map(({ n, title, desc, bgColor }) => ({ n, title, desc, bgColor })), null, 2), 'utf8')
console.log('Wrote SVG and HTML render pages for', variants.length, 'variants')
