import{holdToCrumple}from'./paper.js'
const here=new URL('.',import.meta.url).href
const css=`.pp{--u:1cqmin;position:absolute;inset:0;container-type:size;overflow:hidden;background:#d8d5cf;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
.pp:before{content:'';position:absolute;inset:0;background:radial-gradient(90% 70% at 30% 0,#f3f1ec,#f3f1ec00),linear-gradient(#dcd9d3,#bdb9b1)}
.pf{position:absolute;left:50%;top:-14cqmin;width:78cqmin;height:109cqmin;translate:-50%;box-sizing:border-box;border-radius:12.5cqmin;background:#050506;padding:1.15cqmin;box-shadow:inset 0 0 0 .22cqmin #77747066,inset 0 0 0 .5cqmin #1c1b1a,0 .3cqmin .6cqmin #0004,0 5cqmin 9cqmin -2cqmin #2b261d88}
.ps{position:relative;height:100%;border-radius:11.4cqmin;overflow:hidden;background:#000}
.ph{position:absolute;left:4cqmin;right:4cqmin;top:17cqmin;display:flex;justify-content:space-between;align-items:center}
.ph h3{margin:0;font-size:5.9cqmin;line-height:1.05;letter-spacing:-.032em;font-weight:700}.ph p{margin:.7cqmin 0 0;font-size:2.3cqmin;line-height:1.2;color:#9b9ba1;font-weight:500;letter-spacing:-.005em}
.gl{background:linear-gradient(#ffffff2e,#ffffff14);backdrop-filter:blur(2.2cqmin) saturate(1.7);-webkit-backdrop-filter:blur(2.2cqmin) saturate(1.7);box-shadow:inset 0 .12cqmin .1cqmin #ffffff59,inset 0 -.1cqmin .1cqmin #ffffff1f,inset 0 0 0 .1cqmin #ffffff1c,0 1cqmin 3cqmin #0005}
.pm{width:7.4cqmin;height:7.4cqmin;border-radius:50%;display:grid;place-items:center;gap:0}.pm:before{content:'';width:.72cqmin;height:.72cqmin;border-radius:50%;background:#fff;box-shadow:-1.35cqmin 0 #fff,1.35cqmin 0 #fff}
.pg{position:absolute;left:1.5cqmin;right:1.5cqmin;top:29.5cqmin;display:grid;grid-template-columns:repeat(3,1fr);gap:.8cqmin}
.pg img{width:100%;aspect-ratio:1;object-fit:cover;display:block;border-radius:2.1cqmin;-webkit-user-drag:none;transform-origin:0 0}.pg img:first-child{grid-column:span 2;grid-row:span 2}
.pd{position:absolute;inset:auto 0 0;height:27cqmin;background:linear-gradient(#0000,#000000b8 75%);pointer-events:none}
.pb{position:absolute;left:4cqmin;right:4cqmin;bottom:4cqmin;height:9.4cqmin;display:flex;justify-content:space-between;align-items:center}
.rb{width:9.4cqmin;height:9.4cqmin;border-radius:50%;display:grid;place-items:center;transition:transform .5s cubic-bezier(.3,1.9,.5,1)}
.rb svg{width:4.7cqmin;height:4.7cqmin;fill:none;stroke:#fff;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.rb:has([data-paper=open]){transform:scale(1.13)}.rb:has([data-paper=in]){transform:scale(.93)}
.bin .lid{transition:transform .34s cubic-bezier(.3,1.5,.5,1);transform-origin:19.500px 6.500px}.bin[data-paper=open] .lid{transform:translate(1px,-1.500px) rotate(52deg)}.bin[data-paper=in] .lid{transform:rotate(14deg)}
.pc{position:relative;height:9.4cqmin;width:37cqmin;border-radius:9cqmin;transition:width .55s cubic-bezier(.25,1.25,.4,1)}.pc.u{width:43cqmin}
.pc>div{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:opacity .25s,filter .3s,transform .45s cubic-bezier(.2,.9,.25,1)}
.pc b{font-size:2.7cqmin;line-height:1.2;font-weight:600;letter-spacing:-.015em}.pc small{font-size:2cqmin;line-height:1.25;color:#ffffffa6;font-weight:500}
.pc .y{flex-direction:row;justify-content:space-between;padding:0 1.2cqmin 0 4cqmin;opacity:0;filter:blur(.8cqmin);transform:translateY(1.6cqmin);pointer-events:none}
.pc.u .num{opacity:0;filter:blur(.8cqmin);transform:translateY(-1.6cqmin)}.pc.u .y{opacity:1;filter:none;transform:none;pointer-events:auto}
.pu{all:unset;box-sizing:border-box;height:7cqmin;padding:0 3.4cqmin;border-radius:7cqmin;background:#fff;color:#0b0b0c;font-size:2.7cqmin;font-weight:600;letter-spacing:-.015em;display:grid;place-items:center}.pu:focus-visible{outline:.4cqmin solid #6ab0ff;outline-offset:.3cqmin}`
export function mount(s){
  s.innerHTML=`<style>${css}</style><div class="pp"><div class="pf"><div class="ps"><div class="ph"><div><h3>Long summer</h3><p>Where we slept, swam and ate</p></div><span class="pm gl"></span></div><div class="pg">${Array.from({length:12},(_,i)=>`<img src="${here}photos/${i+1}.jpg" alt="Photo ${i+1}" draggable="false">`).join('')}</div><div class="pd"></div><div class="pb"><span class="rb gl"><svg viewBox="0 0 24 24"><path d="M12 14.500V3.200M8 6.800l4-3.900 4 3.900M8 10H6.800A1.800 1.800 0 0 0 5 11.800v7.400A1.800 1.800 0 0 0 6.800 21h10.400a1.800 1.800 0 0 0 1.800-1.800v-7.400a1.800 1.800 0 0 0-1.800-1.800H16"/></svg></span><div class="pc gl"><div class="num"><b><span class="n">48</span> photos</b><small>Hold one to delete it</small></div><div class="y" inert><b>Photo deleted</b><button class="pu">Undo</button></div></div><span class="rb gl"><svg class="bin" viewBox="0 0 24 24" aria-label="Bin"><g class="can"><path d="M6 6.800l.9 12.400A2 2 0 0 0 8.900 21h6.200a2 2 0 0 0 2-1.800L18 6.800M10 10.800l.25 6M14 10.800l-.25 6"/></g><g class="lid"><path d="M4.200 6.500h15.600M9 6.300V4.700A1.700 1.700 0 0 1 10.700 3h2.600A1.700 1.700 0 0 1 15 4.700v1.600"/></g></svg></span></div></div></div></div>`
  const $=q=>s.querySelector(q),g=$('.pg'),bin=$('.bin'),u=$('.pu'),gone=[]
  const state=()=>{$('.n').textContent=48-gone.length;$('.pc').classList.toggle('u',!!gone.length);$('.pc .y').inert=!gone.length}
  // the others glide and grow into the free place
  const glide=(change,skip)=>{const was=new Map([...g.children].map(e=>[e,e.getBoundingClientRect()]));change();for(const e of g.children){const a=was.get(e),b=e.getBoundingClientRect();if(!a||e===skip||(a.left===b.left&&a.top===b.top&&a.width===b.width))continue
    e.style.zIndex=a.width!==b.width?2:1;e.style.position='relative';e.animate([{transform:`translate(${a.left-b.left}px,${a.top-b.top}px) scale(${a.width/b.width})`},{transform:'none'}],{duration:620,easing:'cubic-bezier(.3,1.12,.35,1)'}).onfinish=()=>{e.style.zIndex=e.style.position=''}}}
  for(const img of g.children)holdToCrumple(img,{into:bin,rim:.27,onDelete(ball){const next=img.nextSibling;gone.push({img,ball,next});glide(()=>img.remove());state()}})
  u.onclick=()=>{const x=gone.pop();if(!x)return;glide(()=>g.insertBefore(x.img,x.next?.isConnected?x.next:null),x.img);x.ball.undo();state()}
}
