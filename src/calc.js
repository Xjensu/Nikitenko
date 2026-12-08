// Лабораторная №8: плоскость по чёрным отметкам и проектные (красные) отметки.
// Модуль не зависит от DOM. Индексация: black_marks[r][c], где
// r = 0…X — номер вершины по оси X (столбец на экране),
// c = 0…Y — номер вершины по оси Y (строка на экране).

export const DIRECTIONS = {
  right: { axis: 'x', sign: 1, label: 'вправо', arrow: '→' },
  left: { axis: 'x', sign: -1, label: 'влево', arrow: '←' },
  down: { axis: 'y', sign: 1, label: 'вниз', arrow: '↓' },
  up: { axis: 'y', sign: -1, label: 'вверх', arrow: '↑' },
};

const EPS = 1e-9;

/** Количество квадратов, сходящихся в вершине (1, 2 или 4). */
export function repeatCoefficient(r, c, rows, cols) {
  const nx = r === 0 || r === rows - 1 ? 1 : 2;
  const ny = c === 0 || c === cols - 1 ? 1 : 2;
  return nx * ny;
}

/** Сторона, в которую уменьшаются чёрные отметки (среднее по разностям соседних вершин). */
export function detectDirection(marks) {
  const rows = marks.length;
  const cols = marks[0].length;
  let gx = 0;
  let gy = 0;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (r + 1 < rows) gx += marks[r + 1][c] - marks[r][c];
      if (c + 1 < cols) gy += marks[r][c + 1] - marks[r][c];
    }
  }
  gx /= (rows - 1) * cols;
  gy /= rows * (cols - 1);
  if (Math.abs(gx) >= Math.abs(gy)) return gx > EPS ? 'left' : 'right';
  return gy > EPS ? 'up' : 'down';
}

/**
 * @param {{rows:number, cols:number, side:number, slope:number,
 *          black_marks:number[][], direction?:string}} data
 *   rows = X + 1, cols = Y + 1, slope — в долях единицы.
 */
export function calculate(data) {
  const { rows, cols, side, slope, black_marks: marks } = data;
  const X = rows - 1;
  const Y = cols - 1;
  const n = X * Y;
  const i = slope;

  // 2. Группировка вершин по коэффициенту повторяемости
  const k = [];
  const sums = { 1: 0, 2: 0, 4: 0 };
  const counts = { 1: 0, 2: 0, 4: 0 };
  for (let r = 0; r < rows; r += 1) {
    k.push([]);
    for (let c = 0; c < cols; c += 1) {
      const kk = repeatCoefficient(r, c, rows, cols);
      k[r].push(kk);
      sums[kk] += marks[r][c];
      counts[kk] += 1;
    }
  }
  const hAvg = (sums[1] + 2 * sums[2] + 4 * sums[4]) / (4 * n);

  // 3. Проектные отметки
  const requested = data.direction && data.direction !== 'auto' ? data.direction : null;
  const direction = requested && DIRECTIONS[requested] ? requested : detectDirection(marks);
  const { axis, sign } = DIRECTIONS[direction];
  const squares = axis === 'x' ? X : Y;
  const axisCoord = (squares * side) / 2; // xц (или yц), м

  const coordOf = (r, c) => (axis === 'x' ? r : c) * side;
  // Знак «+» на стороне, куда направлен уклон (чёрные отметки там меньше).
  const lOf = (r, c) => sign * (coordOf(r, c) - axisCoord);

  const red = marks.map((row, r) => row.map((_, c) => (i === 0 ? hAvg : hAvg + i * lOf(r, c))));
  const dist = marks.map((row, r) => row.map((_, c) => lOf(r, c)));

  // 4. Проверки
  const checks = [];
  const onAxis = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) if (Math.abs(dist[r][c]) < EPS) onAxis.push([r, c]);
  }
  checks.push(onAxis.length === 0
    ? { id: '4.1', ok: null, text: 'На оси поворота нет вершин (нечётное число квадратов)' }
    : {
      id: '4.1',
      ok: onAxis.every(([r, c]) => Math.abs(red[r][c] - hAvg) < EPS),
      text: `Вершины на оси (l = 0): Hкр = Hср, вершин: ${onAxis.length}`,
    });

  let symmetric = true;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const mr = axis === 'x' ? rows - 1 - r : r;
      const mc = axis === 'y' ? cols - 1 - c : c;
      if (Math.abs(red[r][c] + red[mr][mc] - 2 * hAvg) > EPS) symmetric = false;
    }
  }
  checks.push({ id: '4.2', ok: symmetric, text: 'Симметричные вершины: Hкр,лев + Hкр,прав = 2·Hср' });

  if (i === 0) {
    checks.push({ id: '4.3', ok: null, text: 'Площадка горизонтальная: Hкр = Hср во всех вершинах' });
  } else {
    let plusSum = 0;
    let plusN = 0;
    let minusSum = 0;
    let minusN = 0;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (dist[r][c] > EPS) { plusSum += marks[r][c]; plusN += 1; }
        if (dist[r][c] < -EPS) { minusSum += marks[r][c]; minusN += 1; }
      }
    }
    checks.push({
      id: '4.3',
      ok: plusSum / plusN <= minusSum / minusN + EPS,
      text: 'Уклон направлен в сторону уменьшения чёрных отметок: «+» там, где они меньше',
    });
  }

  let weighted = 0;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) weighted += k[r][c] * red[r][c];
  }
  checks.push({
    id: '→',
    ok: Math.abs(weighted / (4 * n) - hAvg) < 1e-7,
    text: 'Среднее красных отметок с весами 1, 2, 4 равно Hср',
  });

  return {
    rows, cols, X, Y, n, side, slope: i, soil: data.soil,
    black: marks, k, sums, counts, hAvg,
    direction, directionAuto: !requested, axis, axisCoord,
    red, dist, checks,
  };
}
