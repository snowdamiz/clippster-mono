import sys, os
sys.path.insert(0, os.path.dirname(__file__))
import compose
from PIL import Image
ts = [float(x) for x in sys.argv[2:]]
ims = [compose.render(t).resize((960, 540)) for t in ts]
cols = 2
sheet = Image.new('RGB', (960 * cols, 540 * ((len(ims) + 1) // cols)))
for k, im in enumerate(ims):
    sheet.paste(im, ((k % cols) * 960, (k // cols) * 540))
sheet.save(sys.argv[1])
