import{lampTour}from'./lamp-tour.js'
const css=`.lt{position:absolute;inset:0;container-type:size;overflow:hidden;background:#f1efe9;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#17150f;-webkit-font-smoothing:antialiased;isolation:isolate}
.lt button{all:unset;box-sizing:border-box;cursor:pointer}
.lh{position:absolute;left:5cqmin;right:5cqmin;top:4.600cqmin;height:8cqmin;display:flex;align-items:center;gap:2cqmin}.lh h1{margin:0 auto 0 0;font-size:6.400cqmin;letter-spacing:-.045em;font-weight:700;line-height:1}
.lh .s,.lh .i{height:7.600cqmin;border-radius:3.800cqmin;display:flex;align-items:center;gap:1.300cqmin;font-size:2.500cqmin;font-weight:600;letter-spacing:-.01em;padding:0 3cqmin}.lh .s{width:30cqmin;background:#fff;color:#7b776c;font-weight:520;padding:0 2.400cqmin}.lh .i{background:#17150f;color:#fff}
.lt svg{width:3cqmin;height:3cqmin;fill:none;stroke:currentColor;stroke-width:2.200;stroke-linecap:round;stroke-linejoin:round;flex:none}
.lg{position:absolute;left:5cqmin;right:5cqmin;top:16cqmin;bottom:17.5cqmin;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:3cqmin}
.lc{background:#fff;border-radius:4.400cqmin;padding:1.600cqmin;display:flex;flex-direction:column}.lc i{flex:1;border-radius:3cqmin;background:#ddd center/cover}
.lc div{display:flex;align-items:center;justify-content:space-between;padding:1.700cqmin 1.200cqmin .7cqmin}.lc b{display:block;font-size:3cqmin;font-weight:680;letter-spacing:-.025em}.lc span{font-size:2.300cqmin;color:#79756a;font-weight:500}
.lc button{width:7cqmin;height:7cqmin;border-radius:50%;background:#f1efe9;display:grid;place-items:center}.lt .n{position:absolute;right:5cqmin;bottom:4.200cqmin;height:10cqmin;padding:0 4.400cqmin 0 3.600cqmin;border-radius:5cqmin;background:#ff5b2e;color:#fff;display:flex;align-items:center;gap:1.400cqmin;font-size:3.100cqmin;font-weight:680;letter-spacing:-.02em}.lt .n svg{width:3.800cqmin;height:3.800cqmin}
.lt .again{opacity:0;pointer-events:none;position:absolute;left:50%;top:50%;translate:-50% -50%;height:9cqmin;padding:0 4cqmin;border-radius:5cqmin;background:#17150f;color:#fff;display:grid;place-items:center;font-size:2.800cqmin;font-weight:650;transition:opacity .3s}.lt .again.on{opacity:1;pointer-events:auto}`
const heart='<svg viewBox="0 0 24 24"><path d="M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.200a4.300 4.300 0 0 1 7.500 2.600C19.500 15.400 12 20 12 20Z"/></svg>'
export function mount(s){
  const T=[['Lakeside pool','May 12, 4 friends',1],['Water cabins','June 3, 2 friends',4],['River camp','July 20, 6 friends',8],['Old town','August 9, just you',12]]
  s.innerHTML=`<style>${css}</style><div class="lt"><div class="lh"><h1>Trips</h1><button class="s"><svg viewBox="0 0 24 24"><path d="m20 20-4.500-4.500M17.500 11a6.500 6.500 0 1 1-13 0 6.500 6.500 0 0 1 13 0Z"/></svg>City, date, friend</button><button class="i">Invite</button></div><div class="lg">${T.map(([a,b,n])=>`<div class="lc"><i style="background-image:url(${new URL(`photos/${n}.jpg`,import.meta.url)})"></i><div><p style="margin:0"><b>${a}</b><span>${b}</span></p><button aria-label="Save">${heart}</button></div></div>`).join('')}</div><button class="n"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>New trip</button><button class="again">Show the tour again</button></div>`
  const root=s.querySelector('.lt'),again=s.querySelector('.again')
  const run=()=>{again.classList.remove('on');lampTour([
    {el:'.lc:nth-child(3) button',title:'Save the good ones',text:'Saved trips stay on your phone, even with no signal.'},
    {el:'.lh .s',title:'Find any trip',text:'Search by city, by date or by who was there.'},
    {el:'.n',title:'Plan the next one',text:'Pick the dates and friends get an invite.'}],{root,onEnd:()=>setTimeout(()=>again.classList.add('on'),2100)})}
  again.onclick=run;setTimeout(run,700)
}
