// Reference sheet: 1536 x 768. Rows exclude the printed captions.
const rows={
 ashcat:[0,40,710,143],emberbird:[0,168,710,259],magma:[0,279,710,361],
 droplet:[730,38,1536,143],coralserpent:[730,166,1536,258],mistjelly:[730,279,1536,361],
 mossdeer:[0,426,710,531],flowerowl:[0,550,710,638],mushroom:[0,665,710,741],
 rockboar:[730,425,1536,531],claygolem:[730,548,1536,639],crystalfox:[730,665,1536,741]
};
// Tall evolved forms extend above the baseline of their row.
const topOverrides={ashcat:[40,32,26,22,8],emberbird:[168,162,155,151,150],magma:[279,275,272,268,265],droplet:[38,32,24,20,8],coralserpent:[166,160,153,150,145],mistjelly:[279,274,268,265,260],mossdeer:[426,420,410,398,398],flowerowl:[550,546,542,538,534],mushroom:[665,655,650,647,645],rockboar:[425,420,415,410,407],claygolem:[548,540,536,532,530],crystalfox:[665,657,650,646,643]};
const edges={left:[0,125,240,395,540,710],right:[730,850,970,1110,1280,1536]};
export function sheetRect(id,stage,width=1536,height=768){
 const row=rows[id];if(!row||!Number.isInteger(stage)||stage<1||stage>5)return null;
 const [left,baseTop,right,bottom]=row,e=left===0?edges.left:edges.right;
 const top=topOverrides[id]?.[stage-1]??baseTop;
 const sx=width/1536,sy=height/768;
 return {x:(e[stage-1]+2)*sx,y:top*sy,w:(e[stage]-e[stage-1]-4)*sx,h:(bottom-top)*sy};
}
export function extractPartner(sheet,id,stage){
 const r=sheetRect(id,stage,sheet.naturalWidth,sheet.naturalHeight);if(!r)return null;
 const out=document.createElement('canvas');out.width=Math.round(r.w);out.height=Math.round(r.h);
 const c=out.getContext('2d',{willReadFrequently:true});c.drawImage(sheet,r.x,r.y,r.w,r.h,0,0,out.width,out.height);
 // Remove only the light background connected to the border, preserving white details inside.
 const im=c.getImageData(0,0,out.width,out.height),d=im.data,w=out.width,h=out.height;
 const seen=new Uint8Array(w*h),q=new Int32Array(w*h);let head=0,tail=0;
 function add(i){if(i<0||i>=w*h||seen[i])return;seen[i]=1;const k=i*4;
  if(d[k]<225||d[k+1]<225||d[k+2]<225)return;q[tail++]=i;d[k+3]=0;}
 for(let x=0;x<w;x++){add(x);add((h-1)*w+x);}
 for(let y=0;y<h;y++){add(y*w);add(y*w+w-1);}
 while(head<tail){const i=q[head++],x=i%w;if(x>0)add(i-1);if(x<w-1)add(i+1);add(i-w);add(i+w);}
 c.putImageData(im,0,0);
 let minX=w,minY=h,maxX=-1,maxY=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(d[(y*w+x)*4+3]>32){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
 }
 if(maxX<0)return out;
 minX=Math.max(0,minX-3);minY=Math.max(0,minY-3);
 maxX=Math.min(w-1,maxX+3);maxY=Math.min(h-1,maxY+3);
 const trimmed=document.createElement('canvas');trimmed.width=maxX-minX+1;trimmed.height=maxY-minY+1;
 trimmed.getContext('2d').drawImage(out,minX,minY,trimmed.width,trimmed.height,0,0,trimmed.width,trimmed.height);
 return trimmed;
}
