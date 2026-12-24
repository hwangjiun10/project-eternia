// Second user-provided ETHERNIA codex sheet: 1536 x 1024.
// Each row contains five forms, ordered from stage 1 (left) to stage 5 (right).
const rows={
 ashcat:[0,0,768,170],emberbird:[0,170,768,335],magma:[0,335,768,505],
 droplet:[768,0,1536,170],coralserpent:[768,170,1536,335],mistjelly:[768,335,1536,505],
 mossdeer:[0,505,768,685],flowerowl:[0,685,768,850],mushroom:[0,850,768,1024],
 rockboar:[768,505,1536,685],claygolem:[768,685,1536,850],crystalfox:[768,850,1536,1024]
};
const edges={
 left:[0,138,245,374,526,768],
 right:[768,897,1016,1164,1345,1536]
};
export function sheetRect(id,stage,width=1536,height=1024){
 const row=rows[id];
 if(!row||!Number.isInteger(stage)||stage<1||stage>5)return null;
 const [left,top,right,bottom]=row;
 const e=left===0?edges.left:edges.right;
 return {x:e[stage-1]*width/1536,y:top*height/1024,w:(e[stage]-e[stage-1])*width/1536,h:(bottom-top)*height/1024};
}
export function extractPartner(sheet,id,stage){
 const r=sheetRect(id,stage,sheet.naturalWidth,sheet.naturalHeight);if(!r)return null;
 const out=document.createElement('canvas');out.width=Math.round(r.w);out.height=Math.round(r.h);
 const c=out.getContext('2d',{willReadFrequently:true});c.drawImage(sheet,r.x,r.y,r.w,r.h,0,0,out.width,out.height);
 const im=c.getImageData(0,0,out.width,out.height),d=im.data,w=out.width,h=out.height;
 // Transparent flood-fill from the tile border; preserves near-white details enclosed by line art.
 const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0;
 function addBackground(i){
  if(i<0||i>=w*h||seen[i])return;seen[i]=1;const k=i*4;
  if(d[k]<225||d[k+1]<225||d[k+2]<225)return;
  queue[tail++]=i;d[k+3]=0;
 }
 for(let x=0;x<w;x++){addBackground(x);addBackground((h-1)*w+x);}
 for(let y=0;y<h;y++){addBackground(y*w);addBackground(y*w+w-1);}
 while(head<tail){const i=queue[head++],x=i%w;if(x>0)addBackground(i-1);if(x<w-1)addBackground(i+1);addBackground(i-w);addBackground(i+w);}
 // Remove enclosed white background pockets left between limbs and tails.
 // Small white highlights and eyes are retained; only neutral, near-white
 // connected regions large enough to be background are cleared.
 const whiteSeen=new Uint8Array(w*h),whiteQueue=new Int32Array(w*h);
 const isWhite=(i)=>{const k=i*4;return d[k+3]>0&&d[k]>=247&&d[k+1]>=247&&d[k+2]>=247;};
 for(let start=0;start<w*h;start++){
  if(whiteSeen[start]||!isWhite(start))continue;
  let a=0,b=1,minX=w,minY=h,maxX=-1,maxY=-1;
  whiteQueue[0]=start;whiteSeen[start]=1;
  const add=(i)=>{if(i>=0&&i<w*h&&!whiteSeen[i]&&isWhite(i)){whiteSeen[i]=1;whiteQueue[b++]=i;}};
  while(a<b){const i=whiteQueue[a++],x=i%w,y=(i/w)|0;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
   if(x>0)add(i-1);if(x<w-1)add(i+1);if(y>0)add(i-w);if(y<h-1)add(i+w);
  }
  if(b>=45&&maxX-minX>=5&&maxY-minY>=5){
   for(let j=0;j<b;j++)d[whiteQueue[j]*4+3]=0;
  }
 }
 c.putImageData(im,0,0);
 // Find the largest connected foreground region: the creature, excluding titles and captions.
 const visited=new Uint8Array(w*h),q=new Int32Array(w*h);
 let best=0,minX=w,minY=h,maxX=-1,maxY=-1;
 function enqueue(i,t){
  if(i<0||i>=w*h||visited[i])return t;visited[i]=1;if(d[i*4+3]<=32)return t;q[t++]=i;return t;
 }
 for(let start=0;start<w*h;start++){
  if(visited[start]||d[start*4+3]<=32)continue;
  let qh=0,qt=enqueue(start,0),ax=w,ay=h,bx=-1,by=-1;
  while(qh<qt){
   const i=q[qh++],x=i%w,y=(i/w)|0;ax=Math.min(ax,x);ay=Math.min(ay,y);bx=Math.max(bx,x);by=Math.max(by,y);
   if(x>0)qt=enqueue(i-1,qt);if(x<w-1)qt=enqueue(i+1,qt);
   if(y>0)qt=enqueue(i-w,qt);if(y<h-1)qt=enqueue(i+w,qt);
  }
  if(qt>best){best=qt;minX=ax;minY=ay;maxX=bx;maxY=by;}
 }
 if(maxX<0)return out;
 minX=Math.max(0,minX-1);minY=Math.max(0,minY-1);maxX=Math.min(w-1,maxX+1);maxY=Math.min(h-1,maxY+1);
 const trimmed=document.createElement('canvas');trimmed.width=maxX-minX+1;trimmed.height=maxY-minY+1;
 trimmed.getContext('2d').drawImage(out,minX,minY,trimmed.width,trimmed.height,0,0,trimmed.width,trimmed.height);
 // Mild unsharp mask: strengthen original illustration edges without inventing detail.
 const tc=trimmed.getContext('2d',{willReadFrequently:true});
 const ti=tc.getImageData(0,0,trimmed.width,trimmed.height),td=ti.data;
 const source=new Uint8ClampedArray(td),tw=trimmed.width,th=trimmed.height;
 for(let y=1;y<th-1;y++)for(let x=1;x<tw-1;x++){
  const i=(y*tw+x)*4;if(source[i+3]<200)continue;
  const neighbours=[i-4,i+4,i-tw*4,i+tw*4].filter(k=>source[k+3]>200);
  if(neighbours.length<3)continue;
  for(let channel=0;channel<3;channel++){
   let average=0;for(const k of neighbours)average+=source[k+channel];
   average/=neighbours.length;
   td[i+channel]=Math.max(0,Math.min(255,source[i+channel]*1.12-average*.12));
  }
 }
 tc.putImageData(ti,0,0);
 return trimmed;
}
