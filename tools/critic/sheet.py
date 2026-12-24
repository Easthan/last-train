import sys,glob,os
from PIL import Image,ImageDraw
d,cols=sys.argv[1],int(sys.argv[2]) if len(sys.argv)>2 else 6
pat=sys.argv[3] if len(sys.argv)>3 else 'f*'
fs=sorted(glob.glob(f'{d}/{pat}.jpg'));step=max(1,-(-len(fs)//(cols*8)));fs=fs[::step]
ims=[Image.open(f) for f in fs];w,h=ims[0].size
s=min(1,1900/(cols*w));w,h=int(w*s),int(h*s)
o=Image.new('RGB',(cols*w,-(-len(ims)//cols)*(h+12)))
D=ImageDraw.Draw(o)
for i,(im,f) in enumerate(zip(ims,fs)):
    x,y=i%cols*w,i//cols*(h+12);o.paste(im.resize((w,h)),(x,y+12));D.text((x+2,y),os.path.basename(f)[:-4],fill='white')
o.save(f'{d}/sheet{"" if pat=="f*" else "-ev"}.jpg',quality=85);print(len(fs),o.size)
