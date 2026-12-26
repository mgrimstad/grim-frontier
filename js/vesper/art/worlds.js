// Vesper art: pieces the four colonies share (from the plan's r4/worlds.js).
import * as X from './core.js';
const {sky,stars,ridge,soil,gdome,IN,bld,K,lin,rad,rg,mix,cl,H,box,ln,poly,TAU,fbm,night,lattice,broad,shrub}=X;
export const slope=(lv=5,N=0,s=1)=>(c,x,y,R)=>{const m=1-N*.6,G=v=>rg(v.map(q=>q*m)),top=.36+.11*lv,hy=u=>y-R*.03-R*top*Math.pow(cl((u+.80)/1.55),1.25);c.fillStyle=G([120,118,112]);c.fillRect(x-R*1.1,y-R*.04,R*2.2,R*.2);const T=5+lv;for(let i=T-1;i>=0;i--){const u=-.62+i*1.5/T,yy=hy(u+.75/T),X0=x+u*R;poly(c,[[X0,yy],[x+R*1.1,yy],[x+R*1.1,y],[X0,y]],lin(c,X0,0,x+R,0,[[0,G([168,162,150])],[1,G([112,109,104])]]));c.fillStyle=G([98,94,88]);for(let q=0;q<3;q++)c.fillRect(X0,yy+R*(.03+q*.03),R*1.5/T*1.1,1)}
 for(let i=0;i<T;i++){const u=-.62+i*1.5/T,yy=hy(u+.75/T),w=R*1.5/T;if(u>.72)continue;const p=H(i*5+s)<.26;if(p){broad(c,x+u*R+w*.5,yy+1,R*.24,i+s,N*.8)}else{const st=R*.075;bld(c,x+u*R+w*.10,yy+1,w*.74,st*(1.3+(H(i*3+s)>.5)),N,s+i,{st,top:0,col:i%2?[214,209,198]:[190,188,182]})}shrub(c,x+u*R+w*.9,yy+1,R*.07,i,N)}
 bld(c,x-R*.92,y-R*.035,R*.24,R*.26,N,s+9,{st:R*.08,stripe:1,top:0})};
export const towers=(lv=5,N=0,s=1)=>(c,x,y,R)=>{const G=v=>rg(v.map(q=>q*(1-N*.6)));c.fillStyle=G([124,122,116]);c.fillRect(x-R*1.1,y-R*.04,R*2.2,R*.2);const T=[[-.02,.20,1.16],[-.44,.18,.94],[.42,.17,.86],[-.76,.15,.50],[.72,.15,.46]].slice(0,Math.max(2,lv)),k=.55+.09*lv,st=R*.072;const br=(a,b,u)=>{if(!T[a]||!T[b])return;const A=x+T[a][0]*R,B=x+T[b][0]*R,Y=y-R*u*k;box(c,Math.min(A,B),Y-R*.05,Math.abs(A-B),R*.05,N?'rgba(255,212,150,.75)':'rgba(120,146,158,.85)');box(c,Math.min(A,B),Y,Math.abs(A-B),R*.018,G([206,203,194]))};br(0,1,.70);br(0,2,.52);br(1,3,.36);br(2,4,.32);T.forEach(([u,w,h],i)=>{const hh=Math.round(h*k*R/st)*st+st*.3,X0=x+(u-w/2)*R;bld(c,X0,y-R*.03,w*R,hh,N,s+i*3,{st,col:[218,213,203]});const gy=y-R*.03-hh+st*4.36;if(hh>st*7){box(c,X0-1,gy-st*.9,w*R+2,st*.95,G([48,56,44]));for(let q=0;q<4;q++)shrub(c,X0+w*R*(q+.5)/4,gy,w*R*.30,q+i,N);box(c,X0-1.5,gy,w*R+3,st*.14,G([206,203,194]))}});for(let i=0;i<5;i++)shrub(c,x+R*(-.9+i*.45),y-R*.035,R*.10,i,N)};
IN.slope=slope;IN.towers=towers;
export const water=(c,w,y,h,top,bot)=>{c.fillStyle=lin(c,0,y,0,y+h,[[0,top],[1,bot]]);c.fillRect(0,y,w,h)};
export const chop=(c,x0,x1,y,h,s=1,col=[206,220,224],a=.5)=>{for(let i=0;i<(x1-x0)*h/90;i++){const u=Math.pow(H(i*7+s),1.7),yy=y+u*h,L=(4+u*46)*(.4+H(i*3+s)),x=x0+H(i*11+s)*(x1-x0);if(x+L>x1)continue;c.fillStyle=H(i*5)>.45?rg(col,a*(.12+.55*H(i))):`rgba(6,16,24,${a*.5*H(i*9)})`;c.beginPath();c.ellipse(x+L/2,yy,L/2,.5+u*1.1,0,0,TAU);c.fill()}};
// a rigid airship (Halcyon's cities hang from these): nose to the right, the widest point a third back from the nose, a
// long tapering tail with four fins, frame rings and gores in the skin, a gondola and two engine pods on the near side.
// bagR gives the half-height at u (-.5 tail .. .5 nose), so the cables can meet the real underside.
const bagF=u=>{const a=.64;u=Math.max(0,Math.min(1,u));return u<a?.07+.93*Math.pow(Math.sin(Math.PI/2*u/a),1.25):Math.sqrt(Math.max(0,1-((u-a)/(1-a))**2.2))};
export const bagR=(L,D,u)=>D/2*bagF(u+.5);
export const cellBag=(c,x,y,L,D)=>{const R=D/2,X=u=>x-L/2+u*L,r=u=>R*bagF(u),M=60,s=D/100;
 const hull=()=>{c.beginPath();for(let i=0;i<=M;i++){const u=i/M;c[i?'lineTo':'moveTo'](X(u),y-r(u))}for(let i=M;i>=0;i--){const u=i/M;c.lineTo(X(u),y+r(u))}c.closePath()};
 // fins behind the hull: the far side fin shows as a dark sliver
 const fin=(sg,col)=>{const u0=.015,u1=.17;poly(c,[[X(u0),y+sg*r(u0)],[X(u0)-L*.012,y+sg*R*.98],[X(u0)+L*.07,y+sg*R*1.0],[X(u1),y+sg*r(u1)*.98]],col);ln(c,[[X(u0)+L*.004,y+sg*R*.62],[X(u0)+L*.05,y+sg*R*.66]],'rgba(20,24,30,.35)',s*.7);ln(c,[[X(u0)-L*.012,y+sg*R*.98],[X(u0)+L*.07,y+sg*R*1.0]],'#f06a2c',s*1.6)};
 fin(-1,lin(c,0,y-R,0,y,[[0,'#d9d6cc'],[1,'#9a9c9c']]));fin(1,lin(c,0,y,0,y+R,[[0,'#8d8f91'],[1,'#4f545a']]));
 // engine pod on the far side, half hidden
 const pod=(u,dy,sc,far)=>{const px=X(u),py=y+dy,pl=L*.075*sc,pr=D*.075*sc;ln(c,[[px,y+r(u)*.55],[px-pl*.15,py]],far?'#3d4248':'#5b6067',s*2.2*sc);c.save();c.translate(px,py);box(c,-pl*.5,-pr,pl,pr*2,lin(c,0,-pr,0,pr,far?[[0,'#7e8186'],[1,'#3a3f45']]:[[0,'#d4d2ca'],[.5,'#9a9ca0'],[1,'#4a4f55']]),pr);c.fillStyle=far?'#2a2e33':'#3a3f46';c.beginPath();c.ellipse(-pl*.5,0,pr*.42,pr*1.25,0,0,TAU);c.fill();c.strokeStyle=far?'rgba(160,166,170,.25)':'rgba(220,222,218,.55)';c.lineWidth=s*.8;c.beginPath();c.ellipse(-pl*.5,0,pr*.42,pr*1.25,0,0,TAU);c.stroke();box(c,pl*.18,-pr*.9,pl*.05,pr*1.8,'#f06a2c');c.restore()};
 pod(.40,R*.95,.9,1);
 // the hull
 c.save();hull();c.fillStyle=lin(c,0,y-R,0,y+R,[[0,'#f1eee6'],[.18,'#e2dfd5'],[.45,'#c4c3bb'],[.72,'#8f9295'],[.9,'#62676d'],[1,'#4d5258']]);c.fill();c.clip();
 // a warm bounce from the cloud deck along the belly, a cool sky sheen on top
 c.fillStyle=lin(c,0,y+R*.35,0,y+R,[[0,'rgba(196,170,128,0)'],[1,'rgba(196,170,128,.30)']]);c.fillRect(x-L/2,y,L,R);
 c.fillStyle=lin(c,0,y-R,0,y-R*.35,[[0,'rgba(170,190,206,.22)'],[1,'rgba(170,190,206,0)']]);c.fillRect(x-L/2,y-R,L,R);
 // frame rings: each a faint seam with a light edge
 for(let i=1;i<22;i++){const u=i/22,xx=X(u),rr=r(u);c.strokeStyle='rgba(28,32,38,.20)';c.lineWidth=s*.7;c.beginPath();c.ellipse(xx,y,rr*.10,rr,0,-Math.PI/2,Math.PI/2);c.stroke();c.strokeStyle='rgba(255,255,250,.16)';c.beginPath();c.ellipse(xx+s*.9,y,rr*.10,rr,0,-Math.PI/2,Math.PI/2);c.stroke()}
 // gores: lines running nose to tail
 for(const q of[-.82,-.58,-.30,0,.30,.58,.82]){c.strokeStyle=q<0?'rgba(255,255,250,.18)':'rgba(24,28,34,.16)';c.lineWidth=s*.6;c.beginPath();for(let i=0;i<=M;i++){const u=i/M;c[i?'lineTo':'moveTo'](X(u),y+q*r(u))}c.stroke()}
 // a long soft highlight
 c.strokeStyle='rgba(255,255,252,.30)';c.lineWidth=R*.16;c.lineCap='round';c.beginPath();for(let i=8;i<=M-6;i++){const u=i/M;c[i>8?'lineTo':'moveTo'](X(u),y-r(u)*.62)}c.stroke();c.lineCap='butt';
 // the orange band and a darker nose cap with its mooring cone
 {const u0=.70,u1=.725;c.fillStyle='#f06a2c';c.beginPath();for(let i=0;i<=8;i++){const u=u0+(u1-u0)*i/8;c[i?'lineTo':'moveTo'](X(u),y-r(u))}for(let i=8;i>=0;i--){const u=u0+(u1-u0)*i/8;c.lineTo(X(u),y+r(u))}c.fill();c.fillStyle=lin(c,0,y-R,0,y+R,[[0,'rgba(255,220,190,.35)'],[.5,'rgba(0,0,0,0)'],[1,'rgba(40,10,0,.45)']]);c.fill()}
 c.fillStyle=rad(c,X(1)-R*.25,y-R*.25,0,R*.75,[[0,'rgba(90,96,104,.0)'],[.55,'rgba(90,96,104,.0)'],[1,'rgba(60,66,74,.45)']]);c.beginPath();c.ellipse(X(1),y,L*.06,R,0,0,TAU);c.fill();
 // markings, a walkway along the spine, vents along the belly
 for(let i=0;i<4;i++)box(c,X(.80)+i*s*3.4,y-R*.18,s*2.2,s*5.5,'rgba(48,54,62,.55)');
 for(let i=0;i<9;i++){const u=.22+i*.06;box(c,X(u),y-r(u)-s*.4,s*.8,s*2.6,'rgba(60,66,74,.6)')}ln(c,Array.from({length:30},(_,i)=>{const u=.2+i*.018;return[X(u),y-r(u)+s*1.6]}),'rgba(70,76,84,.45)',s*.6);
 for(let i=0;i<7;i++){const u=.28+i*.07;box(c,X(u),y+r(u)-s*3,s*4,s*1.6,'rgba(40,44,50,.5)')}
 c.restore();
 c.strokeStyle='rgba(30,34,40,.55)';c.lineWidth=s*.6;hull();c.stroke();
 // the near side fin, seen edge on
 {const u0=.0,u1=.19;poly(c,[[X(u0)-L*.02,y+R*.06],[X(u1),y+r(u1)*.10],[X(u1),y+r(u1)*.26],[X(u0)-L*.02,y+R*.18]],lin(c,0,y,0,y+R*.3,[[0,'#d6d3c9'],[1,'#6a6f75']]));ln(c,[[X(u0)-L*.02,y+R*.06],[X(u0)-L*.02,y+R*.18]],'#f06a2c',s*1.6)}
 // gondola: a long streamlined cabin under the belly, its windows lit
 {const g0=X(.50),g1=X(.70),gy=y+r(.6)-s*2,gh=D*.13;c.fillStyle=lin(c,0,gy,0,gy+gh,[[0,'#b9b8b0'],[.5,'#8a8d90'],[1,'#3e4349']]);c.beginPath();c.moveTo(g0,gy);c.lineTo(g1,gy);c.quadraticCurveTo(g1+gh*1.2,gy+gh*.2,g1+gh*.2,gy+gh);c.lineTo(g0+gh*.6,gy+gh);c.quadraticCurveTo(g0-gh*.2,gy+gh*.6,g0,gy);c.fill();c.strokeStyle='rgba(30,34,40,.6)';c.lineWidth=s*.5;c.stroke();
  const nw=Math.max(4,Math.round((g1-g0)/(s*4.2)));for(let i=0;i<nw;i++)box(c,g0+gh*.4+i*(g1-g0-gh*.3)/nw,gy+gh*.32,s*2.4,gh*.28,H(i*7+x)>.25?'#ffd69a':'#2c3238');box(c,g0+gh*.3,gy+gh*.72,g1-g0,s*.7,'#f06a2c');ln(c,[[g1-gh*.2,gy+gh],[g1-gh*.2,gy+gh+s*5]],'rgba(60,66,74,.8)',s*.5)}
 pod(.62,R*1.0,1,0);pod(.30,R*.9,.9,0);
 // lights: red on the tail, white on top
 c.fillStyle='rgba(255,70,50,.9)';c.beginPath();c.arc(X(.015)-L*.012,y+R*.98,s*1.1,0,TAU);c.fill();c.fillStyle='rgba(255,250,240,.9)';c.beginPath();c.arc(X(.55),y-r(.55)-s*.8,s*1,0,TAU);c.fill();
 K.setTime(3)};
export const deck=(c,w,h,y0)=>{for(let l=0;l<6;l++){const y=y0+l*(h-y0)/5.2,col=mix([186,176,156],[116,112,106],l/5);for(let i=0;i<60;i++){const x=(H(i*7+l*91)*1.2-.1)*w,d=(fbm(x*.004+l*3,l,0,7,4)-.5)*70,rr=60+H(i*3+l)*110,Y=y+d+H(i*5+l)*20,v=.86+H(i*11+l)*.2;c.save();c.translate(x,Y);c.scale(1,.30);c.fillStyle=rad(c,-rr*.15,-rr*.35,0,rr,[[0,rg(col.map(q=>Math.min(255,q*v*1.12)),.55)],[.6,rg(col.map(q=>q*v),.34)],[1,rg(col.map(q=>q*v),0)]]);c.beginPath();c.arc(0,0,rr,0,TAU);c.fill();c.restore()}c.fillStyle=lin(c,0,y-10,0,y+90,[[0,rg(col.map(q=>q*.9),0)],[1,rg(col.map(q=>q*.80),.55)]]);c.fillRect(0,y-10,w,h)}};
export const snowfall=(c,w,h,n=700,s=1,a=1)=>{for(let l=0;l<3;l++)for(let i=0;i<n*[.62,.3,.05][l];i++){const L=[4,11,30][l]*(.6+H(i*3+l)),x=H(i*7+l*31+s)*(w+40)-20,y=H(i*11+l*17+s)*h;ln(c,[[x,y],[x-L,y+L*.36]],`rgba(226,234,242,${a*[.38,.46,.22][l]*(.4+H(i+l)*.6)})`,[1,1.5,3][l])}};
export const ice=(c,w,h,g,o={})=>{const N=o.N||0;sky(c,w,g+6,N?[[0,'#060a11'],[.6,'#121c29'],[1,'#25323f']]:[[0,'#33465a'],[.55,'#5f7488'],[1,'#8b9cab']]);for(let i=0;i<14;i++){c.fillStyle=`rgba(${i%2?'150,168,184':'30,44,60'},${.08+.08*H(i)})`;c.beginPath();c.ellipse(H(i*7)*w,20+H(i*3)*g*.5,200+H(i)*260,12+H(i*5)*24,-.05,0,TAU);c.fill()}ridge(c,w,g-h*.13,h*.17,21,N?'#1c2836':'#7d8f9f',g+10,1.1,1.1);c.fillStyle=lin(c,0,g-h*.26,0,g,[[0,'rgba(140,158,174,0)'],[1,N?'rgba(44,58,74,.6)':'rgba(150,168,184,.62)']]);c.fillRect(0,g-h*.26,w,h*.26);ridge(c,w,g-h*.03,h*.045,17,N?'#141e2a':'#6b7f91',g+10,1.8);
 c.fillStyle=lin(c,0,g,0,h,N?[[0,'#5a6c80'],[.25,'#334254'],[1,'#0c131c']]:[[0,'#c3cfd9'],[.22,'#8ea2b4'],[.5,'#52687e'],[1,'#1b2836']]);c.fillRect(0,g,w,h-g);for(let i=0;i<w/40;i++){let x=H(i*7)*w,y=g+(h-g)*(.30+H(i*3)*.6);c.strokeStyle=`rgba(200,216,230,${.06+.10*H(i)})`;c.lineWidth=1+H(i*5);c.beginPath();c.moveTo(x,y);for(let q=0;q<4;q++){x+=14+H(i+q*3)*40;y+=(H(i*5+q)-.5)*16;c.lineTo(x,y)}c.stroke()}};
export const dish=(c,x,g,r,N=0)=>{lattice(c,x,g,r*1.1,r*.42,N,[104,110,118]);night(N*.9,()=>K.dish(c,x,g-r*1.35,r,1,-.95))};
