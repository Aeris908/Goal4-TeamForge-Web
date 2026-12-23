"""Generate UI labels from the v0.7.1 upstream Russian strings and documented classic rolling table."""
from pathlib import Path as P
import json,re,sys
up=P(sys.argv[1]) if len(sys.argv)>1 else P('../upstream');txt=json.loads((up/'data/text/ru.json').read_text(encoding='utf-8'))['strings'];idx=json.loads(P('reference/classic/rom/prg.index.json').read_text(encoding='utf-8'))['ranges'];data=P('reference/classic/rom/prg.bin').read_bytes()
def byte(a):
 r=next(r for r in idx if int(r['start'],16)<=a<int(r['start'],16)+r['length']);return data[r['offset']+a-int(r['start'],16)]
rows=[[(byte(5*16384+0x3aa2+((r|v)&15))&3) for v in range(4)]for r in range(16)]
mus={t:txt[f'music.tune{i}'] for i,t in enumerate([4,6,3,5,13,1,7,86])};mus.update({i+80:'Ромхак '+str(i) for i in range(1,6)})
d=dict(supers={int(k[-2:],16):v for k,v in txt.items() if re.fullmatch('editor.super.[0-9a-f]{2}',k)},skills={int(k[-2:],16):[v,txt[k+'.tip']] for k,v in txt.items() if re.fullmatch('editor.skill.[0-9a-fA-F]{2}',k)},music=mus,weather=rows)
P('site/captions.js').write_text('const CAPTIONS='+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';',encoding='utf-8',newline='\n')

