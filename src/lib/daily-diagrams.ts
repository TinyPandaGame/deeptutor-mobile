export type BoardSpec = {
  kind:
    | "sub"
    | "sum"
    | "add"
    | "mul"
    | "div"
    | "fraction"
    | "area"
    | "decimal"
    | "angle"
    | "place"
    | "length"
    | "perimeter"
    | "bars";
  a: number;
  b: number;
};

type Frame = { svg: string; caption: string };
const ink = "#192c44",
  blue = "#265ecc",
  pale = "#dceaff",
  orange = "#ba520e",
  gold = "#ffdc69";
const txt = (
  x: number,
  y: number,
  s: string | number,
  color = ink,
  size = 24,
) =>
  `<text x="${x}" y="${y}" text-anchor="middle" fill="${color}" font-size="${size}" font-weight="700">${s}</text>`;
const box = (x: number, y: number, w: number, h: number, fill: string, r = 4) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${ink}" stroke-width="2.5"/>`;
const path = (d: string, color = ink, w = 3, trace = false) =>
  `<path d="${d}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linejoin="round" stroke-linecap="round" ${trace ? 'pathLength="100" stroke-dasharray="100" class="trace"' : ""}/>`;
const slide = (svg: string, dy: number) =>
  `<g style="--dy:${dy}px" class="slide">${svg}</g>`;
const repeat = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join("");
const stages = [0, 1, 2] as const;

// Only numeric operands may reach SVG markup. Unsupported geometry leaves a writable board.
export function diagramFrames(spec: BoardSpec | null): Frame[] {
  if (!spec) return [];
  const { kind: k, a, b } = spec;
  if (
    !Number.isSafeInteger(a) ||
    !Number.isSafeInteger(b) ||
    a < 0 ||
    b < 0 ||
    a > 999999999 ||
    b > 1000000
  )
    return [];
  const frames: Frame[] = [];
  const add = (shape: string, eq: string, caption: string) => {
    frames.push({
      svg: shape + txt(250, 252, eq, blue, eq.length > 22 ? 22 : 28),
      caption,
    });
  };
  if (k === "sum" && a > b && (a - b) % 2 === 0 && a <= 999 && b > 0) {
    const small = (a - b) / 2,
      big = small + b,
      part = (302 * small) / big,
      edge = 82 + part;
    for (const i of stages) {
      const end = i === 1 ? edge : 384;
      const row = (y: number, name: string) =>
        txt(40, y + 33, name) +
        box(82, y, part, 50, pale) +
        txt(
          82 + part / 2,
          y + 33,
          i === 2 ? small : "?",
          blue,
          Math.min(25, part * 0.54),
        );
      const extra = box(edge, i === 1 ? 10 : 67, 302 - part, 50, gold);
      const shape =
        row(67, "姐姐") +
        row(155, "弟弟") +
        slide(extra, i === 1 ? 57 : i === 2 ? -57 : -16) +
        txt(
          Math.min(410, edge + (384 - edge) / 2),
          i === 1 ? 43 : 45,
          i === 1 ? `${b}` : `多 ${b}`,
          orange,
          22,
        ) +
        path(`M${end + 10} 67h9v69h8h-8v69h-9`) +
        txt(end + 59, 144, i === 1 ? a - b : a, blue) +
        (i === 1 ? path(`M82 128H${edge} M82 145H${edge}`, blue, 3, true) : "");
      add(
        shape,
        [
          `合计 ${a}，相差 ${b}`,
          `${a} − ${b} = ${a - b}`,
          `${a - b} ÷ 2 = ${small}`,
        ][i],
        [
          "比较两段，姐姐多了哪一块？",
          "移开多出的部分，两段一样长。",
          `弟弟有 ${small} 枚，姐姐有 ${big} 枚。`,
        ][i],
      );
    }
  } else if (k === "sub" && a >= b && a <= 100 && b > 0) {
    const first = a % 10 && b > a % 10 ? a % 10 : b,
      rest = b - first;
    const end = a - b,
      width = 368,
      x = (num: number) => 66 + ((num - end) / b) * width;
    const jump = (from: number, to: number, y: number) =>
      path(
        `M${x(from)} 156Q${(x(from) + x(to)) / 2} ${y} ${x(to)} 156l-3 -12m3 12l10 -8`,
        blue,
        4,
        true,
      ) + txt((x(from) + x(to)) / 2, 66, "− " + (from - to), orange);
    for (const i of stages) {
      const split =
        i > 0 && rest
          ? path(`M${x(a - first)} 150v22`) +
            txt(x(a - first), 122, a - first, blue)
          : "";
      add(
        path("M40 164 H460 M66 153v23 M434 153v23") +
          (b <= 20
            ? repeat(b - 1, (j) => path(`M${x(end + j + 1)} 160v8`, ink, 1.8))
            : "") +
          txt(434, 205, a) +
          txt(66, 205, i === 2 ? end : "?") +
          (i
            ? jump(a, a - first, -12)
            : txt(250, 102, `往回走 ${b} 格`, blue)) +
          split +
          (i === 2 && rest ? jump(a - first, end, -12) : ""),
        i === 1
          ? `${a} − ${first} = ${rest ? a - first : "?"}`
          : `${a} − ${b} = ${i === 2 ? end : "?"}`,
        [
          "从右边的数开始向左走。",
          rest
            ? `先退 ${first} 格，停在整十数。`
            : `向左退 ${b} 格，落在哪里？`,
          rest ? `再退 ${rest} 格，得到 ${end}。` : `落在 ${end}，加回去验算。`,
        ][i],
      );
    }
  } else if (k === "add" && b > 0 && b <= 100 && a + b <= 100) {
    const first = Math.min(10 - (a % 10), b),
      rest = b - first;
    const x = (n: number) => 66 + (368 * n) / b;
    const jump = (l: number, r: number) =>
      path(
        `M${x(l)} 156Q${(x(l) + x(r)) / 2} -12 ${x(r)} 156l3 -12m-3 12l-10 -8`,
        blue,
        4,
        true,
      ) + txt((x(l) + x(r)) / 2, 60, "+ " + (r - l), orange);
    for (const i of stages) {
      add(
        path("M40 164 H460 M66 153v23 M434 153v23") +
          (b <= 20
            ? repeat(b - 1, (j) => path(`M${x(j + 1)} 160v8`, ink, 1.8))
            : "") +
          txt(66, 205, a) +
          txt(434, 205, i === 2 ? a + b : "?") +
          (i ? jump(0, first) : txt(250, 100, `往前走 ${b} 格`, blue)) +
          (i && rest
            ? path(`M${x(first)} 150v22`) + txt(x(first), 122, a + first, blue)
            : "") +
          (i === 2 && rest ? jump(first, b) : ""),
        i === 1 && rest
          ? `${a} + ${first} = ${a + first}`
          : `${a} + ${b} = ${i === 2 ? a + b : "?"}`,
        [
          "从左边的数开始向右走。",
          rest ? `先走 ${first} 格，到整十数。` : `向右走 ${b} 格，落在哪里？`,
          rest ? `再走 ${rest} 格，得到 ${a + b}。` : `最后停在 ${a + b}。`,
        ][i],
      );
    }
  } else if (
    (k === "length" || k === "decimal") &&
    a + b > 0 &&
    a + b <= 1000
  ) {
    const value = (v: number) =>
      k === "decimal" ? (v / 10).toFixed(1) : String(v);
    const w = (408 * a) / (a + b);
    for (const i of stages) {
      const y = i ? 87 : 120;
      const labelX = Math.max(81, 46 + w / 2),
        labelB = Math.min(419, (500 + w) / 2);
      add(
        box(46, 87, w, 49, pale) +
          txt(labelX, 72, value(a), blue) +
          (k === "decimal" && a + b <= 40
            ? repeat(a - 1, (j) =>
                path(`M${46 + (w * (j + 1)) / a} 87v49`, ink, 1.3),
              )
            : "") +
          slide(
            box(46 + w, y, 408 - w, 49, gold) +
              (k === "decimal" && a + b <= 40
                ? repeat(b - 1, (j) =>
                    path(
                      `M${46 + w + ((408 - w) * (j + 1)) / b} ${y}v49`,
                      ink,
                      1.3,
                    ),
                  )
                : "") +
              txt(labelB, y + 95, value(b), orange),
            i === 1 ? 33 : 0,
          ) +
          (i ? path("M46 144v9h408v-9", blue, 3, true) : ""),
        `${value(a)} + ${value(b)} = ${i === 2 ? value(a + b) : "?"}${k === "length" ? " 厘米" : ""}`,
        k === "decimal"
          ? [
              "先看两个数各有几个十分之一。",
              "把两段接起来，数一数十分之一。",
              `${a + b} 个十分之一就是 ${value(a + b)}。`,
            ][i]
          : [
              "两段各表示多少？",
              "把第二段接在第一段的末尾。",
              "合起来的长度就是两段的和。",
            ][i],
      );
    }
  } else if (k === "bars" && a <= 20 && b <= 20) {
    for (const i of stages) {
      const chart =
        path("M88 22V186H428") +
        repeat(
          5,
          (j) =>
            path(`M84 ${186 - 39 * j}h344`, "#94adce", 1) +
            txt(55, 193 - 39 * j, 5 * j, ink, 20),
        ) +
        [a, b]
          .map((value, j) => {
            const x = 164 + j * 160,
              y = 186 - value * 7.8;
            return (
              slide(box(x - 39, y, 78, value * 7.8, j ? gold : pale), 10) +
              txt(x, 213, `第${j + 1}组`, ink, 20) +
              (i ? txt(x, y - 6, value, blue, 21) : "")
            );
          })
          .join("");
      add(
        chart,
        ["两组合计多少？", `${a} + ${b} = ?`, `${a} + ${b} = ${a + b}`][i],
        [
          "横轴看组别，纵轴看数量。",
          "分别读出两根直条的高度。",
          "把两组的数量加起来。",
        ][i],
      );
    }
  } else if (k === "div" && b > 0 && a % b && a <= 90 && b <= 9) {
    const q = Math.floor(a / b),
      r = a % b,
      u = Math.min(340 / b, 158 / (q + 1)),
      x = 250 - (b * u) / 2;
    for (const i of stages) {
      const blocks = repeat(a, (j) => {
        const row = Math.floor(j / b);
        return slide(
          box(
            x + (j % b) * u,
            25 + row * u,
            u - 2,
            u - 2,
            i && row === q ? gold : pale,
            2,
          ),
          i && row === q ? -14 : -4,
        );
      });
      const shape =
        blocks +
        (i
          ? txt(
              250,
              211,
              i === 2 ? `还剩 ${r} 颗` : "最后一排还够分吗？",
              orange,
              22,
            )
          : "");
      add(
        shape,
        `${a} ÷ ${b} = ${i === 2 ? q + " 余 " + r : "?"}`,
        [
          `分给 ${b} 人，每人一列。`,
          "一整排正好每人一颗。数一数最后剩了几颗。",
          `验算：${q} × ${b} + ${r} = ${a}。`,
        ][i],
      );
    }
  } else if (
    (k === "mul" || k === "div" || k === "area" || k === "perimeter") &&
    a > 0 &&
    b > 0 &&
    a <= 1000 &&
    b <= 1000
  ) {
    const div = k === "div",
      per = k === "perimeter",
      area = k === "area";
    const cols = div || k === "mul" ? b : a,
      rows = div ? a / b : k === "mul" ? a : b;
    if (!Number.isInteger(rows)) return [];
    const unit = Math.min(340 / cols, 148 / rows);
    const w = unit * cols,
      h = unit * rows,
      x = 265 - w / 2,
      y = 119 - h / 2;
    const grid = cols * rows <= 300 && !per && unit > 4;
    for (const i of stages) {
      let shape = box(x, y, w, h, pale, 0);
      if (grid) {
        if (i) shape += box(x, y, w, unit, gold, 0);
        shape +=
          repeat(cols - 1, (j) =>
            path(`M${x + unit * (j + 1)} ${y}v${h}`, ink, 1.6),
          ) +
          repeat(rows - 1, (j) =>
            path(`M${x} ${y + unit * (j + 1)}h${w}`, ink, 1.6),
          );
      }
      shape +=
        txt(265, y - 13, cols, blue) +
        txt(x - 39, 128, div && i !== 2 ? "?" : rows, orange);
      if (i)
        shape += path(
          per ? `M${x} ${y} h${w} v${h}h-${w}z` : `M${x} ${y}h${w}`,
          blue,
          5,
          true,
        );
      if (i === 2 && per)
        shape +=
          txt(265, y + h + 26, cols, blue) + txt(x + w + 29, 128, rows, orange);
      const formula = per
        ? `(${a} + ${b}) × 2`
        : `${a} ${div ? "÷" : "×"} ${b}`;
      add(
        i === 0 ? slide(shape, -12) : shape,
        `${formula} = ${i === 2 ? (per ? 2 * (a + b) : (rows * cols) / (div ? b : 1)) : "?"}`,
        per
          ? [
              "找出长和宽。",
              "沿四条边走一圈。",
              `两条长、两条宽，周长是 ${2 * (a + b)} 厘米。`,
            ][i]
          : div
            ? [
                `分给 ${b} 人，每人一列。`,
                "一整排正好每人一颗。一共有几排？",
                `每人 ${rows} 颗，乘回去检查。`,
              ][i]
            : [
                area
                  ? "想一想，一行能放几个单位方格？"
                  : `一共 ${a} 排，每排 ${b} 个。`,
                "先看一排，再看一共有几排。",
                area
                  ? `长乘宽，面积是 ${a * b} 平方厘米。`
                  : "每排的个数乘排数，得到总数。",
              ][i],
      );
    }
  } else if (k === "fraction" && a <= b && b > 0 && b <= 100) {
    for (const i of stages) {
      const shape = repeat(b, (j) =>
        box(42 + (j * 416) / b, 75, 416 / b, 92, j < a ? gold : pale, 0),
      );
      add(
        slide(shape, i === 0 ? -12 : 0) +
          (i ? path("M42 181v9h416v-9", blue, 3, true) : ""),
        [
          b === 10 ? "涂色部分怎样用小数表示？" : "涂色部分占几分之几？",
          `平均分成 ${b} 份`,
          b === 10 ? `${a}/10 = ${a / 10}` : `涂色部分占 ${a}/${b}`,
        ][i],
        [
          "先看整个长条分了多少份。",
          b === 10 ? "每份表示 0.1 米。" : "分母是总份数，分子是涂色的份数。",
          b === 10
            ? `取 ${a} 份，就是 ${a / 10} 米。`
            : `${b} 份中涂了 ${a} 份，所以分子是 ${a}。`,
        ][i],
      );
    }
  } else if (k === "angle" && a > 0 && a < 180) {
    const rad = (a * Math.PI) / 180,
      pivot = 230;
    for (const i of stages) {
      const target = (r: number) =>
        `${pivot + Math.cos(rad) * r} ${186 - Math.sin(rad) * r}`;
      const type = a === 90 ? "直角" : a < 90 ? "锐角" : "钝角";
      add(
        path(`M${pivot} 186H426`) +
          path(`M${pivot} 186L${target(156)}`, blue, 5, true) +
          path(`M${pivot + 45} 186 A45 45 0 0 0 ${target(45)}`, orange, 4) +
          (i
            ? path(`M${pivot} 186V25 M${pivot} 167h19v19`, orange, 2.5, true) +
              txt(315, 39, "90°", orange)
            : ""),
        [
          `${a}° 是什么角？`,
          `${a}° ${a === 90 ? "=" : a < 90 ? "<" : ">"} 90°`,
          `${a}° 是${type}`,
        ][i],
        [
          "找到顶点，观察两条边。",
          "用直角做比较。",
          "小于直角是锐角，大于直角且小于平角是钝角。",
        ][i],
      );
    }
  } else if (k === "place" && [10, 100, 1000, 10000].includes(b)) {
    const names = ["个", "十", "百", "千", "万", "十万", "百万", "千万", "亿"];
    const n = Math.round(Math.log10(b)),
      digits = String(a).padStart(n + 1, "0"),
      d = Math.min(78, 450 / digits.length);
    for (const i of stages) {
      const shape = repeat(digits.length, (j) => {
        const pos = digits.length - 1 - j,
          mid = 250 + (j - (digits.length - 1) / 2) * d;
        return (
          box(mid - d / 2, 88, d, 69, i === 2 && pos === n ? gold : pale, 0) +
          txt(mid, 133, digits[j], blue, 30) +
          (i ? txt(mid, 72, names[pos], ink, Math.min(22, d / 2 - 2)) : "")
        );
      });
      add(
        slide(shape, i === 2 ? 0 : -12),
        `${names[n]}位上的数字是 ${i === 2 ? Math.floor(a / b) % 10 : "?"}`,
        [
          "从最右边开始看。",
          "从个位起，向左每次升一位。",
          "找到对应的数位，读出这一格。",
        ][i],
      );
    }
  }
  return frames;
}
