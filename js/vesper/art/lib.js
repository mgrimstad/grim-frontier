// Vesper art: shared helpers (from the plan's r4/lib.js). Planets, noise, rings, stars, sky.
import * as K from '../../../dev/kit.js'; import { drawArk3 } from '../../../dev/designs/ark3.js'; import * as LA from '../../launchers.js';
K.setStyle(9); K.setTime(3.2);
export { K, drawArk3, LA };
export const TAU=Math.PI*2, H=K.hash, mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t), rg=(c,a=1)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`, cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const lin=(c,x0,y0,x1,y1,st)=>{const g=c.createLinearGradient(x0,y0,x1,y1);st.forEach(([o,s])=>g.addColorStop(o,s));return g};
export const rad=(c,x,y,r0,r,st)=>{const g=c.createRadialGradient(x,y,r0,x,y,r);st.forEach(([o,s])=>g.addColorStop(o,s));return g};
const vn=(x,y,z,s)=>{const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z);const f=t=>t*t*(3-2*t),u=f(x-xi),v=f(y-yi),w=f(z-zi);const h=(a,b,c)=>H((xi+a)*73+(yi+b)*1931+(zi+c)*27191+s*7717);
 const L=(a,b,t)=>a+(b-a)*t;return L(L(L(h(0,0,0),h(1,0,0),u),L(h(0,1,0),h(1,1,0),u),v),L(L(h(0,0,1),h(1,0,1),u),L(h(0,1,1),h(1,1,1),u),v),w)};
export const fbm=(x,y,z,s=1,o=5)=>{let a=.5,r=0,n=0;for(let i=0;i<o;i++){r+=a*vn(x,y,z,s+i);n+=a;a*=.5;x*=2.03;y*=2.03;z*=2.03}return r/n};
const ramp=(st,t)=>{t=cl(t);for(let i=1;i<st.length;i++)if(t<=st[i][0]){const a=st[i-1],b=st[i];return mix(a[1],b[1],(t-a[0])/(b[0]-a[0]||1))}return st[st.length-1][1]};
export const PL={
 solace:{ramp:[[0,[52,78,92]],[.40,[78,108,118]],[.46,[190,176,150]],[.62,[214,198,168]],[.8,[176,150,124]],[1,[236,232,224]]],cloud:.55,atm:[196,214,222],cap:.93,f:2.6},
 solace2:{ramp:[[0,[28,74,104]],[.44,[52,118,138]],[.48,[170,164,120]],[.6,[96,128,78]],[.8,[70,104,66]],[1,[220,220,206]]],cloud:.62,atm:[170,206,226],cap:.86,f:2.1},
 fornax:{ramp:[[0,[255,186,92]],[.30,[244,120,44]],[.37,[96,40,28]],[.48,[46,38,38]],[1,[92,80,76]]],emit:.36,atm:[214,110,60],f:2.8},
 nerea:{ramp:[[0,[14,58,84]],[.5,[28,104,124]],[.70,[58,146,150]],[.76,[150,176,140]],[1,[214,208,176]]],cloud:.68,atm:[150,214,222],f:1.7},
 umbra:{ramp:[[0,[40,52,74]],[.45,[92,112,138]],[.5,[52,66,92]],[.7,[142,160,182]],[1,[206,218,230]]],crack:1,atm:[110,140,180],f:2.3},
 halcyon:{ramp:[[0,[126,156,166]],[.3,[176,196,194]],[.5,[214,212,192]],[.7,[150,180,184]],[1,[226,226,212]]],gas:1,atm:[190,214,214],f:1},
 mira:{ramp:[[0,[120,118,122]],[.5,[164,160,160]],[1,[212,208,204]]],f:3.2}};
const cache={};
export function planet(name,R,lx=-.75,ly=-.35,lz=.55,rot=0){const P=PL[name],S=Math.ceil(R*2+6),key=[name,S,lx,ly,lz,rot]+'';if(cache[key])return cache[key];const cv=document.createElement('canvas');cv.width=cv.height=S;const c=cv.getContext('2d'),im=c.createImageData(S,S),d=im.data;const ln=Math.hypot(lx,ly,lz);lx/=ln;ly/=ln;lz/=ln;
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){const x=(i-S/2+.5)/R,y=(j-S/2+.5)/R,q=x*x+y*y;if(q>1.03)continue;const aa=cl((1-Math.sqrt(q))*R+.5),z=Math.sqrt(Math.max(0,1-q));const cr=Math.cos(rot),sr=Math.sin(rot),X=x*cr+z*sr,Z=z*cr-x*sr,f=P.f;let t,col,em=0;
  if(P.gas){const w=fbm(X*1.5,y*5,Z*1.5,9,4)-.5;const la=y*.96+x*.2;t=.5+.42*Math.sin(la*13+w*4.5)*.6+(fbm(X*3,la*16,Z*3,3,4)-.5)*.55;col=ramp(P.ramp,t)}
  else{let w=fbm(X*f+4,y*f,Z*f,5,4);t=fbm(X*f+w*1.6,y*f+w*1.2,Z*f,2,6);t=cl((t-.27)*2.1);if(P.crack){const k=Math.abs(fbm(X*3.2,y*3.2,Z*3.2,21,5)-.5);if(k<.018)t=.47}col=ramp(P.ramp,t);if(P.emit&&t<P.emit)em=1;if(P.cap){const q=cl((Math.abs(y)+(w-.5)*.42+(fbm(X*9,y*9,Z*9,77,3)-.5)*.10-P.cap+.02)*22);if(q)col=mix(col,[232,236,238],q)}}
  let nl=x*lx+y*ly+z*lz;let di=cl(nl*1.15+.06);di=Math.pow(di,.8);let o=col.map(v=>v*(di*.98+.012));
  if(P.cloud){const cc=fbm(X*2.6+fbm(X*2,y*3,Z*2,31,3)*1.5,y*4.6,Z*2.6,41,6);const a=cl((cc-(1-P.cloud*.78))*5)*.85;o=mix(o,[238,236,230].map(v=>v*di),a)}
  if(em)o=o.map((v,q)=>Math.max(v,col[q]*.85));if(P.atm){const rim=Math.pow(1-z,2.6)*cl(nl*1.6+.25);o=mix(o,P.atm.map(v=>v*cl(nl*1.4+.3)),rim*.85)}
  const n=(j*S+i)*4;d[n]=o[0];d[n+1]=o[1];d[n+2]=o[2];d[n+3]=255*aa}
 c.putImageData(im,0,0);return cache[key]=cv}
export function put(c,name,x,y,R,sc=2,...l){const s=planet(name,R*sc,...l);c.drawImage(s,x-s.width/2/sc,y-s.height/2/sc,s.width/sc,s.height/sc)}
export function rings(c,x,y,R,front,tilt=.2,rot=-.28,a=1){c.save();c.translate(x,y);c.rotate(rot);c.beginPath();c.rect(-R*4,front?0:-R*4,R*8,R*4);c.clip();for(let i=0;i<46;i++){const r=R*(1.32+i/46*.98),g=H(i*5+2);if(i>27&&i<31)continue;c.strokeStyle=rg(mix([150,152,146],[226,218,200],g),a*(.16+.5*g));c.lineWidth=R*.98/46*1.05;c.beginPath();c.ellipse(0,0,r,r*tilt,0,0,TAU);c.stroke()}
 c.restore()}
export function stars(c,w,h,n,seed=1){for(let i=0;i<n;i++){const b=Math.pow(H(i*3+seed),6),s=.45+b*1.2;c.fillStyle=rg(mix([190,205,230],[255,236,214],H(i*7+seed)),.18+.75*b+.15*H(i));c.beginPath();c.arc(H(i*11+seed)*w,H(i*13+seed)*h,s,0,TAU);c.fill()}}
export function sky(c,w,h,st){c.fillStyle=lin(c,0,0,0,h,st);c.fillRect(0,0,w,h)}
export function bush(c,x,y,w,s,N=0){const m=1-N*.5;for(let i=0;i<6;i++){c.fillStyle=rg(mix([58,86,52],[132,146,78],H(s*3+i)).map(v=>v*m));c.beginPath();c.arc(x+(H(s+i)-.5)*w,y-w*.12*H(s+i*2),w*(.12+.1*H(i+s*5)),0,TAU);c.fill()}}
export const milky=(c,w,h)=>{c.save();c.translate(w/2,h/2);c.rotate(-.62);for(let i=0;i<70;i++){const x=(H(i*3)-.5)*w*1.7,y=(H(i*7)+H(i*11)-1)*h*.16,r=50+H(i)*80;c.fillStyle=rad(c,x,y,0,r,[[0,rg(mix([92,112,150],[186,140,110],H(i*5)),.075)],[1,'rgba(90,110,150,0)']]);c.fillRect(x-r,y-r,r*2,r*2)}for(let i=0;i<26;i++){const x=(H(i*13)-.5)*w*1.5,y=(H(i*17)-.5)*h*.10,r=26+H(i)*40;c.fillStyle=rad(c,x,y,0,r,[[0,'rgba(6,8,12,.34)'],[1,'rgba(6,8,12,0)']]);c.fillRect(x-r,y-r,r*2,r*2)}for(let i=0;i<900;i++){const g=H(i*3)+H(i*5)+H(i*7)-1.5;c.fillStyle=rg(mix([190,206,236],[255,226,194],H(i)),.12+.5*Math.pow(H(i*9),4));c.fillRect((H(i*11)-.5)*w*1.6,g*h*.24,1,1)}c.restore()};
export const bg=(c,w,h,s)=>{c.fillStyle='#06080c';c.fillRect(0,0,w,h);milky(c,w,h);stars(c,w,h,w*h/3600,s)};
