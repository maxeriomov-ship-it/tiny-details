import'./print-download.js'
const css=`.pd{position:absolute;inset:0;container-type:size;overflow:hidden;background:#cfd4de;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#14151a;-webkit-font-smoothing:antialiased}
.pd .c{position:absolute;left:12cqmin;right:12cqmin;top:7cqmin;bottom:7cqmin;border-radius:6cqmin;background:linear-gradient(#f4f5f8,#e9ebf0);box-shadow:0 5cqmin 12cqmin -4cqmin #1c203030,0 0 0 .14cqmin #00000008}
.pd .h{position:absolute;left:6cqmin;right:6cqmin;top:5.500cqmin;display:flex;justify-content:space-between;align-items:flex-start}.pd h3{margin:0;font-size:4.400cqmin;letter-spacing:-.04em;line-height:1.1;font-weight:680}.pd p{margin:.7cqmin 0 0;font-size:2.700cqmin;color:#767b87;letter-spacing:-.015em;font-weight:480}.pd .h div+div{text-align:right}.pd .h div+div p{color:#0c8a45;font-weight:600}
.pd print-download{position:absolute;left:6cqmin;right:6cqmin;top:17cqmin;--height:12cqmin;--radius:3.800cqmin;--color:#17181d;font-size:3.300cqmin;font-weight:620;letter-spacing:-.02em}`
const paper=()=>{const c=document.createElement('canvas'),g=c.getContext('2d'),F='Inter, Onest, -apple-system, system-ui, sans-serif';c.width=1080;c.height=1300
const t=(s,x,y,z=30,w=480,k='#17181d',a='left')=>{g.font=`${w} ${z}px ${F}`;g.fillStyle=k;g.textAlign=a;g.fillText(s,x,y)},l=(y,k='#e3e5ea',h=2)=>{g.fillStyle=k;g.fillRect(84,y,912,h)}
if('letterSpacing'in g)g.letterSpacing='-0.6px'
g.fillStyle='#fdfdfc';g.fillRect(0,0,1080,1300)
g.fillStyle='#ff5a1f';g.beginPath();g.arc(122,142,38,0,7);g.fill();g.fillStyle='#fdfdfc';g.beginPath();g.arc(140,142,24,0,7);g.fill()
t('Fieldwork',182,156,42,700);t('INVOICE',996,152,34,700,'#17181d','right')
t('Billed to',84,268,26,480,'#8a8f9b');t('North Studio',84,310,34,640);t('Number',560,268,26,480,'#8a8f9b');t('1042',560,310,34,640);t('Date',996,268,26,480,'#8a8f9b','right');t('12 Dec 2026',996,310,34,640,'#17181d','right')
l(372,'#17181d',4)
;[['Brand guidelines','$1,200.00'],['Website, 6 pages','$980.00'],['Icon set','$300.00']].forEach(([a,b],i)=>{t(a,84,446+i*88,34,540);t(b,996,446+i*88,34,540,'#17181d','right');l(480+i*88)})
t('Subtotal',560,732,30,480,'#8a8f9b');t('$2,480.00',996,732,30,540,'#17181d','right');t('Tax',560,784,30,480,'#8a8f9b');t('$0.00',996,784,30,540,'#17181d','right')
g.fillStyle='#fff1ea';g.beginPath();g.roundRect(84,836,912,132,24);g.fill();t('Paid in full',124,918,36,640,'#c23c08');t('$2,480.00',956,922,52,720,'#c23c08','right')
t('Card ending 4242',84,1052,28,480,'#8a8f9b');t('Thank you for working with us.',84,1096,28,480,'#8a8f9b')
g.fillStyle='#17181d';for(let i=0,x=640;x<990;i++){const w=[3,6,3,9,4,3,7][i%7];g.fillRect(x,1030,w,96);x+=w+[4,3,7,4][i%4]}
return c}
export function mount(s){
  const w=Math.round(s.clientWidth*.44)
  s.innerHTML=`<style>${css}</style><div class="pd"><div class="c"><div class="h"><div><h3>Invoice 1042</h3><p>North Studio, 12 December</p></div><div><h3>$2,480.00</h3><p>Paid</p></div></div><print-download name="invoice-1042.pdf" width="${w}">Download invoice</print-download></div></div>`
  const b=s.querySelector('print-download');b.root=s.querySelector('.pd');document.fonts?.ready.then(()=>b.preview=paper());b.preview=paper()
  // a slow connection, so the demo has something to wait for
  b.load=async p=>{for(const v of[.14,.22,.41,.47,.68,.74,.93,1]){await new Promise(r=>setTimeout(r,260));p(v)}return new Blob(['demo'])}
  b.addEventListener('save',e=>e.preventDefault())
}
