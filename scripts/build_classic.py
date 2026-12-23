"""Reproduce the neutral, trimmed sprite dataset from an owner-authorized official release."""
from pathlib import Path
import struct,json,zipfile,base64,zlib,hashlib
from PIL import Image
w=Path('.'); teamids='japan-1 japan-2 italy germany argentina brazil cameroon mexico mongolia thailand england guinea senegal korea'.split()
raw=(w/'reference/classic/graphics/t358-sprites.bin').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='dff17c72861c3edb74269fe694e3ed54b8e55907cee85e022abfd6028158aa36'
prg={};chr={};off=9
for _ in range(raw[8]): prg[raw[off]]=raw[off+1:off+8193];off+=8193
n=struct.unpack_from('<H',raw,off)[0];off+=2
for _ in range(n):chr[struct.unpack_from('<H',raw,off)[0]]=raw[off+2:off+2050];off+=2050
assert off==len(raw)
groups=json.loads((w/'template/goal4-layout.json').read_text(encoding='utf-8'))['groups']
B=lambda bank,a:prg[bank][a&8191];W=lambda bank,a:(B(bank,a)<<8)|B(bank,a+1)
signed=lambda b:(b+128)%256-128
poses={};tiles={};row=[];body={}
for f in range(256):
 b=B(32,124+f//64);r=(B(32,0x500+f)<<8)|B(32,0x600+f); 
 if b not in prg or not 0xa000<=r<0xc000 or not 1<=B(b,r)<128:continue
 ps=[W(b,r+k) for k in [1,3,5,7]]
 if any(not 0xa000<=p<0xc000 for p in ps):continue
 parts=[]
 for j in range(B(b,r)):
  t,attr,x,y=[B(b,p+j) for p in ps]
  if attr!=255:parts.append([t if t>=128 else (B(32,0x1700+f)&2)*64+t,32+signed(x),48+signed(y),attr,int(t>=128)])
 poses[f]=parts
 for base in range(14):
  for keep in range(2):
   v=B(32,(0x1630 if keep else 0x1600)+base);unit=chr.get((v>>4)*256+((v%16)*16+f//4)%256,bytes(2048));key=f'{base}/{keep}/{f}'
   body[key]=[]
   for t,x,y,a,isbody in parts:
    if isbody:
     d=unit[t%64*32:(t%64+1)*32]
     if d not in tiles: tiles[d]=len(tiles)
     body[key].append(tiles[d])
b64=lambda a:base64.b64encode(a).decode()
palette=list(Image.open('qa/native/classic_japan-1.png').getpalette())
kits=[]
for i in range(256):
 out=[]
 for hi,lo,ix in [(0x8bf0,0x8cf0,i&15),(0x8c60,0x8d60,i>>4)]:
  ptr=B(26,hi+ix)*256+B(26,lo+ix)
  out+=[B(26 if ptr+j<0xa000 else 27,ptr+j) for j in range(6)]
 kits.append(out)
db=dict(teams=[],poses=poses,body=body,tiles=b64(b''.join(tiles)),kits=kits,palette=palette[:48])
for id in teamids:
 p=w/f'qa/native/classic_{id}';db['teams'].append(dict(meta=json.loads(p.with_suffix('.json').read_text(encoding='utf-8')),art=b64(p.with_suffix('.bin').read_bytes())))
compressed=zlib.compress(json.dumps(db,ensure_ascii=False,separators=(',',':')).encode(),9)
(w/'site/classic-data.js').write_text('const GAME_DB=JSON.parse(new TextDecoder().decode(fflate.unzlibSync(Uint8Array.from(atob("'+b64(compressed)+'"),c=>c.charCodeAt(0)))));')
print(len(compressed),len(tiles))
