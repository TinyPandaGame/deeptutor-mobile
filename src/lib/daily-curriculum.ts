/** Printed start pages, not PDF offsets. Material editions can differ. */
export const skills = {
  count: "按特征分类",
  add: "加法与凑十",
  sub: "退位减法",
  times: "1～6 的乘法",
  share: "平均分",
  directions: "辨认方向",
  length: "长度相加",
  estimate: "用步长估算",
  tables: "7～9 的乘除法",
  clock: "经过的时间",
  remain: "除法的余数",
  groups: "每份数与份数",
  place: "数位与位值",
  column: "多位数退位减法",
  story: "两步解决问题",
  big: "万以上的数位",
  hundred: "认识一亿",
  angle: "认识角",
  product: "拆分乘数",
  sum: "和差问题",
  parallel: "辨认四边形",
  bars: "读条形统计图",
  grid: "方格路线",
  order: "先乘除后加减",
  view: "从上面看",
  law: "凑整简算",
  tenths: "十分位",
  triangle: "三角形内角和",
  decimal: "小数相加",
  transform: "平移",
  mean: "平均数",
  meal: "合理搭配",
  animals: "鸡兔同笼",
  area: "长方形面积",
  perimeter: "长方形周长",
  fraction: "几分之几",
  simplify: "分数约分",
  ratio: "按比例分配",
} as const;
export type Skill = keyof typeof skills;
export type Chapter = readonly [page: number, title: string, skill: Skill];
export type Book = {
  id: string;
  grade: number;
  volume: string;
  chapters: readonly Chapter[];
};
export const books: Book[] = [
  {
    id: "2a",
    grade: 2,
    volume: "上册",
    chapters: [
      [1, "分类与整理", "count"],
      [10, "1～6 的表内乘法", "times"],
      [30, "1～6 的表内除法", "share"],
      [49, "校园小导游", "directions"],
      [55, "厘米和米", "length"],
      [68, "身体上的尺子", "estimate"],
      [73, "7～9 的表内乘、除法", "tables"],
      [91, "复习与关联", "groups"],
    ],
  },
  {
    id: "2b",
    grade: 2,
    volume: "下册",
    chapters: [
      [1, "时间在哪里", "clock"],
      [10, "有余数的除法", "remain"],
      [24, "数量间的乘除关系", "groups"],
      [40, "万以内数的认识", "place"],
      [63, "万以内的加法和减法", "column"],
      [83, "数学连环画", "story"],
      [87, "复习与关联", "remain"],
    ],
  },
  {
    id: "4a",
    grade: 4,
    volume: "上册",
    chapters: [
      [1, "万以上数的认识", "big"],
      [24, "1 亿有多大", "hundred"],
      [28, "角的度量", "angle"],
      [39, "多位数乘两位数", "product"],
      [58, "加法模型和乘法模型", "sum"],
      [70, "平行四边形和梯形", "parallel"],
      [88, "条形统计图", "bars"],
      [102, "寻找宝藏", "grid"],
      [108, "复习与关联", "product"],
    ],
  },
  {
    id: "4b",
    grade: 4,
    volume: "下册",
    chapters: [
      [2, "四则运算", "order"],
      [13, "观察物体（二）", "view"],
      [17, "运算律", "law"],
      [32, "小数的意义和性质", "tenths"],
      [57, "三角形", "triangle"],
      [69, "小数的加法和减法", "decimal"],
      [79, "图形的运动（二）", "transform"],
      [87, "平均数与条形统计图", "mean"],
      [97, "营养午餐", "meal"],
      [99, "数学广角 · 鸡兔同笼", "animals"],
      [103, "总复习", "law"],
    ],
  },
];
export const chains: { title: string; nodes: Skill[] }[] = [
  {
    title: "数与计算",
    nodes: ["count", "add", "sub", "place", "column", "big", "hundred"],
  },
  {
    title: "乘法与除法",
    nodes: [
      "add",
      "times",
      "share",
      "tables",
      "remain",
      "groups",
      "product",
      "order",
      "law",
    ],
  },
  {
    title: "解决问题",
    nodes: ["sub", "story", "share", "groups", "sum", "animals"],
  },
  {
    title: "空间与测量",
    nodes: [
      "directions",
      "length",
      "estimate",
      "perimeter",
      "area",
      "angle",
      "parallel",
      "triangle",
    ],
  },
  { title: "观察与运动", nodes: ["directions", "grid", "view", "transform"] },
  { title: "数据与生活", nodes: ["count", "clock", "bars", "mean", "meal"] },
  {
    title: "分数与小数",
    nodes: ["share", "fraction", "tenths", "decimal", "simplify", "ratio"],
  },
];
export const foundations: Partial<Record<Skill, Skill>> = {
  sub: "add",
  times: "add",
  share: "times",
  estimate: "times",
  tables: "times",
  remain: "share",
  groups: "share",
  column: "sub",
  story: "sub",
  big: "place",
  hundred: "big",
  angle: "directions",
  product: "tables",
  sum: "share",
  parallel: "angle",
  bars: "count",
  grid: "directions",
  order: "tables",
  view: "grid",
  law: "add",
  tenths: "fraction",
  triangle: "angle",
  decimal: "tenths",
  transform: "grid",
  mean: "share",
  meal: "times",
  animals: "remain",
  area: "times",
  perimeter: "length",
  fraction: "share",
  simplify: "fraction",
  ratio: "simplify",
  clock: "sub",
};
export const grades = ["一", "二", "三", "四", "五", "六"];
export function gradeOf(text?: string) {
  const m = text
    ?.trim()
    .match(
      /^(?:小学\s*|小|grade\s*|g\s*)?([一二三四五六1-6])(?:年级|年|上|下|班|\s|$)/i,
    );
  if (!m) return 0;
  return Number(m[1]) || grades.indexOf(m[1]) + 1;
}
export const starts: Skill[] = [
  "count",
  "add",
  "times",
  "area",
  "big",
  "simplify",
  "ratio",
];
export function localDay(d = new Date()) {
  return Math.floor(
    Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000,
  );
}
export function bookFor(grade: number, curriculum: string, month: number) {
  if (/苏教|北师|沪教|冀教|青岛|西师|浙教|人教以外/.test(curriculum))
    return undefined;
  const second =
    curriculum.includes("下册") ||
    (!curriculum.includes("上册") && month >= 2 && month <= 7);
  return books.find(
    (b) => b.grade === grade && b.volume === (second ? "下册" : "上册"),
  );
}
export const chainIndex = (id: Skill) =>
  chains.findIndex((c) => c.nodes.includes(id));

// Only use a fixed offset for a matching printing. Other editions keep
// their own reading position in the regular material library.
export type LessonMaterial = {
  material_id: string;
  title?: string;
  filename?: string;
  unit_count: number;
  status?: string;
  byte_size?: number;
  render_mode?: string;
  unit?: string;
};
const layouts: Record<string, [number, number]> = {
  "2a": [108, 17404731],
  "2b": [106, 19226451],
  "4a": [128, 20975313],
  "4b": [124, 20312836],
};
export function linkedPage(
  bookId: string,
  index: number,
  items: LessonMaterial[],
) {
  const book = books.find((b) => b.id === bookId),
    page = book?.chapters[index]?.[0];
  if (!book || !page || !Array.isArray(items)) return;
  const [count, size] = layouts[book.id];
  const matches = items.filter((m) => {
    if (
      !m?.material_id ||
      m.unit_count !== count ||
      (m.status && m.status !== "ready")
    )
      return false;
    if (m.render_mode !== "pdf" && !/\.pdf$/i.test(m.filename || ""))
      return false;
    const name = (String(m.title || "") + String(m.filename || "")).replace(
      /\s/g,
      "",
    );
    return m.byte_size
      ? m.byte_size === size
      : name.includes("数学") &&
          name.includes("人教") &&
          name.includes(book.volume) &&
          (name.includes(grades[book.grade - 1] + "年级") ||
            name.includes(book.grade + "年级"));
  });
  if (matches.length === 1 && page + 6 <= count)
    return { id: matches[0].material_id, page: page + 6, printed: page };
}
