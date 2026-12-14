from PIL import Image,ImageFont,ImageDraw
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from scipy.ndimage import distance_transform_edt, gaussian_filter
import numpy as np, re, io, pathlib,struct
P=pathlib.Path("assets")
D=pathlib.Path("cache")
D.mkdir(exist_ok=True)
def write(name,im):
    (D/name).write_bytes(struct.pack('<II',*im.size)+im.convert("RGBA").tobytes())
for n in ("home","case","choice","lab","avatar"):
    write(n,Image.open(P/(n+".png")))
phones=Image.new("RGB",(900*2,1900))
for i,n in enumerate(("01-light","05-dark")):
    pic=Image.open(P/("screen-"+n+".webp"))
    phones.paste(pic.resize((900,1900),Image.Resampling.LANCZOS),(900*i,0))
write("phones",phones)
# Signed distance to the four paths of the portfolio favicon, in object space
im=Image.new("L",(2400,1400))
d=ImageDraw.Draw(im)
for path in re.findall("M([^Z]+)Z",(P/"favicon.svg").read_text()):
    pts=np.array(list(map(int,re.findall(r'\d+',path)))).reshape((-1,2))
    d.polygon([tuple(pt) for pt in ((pts-[593,285])*1.75+[1200,700])],255)
mask=np.array(im)>127
dist=(distance_transform_edt(~mask)-distance_transform_edt(mask)+mask-.5)/1000
(D/"sdf").write_bytes(gaussian_filter(dist,6.0).astype('f').tobytes())
atlas=Image.new("L",(4096,4096))
aspect=[]
def word(i,s,file,size=360,w=0,kern=0,stroke=0):
    font=TTFont(next(P.glob(file+"*.woff2")))
    if w: font=instantiateVariableFont(font,{'wght':w})
    font.flavor=None
    buf=io.BytesIO()
    font.save(buf)
    f=ImageFont.truetype(io.BytesIO(buf.getvalue()),size)
    img=Image.new("L",(14000,1000))
    dc=ImageDraw.Draw(img)
    x=50
    for ch in s:
        dc.text((x,100),ch,255,font=f,stroke_width=stroke)
        x+=f.getlength(ch)+size*kern
    img=img.crop(img.getbbox())
    aspect.append(img.width/img.height)
    img=img.resize((2016,224),Image.Resampling.LANCZOS)
    atlas.paste(img,((i%2)*2048+16,i//2*256+16))
for i,name in enumerate(["One","dev","Two","sides","Business","Creative","AI Voice","Notes","Kotlin","Compose","Android","AI","Record","Summary","Akbar","Azizov","akbar02work.com","<AKA_/PORTFOLIO/>","Android × AI","Signal","Voice","Processing…","Voice Notes","Three clicks","Business","Creative","One dev","Two sides","Akbar Azizov","1","2","3"]):
    if i==17:word(i,name,"GeistMono",w=700,kern=.05)
    elif i in [25,15]:word(i,name,"instrument",size=500,kern=-.039)
    elif i==19:word(i,name.upper(),"syne",w=800,kern=-.055)
    else:word(i,name,"Geist-",w=640 if i in [0,1,2,3,14,26,27] else 570,kern=-.055)
write('type',atlas)
pathlib.Path("cache/ratio").write_text("constant float asp[32]={"+",".join("%.6f"%a for a in aspect)+"};\n")
