// 週のシリーズ用リール（1080×1920、30fps、約15秒）を作る。
// 構成は過去の「エンジョイエリート」リールと同じ：短いカット4つ前後 → 最後にカード（次回予告 または 体験レッスン案内）。
//   各カット：小さいラベル → 白い1行 → 紺の斜めバーに大きい文字（*で囲んだ語を黄色）→ 英語の小さい字幕。0.5秒で順に出てくる。
//
// 台本：social/reels/YYYY-MM-DD.md の「## シーン（映像）」欄
//   - 秒数 | クリップ名 | 開始秒 | ラベル(英字) | 上の行 | 大きい行（*強調*） | 英語
//   「## カード」欄（key: value）
//     種類: 次回 または 申込
//     上: 小さい1行 / 枠: 黄色い枠の文字 / 見出し: 大きい文字（/ で改行・*強調*）/ ピル: A｜B｜C / ボタン: 黄色いボタン / 英語: ボタン下の英語
//     写真: クリップ名@秒（カード上の写真）
// 映像：FOOTAGE_DIR のクリップ（顔出しNGの子をぼかした後のもの）。元映像・完成リールはリポジトリに入れない。
// 字体：FONT_DIR に @fontsource/noto-sans-jp のパッケージ（無ければ IPA Pゴシック）。
// 使い方：FOOTAGE_DIR=... FONT_DIR=... node social/make_series_reel.js 2026-12-15 [...]
// 出力：FOOTAGE_DIR/out/YYYY-MM-DD.mp4 と YYYY-MM-DD-cover.jpg
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = __dirname;
const W = 1080, H = 1920, FPS = 30;
const FOOTAGE = process.env.FOOTAGE_DIR;
const FONT_DIR = process.env.FONT_DIR || '';
if (!FOOTAGE) { console.error('FOOTAGE_DIR を指定してください'); process.exit(1); }
const NAVY = '#1C2454', YEL = '#FFD21F';
const IN_FRAMES = 18;      // カットの文字が出そろうまで（0.6秒）
const CARD_SEC = 4.5;

function read(date) {
  const text = fs.readFileSync(path.join(ROOT, 'reels', `${date}.md`), 'utf8');
  const sec = (name) => { const m = text.match(new RegExp(`## ${name}\\n([\\s\\S]*?)(\\n## |$)`)); return m ? m[1] : ''; };
  const scenes = sec('シーン（映像）').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('- ')).map((l) => {
    const [d, clip, start, label, top, big, en = ''] = l.slice(2).split('|').map((s) => s.trim());
    if (!(parseFloat(d) > 0) || !clip || !big) throw new Error(`シーンの形が違います: ${l}`);
    return { dur: parseFloat(d), clip, start: parseFloat(start) || 0, label, top, big, en };
  });
  const card = {};
  sec('カード').split('\n').forEach((l) => { const m = l.match(/^([^:：]+)[:：]\s*(.*)$/); if (m) card[m[1].trim()] = m[2].trim(); });
  if (!card['種類']) throw new Error(`${date}.md に「## カード」欄がありません`);
  return { scenes, card };
}

function findClip(name) {
  for (const ext of ['.mp4', '.MP4', '.MOV', '.mov']) { const p = path.join(FOOTAGE, name + ext); if (fs.existsSync(p)) return p; }
  throw new Error(`映像が見つかりません: ${name}`);
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hl = (s) => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');
const plainLen = (s) => [...s.replace(/\*/g, '')].length;

function fontCss() {
  const css = [];
  for (const w of [700, 900]) {
    const f = path.join(FONT_DIR, `${w}.css`);
    if (FONT_DIR && fs.existsSync(f)) css.push(fs.readFileSync(f, 'utf8').replace(/url\(\.\/files\//g, `url(file://${FONT_DIR}/files/`));
  }
  return css.join('\n');
}
const FONT = '"Noto Sans JP", "IPAPGothic", sans-serif';

const base = () => `* { margin: 0; box-sizing: border-box; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; font-family: ${FONT}; color: #fff; }
  em { font-style: normal; color: ${YEL}; }
  .anim, .anim * { animation-play-state: paused !important; }`;

function sceneHtml(s) {
  const bigSize = Math.min(118, Math.floor(860 / Math.max(plainLen(s.big), 1)));
  const topSize = Math.min(66, Math.floor(900 / Math.max(plainLen(s.top), 1)));
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${fontCss()}
  ${base()}
  html, body { background: transparent; }
  .wrap { position: absolute; left: 0; right: 0; top: 1060px; display: flex; flex-direction: column; align-items: center; }
  .label { display: inline-flex; align-items: center; gap: 12px; background: rgba(28,36,84,.92); padding: 8px 22px 8px 16px;
           border-radius: 8px; font: italic 900 30px/1 ${FONT}; letter-spacing: .06em; animation: pop .25s ease-out both; }
  .label i { width: 10px; height: 26px; background: ${YEL}; border-radius: 3px; display: block; }
  .top { margin-top: 22px; font-weight: 900; font-size: ${topSize}px; line-height: 1.2;
         text-shadow: 0 0 6px rgba(0,0,0,.9), 0 4px 14px rgba(0,0,0,.6); -webkit-text-stroke: 2px rgba(10,14,40,.85); paint-order: stroke fill;
         animation: up .3s .08s ease-out both; }
  .bar { margin-top: 16px; position: relative; padding: 14px 54px 20px; animation: wipe .32s .16s ease-out both; }
  .bar::before { content: ''; position: absolute; inset: 0; background: ${NAVY}; transform: skewX(-12deg); border-radius: 6px;
                 box-shadow: 0 10px 30px rgba(0,0,0,.35); }
  .big { position: relative; font-weight: 900; font-size: ${bigSize}px; line-height: 1.15; white-space: nowrap; animation: wipe .3s .24s ease-out both; }
  .en { margin-top: 18px; font-weight: 700; font-size: 34px; text-shadow: 0 0 6px rgba(0,0,0,.9), 0 3px 10px rgba(0,0,0,.7); animation: fade .3s .3s ease-out both; }
  @keyframes pop { from { transform: scale(.6); opacity: 0 } to { transform: scale(1); opacity: 1 } }
  @keyframes up { from { transform: translateY(30px); opacity: 0 } to { transform: none; opacity: 1 } }
  @keyframes wipe { from { clip-path: inset(0 100% 0 0) } to { clip-path: inset(0 0 0 0) } }
  @keyframes fade { from { opacity: 0 } to { opacity: 1 } }
  </style></head><body class="anim"><div class="wrap">
    ${s.label ? `<div class="label"><i></i>${esc(s.label)}</div>` : ''}
    ${s.top ? `<div class="top">${hl(s.top)}</div>` : ''}
    <div class="bar"><div class="big">${hl(s.big)}</div></div>
    ${s.en ? `<div class="en">${esc(s.en)}</div>` : ''}
  </div></body></html>`;
}

function cardHtml(c, photo) {
  const lines = (c['見出し'] || '').split('/').map((s) => s.trim()).filter(Boolean);
  const hSize = Math.min(120, Math.floor(880 / Math.max(...lines.map(plainLen), 1)));
  const pills = (c['ピル'] || '').split('｜').map((s) => s.trim()).filter(Boolean);
  let conf = '';
  for (let i = 0; i < 46; i++) {
    const x = (i * 211) % 1040, d = 1.6 + (i % 7) * 0.35, delay = -((i * 0.37) % 3), r = (i * 47) % 180;
    const col = i % 3 ? YEL : '#fff', w = i % 2 ? 10 : 16, h = i % 2 ? 34 : 14;
    conf += `<b style="left:${x}px;width:${w}px;height:${h}px;background:${col};animation-duration:${d}s;animation-delay:${delay}s;--r:${r}deg"></b>`;
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${fontCss()}
  ${base()}
  body { background: ${NAVY} repeating-linear-gradient(135deg, rgba(255,255,255,.045) 0 60px, transparent 60px 120px); }
  .conf b { position: absolute; top: -60px; display: block; border-radius: 2px; animation: fall linear infinite; }
  @keyframes fall { from { transform: translateY(0) rotate(var(--r)) } to { transform: translateY(2050px) rotate(calc(var(--r) + 540deg)) } }
  .col { position: absolute; left: 0; right: 0; top: 170px; display: flex; flex-direction: column; align-items: center; }
  .photo { width: 600px; background: #fff; padding: 22px 22px 18px; transform: rotate(-4deg); box-shadow: 0 20px 50px rgba(0,0,0,.45);
           animation: drop .45s cubic-bezier(.2,1.4,.4,1) both; }
  .photo img { width: 556px; height: 600px; object-fit: cover; display: block; }
  .photo div { color: #222; font: 900 26px/1 ${FONT}; letter-spacing: .08em; text-align: center; margin-top: 16px; }
  .over { margin-top: 56px; font-weight: 700; font-size: 38px; animation: fade .3s .35s both; }
  .frame { margin-top: 22px; font-weight: 900; font-size: 48px; animation: fade .3s .45s both; }
  .box { margin-top: 14px; position: relative; padding: 10px 60px 18px; animation: wipe .35s .55s ease-out both; }
  .box::before { content: ''; position: absolute; inset: 0; background: ${YEL}; transform: skewX(-12deg); border-radius: 8px; }
  .box h1 { position: relative; color: ${NAVY}; font-weight: 900; font-size: ${hSize}px; line-height: 1.15; text-align: center; white-space: nowrap; }
  .box h1 em { color: #E5342B; }
  .pills { display: flex; gap: 14px; margin-top: 30px; animation: fade .3s .8s both; }
  .pills span { border: 3px solid #fff; border-radius: 999px; padding: 8px 24px; font-weight: 900; font-size: 32px; }
  .btn { margin-top: 40px; background: ${YEL}; color: ${NAVY}; font-weight: 900; font-size: 54px; padding: 20px 64px; border-radius: 999px;
         box-shadow: 0 8px 0 #C9A300; animation: pop .35s .95s both, pulse 1.2s 1.5s ease-in-out infinite; }
  .en { margin-top: 26px; font-weight: 700; font-size: 34px; animation: fade .3s 1.05s both; }
  .brand { margin-top: 34px; background: #fff; color: ${NAVY}; font-weight: 900; font-size: 30px; letter-spacing: .12em; padding: 8px 26px;
           animation: fade .3s 1.1s both; }
  @keyframes drop { from { transform: translateY(-260px) rotate(-14deg); opacity: 0 } to { transform: rotate(-4deg); opacity: 1 } }
  @keyframes wipe { from { clip-path: inset(0 100% 0 0) } to { clip-path: inset(0 0 0 0) } }
  @keyframes fade { from { opacity: 0 } to { opacity: 1 } }
  @keyframes pop { from { transform: scale(.5); opacity: 0 } to { transform: scale(1); opacity: 1 } }
  @keyframes pulse { 50% { transform: scale(1.05) } }
  </style></head><body class="anim"><div class="conf">${conf}</div><div class="col">
    <div class="photo"><img src="file://${photo}"><div>ATHLETICS × MULTI-SPORTS</div></div>
    ${c['上'] ? `<div class="over">${hl(c['上'])}</div>` : ''}
    ${c['枠'] ? `<div class="frame">${hl(c['枠'])}</div>` : ''}
    <div class="box"><h1>${lines.map(hl).join('<br>')}</h1></div>
    ${pills.length ? `<div class="pills">${pills.map((p) => `<span>${esc(p)}</span>`).join('')}</div>` : ''}
    ${c['ボタン'] ? `<div class="btn">${esc(c['ボタン'])}</div>` : ''}
    ${c['英語'] ? `<div class="en">${esc(c['英語'])}</div>` : ''}
    <div class="brand">ADVANCE SPORTS ACADEMY</div>
  </div></body></html>`;
}

async function frames(page, html, dir, n, tmp) {
  const f = path.join(tmp, `p${Math.random().toString(36).slice(2)}.html`);
  fs.writeFileSync(f, html);
  await page.goto('file://' + f);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
  fs.mkdirSync(dir, { recursive: true });
  for (let k = 0; k < n; k++) {
    const t = (k / FPS) * 1000;
    await page.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; }), t);
    await page.screenshot({ path: path.join(dir, `${String(k).padStart(4, '0')}.png`), omitBackground: true });
  }
}

const enc = ['-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', String(FPS)];

(async () => {
  const dates = process.argv.slice(2);
  if (!dates.length) { console.error('使い方: FOOTAGE_DIR=... node social/make_series_reel.js YYYY-MM-DD ...'); process.exit(1); }
  const outDir = path.join(FOOTAGE, 'out');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  for (const date of dates) {
    const { scenes, card } = read(date);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sreel-'));
    const segs = [];
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const dir = path.join(tmp, `c${i}`);
      await frames(page, sceneHtml(s), dir, IN_FRAMES, tmp);
      const seg = path.join(tmp, `s${i}.mp4`);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error',
        '-stream_loop', '-1', '-ss', String(s.start), '-i', findClip(s.clip),
        '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'),
        '-filter_complex',
        `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},setsar=1,format=yuv420p[v];` +
        `[1:v]format=rgba,tpad=stop_mode=clone:stop_duration=60[c];[v][c]overlay=0:0,format=yuv420p[o]`,
        '-map', '[o]', '-t', String(s.dur), '-an', ...enc, seg]);
      segs.push(seg);
      if (i === 0) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(Math.min(1.2, s.dur - 0.1)), '-i', seg,
        '-frames:v', '1', '-q:v', '3', path.join(outDir, `${date}-cover.jpg`)]);
    }
    // カード：写真は台本の「写真: クリップ@秒」から
    const [pc, pt] = (card['写真'] || `${scenes[0].clip}@${scenes[0].start + 0.5}`).split('@');
    const photo = path.join(tmp, 'photo.jpg');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(parseFloat(pt) || 0), '-i', findClip(pc), '-frames:v', '1', '-q:v', '2', photo]);
    const cdir = path.join(tmp, 'card');
    await frames(page, cardHtml(card, photo), cdir, Math.round(CARD_SEC * FPS), tmp);
    const cseg = path.join(tmp, 'card.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(cdir, '%04d.png'), '-an', ...enc, cseg]);
    segs.push(cseg);

    const list = path.join(tmp, 'list.txt');
    fs.writeFileSync(list, segs.map((s) => `file '${s}'`).join('\n'));
    const out = path.join(outDir, `${date}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list,
      '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
      '-c:v', 'libx264', '-crf', '28', '-maxrate', '1300k', '-bufsize', '2600k', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-r', String(FPS),
      '-c:a', 'aac', '-b:a', '96k', '-shortest', '-movflags', '+faststart', out]);
    fs.rmSync(tmp, { recursive: true, force: true });
    const total = scenes.reduce((a, s) => a + s.dur, 0) + CARD_SEC;
    console.log(out, `${total.toFixed(1)}s`, `${(fs.statSync(out).size / 1e6).toFixed(1)}MB`);
  }
  await browser.close();
})();
