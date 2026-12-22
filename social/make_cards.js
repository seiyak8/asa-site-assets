// 投稿ファイル（social/posts/YYYY-MM-DD.md）の「## カード」欄から、
// Instagram・Facebook 用の文字だけのカード画像（1080×1350 JPEG）を作る。
//
// 使い方：node social/make_cards.js 2026-12-14 [2026-12-16 ...]
// 出力：social/cards/YYYY-MM-DD.jpg
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = __dirname;

function readCard(date) {
  const file = path.join(ROOT, 'posts', `${date}.md`);
  const text = fs.readFileSync(file, 'utf8');
  const m = text.match(/## カード\n([\s\S]*?)(\n## |$)/);
  if (!m) throw new Error(`${file} に「## カード」欄がありません`);
  const get = (key) => {
    const r = m[1].match(new RegExp(`^${key}:\\s*(.*)$`, 'm'));
    return r ? r[1].trim() : '';
  };
  const card = { title: get('見出し'), sub: get('小見出し'), label: get('ラベル') };
  if (!card.title) throw new Error(`${file} の「見出し」が空です`);
  return card;
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function html({ title, sub, label }) {
  return `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1080px; height: 1350px; background: #0B0F14; color: #fff;
         font-family: "IPAPGothic", "IPAGothic", sans-serif; position: relative; overflow: hidden; }
  .bar { position: absolute; left: 0; top: 0; width: 24px; height: 100%; background: #1BAFC9; }
  .ring { position: absolute; right: -220px; top: -220px; width: 640px; height: 640px;
          border: 90px solid rgba(27,175,201,.18); border-radius: 50%; }
  .wrap { position: absolute; left: 110px; right: 110px; top: 300px; }
  .label { display: inline-block; background: #FF6B35; color: #fff; font-size: 38px; font-weight: bold;
           padding: 14px 30px; border-radius: 999px; letter-spacing: .04em; }
  h1 { margin-top: 64px; font-size: 96px; line-height: 1.32; font-weight: bold; letter-spacing: .02em; word-break: auto-phrase; }
  p { word-break: auto-phrase; margin-top: 48px; font-size: 46px; line-height: 1.6; color: #BFE9F2; }
  .foot { position: absolute; left: 110px; right: 110px; bottom: 96px; display: flex;
          justify-content: space-between; align-items: flex-end; border-top: 3px solid #1BAFC9; padding-top: 36px; }
  .brand { font-size: 40px; font-weight: bold; letter-spacing: .06em; }
  .brand small { display: block; font-size: 28px; color: #9AA4AE; font-weight: normal; margin-top: 8px; letter-spacing: .02em; }
  .url { font-size: 32px; color: #1BAFC9; }
  </style></head><body>
  <div class="bar"></div><div class="ring"></div>
  <div class="wrap">
    ${label ? `<span class="label">${esc(label)}</span>` : ''}
    <h1>${esc(title)}</h1>
    ${sub ? `<p>${esc(sub)}</p>` : ''}
  </div>
  <div class="foot">
    <div class="brand">ADVANCE SPORTS ACADEMY<small>陸上 × マルチスポーツ｜バンコク</small></div>
    <div class="url">asa-th.com</div>
  </div>
  </body></html>`;
}

(async () => {
  const dates = process.argv.slice(2);
  if (!dates.length) { console.error('使い方: node social/make_cards.js YYYY-MM-DD ...'); process.exit(1); }
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  fs.mkdirSync(path.join(ROOT, 'cards'), { recursive: true });
  for (const date of dates) {
    await page.setContent(html(readCard(date)));
    const out = path.join(ROOT, 'cards', `${date}.jpg`);
    await page.screenshot({ path: out, type: 'jpeg', quality: 90 });
    console.log(out);
  }
  await browser.close();
})();
