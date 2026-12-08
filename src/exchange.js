// Формат по умолчанию: X-first, уклон в долях единицы. Явный row-major поддерживается для совместимости.
export const transpose = m => m[0].map((_,j)=>m.map(r=>r[j]));
export function exportInput(d){return {layout:'x-major',rows:d.rows,cols:d.cols,side:d.side,slope:d.slope,slope_unit:'fraction',soil:d.soil,direction:d.direction,black_marks:d.black_marks};}
export function importInput(d){
 if(!d||!Array.isArray(d.black_marks)||!Number.isInteger(d.rows)||!Number.isInteger(d.cols)||d.black_marks.length!==d.rows||d.black_marks.some(r=>!Array.isArray(r)||r.length!==d.cols))throw Error('Размер матрицы не совпадает с rows и cols.');
 const old=d.layout!=='row-major';
 const slope=Number(String(d.slope).replace(',','.'));
 return {...d, rows:old?d.rows:d.cols,cols:old?d.cols:d.rows,black_marks:old?d.black_marks:transpose(d.black_marks),slope:d.slope_unit==='permille'||(!d.slope_unit&&!old)?slope/1000:slope};
}
export function parseInput(text,params){
 if(text.trim().startsWith('{'))return importInput(JSON.parse(text));
 const lines=text.split(/\r?\n/).map(s=>s.trim()).filter(s=>s&&!s.startsWith('#'));
 const d={}, m=[]; let matrix=false;
 const nums=s=>s.split(/[;\t ]+/).filter(Boolean).map(v=>Number(v.replace(',','.')));
 for(const line of lines){const match=line.match(/^([\w]+)\s*[:=]\s*(.*)$/);if(match){const [,k,v]=match;if(k==='black_marks'){matrix=true;continue;}matrix=false;d[k]=['rows','cols','side','slope'].includes(k)?Number(v.replace(',','.')):v;}else if(matrix||!Object.keys(d).length)m.push(nums(line));}
 if(!m.length)throw Error('Матрица не найдена.');
 if(!Object.keys(d).length)return importInput({...params,rows:m.length,cols:m[0].length,black_marks:m,layout:'x-major',slope_unit:'fraction',slope:params.slope});
 return importInput({...d,black_marks:m});
}
