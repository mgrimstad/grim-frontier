// Vesper art: geodesic glass shells (from the plan's r4/geo.js). Real icosahedral subdivision, panels, struts, hubs.
import {K,TAU,H,mix,rg,cl,lin,rad} from './lib.js';
const G={};const ph=(1+Math.sqrt(5))/2;
export function mesh(f){if(G[f])return G[f];let V=[[-1,ph,0],[1,ph,0],[-1,-ph,0],[1,-ph,0],[0,-1,ph],[0,1,ph],[0,-1,-ph],[0,1,-ph],[ph,0,-1],[ph,0,1],[-ph,0,-1],[-ph,0,1]];const F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
 const n=Math.hypot(1,ph),c=ph/n,s=1/n;V=V.map(([x,y,z])=>{x/=n;y/=n;z/=n;return[x*c+y*s,-x*s+y*c,z]});const t=.21;V=V.map(([x,y,z])=>[x*Math.cos(t)+z*Math.sin(t),y,z*Math.cos(t)-x*Math.sin(t)]);
 const P=[],ix={},T=[],add=p=>{const m=Math.hypot(...p);p=p.map(v=>v/m);const k=p.map(v=>Math.round(v*1e4)).join();if(ix[k]==null){ix[k]=P.length;P.push(p)}return ix[k]};
 for(const[a,b,d]of F){const g=[];for(let i=0;i<=f;i++){g[i]=[];for(let j=0;j<=f-i;j++){const k=f-i-j;g[i][j]=add([0,1,2].map(q=>(V[a][q]*k+V[b][q]*i+V[d][q]*j)/f))}}for(let i=0;i<f;i++)for(let j=0;j<f-i;j++){T.push([g[i][j],g[i+1][j],g[i][j+1]]);if(j<f-i-1)T.push([g[i+1][j],g[i+1][j+1],g[i][j+1]])}}
 const E={},Tn=T.map((t,i)=>{for(let q=0;q<3;q++){const a=t[q],b=t[(q+1)%3],k=Math.min(a,b)+'_'+Math.max(a,b);(E[k]=E[k]||[a,b]).push(i)}return[0,1,2].map(q=>(P[t[0]][q]+P[t[1]][q]+P[t[2]][q])/3)});
 return G[f]={P,T,Tn,E:Object.values(E)}}
export const TINT={solace:{sky:[186,214,222],glow:[255,196,120],warm:[255,226,184]},fornax:{sky:[232,160,104],glow:[255,170,86],warm:[255,190,120]},nerea:{sky:[150,214,214],glow:[255,206,140],warm:[250,236,200]},halcyon:{sky:[216,220,206],glow:[255,210,150],warm:[255,234,196]},umbra:{sky:[150,180,214],glow:[255,190,108],warm:[200,226,240]}};
export function geo(c,x,y,R,o={}){const M=mesh(o.f||6),cut=o.full?-2:-(o.cut??.26),N=o.night||0,tn=TINT[o.tint||'solace'],lift=o.lift||0,seed=o.seed||1,cy=o.full?y:y-R*-cut,px=p=>[x+p[0]*R,cy-p[1]*R];
 const fr=[228,223,211],fd=[96,102,110];
 const clip=()=>{c.beginPath();c.rect(x-R*3,cy-R*4,R*6,(o.full?R*8:y-cy+R*4));c.clip()};
 const disc=()=>{c.beginPath();c.arc(x,cy,R*.985,0,TAU)};
 c.save();clip();
 if(lift<1){disc();c.fillStyle=lin(c,x-R,cy-R,x+R,cy+R,[[0,rg(tn.sky,.20*(1-N)*(1-lift))],[1,rg([18,32,44],.34*(1-lift))]]);c.fill();if(N){disc();c.fillStyle=rad(c,x,cy+R*.15,0,R*1.05,[[0,rg(tn.glow,.66*N)],[.55,rg(mix(tn.glow,[150,80,40],.35),.40*N)],[1,rg([70,50,48],.30*N)]]);c.fill()}}
 for(const e of M.E){const a=M.P[e[0]],b=M.P[e[1]];if((a[2]+b[2])/2>-.02)continue;if(lift&&H(e[2]*7+seed)<lift)continue;const A=px(a),B=px(b);c.strokeStyle=rg(mix(fd,[150,160,166],.4).map(v=>v*(1-N*.5)),.32);c.lineWidth=Math.max(.35,R*.0035);c.beginPath();c.moveTo(...A);c.lineTo(...B);c.stroke()}
 c.restore();
 if(o.inside){c.save();if(!lift){disc();c.clip()}if(!o.full){c.beginPath();c.rect(x-R*1.2,cy-R*2.2,R*2.4,y-cy+R*2.2);c.clip()}o.inside(c,x,y,R*(o.full?1:.93),cy);c.restore()}
 c.save();clip();
 const hv=[-.60,.56,.57];
 M.T.forEach((t,i)=>{const n=M.Tn[i];if(n[2]<=0)return;const gone=o.gone?o.gone(n,H(i*7+seed)):false;const A=t.map(q=>px(M.P[q]));if(gone)return;
  if(!o.full&&A.every(p=>p[1]>y))return;
  const j=H(i*13+seed),fz=Math.pow(1-n[2],2.1),gl=Math.pow(cl(n[0]*hv[0]+n[1]*hv[1]+n[2]*hv[2]),22);
  c.beginPath();c.moveTo(...A[0]);c.lineTo(...A[1]);c.lineTo(...A[2]);c.closePath();
  const up=cl(n[1]*.5+.5),ref=mix([206,176,138],tn.sky,up);
  const isS=o.solar!==0&&n[1]>.42&&n[1]<.80&&n[0]<.62&&n[2]<.74&&H((i/3|0)*5+seed)<(o.solar??.22),shade=!isS&&H(i*29+seed)<.05&&n[1]>.1,vent=!isS&&!shade&&n[1]>.55&&H(i*31+seed)<.07;
  const pk=o.panel&&o.panel(n,j,A);if(pk){c.fillStyle=rg(mix(pk.map(v=>v*.52),pk.map(v=>Math.min(255,v*1.06)),cl(.62-n[0]*.55+n[1]*.12+n[2]*.1+(j-.5)*.14)).map(v=>v*(1-N*.62)));c.fill()}
  else if(isS){c.fillStyle=rg(mix([20,28,50],[58,76,108],cl(.3-n[0]*.5+j*.25)).map(v=>v*(1-N*.6)),.92);c.fill();c.strokeStyle='rgba(170,190,220,.28)';c.lineWidth=Math.max(.3,R*.002);for(let q=1;q<4;q++){const u=q/4;c.beginPath();c.moveTo(A[0][0]+(A[1][0]-A[0][0])*u,A[0][1]+(A[1][1]-A[0][1])*u);c.lineTo(A[0][0]+(A[2][0]-A[0][0])*u,A[0][1]+(A[2][1]-A[0][1])*u);c.stroke()}}
  else if(shade){c.fillStyle=rg([232,228,216].map(v=>v*(1-N*.6)),.62);c.fill()}
  else{c.fillStyle=rg(ref,(.05+.34*fz+.07*j)*(1-N*.8));c.fill();if(n[0]>.3){c.fillStyle=rg([10,20,32],(n[0]-.3)*.30);c.fill()}if(N){c.fillStyle=rg(tn.glow,N*(.05+.09*j+.10*fz));c.fill()}
   if(vent){c.fillStyle=rg([14,24,32],.38);c.fill();c.strokeStyle=rg([244,240,230].map(v=>v*(1-N*.5)),.95);c.lineWidth=Math.max(.6,R*.008);c.beginPath();c.moveTo(A[0][0],A[0][1]-R*.018);c.lineTo(A[1][0],A[1][1]-R*.018);c.stroke()}}
  if(gl>.03&&!N){c.beginPath();c.moveTo(...A[0]);c.lineTo(...A[1]);c.lineTo(...A[2]);c.closePath();c.fillStyle=rg(tn.warm,gl*(.62+.5*j));c.fill()}});
 if(!lift&&R>46)for(const e of M.E){if(e.length<4)continue;const a=M.Tn[e[2]],b=M.Tn[e[3]];if(a[2]<.1||b[2]<.1)continue;const A=[x+a[0]*R*.965,cy-a[1]*R*.965],B=[x+b[0]*R*.965,cy-b[1]*R*.965];c.strokeStyle=rg(fd.map(v=>v*(1-N*.5)),.26);c.lineWidth=Math.max(.35,R*.0032);c.beginPath();c.moveTo(...A);c.lineTo(...B);c.stroke()}
 const lw=Math.max(.5,R*.0070*(6/(o.f||6))**.6*(o.thin||1));for(const e of M.E){const a=M.P[e[0]],b=M.P[e[1]],z=(a[2]+b[2])/2;if(z<-.03)continue;if(o.gone&&(o.gone(a,.5)&&o.gone(b,.5)))continue;const A=px(a),B=px(b),lit=cl(.72-(a[0]+b[0])*.34+(a[1]+b[1])*.10);if(R>70){c.strokeStyle=rg([20,26,32],.28);c.lineWidth=lw*1.5;c.beginPath();c.moveTo(A[0]+lw*.35,A[1]+lw*.45);c.lineTo(B[0]+lw*.35,B[1]+lw*.45);c.stroke()}c.strokeStyle=rg(mix(fd,fr,lit).map(v=>v*(1-N*.52)),.96);c.lineWidth=lw;c.beginPath();c.moveTo(...A);c.lineTo(...B);c.stroke()}
 if(R>60)M.P.forEach((p,i)=>{if(p[2]<0)return;const A=px(p),r=lw*1.05;c.fillStyle=rg(mix(fd,[246,242,232],cl(.75-p[0]*.6)).map(v=>v*(1-N*.5)));c.beginPath();c.arc(A[0],A[1],r,0,TAU);c.fill();if(N&&H(i*3+seed)<.12){c.fillStyle='#ffe2ae';c.beginPath();c.arc(A[0],A[1],r*.7,0,TAU);c.fill()}});
 c.restore()}
export const sun=(c,x,y,r)=>{c.fillStyle=rad(c,x,y,0,r*7,[[0,'rgba(255,206,140,.55)'],[.25,'rgba(255,170,96,.2)'],[1,'rgba(255,150,80,0)']]);c.fillRect(x-r*7,y-r*7,r*14,r*14);c.fillStyle=rad(c,x,y,0,r,[[0,'#fff3da'],[.7,'#ffdca4'],[1,'#f8b56a']]);c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
