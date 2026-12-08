import { DEFAULT_DATA } from './default-data.js';
import { importInput } from './exchange.js';
import { calculateZero } from './zero.js';
import { LEVEL } from './level.js';
import { exportInput, parseInput } from './exchange.js';
import { calculate } from './calc.js';
import {
  renderResults, buildResultsText, isResultsText, parseResultsText, matchesSaved, fmt,
} from './results.js';

const $ = (id) => document.getElementById(id);

const els = {
  x: $('xCount'),
  y: $('yCount'),
  side: $('side'),
  slope: $('slope'),
  soil: $('soil'),
  direction: $('direction'),
  results: $('results'),
  resultsBody: $('resultsBody'),
  grid: $('matrixGrid'),
  toast: $('toast'),
  file: $('fileInput'),
};

const emptyMatrix = (rows, cols) =>
  Array.from({ length: rows }, () => Array(cols).fill(''));

let state = { ...importInput(DEFAULT_DATA), result: null };

let toastTimer;

function num(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  const normalized = String(value ?? '').trim().replace(',', '.');
  return normalized === '' ? NaN : Number(normalized);
}

function showToast(message, error = false) {
  els.toast.textContent = message;
  els.toast.classList.toggle('error', error);
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2800);
}

function readParameters() {
  const xSquares = Number(els.x.value);
  const ySquares = Number(els.y.value);
  const side = num(els.side.value);
  const slopePermille = num(els.slope.value);

  if (!Number.isInteger(xSquares) || xSquares < 1 || xSquares > 20) {
    throw new Error('Количество квадратов по X должно быть от 1 до 20.');
  }
  if (!Number.isInteger(ySquares) || ySquares < 1 || ySquares > 20) {
    throw new Error('Количество квадратов по Y должно быть от 1 до 20.');
  }
  if (!Number.isFinite(side) || side <= 0) {
    throw new Error('Укажите корректную сторону квадрата.');
  }
  if (!Number.isFinite(slopePermille) || slopePermille < 0 || slopePermille > 1000) {
    throw new Error('Укажите уклон от 0 до 1000 ‰.');
  }

  return {
    rows: xSquares + 1,
    cols: ySquares + 1,
    side,
    slope: slopePermille / 1000,
    soil: els.soil.value,
    direction: els.direction.value,
  };
}

function snapshotGrid() {
  const matrix = emptyMatrix(state.rows, state.cols);
  for (const input of els.grid.querySelectorAll('.vertex-input')) {
    const r = Number(input.dataset.r);
    const c = Number(input.dataset.c);
    matrix[r][c] = input.value;
  }
  return matrix;
}

function renderGrid() {
  const { rows, cols, black_marks } = state;
  const css = getComputedStyle(els.grid);
  const cellSize = Number.parseFloat(css.getPropertyValue('--cell-size')) || 96;
  const edgePadding = Number.parseFloat(css.getPropertyValue('--edge-padding')) || 48;
  const xSquares = rows - 1;
  const ySquares = cols - 1;

  els.grid.replaceChildren();
  els.grid.style.setProperty('--grid-width', `${xSquares * cellSize}px`);
  els.grid.style.setProperty('--grid-height', `${ySquares * cellSize}px`);

  // Фон содержит только X × Y квадратов. Вершины размещаются отдельно
  // в точках пересечения линий, поэтому дополнительная строка/колонка
  // квадратов не создаётся.
  const canvas = document.createElement('div');
  canvas.className = 'grid-canvas';
  canvas.style.width = `${xSquares * cellSize}px`;
  canvas.style.height = `${ySquares * cellSize}px`;
  canvas.style.margin = `${edgePadding}px`;

  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      const vertex = document.createElement('div');
      vertex.className = 'grid-vertex';
      vertex.style.left = `${r * cellSize}px`;
      vertex.style.top = `${c * cellSize}px`;

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'vertex-trigger';
      trigger.dataset.r = String(r);
      trigger.dataset.c = String(c);
      trigger.setAttribute('aria-label', `Ввести отметку вершины X${r + 1}, Y${c + 1}`);
      trigger.title = `X${r + 1}, Y${c + 1}`;

      const value = document.createElement('span');
      value.className = 'vertex-value';
      value.textContent = black_marks[r][c] === '' ? '' : String(black_marks[r][c]);

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'vertex-input';
      input.inputMode = 'decimal';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.hidden = true;
      input.dataset.r = String(r);
      input.dataset.c = String(c);
      input.dataset.previous = String(black_marks[r][c] ?? '');
      input.value = String(black_marks[r][c] ?? '');
      input.setAttribute('aria-label', `Отметка X${r + 1}, Y${c + 1}`);

      vertex.append(trigger, value, input);
      if (state.result) {
        const red = document.createElement('span');
        red.className = 'vertex-red';
        red.textContent = fmt(state.result.red[r][c]);
        vertex.append(red);
      }
      canvas.append(vertex);
    }
  }

  els.grid.append(canvas);
  if (state.result) drawOverlay(canvas, state.result, cellSize);
}

function buildGrid(preserve = true) {
  try {
    const parameters = readParameters();
    const oldMatrix = preserve ? snapshotGrid() : [];
    const matrix = emptyMatrix(parameters.rows, parameters.cols);

    for (let r = 0; r < Math.min(oldMatrix.length, parameters.rows); r += 1) {
      for (let c = 0; c < Math.min(oldMatrix[r].length, parameters.cols); c += 1) {
        matrix[r][c] = oldMatrix[r][c];
      }
    }

    state = { ...parameters, black_marks: matrix, result: null };
    hideResults();
    renderGrid();
    return true;
  } catch (error) {
    showToast(error.message, true);
    return false;
  }
}

function readGrid() {
  const matrix = emptyMatrix(state.rows, state.cols);

  for (const input of els.grid.querySelectorAll('.vertex-input')) {
    const r = Number(input.dataset.r);
    const c = Number(input.dataset.c);
    const raw = input.value.trim();

    if (raw === '') continue;

    const value = num(raw);
    if (!Number.isFinite(value)) {
      input.hidden = false;
      input.focus();
      showToast(`Проверьте значение X${r + 1}, Y${c + 1}.`, true);
      throw new Error('Исправьте некорректную отметку.');
    }
    matrix[r][c] = value;
  }

  return matrix;
}

function openVertex(r, c) {
  const trigger = els.grid.querySelector(
    `.vertex-trigger[data-r="${r}"][data-c="${c}"]`,
  );
  if (trigger) trigger.click();
}

function completeGrid() {
  const matrix = readGrid();
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      if (matrix[r][c] === '') {
        openVertex(r, c);
        showToast(`Заполните вершину X${r + 1}, Y${c + 1}.`, true);
        throw new Error('Не все вершины заполнены.');
      }
    }
  }
  return matrix;
}

function closeVertexInput(input, discard = false) {
  if (!input || input.hidden) return true;

  const r = Number(input.dataset.r);
  const c = Number(input.dataset.c);
  const raw = discard ? input.dataset.previous : input.value.trim();
  const point = input.parentElement;
  const valueLabel = point.querySelector('.vertex-value');

  if (raw !== '' && (!Number.isFinite(num(raw)))) {
    showToast(`Проверьте значение X${r + 1}, Y${c + 1}.`, true);
    requestAnimationFrame(() => input.focus());
    return false;
  }

  const normalized = raw === '' ? '' : num(raw);
  if (state.black_marks[r][c] !== normalized) invalidateResults();
  state.black_marks[r][c] = normalized;
  input.value = raw === '' ? '' : String(normalized);
  input.dataset.previous = input.value;
  valueLabel.textContent = input.value;
  input.hidden = true;
  return true;
}

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function save() {
  try {
    const parameters = readParameters();
    if(parameters.rows!==state.rows||parameters.cols!==state.cols) {buildGrid(true);throw Error('Сетка изменена. Заполните вершины.');}
    const matrix = completeGrid();
    const data = { ...parameters, black_marks: matrix };
    state = { ...data, result: state.result };
    downloadFile('input_data.json', JSON.stringify(exportInput(data), null, 2), 'application/json;charset=utf-8');
    showToast('Файл сохранён.');
  } catch (error) {
    if (error.message !== 'Не все вершины заполнены.' && error.message !== 'Исправьте некорректную отметку.') {
      showToast(error.message, true);
    }
  }
}

function applyData(data) {
  if (!data || !Number.isInteger(data.rows) || !Number.isInteger(data.cols)
      || data.rows < 2 || data.cols < 2 || data.rows > 21 || data.cols > 21) {
    throw new Error('Некорректный размер матрицы.');
  }

  const side = num(data.side);
  const slope = num(data.slope);
  if (!Number.isFinite(side) || side <= 0 || !Number.isFinite(slope) || slope < 0 || slope>1) {
    throw new Error('Некорректные параметры файла.');
  }
  if (!['суглинок', 'песок', 'глина', 'супесь'].includes(data.soil)) {
    throw new Error('Неизвестный вид грунта.');
  }
  if (!Array.isArray(data.black_marks) || data.black_marks.length !== data.rows
      || data.black_marks.some((row) => !Array.isArray(row) || row.length !== data.cols)) {
    throw new Error('Размер матрицы не совпадает с rows и cols.');
  }

  const matrix = data.black_marks.map((row) => row.map((value) => {
    if (value === '' || value === null) return '';
    const parsed = num(value);
    if (!Number.isFinite(parsed)) throw new Error('В файле есть некорректная отметка.');
    return parsed;
  }));

  const direction = ['right', 'left', 'down', 'up'].includes(data.direction) ? data.direction : 'auto';
  state = {
    rows: data.rows, cols: data.cols, side, slope, soil: data.soil, direction, black_marks: matrix, result: null,
  };
  els.direction.value = direction;
  hideResults();
  els.x.value = String(data.rows - 1);
  els.y.value = String(data.cols - 1);
  els.side.value = String(side).replace('.', ',');
  els.slope.value = String(Number((slope * 1000).toFixed(6))).replace('.', ',');
  els.soil.value = data.soil;
  renderGrid();
}

// Нажатие на точку пересечения открывает поле ввода непосредственно у вершины.
els.grid.addEventListener('click', (event) => {
  const trigger = event.target.closest('.vertex-trigger') || event.target.closest('.vertex-value')?.parentElement.querySelector('.vertex-trigger');
  if (!trigger) return;

  const vertex = trigger.parentElement;
  const input = vertex.querySelector('.vertex-input');
  input.dataset.previous = input.value;
  input.hidden = false;
  input.focus();
  input.select();
});

els.grid.addEventListener('input', (event) => {
  const input = event.target;
  if (!input.matches('.vertex-input')) return;
  const r = Number(input.dataset.r);
  const c = Number(input.dataset.c);
  state.black_marks[r][c] = input.value;
  invalidateResults();
  input.parentElement.querySelector('.vertex-value').textContent = input.value;
});

els.grid.addEventListener('keydown', (event) => {
  const input = event.target;
  if (!input.matches('.vertex-input')) return;

  if (event.key === 'Enter') {
    event.preventDefault();
    closeVertexInput(input);
    return;
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    closeVertexInput(input, true);
    return;
  }

  const movement = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  if (!movement[event.key]) return;

  event.preventDefault();
  if (!closeVertexInput(input)) return;
  const r = Number(input.dataset.r) + movement[event.key][0];
  const c = Number(input.dataset.c) + movement[event.key][1];
  if (r >= 0 && r < state.rows && c >= 0 && c < state.cols) openVertex(r, c);
});

els.grid.addEventListener('focusout', (event) => {
  if (event.target.matches('.vertex-input')) closeVertexInput(event.target);
});

$('buildGridBtn').addEventListener('click', () => {
  if (buildGrid(true)) showToast('Сетка обновлена.');
});
$('saveBtn').addEventListener('click', save);
$('loadBtn').addEventListener('click', () => els.file.click());
els.file.addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const contents = await file.text();
    if (isResultsText(contents)) {
      loadResults(parseResultsText(contents));
    } else {
      const data = parseInput(contents, readParameters());
      applyData(data);
      showToast('Файл загружен.');
    }
  } catch (error) {
    showToast(error.message || 'Не удалось прочитать файл.', true);
  }
  event.target.value = '';
});

$('clearMarksBtn').addEventListener('click', () => {
  state.black_marks = emptyMatrix(state.rows, state.cols);
  state.result = null;
  hideResults();
  renderGrid();
  showToast('Отметки очищены.');
});

[els.x, els.y, els.side, els.slope, els.soil, els.direction].forEach((element) => {
  element.addEventListener('change', () => {
    try {
      invalidateResults();
      const parameters = readParameters();
      if (parameters.rows !== state.rows || parameters.cols !== state.cols) {
        buildGrid(true);
      } else {
        state = { ...state, ...parameters, result: null };
      }
    } catch (error) {
      showToast(error.message, true);
    }
  });
});

// ---------- Лабораторная №8: расчёт красных отметок ----------

function hideResults() {
  els.results.hidden = true;
  els.resultsBody.replaceChildren();
}

function invalidateResults() {
  if (!state.result) return;
  state.result = null;
  hideResults();
  els.grid.querySelectorAll('.vertex-red, .vertex-working, .zero-overlay').forEach((node) => node.remove());
}

function runCalculation() {
  const parameters = readParameters();
  if(parameters.rows!==state.rows||parameters.cols!==state.cols) { buildGrid(true); throw Error('Сетка изменена. Заполните вершины.'); }
  const matrix = completeGrid();
  state = { ...state, ...parameters, black_marks: matrix };
  const result = calculateZero(calculate(state));
  state.result = result;
  renderResults(els.resultsBody, result);
  els.results.hidden = false;
  renderGrid();
  return result;
}

function calculateAndShow() {
  try {
    const result = runCalculation();
    const failed = result.checks.some((check) => check.ok === false) || result.balanced===false;
    showToast(failed ? 'Расчёт выполнен, проверки не пройдены.' : `Hср = ${fmt(result.hAvg)} м`, failed);
    els.results.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    if (error.message !== 'Не все вершины заполнены.' && error.message !== 'Исправьте некорректную отметку.') {
      showToast(error.message, true);
    }
  }
}

function saveResults() {
  if (!state.result) return;
  downloadFile(LEVEL===10?'volumes.txt':'results.txt', buildResultsText(state.result), 'text/plain;charset=utf-8');
  showToast('Результаты сохранены.');
}

// П. 6.2: загрузка results.txt, пересчёт и сравнение с сохранёнными значениями.
function loadResults(data) {
  const { saved, ...input } = data;
  applyData(input);
  const result = runCalculation();
  const same = matchesSaved(result, saved);
  if(LEVEL===10 && result.correction && Math.abs(result.initial_hAvg-saved.hAvg)<1e-5){showToast('Исходные данные загружены; Hср скорректирована.');return;}
  showToast(same ? 'Файл загружен, значения совпадают.' : 'Значения в файле не совпадают с расчётом.', !same);
}

$('calcBtn').addEventListener('click', calculateAndShow);
$('saveResultsBtn').addEventListener('click', saveResults);

applyData(importInput(DEFAULT_DATA));

function drawOverlay(canvas, result, cellSize) {
 if (!result.working_marks) return;
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg'); svg.classList.add('zero-overlay');
 svg.setAttribute('viewBox',`0 0 ${result.X*cellSize} ${result.Y*cellSize}`);
 const scale=cellSize/result.side;
 for(const seg of result.zero_segments){const l=document.createElementNS(ns,'line');for(const [k,v] of Object.entries({x1:seg.a.x*scale,y1:seg.a.y*scale,x2:seg.b.x*scale,y2:seg.b.y*scale,stroke:'#168075','stroke-width':3}))l.setAttribute(k,v);svg.append(l);}
 for(const p of result.zero_points){const c=document.createElementNS(ns,'circle');c.setAttribute('cx',p.x*scale);c.setAttribute('cy',p.y*scale);c.setAttribute('r','4');c.setAttribute('fill','#168075');svg.append(c);}
 canvas.prepend(svg);
 for(const vertex of canvas.querySelectorAll('.grid-vertex')){const t=vertex.querySelector('.vertex-trigger');const h=result.working_marks[+t.dataset.c][+t.dataset.r];const label=document.createElement('span');label.className='vertex-working';label.textContent=(h>0?'+':'')+fmt(h);label.style.color=h>0?'#19714e':h<0?'#225c9f':'#168075';vertex.append(label);}
}
