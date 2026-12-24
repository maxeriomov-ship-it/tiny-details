import{dropPool}from'./drop-pool.js'
const css=`.nd{position:absolute;inset:0;container-type:size;overflow:hidden;background:#e4e5e9;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#101116;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none}
.nd:before{content:'';position:absolute;inset:0;background:radial-gradient(70% 55% at 20% 0,#fff,#fff0),linear-gradient(#e9eaee,#d2d4db)}
.nt{position:absolute;left:8cqmin;right:8cqmin;top:6cqmin;height:22cqmin;display:grid;grid-template-columns:repeat(4,1fr);gap:3cqmin}
.nf{position:relative;display:grid;justify-items:center;align-content:start;gap:1.2cqmin;cursor:grab;touch-action:none;transition:opacity .25s,scale .45s cubic-bezier(.2,1.4,.4,1)}
.nf i{width:15cqmin;height:15cqmin;border-radius:2.6cqmin;background:#fff center/cover;box-shadow:0 1.2cqmin 2.8cqmin #1a1d3026,0 0 0 .14cqmin #0000000d;display:grid;place-items:center;font-style:normal;font-weight:680;font-size:3.6cqmin;letter-spacing:-.02em;color:#101116}
.nf span{font-size:2.4cqmin;font-weight:520;padding:.5cqmin 1.3cqmin;border-radius:1.2cqmin;background:#0f7fb5;color:#fff;letter-spacing:-.01em;white-space:nowrap}
.nf.held{opacity:.28}.nf.out{opacity:0;scale:.6}
.nm{position:absolute;left:7cqmin;right:7cqmin;top:32cqmin;bottom:6cqmin;border-radius:6cqmin;background:#fff;box-shadow:0 5cqmin 11cqmin -2cqmin #1a1d3038,0 0 0 .14cqmin #0000000a;padding:3.4cqmin;box-sizing:border-box;display:flex;flex-direction:column;gap:3cqmin}
.nz{position:relative;flex:1;border-radius:4cqmin;background:#19b8d8;outline-offset:1.6cqmin;box-shadow:0 0 0 1.1cqmin #f6f1e8,0 0 0 1.25cqmin #d9d1c2,0 1.4cqmin 2.4cqmin #5a4a2a33,inset 0 0 0 .3cqmin #0003;margin:1.1cqmin;touch-action:none;cursor:pointer}
.nz:focus-visible{outline:.4cqmin solid #0b6f9c}
.nz>p{position:absolute;inset:0;z-index:1;display:grid;place-content:center;text-align:center;margin:0;color:#fff;font-size:5cqmin;font-weight:680;letter-spacing:-.03em;transition:opacity .25s;pointer-events:none;text-shadow:0 .2cqmin 1.6cqmin #00426bcc,0 0 .5cqmin #00426b88}.nz small{display:block;font-size:2.9cqmin;font-weight:560;letter-spacing:-.01em;margin-top:.8cqmin}.nz.busy>p,.nz[data-over]>p{opacity:0}
.nb{display:flex;align-items:center;justify-content:space-between;height:11cqmin;padding:0 .6cqmin}.nb p{margin:0;font-size:2.8cqmin;line-height:1.35;color:#74767f;font-weight:500;letter-spacing:-.01em}.nb b{display:block;color:#101116;font-size:3.5cqmin;font-weight:680;letter-spacing:-.02em}
.nb button{all:unset;box-sizing:border-box;height:10cqmin;padding:0 5cqmin;border-radius:5cqmin;background:#101116;color:#fff;font-size:3.2cqmin;font-weight:640;letter-spacing:-.015em;cursor:pointer;transition:opacity .3s,scale .25s}.nb button:disabled{opacity:.18;pointer-events:none}.nb button:active{scale:.96}.nb button:focus-visible{outline:.4cqmin solid #0b6f9c;outline-offset:.4cqmin}
.ng{position:absolute;left:0;top:0;pointer-events:none;z-index:5}.ng i{position:absolute;left:-7.5cqmin;top:-7.5cqmin;width:15cqmin;height:15cqmin;border-radius:2.6cqmin;background:#fff center/cover;box-shadow:0 2cqmin 5cqmin #1a1d3055;display:grid;place-items:center;font-style:normal;font-weight:680;font-size:3.6cqmin;transition:transform .35s cubic-bezier(.2,1.1,.3,1)}`
const url=n=>new URL(`photos/${n}.jpg`,import.meta.url).href
export function mount(s){
  const F=[['pool.jpg',url(1)],['cabin.jpg',url(4)],['notes.zip',''],['tent.jpg',url(8)]]
  s.innerHTML=`<style>${css}</style><div class="nd"><div class="nt">${F.map(([n,u])=>`<div class="nf"><i ${u?`style="background-image:url(${u})"`:''}>${u?'':'ZIP'}</i><span>${n}</span></div>`).join('')}</div><div class="nm"><div class="nz" aria-label="Drop photos here"><p>Drop photos here<small>or click to choose them</small></p></div><div class="nb"><p role="status"><b>New album</b>No photos yet</p><button disabled>Upload</button></div></div></div>`
  const q=x=>s.querySelector(x),root=q('.nd'),zone=q('.nz'),send=q('.nb button'),note=q('.nb p'),icons=[...s.querySelectorAll('.nf')];let n=0
  const files=Promise.all(F.map(async([name,u])=>u?new File([await(await fetch(u)).blob()],name,{type:'image/jpeg'}):new File(['zip'],name,{type:'application/zip'})))
  const say=(a,b)=>{note.replaceChildren(Object.assign(document.createElement('b'),{textContent:a}),b)}
  const icon=f=>icons[F.findIndex(x=>x[0]===f.name)],back=()=>icons.forEach(x=>x.classList.remove('out','held'))
  const net=dropPool(zone,{accept:'image/*',onFiles:()=>zone.classList.add('busy'),
    onFloat:()=>{n++;say(n+(n>1?' photos':' photo'),'Ready to upload');send.disabled=false},
    onReject:f=>{icon(f)?.classList.remove('out','held');say(n+(n>1?' photos':' photo'),f.name+' is not a photo')}})
  send.onclick=()=>{net.sink();say(n+(n>1?' photos':' photo'),'Uploaded');send.disabled=true;n=0;setTimeout(()=>{zone.classList.remove('busy');back()},1500)}
  // the four files on top are selected, any of them drags all of them
  q('.nt').onpointerdown=async e=>{
    if(!e.target.closest('.nf'))return;e.preventDefault()
    if(n)return
    const g=document.createElement('div');g.className='ng';g.innerHTML=F.map(([,u])=>`<i ${u?`style="background-image:url(${u})"`:''}>${u?'':'ZIP'}</i>`).join('');root.append(g)
    const go=v=>{const b=root.getBoundingClientRect(),z=zone.getBoundingClientRect();g.style.transform=`translate(${v.clientX-b.left}px,${v.clientY-b.top}px)`;const on=v.clientX>z.left&&v.clientX<z.right&&v.clientY>z.top&&v.clientY<z.bottom;on?net.over(v.clientX,v.clientY):net.leave();return on}
    ;[...g.children].forEach((c,i)=>c.style.transform=`translate(${icons[i].getBoundingClientRect().left+icons[i].offsetWidth/2-e.clientX}px,0)`);icons.forEach(x=>x.classList.add('held'));go(e);g.offsetWidth
    ;[...g.children].forEach((c,i)=>c.style.transform=`translate(${(i-1.5)*9}px,${(i-1.5)*-5}px) rotate(${(i-1.5)*7}deg)`)
    const move=v=>go(v),up=async v=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);const on=go(v);g.remove();if(!on)return icons.forEach(x=>x.classList.remove('held'));icons.forEach(x=>x.classList.add('out'));net.drop(await files,v.clientX,v.clientY)}
    addEventListener('pointermove',move);addEventListener('pointerup',up)
  }
}
