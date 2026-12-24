'use strict';
const icons={down:'M6 9l6 6 6-6',share:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',flip:'M12 3v18M8 5 2 18h6zM16 5l6 13h-6z',full:'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',x:'M5 5l14 14M19 5 5 19',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',tune:'M4 7h3m4 0h9M4 17h9m4 0h3M7 5h4v4H7zM13 15h4v4h-4z',pen:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4',erase:'M3 13 13 3l8 8-10 10H8l-5-5zM7 9l9 9m-6 3h11',bucket:'M3 12 13 2l9 9-10 10zM3 3l9 9M3 12h17M21 16q-4 5 0 5 3 0 0-5',drop:'M15 5l4-3 3 3-4 4M12 4l8 8M14 6 4 16l-1 5 5-1L18 10',undo:'M9 5l-6 6 6 6M3 11h11q7 0 7 8',redo:'M15 5l6 6-6 6M21 11H10q-7 0-7 8',color:'M12 3a9 9 0 1 0 0 18q3 0 2-3t3-3q5 0 4-5t-9-7M7 10h.2M12 7h.2M17 10h.2M8 15h.2'}
function icon(i){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>'}
document.querySelectorAll('i').forEach(e=>e.innerHTML=icon(e.dataset.i))
let timer,loop,kind='pen',ink=10,player=0,p,bank,index,team,undo=[],redo=[],stroke=null,flip=false,showGrid=true,ghost=false,tooltip,copy,zoom=1,sceneFrame=0;
function note(s){$('toast').hidden=false;$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,2900)}
function hide(){clearInterval(loop);if($('fieldCanvas')){sceneFrame=G[index].frame;preview()}$('shade').hidden=true;document.body.style.overflow='';$('content').replaceChildren()}
window.backStep=()=>{if(!$('shade').hidden){hide();return true}return false}
function panel(title,html=''){hide();$('heading').textContent=title;$('content').innerHTML=html;$('shade').hidden=false;document.body.style.overflow='hidden';$('panel').scrollTop=0;return $('content')}
$('shade').onclick=e=>{if(e.target===$('shade'))hide()};$('close').onclick=hide;
function btn(title,fn,cls='',parent=$('content')){let b=document.createElement('button');b.textContent=title;b.className=cls;b.onclick=fn;parent.append(b);return b}
function add(tag,txt='',cls='',par=$('content')){let b=document.createElement(tag);b.className=cls;b.textContent=txt;par.append(b);return b}
function ask(title,body,ok){panel(title);add('p',body);btn('Подтвердить',()=>{hide();ok()},'accent');btn('Отмена',hide)}
function pal(q=p){return nativePalette(q,team.base)}
function persist(){p.head=b64(bank);p.pose=index;try{atelierStore.setItem('current',JSON.stringify(team));atelierStore.setItem('player',String(player))}catch(e){note('Хранилище заполнено. Сохраните проект в файл.')}}
const histories=new WeakMap()
function select(n){if(window.resetView)resetView();if(p)histories.set(p,[undo,redo]);player=n;p=team.players[n];index=p.pose;bank=from64(p.head);[undo,redo]=histories.get(p)||[[],[]];sceneFrame=G[index].frame;hide();persist();render()}
function go(i){if(window.resetView)resetView();index=i;sceneFrame=G[i].frame;hide();persist();render()}
function base(i){return linked[i]??i}
function layers(){let w=G[index].box[2],h=G[index].box[3];return {w,h,map:maps[index]}}
function preview(){drawPlayer($('preview'),bank,pal(),sceneFrame,team.base,player===5,flip)}
function draw(){
 const {w,h,map}=layers(),cv=$('paint'),s=24;if(cv.width!==w*s||cv.height!==h*s){cv.width=w*s;cv.height=h*s}
 let ctx=cv.getContext('2d'),colors=pal()
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let k=map[j*w+i],v=get(bank,k)
  ctx.fillStyle=k<0?'#192227':v?colors[v]:(i+j)%2?'#475962':'#50636d';ctx.fillRect(i*s,j*s,s,s)
  if(ghost&&k>=0&&!v&&get(demo,k)){ctx.fillStyle=colors[get(demo,k)];ctx.globalAlpha=.32;ctx.fillRect(i*s,j*s,s,s);ctx.globalAlpha=1}
  if(showGrid&&k>=0){ctx.strokeStyle='#09151c50';ctx.lineWidth=1;ctx.strokeRect(i*s+.5,j*s+.5,s,s)}
 }
 preview()
}
function swatches(){
 let el=$('pal');el.replaceChildren();let colors=pal()
 for(let n of [1,2,7,8,9,10,11,0,3,4,5,6,12,13,14,15]){
  let a=btn('',()=>{if(n===0)kind='erase';else{if(n===ink&&kind==='pen'&&n>=7&&n<=11){editColor(n);return}ink=n;if(kind==='erase'||kind==='drop')kind='pen'}sync()},'',el);
  a.dataset.n=n;a.setAttribute('aria-label',n?'Цвет '+n:'Прозрачный');if(n){a.style.background=colors[n];if(n>=7&&n<=11)a.classList.add('custom')}else a.innerHTML=icon('erase')
 }
 sync()
}
function sync(){
 for(let a of $('tools').children){a.classList.toggle('on',a.id===kind)}
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
 for(let a of $('pal').children)a.classList.toggle('chosen',+a.dataset.n===(kind==='erase'?0:ink))
}
function render(){
 $('who').textContent=team.ru;$('name').textContent=p.ru;$('role').textContent='№ '+(player+1)+' · '+(player===5?'Вратарь':'Полевой')
 document.querySelector('.crest').style.background='linear-gradient(90deg,'+team.colors[0]+' 33%,'+team.colors[1]+' 33% 66%,'+team.colors[2]+' 66%)'
 $('source').textContent=gameSource==='hosted'?'T358 · оригинал':gameSource==='local'?'T358 · свой файл':'Пример · + T358'
 $('stepname').textContent=labels[index];$('progress').textContent=(p.done.includes(base(index))?'✓ ':'')+(order.indexOf(base(index))+1)+' / 22'
 $('fill').style.width=((order.indexOf(base(index))+1)*100/22)+'%';$('hint').textContent=hints[index]
 $('next').innerHTML=(p.done.length===22?'К составу':order.indexOf(base(index))===21?'Завершить':'Готово')+' '+icon('right')
 $('prev').disabled=index===0;swatches();draw()
}
const snapshot=()=>({head:b64(bank),pal:[...p.pal],done:[...p.done],i:index});
function record(){undo.push(snapshot());if(undo.length>48)undo.shift();redo=[]}
function changed(){p.done=p.done.filter(i=>i!==base(index));persist();render()}
function historyStep(src,dest){if(!src.length)return;dest.push(snapshot());const v=src.pop();p.pal=v.pal;p.done=v.done;bank=from64(v.head);go(v.i)}
for(let [id,title] of Object.entries({pen:'Карандаш',erase:'Ластик',bucket:'Заливка',drop:'Пипетка',undo:'Отменить',redo:'Повторить',color:'Изменить цвет'})){
 if(['undo','color'].includes(id))add('div','','sep',$('tools'))
 let a=btn('',()=>{if(id==='undo')return historyStep(undo,redo);if(id==='redo')return historyStep(redo,undo);if(id==='color')return editColor(ink>=7&&ink<=11?ink:7);kind=id;sync()},'',$('tools'));a.id=id;a.title=title;a.setAttribute('aria-label',title);a.innerHTML=icon(id)
}
function editColor(n){
 panel('Цвета игрока','<p>Пять личных оттенков общие для всех поз. Первые три также меняют цвет кожи на теле.</p>')
 let list=add('div','','split'),inputs=[];const q=[...p.pal]
 for(let j=0;j<5;j++){let l=add('label',['Свет','Тон','Тень','Волосы','Блик'][j],'',list),a=add('input','','',l);a.type='color';a.value=q[j];a.oninput=()=>{q[j]=a.value;ink=j+7;redraw()};inputs.push(a)}
 const c=add('canvas');c.width=72;c.height=64;c.style='background:#215b49;margin:auto;width:180px;border-radius:12px';function redraw(){drawPlayer(c,bank,pal({pal:q}),sceneFrame,team.base,player===5,flip)}redraw()
 btn('Применить',()=>{record();p.pal=q;kind='pen';hide();persist();render()},'accent')
 btn('Вернуть исходную палитру',()=>{inputs.forEach((v,i)=>v.value=q[i]=basic[7+i]);redraw()})
}
function fill(x,y,v){let {w,h,map}=layers(),a=y*w+x,old=get(bank,map[a]);if(old===v)return;let queue=[a];while(queue.length){let k=queue.pop();if(map[k]<0||get(bank,map[k])!==old)continue;set(bank,map[k],v);if(k>=w)queue.push(k-w);if(k<w*(h-1))queue.push(k+w);if(k%w)queue.push(k-1);if(k%w<w-1)queue.push(k+1)}}
function paint(e,first){
 let cv=$('paint'),r=cv.getBoundingClientRect(),{w,h,map}=layers(),size=Math.min(r.width/w,r.height/h),x=Math.floor((e.clientX-r.left-(r.width-w*size)/2)/size),y=Math.floor((e.clientY-r.top-(r.height-h*size)/2)/size);
 if(x<0||y<0||x>=w||y>=h||map[y*w+x]<0){if(first)note('Затемнённая область вне тайлов головы');return}
 if(first&&kind==='drop'){let v=get(bank,map[y*w+x]);kind=v?'pen':'erase';if(v)ink=v;sync();return}
 if(first){record();stroke={id:e.pointerId,x,y};cv.setPointerCapture(e.pointerId)}
 if(!stroke)return;
 if(kind==='bucket'){if(first)fill(x,y,ink)}
 else{
  let dx=x-stroke.x,dy=y-stroke.y,n=Math.max(1,Math.abs(dx),Math.abs(dy));
  for(let i=0;i<=n;i++){let ix=stroke.x+Math.round(dx*i/n),iy=stroke.y+Math.round(dy*i/n);set(bank,map[iy*w+ix],kind==='erase'?0:ink)}
 }
 stroke.x=x;stroke.y=y;draw()
 let box=$('glass'),ctx=$('lens').getContext('2d');box.style.display='block';box.style.left=x<w/2?'auto':'6px';box.style.right=x<w/2?'6px':'auto';ctx.fillStyle='#192227';ctx.fillRect(0,0,84,84);ctx.imageSmoothingEnabled=false;ctx.drawImage(cv,(x-3)*24,(y-3)*24,168,168,0,0,84,84);ctx.strokeStyle='#c0f780';ctx.lineWidth=2;ctx.strokeRect(36,36,12,12)
}
$('paint').onpointerdown=e=>{if(!stroke)paint(e,true)}
$('paint').onpointermove=e=>{if(stroke?.id===e.pointerId)paint(e,false)}
function end(e){if(stroke?.id===e.pointerId){stroke=null;$('glass').style.display='none';changed()}}
$('paint').onpointerup=end;$('paint').onlostpointercapture=end;$('paint').onpointercancel=end;
$('prev').onclick=()=>go(order[Math.max(0,order.indexOf(base(index))-1)])
$('next').onclick=()=>{
 if(maps[index].filter(k=>get(bank,k)).length<8){note('Нужно хотя бы 8 видимых пикселей');return}
 if(!p.done.includes(base(index)))p.done.push(base(index));persist()
 if(p.done.length===22){render();squad();return}
 let at=order.indexOf(base(index));go(order.slice(at+1).find(i=>!p.done.includes(i))??order.find(i=>!p.done.includes(i)))
}
$('mirror').onclick=()=>{flip=!flip;preview()}
$('step').onclick=()=>{panel('Все ракурсы','<p>22 рисунка дают 26 вариантов. Значок ↔ отмечает общие тайлы. Правки на них видны в обеих позах.</p>');let grid=add('div','','frames');G.forEach((g,i)=>{let b=btn('',()=>go(i),(index===i?'active ':'')+(p.done.includes(base(i))?'done':''),grid);let c=add('canvas','','',b);c.width=24;c.height=24;const [,,w,h]=g.box,ctx=c.getContext('2d'),colors=pal();maps[i].forEach((k,j)=>{if(get(bank,k)){ctx.fillStyle=colors[get(bank,k)];ctx.fillRect(j%w+(24-w)/2,Math.floor(j/w)+(24-h)/2,1,1)}});add('span',fmt(g.frame)+(i in linked?' ↔':''),'',b)})}
function readGrid(){let {w,h,map}=layers();return {w,h,a:map.map(k=>get(bank,k))}}
function applyGrid(fn){record();let {w,h,map}=layers(),old=readGrid().a;map.forEach((k,j)=>set(bank,k,fn(j%w,Math.floor(j/w),old,w,h,k)));changed()}
$('options').onclick=()=>{
 panel('Правка головы','<p>Тело заблокировано. Меняются только пиксели головы и личная палитра.</p>')
 btn('Выделить и сдвинуть фрагмент',region)
 btn('Мои детали · волосы, глаза, лицо',partsShelf)
 btn('Импорт головы из PNG',importPNG)
 btn('Заменить цвет во всех ракурсах',replaceInk)
 let r=add('div','','split')
 btn(showGrid?'Скрыть сетку':'Показать сетку',()=>{showGrid=!showGrid;hide();draw()},'',r)
 btn(ghost?'Убрать образец':'Подложить Луи',()=>{ghost=!ghost;hide();draw()},'',r)
 r=add('div','','split')
 btn('Копировать',()=>{copy=readGrid();hide();note('Ракурс скопирован')},'',r)
 btn('Вставить',()=>{hide();applyGrid((x,y)=>x<copy.w&&y<copy.h?copy.a[y*copy.w+x]:0)},'',r).disabled=!copy
 btn('Взять за основу главный ракурс',()=>{hide();applyGrid((x,y)=>y<16?get(bank,maps[0][y*24+x]):0)}).disabled=index===0
 btn('Отразить по горизонтали',()=>{hide();applyGrid((x,y,a,w)=>a[y*w+w-1-x])})
 let moves=add('div','','split');for(const [s,dx,dy] of [['←',-1,0],['↑',0,-1],['↓',0,1],['→',1,0]])btn(s,()=>{hide();applyGrid((x,y,a,w,h)=>x-dx<0||x-dx>=w||y-dy<0||y-dy>=h?0:a[(y-dy)*w+x-dx])},'',moves)
 btn('Вернуть образец в этот ракурс',()=>{hide();applyGrid((x,y,a,w,h,k)=>get(demo,k))})
 btn('Очистить этот ракурс',()=>{hide();applyGrid(()=>0)},'warn')
 btn('Нарисовать игрока с нуля',()=>ask('Чистая голова','Все ракурсы этого игрока очистятся. Включится полупрозрачная подсказка. Её можно выключить в «Ещё».',()=>{record();bank=bytes(8192);p.done=[];ghost=true;go(0)}),'warn')
}
function field(){
 panel('На поле');let wrap=add('div','','pitch'),cv=add('canvas','','',wrap);cv.id='fieldCanvas';cv.width=72;cv.height=64
 let status=add('p'),controls=add('div','','split'),running=false
 let slider=add('input');slider.type='range';slider.min=0;slider.max=frames.length-1;slider.value=frames.indexOf(sceneFrame)
 function update(n){slider.value=(n+frames.length)%frames.length;sceneFrame=frames[+slider.value];const j=G.findIndex(g=>g.frames.includes(sceneFrame));status.textContent=labels[j]+' · '+fmt(sceneFrame)+' · '+(+slider.value+1)+' из 136';drawPlayer(cv,bank,pal(),sceneFrame,team.base,player===5,flip);preview()}
 slider.oninput=()=>update(+slider.value)
 btn('←',()=>update(+slider.value-1),'',controls)
 let auto=btn('Обзор поз',()=>{running=!running;auto.textContent=running?'Пауза':'Обзор поз';clearInterval(loop);if(running)loop=setInterval(()=>update(+slider.value+1),380)},'',controls)
 btn('→',()=>update(+slider.value+1),'',controls);update(+slider.value)
 btn('Рисовать эту голову',()=>go(G.findIndex(g=>g.frames.includes(sceneFrame))),'accent')
 add('p',game?'Геометрия T358 · '+nation[team.base]+'. Обзор идёт по номерам кадров.':'Упрощённое тело. Подключите данные игры для точных поз и перекрытий.')
 btn(game?'Источники графики T358':'Подключить Goal 4',dataPanel)
}
$('full').onclick=field
function inputFile(mode,callback){const f=$('pick');f.value='';f.accept=mode;f.onchange=async()=>{if(!f.files.length)return;try{note('Читаю файл…');await callback(f.files[0])}catch(e){note('Ошибка. '+e.message)}};f.click()}
function dataPanel(){
 panel('Графика Goal 4');
 add('p',gameSource==='hosted'?'Оригинальная графика Goal 4 v0.7.1 (T358) уже подключена с этого сайта: тела, слои и палитры всех 14 команд. Файлы загружать не нужно.':gameSource==='local'?'Подключён ваш файл T358 v0.7.1; точный SHA-256 проверен.':'Оригинальная графика сайта не загрузилась; показан условный пример. Можно повторить загрузку страницы или открыть точный файл T358.');
 if(hostedGame)btn('Вернуться к графике сайта',()=>{atelierStore.removeItem('t358');game=hostedGame;gameSource='hosted';hide();render()}).disabled=gameSource==='hosted';
 btn('Подключить свой ZIP или BIN',()=>inputFile('*/*',async file=>{await loadGame(file);hide();render();note('Подключены игровые позы T358')}),'accent');
 add('p','Игровые ресурсы уже находятся на этом сайте с разрешения автора. Подключённый вручную файл остаётся на устройстве. В экспорт исходные файлы игры не включаются.');
 if(!hostedGame&&game)btn('Вернуться к примеру',()=>{atelierStore.removeItem('t358');game=null;gameSource='example';hide();render()});
}
$('source').onclick=dataPanel
function squad(){
 panel('Раздевалка');locker();
 let a=add('div','','split');btn('Настроить команду',settings,'',a);btn('Мои проекты',projects,'',a)
 btn('Имена игроков',names);btn('Скопировать внешность игрока',clonePlayer)
}
$('squad').onclick=$('playerPick').onclick=squad
function textField(parent,label,v,max){let l=add('label',label,'',parent),f=add('input','','',l);f.maxLength=max;f.value=v;return f}
function settings(){
 panel('Команда');let r=add('div','','split'),ru=textField(r,'Название RU',team.ru,16),en=textField(r,'Название EN',team.en,16)
 let sel=add('select','','',add('label','Основа команды'));nation.forEach((s,i)=>sel.add(new Option(s,i)));sel.value=team.base
 add('p','От основы зависят игровые тела, поведение, характеристики и суперудары. Форму выберите в самой игре.')
 add('h3','Цвета эмблемы');r=add('div','','split');let vals=team.colors.map((v,i)=>{let a=add('input','','',r);a.type='color';a.value=v;return a})
 btn('Сохранить',()=>{try{let t=validate({...team,ru:ru.value.trim(),en:en.value.trim(),base:+sel.value,colors:vals.map(x=>x.value)});Object.assign(team,t);persist();render();squad()}catch(e){note('Название до 16 букв, допустимы цифры, пробел и дефис.')}},'accent')
 btn('Имена игроков',names)
}
function names(){
 panel('Имена игроков');let inputs=team.players.map((q,i)=>{let row=add('div','','split');return [textField(row,(i+1)+' · RU',q.ru,8),textField(row,'EN',q.en,8)]})
 btn('Применить',()=>{try{let ps=team.players.map((q,i)=>({...q,ru:inputs[i][0].value.trim(),en:inputs[i][1].value.trim()}));validate({...team,players:ps});ps.forEach((q,i)=>Object.assign(team.players[i],q));persist();render();squad()}catch(e){note('Имя от 1 до 8 букв, допустимы цифры, пробел и дефис.')}},'accent')
}
function projects(){
 panel('Мои проекты');add('p','Текущая команда сохраняется автоматически. Перед переключением она остаётся в списке на телефоне.')
 function swap(t){try{atelierStore.setItem('save-'+team.id,JSON.stringify(team));atelierStore.removeItem('save-'+t.id);team=t;ghost=false;select(0)}catch(e){note('Недостаточно места. Сохраните проект в файл.')}}
 btn('+ Новая команда',()=>{let t=fresh();t.ru='Новая команда';t.en='New Team';t.players.forEach((q,i)=>{q.ru='Игрок '+(i+1);q.en='Player '+(i+1)});swap(t);settings()},'accent')
 if(hostedGame)btn('Оригинальная команда · новая копия',()=>{panel('Основы Goal 4 v0.7.1');add('p','Создаётся отдельный проект с оригинальными головами, именами и палитрами всех шести игроков. Текущий проект сохраняется. Эмблема остаётся редактируемым образцом Ателье.');nation.forEach((name,n)=>btn(name,()=>{try{swap(officialTeam(n));note('Создана отдельная копия команды')}catch(e){note(e.message)}}))});
 btn('Импорт ZIP из Ателье',()=>importMod(swap))
 btn('Открыть файл проекта',()=>inputFile('*/*',async f=>{if(f.size>250000)throw Error('Выберите JSON из Ателье');let t=validate(JSON.parse(await f.text()));if(t.id===team.id||atelierStore.getItem('save-'+t.id))t.id=fresh().id;swap(t);note('Проект открыт')}))
 btn('Сохранить проект в файл',backup)
 for(let key of Object.keys(atelierStore).filter(k=>k.startsWith('save-'))){const t=JSON.parse(atelierStore.getItem(key));let row=add('div','','split');btn(t.ru,()=>swap(t),'',row);let remove=btn('Удалить',()=>ask('Удалить проект?',t.ru+' будет удалена из памяти этого приложения.',()=>{atelierStore.removeItem(key);projects()}),'warn',row);remove.style.flex='0 0 90px'}
}
function send(name,mime,a){
 if(window.Atelier){Atelier.save(name,mime,b64(a));return}
 const el=document.createElement('a');el.href=URL.createObjectURL(new Blob([a],{type:mime}));el.download=name;el.click();setTimeout(()=>URL.revokeObjectURL(el.href),10000)
}
function backup(){persist();send(team.id+'.json','application/json',utf(JSON.stringify(team)))}
function sheet(){
 const c=document.createElement('canvas');c.width=624;c.height=24;const ctx=c.getContext('2d'),colors=pal()
 maps.forEach((map,i)=>{let w=G[i].box[2];map.forEach((k,j)=>{if(get(bank,k)){ctx.fillStyle=colors[get(bank,k)];ctx.fillRect(i*24+j%w,Math.floor(j/w),1,1)}})})
 send(team.id+'-p'+(player+1)+'.png','image/png',from64(c.toDataURL().split(',')[1]))
}
function exportPanel(){
 persist();panel('Экспорт')
 const count=team.players.filter(q=>q.done.length===22).length;
 add('h3',team.ru+' · '+count+' из 6 готовы')
 const similar=team.players.map(q=>{let a=from64(q.head);return order.filter(i=>maps[i].every(k=>get(a,k)===get(demo,k))).length})
 if(similar.some(Boolean))add('p','Ракурсы с рисунком Луи · '+team.players.map((q,i)=>q.ru+' '+similar[i]).join(' / '))
 const untouched=team.players.filter(q=>q.head===LOUIS).length
 if(untouched)add('p','Исходный образец Луи остался у игроков: '+team.players.map((q,i)=>q.head===LOUIS?i+1:null).filter(Boolean).join(', ')+'.','warn')
 const missing=[]
 team.players.forEach((q,i)=>{const a=from64(q.head);for(let j of order)if(maps[j].filter(k=>get(a,k)).length<8)missing.push([i,j])})
 if(missing.length){add('p','Ракурсов с менее чем 8 пикселями: '+missing.length+'. Сначала заполните их.','warn');btn('Перейти к исправлению',()=>{select(missing[0][0]);go(missing[0][1])})}
 const install=async()=>{try{validate(team);let a=await mod(team);send(team.id+'.zip','application/zip',a)}catch(e){note(e.message)}}
 btn('Собрать мод для Goal 4',()=>count<6?ask('Собрать черновик?','Не все ракурсы отмечены готовыми. В архив попадут текущие рисунки всех шести игроков.',install):install(),'accent').disabled=!!missing.length
 add('p','Распакуйте ZIP в game/mods на ПК. Внутри папки '+team.id+' должен лежать manifest.json. Перезапустите игру и выберите команду в новом режиме с графикой T358.')
 add('h3','Для продолжения работы');btn('Проект команды · JSON',backup);btn('Головы игрока · PNG, 26 поз',sheet)
 add('p','PNG — полоса для просмотра. Для переноса в игру используйте ZIP. Файл проекта открывается в «Мои проекты».')
}
$('share').onclick=exportPanel
try{team=validate(JSON.parse(atelierStore.getItem('current')))}catch{team=fresh()}
select(Math.max(0,Math.min(5,Number(atelierStore.getItem('player'))||0)));
// Older drafts keep their custom resource only if exactly the supported BIN.
(async()=>{try{let v=atelierStore.getItem('t358');if(v){let raw=from64(v);if(raw.length!==940856||await sha(raw)!==HASH)throw Error('T358 mismatch');if(atelierStore.getItem('t358')!==v)return;game=parseGame(raw);gameSource='local';render()}}catch{atelierStore.removeItem('t358')}})();
