'use strict';
// Render the selected font supplied by the local build (and by the user's local mod), not browser glyphs.
const GameNames=(()=>{
 const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ru',{granularity:'grapheme'}):null;
 const split=s=>segmenter?Array.from(segmenter.segment(s),x=>x.segment):Array.from(s);
 function font(t){let table=Object.assign(Object.create(null),GAME_FONT);for(let f of t.man?.files||[])if(f.kind==='font'&&t.other?.[f.path])try{let d=JSON.parse(tdecode(from64(t.other[f.path])));if(d.width===8&&d.height===8&&rec(d.glyphs))for(let [s,b] of Object.entries(d.glyphs))if(typeof b==='string'&&/^[a-f0-9]{16}$/i.test(b))table[s]=b}catch{}return table}
 const lookup=(t,g)=>t[g]||(/^[a-z]$/.test(g)?t[g.toUpperCase()]:undefined);
 const named=s=>/[\u0000-\u0020\u007F]/.test(s)?Array.from(s,c=>'U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')).join(' '):'«'+s+'»';
 function message(text,t){let gs=split(text),miss=[...new Set(gs.filter(g=>g!=='\n'&&!lookup(t,g)))],warnings=[];if(miss.length)warnings.push('Игровой шрифт не содержит '+miss.map(named).join(', ')+': вместо этих знаков виден квадрат.');if(gs.includes('\n'))warnings.push('В игровом шрифте перевод строки начинает новую строку и может обрезаться в меню.');if(!text.trim()&&text.length)warnings.push('Имя состоит только из пробелов или управляющих знаков.');return warnings.join(' ')}
 function preview(cv,s,t){let lines=s.split('\n'),cols=Math.max(1,...lines.map(x=>split(x).length));cv.width=8*cols;cv.height=8*lines.length;const ctx=cv.getContext('2d');ctx.fillStyle='#192334';ctx.fillRect(0,0,cv.width,cv.height);ctx.fillStyle='#e7ffd1';for(const [line,txt] of lines.entries())for(const [i,g] of split(txt).entries()){let hex=lookup(t,g)||GAME_MISSING;for(let y=0;y<8;y++){const r=parseInt(hex.slice(2*y,2*y+2),16);for(let x=0;x<8;x++)if(r&(128>>x))ctx.fillRect(8*i+x,8*line+y,1,1)}}cv.style.width=cv.width*2+'px';cv.setAttribute('aria-label','Предпросмотр игрового шрифта: '+s)}
 function field(par,label,help,value,max){let e=str(par,label,help,value,max),wrap=e.parentElement,initial=e.value,t=font(team),dirty=false;
 const out=add('div','','fontPreview',wrap);add('small','В игре','',out);const cv=add('canvas','','',out);cv.setAttribute('role','img');const msg=add('small','','glyphNotice',wrap);msg.id=e.id+'-font';msg.setAttribute('aria-live','polite');e.setAttribute('aria-describedby',e.getAttribute('aria-describedby')+' '+msg.id);
 const valueNow=()=>!dirty&&e.value===initial?value:e.value;
 const refresh=()=>{const v=valueNow();preview(cv,v,t);msg.textContent=message(v,t);if(msg.textContent)msg.textContent+=' Текст сохранится без замены.';msg.hidden=!msg.textContent};
 e.addEventListener('input',()=>{dirty=true;refresh()});e.readGameName=()=>{let v=valueNow();if((dirty||v!==value)&&!v.trim())throw Error('Заполните «'+label+'»: одних пробелов недостаточно.');return v};refresh();return e}
 function inspect(t){let table=font(t),out=[];for(let [label,v] of [['Команда',t],...t.players.map((p,i)=>['Игрок '+(i+1),p])])for(const l of ['ru','en']){let s=message(v[l],table);if(s)out.push(label+' '+l.toUpperCase()+': '+s)}return out}
 return {field,inspect,font,preview,message}
})();
