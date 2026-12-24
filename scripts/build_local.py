#!/usr/bin/env python3
"""Build a private local editor from legally obtained external files; no network."""
from pathlib import Path as P
import argparse, base64, json, hashlib, re, shutil, subprocess, sys, tempfile, zipfile

ROOT=P(__file__).resolve().parents[1]
PIN='e11db3e11c5269c8108ddc3afd95d172a744ef2a'
SPRITE_SHA='dff17c72861c3edb74269fe694e3ed54b8e55907cee85e022abfd6028158aa36'
RELEASE_SHA='fea3980eec0466615ac822dd37742d626bea0ace672651eed025c2394d0bb8fc'
def digest(path):
    with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def run(cmd,cwd=None):
    subprocess.run(list(map(str,cmd)),cwd=cwd,check=True)
def require(cond,message):
    if not cond: raise SystemExit(message)
ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('--release',type=P,required=True,help='your own authorized original Windows release ZIP')
ap.add_argument('--upstream',type=P,required=True,help='clean local git checkout at '+PIN)
ap.add_argument('--dotnet',default='dotnet',help='.NET 8 SDK executable path')
ap.add_argument('--output',type=P,default=ROOT/'dist'/'site',help='new output directory (must not already exist)')
ap.add_argument('--studio-resources',type=P,help='optional private directory containing verified motion.js and sequences.js extracted from your authorized v0.7.1 inputs')
ap.add_argument('--demo',action='store_true',help='include upstream demo in PRIVATE output only')
a=ap.parse_args(); release=a.release.resolve(); upstream=a.upstream.resolve(); output=a.output.resolve()
require(not output.exists(),'Output path already exists; choose a NEW directory.')
require(digest(release)==RELEASE_SHA,'Release archive does not match the pinned official Windows ZIP.')
require(subprocess.check_output(['git','-C',str(upstream),'rev-parse','HEAD'],text=True).strip()==PIN,'Upstream checkout commit mismatch')
require(not subprocess.check_output(['git','-C',str(upstream),'status','--porcelain','--untracked-files=no'],text=True).strip(),'Upstream checkout has tracked modifications')
dotnet=shutil.which(a.dotnet)
require(dotnet is not None,'.NET SDK 8 executable not found')
with tempfile.TemporaryDirectory(prefix='teamforge-local-') as name:
    w=P(name); (w/'site').mkdir(); (w/'template').mkdir(); (w/'qa/native').mkdir(parents=True)
    shutil.copytree(ROOT/'web',w/'site',dirs_exist_ok=True)
    shutil.copytree(ROOT/'validator',w/'validator',dirs_exist_ok=True,ignore=shutil.ignore_patterns('bin','obj','*.dll','*.pdb'))
    targets={'Kunio.Game.Core.dll','Kunio.Game.Content.dll'}
    with zipfile.ZipFile(release) as z:
        for it in z.infolist():
            path=it.filename.replace(chr(92),'/'); name=path.split('/')[-1]; tag='/game/packs/classic/'
            if tag in path and name:
                tail=P(path.split(tag,1)[1])
                require(not tail.is_absolute() and '..' not in tail.parts and ':' not in str(tail),'Unsafe release member')
                dest=w/'reference/classic'/tail
            elif '/game/data_Kunio.Client_windows_x86_64/' in path and name in targets:
                dest=w/'validator'/name
            else: continue
            dest.parent.mkdir(parents=True,exist_ok=True); dest.write_bytes(z.read(it))
    raw=(w/'reference/classic/graphics/t358-sprites.bin').read_bytes()
    require(hashlib.sha256(raw).hexdigest()==SPRITE_SHA,'Sprite bank mismatch')
    run([sys.executable,ROOT/'scripts/build_layout.py',release,'--out',w/'template'],w)
    # Derive the frame lookup from the exact game geometry, not embedded pixels.
    g=json.loads((w/'template/goal4-layout.json').read_text())['groups']
    banks={}; off=9
    for _ in range(raw[8]):
        banks[raw[off]]=raw[off+1:off+8193];off+=8193
    def B(b,p): return banks[b][p&8191]
    def W(b,p): return (B(b,p)<<8)|B(b,p+1)
    def signed(b):return (b+128)%256-128
    parts={}
    for group in g:
        for f in group['frames']:
            b=B(32,124+f//64); r=(B(32,0x500+f)<<8)|B(32,0x600+f)
            ps=[W(b,r+k) for k in (1,3,5,7)]
            v=[]
            for j in range(B(b,r)):
                t,at,x,y=[B(b,p+j) for p in ps]
                if t<128 and at!=255:
                    v.append([(B(32,0x1700+f)&2)*64+t,32+signed(x),48+signed(y),at&192])
            parts[f]=v
    compact=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
    blank=base64.b64encode(bytes(8192)).decode()
    (w/'site/layout.js').write_text('const G='+compact(g)+',PARTS='+compact(parts)+',LOUIS='+compact(blank)+',HASH='+compact(SPRITE_SHA)+';',encoding='utf-8',newline='\n')
    # No NuGet feeds; the validator references only SDK + the local release DLLs.
    (w/'NuGet.Config').write_text('<configuration><packageSources><clear/></packageSources></configuration>')
    run([dotnet,'restore','validator/test.csproj','--configfile','NuGet.Config'],w)
    run([dotnet,'run','--project','validator/test.csproj','--no-restore'],w)
    run([sys.executable,ROOT/'scripts/build_classic.py'],w)
    # SRI pins the actual locally generated classic atlas (compression may vary by platform).
    ai=w/'site/atelier/index.html'
    integ='sha256-'+base64.b64encode(hashlib.sha256((w/'site/classic-data.js').read_bytes()).digest()).decode()
    ai.write_text(re.sub(r'(src="../classic-data\.js" integrity=")[^"]+(")',lambda m:m.group(1)+integ+m.group(2),ai.read_text(encoding='utf-8')),encoding='utf-8',newline='\n')
    run([sys.executable,ROOT/'scripts/make_labels.py',upstream],w)
    # Keep generated game metadata out of the source repository. Use exact local inputs when supplied.
    if a.studio_resources:
        src=a.studio_resources.resolve()
        for name,expected in {'motion.js':'196a67fed106403d21cc09f33cd694de6f67ef823d58f80191e4ac0fdc54e2c6','sequences.js':'f05c49bd5d6806e514fe660c2d075a2336cbcb76fc1954077680556fa9422c1f'}.items():
            require((src/name).is_file() and digest(src/name)==expected,'Missing or mismatched private generated resource: '+name)
            shutil.copyfile(src/name,w/'site'/name)
    else:
        # Non-game fallback derived only from locally generated frame groups; no exact timing/font is implied.
        frames=[x['frame'] for x in g]
        (w/'site/motion.js').write_text('const GAME_MOTION='+compact({'run':frames[:2],'kick':frames[2:4],'fall':frames[4:6]})+',GAME_FONT={};const STUDIO_FALLBACK=true;',encoding='utf-8')
        (w/'site/sequences.js').write_text('const sequences={};',encoding='utf-8')
    main=w/'site/index.html'
    main.write_text(re.sub(r'(src="classic-data\.js" integrity=")[^"]+(")',lambda m:m.group(1)+integ+m.group(2),main.read_text(encoding='utf-8')),encoding='utf-8',newline='\n')
    # Atelier uses the same locally generated geometry and blank demo atlas.
    shutil.copyfile(w/'site/layout.js',w/'site/atelier/layout.js')
    # Optional upstream demo; never checked into this source tree.
    if a.demo:
        demo=(upstream/'team_editor/TeamForge-source/index.html').read_text(encoding='utf-8')
        demo=demo.replace("desktop=location.protocol.startsWith('http')&&location.hostname==='127.0.0.1'","desktop=false").replace('<body>','<body><a href="./" style="display:block;padding:10px 20px;background:#c0f780;color:#152214">← В игровую мастерскую · импорт и экспорт Goal 4</a>',1)
        hashes=["'sha256-"+base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()+"'" for url,code in re.findall(r'<script(?:\s+src="([^"]*)")?>(.*?)</script>',demo,re.S) if not url]
        csp="default-src 'none'; script-src "+' '.join(hashes)+"; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'"
        demo=demo.replace('<meta charset="utf-8">','<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+csp+'">')
    else:
        demo='<!doctype html><html lang="ru"><meta charset="utf-8"><title>TeamForge</title><p>Оригинальный TeamForge 0.1 не включён в эту сборку. Original TeamForge 0.1 not included; use --demo for your own local build.</p><a href="./">← Мастерская / Editor</a></html>'
    (w/'site/teamforge-demo.html').write_text(demo,encoding='utf-8',newline='\n')
    output.parent.mkdir(parents=True,exist_ok=True)
    shutil.copytree(w/'site',output)
    print('Built private local site:',output)
    for f in sorted(output.iterdir()):
        if f.is_file():print(digest(f),f.name)
