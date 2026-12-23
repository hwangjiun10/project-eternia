// Four-element reference sheet: native PNG size 1536 x 838.
const rows={
 ashcat:[0,0,742,180],emberbird:[0,175,742,300],magma:[0,295,742,425],
 droplet:[780,0,1536,180],coralserpent:[780,175,1536,300],mistjelly:[780,295,1536,425],
 mossdeer:[0,440,742,570],flowerowl:[0,555,742,700],mushroom:[0,680,742,838],
 rockboar:[780,435,1536,570],claygolem:[780,550,1536,700],crystalfox:[780,680,1536,838]
};
const edges={left:[0,130,261,416,574,742],right:[780,930,1060,1200,1370,1536]};
export function sheetRect(id,stage,width=1536,height=838){
 const row=rows[id];if(!row||!Number.isInteger(stage)||stage<1||stage>5)return null;
 const [left,top,right,bottom]=row,e=left===0?edges.left:edges.right;
 return {x:e[stage-1]*width/1536,y:top*height/838,w:(e[stage]-e[stage-1])*width/1536,h:(bottom-top)*height/838};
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
 return trimmed;
}
