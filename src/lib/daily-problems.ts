import type { BoardSpec } from "./daily-board.ts";
import type { Skill } from "./daily-curriculum.ts";

export type Problem = {
  text: string;
  answer: string;
  unit: string;
  steps: string[];
  diagram: BoardSpec | null;
  options?: string[];
};
function q(
  text: string,
  answer: number | string,
  unit: string,
  steps: string[],
  diagram: BoardSpec | null = null,
  options?: string[],
): Problem {
  return { text, answer: String(answer), unit, steps, diagram, options };
}
const tenth = (x: number) => String(x / 10);
export function problem(id: Skill, seed: number, harder = false): Problem {
  const n = Math.abs(seed),
    v = n % 5,
    u = 2 + v,
    k = 2 + (Math.floor(n / 3) % 5),
    b = 2 + (n % 8);
  const a = (harder ? 8 : 3) * 10 + u,
    factor = 7 + (n % 3);
  switch (id) {
    case "count":
    case "bars": {
      const x = u + (harder ? 8 : 1),
        y = k + 4;
      return q(
        id === "bars"
          ? `图书角今天借出故事书 ${x} 本、科学书 ${y} 本。两类书一共借出多少本？`
          : `把图形按颜色分成两组，有 ${x} 个蓝色和 ${y} 个黄色。两组一共有几个图形？`,
        x + y,
        id === "bars" ? "本" : "个",
        ["两组没有重复，把两组的数量合起来。", `${x} ＋ ${y} ＝ ${x + y}。`],
        { kind: "bars", a: x, b: y },
      );
    }
    case "add": {
      const x = harder ? a : 7 + v;
      return q(
        `原来有 ${x} 支笔，又放进 ${b} 支。现在一共有几支？`,
        x + b,
        "支",
        [
          x % 10 > 0 && (x % 10) + b >= 10
            ? "先凑成整十，再加上剩下的。"
            : "先看个位，把新放的支数接着加上去。",
          `把新放的笔加上去，${x} ＋ ${b} ＝ ${x + b}。`,
        ],
        { kind: "add", a: x, b },
      );
    }
    case "sub": {
      const y = u + 1 + (n % (9 - u));
      return q(
        `有 ${a} 颗糖，分给小伙伴 ${y} 颗，还剩几颗？`,
        a - y,
        "颗",
        [
          `把 ${y} 拆成 ${u} 和 ${y - u}。`,
          `先拿走 ${u} 颗，正好剩 ${a - u} 颗。`,
          `再拿走 ${y - u} 颗，还剩 ${a - y} 颗。`,
        ],
        { kind: "sub", a, b: y },
      );
    }
    case "times":
    case "tables":
    case "groups":
    case "meal": {
      const x = id === "tables" ? factor : u,
        y = id === "times" ? k : b;
      if (id === "tables" && n % 2) return division(x, y, 0);
      const text =
        id === "meal"
          ? `有 ${x} 种主食和 ${y} 种配菜。每次各选一种，有多少种不同的搭配？`
          : `每盒彩笔有 ${y} 支，${x} 盒共有几支？`;
      return q(
        text,
        x * y,
        id === "meal" ? "种" : "支",
        [
          id === "meal"
            ? `每种主食都可以搭配 ${y} 种配菜。`
            : `把每盒看成一组，有 ${x} 个 ${y}。`,
          `${x} × ${y} ＝ ${x * y}。`,
        ],
        { kind: "mul", a: x, b: y },
      );
    }
    case "share":
      return division(u, k, 0);
    case "remain":
      return division(u, b, 1 + (n % (b - 1)));
    case "directions": {
      const dirs = ["北", "东", "南", "西"],
        i = n % 4;
      return q(
        `面向正${dirs[i]}，向右转一个直角。你现在面向哪个方向？`,
        dirs[(i + 1) % 4],
        "",
        [
          "想象地图上方是北，右边是东。",
          "向右转按北、东、南、西的顺序走一步。",
          `从${dirs[i]}向右转，面向${dirs[(i + 1) % 4]}。`,
        ],
        null,
        dirs,
      );
    }
    case "length":
      return q(
        `两段彩带分别长 ${a} 厘米、${b} 厘米，首尾相接且不重叠。一共长多少厘米？`,
        a + b,
        "厘米",
        [
          "单位相同，首尾相接就可以直接相加。",
          `${a} ＋ ${b} ＝ ${a + b}（厘米）。`,
        ],
        { kind: "length", a, b },
      );
    case "estimate":
      return q(
        `一拃约 ${12 + u} 厘米，书桌长约 ${k} 拃。估一估，书桌约长多少厘米？`,
        (12 + u) * k,
        "厘米",
        [
          "一拃是伸开手掌后拇指与中指尖之间的距离。",
          `用一拃的长度乘拃数，${12 + u} × ${k} ＝ ${(12 + u) * k}。`,
        ],
      );
    case "clock": {
      const m = 5 * u;
      return q(
        `从 8 时 ${m} 分到 9 时 ${5 * k} 分，经过多少分钟？`,
        60 - m + 5 * k,
        "分钟",
        [
          `先走到 9 时整，用了 60 − ${m} ＝ ${60 - m} 分钟。`,
          `接着又走了 ${5 * k} 分钟，一共 ${60 - m + 5 * k} 分钟。`,
        ],
      );
    }
    case "place":
    case "big": {
      const x =
          (id === "place" ? 1000 : 10000) * (u + 1) + 100 * k + 10 * b + v,
        power = id === "big" ? 10000 : [10, 100, 1000][n % 3];
      const name = (
          { 10: "十", 100: "百", 1000: "千", 10000: "万" } as Record<
            number,
            string
          >
        )[power],
        digit = Math.floor(x / power) % 10;
      return q(
        `${x} 的${name}位上是几？`,
        digit,
        "",
        [
          "从右边开始，依次是个位、十位、百位、千位、万位。",
          `${name}位上的数字是 ${digit}，表示 ${digit} 个${name}。`,
        ],
        { kind: "place", a: x, b: power },
      );
    }
    case "column": {
      const x = (k + 2) * 100 + u * 10 + 2,
        y = 100 + v * 10 + 7;
      return q(`图书室有 ${x} 本书，借出 ${y} 本，还剩多少本？`, x - y, "本", [
        "相同数位对齐，个位 2 减 7 不够，向十位借一个十。",
        `个位 12 − 7 ＝ 5，十位 ${u - 1} − ${v} ＝ ${u - 1 - v}。`,
        `百位再相减，${x} − ${y} ＝ ${x - y}。`,
      ]);
    }
    case "story":
      return q(
        `树上有 ${a} 只鸟，飞走 ${b} 只，又飞来 ${k} 只。现在有几只？`,
        a - b + k,
        "只",
        [
          `先减去飞走的，${a} − ${b} ＝ ${a - b}。`,
          `再加上飞来的，${a - b} ＋ ${k} ＝ ${a - b + k}。`,
        ],
      );
    case "hundred": {
      const x = [1, 2, 4, 5, 10][v];
      return q(`每袋装 ${x} 万粒米，装满 1 亿粒需要几袋？`, 10000 / x, "袋", [
        "先统一单位，1 亿就是 10000 万。",
        `10000 ÷ ${x} ＝ ${10000 / x}，要装 ${10000 / x} 袋。`,
      ]);
    }
    case "angle": {
      const x = [35, 90, 125, 60, 150, 80, 105][n % 7],
        name = x < 90 ? "锐角" : x === 90 ? "直角" : "钝角";
      return q(
        `一个角的大小是 ${x}°，它是哪一种角？`,
        name,
        "",
        [
          "用 90° 作比较，直角正好是 90°。小于 90° 的正角是锐角，大于 90°、小于 180° 的是钝角。",
          `所以 ${x}° 是${name}。`,
        ],
        { kind: "angle", a: x, b: 90 },
        ["锐角", "直角", "钝角"],
      );
    }
    case "product": {
      const x = 100 + 10 * k + u,
        y = 10 + b;
      return q(`一箱有 ${x} 颗螺丝，${y} 箱有多少颗？`, x * y, "颗", [
        `把 ${y} 拆成 10 和 ${b}。`,
        `先算十箱 ${x * 10} 颗，再算 ${b} 箱 ${x * b} 颗。`,
        `${x * 10} ＋ ${x * b} ＝ ${x * y}。`,
      ]);
    }
    case "sum": {
      const diff = 4 + 2 * v,
        y = (harder ? 19 : 12) + k,
        x = 2 * y + diff;
      return q(
        `姐弟俩一共有 ${x} 枚邮票，姐姐比弟弟多 ${diff} 枚。弟弟有几枚？`,
        y,
        "枚",
        [
          `先放下姐姐多的 ${diff} 枚，两人合起来剩 ${2 * y} 枚。`,
          `现在两份一样多。${2 * y} ÷ 2 ＝ ${y}，这就是弟弟的那份。`,
          `姐姐有 ${y + diff} 枚，加起来正好是 ${x} 枚。`,
        ],
        { kind: "sum", a: x, b: diff },
      );
    }
    case "parallel": {
      const x = n % 2 ? 1 : 2;
      return q(
        `一个四边形恰好有 ${x} 组对边平行，它属于哪一类？`,
        x === 1 ? "梯形" : "平行四边形",
        "",
        [
          "先数平行的对边有几组。",
          "只有一组对边平行的是梯形，两组对边分别平行的是平行四边形。",
        ],
        null,
        ["梯形", "平行四边形"],
      );
    }
    case "grid":
      return q(
        `从起点向东走 ${u} 格，再向北走 ${k} 格。原路返回一共走几格？只算回程。`,
        u + k,
        "格",
        [`先向南走 ${k} 格，再向西走 ${u} 格。`, `回程一共走 ${u + k} 格。`],
        { kind: "add", a: k, b: u },
      );
    case "order":
      return q(`算一算，${a} ＋ ${k} × ${b} 等于几？`, a + k * b, "", [
        `先做乘法，${k} × ${b} ＝ ${k * b}。`,
        `再算 ${a} ＋ ${k * b} ＝ ${a + k * b}。`,
      ]);
    case "view":
      return q(
        `在桌面摆 ${u} 堆小方块，每堆竖着叠 ${k} 个，堆与堆不重叠。从正上方能看到几个正方形？`,
        u,
        "个",
        [
          "同一堆里，顶上的方块会挡住下面的方块。",
          `每堆只能看到一个顶面，因此能看到 ${u} 个。`,
        ],
      );
    case "law":
      return q(
        `怎样算更快？${100 - u} ＋ ${a} ＋ ${u} 等于多少？`,
        100 + a,
        "",
        [
          `交换后两项的位置，先把 ${100 - u} 和 ${u} 凑成 100。`,
          `100 ＋ ${a} ＝ ${100 + a}。`,
        ],
      );
    case "tenths":
      return q(
        `把 1 米平均分成 10 份，取 ${u} 份。用小数表示是多少米？`,
        tenth(u),
        "米",
        ["每份是十分之一米，写作 0.1 米。", `${u} 份就是 ${tenth(u)} 米。`],
        { kind: "fraction", a: u, b: 10 },
      );
    case "triangle": {
      const x = 10 * u,
        y = 10 * k;
      return q(
        `三角形的两个角分别是 ${x}° 和 ${y}°，第三个角是多少度？`,
        180 - x - y,
        "度",
        [
          "三角形的三个内角加起来是 180°。",
          `180 − ${x} − ${y} ＝ ${180 - x - y}（度）。`,
        ],
      );
    }
    case "decimal": {
      const x = harder ? 10 + u : u;
      return q(
        `${tenth(x)} 米和 ${tenth(b)} 米合起来有多少米？`,
        tenth(x + b),
        "米",
        [
          `每个十分之一是 0.1 米。这里有 ${x} 个和 ${b} 个十分之一。`,
          `一共 ${x + b} 个十分之一，合起来是 ${tenth(x + b)} 米。`,
        ],
        { kind: "decimal", a: x, b },
      );
    }
    case "transform":
      return q(
        `小船在第 ${u} 格，向右平移 ${b} 格。现在在第几格？格子从左往右编号。`,
        u + b,
        "",
        [
          "每向右走一格，编号就增加 1。",
          `${u} ＋ ${b} ＝ ${u + b}，平移时小船形状不变。`,
        ],
        { kind: "add", a: u, b },
      );
    case "mean":
      return q(
        `三次跳绳分别跳了 ${a - u}、${a}、${a + u} 下。平均每次跳几下？`,
        a,
        "下",
        [
          `可以从第三次挪 ${u} 下给第一次，三次就一样多了。`,
          `总数 ${3 * a} 除以 3，平均每次 ${a} 下。`,
        ],
      );
    case "animals": {
      const h = u + k,
        feet = h * 2 + u * 2;
      return q(
        `笼里有鸡和兔共 ${h} 只，数出 ${feet} 条腿。有几只兔？`,
        u,
        "只",
        [
          `先想象全是鸡，一共有 ${2 * h} 条腿。`,
          `实际多出 ${u * 2} 条腿。一只鸡换成一只兔，多 2 条腿。`,
          `${2 * u} ÷ 2 ＝ ${u}，有 ${u} 只兔。`,
        ],
      );
    }
    case "area":
    case "perimeter": {
      const x = 7 + (n % 3),
        area = id === "area";
      return q(
        `长方形长 ${x} 厘米，宽 ${u} 厘米。${area ? "面积" : "周长"}是多少？`,
        area ? x * u : 2 * (x + u),
        area ? "平方厘米" : "厘米",
        area
          ? [
              `每行排 ${x} 个小正方形，排 ${u} 行。`,
              `面积 ＝ ${x} × ${u} ＝ ${x * u} 平方厘米。`,
            ]
          : [
              "两条长和两条宽围成一圈。",
              `周长 ＝（${x} ＋ ${u}）× 2 ＝ ${2 * (x + u)} 厘米。`,
            ],
        { kind: id, a: x, b: u },
      );
    }
    case "fraction":
      return q(
        `一张纸平均分成 8 份，涂了 ${u} 份。写成分母是 8 的分数，分子是多少？`,
        u,
        "",
        [
          "分母表示平均分成几份，分子表示取了几份。",
          `取了 ${u} 份，所以分子是 ${u}。`,
        ],
        { kind: "fraction", a: u, b: 8 },
      );
    case "simplify":
      return q(
        `把 ${u * k}/${(u + 1) * k} 约成最简分数，分母是多少？`,
        u + 1,
        "",
        [
          `分子分母同时除以 ${k}。`,
          `得到 ${u}/${u + 1}，相邻正整数互质，分母是 ${u + 1}。`,
        ],
      );
    case "ratio":
      return q(
        `两组按 2 比 3 分 ${5 * u} 本书，第一组能分到几本？`,
        2 * u,
        "本",
        [
          `一共有 5 份，每份 ${5 * u} ÷ 5 ＝ ${u} 本。`,
          `第一组有两份，应得 ${u * 2} 本。`,
        ],
      );
  }
}
function division(x: number, y: number, r: number) {
  const total = x * y + r;
  return q(
    `把 ${total} 颗糖平均分给 ${y} 人，每人尽量多分。${r ? "最后剩几颗？" : "每人分几颗？"}`,
    r || x,
    "颗",
    [
      `每人分 ${x} 颗，一共分出 ${x * y} 颗。`,
      r
        ? `剩 ${total} − ${x * y} ＝ ${r} 颗，不够再分一轮。`
        : `${total} ÷ ${y} ＝ ${x}。`,
    ],
    { kind: "div", a: total, b: y },
  );
}
