(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const BRANDS = window.SIZE_DATA, CFG = window.SIZE_CONFIG, KEY = "sovida-size-fit:v1";
  const form = $("#form"), inputs = $$(".in input");
  const state = { cat: "tops", brand: BRANDS[0].id, judged: false };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // 計測（IDが空なら何もしない。寸法は送らない）
  if (CFG.ga4Id) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    gtag("js", new Date()); gtag("config", CFG.ga4Id);
    const s = document.createElement("script"); s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(CFG.ga4Id);
    document.head.append(s); $("#gaNote").hidden = false;
  }
  const track = (name, p) => window.gtag && gtag("event", name, p);

  // 保存・復元
  const parse = v => {
    const t = v.normalize("NFKC").trim().replace(",", ".");
    return t === "" ? null : Number(t);
  };
  function save() {
    const d = { cat: state.cat, brand: state.brand, sleeveType: form.sleeveType.value, v: {} };
    inputs.forEach(i => { if (i.value) d.v[i.name] = i.value; });
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
  }
  function restore() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (!d) return;
      inputs.forEach(i => { i.value = d.v[i.name] || ""; });
      if (["short", "long"].includes(d.sleeveType)) form.sleeveType.value = d.sleeveType;
      if (["tops", "bottoms"].includes(d.cat)) state.cat = d.cat;
      if (BRANDS.some(b => b.id === d.brand)) state.brand = d.brand;
    } catch (e) {}
  }
  function values() {
    const m = { sleeveType: form.sleeveType.value };
    inputs.forEach(i => { m[i.name] = parse(i.value); });
    return m;
  }
  function validate() {
    let msg = "", first = null;
    inputs.forEach(i => {
      const v = parse(i.value), panel = i.closest("[data-panel]");
      const active = !panel || panel.dataset.panel === state.cat;
      const need = i.name === SizeFit.FIT_RULES[state.cat].main;
      const name = i.closest("label").firstChild.textContent.replace("（必須）", "");
      let e = "";
      if (active && v === null && need) e = name + "を入れてください。";
      else if (active && v !== null && !(v >= +i.dataset.min && v <= +i.dataset.max)) e = `${name}は${i.dataset.min}〜${i.dataset.max}の数字で入れてください。`;
      i.setAttribute("aria-invalid", !!e);
      if (e && !first) { first = i; msg = e; }
    });
    $("#error").textContent = msg;
    return first;
  }

  // 図（1目盛り = 1cm）
  function top(m, type) {
    const s = m.shoulder / 2, c = m.chest / 2, L = m.length, a = (type === "long" ? 68 : 42) * Math.PI / 180;
    const ex = s + m.sleeve * Math.cos(a), ey = 4 + m.sleeve * Math.sin(a), w = type === "long" ? 10 : 17;
    const ix = ex - w * Math.sin(a), iy = ey + w * Math.cos(a), r = [[9, 0], [s, 4], [ex, ey], [ix, iy], [c, 27], [c, L]];
    return "M" + r.map(p => p.join(" ")).join("L") + "L" + r.reverse().map(p => -p[0] + " " + p[1]).join("L") + "Q0 9 9 0Z";
  }
  function pants(m) {
    const w = m.waist / 2, O = m.outseam, k = O - m.inseam, h = w + 9;
    return `M${-w} 0H${w}L${h} ${k}L${h - 2} ${O}H4L0 ${k}L-4 ${O}H${2 - h}L${-h} ${k}Z`;
  }
  const tape = (x1, y1, x2, y2, t, tx, ty) => ["tape", "tick"].map(c => `<line class="${c}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`).join("") + `<text x="${tx}" y="${ty}">${t}</text>`;
  const pick = (a, b) => { const o = { ...b }; for (const k in b) if (Number.isFinite(a[k]) && a[k] > 0) o[k] = a[k]; return o; };
  const SAMPLE = { short: { shoulder: 46, chest: 52, length: 68, sleeve: 22 }, long: { shoulder: 46, chest: 52, length: 68, sleeve: 60 }, bottoms: { waist: 36, inseam: 72, outseam: 100 } };
  function drawGuide() {
    const t = form.sleeveType.value, a = t === "long" ? 68 : 42, r = a * Math.PI / 180, s = SAMPLE[t];
    const ex = 23 + s.sleeve * Math.cos(r), ey = 4 + s.sleeve * Math.sin(r);
    $("#guide").innerHTML = `<path class="cloth" d="${top(s, t)}"/>` + tape(-23, 4, 23, 4, "肩幅", 0, 12) + tape(-26, 29, 26, 29, "身幅", -8, 36)
      + tape(9, 0, 9, 68, "着丈", 9, 54) + tape(23, 4, ex, ey, "袖丈", (23 + ex) / 2 + 8, (4 + ey) / 2 - 1);
    $("#guideB").innerHTML = `<path class="cloth" d="${pants(SAMPLE.bottoms)}"/>` + tape(-18, 0, 18, 0, "ウエスト幅", 0, 8) + tape(2, 28, 5, 100, "股下", 4, 66) + tape(-31, 0, -31, 100, "総丈", -31, 52);
  }
  function overlay(item, res, mine) {
    const b = {}; res.parts.forEach(p => { b[p.key] = p.brand; });
    const tops = item.category === "tops";
    const base = tops ? SAMPLE[mine.sleeveType] : SAMPLE.bottoms;
    const my = pick(mine, base);
    let theirs = pick(b, my);
    if (tops && item.sleeveType && item.sleeveType !== mine.sleeveType && !(b.sleeve > 0)) theirs.sleeve = SAMPLE[item.sleeveType].sleeve;
    // 総丈か股下の片方しか分からないときは、股上をいつもの服と同じにして描く
    if (!tops) {
      const rise = mine.inseam && mine.outseam ? my.outseam - my.inseam : 28;
      if (mine.inseam && !mine.outseam) my.outseam = my.inseam + rise;
      if (!mine.inseam && mine.outseam) my.inseam = my.outseam - rise;
      theirs = pick(b, my);
      if (b.outseam && !b.inseam) theirs.inseam = b.outseam - rise;
      if (b.inseam && !b.outseam) theirs.outseam = b.inseam + rise;
    }
    const d1 = tops ? top(theirs, item.sleeveType || mine.sleeveType) : pants(theirs), d2 = tops ? top(my, mine.sleeveType) : pants(my);
    const H = tops ? Math.max(my.length, theirs.length, 74) : Math.max(my.outseam, theirs.outseam);
    const W = tops ? Math.max(124, my.chest + 30, theirs.chest + 30, my.shoulder + my.sleeve * 1.5 + 4, theirs.shoulder + theirs.sleeve * 1.5 + 4) : Math.max(my.waist, theirs.waist) + 30;
    return `<svg viewBox="${-W / 2} -4 ${W} ${H + 8}" role="img" aria-label="${esc(item.product)}といつもの服を重ねた図"><path class="brand" d="${d1}"/><path class="mine" d="${d2}"/></svg><p class="key"><span>${esc(res.size.label)}サイズ</span><span>いつもの服</span></p>`;
  }

  // 測った服と同じ袖の商品を先に出す
  const itemsOf = b => b.items.filter(i => i.category === state.cat)
    .sort((x, y) => (y.sleeveType === form.sleeveType.value) - (x.sleeveType === form.sleeveType.value));
  function drawBrands() {
    const list = BRANDS.filter(b => itemsOf(b).length), mine = values();
    if (!list.some(b => b.id === state.brand)) state.brand = list[0].id;
    $("#brands").innerHTML = list.map(b => {
      const r = state.judged && SizeFit.judge(itemsOf(b)[0], mine);
      return `<button type="button" data-id="${b.id}" aria-pressed="${b.id === state.brand}"><span>${esc(b.name)}</span>${r ? `<b>${r.far ? "差が大きい" : esc(r.size.label)}</b>` : ""}</button>`;
    }).join("");
  }
  function drawResult() {
    const box = $("#result"); box.hidden = !state.judged; if (!state.judged) return;
    const b = BRANDS.find(x => x.id === state.brand), mine = values(), link = CFG.buyLinks[b.id];
    box.innerHTML = `<h2>${esc(b.name)}</h2>` + itemsOf(b).map(item => {
      const r = SizeFit.judge(item, mine); if (!r) return "";
      const main = r.parts[0], dir = main.diff > 0 ? "大きめ" : "小さめ";
      return `<div class="item"><h3>${esc(item.type)}「${esc(item.product)}」</h3>
        <p class="answer">${r.far ? "近いサイズがありません" : `${esc(r.size.label)}が近い目安<br>${r.fit}`}</p>
        ${r.far ? `<p class="warn">いちばん近い${esc(r.size.label)}でも、${main.label}がいつもの服より${Math.abs(main.diff)}cm${dir}です。</p>` : ""}
        ${overlay(item, r, mine)}
        <table><thead><tr><th>部位</th><th>${esc(r.size.label)}の実寸</th><th>いつもの服との差</th><th>フィット感</th></tr></thead><tbody>
        ${r.parts.map(p => `<tr><th>${p.label}</th><td>${p.brand ? p.brand + "cm" : "なし"}</td>` + (p.reason ? `<td colspan="2">${p.reason}</td>` : `<td>${p.diff > 0 ? "+" : ""}${p.diff}cm</td><td><b>${p.fit}</b></td>`) + "</tr>").join("")}
        </tbody></table>
        ${item.note ? `<p class="src">${esc(item.note)}</p>` : ""}
        <p class="src">この商品のサイズ表で比べた目安です。同じブランドでも商品ごとに寸法が違います。<br><a data-ev="source_click" href="${esc(item.sourceUrl)}" target="_blank" rel="noopener">サイズ表の出典（公式ページ）</a>　${item.checkedAt} 確認</p></div>`;
    }).join("") + (link && link.url
      ? `<a class="buy" data-ev="buy_click" href="${esc(link.url)}" target="_blank" rel="noopener${link.affiliate ? " sponsored" : ""}">${link.affiliate ? "【広告】" : ""}${esc(b.name)}の商品を見る</a>`
      : `<p class="buy off">購入先リンクは準備中です</p>`);
  }
  function drawAll() {
    $$("[data-cat]").forEach(x => x.setAttribute("aria-pressed", x.dataset.cat === state.cat));
    $$("[data-panel]").forEach(x => { x.hidden = x.dataset.panel !== state.cat; });
    drawGuide(); drawBrands(); drawResult();
  }

  $$("[data-cat]").forEach(x => x.onclick = () => { state.cat = x.dataset.cat; state.judged = false; $("#error").textContent = ""; save(); drawAll(); });
  form.addEventListener("input", () => { state.judged = false; save(); drawAll(); });
  form.addEventListener("submit", e => {
    e.preventDefault();
    const bad = validate();
    if (bad) { state.judged = false; drawAll(); const d = bad.closest("details"); if (d) d.open = true; bad.focus(); return; }
    state.judged = true; drawAll(); $("#result").focus({ preventScroll: true }); $("#result").scrollIntoView();
    track("size_judge", { brand: state.brand, category: state.cat });
  });
  $("#brands").onclick = e => {
    const x = e.target.closest("button"); if (!x) return;
    state.brand = x.dataset.id; save(); drawBrands(); drawResult();
    $(`#brands [data-id="${state.brand}"]`).focus({ preventScroll: true });
    if (state.judged) $("#result").scrollIntoView();
  };
  $("#result").onclick = e => { const a = e.target.closest("[data-ev]"); if (a) track(a.dataset.ev, { brand: state.brand, category: state.cat }); };
  $("#clear").onclick = () => { try { localStorage.removeItem(KEY); } catch (e) {} form.reset(); inputs.forEach(i => { i.value = ""; }); state.judged = false; validateReset(); drawAll(); };
  function validateReset() { $("#error").textContent = ""; inputs.forEach(i => i.removeAttribute("aria-invalid")); }

  restore(); drawAll();
})();
