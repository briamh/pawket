// Demo "photos" of paper receipts for a few seed entries, drawn as SVG so the
// mockup can show the receipt feature before anyone has taken a real photo.

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

function receiptSvg({ store, address, items, tax = 0, card, tilt = -3 }) {
  const subtotal = items.reduce((s, [, p]) => s + p, 0)
  const total = subtotal + tax
  const W = 300
  const lineH = 26
  const top = 150
  const rows = [
    ...items.map(([name, p]) => [name, p.toFixed(2)]),
    null,
    ['SUBTOTAL', subtotal.toFixed(2)],
    ...(tax ? [['TAX', tax.toFixed(2)]] : []),
    ['TOTAL', total.toFixed(2)],
  ]
  const H = top + rows.length * lineH + 130
  const text = rows
    .map((r, i) => {
      const y = top + i * lineH
      if (!r) return `<line x1="24" x2="${W - 24}" y1="${y - 8}" y2="${y - 8}" stroke="#9a9488" stroke-dasharray="5 4"/>`
      const bold = r[0] === 'TOTAL' ? ' font-weight="700" font-size="19"' : ''
      return `<text x="24" y="${y}"${bold}>${esc(r[0])}</text><text x="${W - 24}" y="${y}" text-anchor="end"${bold}>${r[1]}</text>`
    })
    .join('')
  // Zig-zag torn bottom edge.
  const teeth = Array.from({ length: 16 }, (_, i) => `${(i + 0.5) * (W / 16)},${H - 10} ${(i + 1) * (W / 16)},${H}`).join(' ')

  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 720 960">
  <defs>
    <linearGradient id="t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9a27c"/><stop offset="1" stop-color="#a87d57"/></linearGradient>
    <linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfaf6"/><stop offset="1" stop-color="#ece8df"/></linearGradient>
    <filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="6" dy="12" stdDeviation="12" flood-opacity="0.35"/></filter>
  </defs>
  <rect width="720" height="960" fill="url(#t)"/>
  <g stroke="#9c7350" stroke-opacity="0.35" fill="none">
    <path d="M0 140 C200 120 420 170 720 130"/><path d="M0 420 C260 400 460 450 720 410"/><path d="M0 760 C220 740 480 790 720 750"/>
  </g>
  <g transform="translate(${(720 - W * 1.5) / 2} ${(960 - H * 1.5) / 2}) scale(1.5) rotate(${tilt} ${W / 2} ${H / 2})" filter="url(#s)">
    <path d="M0 0 H${W} V${H - 10} L${teeth} L0 ${H - 10} Z" fill="url(#p)"/>
    <g font-family="Courier New, monospace" font-size="16" fill="#3a3834">
      <text x="${W / 2}" y="52" text-anchor="middle" font-size="24" font-weight="700">${esc(store)}</text>
      <text x="${W / 2}" y="78" text-anchor="middle" font-size="13" fill="#6d6960">${esc(address)}</text>
      <text x="${W / 2}" y="112" text-anchor="middle" font-size="13" fill="#6d6960">${esc(card)}</text>
      ${text}
      <text x="${W / 2}" y="${H - 70}" text-anchor="middle" font-size="13" fill="#6d6960">THANK YOU · COME AGAIN</text>
      <g fill="#3a3834">${Array.from({ length: 30 }, (_, i) => `<rect x="${60 + i * 6}" y="${H - 52}" width="${i % 3 ? 2 : 4}" height="22"/>`).join('')}</g>
    </g>
  </g>
</svg>`
}

const toDataUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

// Keyed by seed note; totals match the seed amounts in data.js.
export const SAMPLE_RECEIPTS = {
  'Ramen lunch': toDataUrl(
    receiptSvg({
      store: 'RAMEN HOUSE',
      address: '218 Maple St',
      card: 'CREDIT ····4417',
      items: [
        ['Tonkotsu Ramen', 12.5],
        ['Extra Egg', 1.5],
      ],
      tax: 0.8,
      tilt: -3,
    }),
  ),
  'Weekly groceries': toDataUrl(
    receiptSvg({
      store: 'CORNER MARKET',
      address: '75 Harbor Ave',
      card: 'DEBIT ····9023',
      items: [
        ['Bananas', 2.1],
        ['Oat Milk', 4.49],
        ['Eggs Dozen', 5.29],
        ['Sourdough', 6.99],
        ['Chicken Thighs', 11.48],
        ['Spinach', 3.99],
        ['Rice 5lb', 8.75],
        ['Apples', 6.3],
        ['Coffee Beans', 13.01],
      ],
      tilt: 2,
    }),
  ),
  Pharmacy: toDataUrl(
    receiptSvg({
      store: 'GOOD HEALTH RX',
      address: '9 Elm Plaza',
      card: 'DEBIT ····9023',
      items: [
        ['Allergy Relief', 14.99],
        ['Bandages', 5.49],
      ],
      tax: 1.52,
      tilt: -1.5,
    }),
  ),
}
