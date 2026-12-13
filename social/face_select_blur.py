"""クラス映像の顔に番号を付けた一覧を作り、人が選んだ番号の顔だけをぼかす。
顔の検出だけを行い、誰の顔かを照合・識別することはしない（どの番号をぼかすかは人が決める）。

使い方:
  検出:  FACE_MODEL_DIR=... python3 -I social/face_select_blur.py detect 素材フォルダ 作業フォルダ IMG_xxxx:秒 ...
         → 作業フォルダ/IMG_xxxx.json（顔の位置）と sheet_IMG_xxxx.jpg（番号付きの顔一覧）
  ぼかし: python3 -I social/face_select_blur.py blur 作業フォルダ 出力フォルダ IMG_xxxx=3,5 IMG_yyyy= ...
         → 出力フォルダ/IMG_xxxx.mp4（選んだ番号の顔だけをぼかした 1080×1920 映像。番号なしはそのまま）
"""
import sys, os, json, subprocess
import cv2, numpy as np

cv2.setNumThreads(1)
STEP = 3  # 3フレームに1回検出し、間は補間する


def norm_clip(src_dir, name, out, secs):
    inp = next(os.path.join(src_dir, name + e) for e in ('.MOV', '.mov', '.mp4', '.MP4') if os.path.exists(os.path.join(src_dir, name + e)))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', inp, '-t', str(secs), '-vf',
                    'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30',
                    '-an', '-c:v', 'libx264', '-crf', '14', '-preset', 'veryfast', out], check=True)


def read_frames(path):
    cap = cv2.VideoCapture(path); fr = []
    while True:
        ok, f = cap.read()
        if not ok: break
        fr.append(f)
    return fr


def detector():
    M = os.environ.get('FACE_MODEL_DIR', 'models')
    net = cv2.dnn.readNetFromCaffe(f'{M}/deploy.prototxt', f'{M}/res10.caffemodel')

    def detect(img, thr=0.4):
        h, w = img.shape[:2]
        wins = [(0, 0, w, h)]
        for size in (w // 2, w // 3):
            st = size // 2
            for y in range(0, h - size + 1, st):
                for x in range(0, w - size + 1, st):
                    wins.append((x, y, size, size))
        out = []
        for (x, y, ww, hh) in wins:
            net.setInput(cv2.dnn.blobFromImage(cv2.resize(img[y:y + hh, x:x + ww], (300, 300)), 1.0, (300, 300), (104, 177, 123)))
            for d in net.forward()[0, 0]:
                if d[2] < thr: continue
                b = [float(x + d[3] * ww), float(y + d[4] * hh), float(x + d[5] * ww), float(y + d[6] * hh), float(d[2])]
                bw, bh = b[2] - b[0], b[3] - b[1]
                if 10 <= bw <= w * 0.5 and 10 <= bh and 0.5 < bh / bw < 2.2:
                    out.append(b)
        return nms(out)
    return detect


def iou(a, b):
    ix = max(0, min(a[2], b[2]) - max(a[0], b[0])); iy = max(0, min(a[3], b[3]) - max(a[1], b[1]))
    i = ix * iy
    return i / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i + 1e-6)


def nms(boxes, t=0.3):
    boxes = sorted(boxes, key=lambda b: -b[4]); keep = []
    for b in boxes:
        if all(iou(b, k) < t for k in keep): keep.append(b)
    return keep


def track(dets):
    """dets: {frame: [box]} → tracks: [{frame: box}] (位置の近さだけでつなぐ)"""
    tracks = []
    for f in sorted(dets):
        for b in dets[f]:
            cx, cy, s = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, b[2] - b[0]
            best, bd = None, 1e9
            for t in tracks:
                lf = max(t)
                if lf >= f or f - lf > STEP * 4: continue
                p = t[lf]; d = np.hypot((p[0] + p[2]) / 2 - cx, (p[1] + p[3]) / 2 - cy)
                if d < max(s, p[2] - p[0]) * 1.2 and d < bd: best, bd = t, d
            if best is not None: best[f] = b
            else: tracks.append({f: b})
    return [t for t in tracks if len(t) >= 2]


def cmd_detect(src, work, specs):
    os.makedirs(work, exist_ok=True)
    detect = detector()
    for spec in specs:
        name, secs = spec.split(':')
        norm = os.path.join(work, name + '_norm.mp4')
        norm_clip(src, name, norm, secs)
        fr = read_frames(norm)
        dets = {i: detect(fr[i]) for i in range(0, len(fr), STEP)}
        tr = track(dets)
        json.dump({'frames': len(fr), 'tracks': [{str(k): v for k, v in t.items()} for t in tr]}, open(os.path.join(work, name + '.json'), 'w'))
        # 番号付きの一覧：各番号の顔がいちばん大きく写ったフレームから切り出す
        cells = []
        for n, t in enumerate(tr, 1):
            f, b = max(t.items(), key=lambda kv: kv[1][2] - kv[1][0])
            x1, y1, x2, y2 = b[:4]; pw, ph = (x2 - x1) * 0.6, (y2 - y1) * 0.6
            crop = fr[f][int(max(0, y1 - ph)):int(min(1920, y2 + ph)), int(max(0, x1 - pw)):int(min(1080, x2 + pw))]
            c = cv2.resize(crop, (180, 220)); c = cv2.copyMakeBorder(c, 44, 0, 0, 0, cv2.BORDER_CONSTANT, value=(20, 15, 11))
            cv2.putText(c, str(n), (8, 36), cv2.FONT_HERSHEY_SIMPLEX, 1.2, (53, 107, 255), 3)
            cells.append(c)
        if cells:
            rows = [cells[i:i + 6] for i in range(0, len(cells), 6)]
            rows = [cv2.hconcat(r + [np.zeros_like(cells[0])] * (6 - len(r))) for r in rows]
            title = np.full((60, rows[0].shape[1], 3), 255, np.uint8)
            cv2.putText(title, name, (10, 44), cv2.FONT_HERSHEY_SIMPLEX, 1.3, (0, 0, 0), 3)
            cv2.imwrite(os.path.join(work, f'sheet_{name}.jpg'), cv2.vconcat([title] + rows))
        print(name, len(fr), 'frames', len(tr), 'faces', flush=True)


def interp(t, n):
    ks = sorted(int(k) for k in t); out = {}
    for a, b in zip(ks, ks[1:]):
        for f in range(a, b + 1):
            r = (f - a) / (b - a); out[f] = [t[str(a)][i] * (1 - r) + t[str(b)][i] * r for i in range(4)]
    for f in range(max(0, ks[0] - STEP * 2), ks[0]): out[f] = t[str(ks[0])][:4]
    for f in range(ks[-1], min(n, ks[-1] + STEP * 2 + 1)): out[f] = t[str(ks[-1])][:4]
    return out


def blur_box(img, b):
    x1, y1, x2, y2 = b; cx, cy = (x1 + x2) / 2, (y1 + y2) / 2; rx, ry = (x2 - x1) * 1.0, (y2 - y1) * 1.2
    X1, Y1, X2, Y2 = int(max(cx - rx, 0)), int(max(cy - ry, 0)), int(min(cx + rx, 1080)), int(min(cy + ry, 1920))
    if X2 <= X1 or Y2 <= Y1: return
    roi = img[Y1:Y2, X1:X2]
    s = cv2.resize(cv2.resize(roi, (max(roi.shape[1] // 10, 1), max(roi.shape[0] // 10, 1))), (roi.shape[1], roi.shape[0]))
    k = max(31, (max(roi.shape[:2]) // 3) * 2 + 1); s = cv2.GaussianBlur(s, (k, k), 0)
    m = np.zeros(roi.shape[:2], np.uint8)
    cv2.ellipse(m, (roi.shape[1] // 2, roi.shape[0] // 2), (roi.shape[1] // 2, roi.shape[0] // 2), 0, 0, 360, 255, -1)
    img[Y1:Y2, X1:X2] = np.where(m[..., None] > 0, s, roi)


def cmd_blur(work, out_dir, specs):
    os.makedirs(out_dir, exist_ok=True)
    for spec in specs:
        name, ids = spec.split('=')
        ids = [int(x) for x in ids.split(',') if x.strip()]
        data = json.load(open(os.path.join(work, name + '.json')))
        fr = read_frames(os.path.join(work, name + '_norm.mp4'))
        boxes = {}
        for n in ids:
            for f, b in interp(data['tracks'][n - 1], len(fr)).items(): boxes.setdefault(f, []).append(b)
        raw = os.path.join(out_dir, name + '_raw.avi')
        vw = cv2.VideoWriter(raw, cv2.VideoWriter_fourcc(*'MJPG'), 30, (1080, 1920))
        for i, f in enumerate(fr):
            f = f.copy()
            for b in boxes.get(i, []): blur_box(f, b)
            vw.write(f)
        vw.release()
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast',
                        '-pix_fmt', 'yuv420p', os.path.join(out_dir, name + '.mp4')], check=True)
        os.remove(raw)
        print(name, 'blurred', ids or 'none', flush=True)


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'detect': cmd_detect(sys.argv[2], sys.argv[3], sys.argv[4:])
    else: cmd_blur(sys.argv[2], sys.argv[3], sys.argv[4:])
