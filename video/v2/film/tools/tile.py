"""Tile stills into one review image: python tools/tile.py out.jpg w file1 file2 ... (w = tile width px)"""
import sys
from PIL import Image, ImageDraw
out, w, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [Image.open(f).convert('RGB') for f in files]
h = round(w * 9 / 16); cols = 4; rows = (len(ims) + cols - 1) // cols
o = Image.new('RGB', (cols * (w + 6), rows * (h + 6)), '#222')
for i, im in enumerate(ims):
    im = im.resize((w, h)); o.paste(im, ((i % cols) * (w + 6), (i // cols) * (h + 6)))
o.save(out, quality=88)
