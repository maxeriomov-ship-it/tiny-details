import'./string-player.js'
const css=`.sp{position:absolute;inset:0;container-type:size;overflow:hidden;background:#140d10;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#fff4ec;-webkit-font-smoothing:antialiased}
.sp .bg{position:absolute;inset:-12%;background-size:cover;filter:blur(8cqmin) saturate(1.2) brightness(.32)}
.sp .cv{position:absolute;left:50%;top:8cqmin;width:43cqmin;aspect-ratio:1;translate:-50% 0;border-radius:4.400cqmin;background-size:cover;box-shadow:0 5cqmin 11cqmin -2cqmin #000c,0 0 0 .14cqmin #ffffff14}
.sp .n{position:absolute;left:10cqmin;right:10cqmin;top:54cqmin;text-align:center}.sp h3{margin:0;font-size:5cqmin;letter-spacing:-.045em;font-weight:680}.sp p{margin:.7cqmin 0 0;font-size:2.900cqmin;color:#ffffff8c;letter-spacing:-.015em;font-weight:480}
.sp string-player{position:absolute;left:10cqmin;right:10cqmin;top:68.300cqmin;--height:10cqmin;--color:#ff6a3a;--tip:#ffe0b0;--rest:#ffffff66}
.sp .t{position:absolute;left:10cqmin;right:10cqmin;top:81cqmin;display:flex;justify-content:space-between;font-size:2.500cqmin;color:#ffffff80;font-variant-numeric:tabular-nums;font-weight:520}
.sp .ctl{position:absolute;left:0;right:0;top:83cqmin;display:flex;justify-content:center;align-items:center;gap:7cqmin}.sp button{all:unset;cursor:pointer;display:grid;place-items:center}.sp button svg{width:5cqmin;fill:#fff4ec}.sp .pl{width:12cqmin;height:12cqmin;border-radius:50%;background:#fff4ec}.sp .pl svg{fill:#1a0f10;width:5.400cqmin}`
const P='<path d="M7 4.500v15a1 1 0 0 0 1.500.86l12-7.500a1 1 0 0 0 0-1.720l-12-7.500A1 1 0 0 0 7 4.500z"/>',S='<path d="M7 4.500h3.500v15H7zM13.500 4.500H17v15h-3.500z"/>'
const mm=t=>`${t/60|0}:${String(Math.floor(t%60)).padStart(2,'0')}`
export function mount(s){
  const u=f=>new URL(f,import.meta.url).href
  s.innerHTML=`<style>${css}</style><div class="sp"><div class="bg" style="background-image:url(${u('./cover.jpg')})"></div><div class="cv" style="background-image:url(${u('./cover.jpg')})"></div><div class="n"><h3>Last Light</h3><p>Slow Coast</p></div><string-player></string-player><div class="t"><span>0:00</span><span>0:47</span></div><div class="ctl"><button aria-label="Back"><svg viewBox="0 0 24 24"><path d="M5 5h2.500v14H5zM19 6v12a1 1 0 0 1-1.550.830l-8.500-6a1 1 0 0 1 0-1.660l8.500-6A1 1 0 0 1 19 6z"/></svg></button><button class="pl" aria-label="Play"><svg viewBox="0 0 24 24">${P}</svg></button><button aria-label="Next"><svg viewBox="0 0 24 24"><path d="M16.500 5H19v14h-2.500zM5 6v12a1 1 0 0 0 1.550.830l8.500-6a1 1 0 0 0 0-1.660l-8.500-6A1 1 0 0 0 5 6z"/></svg></button></div></div>`
  const p=s.querySelector('string-player'),b=s.querySelector('.pl'),[l,r]=s.querySelectorAll('.t span')
  const a=new Audio(u('./song.mp3'));a.addEventListener("loadedmetadata",()=>{if(a.currentTime<1)a.currentTime=15.6},{once:true})
  p.audio=a
  const tell=t=>{l.textContent=mm(t);if(a.duration)r.textContent=mm(a.duration)}
  a.addEventListener('timeupdate',()=>p.held||tell(a.currentTime));p.addEventListener('scrub',e=>tell(e.detail));tell(15.6)
  b.onclick=()=>{a.paused?a.play():a.pause();b.firstElementChild.innerHTML=a.paused?P:S}
  // stops when the demo leaves the page
  const w=setInterval(()=>{if(!s.isConnected||!p.isConnected){a.pause();clearInterval(w)}},500)
}
