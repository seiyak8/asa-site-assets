// リール台本（social/reels/YYYY-MM-DD.md の「## シーン」欄）から、
// 文字が動く縦型動画（1080×1920、30fps、MP4）と表紙画像を作る。声・写真は入れない。
//
// シーンの書き方：- 秒数 | 大きい文字（/ で改行） | 小さい文字
// 使い方：node social/make_reel.js 2026-12-15 [2026-12-17 ...]
// 出力：social/reels/YYYY-MM-DD.mp4 と social/reels/YYYY-MM-DD-cover.jpg
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = __dirname;
const FPS = 30;
const W = 1080, H = 1920;

function readScenes(date) {
  const file = path.join(ROOT, 'reels', `${date}.md`);
  const text = fs.readFileSync(file, 'utf8');
  const m = text.match(/## シーン\n([\s\S]*?)(\n## |$)/);
  if (!m) throw new Error(`${file} に「## シーン」欄がありません`);
  const scenes = m[1].split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('- '))
    .map((l) => {
      const [sec, big, small = ''] = l.slice(2).split('|').map((s) => s.trim());
      const dur = parseFloat(sec);
      if (!(dur > 0) || !big) throw new Error(`${file} のシーンの形が違います: ${l}`);
      return { dur, big: big.split('/').map((s) => s.trim()).filter(Boolean), small };
    });
  if (scenes.length < 2) throw new Error(`${file} のシーンが少なすぎます`);
  return scenes;
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function html(scenes) {
  const blocks = scenes.map((s, i) => {
    const maxChars = Math.max(...s.big.map((l) => [...l].length));
    const size = Math.min(132, Math.floor(900 / Math.max(maxChars, 1)));
    const last = i === scenes.length - 1;
    return `<section class="scene${last ? ' last' : ''}" id="s${i}">
      <h1 style="font-size:${size}px">${s.big.map((l) => `<span class="line">${esc(l)}</span>`).join('')}</h1>
      ${s.small ? `<p>${esc(s.small)}</p>` : ''}
      ${last ? '<div class="cta">申込フォームは約1分</div>' : ''}
    </section>`;
  }).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: ${W}px; height: ${H}px; background: #0B0F14; color: #fff; overflow: hidden; position: relative;
         font-family: "IPAPGothic", "IPAGothic", sans-serif; }
  .bar { position: absolute; left: 0; top: 0; width: 26px; height: 100%; background: #1BAFC9; }
  .ring { position: absolute; right: -260px; top: -200px; width: 760px; height: 760px;
          border: 110px solid rgba(27,175,201,.16); border-radius: 50%; }
  .ring2 { position: absolute; left: -300px; bottom: 180px; width: 620px; height: 620px;
           border: 80px solid rgba(255,107,53,.10); border-radius: 50%; }
  .top { position: absolute; left: 90px; top: 150px; font-size: 34px; letter-spacing: .12em; color: #1BAFC9; font-weight: bold; }
  .scene { position: absolute; left: 90px; right: 90px; top: 0; height: 100%; display: flex; flex-direction: column;
           justify-content: center; opacity: 0; }
  h1 { font-weight: bold; line-height: 1.3; letter-spacing: .02em; }
  .line { display: block; }
  p { margin-top: 56px; font-size: 50px; line-height: 1.55; color: #BFE9F2; }
  .cta { margin-top: 70px; align-self: flex-start; background: #FF6B35; font-size: 54px; font-weight: bold;
         padding: 22px 46px; border-radius: 999px; }
  .link { margin-top: 30px; font-size: 40px; color: #9AA4AE; }
  .foot { position: absolute; left: 90px; right: 90px; bottom: 170px; border-top: 3px solid #1BAFC9; padding-top: 34px;
          display: flex; justify-content: space-between; align-items: flex-end; }
  .brand { font-size: 40px; font-weight: bold; letter-spacing: .06em; }
  .brand small { display: block; font-size: 28px; color: #9AA4AE; font-weight: normal; margin-top: 8px; }
  .url { font-size: 34px; color: #1BAFC9; }
  .prog { position: absolute; left: 0; bottom: 0; height: 12px; background: #FF6B35; width: 0; }
  </style></head><body>
  <div class="bar"></div><div class="ring"></div><div class="ring2"></div>
  <div class="top">BANGKOK ｜ AGES 1–15</div>
  ${blocks}
  <div class="foot"><div class="brand">ADVANCE SPORTS ACADEMY<small>陸上 × マルチスポーツ｜バンコク</small></div><div class="url">asa-th.com</div></div>
  <div class="prog" id="prog"></div>
  <script>
  const durs = ${JSON.stringify(scenes.map((s) => s.dur))};
  const total = durs.reduce((a, b) => a + b, 0);
  const ease = (x) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);
  window.setTime = (t) => {
    let start = 0;
    durs.forEach((d, i) => {
      const el = document.getElementById('s' + i);
      const lt = t - start;
      const inside = lt >= 0 && lt < d;
      const fadeOut = i < durs.length - 1 ? ease((lt - (d - 0.25)) / 0.25) : 0;
      el.style.opacity = inside ? String(1 - fadeOut) : '0';
      if (inside) {
        el.querySelectorAll('.line').forEach((ln, k) => {
          const a = ease((lt - k * 0.12) / 0.4);
          ln.style.opacity = a; ln.style.transform = 'translateY(' + (60 * (1 - a)) + 'px)';
        });
        const p = el.querySelector('p');
        if (p) { const a = ease((lt - 0.35) / 0.4); p.style.opacity = a; p.style.transform = 'translateY(' + (30 * (1 - a)) + 'px)'; }
        el.querySelectorAll('.cta,.link').forEach((c) => {
          const a = ease((lt - 0.6) / 0.35); c.style.opacity = a; c.style.transform = 'scale(' + (0.9 + 0.1 * a) + ')';
        });
      }
      start += d;
    });
    document.getElementById('prog').style.width = (100 * Math.min(t / total, 1)) + '%';
  };
  </script></body></html>`;
}

(async () => {
  const dates = process.argv.slice(2);
  if (!dates.length) { console.error('使い方: node social/make_reel.js YYYY-MM-DD ...'); process.exit(1); }
  const browser = await chromium.launch();
  for (const date of dates) {
    // 1本ごとに新しいページで描く（同じページを使い回すと最後のシーンが消えることがあった）
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const scenes = readScenes(date);
    const total = scenes.reduce((a, s) => a + s.dur, 0);
    await page.setContent(html(scenes));
    await page.evaluate(() => document.fonts.ready);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-'));
    const frames = Math.round(total * FPS);
    for (let f = 0; f < frames; f++) {
      await page.evaluate((t) => window.setTime(t), f / FPS);
      await page.screenshot({ path: path.join(tmp, `f${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    }
    // 表紙：1シーン目が出そろった瞬間
    await page.evaluate((t) => window.setTime(t), Math.min(1.2, scenes[0].dur - 0.3));
    const cover = path.join(ROOT, 'reels', `${date}-cover.jpg`);
    await page.screenshot({ path: cover, type: 'jpeg', quality: 90 });
    const out = path.join(ROOT, 'reels', `${date}.mp4`);
    // Instagram が受け付ける形：H.264 / yuv420p / AAC（無音トラック）
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, 'f%05d.jpg'),
      '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-crf', '20', '-r', String(FPS),
      '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', out]);
    fs.rmSync(tmp, { recursive: true, force: true });
    await page.close();
    console.log(out, `${total}s`, cover);
  }
  await browser.close();
})();
