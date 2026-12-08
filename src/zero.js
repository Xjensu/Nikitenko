// Нулевые точки на общих сторонах вычисляются один раз. Координаты в метрах.
const EPS=1e-9;
const sign=h=>Math.abs(h)<EPS?0:Math.sign(h);
const key=p=>`${p.x.toFixed(9)},${p.y.toFixed(9)}`;
const same=(a,b)=>key(a)===key(b);
const edgeKey=(a,b)=>[key(a),key(b)].sort().join('|');
const cross=(a,b)=>{const t=Math.abs(a.h)/(Math.abs(a.h)+Math.abs(b.h));return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,h:0,distance:Math.hypot(b.x-a.x,b.y-a.y)*t};};
export function area(poly){return Math.abs(poly.reduce((s,p,i)=>{const q=poly[(i+1)%poly.length];return s+p.x*q.y-q.x*p.y;},0))/2;}
export function calculateZero(r){
 const working_marks=Array.from({length:r.cols},(_,y)=>Array.from({length:r.rows},(_,x)=>{const h=r.red[x][y]-r.black[x][y];return sign(h)?h:0;}));
 const v=(x,y)=>({x:x*r.side,y:y*r.side,h:working_marks[y][x]});
 const points=new Map(),edges=new Map(),segments=new Map(),cells=[];
 function addPoint(p,e,d){const k=key(p);if(!points.has(k))points.set(k,{x:p.x,y:p.y,h:0,edges:[]});const entry=points.get(k);if(e&&!entry.edges.some(x=>x.edge===e))entry.edges.push({edge:e,distance:d});return entry;}
 function addSegment(a,b){if(!same(a,b))segments.set(edgeKey(a,b),{a:{x:a.x,y:a.y},b:{x:b.x,y:b.y}});}
 function visit(a,b,id){const list=[];if(!sign(a.h))list.push(addPoint(a,id,0));if(!sign(b.h))list.push(addPoint(b,id,r.side));if(sign(a.h)*sign(b.h)<0){const p=cross(a,b);list.push(addPoint(p,id,p.distance));}edges.set(edgeKey(a,b),{points:list,id,start:a,end:b});if(list.length===2)addSegment(list[0],list[1]);}
 for(let y=0;y<r.cols;y++)for(let x=0;x<r.rows-1;x++)visit(v(x,y),v(x+1,y),`H(${y+1},${x+1})`);
 for(let y=0;y<r.cols-1;y++)for(let x=0;x<r.rows;x++)visit(v(x,y),v(x,y+1),`V(${y+1},${x+1})`);
 for(let y=0;y<r.Y;y++)for(let x=0;x<r.X;x++){
  const corners=[v(x,y),v(x+1,y),v(x+1,y+1),v(x,y+1)],ss=corners.map(p=>sign(p.h));const mixed=ss.includes(1)&&ss.includes(-1);const boundary=[];const crossings=[];const zeros=[];
  for(let i=0;i<4;i++){const a=corners[i],b=corners[(i+1)%4],e=edges.get(edgeKey(a,b));boundary.push(a);if(!ss[i])zeros.push(a);if(ss[i]*ss[(i+1)%4]<0){const p=e.points[0];boundary.push(p);crossings.push({i,p});}}
  const chords=[];
  if(mixed){
   if(crossings.length===4){ // saddle: use center value, positive on exact tie
    const center=corners.reduce((s,p)=>s+p.h,0)/4;const centerSign=sign(center)||1;
    for(let i=0;i<4;i++)if(ss[i]!==centerSign)chords.push([crossings[(i+3)%4].p,crossings[i].p]);
   }else if(crossings.length===2)chords.push([crossings[0].p,crossings[1].p]);
   else if(crossings.length===1){
    const {i,p}=crossings[0];const z1=corners[(i+2)%4],z2=corners[(i+3)%4];
    if(!sign(z1.h)&&!sign(z2.h)){const a=corners[i],b=corners[(i+1)%4],t=Math.abs(a.h)/(Math.abs(a.h)+Math.abs(b.h));const q={x:z2.x+(z1.x-z2.x)*t,y:z2.y+(z1.y-z2.y)*t,h:0};const e=edges.get(edgeKey(z1,z2));const qp=addPoint(q,e.id,Math.hypot(q.x-e.start.x,q.y-e.start.y));const at=boundary.findIndex(z=>same(z,z1));boundary.splice(at+1,0,qp);chords.push([p,qp]);}
    else if(zeros.length)chords.push([p,zeros[0]]);
   }else if(zeros.length===2)chords.push(zeros);
  }
  let polygons=[boundary];
  for(const [a,b] of chords){addSegment(a,b);const idx=polygons.findIndex(poly=>poly.some(p=>same(p,a))&&poly.some(p=>same(p,b)));if(idx<0)continue;const poly=polygons[idx];let i=poly.findIndex(p=>same(p,a)),j=poly.findIndex(p=>same(p,b));if(i>j)[i,j]=[j,i];const parts=[poly.slice(i,j+1),[...poly.slice(j),...poly.slice(0,i+1)]].filter(p=>area(p)>EPS);if(parts.length===2)polygons.splice(idx,1,...parts);}
  cells.push({row:y+1,col:x+1,number:y*r.X+x+1,type:mixed?'переходный':ss.every(s=>s===0)?'нулевой':'полный',corners,polygons:mixed?polygons:[corners]});
 }
 return {...r,working_marks,zero_points:[...points.values()],zero_segments:[...segments.values()],cells,edge_count:edges.size};
}
