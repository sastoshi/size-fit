// 判定ロジック。基準を変えるときは FIT_RULES だけを直す。
(function (root) {
  // tolerance: 差（ブランドの服 − いつもの服）がこのcm以内なら「標準」
  // weight: 近いサイズを選ぶときの重み
  const FIT_RULES = {
    tops: {
      main: "chest",
      parts: {
        chest:    { label: "身幅", tolerance: 2, weight: 3 },
        shoulder: { label: "肩幅", tolerance: 2, weight: 2 },
        length:   { label: "着丈", tolerance: 3, weight: 1 },
        sleeve:   { label: "袖丈", tolerance: 2, weight: 1 }
      }
    },
    bottoms: {
      main: "waist",
      parts: {
        waist:   { label: "ウエスト幅", tolerance: 1.5, weight: 3 },
        inseam:  { label: "股下", tolerance: 2, weight: 1 },
        outseam: { label: "総丈", tolerance: 2, weight: 1 }
      }
    }
  };
  // 主役の部位（身幅・ウエスト幅）の差が、標準幅のこの倍数を超えたら「近いサイズなし」
  const FAR_LIMIT = 3;

  const isNum = v => typeof v === "number" && isFinite(v);
  const round1 = v => Math.round(v * 10) / 10;

  function fitOf(diff, tolerance) {
    if (diff < -tolerance) return "タイト";
    if (diff > tolerance) return "ゆったり";
    return "標準";
  }

  // 一周で書かれた胸・ウエストは、平置き幅（半分）にそろえて比べる
  function brandValue(item, size, key) {
    const v = size[key];
    if (!isNum(v)) return null;
    return (key === "waist" && item.waistType === "around") || (key === "chest" && item.chestType === "around") ? v / 2 : v;
  }

  // mine: {chest, shoulder, length, sleeve, sleeveType, waist, inseam, outseam}
  function judge(item, mine) {
    const rule = FIT_RULES[item.category];
    if (!isNum(mine[rule.main])) return null;
    let best = null;
    for (const size of item.sizes) {
      let total = 0, weights = 0;
      const parts = [];
      for (const key of Object.keys(rule.parts)) {
        const p = rule.parts[key];
        const b = brandValue(item, size, key), m = mine[key];
        let reason = null;
        if (!isNum(b)) reason = "公式の表に記載なし";
        else if (key === "sleeve" && item.sleeveType !== mine.sleeveType) reason = "半袖と長袖なので比べません";
        else if (!isNum(m)) reason = "未入力";
        if (reason) { parts.push({ key, label: p.label, brand: b, reason }); continue; }
        const diff = round1(b - m);
        parts.push({ key, label: p.label, brand: b, mine: m, diff, fit: fitOf(diff, p.tolerance) });
        total += p.weight * Math.abs(diff) / p.tolerance;
        weights += p.weight;
      }
      const main = parts.find(p => p.key === rule.main);
      if (!isNum(main.diff)) continue;
      const score = total / weights;
      if (!best || score < best.score) {
        best = { size, parts, score, fit: main.fit,
          far: Math.abs(main.diff) > rule.parts[rule.main].tolerance * FAR_LIMIT };
      }
    }
    return best;
  }

  root.SizeFit = { FIT_RULES, FAR_LIMIT, judge, fitOf };
  if (typeof module !== "undefined") module.exports = root.SizeFit;
})(typeof window !== "undefined" ? window : globalThis);
