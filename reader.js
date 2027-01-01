function weekIndex(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(now)
  const {year,month,day}=Object.fromEntries(parts.map(p=>[p.type,p.value]))
  return Math.floor((Date.UTC(year,month-1,day)-Date.UTC(1970,0,5))/604800000)
}
// Keep the old point-and-line effect entirely outside the reading column.
function marginLines(signal){
 const wrap=document.querySelector('.wrap')
 const enabled=matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)')
 const sides=[0,1].map(right=>{
  const canvas=document.createElement('canvas')
  canvas.className='margin-lines'
  canvas.style[right?'right':'left']='0'
  canvas.setAttribute('aria-hidden','true')
  document.body.append(canvas)
  return {right,canvas,ctx:canvas.getContext('2d')}
 })
 let width,height,frame,previous=0,cursor
 function draw(now){
  frame=requestAnimationFrame(draw)
  if(now-previous<40)return
  const dt=Math.min(0.09,(now-previous)/1000)
  previous=now
  for(const {right,ctx,points} of sides){
   ctx.clearRect(0,0,width,height)
   ctx.strokeStyle=ctx.fillStyle=getComputedStyle(document.body).getPropertyValue('--accent')
   ctx.lineWidth=0.85
   const mouse=cursor&&{x:cursor.x-(right?document.documentElement.clientWidth-width:0),y:cursor.y}
   function connect(a,b,r,opacity){
    const dist=Math.hypot(a.x-b.x,a.y-b.y)
    if(dist>=r)return
    ctx.globalAlpha=opacity*(1-dist/r)
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()
   }
   for(let i=0;i<points.length;i++){
    const p=points[i]
    p.x+=p.dx*dt;p.y+=p.dy*dt
    if(p.x<0||p.x>width)p.dx*=-1
    if(p.y<0||p.y>height)p.dy*=-1
    ctx.globalAlpha=.4
    ctx.beginPath();ctx.arc(p.x,p.y,1.3,0,Math.PI*2);ctx.fill()
    for(let j=0;j<i;j++)connect(p,points[j],116,.34)
    if(mouse)connect(p,mouse,150,.64)
   }
  }
 }
 function resize(){
  cancelAnimationFrame(frame)
  width=Math.min(360,Math.floor(wrap.getBoundingClientRect().left)-12)
  height=innerHeight
  const active=enabled.matches&&!document.hidden&&width>=36&&document.body.dataset.layout!=='focus'
  for(const side of sides){
   side.canvas.hidden=!active
   if(!active)continue
   const scale=Math.min(2,devicePixelRatio)
   side.canvas.width=width*scale;side.canvas.height=height*scale
   side.canvas.style.width=width+'px';side.canvas.style.height=height+'px'
   side.ctx.scale(scale,scale)
   const count=Math.min(80,Math.ceil(height/45+width*height/8200))
   side.points=Array.from({length:count},(_,i)=>({
    x:Math.random()*width,y:(i+Math.random())*height/count,
    dx:Math.random()*12-6,dy:Math.random()*16-8
   }))
  }
  if(active)frame=requestAnimationFrame(draw)
 }
 let columnWidth
 const observer=new ResizeObserver(([entry])=>{
  if(columnWidth!==entry.contentRect.width){columnWidth=entry.contentRect.width;resize()}
 })
 const layout=new MutationObserver(resize)
 layout.observe(document.body,{attributes:true,attributeFilter:['data-layout']})
 observer.observe(wrap)
 addEventListener('resize',resize,{signal})
 enabled.addEventListener('change',resize,{signal})
 document.addEventListener('visibilitychange',resize,{signal})
 document.addEventListener('pointermove',e=>{cursor={x:e.clientX,y:e.clientY}},{passive:true,signal})
 document.documentElement.addEventListener('pointerleave',()=>{cursor=null},{signal})
 signal.addEventListener('abort',()=>{observer.disconnect();layout.disconnect();cancelAnimationFrame(frame);sides.forEach(s=>s.canvas.remove())})
 resize()
}

// Reading aids: section bar, resume point, read marks, passage actions.
// Progress lives in this browser only (localStorage 'reading'), keyed by path and shared by both languages.
const readingKey=pathname=>{try{return decodeURIComponent(pathname).replace(/^\/zh(?=\/)/,'')}catch{return pathname}}
// Always read through: another tab may have written since this page opened.
const readingStore={
 all(){try{const v=JSON.parse(localStorage.getItem('reading'));if(v&&typeof v==='object'&&!Array.isArray(v))return v}catch{}return {}},
 get(k){const v=this.all();return Object.hasOwn(v,k)?v[k]:null},
 set(k,v){const next=this.all();if(v)next[k]=v;else delete next[k];try{localStorage.setItem('reading',JSON.stringify(next))}catch{}}
}
function readingAids({signal,t,el,a,copy,heads,lang}){
 const $=s=>document.querySelector(s),store=readingStore
 const label=h=>[...h.childNodes].filter(n=>!n.classList?.contains('permalink')).map(n=>n.textContent.trim()).filter(Boolean).join(' ')
 const minutes=n=>t(n+' min left','还剩 '+n+' 分钟')

 // Read marks on every list of posts
 const mark=()=>{
  for(const link of document.querySelectorAll('.entry,.postrow,.tile,.sequence a,.toc details:not(.toc-root) a')){
   const seen=store.get(readingKey(link.pathname))
   link.classList.toggle('is-read',!!seen?.done)
   link.title=seen?.done?t('Read','已读'):''
  }
  const entries=[...document.querySelectorAll('.entry')],count=$('.featured.compact p')
  const done=entries.filter(e=>e.classList.contains('is-read')).length
  if(!entries.length||!count||!done)return
  let box=$('.course-progress')
  if(!box){box=el('div',undefined,'course-progress');box.append(el('progress'),el('span'));count.after(box)}
  box.firstChild.max=entries.length;box.firstChild.value=done
  box.firstChild.setAttribute('aria-label',t('Course progress','课程进度'))
  box.lastChild.textContent=t(done+' of '+entries.length+' read','已读 '+done+' / '+entries.length)
 }
 mark()

 // Home: one line back into the latest unfinished post
 const home=$('.week-title')&&$('.featured:not(.compact)')
 if(home){
  const last=Object.entries(store.all()).filter(([k,v])=>/^\/20\d\d\//.test(k)&&v&&!v.done&&v.p>.03).sort((x,y)=>y[1].t-x[1].t)[0]
  if(last){
   const [key,v]=last,row=el('div',undefined,'resume')
   const link=a('',(lang==='zh'?'/zh':'')+key.split('/').map(encodeURIComponent).join('/')+'#resume')
   link.append(el('small',t('Continue reading','继续阅读')),el('b',v.title?.[lang]||v.title?.en||v.title?.zh||''),el('span',minutes(Math.max(1,Math.round(v.m*(1-v.p))))+' →'))
   const close=el('button','×');close.setAttribute('aria-label',t('Dismiss','不再提示'));close.onclick=()=>{store.set(key,null);row.remove()}
   row.append(link,close);home.before(row)
  }
 }

 const article=$('article[data-writing]'),body=article?.querySelector('.article-body')
 if(!body)return
 const key=readingKey(location.pathname),total=Number(article.dataset.min)||1,title=article.querySelector('h1').textContent
 const saved=store.get(key),wantsResume=location.hash==='#resume'
 const part=()=>{const r=body.getBoundingClientRect();return Math.min(1,Math.max(0,(innerHeight*.4-r.top)/Math.max(1,r.height)))}
 const current=()=>heads.findLastIndex(h=>h.getBoundingClientRect().top<130)

 // Return to the last section
 if(saved&&!saved.done&&saved.h>=0&&heads[saved.h]){
  const go=()=>heads[saved.h].scrollIntoView({block:'start',behavior:'instant'})
  if(wantsResume){history.replaceState(history.state,'',location.pathname+location.search);requestAnimationFrame(go);window.mathReady?.then(()=>setTimeout(()=>{if(current()<=saved.h&&scrollY>0)go()},400)).catch(()=>{})}
  else if(!location.hash){
   const row=el('div',undefined,'resume in-article'),button=el('button')
   button.append(el('small',t('You stopped at','上次读到')),el('b',label(heads[saved.h])),el('span',t('Continue ↓','继续 ↓')))
   button.onclick=()=>{go();row.remove()}
   const close=el('button','×');close.setAttribute('aria-label',t('Dismiss','关闭'));close.onclick=()=>row.remove()
   row.append(button,close);article.querySelector('.reader-bar').after(row)
  }
 }else if(wantsResume)history.replaceState(history.state,'',location.pathname+location.search)

 // Section bar
 const bar=el('div',undefined,'read-bar'),inner=el('div',undefined,'wrap'),where=el('button',undefined,'where'),left=el('span','','left'),top=el('button','↑')
 const name=el('b',title),section=el('span'),menu=el('div',undefined,'read-menu')
 bar.hidden=menu.hidden=true
 where.append(name,section);where.setAttribute('aria-expanded','false');where.setAttribute('aria-label',t('Sections','章节目录'))
 top.setAttribute('aria-label',t('Back to top','回到顶部'));top.onclick=()=>scrollTo(0,0)
 inner.append(where,left,top,menu);bar.append(inner);document.body.append(bar)
 signal.addEventListener('abort',()=>bar.remove())
 const toggle=open=>{
  menu.hidden=!open;where.setAttribute('aria-expanded',String(open))
  if(!open)return
  const at=current()
  menu.replaceChildren(...heads.flatMap((h,i)=>{
   if(+h.tagName[1]>3)return []
   const link=a(label(h),'#'+encodeURIComponent(h.id));link.className='l'+h.tagName[1]
   if(i===at)link.setAttribute('aria-current','true')
   link.onclick=()=>toggle(false)
   return [link]
  }))
  menu.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'})
 }
 where.onclick=()=>{if(heads.length)toggle(menu.hidden)}
 document.addEventListener('click',e=>{if(!bar.contains(e.target))toggle(false)},{signal})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){toggle(false);where.focus()}},{signal})

 // Skipping to the comments is not reading: "done" also needs a few seconds per minute of text.
 let dwell=0,wait,moved=false
 const clock=setInterval(()=>{if(!document.hidden)dwell++},1000)
 const save=()=>{
  wait=null
  const p=part(),old=store.get(key)
  if(!moved||p<.03)return
  const done=!!old?.done||p>=.97&&dwell>=Math.min(90,total*5)
  store.set(key,{p:+p.toFixed(3),h:current(),m:total,t:Date.now(),done,title:{...old?.title,[lang]:title}})
  if(done&&!old?.done)mark()
 }
 const onscroll=()=>{
  const r=body.getBoundingClientRect(),show=article.querySelector('h1').getBoundingClientRect().bottom<0&&r.bottom>60&&document.body.dataset.layout!=='focus'
  if(bar.hidden===show){bar.hidden=!show;if(!show)toggle(false)}
  if(show){
   const i=current();section.textContent=i>=0?label(heads[i]):''
   left.textContent=minutes(Math.max(1,Math.ceil(total*(1-part()))))
  }
  wait??=setTimeout(save,800)
 }
 addEventListener('scroll',()=>{moved=true;onscroll()},{passive:true,signal})
 addEventListener('pagehide',save,{signal})
 signal.addEventListener('abort',()=>{clearInterval(clock);clearTimeout(wait);save()})
 onscroll()

 // Selected passage: ask about it, or copy a link that opens right there
 const pop=el('div',undefined,'passage'),ask=el('button',t('Ask about this','问问这段')),link=el('button',t('Copy link to passage','复制此处链接'))
 pop.hidden=true;pop.append(ask,link);document.body.append(pop)
 signal.addEventListener('abort',()=>pop.remove())
 let text='',timer
 const place=()=>{
  const s=getSelection()
  text=s.toString().replace(/\s+/g,' ').trim()
  const range=s.rangeCount&&s.getRangeAt(0)
  if(text.length<4||!range||!body.contains(range.commonAncestorContainer)){pop.hidden=true;return}
  pop.hidden=false
  const r=range.getBoundingClientRect(),w=pop.offsetWidth,touch=matchMedia('(pointer:coarse)').matches
  const above=!touch&&r.top>110
  pop.style.left=Math.min(innerWidth-w-8,Math.max(8,r.left+r.width/2-w/2))+scrollX+'px'
  pop.style.top=scrollY+(above?r.top-pop.offsetHeight-8:Math.min(r.bottom+(touch?18:8),innerHeight-60))+'px'
 }
 document.addEventListener('selectionchange',()=>{clearTimeout(timer);timer=setTimeout(place,220)},{signal})
 signal.addEventListener('abort',()=>clearTimeout(timer))
 pop.onmousedown=e=>e.preventDefault()
 ask.onclick=()=>{
  const input=$('#askForm input'),quote=text.length>300?text.slice(0,300)+'…':text
  pop.hidden=true;$('#ask').showModal()
  input.value=t(`About “${quote}”: `,`关于「${quote}」：`);input.focus();input.setSelectionRange(input.value.length,input.value.length)
 }
 link.onclick=()=>{
  // Text fragments must start and end on word boundaries; "-" and "," are syntax there.
  const words=[...new Intl.Segmenter(lang,{granularity:'word'}).segment(text)].map(x=>x.segment)
  const code=x=>encodeURIComponent(x.trim()).replaceAll('-','%2D')
  const fragment=text.length<=80&&!/\n/.test(getSelection().toString())?code(text):code(words.slice(0,8).join(''))+','+code(words.slice(-8).join(''))
  copy(link,location.origin+location.pathname+'#:~:text='+fragment)
 }
}

function mountPage(){
 const apiRoot=document.body.dataset.api||'/api'
 window.renderedPath=location.pathname
 const controller=new AbortController(),signal=controller.signal

const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const zh=document.documentElement.lang==='zh-Hans',lang=zh?'zh':'en',t=(a,b)=>zh?b:a,base=zh?'/zh/':'/',path=location.pathname.replace(/index\.html$/,'')
const id=document.body.dataset.id
const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n}
const a=(label,url)=>{let n=el('a',label);n.href=url;return n}
const api=async(endpoint,payload,method=payload?'POST':'GET')=>{
 const response=await fetch(apiRoot+endpoint,{method,headers:payload?{'Content-Type':'application/json'}:{},body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(15000)})
 if(!response.ok)throw Error(String(response.status))
 return response.json()
}
const fail=t('Unable to load. Try again.','暂时不可用，请重试。')
let library
const load=()=>library??=fetch('/library.json').then(r=>r.json())
const activeTheme=matchMedia('(prefers-color-scheme:dark)')
function theme(){
 const mode=localStorage.getItem('theme')||'auto'
 $('#mode').value=mode
 document.body.classList.toggle('dark',mode==='dark'||(mode==='auto'&&activeTheme.matches))
}
theme();activeTheme.addEventListener('change',theme,{signal})
$('#mode').onchange=e=>{localStorage.setItem('theme',e.target.value);theme()}
for(const link of all('.primary>a')){
 const u=new URL(link.href).pathname
 if(path===u||(u!==base&&path.startsWith(u))||(u===base+'categories/'&&/^\/(zh\/)?(topics|courses)\//.test(path)))link.setAttribute('aria-current','page')
}
document.addEventListener('click',e=>{
 if(!e.target.closest('.reader-settings')&&document.body.dataset.layout!=='focus'&&$('.reader-settings'))$('.reader-settings').open=false
 if(!e.target.closest('details.more'))$('.more').open=false
 if(mobileNav.matches&&!e.target.closest('.side'))sizeShelf()
 if(e.target.tagName==='DIALOG')e.target.close()
 if(e.target.closest('[data-close]'))e.target.closest('dialog').close()
 const formula=e.target.closest('.math.display')
 if(formula&&formula.querySelector('mjx-container')){
   const modal=$('#zoom')
   const view=el('div',undefined,'formula-large')
   view.append(formula.cloneNode(true))
   modal.querySelector('img').hidden=true
   modal.append(view)
   modal.onclose=()=>{view.remove();modal.querySelector('img').hidden=false}
   modal.showModal()
 }
 if(e.target.matches('.article-body img')&&!e.target.closest('a')){$('#zoom img').src=e.target.src;$('#zoom').showModal()}
 if(e.target.closest('.nav-tabs .tab')){
  const b=e.target.closest('.tab'),container=b.closest('.tabs'),index=[...b.parentNode.children].indexOf(b)
  for(const sel of ['.nav-tabs .tab','.tab-item-content'])[...container.querySelectorAll(sel)].forEach((n,i)=>n.classList.toggle('active',i===index))
 }
},{signal})
// Photo wall: full-screen viewer, click to zoom in on a spot, drag to pan
const wall=all('.photo-wall a')
if(wall.length){
 const v=el('dialog',undefined,'viewer'),stage=el('div',undefined,'stage'),big=el('img')
 v.setAttribute('aria-label',t('Photo viewer','查看照片'))
 stage.append(big);v.append(stage)
 let cur,i=0,zoomed=false,drag=null,moved=false
 const size=(z,x=.5,y=.5)=>{
  zoomed=z;v.classList.toggle('zoomed',z)
  const w=innerWidth/cur.naturalWidth,h=innerHeight/cur.naturalHeight,s=z?Math.max(w,h,Math.min(w,h)*2):Math.min(w,h)
  big.style.width=cur.naturalWidth*s+'px';big.style.height=cur.naturalHeight*s+'px'
  stage.scrollTo(big.offsetWidth*x-innerWidth/2,big.offsetHeight*y-innerHeight/2)
 }
 const show=async n=>{
  i=(n+wall.length)%wall.length;const img=wall[i].firstElementChild
  img.loading='eager';await img.decode().catch(()=>{})
  if(img!==wall[i].firstElementChild||!img.naturalWidth)return
  cur=img;big.src=img.src;big.alt=img.alt;size(false)
 }
 for(const [cls,label,text,act] of [['wall-prev',t('Previous','上一张'),'‹',()=>show(i-1)],['wall-next',t('Next','下一张'),'›',()=>show(i+1)],['close',t('Close','关闭'),'×',()=>v.close()]]){
  const b=el('button',text,cls);b.setAttribute('aria-label',label);b.onclick=act;v.append(b)
 }
 wall.forEach((link,n)=>link.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();v.showModal();show(n)})
 stage.onpointerdown=e=>{moved=false;if(zoomed&&e.pointerType==='mouse')drag=[e.clientX,e.clientY,stage.scrollLeft,stage.scrollTop]}
 stage.onpointermove=e=>{if(!drag)return;const x=e.clientX-drag[0],y=e.clientY-drag[1];if(Math.hypot(x,y)>4)moved=true;stage.scrollTo(drag[2]-x,drag[3]-y)}
 stage.onclick=e=>{if(moved)return;if(e.target!==big)return v.close();const r=big.getBoundingClientRect();size(!zoomed,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)}
 v.onkeydown=e=>{if(e.key==='ArrowLeft')show(i-1);if(e.key==='ArrowRight')show(i+1)}
 addEventListener('pointerup',()=>drag=null,{signal})
 addEventListener('resize',()=>{if(v.open&&cur)size(zoomed)},{signal})
 signal.addEventListener('abort',()=>v.remove())
 document.body.append(v)
}
for(const link of all('.years a'))if(link.pathname===path)link.setAttribute('aria-current','page')
const shelfGroups=all('.shelf-group')
const mobileNav=matchMedia('(max-width:760px)')
function sizeShelf(){shelfGroups.forEach(d=>d.open=!mobileNav.matches)}
sizeShelf()
mobileNav.addEventListener('change',sizeShelf,{signal})
shelfGroups.forEach(d=>d.ontoggle=()=>{if(mobileNav.matches&&d.open)for(const other of shelfGroups)if(other!==d)other.open=false})
const controls=$('.reader-controls')
let resetLayout=()=>{}
if(controls){
 const choices=all('button[data-layout]'),sizes=[15,16,17,18,19,20,21,22]
 let size=Number(localStorage.getItem('read-size'))||17
 if(!sizes.includes(size))size=17
 let mode=localStorage.getItem('read-layout')||'standard'
 const update=()=>{
  document.body.dataset.layout=mode
  if(mode==='focus')$('.reader-settings').open=true
  document.body.style.setProperty('--read-size',size+'px')
  $('#normal').textContent=size+'px'
  $('#smaller').disabled=size===15
  $('#larger').disabled=size===22
  choices.forEach(b=>b.setAttribute('aria-pressed',b.dataset.layout===mode))
 }
 update()
 function set(next,step){
  const before=controls.getBoundingClientRect().top
  size=step===0?17:Math.min(22,Math.max(15,size+(step||0)))
  mode=next
  localStorage.setItem('read-layout',mode)
  localStorage.setItem('read-size',size)
  update()
  if(before<60)scrollBy(0,controls.getBoundingClientRect().top-before)
 }
 choices.forEach(b=>b.onclick=()=>set(b.dataset.layout))
 $('#smaller').onclick=()=>set(mode,-1)
 $('#normal').onclick=()=>set(mode,0)
 $('#larger').onclick=()=>set(mode,1)
 resetLayout=()=>{if(mode==='focus')set('standard');$('.reader-settings').open=false}
}
if($('.article-body .math')){
 const article=$('.article-body')
 let resize,prevWidth=0,prevFont=''
 const fit=()=>{
  for(const container of article.querySelectorAll('.math.display mjx-container[display="true"]')){
   const svg=container.querySelector(':scope > svg')
   if(!svg)continue
   const vb=svg.viewBox.baseVal
   if(!vb.width||!vb.height)continue
   svg.style.aspectRatio=vb.width+'/'+vb.height
  }
 }
 const typeset=async()=>{
  if(!article.isConnected)return
  const width=article.clientWidth,font=getComputedStyle(article).fontSize
  if(prevWidth===width&&prevFont===font)return
  if(prevWidth){
    MathJax.typesetClear([article])
    for(const [node,tex] of original)node.textContent=tex
  }
  prevWidth=width;prevFont=font
  await MathJax.typesetPromise([article])
  fit()
 }
 const original=all('.article-body .math').map(n=>[n,n.textContent])
 window.mathReady??=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='/math/tex-svg.js'
  script.onload=()=>MathJax.startup.promise.then(resolve,reject)
  script.onerror=reject
  document.head.append(script)
 })
 window.mathReady.then(async()=>{
  await typeset()
  const ro=new ResizeObserver(()=>{clearTimeout(resize);resize=setTimeout(typeset,160)})
  ro.observe(article)
  signal.addEventListener('abort',()=>{ro.disconnect();clearTimeout(resize)})
 }).catch(()=>{article.classList.add('math-fallback')})
}

const q=$('#q')
let index
async function results(){
 const area=$('#results')
 try{
 const posts=await load()
 const term=q.value.trim().toLowerCase()
 if(term&&!index){
  index=Promise.all(['/search.xml','/zh/search.xml'].map(async u=>{
   const xml=new DOMParser().parseFromString(await (await fetch(u)).text(),'application/xml')
   return [...xml.querySelectorAll('entry')].map(n=>n.querySelector('content').textContent.replace(/<[^>]+>/g,' ').replace(/\s+/g,' '))
  }))
 }
 const text=term?await index:null
 if(term!==q.value.trim().toLowerCase())return
 const scored=posts.map((p,i)=>{
  const title=[p.zh.t,p.en.t,p.g,...[p.zh,p.en].flatMap(v=>[...v.tags,...v.sourceTags].map(x=>x[0]))].join(' ').toLowerCase()
  const rank=!term||title.includes(term)?2:text.some(rows=>rows[i]?.toLowerCase().includes(term))?1:0
  return {p,rank,i}
 }).filter(x=>x.rank).sort((a,b)=>b.rank-a.rank)
 area.replaceChildren()
 for(const {p,i} of scored){
  const n=a('',p[lang].u);n.append(el('small',p.d+' · '+p[lang].cats[0][0]),el('span',p[lang].t))
  const source=term&&(zh?[1,0]:[0,1]).map(k=>text[k][i]||'').find(x=>x.toLowerCase().includes(term))
  if(source){
   const at=source.toLowerCase().indexOf(term),from=Math.max(0,at-36),line=el('em',(from?'…':'')+source.slice(from,at))
   line.append(el('mark',source.slice(at,at+term.length)),source.slice(at+term.length,at+term.length+90)+'…');n.append(line)
  }
  area.append(n)
 }
 if(!scored.length)area.textContent=t('No results','没有匹配结果')
 }catch{area.textContent=fail}
}
$('#find').onclick=()=>{$('#search').showModal();q.focus();results()}
q.oninput=results
$('#search').onkeydown=e=>{
 if(!['ArrowDown','ArrowUp'].includes(e.key))return
 const rows=all('#results a'),at=rows.indexOf(document.activeElement),next=at+(e.key==='ArrowDown'?1:-1)
 if(next>=rows.length)return
 e.preventDefault();(next<0?q:rows[next]).focus()
}
document.onkeydown=e=>{
 if(e.key==='Escape'&&!$('dialog[open]')){$('.more').open=false;resetLayout();if(mobileNav.matches)sizeShelf()}

 if(e.key.toLowerCase()==='k'&&(e.metaKey||e.ctrlKey)){e.preventDefault();if(!$('dialog[open]'))$('#find').click()}
 if(e.key==='Enter'&&e.target===q){e.preventDefault();results().then(()=>$('#results a')?.click())}
}
const articleNode=$('article[data-writing]')
// The default HTML is readable without JS. Re-evaluate the week on visit and tab return.
const weekly=$('.week-body')
if(weekly){
 const count=Number(weekly.dataset.count),browse=$('.browse')
 let shift=0
 function showWeek(){
  const week=weekIndex()+shift
  const slot=((week%count)+count)%count
  if(slot!==Number(weekly.dataset.current)){
   weekly.replaceChildren($('template[data-week="'+slot+'"]').content.cloneNode(true))
   weekly.dataset.current=slot
  }
  if(!browse)return
  const date=day=>new Date(Date.UTC(1970,0,5+week*7+day)).toISOString().slice(0,10)
  $('#week-name').textContent=(shift?t('Picks','精选'):t('This week','本周'))+' · '+date(0)+' – '+(date(0).slice(0,4)===date(6).slice(0,4)?date(6).slice(5):date(6))
  const shown=new Set(all('.picks a').map(a=>a.pathname))
  const rows=all('.remainder .postrow')
  for(const row of rows)row.hidden=shown.has(row.pathname)
  $('.remainder').hidden=rows.every(row=>row.hidden)
  browse.hidden=count<2
 }
 for(const button of all('[data-shift]'))button.onclick=()=>{const n=Number(button.dataset.shift);shift=n?shift+n:0;showWeek()}
 showWeek()
 const weeklyClock=setInterval(()=>{if(!document.hidden&&shift===0)showWeek()},60000)
 signal.addEventListener('abort',()=>clearInterval(weeklyClock))
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)showWeek()},{signal})
}

const tagQuery=$('#tag-query')
if(tagQuery){
 const norm=value=>value.normalize('NFKC').toLowerCase().replace(/[\s_·-]+/g,'')
 const blocks=all('.tag-block')
 function filterTags(){
  const term=norm(tagQuery.value)
  let total=0
  for(const block of blocks){
   let count=0
   for(const link of block.querySelectorAll('.term-link')){
    link.hidden=!!term&&!norm(block.dataset.section).includes(term)&&!norm(link.dataset.terms).includes(term)
    if(!link.hidden)count++
   }
   block.hidden=!count
   total+=count
  }
  $('#hits').textContent=total
  $('#tag-empty').hidden=total>0
 }
 tagQuery.oninput=filterTags
 tagQuery.onkeydown=e=>{
  if(e.key==='Escape'){tagQuery.value='';filterTags()}
  if(e.key==='Enter'&&$('#hits').textContent==='1')$('.term-link:not([hidden])').click()
 }
 $('#text-search').onclick=()=>{$('#find').click();q.value=tagQuery.value;results()}
 filterTags()
}

const heads=all('article .article-body :is(h2,h3,h4,h5,h6)')
let highlight=()=>{}
if(articleNode){
 const options=JSON.parse(articleNode.dataset.writing),panel=$('#format')
 const manual=/^(?:(?:\d+\.)+\d*(?:[.、)\s]|$)|\d+[)\s、]|(?:part|chapter|section|problem)\s+(?:\d+|[ivxlcdm]+)\b|第[零一二三四五六七八九十百\d]+[章节点部分讲]|[一二三四五六七八九十]+、)/i
 const headings=heads.map((h,i)=>{
  h.id||='section-'+i
  return {h,i,level:+h.tagName.slice(1)-1,label:h.textContent.trim()}
 })
 const written=headings.some(x=>manual.test(x.label)&&!/^\d+\s+(秒|分钟|分钟版|hours?|minutes?|seconds?)\b/i.test(x.label))
 const defaultNumber=headings.filter(x=>x.level===1).length>=2
 const fields={toc_depth:{value:options.toc?options.toc_depth:0},numbered:{value:String(options.numbered)},kind:{value:options.kind},typography:{value:options.typography}}
 for(const item of headings){
  const {h}=item
  const number=el('span','','sect-no')
  h.prepend(number);item.number=number
  const hash=el('button','#','permalink');hash.title=t('Copy section link','复制章节链接');hash.setAttribute('aria-label',hash.title+' · '+item.label)
  hash.onclick=()=>copy(hash,location.origin+location.pathname+'#'+encodeURIComponent(h.id))
  h.append(hash)
 }
 const outlineBoxes=all('details.only-mobile > .outline, details.toc-root > .outline')
 function apply(){
  const values=Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.value]))
  const level=+values.toc_depth
  const enabled=!written&&(values.numbered==='true'||values.numbered==='auto'&&values.kind!=='essay'&&defaultNumber)
  const counters=[]
  articleNode.dataset.type=values.typography
  for(const item of headings){
   counters.length=item.level
   counters[item.level-1]=(counters[item.level-1]||0)+1
   item.number.textContent=enabled&&item.level<=3?counters.join('.'):''
  }

  for(const box of outlineBoxes){
   box.replaceChildren()
   const outer=box.closest('details')
   outer.hidden=!level||!headings.length
   const stack=[box]
   const shown=headings.filter(x=>x.level<=level)
   for(const [j,item] of shown.entries()){
    const parent=stack[item.level-1]||box,hasChildren=shown[j+1]?.level>item.level
    const line=el('div',undefined,'outline-row')
    const link=a((item.number.textContent?item.number.textContent+'  ':'')+item.label,'#'+encodeURIComponent(item.h.id))
    link.dataset.h=item.i
    link.onclick=()=>{if(outer.classList.contains('only-mobile'))outer.open=false}
    if(hasChildren){
     const sub=el('div',undefined,'subheads'),toggle=el('button','›')
     toggle.setAttribute('aria-label',t('Toggle subsections','展开或收起子章节')+' · '+item.label)
     const open=isOpen=>{sub.hidden=!isOpen;toggle.setAttribute('aria-expanded',String(isOpen))}
     toggle.onclick=()=>open(sub.hidden)
     open(j===0)
     line.append(toggle,link);parent.append(line,sub);stack[item.level]=sub
    }else{line.classList.add('leaf');line.append(link);parent.append(line)}
   }
  }
  previous=-1;highlight()
 }
 let previous=-1
 highlight=()=>{
  const cur=Math.max(0,heads.findLastIndex(n=>n.getBoundingClientRect().top<130))
  if(cur===previous)return
  const list=all('[data-h]')
  const visible=list.filter(n=>+n.dataset.h<=cur).at(-1)?.dataset.h
  list.forEach(n=>{
   const selected=n.dataset.h===visible
   n.classList.toggle('active',selected)
   if(selected&&previous!==cur){
    let sub=n.closest('.subheads')
    while(sub){
     if(sub.hidden)sub.previousElementSibling.querySelector('button').click()
     sub=sub.parentElement.closest('.subheads')
    }
   }
  })
  previous=cur
 }

 apply()
}
for(const panel of all('details[data-lab]')){
 const host=panel.querySelector('.lab-host')
 let loaded=false
 const reveal=()=>{
  if(location.hash==='#'+panel.id){
   panel.open=true
   requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}))
  }
 }
 panel.addEventListener('toggle',async()=>{
  if(!panel.open||loaded)return
  loaded=true
  host.textContent=t('Loading…','加载中…')
  try{
   const {mount}=await import('/labs.js')
   if(!signal.aborted)mount(host,panel.dataset.lab,zh,signal)
  }catch{
   loaded=false
   host.textContent=t('Close and reopen to retry.','加载失败，请收起后重试。')
  }
 },{signal})
 window.addEventListener('hashchange',reveal,{signal})
 reveal()
}
marginLines(signal)
readingAids({signal,t,el,a,copy,heads,lang})
function progress(){
 $('#up').hidden=scrollY<500
 $('#progress').style.width=(id?Math.min(100,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)*100):0)+'%'
 highlight()
}
window.addEventListener('scroll',progress,{passive:true,signal});progress()
$('#up').onclick=()=>scrollTo(0,0)
async function copy(button,value){
 const label=button.textContent
 try{await navigator.clipboard.writeText(value);button.textContent=t('Copied','已复制')}catch{prompt(t('Copy','复制'),value)}
 setTimeout(()=>button.textContent=label,1400)
}
if($('#share'))$('#share').onclick=()=>copy($('#share'),location.href)
for(const pre of all('.article-body pre')){
 const bar=el('div',undefined,'copyline'),button=el('button',t('Copy','复制'))
 button.onclick=()=>copy(button,pre.innerText)
 bar.append(el('span',[...pre.classList].filter(c=>c!=='sourceCode')[0]||'code'),button)
 pre.before(bar)
}
for(const img of all('.article-body img')){
 const fallback=()=>{
  const caption=img.closest('figure')?.querySelector('figcaption')
  img.replaceWith(a((caption?t('Open original figure','查看原图'):img.alt||t('Original image','查看原图'))+' ↗',img.src))
 }
 img.onerror=fallback
 if(img.complete&&!img.naturalWidth)fallback()
}
api('/views',{path}).then(v=>{
 $('#totals').textContent=`${v.site_pv.toLocaleString()} ${t('views','次访问')} · ${v.site_uv.toLocaleString()} ${t('visitors','位访客')}`
 if($('#views'))$('#views').textContent=v.page_pv+' '+t('views','次阅读')
}).catch(()=>{})
if($('#stats'))api('/stats/coding').then(d=>{
 if(!d.available)return
 $('#stats').append(el('small',t('Coding · 7 days','近 7 天编码')),el('b',d.human_readable),a(t('Activity →','查看动态 →'),'https://li-xiang.xyz/#now'))
}).catch(()=>{})
const like=$('#like')
if(like){
 let liked=false
 function update(d){liked=d.liked;like.textContent=(liked?'♥ ':'♡ ')+t('Like','点赞')+' '+d.count;like.setAttribute('aria-pressed',liked)}
 like.disabled=true
 api('/likes?path='+encodeURIComponent(path)).then(d=>{update(d);like.disabled=false}).catch(()=>like.textContent=fail)
 like.onclick=async()=>{like.disabled=true;try{update(await api('/likes',{path},liked?'DELETE':'POST'))}catch{like.textContent=fail}finally{like.disabled=false}}
}
// Production comments use the original Gitalk repository. Guestbook remains moderated.
const discussion=$('#gitalk-container')
if(discussion){
 const mount=async()=>{
  if(!window.Gitalk){
   const css=el('link');css.rel='stylesheet';css.href='/css/gitalk-local.css';document.head.append(css)
   await new Promise((resolve,reject)=>{
    const script=el('script');script.onload=resolve;script.onerror=reject
    script.src='/js/gitalk-local.js';document.head.append(script)
   })
  }
  if(!discussion.isConnected)return
  new Gitalk({
   clientID:discussion.dataset.client,owner:'XLOverflow',admin:['XLOverflow'],repo:'blog-comments',
   number:Number(discussion.dataset.issue)||-1,id:discussion.dataset.key,language:t('en','zh-CN'),
   proxy:'https://api.li-xiang.xyz/gitalk/token'
  }).render('gitalk-container')
 }
 const start=()=>mount().catch(()=>discussion.textContent=fail)
 if(location.search.includes('code=')||!window.IntersectionObserver)start()
 else{
  const observer=new IntersectionObserver(rows=>{
   if(rows.some(row=>row.isIntersecting)){observer.disconnect();start()}
  },{rootMargin:'400px'})
  observer.observe(discussion)
  signal.addEventListener('abort',()=>observer.disconnect())
 }
}
const form=$('form[data-type="guestbook"]')
if(form){
 const thread=$('#thread'),out=form.querySelector('output')
 api('/guestbook').then(({entries})=>{
  for(const c of entries){
   const block=el('section',undefined,'comment')
   block.append(el('strong',c.name),el('small',' · '+c.created_at.slice(0,10)),el('p',c.message))
   thread.append(block)
  }
  if(!entries.length)thread.append(el('p',t('No messages yet.','还没有留言。'),'hint'))
 }).catch(()=>thread.textContent=fail)
 form.onsubmit=async e=>{
  e.preventDefault()
  const send=form.querySelector('button');send.disabled=true
  try{
   await api('/guestbook',Object.fromEntries(new FormData(form)))
   form.reset();out.textContent=t('Submitted for review','已提交审核')
  }catch(e){out.textContent=e.message==='429'?t('Please try later','请稍后再试'):t('Check your message. Links are not accepted.','请检查内容，留言板不接受链接。')}
  finally{send.disabled=false}
 }
}

const ask=$('#ask'),input=$('#askForm input'),chat=$('#answers')
$('#openAsk').onclick=()=>{ask.showModal();input.focus()}
for(const btn of all('.examples button'))btn.onclick=()=>{input.value=btn.textContent;input.focus()}
let request
ask.addEventListener('close',()=>request?.abort())
$('#askForm').onsubmit=async e=>{
 e.preventDefault();const question=input.value.trim(),send=e.target.querySelector('button')
 if(question.length<3||request)return
 request=new AbortController();send.disabled=true;input.value=''
 const reply=el('p',t('Looking up sources…','正在查找相关文章…'),'reply'),refs=el('div',undefined,'refs')
 chat.append(el('b',question),reply,refs);chat.scrollTop=chat.scrollHeight
 let answer=''
 try{
  const r=await fetch(apiRoot+'/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lang,question}),signal:AbortSignal.any([request.signal,AbortSignal.timeout(50000)])})
  if(!r.ok)throw Error(String(r.status))
  const reader=r.body.pipeThrough(new TextDecoderStream()).getReader()
  let buf='',done=false
  while(!done){
   const part=await reader.read();if(part.done)break;buf+=part.value
   const lines=buf.split('\n\n');buf=lines.pop()
   for(const line of lines){
    if(!line.startsWith('data: '))continue
    const data=JSON.parse(line.slice(6))
    if(data.type==='sources')for(const src of data.sources){
     const u=new URL(src.url,location.href)
     if(/^\/(zh\/)?20\d\d\//.test(u.pathname))refs.append(a(src.title,u.pathname))
    }
    if(data.type==='delta'){answer+=data.text;reply.textContent=answer}
    if(data.type==='error')throw Error(data.code)
    if(data.type==='done')done=true
    chat.scrollTop=chat.scrollHeight
   }
  }
  if(!answer||!done)throw Error('empty')
 }catch(err){reply.textContent=(answer?answer+'\n':'')+(err.message==='429'?t('Rate limit reached. Try again later.','已达提问限额，请稍后再试。'):request.signal.aborted?t('Stopped','已停止'):fail)}
 finally{request=null;send.disabled=false;input.focus()}
}
if($('#bookfilter'))$('#bookfilter').oninput=e=>all('.bookrow').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(e.target.value.toLowerCase()))
for(const b of all('.nav-tabs .tab'))b.type='button'

 return ()=>{controller.abort();request?.abort()}
}
let releasePage=mountPage()
listening.mount()
// Keep the audio element alive only when music is playing. Regular visits stay static.
let navigating,soft=false
async function visit(url,push){
 navigating?.abort()
 const lock=navigating=new AbortController()
 try{
  const r=await fetch(url,{signal:lock.signal})
  if(!r.ok||!r.headers.get('content-type')?.includes('text/html'))throw Error()
  const page=new DOMParser().parseFromString(await r.text(),'text/html')
  if(!page.querySelector('main')||lock.signal.aborted)throw Error()
  releasePage()
  window.MathJax?.typesetClear?.()
  if(push)history.pushState({soft:true},'',r.url+url.hash)
  soft=true
  document.documentElement.lang=page.documentElement.lang
  document.title=page.title
  document.body.dataset.id=page.body.dataset.id
  delete document.body.dataset.layout
  document.body.replaceChildren(...page.body.children,listening.ui)
  document.querySelectorAll('head link[rel=alternate],head link[rel=canonical]').forEach(x=>x.remove())
  document.head.append(...page.head.querySelectorAll('link[rel=alternate],head link[rel=canonical]'))
  scrollTo(0,0)
  releasePage=mountPage()
  listening.mount()
  if(url.hash)document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView()
 }catch(err){if(!lock.signal.aborted)location.assign(url.href)}
}
document.addEventListener('click',event=>{
 if(!listening.playing()||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
 const link=event.target.closest('a[href]')
 if(!link||link.target||link.hasAttribute('download'))return
 const url=new URL(link.href)
 if(url.origin!==location.origin||!url.pathname.endsWith('/')||url.pathname===location.pathname)return
 if(document.querySelector('.message textarea')?.value)return
 event.preventDefault()
 visit(url,true)
})
window.addEventListener('popstate',()=>{if(soft&&location.pathname!==window.renderedPath)visit(new URL(location.href),false)})
