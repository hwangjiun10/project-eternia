// Four-element reference sheet (1536 x 838). Five stages per row.
const rows={
 ashcat:[0,38,742,178],emberbird:[0,180,742,295],magma:[0,300,742,420],
 droplet:[780,38,1536,178],coralserpent:[780,180,1536,295],mistjelly:[780,300,1536,420],
 mossdeer:[0,465,742,590],flowerowl:[0,592,742,707],mushroom:[0,710,742,838],
 rockboar:[780,460,1536,590],claygolem:[780,592,1536,707],crystalfox:[780,710,1536,838]
};
const edges={left:[0,145,247,395,552,742],right:[780,922,1045,1190,1365,1536]};
export function sheetRect(id,stage,width=1536,height=838){
 const row=rows[id];if(!row||stage<1||stage>5)return null;
 const [left,top,right,bottom]=row,e=left===0?edges.left:edges.right;
 const sx=width/1536,sy=height/838;
 return {x:(e[stage-1]+3)*sx,y:(top+2)*sy,w:(e[stage]-e[stage-1]-6)*sx,h:(bottom-top-25)*sy};
}
export function extractPartner(sheet,id,stage){
 const r=sheetRect(id,stage,sheet.naturalWidth,sheet.naturalHeight);if(!r)return null;
 const out=document.createElement('canvas');out.width=Math.round(r.w);out.height=Math.round(r.h);
 out.getContext('2d').drawImage(sheet,r.x,r.y,r.w,r.h,0,0,out.width,out.height);return out;
}
