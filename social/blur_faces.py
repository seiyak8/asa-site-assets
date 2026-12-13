"""クラス映像に映るすべての顔をぼかす（個人の識別はしない）。
使い方: FACE_MODEL_DIR=... python3 -I social/blur_faces.py 元フォルダ 出力フォルダ IMG_xxxx ..."""
import sys, os, subprocess, cv2, numpy as np

M = os.environ.get('FACE_MODEL_DIR', 'models')  # deploy.prototxt と res10.caffemodel（OpenCV の顔検出モデル）
net = cv2.dnn.readNetFromCaffe(f'{M}/deploy.prototxt', f'{M}/res10.caffemodel')
src, dst, clips = sys.argv[1], sys.argv[2], sys.argv[3:]
os.makedirs(dst, exist_ok=True)

def detect(img, thr=0.32):
    h, w = img.shape[:2]
    boxes = []
    # full frame + overlapping tiles at two sizes so small/far faces are found
    wins = [(0, 0, w, h)]
    for size in (w // 2, w // 3):
        step = size // 2
        for y in range(0, max(h - size, 0) + 1, step):
            for x in range(0, max(w - size, 0) + 1, step):
                wins.append((x, y, size, size))
    for (x, y, ww, hh) in wins:
        crop = img[y:y + hh, x:x + ww]
        blob = cv2.dnn.blobFromImage(cv2.resize(crop, (300, 300)), 1.0, (300, 300), (104, 177, 123))
        net.setInput(blob)
        d = net.forward()[0, 0]
        for det in d:
            if det[2] < thr: continue
            x1, y1, x2, y2 = det[3:7]
            bx1, by1, bx2, by2 = x + x1 * ww, y + y1 * hh, x + x2 * ww, y + y2 * hh
            bw, bh = bx2 - bx1, by2 - by1
            if bw < 8 or bh < 8 or bw > w * 0.6: continue
            boxes.append((bx1, by1, bx2, by2))
    return boxes

def blur(img, boxes):
    h, w = img.shape[:2]
    out = img.copy()
    for (x1, y1, x2, y2) in boxes:
        bw, bh = x2 - x1, y2 - y1
        cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
        rx, ry = bw * 0.95, bh * 1.15  # generous padding: hair, chin, partial turns
        X1, Y1, X2, Y2 = int(max(cx - rx, 0)), int(max(cy - ry, 0)), int(min(cx + rx, w)), int(min(cy + ry, h))
        if X2 <= X1 or Y2 <= Y1: continue
        roi = out[Y1:Y2, X1:X2]
        k = max(31, (int(max(rx, ry)) // 2) * 2 + 1)
        b = cv2.GaussianBlur(cv2.resize(roi, (max(roi.shape[1] // 8, 1), max(roi.shape[0] // 8, 1))), (5, 5), 0)
        b = cv2.GaussianBlur(cv2.resize(b, (roi.shape[1], roi.shape[0])), (k, k), 0)
        mask = np.zeros(roi.shape[:2], np.uint8)
        cv2.ellipse(mask, (roi.shape[1] // 2, roi.shape[0] // 2), (roi.shape[1] // 2, roi.shape[0] // 2), 0, 0, 360, 255, -1)
        out[Y1:Y2, X1:X2] = np.where(mask[..., None] > 0, b, roi)
    return out

for name in clips:
    inp = next((os.path.join(src, name + e) for e in ('.MOV', '.mov', '.mp4', '.MP4') if os.path.exists(os.path.join(src, name + e))), None)
    norm = os.path.join(dst, name + '_norm.mp4')
    # ffmpeg applies rotation; normalize to portrait 1080x1920 crop like the reel does
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', inp, '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30',
                    '-an', '-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast', norm], check=True)
    cap = cv2.VideoCapture(norm)
    frames = []
    while True:
        ok, f = cap.read()
        if not ok: break
        frames.append(f)
    cap.release()
    dets = [detect(f) if i % 3 == 0 else [] for i, f in enumerate(frames)]
    W = 6  # union of detections from neighbouring frames keeps the blur steady
    outp = os.path.join(dst, name + '_raw.mp4')
    vw = cv2.VideoWriter(outp, cv2.VideoWriter_fourcc(*'mp4v'), 30, (1080, 1920))
    n = 0
    for i, f in enumerate(frames):
        boxes = [b for j in range(max(0, i - W), min(len(frames), i + W + 1)) for b in dets[j]]
        n += len(dets[i])
        vw.write(blur(f, boxes))
    vw.release()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', outp, '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
                    os.path.join(dst, name + '.mp4')], check=True)
    os.remove(outp); os.remove(norm)
    print(name, len(frames), 'frames', n, 'detections', flush=True)
