import { calculateZero,area } from './zero.js';
import { calculate } from './calc.js';
export function volumes(r){
 let V_cut=0,V_fill=0;
 const square_volumes=r.cells.map(c=>{
  let cut=0,fill=0;const figures=c.polygons.map(p=>{const S=area(p),h=p.reduce((s,v)=>s+v.h,0)/p.length,V=S*h; if(V<0)cut-=V;else fill+=V;return {S,h,V,vertices:p};});
  V_cut+=cut;V_fill+=fill;return {number:c.number,row:c.row,col:c.col,type:c.type,cut,fill,figures};
 });
 const balance_percent=V_cut+V_fill===0?0:Math.abs(V_cut-V_fill)/(V_cut+V_fill)*100;
 return {...r,V_cut,V_fill,square_volumes,balance_percent};
}
export function calculateVolumes(data,auto=true){
 const base=calculate(data),S=base.n*base.side**2;
 let correction=0,r;const iterations=[];
 for(let k=0;k<=100;k++){
  const shift={...base,hAvg:base.hAvg+correction,red:base.red.map(row=>row.map(h=>h+correction))};
  r=volumes(calculateZero(shift));const delta=(r.V_cut-r.V_fill)/S;
  iterations.push({step:k,H_sr:r.hAvg,V_cut:r.V_cut,V_fill:r.V_fill,balance_percent:r.balance_percent,delta});
  if(!auto||r.balance_percent<=5||Math.abs(delta)<1e-10||k===100)break;
  correction+=delta;
 }
 return {...r,initial_hAvg:base.hAvg,correction,iterations,balanced:r.balance_percent<=5,total_area:S};
}
