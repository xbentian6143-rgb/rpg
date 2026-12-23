const fs=require('fs'),vm=require('vm'),path=require('path'),{spawn,execFileSync}=require('child_process'),{once}=require('events');
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas');
// Offline export only. Requires Node, @napi-rs/canvas, FFmpeg and a Japanese font.
// Run with optional --shard=0..3 (all four shards) or individual clip names.
const root=path.resolve(__dirname,'../../dist'), latest=process.env.GIFTALE_CURRENT_DIST||root,out=root+'/media/promo',tmp=process.env.GIFTALE_PROMO_OUTPUT||path.resolve('promo-render-output');
fs.mkdirSync(tmp,{recursive:true});
GlobalFonts.registerFromPath(process.env.GIFTALE_JP_FONT||'/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc','GiftaleJP');
const c=vm.createContext({window:{addEventListener(){}},document:{createElement:()=>createCanvas(320,200)}});
const run=(file,base=root)=>vm.runInContext(fs.readFileSync(base+'/'+file,'utf8'),c,{filename:file});
for(const [,file] of fs.readFileSync(root+'/equipment.html','utf8').matchAll(/<script src="([\w/-]+\.js)/g)){if(file==='ui/equipment.js')break;run(file)}
const base=vm.runInContext('storyWardrobeDefault(avatarData(527))',c);
const looks=[
{gender:'男',hair:0,hairColor:'#765039',skin:'#bc855e',palette:0,eyes:'#67513d',outfit:0,footwear:'#344c78'},
{gender:'女',hair:3,hairColor:'#c4c5ce',skin:'#895b43',palette:3,eyes:'#425c66',outfit:1,footwear:'#ded9cb'},
{gender:'男',hair:6,hairColor:'#343747',skin:'#e0ac82',palette:4,eyes:'#393239',outfit:2,footwear:'#35313f'},
{gender:'女',hair:4,hairColor:'#bd9250',skin:'#f2c9a5',palette:2,eyes:'#67513d',outfit:4,footwear:'#783c50'},
{gender:'男',hair:1,hairColor:'#c4c5ce',skin:'#f2c9a5',palette:0,eyes:'#393239',outfit:0,footwear:'#344c78'}
];
const sprites=looks.map(a=>{c.look={...base,...a,face:0,eyeShape:0,brow:0,mouth:0,freckles:false,hat:0,cape:0,accessory:0,earring:0,held:0,aura:0};return vm.runInContext('avatarSVG(look,true)',c)});
for(const f of ['core/spell-icons.js','ui/awake-wild.js','ui/awake-force.js','ui/awake-cosmos.js','ui/awakening-places.js','ui/first-light.js','ui/awake-stage.js','ui/cast-examples.js','core/presentation.js','ui/battle-fx.js','ui/impact-marks.js'])run(f);
const v=expr=>vm.runInContext(expr,c);
const clips=JSON.parse(fs.readFileSync(out+'/clips.json'));
const fps=24;
const names={fire:'火',water:'水',wind:'風',earth:'土',thunder:'雷',blast:'爆発',ice:'氷',lava:'溶岩',plant:'植物',light:'光',dark:'闇',poison:'毒',crystal:'結晶',magnet:'磁力',sound:'音',gravity:'重力',time:'時間',space:'空間',life:'生命',void:'虚無'};
const palette=v('spellFlights'), examples=v('castExamples'), first=v('giftaleFirstLightMount'),stage=v('giftaleAwakeStage');
const svgImage=svg=>loadImage(Buffer.from(svg.replace(/style="[^"]*"/g,'').replace('<svg ','<svg width="66" height="78" ')));
const box=(ctx,x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h)};
function txt(ctx,text,x,y,size,color='#f5dfb8'){ctx.font='bold '+size+'px GiftaleJP, sans-serif';ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,x,y)}
function fit(ctx,img,x,y,w,h){let ratio=Math.min(w/img.width,h/img.height);let iw=img.width*ratio,ih=img.height*ratio;ctx.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih)}
function ring(ctx,x,y,r,color,alpha=1){ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,r,r*.67,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
function glow(ctx,x,y,r,color,alpha=1){ctx.save();ctx.globalAlpha=alpha;let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color+'00');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore()}
async function encode(item,canvas,duration,draw){
 const frames=Math.round(duration*fps), file=tmp+'/'+item.file, ctx=canvas.getContext('2d');
 const ff=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-video_size',canvas.width+'x'+canvas.height,'-framerate',String(fps),'-i','-','-c:v','libx264','-threads','2','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',file],{stdio:['pipe','ignore','inherit']});
 const done=once(ff,'exit');
 for(let i=0;i<frames;i++){draw(i/fps);if(i===Math.round(frames*.66))fs.writeFileSync(tmp+'/'+item.poster,canvas.toBuffer('image/jpeg',85));const bytes=ctx.getImageData(0,0,canvas.width,canvas.height).data;if(!ff.stdin.write(Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength)))await once(ff.stdin,'drain')}
 ff.stdin.end();let [code]=await done;if(code!==0)throw Error(file+' encode '+code);item.duration=frames/fps;console.log(item.file,item.duration);
}
async function awake(item,hero){
 const key=item.file.split('-')[1].split('.')[0],isBasic=key in first.sense, H=isBasic?180:200, host={style:{setProperty(){}},querySelectorAll:()=>[back,fore],querySelector:()=>actor},back=createCanvas(320,H),fore=createCanvas(320,H),actor={style:{}};
 const paint=isBasic?first.theatre(host,key):stage.create(host,key,'','cave'), duration=isBasic?first.duration:6;
 const canvas=createCanvas(720,520),ctx=canvas.getContext('2d');
 await encode(item,canvas,duration+.7,t=>{
   if(isBasic)paint(t<duration?t:t-duration,t<duration?'play':'result');else paint(t);
   ctx.setTransform(1,0,0,1,0,0);box(ctx,0,0,720,520,'#111d2e');txt(ctx,'Giftale ｜ '+names[key]+'属性の覚醒',360,29,29);
   ctx.save();ctx.translate(40,56);ctx.scale(2,2);ctx.imageSmoothingEnabled=false;ctx.drawImage(back,0,0);
   let dy=Number(actor.style.transform?.match(/translateY\(([-.\d]+)%/)?.[1]||0)/100*(H*.48);
   ctx.save();let br=Number(actor.style.filter?.match(/brightness\(([-.\d]+)\)/)?.[1]||1);
   ctx.filter='brightness('+br+')';ctx.shadowColor=v('giftaleIcons.color('+JSON.stringify(key)+')');ctx.shadowBlur=5;
   fit(ctx,hero,103,H*.25+dy,114,H*.65);ctx.restore();ctx.drawImage(fore,0,0);ctx.restore();
   txt(ctx,isBasic?(t<.94?'……とくん。':first.sense[key]):(t<2?'胸の奥で、もうひとつの力が脈打つ。':stage.lines[key]),360,493,22,'#d6e0ed');
 });
}
async function cast(item,hero,slime){
 const [,key,form]=item.file.replace('.mp4','').split('-'),ex=examples[key][form],col=palette[key],canvas=createCanvas(720,820),ctx=canvas.getContext('2d'),g=92,x0=38,y0=100;
 const pos=v=>[x0+(v.x+.5)*g,y0+(v.y+.5)*g],hit=(p,x,y)=>p?.x===x&&p?.y===y,covered=(a,x,y)=>a?.some(p=>hit(p,x,y));
 const mark=await loadImage(Buffer.from(v('giftaleImpactMark('+JSON.stringify(key)+').svg').replace(/ (?:xmlns|width|height)="[^"]*"/g,'').replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" ').replace(/currentColor/g,col[2])));
 const duration=ex.phases.reduce((s,p)=>s+p.ms,0)/1000+.55;
 await encode(item,canvas,duration,t=>{
   box(ctx,0,0,720,820,'#111d2e');txt(ctx,'Giftale ｜ '+names[key]+'属性・'+(form==='basic'?'単体':'範囲'),360,24,25);txt(ctx,ex.name,360,61,32);
   let left=t*1000,index=0;while(index<ex.phases.length-1&&left>=ex.phases[index].ms){left-=ex.phases[index].ms;index++}
   let phase=ex.phases[index],f=phase.fx,progress=Math.min(1,left/phase.ms);
   ctx.imageSmoothingEnabled=false;
   for(let y=0;y<7;y++)for(let x=0;x<7;x++){
    const xx=x0+x*g,yy=y0+y*g,area=covered(ex.phases[1].fx.cells,x,y),inRange=covered(ex.rangeCells,x,y);
    box(ctx,xx,yy,g-3,g-3,area?'#996139':inRange?'#285b82':'#363c38');ctx.strokeStyle=hit(ex.aim,x,y)?'#edce75':area?'#e0a16b':'#58636a';ctx.lineWidth=hit(ex.aim,x,y)?3:1;ctx.strokeRect(xx+1,yy+1,g-5,g-5);
    const e=phase.enemies.find(p=>hit(p,x,y));if(e&&e.hp>0){fit(ctx,slime,xx+6,yy+12,g-15,g-27);txt(ctx,String(e.hp),xx+g-22,yy+g-12,15,'#fff')}
    if(hit(phase.pos||ex.pos,x,y)){fit(ctx,hero,xx+1,yy-4,g-5,g+4)}
   }
   const [sx,sy]=pos(ex.pos),[tx,ty]=pos(ex.aim);
   if(index===0){glow(ctx,sx,sy,40,col[1],.8);ring(ctx,sx,sy+22,15+30*progress,col[2],.8)}
   if(f.phase==='release'){
    const p=Math.min(1,progress*1.4),pts=f.pathCells||f.cells||[ex.aim];
    for(const q of pts){const [exx,eyy]=pos(q),xx=sx+(exx-sx)*p,yy=sy+(eyy-sy)*p;ctx.save();ctx.strokeStyle=col[1];ctx.lineWidth=8;ctx.globalAlpha=.66;ctx.beginPath();ctx.moveTo(sx+(exx-sx)*Math.max(0,p-.48),sy+(eyy-sy)*Math.max(0,p-.48));ctx.lineTo(xx,yy);ctx.stroke();ctx.restore();glow(ctx,xx,yy,27,col[2],.9);ring(ctx,xx,yy,13,col[3]);}
   }
   if(index>=2&&left<phase.ms&&(!f.contactMs||left>=Math.min(180,f.contactMs))){
    const a=Math.max(0,1-progress),scale=45+36*Math.sin(Math.PI*Math.min(progress,1));
    for(const q of f.cells||[]){const [x,y]=pos(q);glow(ctx,x,y,55,col[1],a*.8);ctx.save();ctx.globalAlpha=Math.min(1,a*2);fit(ctx,mark,x-scale/2,y-scale/2,scale,scale);ctx.restore();ring(ctx,x,y,20+25*progress,col[2],a);}
    for(const q of f.impacts||[]){const [x,y]=pos(q);if(q.damage!==undefined)txt(ctx,q.damage===0?'無効':String(q.damage),x,y-24-11*progress,30,'#fff2b3');if(q.heal)txt(ctx,'+'+q.heal,x,y+21,21,'#a8ffba')}
   }
   txt(ctx,'実戦の発動例 ｜ 消費MP '+ex.mp,360,790,23,'#d6e0ed');
 });
}
async function images(avatars){
 const old=await Promise.all(Array.from({length:4},(_,i)=>loadImage(out+'/ally-'+(i+1)+'-before-after.png')));
 const titles=['男性・青系','女性・白系','男性・紫系','女性・赤系'];
 const ids=['slime','goblin','golem','wolf','spider','flame_dragon','thunder_bird','black_iron_lord'];
 const enames=['スライム','ゴブリン','ゴーレム','狼','大蜘蛛','炎竜','雷鳥','黒鉄の城主'];
 const enOld=await Promise.all(ids.map(id=>loadImage(out+'/'+id+'-before-after.png')));
 const enNew=await Promise.all(ids.map(id=>loadImage(latest+'/media/monsters/'+id+'.png')));
 function layout(filename,title,oldImgs,newImgs,labels,all,monster){
   const count=oldImgs.length,canvas=createCanvas(1080,all?(count>4?900:520):660),ctx=canvas.getContext('2d'),H=canvas.height;
   box(ctx,0,0,1080,H,'#111d2e');txt(ctx,'Giftale ｜ '+title,540,40,38);txt(ctx,'刷新前と正式版',540,79,24,'#c9d5e4');
   if(!all){for(let j=0;j<2;j++){const x=j?552:32;box(ctx,x,128,496,470,j?'#253247':'#1b2737');ctx.strokeStyle=j?'#dbb678':'#526278';ctx.strokeRect(x,128,496,470);txt(ctx,j?'正式版':'刷新前',x+248,169,26,j?'#f5dfb8':'#d6dfeb');}ctx.imageSmoothingEnabled=false;ctx.drawImage(oldImgs[0],70,200,420,365,70,200,420,365);fit(ctx,newImgs[0],597,198,406,365);}
   else{for(let i=0;i<count;i++){const x=25+(i%4)*258,y=113+Math.floor(i/4)*380;txt(ctx,labels[i],x+122,y,22);for(let j=0;j<2;j++){const yy=y+20+j*156;box(ctx,x,yy,245,145,j?'#253247':'#1b2737');ctx.strokeStyle=j?'#dbb678':'#526278';ctx.strokeRect(x,yy,245,145);txt(ctx,j?'正式版':'刷新前',x+122,yy+17,16,j?'#f5dfb8':'#d6dfeb');ctx.imageSmoothingEnabled=false;if(!j)ctx.drawImage(oldImgs[i],70,200,420,365,x+65,yy+30,115,110);else fit(ctx,newImgs[i],x+22,yy+31,201,110);}}}
   txt(ctx,'giftale.games',540,H-22,20,'#aebed1');fs.writeFileSync(tmp+'/'+filename,canvas.toBuffer('image/png'));
 }
 for(let i=0;i<4;i++)layout('ally-'+(i+1)+'-before-after.png',titles[i],[old[i]],[avatars[i]],[],false,false);
 layout('allies-before-after.png','味方キャラ刷新',old,avatars.slice(0,4),titles,true,false);
 for(let i=0;i<ids.length;i++)layout(ids[i]+'-before-after.png',enames[i],[enOld[i]],[enNew[i]],[],false,true);
 layout('enemies-before-after.png','敵キャラ刷新',enOld,enNew,enames,true,true);
 console.log('14 comparison images');
}
(async()=>{
 const avatars=await Promise.all(sprites.map(svgImage)),hero=avatars[4],slime=await loadImage(latest+'/media/monsters/slime.png');
 if(!process.argv.some(x=>x.startsWith('--shard='))||process.argv.includes('--shard=0'))await images(avatars);
 let todo=clips.filter(i=>!i.set);const shard=process.argv.find(x=>x.startsWith('--shard='));if(shard)todo=todo.filter((_,i)=>i%4===Number(shard.split('=')[1]));else if(process.argv.length>2)todo=todo.filter(i=>process.argv.includes(i.file));
 for(const i of todo){if(i.kind==='awakening')await awake(i,hero);else await cast(i,hero,slime)}
 fs.writeFileSync(tmp+'/clips-rendered'+(shard?shard.split('=')[1]:'')+'.json',JSON.stringify(clips));
})().catch(e=>{console.error(e);process.exitCode=1});
