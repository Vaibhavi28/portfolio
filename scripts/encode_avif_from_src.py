# Encodes AVIF stage frames from the lossless upscaled PNGs: d/ = 1920x1080, m/ = 9:16 centre crop at 1080 tall.
# Usage: encode_avif_from_src.py SRC_DIR OUT_STAGE_DIR QUALITY
import sys, glob, os
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

def enc(args):
    path, out_dir, q = args
    name = os.path.basename(path)[:-4] + '.avif'
    im = Image.open(path).convert('RGB')
    w, h = im.size
    d = im.resize((round(w * 1080 / h), 1080), Image.LANCZOS)
    d.save(os.path.join(out_dir, 'd', name), 'AVIF', quality=q, speed=6)
    cw = h * 9 // 16
    m = im.crop(((w - cw) // 2, 0, (w - cw) // 2 + cw, h))
    m = m.resize((round(cw * 1080 / h) // 2 * 2, 1080), Image.LANCZOS)
    m.save(os.path.join(out_dir, 'm', name), 'AVIF', quality=q, speed=6)

if __name__ == '__main__':
    src, out, q = sys.argv[1], sys.argv[2], int(sys.argv[3])
    files = sorted(glob.glob(os.path.join(src, '*.png')))
    with ProcessPoolExecutor() as ex:
        list(ex.map(enc, [(f, out, q) for f in files], chunksize=8))
    for sub in ('d', 'm'):
        sz = sum(os.path.getsize(p) for p in glob.glob(os.path.join(out, sub, '*.avif')))
        print(f'  avif {sub}: {sz / 1048576:.1f} MB')
