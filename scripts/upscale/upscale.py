# Upscales PNG frames 4x with the ONNX model, then Lanczos-downsamples to 2x. Usage: upscale.py MODEL SRC DST [LIMIT]
import sys, time, glob, os
import numpy as np, onnxruntime as ort
from PIL import Image
model, src, dst = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(dst, exist_ok=True)
so = ort.SessionOptions(); so.intra_op_num_threads = os.cpu_count()
sess = ort.InferenceSession(model, so, providers=['CPUExecutionProvider'])
files = sorted(glob.glob(os.path.join(src, '*.png')))
if len(sys.argv) > 4: files = files[:int(sys.argv[4])]
t0 = time.time()
for n, f in enumerate(files):
    out_path = os.path.join(dst, os.path.basename(f))
    if os.path.exists(out_path): continue
    img = np.asarray(Image.open(f).convert('RGB'), np.float32) / 255.0
    y = sess.run(None, {'input': img.transpose(2, 0, 1)[None]})[0][0]
    y = (np.clip(y.transpose(1, 2, 0), 0, 1) * 255 + 0.5).astype(np.uint8)
    h, w = img.shape[:2]
    # model is x4; downsample its output to x2 with Lanczos (sharper than a native x2 upscale)
    Image.fromarray(y).resize((w * 2, h * 2), Image.LANCZOS).save(out_path, compress_level=1)
    if n % 20 == 0: print(n, f'{(time.time() - t0) / (n + 1):.2f}s/frame', flush=True)
print('done', len(files), f'{time.time() - t0:.0f}s')
