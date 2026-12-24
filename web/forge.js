'use strict';
(()=>{
const click=(id,fn)=>$(id).onclick=fn, info=s=>micro($('content'),s),row=()=>add('div','','frow'),op=(label,fn,parent)=>btn(label,fn,'soft',parent),read=ForgeTransfer.read
const flagsUI={alpha:false,sym:false},tracks=['Основа','Лицо','Волосы','Аксессуары']
const defaultRef=()=>from64(GAME_DB.teams[team.base].art).slice(8+8207*player,8200+8207*player)
const ref=()=>p.reference?.length===10924?from64(p.reference):defaultRef()
function flat(s){
 let h=from64(s.base)
 for(let entry of s.stack)if(entry.visible)for(let [k,v] of Object.entries(entry.data))set(h,+k,v)
 return h
}
function state(){
 if(!p.studio)p.studio={base:b64(bank),at:0,stack:tracks.slice(1).map(name=>({name,visible:true,data:{}}))}
 return p.studio
}
function reconcile(){
 if(!p.studio)return
 try{
  let s=p.studio
  if(!Number.isInteger(s.at)||s.at<0||s.at>3||s.stack.length!==3||from64(s.base).length!==8192)throw Error()
  for(let l of s.stack)for(let [k,v] of Object.entries(l.data))if(!/^\d+$/.test(k)||+k>=16384||!Number.isInteger(v)||v<0||v>15)throw Error()
  const a=flat(s),base=from64(s.base)
  if(!bank.every((v,i)=>a[i]===v)){
   for(let j=0;j<16384;j++)if(get(a,j)!==get(bank,j)){let l=s.stack.slice().reverse().find(e=>e.visible&&Object.hasOwn(e.data,j));if(l)l.data[j]=get(bank,j);else set(base,j,get(bank,j))}
   s.base=b64(base)
  }
 }catch{delete p.studio;note('Сохранён общий рисунок. Данные слоёв повреждены.')}
}
function syncFlat(){if(p.studio)bank=flat(p.studio)}
function edit(delta,erase=false){
 let s=p.studio,lower=s?from64(s.base):bank
 for(let [k,v] of delta){
  if(k<0)continue
  if(s?.at){let l=s.stack[s.at-1];l.visible=true;if(erase)delete l.data[k];else l.data[k]=v}
  else set(lower,k,v)
 }
 if(s){s.base=b64(lower);syncFlat()}
}
window.studioPen=(map,x,y,w)=>{
 let keys=[map[y*w+x]];if(flagsUI.sym)keys.push(map[y*w+w-1-x])
 for(let k of keys)if(k>=0&&(!flagsUI.alpha||get(bank,k))){
  if(!p.studio){set(bank,k,kind==='erase'?0:ink);continue}
  let s=p.studio,layer=s.stack[s.at-1]
  if(layer){layer.visible=true;if(kind==='erase')delete layer.data[k];else layer.data[k]=ink}
  else{let b=from64(s.base);set(b,k,kind==='erase'?0:ink);s.base=b64(b)}
  let v=get(from64(s.base),k)
  for(let l of s.stack)if(l.visible&&Object.hasOwn(l.data,k))v=l.data[k]
  set(bank,k,v)
 }
}
const origFill=fill
fill=(x,y,v)=>{let b=bank.slice();origFill(x,y,v);let delta=new Map()
 for(let k of maps[index])if(k>=0&&get(b,k)!==get(bank,k)&&(!flagsUI.alpha||get(b,k)))delta.set(k,v)
 bank=b;edit(delta)}
applyGrid=fn=>{record();let {w,h,map}=layers(),old=readGrid().a,delta=new Map()
 map.forEach((k,j)=>{if(k>=0){let v=fn(j%w,Math.floor(j/w),old,w,h,k);if(v!==old[j])delta.set(k,v)}});edit(delta);changed()}
function layerMenu(){
 panel('Слои головы');let s=state()
 info('Сверху видны аксессуары, под ними волосы, лицо и основа. Ластик на верхнем слое открывает нижний рисунок. ZIP получает видимые пиксели, JSON сохраняет слои.')
 for(let i=3;i>=0;i--){
  let r=row(),l=s.stack[i-1]
  btn((s.at===i?'✓ ':'')+tracks[i],()=>{s.at=i;if(l&&!l.visible){record();l.visible=true;syncFlat();p.done=[]}hide();persist();render()},s.at===i?'accent':'soft',r)
  if(i)op(l.visible?'Скрыть':'Показать',()=>{record();l.visible=!l.visible;if(!l.visible&&s.at===i)s.at=0;syncFlat();p.done=[];persist();render();layerMenu()},r)
 }
 let c=add('canvas','','avatar');renderNative(c,team,player,G[index].frame,flip)
 for(let [k,label] of [['alpha','Защитить прозрачные клетки кисти'],['sym','Отражать штрихи по горизонтали']]){let el=flags($('content'),label,'',flagsUI[k]);el.onchange=()=>flagsUI[k]=el.checked}
 op('Объединить видимые слои',()=>ask('Объединение','Скрытые слои будут удалены. Рисунок можно вернуть отменой.',()=>{record();delete p.studio;persist();render()}))
}
click('stack',layerMenu)
const oldGo=go,oldSelect=select,prior=render,priorDraw=draw
let anim=0,mode='run',speed=1,step=0,comparing=false,overlay=false
function pause(){clearInterval(anim);anim=0;$('run').textContent='▶';$('run').setAttribute('aria-pressed','false')}
function reset(){pause();step=0;comparing=false;scaleTo(1,0,0)}
select=n=>{reset();oldSelect(n);reconcile();render()}
go=i=>{reset();oldGo(i)}
function updateLabels(){
 $('pickPose').textContent='Кадр '+fmt(sceneFrame)
 $('stack').textContent=p.studio?.at?tracks[p.studio.at]:'Слои'
 $('progress').textContent=p.done.length+' / 22 ✓'
 $('fill').style.width=p.done.length*100/22+'%'
 $('stepname').textContent=labels[index]+(p.done.includes(base(index))?' ✓':'')
 $('transfer').textContent=[0,1,2,17].includes(index)?'Перенос':'Ракурсы'
}
render=()=>{prior();updateLabels()}
function drawOriginal(){let original=ref(),q={...p,head:b64(original),pal:p.refPal||nativeSlot(player,from64(GAME_DB.teams[team.base].art)).pal},players=team.players.slice();players[player]=q;renderNative($('preview'),{...team,players},player,sceneFrame,flip)}
draw=()=>{priorDraw();if(comparing)drawOriginal()
 if(overlay){let ctx=$('paint').getContext('2d'),a=read(ref(),index);ctx.save();ctx.globalAlpha=.35
 a.a.forEach((v,j)=>{if(v!==get(bank,maps[index][j])){ctx.fillStyle=v?pal()[v]:'#ff7089';ctx.fillRect(j%a.w*24,Math.floor(j/a.w)*24,24,24)}});ctx.restore()}}
function showFrame(){if(comparing)drawOriginal();else preview();updateLabels()}
const clips={run:['Бег',GAME_MOTION.run],kick:['Удар',GAME_MOTION.kick],fall:['Контакт',[0,0,0,33,33,33]],roll:['Кувырок*',[240,241,242,243]],rear:['Спиной*',[12,13]],joy:['Радость*',[252,253]],poses:['Все позы*',order.map(i=>G[i].frame)],own:['Этот ракурс*',[]]}
let names={m01:'Стойка',m20:'Шаг',m21:'Бег',m09:'Удар',m0A:'Действие с мячом',m19:'Локоть',m23:'Подкат',m3B:'Колено',m46:'В воздухе'}
for(let [id,arr] of Object.entries(sequences))clips[id]=[(names[id]||'Движение')+' · '+id.slice(1),arr]
for(let [id,v] of Object.entries(clips))$('loopMode').add(new Option(v[0],id))
function sequence(){return mode==='own'?G[index].frames:clips[mode][1]}
function play(){pause();$('run').textContent='Ⅱ';$('run').setAttribute('aria-pressed','true')
 function tick(){if(!$('shade').hidden||document.hidden)return;let a=sequence();sceneFrame=a[step++%a.length];showFrame()}
 tick();anim=setInterval(tick,(mode==='poses'?470:mode==='run'||mode==='kick'||mode.startsWith('m')?84:165)/speed)}
click('run',()=>anim?pause():play())
$('loopMode').onchange=e=>{mode=e.target.value;step=0;play();if(clips[mode][0].endsWith('*'))note('Обзор поз с условным темпом')}
click('rate',()=>{speed=speed===2?.25:speed*2;$('rate').textContent=speed+'×';if(anim)play()})
click('pickPose',()=>{let m=sceneFrame,i=G.findIndex(g=>g.frames.includes(m));if(i<0)return;go(i);sceneFrame=m;showFrame()})
$('before').onpointerdown=e=>{e.currentTarget.setPointerCapture(e.pointerId);comparing=true;showFrame()}
$('before').onlostpointercapture=$('before').onpointercancel=$('before').onpointerup=()=>{comparing=false;showFrame()}
$('paint').addEventListener('pointerdown',()=>{if(!G[index].frames.includes(sceneFrame)){pause();sceneFrame=G[index].frame;showFrame()}},true)
function anchorMenu(){
 panel('Перенос рисунка')
 info('Выберите исходную позу. Измените причёску в основном ракурсе, затем уточните затылок, анфас и вид в движении. Повторный перенос бережёт ручные правки.')
 for(let i of [0,2,17,1]){let r=row();thumb(r,team,player,G[i].frame);op(labels[i],()=>go(i),r);op('Перенести',()=>transfer(i),r)}
 op('Подсветка отличий · '+(overlay?'вкл':'выкл'),()=>{overlay=!overlay;hide();draw()})
 op('Принять текущую голову за образец',()=>ask('Новый образец','Текущие 26 поз станут основой для сравнения и дальнейших переносов. Сами пиксели сохранятся.',()=>{record();p.reference=b64(bank);p.refPal=p.pal.slice();p.generated={};persist();render()}))
}
function transfer(src,all=false){
 if(p.studio&&p.studio.stack.slice(p.studio.at).some(l=>l.visible&&Object.keys(l.data).length))return note('Для точного переноса выберите верхний слой или объедините слои')
 let cand=ForgeTransfer.propose(ref(),bank,p.done,src,all,p.generated)
 panel('Перенос · '+labels[src]);let rows=cand.filter(v=>v.patch),chosen=new Set(rows.filter(v=>!v.hard)),locked=cand.length-rows.length
 info('Слева текущая поза, справа предложение. Защищено поз с правками или подтверждением — '+locked+'. Сложные повороты включаются вручную.')
 let buttons=row();op('К исходным видам',anchorMenu,buttons);op(all?'Только отличия':'Весь силуэт',()=>transfer(src,!all),buttons)
 if(!rows.length){info('Нет изменений для переноса. Измените выбранный вид или выберите другой источник.');op('Рисовать · '+labels[src],()=>go(src));return}
 let main=row(),apply=btn('',()=>{if(!chosen.size)return;record()
  let delta=new Map();for(let c of chosen)for(let [k,v] of c.patch)delta.set(k,v)
  edit(delta);p.generated ||= {}
  for(let c of chosen)p.generated[c.i]=b64(Uint8Array.from(read(bank,c.i).a))
  p.done=p.done.filter(i=>![...chosen].some(c=>c.i===i))
  hide();persist();render();note('Перенос выполнен. Отмена вернёт все позы.')},'accent',main)
 let toggle=op('Все',()=>{if(chosen.size===rows.length)chosen.clear();else rows.forEach(v=>chosen.add(v));refresh()},main)
 let grid=add('div','','pairs')
 for(let c of rows){
  let b=btn('',()=>{chosen.has(c)?chosen.delete(c):chosen.add(c);refresh()},'',grid),r=add('div','','twins',b)
  thumb(r,team,player,G[c.i].frame);let q=team.players.slice();q[player]={...p,head:b64(c.a)};thumb(r,{...team,players:q},player,G[c.i].frame)
  add('small',(c.hard?'◇ ':'')+labels[c.i],'',b);c.ui=b
 }
 function refresh(){apply.textContent='Применить · '+chosen.size;apply.disabled=!chosen.size;toggle.textContent=chosen.size===rows.length?'Снять все':'Все';for(let c of rows){c.ui.classList.toggle('picked',chosen.has(c));c.ui.setAttribute('aria-pressed',chosen.has(c))}}
 refresh()
}
click('transfer',anchorMenu)
let tx=0,ty=0,points=new Map(),gesture=null
function scaleTo(z,x,y){zoom=Math.max(1,Math.min(5,z));let c=$('paint'),a=c.offsetWidth*(zoom-1)/2,b=c.offsetHeight*(zoom-1)/2;tx=Math.max(-a,Math.min(a,x));ty=Math.max(-b,Math.min(b,y));c.style.transform='translate('+tx+'px,'+ty+'px) scale('+zoom+')';$('mag').textContent=zoom.toFixed(1).replace('.0','')+'×'}
function resetView(){scaleTo(1,0,0);pause()}
$('mag').onclick=()=>scaleTo(zoom>=3?1:Math.floor(zoom)+1,0,0)
let cv=$('paint')
function distance(){let [a,b]=[...points.values()];return [Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1,(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2]}
cv.onpointerdown=e=>{
 points.set(e.pointerId,e);cv.setPointerCapture(e.pointerId)
 if(points.size===1&&!gesture){paint(e,true);return}
 if(points.size===2){
 if(stroke){stroke=null;let old=undo.pop();bank=from64(old.head);p.studio=old.studio;sync();$('glass').style.display='none';draw()}
 gesture=[...distance(),zoom,tx,ty]
 }}
cv.onpointermove=e=>{if(!points.has(e.pointerId))return;points.set(e.pointerId,e)
 if(gesture&&points.size===2){let [d,x,y]=distance(),[d0,x0,y0,z,a,b]=gesture;scaleTo(z*d/d0,a+x-x0,b+y-y0)}
 else if(!gesture&&stroke?.id===e.pointerId)paint(e,false)}
cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{points.delete(e.pointerId);if(!points.size)gesture=null;end(e)}
function cut(stamp){
 panel('Конструктор деталей')
 info('Укажите два угла на рисунке. Сдвиньте фрагмент стрелками, отразите или сохраните в библиотеке команды. Пустые клетки детали не стирают фон.')
 let {w,h,a,map}=readGrid(),c=add('canvas','','cutGrid');c.width=w*16;c.height=h*16
 let start,box,dx=0,dy=0,out,mirrored=false,duplicate=false,valid=true
 let bar=row(),r=row(),status=add('small','','fieldNote'),label=str($('content'),'Название детали','В библиотеке сохраняются индексы палитры и привязка.',p.ru+' · '+labels[index],38)
 function piece(){
  if(stamp)return stamp
  let [x,y,X,Y]=box,arr=[];for(let j=y;j<=Y;j++)for(let i=x;i<=X;i++)arr.push(a[j*w+i])
  return {x,y,w:X-x+1,h:Y-y+1,arr}
 }
 function update(){
  let ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);out=a.slice();valid=true
  if(box){
   let s=piece()
   if(!duplicate&&!stamp)for(let y=0;y<s.h;y++)for(let x=0;x<s.w;x++)out[(s.y+y)*w+x+s.x]=0
   s.arr.forEach((v,j)=>{if(!v)return;let x=s.x+dx+(mirrored?s.w-1-j%s.w:j%s.w),y=s.y+dy+Math.floor(j/s.w)
    if(x<0||x>=w||y<0||y>=h||map[y*w+x]<0)valid=false;else out[y*w+x]=v})
  }
  let colors=pal()
  out.forEach((v,j)=>{ctx.fillStyle=map[j]<0?'#14201e':v?colors[v]:(j%w+Math.floor(j/w))%2?'#405452':'#49615f';ctx.fillRect(j%w*16,Math.floor(j/w)*16,16,16)})
  if(box){let s=piece();ctx.strokeStyle=valid?'#c1ff75':'#ff9678';ctx.lineWidth=2;ctx.strokeRect((s.x+dx)*16+1,(s.y+dy)*16+1,s.w*16-2,s.h*16-2)}
  status.textContent=!box?'Выделите фрагмент или откройте сохранённую деталь.':valid?'Сдвиг по X '+dx+' · по Y '+dy:'За пределами головы. Сдвиньте деталь.'
  apply.disabled=!valid||!box;save.disabled=!box
 }
 c.onpointerdown=e=>{
  let x=Math.min(w-1,Math.floor(e.offsetX*w/c.clientWidth)),y=Math.min(h-1,Math.floor(e.offsetY*h/c.clientHeight))
  if(stamp){dx=x-stamp.x;dy=y-stamp.y;update();return}
  dx=dy=0
  if(!start){start=[x,y];box=[x,y,x,y]}else{box=[Math.min(x,start[0]),Math.min(y,start[1]),Math.max(x,start[0]),Math.max(y,start[1])];start=null}
  update()
 }
 if(stamp){box=true;label.value=stamp.name;dx=Math.max(0,Math.min(w-stamp.w,stamp.x))-stamp.x;dy=Math.max(0,Math.min(h-stamp.h,stamp.y))-stamp.y}
 for(let [s,x,y] of [['←',-1,0],['↑',0,-1],['↓',0,1],['→',1,0]])op(s,()=>{dx+=x;dy+=y;update()},bar)
 op('Отразить',()=>{mirrored=!mirrored;update()},r)
 if(!stamp){let d=op('Переместить',()=>{duplicate=!duplicate;d.textContent=duplicate?'Копировать':'Переместить';update()},r)}
 let actions=row()
 let apply=btn('Применить',()=>{hide();applyGrid((x,y)=>out[y*w+x])},'accent',actions)
 let save=op('Сохранить деталь',()=>{let s=piece();if(!s.arr.some(Boolean))return note('Выбраны пустые клетки')
  team.partsBook ||= [];if(team.partsBook.length>=96)return note('В библиотеке уже 96 деталей')
  let arr=s.arr.map((v,j)=>mirrored?s.arr[Math.floor(j/s.w)*s.w+s.w-1-j%s.w]:v)
  team.partsBook.unshift({...s,arr,name:label.value.trim()||p.ru,x:s.x+dx,y:s.y+dy});persist();cut()},actions)
 update()
 add('h3','Детали команды')
 let library=team.partsBook||[]
 if(!library.length)info('Сохранённые детали можно применить на любом из шести игроков.')
 library.forEach((v,i)=>{let r=row(),img=add('canvas','','part',r);putPixels(img,v.arr,pal(),v.w,v.h)
 op(v.name,()=>cut(v),r);op('×',()=>ask('Убрать деталь?',v.name,()=>{team.partsBook.splice(i,1);persist();cut()}),r)})
}
click('cut',()=>cut())
function review(){
 persist();panel('Проверка команды')
 let issues=ForgeTransfer.inspect(team)
 let count=team.players.reduce((n,q)=>n+q.done.length,0)
 add('h3',count+' из 132 отмечены вручную')
 info('Проверено 22 рисунка каждого футболиста. Четыре связанных вида используют те же тайлы. Одиночный пиксель или цвет формы могут быть авторским решением.')
 btn('Проверить сборку ZIP',ClubVault.action(()=>Fitting.checkedDownload(team)),'accent')
 if(!issues.length)info('Нет пустых поз, одиночных пикселей и цветов формы на голове.')
 for(let [n,q] of team.players.entries()){
  let list=issues.filter(x=>x.n===n),d=add('details','','personDetails'),s=add('summary','','',d);thumb(s,team,n);add('b',q.ru,'',s);add('small',list.length+' подсказок','',s);d.open=player===n
  for(let {i,reason} of list){let b=btn('',()=>{select(n);go(i)},'diagnostic',d);thumb(b,team,n,G[i].frame);add('span',labels[i]+' · '+reason,'',b)}
 }
}
click('review',review)
function supers(){
 panel('Суперудары');info('Настройте назначение и силу. Перед переходом в конструктор сохраните изменения состава.');btn('Создать свой удар',()=>ShotWorkshop.open(),'accent')
 let changes=[],extra=ownedReference(team)
 for(let [n,q] of team.players.entries()){
  let base=GAME_DB.teams[team.base].meta.characters[n].super||{},s=team.meta.characters?.[n]?.super||base
  let r=group($('content'),(n+1)+' · '+q.ru,''),list=Object.entries(CAPTIONS.supers)
  for(let [k,v] of Object.entries(extra))list.push([k,v])
  let mode=choose(r,'Суперудар','',list,s.ref??s.id??0),power=qty(r,'Сила','Прибавка при срабатывании.',s.power??base.power??0)
  changes.push(()=>{let o={power:power()};if(mode.value.includes('/'))o.ref=mode.value;else o.id=+mode.value;return o})
 }
 btn('Сохранить',()=>{try{let m=tc(team.meta);m.characters=team.players.map((q,i)=>({...m.characters?.[i],super:changes[i]()}));checkMeta(gameMeta({...team,meta:m}));team.meta=m;persist();hide();note('Суперудары сохранены')}catch(e){note(e.message)}},'accent')
}
click('supers',supers)
function migrate(t){
 ClubVault.formatCheck(t)
 if(t.badge)return t
 const freshTeam=classicTeam(t.base)
 Object.assign(freshTeam,{ru:t.ru,en:t.en,players:t.players,colors:t.colors})
 let a=Array(8+6*8207).fill(0);badge(a,t.colors)
 if(a.length===52425){freshTeam.badge=b64(Uint8Array.from(a.slice(startBadge,startBadge+3136)));freshTeam.badgePal=tone(Uint8Array.from(a.slice(startBadge+3136)))}
 return freshTeam
}
async function fromOther(t){
 let x=migrate(tc(t));await ClubVault.openImport(x);hide();note('Открыта отдельная копия')
}
window.importStudioDraft=fromOther
click('france',()=>ask('Франция · Луи','Откроется отдельная команда на основе Германии. Первый игрок — Луи, остальные пять сохраняют исходную внешность.',ClubVault.action(async()=>{
 let t=franceExample()
 await ClubVault.openImport(t,0)
})))
function recover(){
 panel('Перенос проекта')
 info('В TeamForge или Ателье скачайте проект JSON и откройте его здесь. Создаётся независимая копия. У Ателье характеристики и суперудары берутся из выбранной сборной.')
 btn('Открыть JSON',()=>inputFile('.json',async f=>{if(f.size>32e6)throw Error('Файл больше 32 МБ');await fromOther(JSON.parse(await f.text()))}),'accent')
 op('Мод или PNG',filesMenu);op('Резервная копия коллекции',ClubVault.action(ClubVault.library))
 for(let k of Object.keys(localStorage).filter(k=>k==='atelier2:current'||k.startsWith('atelier2:save-'))){try{let t=JSON.parse(localStorage[k]);op('Ателье · '+t.ru,ClubVault.action(()=>fromOther(t)))}catch{}}
 if(indexedDB.databases)indexedDB.databases().then(async dbs=>{
  if(!dbs.find(d=>d.name==='goal4.teamforge.club-vault'))return
  let req=indexedDB.open('goal4.teamforge.club-vault')
  req.onsuccess=()=>{let db=req.result;if(!db.objectStoreNames.contains('clubs')){db.close();return}
   let q=db.transaction('clubs').objectStore('clubs').getAll()
   q.onsuccess=()=>{if($('heading').textContent==='Перенос проекта')for(let r of q.result)op('TeamForge · '+r.name,ClubVault.action(()=>fromOther(JSON.parse(r.json))));db.close()}
  }
 }).catch(()=>{})
}
click('recover',recover)
function menu(){
 panel('Мастерская')
 let list=add('div','','choices')
 for(let [id,label] of [['collection','Мои команды'],['france','Франция · пример'],['newBase','Взять за основу'],['recover','Перенос проекта'],['rosterMeta','Игроки и навыки'],['supers','Суперудары'],['teamAttrs','Команда и форма'],['emblemEdit','Эмблема'],['bodyEdit','Слои тела'],['fitting','Примерочная'],['bulkTool','Быстрые правки'],['aiTool','Помощник'],['review','Проверка'],['guide','Справка'],['share','Файлы']])op(label,()=>{hide();$(id).click()},list)
 if(!$('revertTool').hidden)op('Отменить правку',()=>$('revertTool').click(),list)
 info('Звёздочка у движения означает обзор поз с условным темпом. Зажмите «Было» для сравнения с образцом. Кнопка кадра открывает соответствующую голову.')
}
click('menu',menu)
const oldOptions=$('options').onclick
click('options',()=>{oldOptions();op('Исходные ракурсы и подсветка',anchorMenu);op('Перенос проекта',recover)})
const oldFiles=$('share').onclick
click('share',()=>{oldFiles();let b=op('Проверить рисунки',review);$('content').prepend(b)})
$('share').lastChild.textContent='Файлы'
$('recover').textContent='Перенос проекта'
$('loopMode').title='Звёздочка — обзор поз с условным темпом'
const narrow=matchMedia('(max-width:700px)')
function moveStatus(){if(narrow.matches)$('share').before($('vaultStatus'));else document.querySelector('.studioNav').append($('vaultStatus'))}
moveStatus();narrow.addEventListener('change',moveStatus)
window.TeamForgeReady.then(()=>{reconcile();render()})
})()
