import { transpose } from './exchange.js';
import { LEVEL } from './level.js';
import { DIRECTIONS } from './calc.js';

export const fmt = (value, digits = 2) => value.toFixed(digits).replace('.', ',');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Таблица в экранной ориентации: столбцы — X, строки — Y (как сетка на экране).
function matrixTable(caption, rows, cols, cell, result) {
  const wrap = el('figure', 'table-block');
  wrap.append(el('figcaption', '', caption));
  const scroll = el('div', 'table-scroll');
  const table = el('table', 'matrix-table');

  const head = el('tr');
  head.append(el('th'));
  for (let r = 0; r < rows; r += 1) head.append(el('th', '', `X${r + 1}`));
  table.append(head);

  for (let c = 0; c < cols; c += 1) {
    const tr = el('tr');
    tr.append(el('th', '', `Y${c + 1}`));
    for (let r = 0; r < rows; r += 1) {
      const td = el('td', '', cell(r, c));
      if (result.dist[r][c] === 0) td.classList.add('on-axis');
      tr.append(td);
    }
    table.append(tr);
  }
  scroll.append(table);
  wrap.append(scroll);
  return wrap;
}

function stat(label, value) {
  const item = el('div', 'stat');
  item.append(el('span', '', label), el('strong', '', value));
  return item;
}

export function renderResults(container, result) {
  const { rows, cols, X, Y, n, hAvg, slope, sums, counts, side } = result;
  const dir = DIRECTIONS[result.direction];
  const axisName = result.axis === 'x' ? 'xц' : 'yц';

  container.replaceChildren();

  const summary = el('div', 'stats');
  summary.append(
    stat('Матрица', `${cols} × ${rows}`),
    stat('Квадратов n', `${X} · ${Y} = ${n}`),
    stat('Уклон i', fmt(slope, 4)),
    stat('Hср', `${fmt(hAvg)} м`),
    stat(axisName, `${fmt(result.axisCoord)} м`),
    stat('Направление', `${dir.arrow} ${dir.label}${result.directionAuto ? ' (авто)' : ''}`),
  );

  const groups = el('table', 'groups-table');
  const gh = el('tr');
  ['Сходится квадратов', 'Вершин', 'ΣH, м'].forEach((t) => gh.append(el('th', '', t)));
  groups.append(gh);
  [1, 2, 4].forEach((key) => {
    const tr = el('tr');
    tr.append(el('td', '', String(key)), el('td', '', String(counts[key])), el('td', '', fmt(sums[key])));
    groups.append(tr);
  });
  const formula = el(
    'p',
    'formula',
    `Hср = (ΣH1 + 2·ΣH2 + 4·ΣH4) / (4·n) = (${fmt(sums[1])} + 2·${fmt(sums[2])} + 4·${fmt(sums[4])}) / ${4 * n} = ${fmt(result.initial_hAvg??hAvg)} м`,
  );
  const formulaRed = el(
    'p',
    'formula',
    slope === 0
      ? 'Hкр = Hср'
      : `Hкр = Hср ${dir.sign > 0 ? '+' : '−'} i·(${result.axis === 'x' ? 'x' : 'y'}j − ${axisName}), шаг ${fmt(side * slope)} м`,
  );

  const tables = el('div', 'tables');
  tables.append(
    matrixTable('Чёрные отметки, м', rows, cols, (r, c) => fmt(result.black[r][c]), result),
    matrixTable('Коэффициенты повторяемости', rows, cols, (r, c) => String(result.k[r][c]), result),
    matrixTable('Красные отметки Hкр, м', rows, cols, (r, c) => fmt(result.red[r][c]), result),
  );

  const checks = el('ul', 'checks');
  result.checks.forEach((check) => {
    const li = el('li', check.ok === false ? 'fail' : check.ok === null ? 'na' : 'ok');
    li.append(el('b', '', check.ok === false ? '✕' : check.ok === null ? '–' : '✓'), el('span', '', check.text));
    checks.append(li);
  });

  container.append(summary, groups, formula, formulaRed, tables, checks);
  if(result.square_volumes){
    const title=el('h3','','Объёмы земляных работ');container.append(title);
    const ss=el('div','stats');ss.append(stat('Выемка',`${fmt(result.V_cut)} м³`),stat('Насыпь',`${fmt(result.V_fill)} м³`),stat('Небаланс',`${fmt(result.balance_percent)} %`),stat('Поправка ΔH',`${fmt(result.correction,4)} м`),stat('Баланс',result.balanced?'Достигнут (≤ 5 %)':'Не достигнут'));container.append(ss);
    function table(headers,rows){const t=el('table','matrix-table volume-table');const th=el('tr');headers.forEach(h=>th.append(el('th','',h)));t.append(th);for(const row of rows){const tr=el('tr');row.forEach(v=>tr.append(el('td','',String(v))));t.append(tr);}const w=el('div','table-scroll');w.append(t);return w;}
    container.append(table(['№','Тип','Выемка, м³','Насыпь, м³'],result.square_volumes.map(v=>[v.number,v.type,fmt(v.cut),fmt(v.fill)])));
    container.append(el('h3','','Проверка баланса'),table(['Шаг','Hср, м','Выемка, м³','Насыпь, м³','Небаланс, %','ΔH, м'],result.iterations.map(v=>[v.step,fmt(v.H_sr,4),fmt(v.V_cut),fmt(v.V_fill),fmt(v.balance_percent),fmt(v.delta,4)])));
  }
  if(result.working_marks){
    const working=matrixTable('Рабочие отметки hраб, м',rows,cols,(x,y)=>{const h=result.working_marks[y][x];return (h>0?'+':'')+fmt(h);},result);
    container.append(working,el('p','formula','Зелёная линия — граница выемки и насыпи. Положительные отметки — насыпь, отрицательные — выемка.'));
    container.append(el('p','formula',`Обработано сторон: ${result.edge_count}; точек нулевых работ: ${result.zero_points.length}; отрезков: ${result.zero_segments.length}`));
    const t=el('table','matrix-table volume-table'); const header=el('tr');['X, м','Y, м','Сторона / расстояние, м'].forEach(x=>header.append(el('th','',x)));t.append(header);
    for(const p of result.zero_points){const tr=el('tr');[fmt(p.x),fmt(p.y),p.edges.map(e=>`${e.edge}: ${fmt(e.distance)}`).join('; ')].forEach(x=>tr.append(el('td','',x)));t.append(tr);}const wrap=el('div','table-scroll');wrap.append(t);container.append(wrap);
  }
}

// ---------- results.txt ----------

const matrixLines = (matrix, digits) => matrix.map((row) => row.map((v) => v.toFixed(digits)).join(' '));

export function buildResultsText(result) {
  return [
    `# Результаты расчёта (лабораторная №${LEVEL})`,
    '# Матрицы: X-first (строки X, столбцы Y)', 'layout: x-major',
    `rows: ${result.rows}`,
    `cols: ${result.cols}`,
    `side: ${result.side}`,
    `soil: ${result.soil}`,
    `i: ${result.slope}`,
    `direction: ${result.direction}`,
    `n: ${result.n}`,
    `H_sr: ${result.hAvg.toFixed(12)}`,
    `axis: ${result.axis}`,
    `axis_coord: ${result.axisCoord}`,
    'black_marks:',
    ...matrixLines(result.black, 12),
    'red_marks:',
    ...matrixLines(result.red, 12),
    ...(result.working_marks?['working_marks:',...matrixLines(result.working_marks,12),'zero_points_json: '+JSON.stringify(result.zero_points),'zero_segments_json: '+JSON.stringify(result.zero_segments)]:[]),
    ...(result.square_volumes?['V_cut: '+result.V_cut,'V_fill: '+result.V_fill,'balance_percent: '+result.balance_percent,'correction: '+result.correction,'square_volumes_json: '+JSON.stringify(result.square_volumes),'iterations_json: '+JSON.stringify(result.iterations)]:[]),
    '',
  ].join('\n');
}

export function isResultsText(text) {
  return /^\s*#.*Результаты расчёта/m.test(text) && /^H_sr:/m.test(text);
}

export function parseResultsText(text) {
  const scalars = {};
  const matrices = { black_marks: [], red_marks: [] };
  let current = null;

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (trimmed === 'black_marks:' || trimmed === 'red_marks:') {
      current = trimmed.slice(0, -1);
      continue;
    }
    const pair = trimmed.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (pair) {
      scalars[pair[1]] = pair[2];
      current = null;
    } else if (current) {
      matrices[current].push(trimmed.split(/\s+/).map(Number));
    }
  }

  const canonical = scalars.layout === "row-major";
  const data = {
    rows: Number(canonical?scalars.cols:scalars.rows),
    cols: Number(canonical?scalars.rows:scalars.cols),
    side: Number(scalars.side),
    slope: Number(scalars.i),
    soil: scalars.soil,
    direction: scalars.direction,
    black_marks: canonical?transpose(matrices.black_marks):matrices.black_marks,
    saved: {
      hAvg: Number(scalars.H_sr),
      axisCoord: Number(scalars.axis_coord),
      red: canonical?transpose(matrices.red_marks):matrices.red_marks,
    },
  };
  if (![data.rows, data.cols, data.side, data.slope, data.saved.hAvg, data.saved.axisCoord].every(Number.isFinite)) {
    throw new Error('Файл результатов повреждён.');
  }
  return data;
}

/** Сравнение пересчитанных значений с сохранёнными (п. 6.2). */
export function matchesSaved(result, saved) {
  const tol = 1e-5;
  if (Math.abs(result.hAvg - saved.hAvg) > tol) return false;
  if (Math.abs(result.axisCoord - saved.axisCoord) > tol) return false;
  if (saved.red.length !== result.rows) return false;
  return result.red.every((row, r) => row.length === (saved.red[r] || []).length
    && row.every((v, c) => Math.abs(v - saved.red[r][c]) <= tol));
}
