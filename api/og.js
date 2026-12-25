const { Resvg } = require('@resvg/resvg-js');
const { rest } = require('./_lib');

const fs = require('fs');
const os = require('os');
const path = require('path');

const FONT = 'https://cdn.jsdelivr.net/npm/@expo-google-fonts/ibm-plex-sans-arabic@0.4.2/';
let fontFiles = null;
async function loadFonts() {
  if (fontFiles) return fontFiles;
  const files = [];
  for (const n of ['400Regular/IBMPlexSansArabic_400Regular.ttf', '700Bold/IBMPlexSansArabic_700Bold.ttf']) {
    const f = path.join(os.tmpdir(), n.split('/')[1]);
    if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(await (await fetch(FONT + n)).arrayBuffer()));
    files.push(f);
  }
  fontFiles = files;
  return files;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mins = (t) => Math.max(1, Math.round((t || '').split(/\s+/).length / 180));
const toAr = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

function wrap(t, size, maxW, maxLines) {
  const words = String(t).trim().split(/\s+/);
  const lines = [];
  let cur = '';
  const w = (s) => s.length * size * 0.5;
  for (const x of words) {
    const n = cur ? cur + ' ' + x : x;
    if (w(n) > maxW && cur) { lines.push(cur); cur = x; } else cur = n;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…';
  }
  return lines;
}

module.exports = async (req, res) => {
  const u = new URL(req.url || '/', 'http://x');
  const id = u.searchParams.get('id');
  let site = 'المكتبة', where = '', title = 'مواد عربية للتعلّم', excerpt = '', foot = '';
  try {
    const cfg = await rest('site_settings?id=eq.1&select=name,tagline&limit=1');
    if (cfg[0]) { site = cfg[0].name || site; excerpt = cfg[0].tagline || ''; }
    if (id && /^[0-9a-f-]{36}$/i.test(id)) {
      const it = (await rest('items?id=eq.' + id + '&select=title,body,categories(name,sections(name))&limit=1'))[0];
      if (it) {
        title = it.title;
        excerpt = (it.body || '').replace(/\s+/g, ' ').trim();
        const c = it.categories;
        where = c ? (c.sections && c.sections.name ? c.sections.name + ' ، ' : '') + c.name : '';
        foot = toAr(mins(it.body)) + ' دقائق قراءة';
      }
    }
    const size = title.length > 70 ? 56 : title.length > 40 ? 68 : 76;
    const step = Math.round(size * 1.3);
    const X = 1136;
    let y = 215, body = '';
    for (const l of wrap(title, size, 1072, 3)) { body += `<text x="${X}" y="${y}" font-size="${size}" font-weight="700" fill="#fff" text-anchor="end" direction="rtl">${esc(l)}</text>`; y += step; }
    y += 10;
    for (const l of wrap(excerpt, 30, 1072, 2)) { body += `<text x="${X}" y="${y}" font-size="30" fill="#dbe6f3" text-anchor="end" direction="rtl">${esc(l)}</text>`; y += 46; }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#1D4E89"/>` +
      `<text x="${X}" y="110" font-size="36" font-weight="700" fill="#fff" text-anchor="end" direction="rtl">${esc(site + (where ? ' ، ' + where : ''))}</text>` +
      body + (foot ? `<text x="${X}" y="580" font-size="30" fill="#c7d7ea" text-anchor="end" direction="rtl">${esc(foot)}</text>` : '') + '</svg>';
    const png = new Resvg(svg, { font: { fontFiles: await loadFonts(), loadSystemFonts: false, defaultFontFamily: 'IBM Plex Sans Arabic' } }).render().asPng();
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    res.status(200).send(Buffer.from(png));
  } catch (e) {
    res.status(500).send('og error');
  }
};
