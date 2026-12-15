// Keep one player for the tab. Spotify is a read-only listening feed, not a playback controller.
const listening=(()=>{
 const tracks=window.SITE_MUSIC||[],audio=new Audio()
 audio.preload='none'
 const ui=document.createElement('div')
 ui.className='sound'
 ui.innerHTML=`<button class="sound-toggle" aria-expanded="false" aria-controls="sound-panel"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 17V6l11-3v12M9 9l11-3M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M20 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0"/></svg><span></span></button>
 <section id="sound-panel" hidden><div class="line"><strong></strong><button class="close" aria-label="Close">×</button></div>
 <div id="playing-title"></div><small id="playing-by"></small>
 <input class="seek" type="range" min="0" max="1000" value="0" aria-label="Position">
 <div class="line times"><small>0:00</small><small>–:–</small></div>
 <div class="transport"><button class="prev">⏮</button><button class="start">▶</button><button class="next-song">⏭</button></div>
 <div class="line volume"><button class="mute">◖))</button><input type="range" min="0" max="1" step="0.02" class="vol"><a></a></div>
 <a class="spot-mini" hidden></a></section>`
 document.querySelector('#audio-slot').append(ui)
 const q=s=>ui.querySelector(s),panel=q('#sound-panel')
 const make=(tag,txt,cls)=>{const x=document.createElement(tag);if(txt!=null)x.textContent=txt;if(cls)x.className=cls;return x}
 const t=(a,b)=>document.documentElement.lang.startsWith('zh')?b:a
 let at=Number(sessionStorage.getItem('track'))||0
 if(!tracks[at])at=0
 audio.volume=Number(localStorage.getItem('music-vol')??0.5)
 q('.vol').value=audio.volume
 function draw(){
  const item=tracks[at]
  q('#playing-title').textContent=item.title
  q('#playing-by').textContent=item.artist
  q('.sound-toggle span').textContent=audio.paused?t('Music','音乐'):item.title
  q('.start').textContent=audio.paused?'▶':'Ⅱ'
  q('.start').setAttribute('aria-label',audio.paused?t('Play','播放'):t('Pause','暂停'))
  ui.classList.toggle('on',!audio.paused)
  document.querySelectorAll('#playlist button').forEach((n,i)=>n.setAttribute('aria-pressed',String(i===at&&!audio.paused)))
 }
 const clock=n=>isFinite(n)?Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'):'–:–'
 function show(open){panel.hidden=!open;q('.sound-toggle').setAttribute('aria-expanded',String(open));if(open)updateMusic()}
 q('.sound-toggle').onclick=()=>show(panel.hidden)
 q('.close').onclick=()=>show(false)
 document.addEventListener('click',e=>{if(!ui.contains(e.target))show(false)})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){show(false);q('.sound-toggle').focus()}})
 function play(i){
  at=(i+tracks.length)%tracks.length
  const item=tracks[at];sessionStorage.setItem('track',at)
  if(audio.src!==item.url)audio.src=item.url
  draw()
  audio.play().catch(err=>{if(err.name!=='AbortError')q('#playing-by').textContent=t('Audio unavailable. Try the next track.','此曲暂不可用，试试下一首。')})
 }
 audio.onplay=audio.onpause=draw
 audio.onended=q('.next-song').onclick=()=>play(at+1)
 q('.prev').onclick=()=>play(at-1)
 q('.start').onclick=()=>audio.paused?play(at):audio.pause()
 audio.ontimeupdate=()=>{
  q('.times small').textContent=clock(audio.currentTime)
  q('.times small:last-child').textContent=clock(audio.duration)
  q('.seek').value=audio.duration?1000*audio.currentTime/audio.duration:0
 }
 q('.seek').oninput=e=>{if(isFinite(audio.duration))audio.currentTime=e.target.value/1000*audio.duration}
 q('.vol').oninput=e=>{audio.muted=false;audio.volume=Number(e.target.value);localStorage.setItem('music-vol',e.target.value)}
 q('.mute').onclick=()=>{audio.muted=!audio.muted}
 audio.onvolumechange=()=>{q('.mute').textContent=audio.muted||!audio.volume?'◖×':'◖))'}
 function mediaRow(item,sub){
  const row=make('a',null,'track')
  row.href=item.url;row.target='_blank';row.rel='noopener noreferrer'
  if(item.image){const img=make('img');img.alt='';img.src=item.image;img.loading='lazy';img.onerror=()=>img.replaceWith(make('i','♫','cover-fallback'));row.append(img)}else row.append(make('i','♫','cover-fallback'))
  const info=make('div');info.append(make('b',item.name),make('small',sub))
  row.append(info,make('span','↗'))
  return row
 }
 async function updateMusic(){
  const box=document.querySelector('#listening'),mini=q('.spot-mini')
  if(!box&&panel.hidden)return
  let data
  try{const res=await fetch(document.body.dataset.api?document.body.dataset.api+'/listening':'/api/music',{signal:AbortSignal.timeout(24000)});if(!res.ok)throw Error();data=await res.json()}catch{if(box&&!box.children.length)box.textContent=t('Spotify unavailable','Spotify 暂不可用');return}
  const {history,collections}=data
  const playing=data.playing===true?data.track:data.playing
  const latest=playing||data.track||history?.[0]?.track
  mini.hidden=!latest
  if(latest){mini.href=latest.url;mini.target='_blank';mini.rel='noopener';mini.textContent=(playing?t('On Spotify now','Spotify 正在听'):t('Last on Spotify','Spotify 最近听过'))+' · '+latest.name+' ↗'}
  if(!box||!box.isConnected)return
  const stamp=JSON.stringify(data)
  if(box.lastStamp===stamp)return
  box.lastStamp=stamp
  const children=[]
  const heading=s=>make('h2',s)
  children.push(heading(playing?t('Now playing on Spotify','Spotify 正在听'):t('Last played on Spotify','Spotify 最近播放')))
  if(latest)children.push(mediaRow(latest,latest.artists.join(' · ')))
  else children.push(make('p',t('Nothing playing right now.','现在没有播放记录。')))
  if(!document.body.dataset.api){
  children.push(heading(t('Public playlists','公开歌单')))
  if(collections?.length){
   const grid=make('div',null,'playlists')
   for(const item of collections)grid.append(mediaRow(item,item.count==null?'Spotify':item.count+t(' tracks',' 首')))
   children.push(grid)
  }else children.push(make('p',!data.authorized?t('Waiting for playlist authorization.','等待 Spotify 歌单授权。'):collections?t('No public playlists created by this account.','这个账号还没有自己创建的公开歌单。'):t('Playlists unavailable.','歌单暂时不可用。'),'hint'))
  if(history?.length){
   children.push(heading(t('Recently played','最近听过')))
   for(const entry of history.slice(playing?0:1)){
    const when=new Date(entry.at).toLocaleString(t('en-US','zh-CN'),{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
    children.push(mediaRow(entry.track,entry.track.artists.join(', ')+' · '+when))
   }
  }
  }
  children.push(heading(t('Reading music','阅读配乐')),make('p',t('Plays in this tab, independently of Spotify.','只在当前标签页播放，不控制你的 Spotify。'),'hint'))
  box.replaceChildren(...children)
 }
 function mount(){
  document.querySelector('#audio-slot').append(ui)
  show(false)
  q('.sound-toggle').title=t('Reading music','阅读配乐');q('.sound-toggle').setAttribute('aria-label',q('.sound-toggle').title)
  const list=document.querySelector('#playlist')
  q('strong').textContent=t('Reading music','阅读配乐')
  q('.volume a').textContent=t('All music →','全部音乐 →')
  q('.volume a').href=t('/List/music/','/zh/List/music/')
  for(const [key,en,zh] of [['.prev','Previous','上一首'],['.next-song','Next','下一首'],['.mute','Mute','静音'],['.vol','Volume','音量'],['.seek','Seek','进度']])q(key).setAttribute('aria-label',t(en,zh))
  if(list){
   document.querySelector('#listening').textContent=t('Loading Spotify…','正在同步 Spotify…')
   tracks.forEach((x,i)=>{const btn=make('button','▷  '+x.title+' · '+x.artist);btn.onclick=()=>{if(at===i&&!audio.paused)audio.pause();else play(i);show(true)};list.append(btn)})
  }
  draw();updateMusic()
 }
 setInterval(()=>{if(!document.hidden)updateMusic()},30000)
 return {mount,ui,playing:()=>!audio.paused}
})()
