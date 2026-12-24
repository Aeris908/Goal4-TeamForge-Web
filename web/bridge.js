'use strict';
const tc=structuredClone, tdecode=a=>new TextDecoder('utf-8',{fatal:true}).decode(a), rgb=a=>'#'+Array.from(a,x=>fmt(x)).join(''), tone=(a)=>Array.from({length:a.length/3},(_,i)=>rgb(a.slice(i*3,i*3+3))), tilepool=from64(GAME_DB.tiles), slot=(h,k)=>get(h,k);
const shared={
 parts(m,base,keeper){
  const ps=GAME_DB.poses[m], ts=GAME_DB.body[base+'/'+Number(keeper)+'/'+m];let j=0;
  return ps.map(([t,x,y,f,b])=>{if(!b)return [t,x,y,f,null];let off=ts[j++]*32;return [0,x,y,f,tilepool.subarray(off,off+32)]})
 }
};
const curPal=(q,kit=0)=>{let colors=tone(GAME_DB.palette);colors.splice(3,4,...tone(GAME_DB.kits[kit]||GAME_DB.kits[0]));colors.splice(7,5,...q.pal);return colors};
const nativeSlot=(n,src)=>{let start=8+n*8207;return {head:b64(src.slice(start,start+8192)),pal:tone(src.slice(start+8192,start+8207))}};
const startBadge=8+6*8207;
function applyArt(t,a){
 if(a.length<52425||!['KTEAMAR1','KTEAMAR2'].includes(tdecode(a.slice(0,8))))throw Error('Неизвестный формат team-art.');
 const pix=a.slice(startBadge,startBadge+3136);if(pix.some(n=>n>15))throw Error('Индекс эмблемы вне палитры.');
 t.badge=b64(pix);t.badgePal=tone(a.slice(startBadge+3136,52425));
 for(let n=0;n<6;n++)Object.assign(t.players[n],nativeSlot(n,a));
 t.drawings={};
 if(a.length===52425){if(a[7]!==49)throw Error('Ожидается KTEAMAR1.');return}
 if(a[7]!==50)throw Error('Неожиданные данные в art.');
 let z=52425;const grab=n=>{if(z+n>a.length)throw Error('Обрезанные слои');let out=a.subarray(z,z+n);z+=n;return out},u=()=>grab(1)[0],i16=()=>u()+u()*256;let count=i16(),last=-1;
 if(!count||count>3073)throw Error('Число рисунков');
 while(count--){let key=i16(),flags=u(),sz=key===3072?3136:4608;if(key<=last||key>3072||(flags&127)>8||!flags||(key===3072&&(flags&128)))throw Error('Неверные слои');last=key;
  let d=t.drawings[key]={layers:[]};if(flags&128)d.base=b64(grab(sz/2));
  for(let n=0;n<(flags&127);n++){let hdr=u(),nm=tdecode(grab(hdr&127));if((hdr&127)>96||/[\x00-\x1F\x7F]/.test(nm))throw Error('Неверное имя слоя');d.layers.push({name:nm,visible:!!(hdr&128),pixels:b64(grab(sz/2))})}
 }
 if(z!==a.length)throw Error('Лишние байты в графике.');
}
function serializeArt(t){
 let x=Array.from(utf('KTEAMAR1'));for(let q of t.players)x.push(...from64(q.head),...q.pal.flatMap(hex));
 x.push(...from64(t.badge),...t.badgePal.flatMap(hex));
 if(x.length!==52425)throw Error('Длина team-art');
 const ds=Object.entries(t.drawings||{}).filter(([,d])=>d.base||d.layers?.length).sort((a,b)=>a[0]-b[0]);if(ds.length){x[7]=50;x.push(ds.length&255,ds.length>>8);for(let [k,d] of ds){x.push(k&255,k>>8,(d.base?128:0)|d.layers.length);if(d.base)x.push(...from64(d.base));for(let l of d.layers){let n=utf(l.name);x.push(n.length|(l.visible?128:0),...n,...from64(l.pixels))}}}
 return Uint8Array.from(x)
}
function classicTeam(n){
 let t=fresh(),v=GAME_DB.teams[n],m=tc(v.meta);Object.assign(t,{base:n,ru:m.names.ru,en:m.names.en,meta:m,packId:t.id,metaPath:'teams/team.team.json',artPath:'graphics/team.art.bin',teamId:'team'});
 for(let i=0;i<6;i++)Object.assign(t.players[i],m.characters[i].names);
 applyArt(t,from64(v.art));t.colors=t.badgePal.slice(0,3);return t
}
function hm(g,h){const [bx,by,w,hg]=g.box,ms=new Int32Array(w*hg).fill(-1),cover=new Uint8Array(w*hg);
 for(const [t,x,y,f,b] of GAME_DB.poses[g.frame])if(!b)for(let dy=0;dy<8;dy++)for(let dx=0;dx<8;dx++){let xx=x+dx-bx, yy=y+dy-by;if(xx<0||xx>=w||yy<0||yy>=hg)continue;let j=yy*w+xx,k=addr(t,dx,dy,f),v=get(h,k);if(v||!cover[j])ms[j]=k;if(v)cover[j]=1;}
 return ms
}
function indexed(t,n,f,keeper,body=true){let h=from64(t.players[n].head),ps=game.parts(f,t.base,keeper),a=bytes(4608),heads=bytes(4608),back=bytes(4608),front=bytes(4608);
 for(let [tile,x,y,attr,b] of ps)for(let r=0;r<8;r++)for(let c=0;c<8;c++){let xx=x+c,yy=y+r;if(xx<1||xx>=72||yy<1||yy>=64)continue;let v=get(b||h,addr(tile,c,r,attr)),k=yy*72+xx;if(v){if(b)back[k]=v;else heads[k]=v;a[k]=v;front[k]=b?1:0}}
 let d=t.drawings?.[n*512+(keeper?256:0)+f];if(d?.base){back=unpack(d.base);for(let i=0;i<a.length;i++){front[i]=Boolean(back[i]&&(front[i]||!heads[i]));a[i]=front[i]?back[i]:heads[i]}}
 if(d?.layers)for(let l of d.layers)if(l.visible){let pix=unpack(l.pixels);pix.forEach((v,i)=>{if(v){a[i]=v;front[i]=0;}})}
 return {a,back,heads,front}
}
function unpack(s){let b=from64(s),out=bytes(b.length*2);b.forEach((v,i)=>{out[2*i]=v&15;out[2*i+1]=v>>4});return out}
function compact(b){let a=bytes(b.length/2);for(let i=0;i<b.length;i+=2)a[i>>1]=b[i]|b[i+1]<<4;return b64(a)}
function putPixels(cv,a,pal,w,h,mirror=false){cv.width=w;cv.height=h;let ctx=cv.getContext('2d'),im=ctx.createImageData(w,h),colors=pal.map(hex);a.forEach((v,i)=>{if(!v)return;let j=4*(mirror?(i-i%w+w-1-i%w):i);im.data.set([...colors[v],255],j)});ctx.putImageData(im,0,0)}
function renderNative(cv,t,n,f,mirror=false){let q=t.players[n];putPixels(cv,indexed(t,n,f,n===5).a,curPal(q,t.kit??0),72,64,mirror)}
function activePreview(){if(p&&bank){p.head=b64(bank);renderNative($('preview'),team,player,sceneFrame,flip)}}
function hydrateOldArt(t){
 if(!t.badge){let q=classicTeam(t.base);t.badge=q.badge;t.badgePal=q.badgePal;t.drawings={};t.meta=q.meta;t.teamId='team';t.packId=t.id;t.metaPath='teams/team.team.json';t.artPath='graphics/team.art.bin'}
 return t;
}
function applyTeam(t,n=0){
 hydrateOldArt(t);team=t;ghost=false;select(n);
}
function range(v,lo,hi,label){
 const n=typeof v==='number'?v:typeof v==='string'&&/^(?:[0-9]+|0[xX][a-fA-F0-9]+)$/.test(v)?Number(v):NaN;
 if(!Number.isInteger(n)||n<lo||n>hi)throw Error(label+': нужно целое число от '+lo+' до '+hi);return n
}
const rec=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const gamePathOK=s=>pathOK(s)&&s.length<=200&&!/[^a-zA-Z0-9._/-]/.test(s);
function fields(v,keys,label){if(!rec(v))throw Error(label+': нужен объект');for(const k of Object.keys(v))if(!keys.includes(k))throw Error(label+': неизвестное поле «'+k+'»')}
function required(v,keys,label){for(const k of keys)if(!Object.hasOwn(v,k))throw Error(label+': отсутствует поле «'+k+'»')}
function checkMeta(m){
 const nameKeys=['ru','en'],beh=['aiSet','forceFormation1','scriptPose','kickoffFlag','carrierAi'],env={stadium:3,field:3,weather:15,music:255},stats={hp:255,speedClass:3,aiClass:3,contact:3,skills:255};
 function nm(o,n,label){fields(o,nameKeys,label);for(const l of nameKeys)if(typeof o[l]!=='string'||!o[l].length||o[l].length>n)throw Error(label+' '+l.toUpperCase()+': от 1 до '+n+' позиций UTF-16 (эмодзи может занимать две)')}
 function vec(v,n,label){if(!Array.isArray(v)||v.length!==n)throw Error(label+': требуется '+n+' значений');v.forEach(x=>range(x,0,255,label))}
 fields(m,['id','template','names','behaviour','environment','series','palettes','characters','art','customSkills'],'Команда');
 if(typeof m.id!=='string'||!/^[a-z0-9][a-z0-9-]{0,31}$/.test(m.id))throw Error('ID команды: от 1 до 32 строчных латинских букв, цифр и дефисов; первый знак не дефис.');
 const full=!Object.hasOwn(m,'template');
 if(full)required(m,['names','behaviour','environment','series','palettes','characters'],'Команда без шаблона');
 else if(typeof m.template!=='string'||!m.template)throw Error('Шаблон: нужен идентификатор команды');
 else if(m.template.startsWith('classic/')&&!('names' in m))throw Error('Команде на классической основе нужны собственные названия RU и EN.');
 if('names' in m)nm(m.names,16,'Название команды');
 if('behaviour' in m){let b=m.behaviour;fields(b,beh,'Поведение');if(full)required(b,beh,'Поведение');if('aiSet'in b)range(b.aiSet,0,3,'Набор ИИ');if('carrierAi'in b)vec(b.carrierAi,2,'ИИ с мячом');for(let k of beh.slice(1,4))if(k in b&&typeof b[k]!=='boolean')throw Error('Поведение '+k+': нужно true или false')}
 if('environment'in m){let e=m.environment;fields(e,Object.keys(env),'Окружение');if(full)required(e,Object.keys(env),'Окружение');for(const k in e)range(e[k],0,env[k],k)}
 if('series'in m){fields(m.series,['points'],'Серия');if(full)required(m.series,['points'],'Серия');if('points'in m.series)range(m.series.points,0,255,'Очки серии')}
 if('palettes'in m)vec(m.palettes,2,'Палитры');
 if('characters'in m){if(!Array.isArray(m.characters)||m.characters.length!==6)throw Error('Должно быть шесть игроков');
 for(const [i,c] of m.characters.entries()){const label='Игрок '+(i+1),keys=['names',...Object.keys(stats),'super'];fields(c,[...keys,'extra'],label);if(full)required(c,keys,label);
 if('names'in c)nm(c.names,8,label);for(const k in stats)if(k in c)range(c[k],0,stats[k],label+' · '+k);
 if('extra'in c){vec(c.extra,2,label+' · extra');if((Number(c.extra[0])&3)||(Number(c.extra[1])&~60))throw Error(label+': неверные резервные биты')}
 if('super'in c){let s=c.super;fields(s,['id','ref','power'],label+' · суперудар');if(full){required(s,['power'],label+' · суперудар');if(!('ref'in s||'id'in s))throw Error(label+': у суперудара нет ID или ссылки')}if('id'in s&&(range(s.id,0,48,label+' · суперудар')===45||'ref'in s))throw Error(label+': неизвестный или неоднозначный суперудар');if('ref'in s&&(typeof s.ref!=='string'||!/^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]{0,31}$/.test(s.ref)))throw Error(label+': неверная ссылка на суперудар');if('power'in s)range(s.power,0,255,label+' · сила супера')}
 }}
 if('art'in m){fields(m.art,['file'],'Графика');if('file'in m.art&&!gamePathOK(m.art.file))throw Error('Неверный путь к графике: нужны латинские буквы, цифры, точка, дефис, подчёркивание и /')}
 if('customSkills'in m&&!Array.isArray(m.customSkills))throw Error('Пользовательские навыки: нужен массив');
 return m
}
function checkManifest(m){
 const idOK=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{0,47}$/.test(s);
 const ver=s=>{if(typeof s!=='string'||!/^(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})$/.test(s))throw Error('Версия мода: нужны три числа, например 1.0.0, без ведущих нулей и суффиксов');return s.split('.').map(Number)};
 fields(m,['format','id','name','version','kind','provides','requires','source','files','description','authors','homepage'],'Манифест');
 if(m.format!==1||m.kind!=='mod'||!Array.isArray(m.files)||'provides'in m)throw Error('Нужен манифест мода формата 1 со списком файлов.');
 if(!idOK(m.id))throw Error('ID мода: от 1 до 48 строчных латинских букв, цифр и дефисов; первый знак не дефис.');
 if(typeof m.name!=='string'||!m.name.length||m.name.length>80)throw Error('Название мода: от 1 до 80 символов.');ver(m.version);
 if(!Array.isArray(m.requires)||!m.requires.length)throw Error('Укажите хотя бы одну зависимость мода (обычно classic).');
 for(let d of m.requires){fields(d,['id','version'],'Зависимость');if(!idOK(d.id)||typeof d.version!=='string')throw Error('Зависимость: нужны ID и диапазон версий.');
 const parts=d.version.split(' ').filter(Boolean);if(!parts.length)throw Error('Пустой диапазон версий зависимости.');
 let ok=true;for(const t of parts){let match=/^(>=|<=|>|<|=)(.+)$/.exec(t);if(!match)throw Error('Диапазон версий: укажите сравнение, например >=1.0.0 <2.0.0.');let v=ver(match[2]);if(d.id==='classic'){let b=ver(GAME_CLASSIC_VERSION),delta=0;for(let i=0;i<3&&!delta;i++)delta=b[i]-v[i];ok&&={'>=':delta>=0,'<=':delta<=0,'>':delta>0,'<':delta<0,'=':delta===0}[match[1]]}}
 if(!ok)throw Error('Мод требует classic '+d.version+'; в редакторе classic '+GAME_CLASSIC_VERSION+'.')}
 for(const f of m.files){if(!rec(f)||!gamePathOK(f.path))throw Error('Путь файла мода: до 200 знаков ASCII без пробелов, только буквы, цифры, точка, дефис, подчёркивание и /.')}
 return m
}

function gameMeta(t){let m=tc(t.meta||{});m.id=t.teamId||'team';if(!('template' in m)&&!t.templateLess)m.template='classic/'+countries[t.base];m.names={ru:t.ru,en:t.en};m.characters=t.players.map((q,i)=>({...m.characters?.[i],names:{ru:q.ru,en:q.en}}));m.art={file:t.artPath||'graphics/team.art.bin'};return checkMeta(m)}
const pathOK=s=>typeof s==='string'&&s.length>0&&s.length<240&&!s.startsWith('/')&&!s.includes('\\')&&!s.includes(':')&&!s.split('/').some(v=>!v||v==='.'||v==='..'||['__proto__','constructor','prototype'].includes(v));
async function gameMod(t){const pk=t.packId||t.id,metaPath=t.metaPath||'teams/team.team.json',artPath=t.artPath||'graphics/team.art.bin';if(!pathOK(pk)||!gamePathOK(metaPath)||!gamePathOK(artPath))throw Error('Неверный путь к данным команды');let m=gameMeta(t),files=Object.create(null);for(let [k,v] of Object.entries(t.other||{}))files[k]=from64(v);
 files[metaPath]=utf(JSON.stringify(m,null,2));files[artPath]=serializeArt(t);
 let man=tc(t.man||{format:1,id:pk,name:t.en,version:'1.0.0',kind:'mod',requires:[{id:'classic',version:'>=1.0.0 <2.0.0'}],files:[]});man.id=pk;for(let path in files){if(!gamePathOK(path))throw Error('Неверный игровой путь файла');let f=man.files.find(o=>o.path===path);if(!f){man.files.push(f={path,kind:path===metaPath?'team':'team-art'})}f.size=files[path].length;f.sha256=await sha(files[path])}checkManifest(man);files['manifest.json']=utf(JSON.stringify(man,null,2));let out=Object.create(null);for(let k in files)out[pk+'/'+k]=files[k];return fflate.zipSync(out,{level:6})
}
async function inspectMod(raw){if(raw.length>24e6)throw Error('ZIP больше 24 МБ');let total=0,num=0,seen=new Set();let fs=fflate.unzipSync(raw,{filter(e){if(e.name.endsWith('/'))return false;if(!pathOK(e.name)||seen.has(e.name)||++num>500||(total+=e.originalSize)>32e6)throw Error('Неверная структура, путь или размер ZIP');seen.add(e.name);return true}});
 let manifests=Object.keys(fs).filter(s=>s==='manifest.json'||s.endsWith('/manifest.json'));if(manifests.length!==1)throw Error('Выберите один мод, не весь релиз');const mp=manifests[0],root=mp.slice(0,-13),man=JSON.parse(tdecode(fs[mp]));checkManifest(man);
 const filemap=new Map();for(let x of man.files){if(!pathOK(x.path)||filemap.has(x.path))throw Error('Повтор или неверный путь');const d=fs[root+x.path];if(!d||d.length!==x.size||await sha(d)!==String(x.sha256).toLowerCase())throw Error('Не совпал размер или SHA-256: '+x.path);filemap.set(x.path,d)}
 let candidates=man.files.filter(o=>o.kind==='team');if(!candidates.length)throw Error('В моде нет команды');return {candidates,select(path){let m=checkMeta(JSON.parse(tdecode(filemap.get(path)))),template=m.template;
 const parsed=candidates.map(k=>[k.path,checkMeta(JSON.parse(tdecode(filemap.get(k.path))))]),all=new Map(parsed.map(([p,q])=>[q.id,q]));if(all.size!==parsed.length)throw Error('Повтор ID команды');
 const anc=[],visited=new Set();let parent=m,n=0;while(parent){if(visited.has(parent.id))throw Error('Цикл шаблонов');visited.add(parent.id);anc.unshift(parent);if(!parent.template)break;
 if(parent.template.startsWith('classic/')){n=countries.indexOf(parent.template.slice(8));if(n<0)throw Error('Неизвестный шаблон');break}
 if(!parent.template.startsWith(man.id+'/')||!all.has(parent.template.slice(man.id.length+1)))throw Error('Нужен отдельный базовый мод: '+parent.template);parent=all.get(parent.template.slice(man.id.length+1))}
 let t=classicTeam(n),merged=tc(t.meta);
 for(let a of anc){for(let [k,v] of Object.entries(a)){if(['behaviour','environment','series'].includes(k))merged[k]={...merged[k],...v};else if(k==='characters')merged[k]=v.map((q,i)=>{let b=merged.characters[i],sup={...b.super,...q.super};if(q.super?.ref)delete sup.id;if(q.super&&'id' in q.super)delete sup.ref;return {...b,...q,super:sup}});else merged[k]=v}
 if(a.names){t.ru=a.names.ru;t.en=a.names.en}if(a.art){if(!filemap.has(a.art.file))throw Error('Нет файла графики');applyArt(t,filemap.get(a.art.file))}t.players.forEach((q,i)=>{if(a.characters?.[i]?.names)Object.assign(q,a.characters[i].names)})}
 if(!template)delete merged.template;
 let artPath=m.art?.file||'graphics/'+m.id+'.art.bin';
 if(!m.art&&filemap.has(artPath)||parsed.some(([p,q])=>p!==path&&q.art?.file===artPath)){let i=0;do{artPath='graphics/'+m.id+'-edit'+(++i)+'.bin'}while(filemap.has(artPath))}
 Object.assign(t,{meta:merged,packId:man.id,man,teamId:m.id,metaPath:path,artPath,templateLess:!template,other:Object.create(null)});
 for(const [key,d] of filemap)if(key!==path&&key!==t.artPath)t.other[key]=b64(d);return t}}
}


function franceExample(){
 let t=classicTeam(3),f=fresh();t.ru=f.ru;t.en=f.en;t.colors=f.colors;t.kit=129
 Object.assign(t.players[0],f.players[0],{reference:LOUIS,refPal:f.players[0].pal})
 let raw=[];badge(raw,f.colors);t.badge=b64(Uint8Array.from(raw.slice(0,3136)));t.badgePal=tone(Uint8Array.from(raw.slice(3136)))
 return t
}
