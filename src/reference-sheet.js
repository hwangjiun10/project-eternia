// Reference-sheet coordinates in original 1536 x 838 artwork.
// Each row contains the five evolutionary stages, left to right.
const rows = {
 ashcat:[0,30,510,140], emberbird:[0,142,510,262], magma:[0,264,510,383],
 droplet:[0,408,510,502], coralserpent:[0,505,510,620], mistjelly:[0,623,510,732],
 mossdeer:[520,265,1018,383], flowerowl:[520,385,1018,504], mushroom:[520,506,1018,620],
 thunderwolf:[1027,29,1536,141], thunderbird:[1027,143,1536,262], magbeetle:[1027,264,1536,383],
 rockboar:[1027,492,1536,619], claygolem:[1027,621,1536,732], crystalfox:[1027,734,1536,838]
};
// Column edges follow the original card grid rather than equal-width cropping.
const edges = {
 left:[0,111,211,311,411,510],
 middle:[520,620,719,819,919,1018],
 right:[1027,1128,1228,1328,1428,1536]
};
export function sheetRect(id,stage,width=1536,height=838){
 const row=rows[id]; if(!row || stage<1 || stage>5)return null;
 const [left,top,right,bottom]=row;
 const e=left===0?edges.left:left===520?edges.middle:edges.right;
 const sx=width/1536, sy=height/838;
 // Exclude the printed name strip at the bottom of each tile.
 const x=e[stage-1]+3, y=top+2, w=e[stage]-e[stage-1]-6, h=bottom-top-25;
 return {x:x*sx,y:y*sy,w:w*sx,h:h*sy};
}
export function extractPartner(sheet,id,stage){
 const r=sheetRect(id,stage,sheet.naturalWidth,sheet.naturalHeight);
 if(!r)return null;
 const out=document.createElement('canvas');
 out.width=Math.round(r.w);out.height=Math.round(r.h);
 const c=out.getContext('2d');c.drawImage(sheet,r.x,r.y,r.w,r.h,0,0,out.width,out.height);
 return out;
}
