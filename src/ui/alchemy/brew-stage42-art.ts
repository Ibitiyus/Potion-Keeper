/** Integer-grid pixel art for the alchemist's actual reaction state.
 * All assets are original; no emoji, bitmap loading or random false cues. */
import type { Batch } from '../../game/alchemy/batches.ts';
export interface VisualReaction {
  stage:number; temperature:number; target:number; toxicity:number; sediment:number;
  foam:number; dissolution:number; stability:number; ready:boolean; critical:boolean;
}
export interface VisualPortion { id:string; method:Batch['preparation'] }
export interface BrewArtState {
  base:boolean; ingredients:VisualPortion[]; reaction:VisualReaction; heat:number; stir:boolean;
  phase:'prep'|'brew'; paused:boolean; time:number; added?: {id:string; method:Batch['preparation']; age:number}; pouring?:boolean;
}
export const artSize={width:188,height:128};
type C=CanvasRenderingContext2D;
const px=(v:number)=>Math.round(v);
const r=(c:C,x:number,y:number,w:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(px(x),px(y),Math.max(1,px(w)),Math.max(1,px(h)));};
function polygon(c:C,points:number[][],color:string){c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(px(x),px(y)):c.moveTo(px(x),px(y)));c.closePath();c.fill();}
function band(c:C,cx:number,cy:number,rx:number,ry:number,color:string){for(let y=-ry;y<=ry;y++){const width=Math.floor(rx*Math.sqrt(Math.max(0,1-y*y/(ry*ry))));r(c,cx-width,cy+y,2*width+1,1,color);}}
function bottle(c:C,x:number,y:number,body:string,glint:string){r(c,x+3,y,8,2,'#ac8a56');r(c,x+2,y+2,10,3,'#765c42');r(c,x+4,y+5,6,6,'#a4a8a0');polygon(c,[[x+4,y+10],[x+10,y+10],[x+10,y+12],[x+13,y+15],[x+13,y+25],[x+11,y+27],[x+3,y+27],[x+1,y+25],[x+1,y+15],[x+4,y+12]],'#3b4945');r(c,x+3,y+17,8,7,body);r(c,x+4,y+15,1,7,glint);r(c,x+9,y+19,2,2,glint);r(c,x+2,y+25,10,2,'#262e30');}
function candle(c:C,x:number,y:number,phase:number){r(c,x-4,y+23,9,2,'#3b2b26');r(c,x-2,y+6,5,17,'#d7c08a');r(c,x+1,y+8,2,13,'#97816a');r(c,x-1,y+6,2,6,'#fff0ad');r(c,x,y+3,1,4,'#42362b');polygon(c,[[x,y-3],[x+2,y],[x+2,y+3],[x,y+5],[x-2,y+3],[x-2,y+1]],phase%2?'#ffcb71':'#f98b4b');r(c,x,y,1,3,'#fff2b0');}
function wall(c:C){r(c,0,0,188,128,'#1b2526');for(let y=0;y<77;y+=13){const off=y%26?9:0;for(let x=-off;x<188;x+=28){r(c,x+1,y+1,26,10,(x+y)%3?'#293639':'#303e3e');r(c,x+1,y+1,26,1,'#394746');r(c,x+1,y+11,26,1,'#20292b');}}
  // Timber shelf, hanging bunch of herbs and small bottles sit behind the cauldron.
  r(c,9,18,53,4,'#332922');r(c,9,18,53,1,'#7c5e43');r(c,13,22,3,7,'#5e4936');r(c,55,22,3,7,'#5e4936');bottle(c,16,-7,'#6e966b','#c1daa3');bottle(c,32,-7,'#8a6eaa','#d9c6eb');
  r(c,139,17,40,4,'#3a2c25');r(c,139,17,40,1,'#856344');bottle(c,143,-8,'#b17f4b','#f4dd8a');bottle(c,160,-8,'#679c93','#b2e3d4');
  r(c,66,2,1,13,'#b79a62');r(c,64,12,5,2,'#b79a62');polygon(c,[[65,12],[61,18],[62,29],[66,25],[70,32],[72,27],[70,17]],'#5b7650');r(c,64,19,1,8,'#a0ae75');
  r(c,0,72,188,56,'#49362b');for(let y=76;y<128;y+=11){r(c,0,y,188,1,'#796047');r(c,0,y+1,188,2,'#3c2a23');for(let x=(y*5)%30;x<188;x+=58){r(c,x,y,1,10,'#30241e');r(c,x+3,y+6,25,1,'#614a36');}}
  r(c,0,72,188,3,'#a47c50');r(c,0,75,188,2,'#372823');
  // Mortar, pestle and a parchment on the same working surface.
  polygon(c,[[142,93],[144,88],[162,88],[164,93],[160,103],[146,103]],'#242b30');polygon(c,[[144,91],[162,91],[160,97],[146,97]],'#657470');r(c,147,90,10,2,'#97a49b');polygon(c,[[150,91],[151,87],[161,76],[165,76],[166,79],[154,93]],'#9e8054');r(c,161,78,3,2,'#d9b477');
  polygon(c,[[8,97],[10,91],[31,90],[37,96],[34,112],[10,113]],'#c4a471');r(c,13,97,18,1,'#705a43');r(c,13,100,14,1,'#705a43');r(c,13,104,17,1,'#705a43');r(c,15,107,9,1,'#705a43');
}
const pigment:Record<string,string[]>={
  silverleaf:['#659d75','#d1dba5'], 'amber-resin':['#c88c49','#f8ca75'], 'moon-cap':['#9c7abd','#d9a6e2'],firebloom:['#dd7356','#ffc179'],witchthorn:['#69516a','#ac8493'], 'azure-crystal':['#6897b9','#b3def0'], frostbane:['#85b9da','#e1e9ed'], ectoplasm:['#a0c98e','#d7ecb2'],
};
function charge(c:C,x:number,y:number,portion:VisualPortion,scale=1){const [a,b]=pigment[portion.id]??['#a7a775','#e6d5aa'];const n=Math.max(1,px(scale));switch(portion.method){case 'ground':for(const [dx,dy] of [[-2,-1],[0,1],[2,0],[1,-2]])r(c,x+dx*n,y+dy*n,n,n,a);r(c,x+2*n,y+2*n,n,n,b);break;case 'dried':r(c,x-2*n,y,n*4,n,a);r(c,x-n,y-n,n,n,b);break;case 'extract':r(c,x,y-n,n,n,b);r(c,x-n,y,n*3,n*2,a);r(c,x,y+n,n,n,b);break;default:polygon(c,[[x-3*n,y],[x-n,y-2*n],[x+3*n,y-n],[x+2*n,y+1*n],[x,y+2*n],[x-2*n,y+n]],a);r(c,x-n,y,n*3,n,b);}}
function fire(c:C,t:number,heat:number){if(heat<=0){r(c,76,108,36,3,'#625748');return;}const intensity=heat/100,flames=heat<40?3:heat<80?5:7;for(let i=0;i<flames;i++){const x=76+i*36/(flames-1);const h=5+intensity*12+Math.sin(t*7+i*2.7)*(2+intensity*3);polygon(c,[[x-4,109],[x-5,106],[x-3,102],[x-1,109-h],[x+1,105-h*.35],[x+4,104-h*.25],[x+5,109]],'#b54f35');polygon(c,[[x-3,109],[x-3,106],[x,109-h*.67],[x+3,106],[x+3,109]],'#ee8c44');polygon(c,[[x-2,109],[x,109-h*.35],[x+2,109]],'#ffe197');}r(c,70,111,48,3,'#32251e');for(let i=0;i<11;i++)r(c,72+i*4,111,2,1,i%3===0?'#d26b3c':'#72513c');}
const colors=[['#426f65','#68ad9a','#b5dfad'],['#906d43','#dab378','#f5e1a1'],['#785b98','#b18fc5','#e7c7ee'],['#3d756e','#79bdb1','#d4e3b2'],['#84934f','#ced575','#f1eaaa']];
export function paintBrew(c:C,s:BrewArtState):void {
  c.imageSmoothingEnabled=false;c.clearRect(0,0,188,128);wall(c);
  const t=s.time,rx=s.reaction,stage=Math.min(4,Math.max(0,rx.stage));
  // Warm side lights and a brass pot frame; fuel flames never lie about the fire control.
  candle(c,49,43,Math.floor(t*4));candle(c,137,45,Math.floor(t*4+1));
  band(c,94,113,49,8,'#302720');polygon(c,[[62,97],[67,90],[121,90],[127,98],[127,119],[119,122],[70,122],[61,119]],'#242a2a');r(c,65,112,57,3,'#665246');r(c,70,116,7,7,'#343c38');r(c,110,116,7,7,'#343c38');r(c,72,100,44,12,'#302420');fire(c,t,s.phase==='brew'?s.heat:0);
  const active=s.phase==='brew',over=active&&rx.temperature>rx.target+14,smoke=active&&rx.toxicity>15,hot=active&&rx.temperature>40,ready=active&&rx.ready;
  const [deep,liquid,glint]=rx.critical?['#403341','#705669','#b1818f']:colors[stage];
  // Back rim, liquid and moving spoon are clipped to the opening, then the front casting hides the lower layer.
  polygon(c,[[52,45],[57,38],[69,32],[119,32],[132,38],[137,45],[137,54],[131,60],[57,60],[52,54]],'#252e30');
  band(c,94,44,43,13,'#8d7750');band(c,94,45,37,9,'#292e31');
  if(s.base){band(c,94,45,35,8,active?liquid:'#83abae');for(let i=0;i<5;i++){const x=65+i*12+Math.sin(t*2+i)*3;const y=44+Math.sin(t*2.5+i)*2;r(c,x,y,7,1,active?deep:'#53818d');r(c,x+1,y-1,4,1,active?glint:'#b6d6c9');}
   for(let i=0;i<s.ingredients.length;i++){const u=1-Math.max(0,Math.min(1,rx.dissolution/100));if(active&&u<(i+1)*.12)continue;const angle=t*(s.stir?3.5:.6)+i*2.1;const x=94+Math.cos(angle)*(12+i*4),y=45+Math.sin(angle)*4;charge(c,x,y,s.ingredients[i],1);}
   if(s.added&&s.added.age<.5){const x=94+(1-s.added.age/.5)*25,y=19+s.added.age/.5*25;charge(c,x,y,s.added,2);}
   if(hot){const bubbles=over?10:4;for(let i=0;i<bubbles;i++){const f=(t*(over?3:1.5)+i*.23)%1;const x=65+i*6%57,y=49-f*8;const size=over?3+Math.floor(f*3):1+Math.floor(f*2);if(f>.9)r(c,x,y,2,1,glint);else{band(c,x,y,size,Math.max(1,size-1),glint);r(c,x,y+1,1,1,liquid);}}}
   const foamCount=active?Math.floor(rx.foam/7):0;for(let i=0;i<foamCount;i++){const x=63+(i*11)%63,y=41+(i*7)%7;band(c,x,y,2+(i%2),1,'#deddbb');r(c,x,y,1,1,'#faf0ce');}
   if(s.stir&&active){for(let i=0;i<6;i++){const a=t*3+i*Math.PI/3;const x=94+Math.cos(a)*26,y=45+Math.sin(a)*5;r(c,x,y,5,1,glint);}}
  }
  // The spoon is a genuine animated stroke tied to the toggle; it does not obscure labels.
  if(s.stir&&active){const tip=94+Math.cos(t*3.5)*20;polygon(c,[[tip-2,43],[tip+2,44],[121+Math.sin(t*3.5)*7,14],[118+Math.sin(t*3.5)*7,12]],'#b98d55');r(c,tip-3,44,7,3,'#d8b274');}
  // Deep, faceted cast metal body, copper handles, embossed band and shaded highlights.
  polygon(c,[[53,48],[58,52],[62,77],[73,91],[85,96],[105,96],[119,92],[128,80],[133,52],[137,48],[138,55],[134,80],[125,94],[111,102],[77,102],[63,93],[54,79],[50,56]],'#202729');
  polygon(c,[[55,51],[132,51],[130,68],[125,84],[115,93],[104,96],[82,96],[72,91],[63,82],[57,68]],'#3c4a46');
  polygon(c,[[59,54],[70,55],[68,70],[75,84],[85,90],[82,93],[70,88],[62,76]],'#62756a');polygon(c,[[124,54],[132,54],[128,76],[119,89],[109,94],[98,94],[112,85],[120,69]],'#293938');
  r(c,62,52,64,3,'#8e7750');r(c,61,55,65,2,'#4e4e40');r(c,70,88,48,2,'#566353');
  const sedimentCount=active?Math.floor(rx.sediment/9):0;for(let i=0;i<sedimentCount;i++)r(c,77+i*3%35,93+(i%2),2,1,'#a1815b');
  // Subtle side cutaway with visible layering when sediment actually forms (not decorative noise).
  if(sedimentCount){r(c,109,66,9,22,'#202d2d');r(c,110,67,7,20,liquid);r(c,110,86-Math.min(11,sedimentCount),7,1+Math.min(11,sedimentCount),'#bb9067');r(c,109,64,9,2,'#8e7750');r(c,109,87,9,2,'#8e7750');}
  polygon(c,[[47,49],[42,50],[39,54],[39,63],[43,67],[51,67],[53,63],[46,63],[43,61],[43,55],[48,53]],'#88734f');polygon(c,[[139,49],[145,50],[149,54],[149,63],[145,67],[138,67],[136,63],[143,63],[145,61],[145,55],[139,53]],'#88734f');r(c,43,51,7,2,'#d1ae71');r(c,140,51,7,2,'#d1ae71');
  // Front lip is drawn last so the liquid stays behind it.
  polygon(c,[[51,47],[58,50],[65,52],[123,52],[131,50],[137,47],[137,52],[128,56],[60,56],[51,52]],'#6b654b');r(c,65,51,58,2,'#bba46e');r(c,62,57,64,2,'#222d2b');
  // Actual steam and black smoke state; speed/volume signal temperature/toxicity.
  if(hot||smoke){const amount=smoke?7:over?6:3;for(let i=0;i<amount;i++){const f=(t*(smoke?.7:.5)+i/amount)%1,dx=Math.sin(t*1.6+i*1.9)*4;const x=68+(i*11)%52+dx,y=41-f*(smoke?36:24),size=Math.max(1,2+Math.floor(f*3));const color=smoke?['#47404a','#55505a','#71636b'][i%3]:['#889c91','#a5b1a3','#cad2b6'][i%3];c.globalAlpha=.72*(1-f);band(c,x,y,size+1,size,color);c.globalAlpha=1;}}
  if(ready){for(let i=0;i<8;i++){const f=(t*.55+i*.19)%1,x=64+(i*9)%58,y=42-f*32;const size=i%2?1:2;r(c,x-size,y,2*size+1,1,glint);r(c,x,y-size,1,2*size+1,glint);}}
  if(s.pouring){bottle(c,158,76,liquid,glint);}
}
