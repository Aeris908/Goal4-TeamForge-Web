'use strict';
const CRC32=a=>{let v=~0;for(let b of a){v^=b;for(let j=0;j<8;j++)v=(v>>>1)^((v&1)?0xedb88320:0)}return (~v)>>>0};
const be=n=>[n>>>24,(n>>>16)&255,(n>>>8)&255,n&255],cat=(...parts)=>{let r=bytes(parts.reduce((n,a)=>n+a.length,0)),k=0;for(let a of parts){r.set(a,k);k+=a.length}return r};
function makePNG(w,h,pix,colors){const chunk=(s,d)=>{let u=cat(utf(s),d);return cat(be(d.length),u,be(CRC32(u)))};let scan=bytes(h*(w+1));for(let i=0;i<h;i++)scan.set(pix.slice(i*w,(i+1)*w),i*(w+1)+1);
 return cat([137,80,78,71,13,10,26,10],chunk('IHDR',cat(be(w),be(h),[8,3,0,0,0])),chunk('PLTE',colors),chunk('IDAT',fflate.zlibSync(scan)),chunk('IEND',[]))
}
function readPNG(b){if(b.length>4e6||Array.from(b.slice(0,8)).join()!=='137,80,78,71,13,10,26,10')throw Error('Требуется индексированный PNG');let v=new DataView(b.buffer,b.byteOffset,b.byteLength),d=[],col=null,w,h,ended=false;for(let p=8;p+12<=b.length;){let n=v.getUint32(p),s=tdecode(b.slice(p+4,p+8));if(n>b.length-p-12||CRC32(b.subarray(p+4,p+8+n))!==v.getUint32(p+8+n))throw Error('Повреждён PNG');let data=b.subarray(p+8,p+8+n);if(s==='IHDR'){if(w||n!==13||data[10]||data[11])throw Error('Повреждён заголовок PNG.');w=v.getUint32(p+8);h=v.getUint32(p+12);if(w!==936||h!==384||data[8]!==8||data[9]!==3||data[12])throw Error('Нужен шаблон v2: 936×384, 8-битная индексированная палитра, без чересстрочной развёртки.')}if(s==='PLTE')col=data;if(s==='IDAT')d.push(data);p+=n+12;if(s==='IEND'){if(n!==0)throw Error('Повреждён конец PNG.');ended=true;break}}if(!ended)throw Error('PNG обрывается до конца файла. Скачайте или экспортируйте шаблон заново.');if(!col||col.length<336||!w||!d.length)throw Error('Нет палитры / IDAT');let s=fflate.unzlibSync(cat(...d),{out:bytes((w+1)*h)});if(s.length!==(w+1)*h)throw Error('Несовпадение размера');let a=bytes(w*h);
 const paeth=(a,b,c)=>{let p=a+b-c,aa=Math.abs(p-a),bb=Math.abs(p-b),cc=Math.abs(p-c);return aa<=bb&&aa<=cc?a:bb<=cc?b:c};
 for(let y=0;y<h;y++){let f=s[y*(w+1)];if(f>4)throw Error('Фильтр PNG');for(let x=0;x<w;x++){let k=y*w+x,l=x?a[k-1]:0,u=y?a[k-w]:0,ul=x&&y?a[k-w-1]:0;a[k]=(s[y*(w+1)+1+x]+[0,l,u,(l+u)>>1,paeth(l,u,ul)][f])&255}}
 return {a,col}
}
const hidx=(c,g,x,y)=>(128+c*32+1+y)*936+6+g*25+1+x;
function gameSheet(t){let a=bytes(936*384),pal=bytes(768),st=(i,c)=>pal.set(hex(c),i*3);
 function digits(x,y,v,n=2){let ds=[0x7b6f,0x2c97,0x73e7,0x73cf,0x5bc9,0x79cf,0x79ef,0x7249,0x7bef,0x7bcf,0x7bed,0x6bae,0x7927,0x6b6e,0x79a7,0x79a4];for(let j=0;j<n;j++){let g=ds[(v>>4*(n-1-j))&15];for(let i=0;i<15;i++)if(g&(1<<(14-i)))a[(y+Math.floor(i/3))*936+x+j*4+i%3]=253}}
 for(let c=0;c<6;c++){let q=t.players[c],h=from64(q.head);curPal(q).forEach((col,i)=>{if(i)st(c*16+i,col)});digits(0,130+32*c,c+1,1);
 G.forEach((g,i)=>{const [,,w,hg]=g.box,ms=hm(g,h),ox=6+i*25,oy=128+32*c;for(let y=0;y<32;y++)for(let x=0;x<25;x++){let pos=(oy+y)*936+ox+x;if(x===0||y===0)a[pos]=254;else if(x<=w&&y<=hg){let v=get(h,ms[(y-1)*w+x-1]);if(v)a[pos]=16*c+v}}
 digits(ox+2,oy+26,g.frame)})}
 st(0,'#303440');for(let i=0;i<16;i++){if(i&&(i<7||i>11))st(128+i,curPal(t.players[0])[i]);pal.set(pal.subarray(3*i,3*i+3),3*(112+i))}st(96,'#303440');st(97,curPal(t.players[0])[1]);st(98,curPal(t.players[0])[2]);t.badgePal.forEach((c,i)=>st(i+99,c));st(253,'#ffdc40');st(254,'#181a20');
 G.forEach((g,i)=>{let ox=(i%13)*72,oy=(i>=13?64:0),cell=indexed(t,0,g.frame,false),df=cell.a.map((v,k)=>!v?0:(cell.front[k]&&(v<7||v>11)?128:112)+v);
 for(let y=0;y<64;y++)for(let x=0;x<72;x++)a[(oy+y)*936+ox+x]=(!x||!y)?254:df[y*72+x];digits(ox+2,oy+59,g.frame)});
 a.fill(254,320*936,321*936);let badge=from64(t.badge);badge.forEach((v,i)=>a[(324+Math.floor(i/56))*936+4+i%56]=96+v);return makePNG(936,384,a,pal)
}
function importSheet(t,b){let {a,col}=readPNG(b),out=tc(t);for(let c=0;c<6;c++){let q=t.players[c],h=from64(q.head),changed=new Map();
 G.forEach((g,j)=>{let ms=hm(g,h),w=g.box[2];ms.forEach((k,i)=>{if(k<0)return;let v=a[hidx(c,j,i%w,Math.floor(i/w))];if(v!==0&&(v>>4!==c||(v&15)===0))throw Error('Цвет вне палитры игрока №'+(c+1));v&=15;if(v===get(h,k))return;if(changed.has(k)&&changed.get(k)!==v)throw Error('Несогласованный общий тайл игрока №'+(c+1));changed.set(k,v)})});for(let [k,v] of changed)set(h,k,v);Object.assign(out.players[c],{head:b64(h),pal:tone(col.slice((16*c+7)*3,(16*c+12)*3)),done:[]})}
 let bb=bytes(3136);for(let i=0;i<3136;i++){let v=a[(324+Math.floor(i/56))*936+4+i%56];if(v!==0&&(v<96||v>111))throw Error('Неверный цвет эмблемы');bb[i]=v&15}out.badge=b64(bb);out.badgePal=tone(col.slice(297,336));return out
}
