// 練習動画（クラスの映像）に字幕をのせて、縦型リール（1080×1920、30fps、MP4）を作る。
//
// 台本：social/reels/YYYY-MM-DD.md の「## シーン（映像）」欄
//   - 秒数 | クリップ名（拡張子なし） | 開始秒 | 大きい文字（/ で改行） | 小さい文字
// 映像：環境変数 FOOTAGE_DIR のフォルダにある クリップ名.MOV / .mp4（Drive「ASAクラス動画、画像」から取得）
//   ※ 元の映像はリポジトリに入れない（子どもが映っているため）。できあがったリールだけを扱う。
// 使い方：FOOTAGE_DIR=/path node social/make_footage_reel.js 2026-12-15 [...]
// 出力：FOOTAGE_DIR/out/YYYY-MM-DD.mp4 と YYYY-MM-DD-cover.jpg
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = __dirname;
const W = 1080, H = 1920, FPS = 30;
const FOOTAGE = process.env.FOOTAGE_DIR;
if (!FOOTAGE) { console.error('FOOTAGE_DIR を指定してください'); process.exit(1); }

function readScenes(date) {
  const file = path.join(ROOT, 'reels', `${date}.md`);
  const text = fs.readFileSync(file, 'utf8');
  const m = text.match(/## シーン（映像）\n([\s\S]*?)(\n## |$)/);
  if (!m) throw new Error(`${file} に「## シーン（映像）」欄がありません`);
  const meta = (k) => { const r = text.match(new RegExp('^' + k + ': *(.+)$', 'm')); return r ? r[1].trim() : ''; };
  const scenes = m[1].split('\n').map((l) => l.trim()).filter((l) => l.startsWith('- ')).map((l) => {
    const [sec, clip, start, big, small = ''] = l.slice(2).split('|').map((s) => s.trim());
    const dur = parseFloat(sec);
    if (!(dur > 0) || !clip || !big) throw new Error(`シーンの形が違います: ${l}`);
    return { dur, clip, start: parseFloat(start) || 0, big: big.split('/').map((s) => s.trim()).filter(Boolean), small };
  });
  // シリーズ: 1/3（左上のタグに出す）／次回: 木 19:00｜見出し（最後のシーンを次回予告にする。なければ申込の案内）
  return { scenes, series: meta('シリーズ'), next: meta('次回') };
}

function findClip(name) {
  for (const ext of ['.MOV', '.mov', '.mp4', '.MP4']) {
    const p = path.join(FOOTAGE, name + ext);
    if (fs.existsSync(p)) return p;
  }
  throw new Error(`映像が見つかりません: ${name}`);
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function captionHtml(s, last, info) {
  const next = last && info.next ? info.next.split('｜') : null;
  const maxChars = Math.max(...s.big.map((l) => [...l].length));
  const size = Math.min(104, Math.floor(920 / Math.max(maxChars, 1)));
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box; }
  html, body { width: ${W}px; height: ${H}px; background: transparent; overflow: hidden;
               font-family: "IPAPGothic", "IPAGothic", sans-serif; color: #fff; }
  .shade { position: absolute; left: 0; right: 0; bottom: 0; height: ${last ? 1920 : 1100}px;
           background: linear-gradient(to bottom, rgba(11,15,20,0) 0%, rgba(11,15,20,.55) 35%, rgba(11,15,20,.88) 100%); }
  .topshade { position: absolute; left: 0; right: 0; top: 0; height: 260px;
              background: linear-gradient(to bottom, rgba(11,15,20,.6), rgba(11,15,20,0)); }
  .tag { position: absolute; left: 70px; top: 110px; font-size: 32px; font-weight: bold; letter-spacing: .1em; }
  .tag b { color: #1BAFC9; }
  .ser { margin-left: 18px; background: #1BAFC9; color: #0B0F14; padding: 6px 18px; border-radius: 999px; }
  .nextl { display: inline-block; margin-top: 50px; background: #FF6B35; font-size: 40px; font-weight: bold; padding: 14px 34px; border-radius: 999px; }
  .nextt { margin-top: 22px; font-size: 58px; font-weight: bold; line-height: 1.3; }
  .box { position: absolute; left: 70px; right: 70px; bottom: ${last ? 560 : 330}px; }
  .bar { width: 120px; height: 10px; background: #FF6B35; border-radius: 5px; margin-bottom: 34px; }
  h1 { font-size: ${size}px; line-height: 1.28; font-weight: bold; text-shadow: 0 4px 18px rgba(0,0,0,.55); }
  h1 span { display: block; }
  p { margin-top: 30px; font-size: 44px; line-height: 1.5; color: #BFE9F2; text-shadow: 0 3px 12px rgba(0,0,0,.6); }
  .cta { display: inline-block; margin-top: 50px; background: #FF6B35; font-size: 52px; font-weight: bold;
         padding: 22px 46px; border-radius: 999px; }
  .link { margin-top: 26px; font-size: 38px; color: #DDE3E8; }
  .foot { position: absolute; left: 70px; right: 70px; bottom: 150px; display: flex; justify-content: space-between;
          align-items: flex-end; border-top: 3px solid #1BAFC9; padding-top: 26px; }
  .brand { font-size: 34px; font-weight: bold; letter-spacing: .06em; }
  .url { font-size: 32px; color: #1BAFC9; }
  </style></head><body>
  <div class="topshade"></div><div class="shade"></div>
  <div class="tag"><b>ASA</b>｜陸上 × マルチスポーツ｜バンコク${info.series ? `<span class="ser">${esc(info.series)}</span>` : ''}</div>
  <div class="box">
    <div class="bar"></div>
    <h1>${s.big.map((l) => `<span>${esc(l)}</span>`).join('')}</h1>
    ${s.small ? `<p>${esc(s.small)}</p>` : ''}
    ${next ? `<div class="nextl">次回 ${esc(next[0])}</div><div class="nextt">${esc(next[1] || '')}</div><div class="link">フォローして続きをチェック</div>`
      : last ? '<div class="cta">申込フォームは約1分</div><div class="link">プロフィールのリンク・LINEから</div>' : ''}
  </div>
  ${last ? '<div class="foot"><div class="brand">ADVANCE SPORTS ACADEMY</div><div class="url">asa-th.com</div></div>' : ''}
  </body></html>`;
}

(async () => {
  const dates = process.argv.slice(2);
  if (!dates.length) { console.error('使い方: FOOTAGE_DIR=... node social/make_footage_reel.js YYYY-MM-DD ...'); process.exit(1); }
  const outDir = path.join(FOOTAGE, 'out');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  for (const date of dates) {
    const info = readScenes(date);
    const scenes = info.scenes;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'freel-'));
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const segs = [];
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const last = i === scenes.length - 1;
      await page.setContent(captionHtml(s, last, info));
      await page.evaluate(() => document.fonts.ready);
      const png = path.join(tmp, `c${i}.png`);
      await page.screenshot({ path: png, omitBackground: true });
      const seg = path.join(tmp, `s${i}.mp4`);
      // 映像を縦 1080×1920 に切り抜き、字幕をフェードインで重ねる（足りない長さはループ）
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error',
        '-stream_loop', '-1', '-ss', String(s.start), '-i', findClip(s.clip), '-loop', '1', '-i', png,
        '-filter_complex',
        `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},setsar=1,format=yuv420p[v];` +
        `[1:v]format=rgba,fade=in:st=0:d=0.35:alpha=1[c];[v][c]overlay=0:0:shortest=1,format=yuv420p[o]`,
        '-map', '[o]', '-t', String(s.dur), '-an', '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', seg]);
      segs.push(seg);
      if (i === 0) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(Math.min(1, s.dur / 2)), '-i', seg,
        '-frames:v', '1', '-q:v', '3', path.join(outDir, `${date}-cover.jpg`)]);
    }
    await page.close();
    const list = path.join(tmp, 'list.txt');
    fs.writeFileSync(list, segs.map((s) => `file '${s}'`).join('\n'));
    const out = path.join(outDir, `${date}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list,
      '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
      '-c:v', 'libx264', '-crf', '28', '-maxrate', '1300k', '-bufsize', '2600k', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-r', String(FPS),
      '-c:a', 'aac', '-b:a', '96k', '-shortest', '-movflags', '+faststart', out]);
    fs.rmSync(tmp, { recursive: true, force: true });
    const total = scenes.reduce((a, s) => a + s.dur, 0);
    console.log(out, `${total}s`, `${(fs.statSync(out).size / 1e6).toFixed(1)}MB`);
  }
  await browser.close();
})();
