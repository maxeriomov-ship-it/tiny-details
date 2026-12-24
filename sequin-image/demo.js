import{sequinImage}from'./sequin-image.js'
const css=`.dv{position:absolute;inset:0;container-type:size;overflow:hidden;background:#f4f3f0;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#17171a;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none}
.dw{position:absolute;inset:7cqmin 7cqmin 0;display:flex;flex-direction:column;gap:4cqmin}.dh{display:flex;align-items:center;justify-content:space-between}.dh h3{margin:0;font-size:7.6cqmin;line-height:1;letter-spacing:-.045em;font-weight:660}
.dh button{all:unset;cursor:pointer;width:10cqmin;height:10cqmin;border-radius:50%;background:#17171a;display:grid;place-items:center;transition:scale .2s}.dh button:active{scale:.9}.dh button:focus-visible{outline:.4cqmin solid #17171a;outline-offset:.5cqmin}.dh svg{width:5cqmin;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;transition:rotate .7s cubic-bezier(.3,1.2,.4,1)}
.dg{display:grid;grid-template-columns:1fr 1fr;gap:2.6cqmin}.dg figure{margin:0;position:relative}.dg figure:first-child{grid-column:1/3}.dg img{display:block;width:100%;height:27cqmin;object-fit:cover;border-radius:3.6cqmin;touch-action:pan-y}.dg figure:first-child img{height:41cqmin}
`
const SETS=[[1,4,8],[12,6,3],[5,2,10]]
const N={1:'Pool house',4:'Overwater cabin',8:'Canvas tent',12:'',6:'',3:'',5:'',2:'',10:''}
export function mount(s){
  s.innerHTML=`<style>${css}</style><div class="dv"><div class="dw"><div class="dh"><h3>Places to stay</h3><button aria-label="Show other places"><svg viewBox="0 0 24 24"><path d="M20 11.500A8 8 0 1 0 18 17.300M20.300 5.500v6h-6"/></svg></button></div><div class="dg"></div></div></div>`
  const g=s.querySelector('.dg'),b=s.querySelector('button');let n=0,run=[]
  const show=()=>{run.forEach(r=>r.stop());g.innerHTML='<figure><img alt=""></figure>'.repeat(3);const set=SETS[n%SETS.length]
    run=[...g.querySelectorAll('img')].map((im,i)=>{const r=sequinImage(im);setTimeout(()=>im.src=new URL(`photos/${set[i]}.jpg`,import.meta.url),900+i*380);return r})}
  b.onclick=()=>{n++;b.firstChild.style.rotate=n*360+'deg';show()};show()
}
