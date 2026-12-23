"""Generate an original blank Goal 4 team-art template from the v0.7.1 release's frame geometry.
No existing player, emblem, or body pixel artwork is copied.
"""
import argparse, collections, hashlib, json, pathlib, struct, zipfile, zlib
from PIL import Image, ImageDraw
ap=argparse.ArgumentParser()
ap.add_argument("release_zip",type=pathlib.Path)
ap.add_argument("--out",type=pathlib.Path,default=pathlib.Path("."))
a=ap.parse_args(); a.out.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(a.release_zip) as z:
    names={x.replace("\\","/"):x for x in z.namelist()}
    p=next(x for x in names if x.endswith("/game/packs/classic/graphics/t358-sprites.bin"))
    raw=z.read(names[p])
    manifest=json.loads(z.read(names[p.rsplit("/graphics/",1)[0]+"/manifest.json"]))
decl=next(x for x in manifest["files"] if x["path"]=="graphics/t358-sprites.bin")
assert hashlib.sha256(raw).hexdigest()==decl["sha256"]
assert len(raw)==decl["size"] and raw[:8]==b"KT358SP1"
pos=9; banks={}
for _ in range(raw[8]):
    bank=raw[pos]; banks[bank]=raw[pos+1:pos+8193]; pos+=8193
n=int.from_bytes(raw[pos:pos+2],"little"); pos+=2; chr_units={}
for _ in range(n):
    k=int.from_bytes(raw[pos:pos+2],"little"); chr_units[k]=raw[pos+2:pos+2050]; pos+=2050
assert pos==len(raw)
def p(bank,addr):return banks[bank][addr&8191]
def b20(addr):return p(32,addr)
def word(bank,addr):return p(bank,addr)*256+p(bank,addr+1)
def signed(v):return v-256 if v>=128 else v
def frame(m):
    bank=b20(0x807c+(m>>6)); ptr=b20(0x8500+m)*256+b20(0x8600+m)
    if not 0xa000<=ptr<0xc000 or bank not in banks:return []
    n=p(bank,ptr)
    if not 0<n<128:return []
    t,attr,x,y=(word(bank,ptr+1+2*i) for i in range(4))
    if not all(0xa000<=v<0xc000 for v in (t,attr,x,y)):return []
    return [(p(bank,t+i),p(bank,attr+i),signed(p(bank,x+i)),signed(p(bank,y+i))) for i in range(n) if p(bank,attr+i)!=255]
def hoff(m,t):return ((b20(0x9700+m)&2)|(t>>6&1))*2048+(t&63)*32
def has_body(m,pieces):
    for team in range(14):
        for keeper in (False,True):
            v=b20((0x9630 if keeper else 0x9600)+team)
            unit=(v>>4)*256+((v&15)*16+m//4)%256
            data=chr_units.get(unit,bytes(2048))
            for t,at,x,y in pieces:
                if t>=128 and any(data[(t&63)*32:(t&63)*32+32]):return True
    return False
groups=[]; bykey={}; allframes=[]
for m in range(256):
    ps=frame(m); heads=[v for v in ps if v[0]<128]
    if not heads:continue
    allframes.append(m); minx=min(v[2] for v in heads); miny=min(v[3] for v in heads); maxx=max(v[2] for v in heads); maxy=max(v[3] for v in heads)
    def key(mirror):
        return tuple(sorted((y-miny,maxx-x if mirror else x-minx,hoff(m,t)//32,(at&192)^(64 if mirror else 0)) for t,at,x,y in heads))
    k0,k1=key(False),key(True); k=min(k0,k1)
    if k not in bykey:
        x0=max(1,32+minx); y0=max(1,48+miny); x1=min(72,32+maxx+8); y1=min(64,48+maxy+8)
        g=dict(frame=m,box=[x0,y0,x1-x0,y1-y0],frames=[],headkey=k0,body=has_body(m,ps))
        bykey[k]=g; groups.append(g)
    g=bykey[k]
    if not g["body"] and g["headkey"]==k0 and has_body(m,ps):
        g["frame"]=m; g["body"]=True
    g["frames"].append(m)
assert len(allframes)==136 and len(groups)==26
assert any(g["frame"]==0x27 and 0x26 in g["frames"] for g in groups)
hw=max(g["box"][2] for g in groups); hh=max(g["box"][3] for g in groups)
W=936; shared_rows=(len(groups)+12)//13; hc=hw+1; hr=hh+8; cols=(W-6)//hc; nrows=(len(groups)+cols-1)//cols
head_top=shared_rows*64; emblem_top=head_top+6*nrows*hr; H=emblem_top+64
assert (W,H,hw,hh)==(936,384,24,24)
# Palette: shared slots are read from the game's colour tables, artist slots are a neutral ORIGINAL palette.
def b1a(addr):return p(0x1a if addr<0xa000 else 0x1b,addr)
def stage(val,default):
    for i in range(18):
        if b1a(0x81a0+i)==val:return tuple(b1a(0x81c0+3*i+j) for j in range(3))
    return default
black=stage(0x31,(0,0,0)); white=stage(0x32,(255,255,255))
shirt=b1a(0x8bf0)*256+b1a(0x8cf0); shorts=b1a(0x8c60)*256+b1a(0x8d60)
kit=[tuple(b1a(base+3*k+i) for i in range(3)) for base in (shirt,shorts) for k in range(2)]
palette=[(0,0,0)]*256
def shared(base):
    palette[base+1]=black; palette[base+2]=white
    for i,v in enumerate(kit,3):palette[base+i]=v
    for i in range(12,16):palette[base+i]=(12*i,)*3
palette[0]=(48,52,64)
custom=[(36,31,45),(92,58,43),(183,112,74),(245,180,125),(255,224,175)]
for c in range(6):
    shared(c*16)
    for i,v in enumerate(custom,7):palette[c*16+i]=v
shared(128); palette[112:128]=palette[:16]
palette[96]=(48,52,64);palette[97]=black;palette[98]=white
for i in range(3,16):palette[96+i]=(20+i*13,35+i*11,55+i*9)
palette[253]=(255,220,64);palette[254]=(24,26,32)
img=Image.new("P",(W,H));img.putpalette([j for c in palette for j in c])
d=ImageDraw.Draw(img)
digits=[0x7B6F,0x2C97,0x73E7,0x73CF,0x5BC9,0x79CF,0x79EF,0x7249,0x7BEF,0x7BCF,0x7BED,0x6BAE,0x7927,0x6B6E,0x79A7,0x79A4]
def drawhex(x,y,num,length=2):
    for i in range(length):
        glyph=digits[num>>(4*(length-i-1))&15]
        for r in range(5):
            for c in range(3):
                if glyph>>(14-r*3-c)&1:d.point((x+i*4+c,y+r),fill=253)
for i,g in enumerate(groups):
    x=i%13*72;y=i//13*64;d.line([(x,y),(x+71,y)],fill=254);d.line([(x,y),(x,y+63)],fill=254);drawhex(x+2,y+59,g["frame"])
for c in range(6):
    y=head_top+c*nrows*hr;drawhex(0,y+2,c+1,1)
    for i,g in enumerate(groups):
        x=6+i%cols*hc; y=head_top+(c*nrows+i//cols)*hr
        d.line([(x,y),(x+hc-1,y)],fill=254);d.line([(x,y),(x,y+hr-1)],fill=254);drawhex(x+2,y+hh+2,g["frame"])
d.line([(0,emblem_top),(W-1,emblem_top)],fill=254)
# Neutral emblem background, all player art intentionally empty.
d.rectangle((4,emblem_top+4,59,emblem_top+59),fill=98)
img.save(a.out/"goal4-team-template-blank.png",bits=8)
# Guide: tile footprint, not original character art. A separate technical visual is deliberately not importable.
guide=img.convert("RGB"); gd=ImageDraw.Draw(guide)
for i,g in enumerate(groups):
    x0,y0,bw,bh=g["box"]; m=g["frame"]
    heads=[]
    for t,at,x,y in frame(m):
        if t>=128:continue
        tile=hoff(m,t)//32
        heads.append(dict(tile=tile,flip_x=bool(at&64),flip_y=bool(at&128),x=32+x-x0,y=48+y-y0))
    g["pieces"]=heads
    g["shared_cell"]=[i%13*72,i//13*64]
    g["head_cells"]=[[6+i%cols*hc+1,head_top+(c*nrows+i//cols)*hr+1] for c in range(6)]
    for j,(left,top) in enumerate(g["head_cells"]):
        for piece in heads:
            x=left+piece["x"];y=top+piece["y"]
            gd.rectangle((max(left,x),max(top,y),min(left+bw-1,x+7),min(top+bh-1,y+7)),fill=(81,106,141),outline=(153,179,211))
    del g["headkey"];del g["body"]
guide.save(a.out/"goal4-team-template-guide.png")
out=dict(release="v0.7.1",source_sha256=decl["sha256"],width=W,height=H,players=6,head_groups=26,head_frames=136,pose_size=[72,64],anchor=[32,48],head_cell_size=[hc,hr],emblem=[4,emblem_top+4,56,56],groups=groups)
(a.out/"goal4-layout.json").write_text(json.dumps(out,indent=2),encoding="utf-8")
reopened=Image.open(a.out/"goal4-team-template-blank.png")
assert reopened.mode=="P" and reopened.size==(W,H) and len(reopened.getpalette())==768
print("Verified:",len(allframes),"frames,",len(groups),"groups,",W,"x",H,"indexed PNG; source hash matches manifest.")
