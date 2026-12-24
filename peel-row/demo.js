import{peelRow}from'./peel-row.js'
const css=`.pl{position:absolute;inset:0;container-type:size;overflow:hidden;background:#d9d6f2;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#16141f;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none}
.pl:before{content:'';position:absolute;inset:0;background:radial-gradient(70% 50% at 10% 0,#f3efff,#f3efff00),radial-gradient(70% 60% at 100% 100%,#b9b4ec,#b9b4ec00),#d9d6f2}
.pk{position:absolute;inset:7.4cqmin 8cqmin 0}.pk h3{margin:0 0 4.6cqmin 1cqmin;font-size:8.4cqmin;line-height:1;letter-spacing:-.047em;font-weight:660;display:flex;justify-content:space-between;align-items:baseline}.pk h3 span{font-size:3.6cqmin;letter-spacing:-.02em;font-weight:560;color:#5f5b7d;margin-right:1cqmin}
.pg_{display:grid;row-gap:2.2cqmin}
.pr{position:relative;height:17.2cqmin;box-sizing:border-box;display:flex;align-items:center;gap:3.6cqmin;padding:0 4.4cqmin 0 2.2cqmin;border-radius:4.6cqmin;background:#fff;cursor:grab;outline-offset:.5cqmin}.pr:focus-visible{outline:.4cqmin solid #4b3bd6}
.pr img{width:12.8cqmin;height:12.8cqmin;border-radius:3.2cqmin;object-fit:cover;pointer-events:none}.pr p{margin:0;font-size:3.1cqmin;line-height:1.4;color:#77738c;font-weight:500;letter-spacing:-.012em}.pr b{display:block;font-size:4.2cqmin;line-height:1.25;letter-spacing:-.028em;font-weight:640;color:#16141f}.pr i{margin-left:auto;font-style:normal;font-size:4cqmin;font-weight:620;letter-spacing:-.025em}`
const L=[[1,'Pool house','Sri Lanka, 4 guests','$210'],[4,'Overwater cabin','Maldives, 2 guests','$640'],[8,'Canvas tent','Wales, 2 guests','$95'],[12,'Hillside estate','Scotland, 6 guests','$380']]
export function mount(s){
  s.innerHTML=`<style>${css}</style><div class="pl"><div class="pk"><h3>Saved<span></span></h3><div class="pg_"></div></div></div>`
  const g=s.querySelector('.pg_'),c=s.querySelector('h3 span'),n=()=>c.textContent=[...g.children].filter(r=>r.style.display!=='none').length+' places'
  const fill=()=>{g.innerHTML=L.map(([p,a,b,d])=>`<div class="pr" tabindex="0"><img alt="" src="${new URL(`photos/${p}.jpg`,import.meta.url)}"><p><b>${a}</b>${b}</p><i>${d}</i></div>`).join('');n();[...g.children].forEach(r=>{const p=peelRow(r,{label:'Remove',color:'#ff3347',onPeel:()=>{r.remove();n();if(!g.children.length&&s.isConnected)setTimeout(fill,700)}});r.firstChild.decode?.().then(p.refresh,()=>{})})};fill()
}
