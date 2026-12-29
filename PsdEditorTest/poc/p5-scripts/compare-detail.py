from PIL import Image, ImageChops
import os
base="/work/poc"
for name in ["out-latin.png","out-fz.png","out-cjk-nofont.png"]:
    for d in ["p5-win","p5-linux"]:
        im=Image.open(os.path.join(base,d,name)).convert("RGB")
        # ink bbox: pixels differing from corner background
        bg=im.getpixel((0,0))
        px=im.load(); w,h=im.size
        xs=[];ys=[]
        for y in range(h):
            for x in range(w):
                if px[x,y]!=bg: xs.append(x);ys.append(y)
        print(name,d,"bg",bg,"ink_bbox",(min(xs),min(ys),max(xs),max(ys)) if xs else None,"ink_px",len(xs))
    a=Image.open(os.path.join(base,"p5-win",name)).convert("RGB")
    b=Image.open(os.path.join(base,"p5-linux",name)).convert("RGB")
    diff=ImageChops.difference(a,b)
    print("  diff_bbox",diff.getbbox())
    # histogram of max channel diff magnitude
    hist={}
    for r,g,bl in diff.getdata():
        m=max(r,g,bl)
        if m: hist[m//32]=hist.get(m//32,0)+1
    print("  diff_magnitude_buckets(32):",sorted(hist.items()))
