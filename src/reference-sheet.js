// Four-element reference sheet: native PNG size 1536 x 838.
// Each row is a loose search area. extractPartner isolates the main creature silhouette.
const rows={
 ashcat:[0,0,742,180],emberbird:[0,175,742,300],magma:[0,295,742,425],
 droplet:[780,0,1536,180],coralserpent:[780,175,1536,300],mistjelly:[780,295,1536,425],
 mossdeer:[0,440,742,570],flowerowl:[0,555,742,700],mushroom:[0,680,742,838],
 rockboar:[780,435,1536,570],claygolem:[780,550,1536,700],crystalfox:[780,680,1536,838]
};
const edges={
 left:[0,130,261,416,574,742],
 right:[780,930,1060,1200,1370,1536]
};
export function sheetRect(id,stage,width=1536,height=838){
 const row=rows[id];
 if(!row||!Number.isInteger(stage)||stage<1||stage>5)return null;
 const [left,top,right,bottom]=row;
 const e=left===0?edges.left:edges.right;
 const sx=width/1536,sy=height/838;
 return {x:e[stage-1]*sx,y:top*sy,w:(e[stage]-e[stage-1])*sx,h:(bottom-top)*sy};
}
export function extractPartner(sheet,id,stage){
 const r=sheetRect(id,stage,sheet.naturalWidth,sheet.naturalHeight);
 if(!r)return null;
 const out=document.createElement('canvas');
 out.width=Math.round(r.w);out.height=Math.round(r.h);
 const c=out.getContext('2d',{willReadFrequently:true});
 c.drawImage(sheet,r.x,r.y,r.w,r.h,0,0,out.width,out.height);
 const im=c.getImageData(0,0,out.width,out.height),d=im.data,w=out.width,h=out.height;
 // Make only border-connected near-white background transparent.
 const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0;
 function addBackground(i){
  if(i<0||i>=w*h||seen[i])return;
  seen[i]=1;const k=i*4;
  if(d[k]<225||d[k+1]<225||d[k+2]<225)return;
  queue[tail++]=i;d[k+3]=0;
 }
 for(let x=0;x<w;x++){addBackground(x);addBackground((h-1)*w+x);}
 for(let y=0;y<h;y++){addBackground(y*w);addBackground(y*w+w-1);}
 while(head<tail){
  const i=queue[head++],x=i%w;
  if(x>0)addBackground(i-1);if(x<w-1)addBackground(i+1);
  addBackground(i-w);addBackground(i+w);
 }
 c.putImageData(im,0,0);
 // Caption text sits near each tile's bottom. Bound the crop to the largest
 // connected foreground component (the creature), not the caption or heading.
 const visited=new Uint8Array(w*h),componentQueue=new Int32Array(w*h);
 let bestArea=0,minX=w,minY=h,maxX=-1,maxY=-1;
 function addForeground(i,tailRef){
  if(i<0||i>=w*h||visited[i])return tailRef;
  visited[i]=1;if(d[i*4+3]<=32)return tailRef;
  componentQueue[tailRef++]=i;return tailRef;
 }
 for(let start=0;start<w*h;start++){
  if(visited[start]||d[start*4+3]<=32)continue;
  let qh=0,qt=0,cMinX=w,cMinY=h,cMaxX=-1,cMaxY=-1;
  qt=addForeground(start,qt);
  while(qh<qt){
   const i=componentQueue[qh++],x=i%w,y=Math.floor(i/w);
   cMinX=Math.min(cMinX,x);cMinY=Math.min(cMinY,y);
   cMaxX=Math.max(cMaxX,x);cMaxY=Math.max(cMaxY,y);
   if(x>0)qt=addForeground(i-1,qt);
   if(x<w-1)qt=addForeground(i+1,qt);
   if(y>0)qt=addForeground(i-w,qt);
   if(y<h-1)qt=addForeground(i+w,qt);
  }
  if(qt>bestArea){bestArea=qt;minX=cMinX;minY=cMinY;maxX=cMaxX;maxY=cMaxY;}
 }
 if(maxX<0)return out;
 minX=Math.max(0,minX-2);minY=Math.max(0,minY-2);
 maxX=Math.min(w-1,maxX+2);maxY=Math.min(h-1,maxY+2);
 const trimmed=document.createElement('canvas');
 trimmed.width=maxX-minX+1;trimmed.height=maxY-minY+1;
 trimmed.getContext('2d').drawImage(out,minX,minY,trimmed.width,trimmed.height,0,0,trimmed.width,trimmed.height);
 return trimmed;
}
