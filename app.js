/* 游戏史生成器 —— 纯前端单页应用（无依赖）
 * 交互：下方游戏池（热门默认展示 + 搜索全部）→ 拖到上方年份行，池中图标不消失可反复拖；
 * 画布内图标可拖动换行/换位/换栏，点图标弹菜单；支持自动对齐、双栏、显示游戏名、导出 PNG。 */
(function () {
'use strict';

/* ================= 常量 ================= */
const STORE_KEY = 'gameHistoryMaker.v1';
const ICON = 84, RADIUS = 16, GAP_X = 10, GAP_Y = 16, MARGIN = 56, LABEL_GAP = 26, SECTION_GAP = 64;
const NAME_H = 26;
const LINE_GAP = 12;
const TITLE_SIZE = 118, LABEL_SIZE = 54, HEAD_SIZE = 40, NAME_SIZE = 15;
const TOP = 46;
const FONT_STACK = '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "Source Han Sans SC", "Hiragino Sans GB", sans-serif';
const FONT_TITLE = `700 ${TITLE_SIZE}px ${FONT_STACK}`;
const FONT_LABEL = `700 ${LABEL_SIZE}px ${FONT_STACK}`;
const FONT_HEAD = `700 ${HEAD_SIZE}px ${FONT_STACK}`;
const FONT_NAME = `600 ${NAME_SIZE}px ${FONT_STACK}`;
const LIBRARY = (window.GAME_LIBRARY || []).slice();
const LIB_BY_NAME = new Map(LIBRARY.map(g => [g.n, g]));
let extraLoaded = false, extraLoading = false;
function updatePoolPlaceholder() {
  const ps = document.getElementById('poolSearch');
  if (ps) ps.placeholder = `搜索全部 ${LIBRARY.length}${extraLoaded ? '' : '+'} 款游戏（IP 改编 / 女性向 / 冷门都在这）：星铁 / FGO / 鬼谷八荒…`;
}
/* 二次加载：完整库（冷门/更多单机等）在首次聚焦或输入搜索框时才加载 */
function loadExtraLibrary() {
  if (extraLoaded || extraLoading) return;
  extraLoading = true;
  const s = document.createElement('script');
  s.src = 'data/games-extra.js';
  s.setAttribute('data-extra', '1');
  s.onload = () => {
    extraLoading = false; extraLoaded = true;
    for (const g of (window.GAME_EXTRA || [])) {
      if (!LIB_BY_NAME.has(g.n)) { LIBRARY.push(g); LIB_BY_NAME.set(g.n, g); }
    }
    updatePoolPlaceholder();
    renderPool();
  };
  s.onerror = () => { extraLoading = false; };
  document.head.appendChild(s);
}
const HOT_NAMES = [
  '原神', '崩坏：星穹铁道', '崩坏3', '绝区零', '明日方舟', '明日方舟：终末地', '鸣潮', '重返未来：1999',
  '蔚蓝档案', '战双帕弥什', '尘白禁区', '少女前线2：追放', '闪耀！优俊少女', '坎公骑冠剑', '幻塔', '异环',
  '二重螺旋', '胜利女神：新的希望', '初音未来：缤纷舞台', 'BanG Dream! 少女乐团派对',
  '蛋仔派对', '元梦之星', '王者荣耀', '王者荣耀世界', '和平精英', '金铲铲之战', '英雄联盟手游', '三角洲行动',
  '暗区突围', '永劫无间', '逆水寒', '火影忍者', '第五人格', '猫和老鼠', '光·遇', '我的世界', '元气骑士', '战魂铭人',
  '重生细胞', '暖雪', '江南百景图', '无限暖暖', '恋与深空', '花亦山心之月', '哈利波特：魔法觉醒', '梦幻西游',
  '开心消消乐', '洛克王国：世界', '白银之城', '燕云十六声', '炉石传说', '卡拉彼丘', 'DOTA2', '云顶之弈',
  '黑神话：悟空', '艾尔登法环', '博德之门3', '赛博朋克2077', '荒野大镖客：救赎2', 'GTA5', 'CS2', '绝地求生',
  '守望先锋2', 'Apex英雄', '双人成行', '星露谷物语', '文明6', '只狼', '漫威争锋', '猛兽派对', '鹅鸭杀',
  '戴森球计划', '鬼谷八荒',
  '以闪亮之名', '食物语', '绝对演绎', '偶像梦幻祭2', '超自然行动组', '无尽冬日', '三国：谋定天下',
  '航海王：热血航线', '灌篮高手', '苏丹的游戏', '逃离鸭科夫', '光与影：33号远征队', '霍格沃茨之遗', '巫师3'
];
const HOT_SET = new Set(HOT_NAMES);

/* ================= 状态 ================= */
function defaultState() {
  const rows = [];
  for (let y = 2016; y <= 2026; y++) rows.push({ label: String(y), left: [], right: [] });
  return {
    title: '个人游戏史',
    dual: false,
    showNames: false,
    autoAlign: true,
    headers: ['一直在玩', '浅尝辄止 / 已弃坑'],
    maxPerLine: 10,
    catFilter: 'all',
    recentPool: [],
    rows,
  };
}
let state = defaultState();
let layoutState = null;
let scale = 1;

/* ================= 工具 ================= */
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const _mctx = document.createElement('canvas').getContext('2d');
function measure(text, font) { _mctx.font = font; return _mctx.measureText(text || '').width; }
function fitText(text, font, maxW) {
  _mctx.font = font;
  if (_mctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && _mctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}

let toastTimer = null;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  t.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.style.opacity = '0'; setTimeout(() => { t.hidden = true; }, 260); }, 1900);
}

function isItem(it) { return it && typeof it.name === 'string' && typeof it.icon === 'string' && it.icon.startsWith('data:image'); }

/* ================= 自动对齐算法 =================
 * - 每栏每行排满不留空
 * - 相邻年份都在玩的游戏保持同列
 * - 新游戏里「下一年还在玩」的优先填最左空列，其余按列表顺序填剩余空列
 */
function alignOrders(namesPerRow) {
  const result = [];
  let prev = null;
  for (let i = 0; i < namesPerRow.length; i++) {
    const names = namesPerRow[i];
    if (!names || names.length === 0) { result.push([]); prev = null; continue; }
    const occ = new Map();
    const keys = names.map(nm => { const c = occ.get(nm) || 0; occ.set(nm, c + 1); return nm + '\u0000' + c; });
    const nxtNames = namesPerRow[i + 1] || [];
    const nxtOcc = new Map();
    const nxt = new Set(nxtNames.map(nm => { const c = nxtOcc.get(nm) || 0; nxtOcc.set(nm, c + 1); return nm + '\u0000' + c; }));
    const n = keys.length;
    const cols = {};
    keys.forEach(k => { if (prev && Object.prototype.hasOwnProperty.call(prev, k) && prev[k] < n) cols[k] = prev[k]; });
    const used = new Set(Object.values(cols));
    const free = [];
    for (let c = 0; c < n; c++) if (!used.has(c)) free.push(c);
    const newKeys = keys.filter(k => !(k in cols));
    const pri = newKeys.filter(k => nxt.has(k));
    const rest = newKeys.filter(k => !nxt.has(k));
    [...pri, ...rest].forEach((k, j) => { cols[k] = free[j]; });
    const order = keys.map((k, idx) => ({ idx, col: cols[k] })).sort((a, b) => a.col - b.col).map(x => x.idx);
    result.push(order);
    prev = cols;
  }
  return result;
}

/* ================= 排版模型（DOM 预览与 PNG 导出共用） ================= */
function computeLayout(st) {
  const rows = st.rows;
  const dual = st.dual;
  const N = Math.max(1, Math.min(30, parseInt(st.maxPerLine, 10) || 10));

  const namesL = rows.map(r => r.left.map(i => i.name));
  const orderL = st.autoAlign ? alignOrders(namesL) : namesL.map(a => a.map((_, j) => j));
  const viewL = rows.map((r, i) => orderL[i].map(j => ({ item: r.left[j], oi: j })));

  let viewR = rows.map(() => []);
  if (dual) {
    const namesR = rows.map(r => r.right.map(i => i.name));
    const orderR = st.autoAlign ? alignOrders(namesR) : namesR.map(a => a.map((_, j) => j));
    viewR = rows.map((r, i) => orderR[i].map(j => ({ item: r.right[j], oi: j })));
  }

  const labelW = Math.max(30, ...rows.map(r => measure(r.label || '', FONT_LABEL)));
  const maxLenL = Math.max(0, ...viewL.map(a => a.length));
  const maxLenR = dual ? Math.max(0, ...viewR.map(a => a.length)) : 0;
  const colsL = Math.min(N, maxLenL);
  const colsR = Math.min(N, maxLenR);
  const wL = colsL > 0 ? colsL * ICON + (colsL - 1) * GAP_X : 0;
  const wR = colsR > 0 ? colsR * ICON + (colsR - 1) * GAP_X : 0;
  const headLw = dual ? Math.ceil(measure(st.headers[0] || '', FONT_HEAD)) : 0;
  const headRw = dual ? Math.ceil(measure(st.headers[1] || '', FONT_HEAD)) : 0;
  const effWL = dual ? Math.max(wL, headLw) : wL;
  const effWR = dual ? Math.max(wR, headRw) : wR;
  const xLabel = MARGIN;
  const xL = Math.round(MARGIN + labelW + LABEL_GAP);
  const xR = dual ? xL + effWL + SECTION_GAP : 0;
  let W = Math.ceil(MARGIN * 2 + labelW + LABEL_GAP + (dual ? effWL + SECTION_GAP + effWR : wL));
  W = Math.max(W, 720);

  const titleH = Math.round(TITLE_SIZE * 1.02) + 34;
  const headerH = dual ? 54 : 0;
  const nameH = st.showNames ? NAME_H : 0;
  const lineH = ICON + nameH + LINE_GAP;
  const rowsTop = TOP + titleH + headerH;

  // 每行块：按每行最多 N 个图标折行，块高随行数增长
  const rowTops = [], rowBlocks = [];
  let yy = rowsTop;
  for (let i = 0; i < rows.length; i++) {
    const linesL = Math.ceil(viewL[i].length / N);
    const linesR = dual ? Math.ceil(viewR[i].length / N) : 0;
    const lines = Math.max(1, linesL, linesR);
    const block = lines * (ICON + nameH) + (lines - 1) * LINE_GAP;
    rowTops.push(yy);
    rowBlocks.push(block);
    yy += block + GAP_Y;
  }
  const rowsH = rows.length ? (yy - GAP_Y - rowsTop) : 0;
  const H = rowsTop + rowsH + MARGIN;

  const ops = [];
  const tw = measure(st.title || '', FONT_TITLE);
  ops.push({ type: 'title', text: st.title || '', x: Math.round((W - tw) / 2), y: TOP });

  if (dual) {
    ops.push({ type: 'head', cls: 'l', text: st.headers[0] || '', x: xL, y: TOP + titleH, color: '#111' });
    ops.push({ type: 'head', cls: 'r', text: st.headers[1] || '', x: xR, y: TOP + titleH, color: '#6e6e6e' });
    ops.push({ type: 'divider', x: Math.round(xR - SECTION_GAP / 2), y1: rowsTop - 10, y2: rowsTop + rowsH + 8 });
  }

  for (let i = 0; i < rows.length; i++) {
    const top = rowTops[i];
    ops.push({ type: 'label', text: rows[i].label || '', x: xLabel, cy: top + ICON / 2 });
    const sides = dual ? [['left', viewL[i], xL], ['right', viewR[i], xR]] : [['left', viewL[i], xL]];
    for (const [side, arr, secX] of sides) {
      arr.forEach((v, j) => {
        const line = Math.floor(j / N);
        const col = j % N;
        const x = secX + col * (ICON + GAP_X);
        const y = top + line * (ICON + nameH + LINE_GAP);
        ops.push({ type: 'tile', x, y, row: i, side, di: j, oi: v.oi, item: v.item });
        if (st.showNames) {
          const t = fitText(v.item.name || '', FONT_NAME, ICON + 14);
          ops.push({ type: 'name', text: t, cx: x + ICON / 2, x: x - 7, y: y + ICON + 4, w: ICON + 14 });
        }
      });
    }
  }

  return {
    W, H, ops,
    geom: { xLabel, xL, xR, wL, wR, rowsTop, rowsH, dual, colsL, colsR, titleH, headerH, nameH, N, lineH, rowTops, rowBlocks },
    view: rows.map((r, i) => ({ label: r.label, left: viewL[i], right: viewR[i] })),
  };
}

/* ================= 预览渲染 ================= */
function mkDiv(cls, css) {
  const d = document.createElement('div');
  if (cls) d.className = cls;
  if (css) Object.assign(d.style, css);
  return d;
}

function renderPreview() {
  const preview = $('#preview');
  const L = computeLayout(state);
  layoutState = L;
  preview.style.width = L.W + 'px';
  preview.style.height = L.H + 'px';
  preview.innerHTML = '';
  let tiles = 0;

  for (const op of L.ops) {
    if (op.type === 'title') {
      const d = mkDiv('p-title', { left: op.x + 'px', top: op.y + 'px', fontSize: TITLE_SIZE + 'px' });
      d.textContent = op.text;
      d.contentEditable = 'true';
      d.spellcheck = false;
      d.title = '点一下可以直接修改标题';
      d.addEventListener('input', () => {
        state.title = d.textContent.replace(/[\r\n]+/g, ' ').slice(0, 30);
        const inp = $('#inpTitle');
        if (inp && inp.value !== state.title) inp.value = state.title;
        saveDebounced();
      });
      d.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); d.blur(); } });
      d.addEventListener('blur', () => { renderPreview(); });
      d.addEventListener('click', e => e.stopPropagation());
      preview.appendChild(d);
    } else if (op.type === 'label') {
      const d = mkDiv('p-label', { left: op.x + 'px', top: op.cy + 'px', fontSize: LABEL_SIZE + 'px', transform: 'translateY(-50%)' });
      d.textContent = op.text;
      preview.appendChild(d);
    } else if (op.type === 'head') {
      const d = mkDiv('p-head ' + op.cls, { left: op.x + 'px', top: op.y + 'px', fontSize: HEAD_SIZE + 'px', color: op.color });
      d.textContent = op.text;
      preview.appendChild(d);
    } else if (op.type === 'divider') {
      preview.appendChild(mkDiv('p-divider', { left: op.x + 'px', top: op.y1 + 'px', height: (op.y2 - op.y1) + 'px' }));
    } else if (op.type === 'tile') {
      tiles++;
      const t = mkDiv('tile', { left: op.x + 'px', top: op.y + 'px', width: ICON + 'px', height: ICON + 'px' });
      t.draggable = true;
      t.dataset.row = op.row; t.dataset.side = op.side; t.dataset.di = op.di; t.dataset.oi = op.oi;
      const img = document.createElement('img');
      img.src = op.item.icon; img.alt = op.item.name || ''; img.draggable = false;
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'tile-del'; del.textContent = '×'; del.title = '删除';
      t.append(img, del);
      preview.appendChild(t);
    } else if (op.type === 'name') {
      const d = mkDiv('p-name', { left: op.x + 'px', top: op.y + 'px', width: op.w + 'px', fontSize: NAME_SIZE + 'px' });
      d.textContent = op.text;
      preview.appendChild(d);
    }
  }

  $('#emptyHint').hidden = tiles > 0;
  fitStage(L);
}

function fitStage(L) {
  const stage = $('#stage');
  const avail = Math.max(240, stage.clientWidth - 48);
  scale = Math.min(1, avail / L.W);
  const z = $('#zoomer');
  z.style.width = Math.round(L.W * scale) + 'px';
  z.style.height = Math.round(L.H * scale) + 'px';
  $('#preview').style.transform = `scale(${scale})`;
}

/* ================= 年份限制 & 增删改 ================= */
function rowYear(label) {
  const m = /(19|20)\d{2}/.exec(String(label || ''));
  return m ? +m[0] : null;
}
function releaseYearOf(item) {
  if (!item || item.custom) return null;
  const hit = LIB_BY_NAME.get(item.name);
  if (hit) {
    const v = hit.ye || hit.y;
    if (v) return v;
  }
  if (typeof item.ye === 'number' && item.ye > 0) return item.ye;
  if (typeof item.y === 'number' && item.y > 0) return item.y;
  return null;
}
function yearBlocked(item, rowIdx) {
  const y = releaseYearOf(item);
  const ry = rowYear(state.rows[rowIdx] && state.rows[rowIdx].label);
  if (y && ry && ry < y) return { y, ry };
  return null;
}
/* 同一行同一栏（左/右）内不允许同名游戏重复出现（跨栏允许） */
function sameNameIn(rowIdx, side, name, exceptOi) {
  const arr = (state.rows[rowIdx] && state.rows[rowIdx][side]) || [];
  for (let i = 0; i < arr.length; i++) {
    if (i === exceptOi) continue;
    if (arr[i].name === name) return true;
  }
  return false;
}
function sideLabel(side) {
  if (!state.dual) return '';
  return side === 'left' ? ' · 左栏' : ' · 右栏';
}

function afterMutation() {
  renderPreview();
  saveDebounced();
}

/* 把游戏加进某一行（来自游戏池或自定义图标；pos 为画布显示位置，null 追加末尾） */
function addPoolItemAt(item, rowIdx, side, pos) {
  const blocked = yearBlocked(item, rowIdx);
  if (blocked) {
    toast(`「${item.name}」最早 ${blocked.y} 年上线，不能加到 ${blocked.ry} 年`);
    return false;
  }
  const row = state.rows[rowIdx];
  if (!row) return false;
  if (sameNameIn(rowIdx, side, item.name)) {
    toast(`「${item.name}」已经在 ${row.label || '该行'}${sideLabel(side)} 里了，同一栏不能重复加`);
    return false;
  }
  const disp = (layoutState && layoutState.view[rowIdx] && layoutState.view[rowIdx][side]) || [];
  let insertAt;
  if (pos == null || pos >= disp.length) insertAt = row[side].length;
  else insertAt = disp[Math.max(0, pos)].oi;
  const entry = { name: item.name, icon: item.icon };
  if (item.y) entry.y = item.y;
  if (item.ye) entry.ye = item.ye;
  if (item.custom) entry.custom = true;
  row[side].splice(insertAt, 0, entry);
  if (!item.custom && LIB_BY_NAME.has(item.name) && !HOT_SET.has(item.name)) {
    state.recentPool = [item.name, ...(state.recentPool || []).filter(n => n !== item.name)].slice(0, 30);
    renderPool();
  }
  afterMutation();
  const rowName = row.label || '该行';
  toast(`已添加「${item.name}」→ ${rowName}${state.dual ? (side === 'left' ? ' · 左栏' : ' · 右栏') : ''}（游戏池里的图标还在，可继续拖）`);
  return true;
}

function removeItem(row, side, oi) {
  state.rows[row][side].splice(oi, 1);
  afterMutation();
}

function moveSide(row, side, oi) {
  const other = side === 'left' ? 'right' : 'left';
  const nm = state.rows[row][side][oi].name;
  if (sameNameIn(row, other, nm)) {
    toast(`「${nm}」已经在 ${state.rows[row].label || '该行'}${sideLabel(other)} 里了，不能重复`);
    return;
  }
  const item = state.rows[row][side].splice(oi, 1)[0];
  state.rows[row][other].push(item);
  afterMutation();
}

function movePos(row, side, di, delta) {
  const arr = layoutState.view[row][side].map(v => v.item);
  const j = di + delta;
  if (j < 0 || j >= arr.length) return;
  [arr[di], arr[j]] = [arr[j], arr[di]];
  state.rows[row][side] = arr;
  afterMutation();
}

/* ================= 游戏池（底部） ================= */
function renderPool() {
  const grid = $('#poolGrid');
  const info = $('#poolInfo');
  const q = $('#poolSearch').value.trim().toLowerCase();
  if (q) loadExtraLibrary();
  const cat = state.catFilter || 'all';
  const inCat = (g) => cat === 'all' || (Array.isArray(g.c) && g.c.includes(cat));
  const catTag = cat === 'all' ? '' : ` · ${cat}`;
  let list;
  if (!q) {
    const recentAll = (state.recentPool || []).map(n => LIB_BY_NAME.get(n)).filter(Boolean);
    const recent = recentAll.filter(g => inCat(g));
    const seen = new Set(recent.map(g => g.n));
    const hot = HOT_NAMES.filter(n => !seen.has(n)).map(n => LIB_BY_NAME.get(n)).filter(g => g && inCat(g));
    list = [...recent, ...hot];
    info.textContent = `热门${catTag} ${hot.length} 款` + (recent.length ? ` + 最近搜过 ${recent.length} 款` : '') + ` · 拖到上面年份，或点图标选年份`;
  } else {
    const tokens = q.split(/\s+/).filter(Boolean);
    list = LIBRARY.filter(g => {
      if (!inCat(g)) return false;
      const hay = (g.n + ' ' + (g.a || '')).toLowerCase();
      return tokens.every(t => hay.includes(t));
    });
    info.textContent = `找到 ${list.length} 款${catTag} / 全库 ${LIBRARY.length} 款`;
  }
  grid.innerHTML = '';
  if (!list.length) {
    let msg;
    if (q) {
      msg = cat !== 'all'
        ? `在「${cat}」分类下没找到「${esc($('#poolSearch').value.trim())}」，可以切到「全部」再搜`
        : `没找到「${esc($('#poolSearch').value.trim())}」——可以到左侧「自定义导入 icon」上传图片或贴图片链接`;
    } else {
      msg = `「${cat}」分类下暂时没有游戏`;
    }
    grid.innerHTML = `<div class="resnote">${msg}</div>`;
    return;
  }
  for (const g of list) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pool-item';
    b.draggable = true;
    b.dataset.name = g.n;
    b.title = g.n + (g.y ? `（${g.ye && g.ye < g.y ? `${g.ye} 年海外服上线，国服 ${g.y} 年` : `${g.y} 年上线`}）` : '');
    const img = document.createElement('img');
    img.src = g.i; img.alt = ''; img.draggable = false;
    const sp = document.createElement('span');
    sp.className = 'pn'; sp.textContent = g.n;
    b.append(img, sp);
    grid.appendChild(b);
  }
}

/* ================= 浮动菜单 ================= */
function hideTileMenu() { $('#tileMenu').hidden = true; }

function placeMenu(anchorEl, estW, estH) {
  const menu = $('#tileMenu');
  menu.hidden = false;
  const r = anchorEl.getBoundingClientRect();
  const mw = menu.offsetWidth || estW || 150;
  const mh = menu.offsetHeight || estH || 200;
  const mx = Math.min(window.innerWidth - mw - 8, Math.max(8, r.left));
  let my = r.top - mh - 6;
  if (my < 8) my = Math.min(window.innerHeight - mh - 8, r.bottom + 6);
  menu.style.left = Math.max(8, mx) + 'px';
  menu.style.top = Math.max(8, my) + 'px';
}

/* 画布内图标菜单 */
function openTileMenu(tileEl) {
  const row = +tileEl.dataset.row, side = tileEl.dataset.side, oi = +tileEl.dataset.oi, di = +tileEl.dataset.di;
  const view = layoutState.view[row][side];
  const item = view[di].item;
  const menu = $('#tileMenu');
  menu.innerHTML = '';
  const ttl = mkDiv('mtitle');
  ttl.textContent = item.name || '未命名';
  menu.appendChild(ttl);
  const mk = (label, fn, cls, disabled) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mi' + (cls ? ' ' + cls : '');
    b.textContent = label;
    if (disabled) b.disabled = true;
    b.addEventListener('click', ev => { ev.stopPropagation(); hideTileMenu(); fn(); });
    menu.appendChild(b);
    return b;
  };
  if (!state.autoAlign) {
    mk('← 前移一位', () => movePos(row, side, di, -1), '', di <= 0);
    mk('→ 后移一位', () => movePos(row, side, di, +1), '', di >= view.length - 1);
  }
  if (state.dual) {
    const other = side === 'left' ? 'right' : 'left';
    mk(other === 'left' ? '← 移到左栏' : '移到右栏 →', () => moveSide(row, side, oi));
  }
  mk('移到其他行…', () => openMoveMenu(item, row, side, oi, tileEl));
  mk('删除', () => removeItem(row, side, oi), 'danger');
  placeMenu(tileEl, 140, 170);
}

/* 画布图标 → 选择目标行的菜单（触屏无拖拽时的移动方案） */
function openMoveMenu(item, fromRow, fromSide, fromOi, anchorEl) {
  const menu = $('#tileMenu');
  menu.innerHTML = '';
  let pickSide = fromSide;
  const ttl = mkDiv('mtitle');
  ttl.textContent = '移动「' + (item.name || '未命名') + '」到…';
  menu.appendChild(ttl);
  const drawBody = () => {
    [...menu.querySelectorAll('.mi, .mtabs')].forEach(n => n.remove());
    if (state.dual) {
      const tabs = mkDiv('mtabs');
      [['left', state.headers[0] || '左栏'], ['right', state.headers[1] || '右栏']].forEach(([sd, label]) => {
        const tb = document.createElement('button');
        tb.type = 'button';
        tb.className = pickSide === sd ? 'on' : '';
        tb.textContent = label;
        tb.addEventListener('click', ev => { ev.stopPropagation(); pickSide = sd; drawBody(); });
        tabs.appendChild(tb);
      });
      menu.appendChild(tabs);
    }
    state.rows.forEach((r, i) => {
      const blocked = yearBlocked(item, i);
      const isCur = (i === fromRow && pickSide === fromSide);
      const dup = !isCur && sameNameIn(i, pickSide, item.name);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mi';
      b.textContent = `${r.label || '（未命名）'}` + (blocked ? ` · 最早 ${blocked.y} 年上线，不可选` : (isCur ? ' · 当前' : (dup ? ' · 已有' : '')));
      if (blocked || isCur || dup) b.disabled = true;
      b.addEventListener('click', ev => {
        ev.stopPropagation();
        hideTileMenu();
        moveItemToRow(fromRow, fromSide, fromOi, i, state.dual ? pickSide : 'left');
      });
      menu.appendChild(b);
    });
  };
  drawBody();
  placeMenu(anchorEl, 170, 260);
}

function moveItemToRow(fromRow, fromSide, fromOi, toRow, toSide) {
  if (fromRow === toRow && fromSide === toSide) return;
  const nm = state.rows[fromRow][fromSide][fromOi].name;
  if (sameNameIn(toRow, toSide, nm)) {
    toast(`「${nm}」已经在 ${state.rows[toRow].label || '目标行'}${sideLabel(toSide)} 里了，不能重复`);
    return;
  }
  const item = state.rows[fromRow][fromSide].splice(fromOi, 1)[0];
  state.rows[toRow][toSide].push(item);
  afterMutation();
  toast(`已移到 ${state.rows[toRow].label || '该行'}${sideLabel(toSide)}`);
}

/* 游戏池图标点击 → 选择年份的菜单 */
let poolPickSide = 'left';
function openPoolMenu(item, anchorEl) {
  const menu = $('#tileMenu');
  menu.innerHTML = '';
  poolPickSide = 'left';
  const ttl = mkDiv('mtitle');
  const iy = releaseYearOf(item);
  ttl.textContent = (item.name || '未命名') + (iy ? ` · ${iy} 年上线` + (item.y && iy < item.y ? `（国服 ${item.y}）` : '') : '');
  menu.appendChild(ttl);
  const drawBody = () => {
    [...menu.querySelectorAll('.mi, .mtabs')].forEach(n => n.remove());
    if (state.dual) {
      const tabs = mkDiv('mtabs');
      [['left', state.headers[0] || '左栏'], ['right', state.headers[1] || '右栏']].forEach(([sd, label]) => {
        const tb = document.createElement('button');
        tb.type = 'button';
        tb.className = poolPickSide === sd ? 'on' : '';
        tb.textContent = label;
        tb.addEventListener('click', ev => { ev.stopPropagation(); poolPickSide = sd; drawBody(); });
        tabs.appendChild(tb);
      });
      menu.appendChild(tabs);
    }
    const curSide = state.dual ? poolPickSide : 'left';
    state.rows.forEach((r, i) => {
      const blocked = yearBlocked(item, i);
      const dup = sameNameIn(i, curSide, item.name);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mi';
      b.textContent = `${r.label || '（未命名）'}` + (blocked ? ` · 最早 ${blocked.y} 年上线，不可选` : (dup ? ' · 已添加' : ''));
      if (blocked) {
        b.disabled = true;
        b.title = `${item.name} ${blocked.y} 年才上线，不能加到 ${blocked.ry} 年`;
      } else if (dup) {
        b.disabled = true;
        b.title = `${item.name} 已在该行${sideLabel(curSide)}`;
      }
      b.addEventListener('click', ev => {
        ev.stopPropagation();
        hideTileMenu();
        addPoolItemAt(item, i, state.dual ? poolPickSide : 'left', null);
      });
      menu.appendChild(b);
    });
  };
  drawBody();
  placeMenu(anchorEl, 160, 240);
}

/* ================= 画布内拖拽 ================= */
let dragSrc = null; // {kind:'board', row, side, di, oi} | {kind:'pool', name, icon, y}

function computeDrop(e) {
  if (!layoutState) return null;
  const rect = $('#preview').getBoundingClientRect();
  const g = layoutState.geom;
  const x = (e.clientX - rect.left) / scale;
  const y = (e.clientY - rect.top) / scale;
  let i = 0;
  for (let k = 0; k < state.rows.length; k++) {
    if (y < g.rowTops[k] + g.rowBlocks[k] + GAP_Y / 2) { i = k; break; }
    i = k;
  }
  let side = 'left';
  if (state.dual) side = x >= (g.xR - SECTION_GAP / 2) ? 'right' : 'left';
  const secX = side === 'left' ? g.xL : g.xR;
  const N = g.N, n = layoutState.view[i][side].length;
  const lines = Math.max(1, Math.ceil(n / N));
  let line = Math.floor((y - g.rowTops[i] + GAP_Y / 2) / g.lineH);
  line = Math.max(0, Math.min(lines - 1, line));
  let col = Math.round((x - secX) / (ICON + GAP_X));
  col = Math.max(0, Math.min(N, col));
  let p = line * N + col;
  p = Math.max(0, Math.min(n, p));
  return { row: i, side, p };
}

function showIndicator(pos) {
  const ind = $('#insertIndicator');
  const g = layoutState.geom;
  const secX = pos.side === 'left' ? g.xL : g.xR;
  const line = Math.floor(pos.p / g.N), col = pos.p % g.N;
  const ix = secX + col * (ICON + GAP_X) - GAP_X / 2 - 1;
  const iy = g.rowTops[pos.row] + line * g.lineH;
  ind.style.left = Math.round(ix * scale) + 'px';
  ind.style.top = Math.round((iy + 2) * scale) + 'px';
  ind.style.height = Math.round((ICON - 4) * scale) + 'px';
  ind.hidden = false;
}

function applyDrop(src, tgt) {
  const movedItem = layoutState.view[src.row][src.side][src.di].item;
  const blocked = yearBlocked(movedItem, tgt.row);
  if (blocked) {
    toast(`「${movedItem.name}」最早 ${blocked.y} 年上线，不能移到 ${blocked.ry} 年`);
    return;
  }
  const samePlace = src.row === tgt.row && src.side === tgt.side;
  if (sameNameIn(tgt.row, tgt.side, movedItem.name, samePlace ? src.oi : undefined)) {
    toast(`「${movedItem.name}」已经在 ${state.rows[tgt.row].label || '目标行'}${sideLabel(tgt.side)} 里了，不能重复`);
    return;
  }
  if (samePlace) {
    const arr = layoutState.view[src.row][src.side].map(v => v.item);
    arr.splice(src.di, 1);
    let p = tgt.p;
    if (src.di < p) p--;
    p = Math.max(0, Math.min(arr.length, p));
    arr.splice(p, 0, movedItem);
    state.rows[src.row][src.side] = arr;
  } else {
    state.rows[src.row][src.side].splice(src.oi, 1);
    const arrT = state.rows[tgt.row][tgt.side];
    const dispT = layoutState.view[tgt.row][tgt.side];
    const insertAt = tgt.p >= dispT.length ? arrT.length : dispT[tgt.p].oi;
    arrT.splice(insertAt, 0, movedItem);
  }
  afterMutation();
}

/* ================= 侧栏：行管理 ================= */
function buildRowList() {
  const box = $('#rowList');
  box.innerHTML = '';
  state.rows.forEach((r, i) => {
    const div = document.createElement('div');
    div.className = 'rowitem';
    div.innerHTML = `<input class="rowlabel" data-i="${i}" maxlength="8" placeholder="年份 / 学段">
      <button type="button" data-act="up" data-i="${i}" title="上移">↑</button>
      <button type="button" data-act="down" data-i="${i}" title="下移">↓</button>
      <button type="button" class="del" data-act="del" data-i="${i}" title="删除这一行">✕</button>`;
    div.querySelector('input').value = r.label;
    box.appendChild(div);
  });
}

function nextRowLabel() {
  const last = state.rows.length ? state.rows[state.rows.length - 1].label.trim() : '';
  if (/^\d+$/.test(last)) return String(+last + 1);
  return '新行';
}

/* ================= 自定义 icon 导入 ================= */
function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(new Error('读取失败'));
    fr.readAsDataURL(file);
  });
}

function normalizeImage(src) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 192;
      const ctx = c.getContext('2d');
      const s = Math.min(im.naturalWidth, im.naturalHeight);
      ctx.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 192, 192);
      let out = c.toDataURL('image/webp', 0.85);
      if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/png');
      resolve(out);
    };
    im.onerror = () => reject(new Error('图片加载失败'));
    im.src = src;
  });
}

async function fetchAsDataURL(url) {
  const blobToDataURL = (b) => new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(new Error('读取失败'));
    fr.readAsDataURL(b);
  });
  try {
    const r = await fetch(url, { mode: 'cors' });
    if (!r.ok) throw new Error('http ' + r.status);
    return await blobToDataURL(await r.blob());
  } catch (e) {
    const stripped = url.replace(/^https?:\/\//i, '');
    const r2 = await fetch('https://images.weserv.nl/?url=' + encodeURIComponent(stripped));
    if (!r2.ok) throw new Error('获取失败');
    return await blobToDataURL(await r2.blob());
  }
}

/* ================= 持久化 ================= */
let saveTimer = null;
function saveDebounced() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 250);
}
function saveNow() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (e) {
    /* 存储超限时静默失败：用户仍可导出配置 */
  }
}
function cleanItem(it) {
  const o = { name: String(it.name), icon: it.icon };
  if (typeof it.y === 'number' && it.y > 0) o.y = it.y;
  if (typeof it.ye === 'number' && it.ye > 0) o.ye = it.ye;
  if (it.custom) o.custom = true;
  return o;
}
function normalizeState(s) {
  const d = defaultState();
  if (!s || typeof s !== 'object') return null;
  const dedupe = (arr) => {
    const seen = new Set();
    return arr.filter(it => { if (seen.has(it.name)) return false; seen.add(it.name); return true; });
  };
  const rows = (Array.isArray(s.rows) ? s.rows : d.rows).map(r => ({
    label: String((r && r.label) ?? ''),
    left: dedupe(((r && r.left) || []).filter(isItem).map(cleanItem)),
    right: dedupe(((r && r.right) || []).filter(isItem).map(cleanItem)),
  }));
  const headers = [d.headers[0], d.headers[1]];
  if (Array.isArray(s.headers)) {
    if (typeof s.headers[0] === 'string') headers[0] = s.headers[0];
    if (typeof s.headers[1] === 'string') headers[1] = s.headers[1];
  }
  const mpl = parseInt(s.maxPerLine, 10);
  const recentPool = Array.isArray(s.recentPool)
    ? [...new Set(s.recentPool.filter(n => typeof n === 'string'))].slice(0, 30) : [];
  return {
    title: typeof s.title === 'string' ? s.title : d.title,
    dual: !!s.dual,
    showNames: !!s.showNames,
    autoAlign: s.autoAlign !== false,
    headers,
    maxPerLine: (mpl >= 3 && mpl <= 30) ? mpl : d.maxPerLine,
    catFilter: ['all', '二游', '竞技', '单机'].includes(s.catFilter) ? s.catFilter : 'all',
    recentPool,
    rows: rows.length ? rows : d.rows,
  };
}
function loadStored() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    return normalizeState(JSON.parse(raw));
  } catch (e) { return null; }
}

/* ================= PNG 导出 ================= */
const imgCache = new Map();
function loadImg(src) {
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('图标加载失败'));
    im.src = src;
  });
  imgCache.set(src, p);
  return p;
}

function rrPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* 保存文件：桌面 Chromium 支持“另存为”自选路径；否则回退为浏览器默认下载 */
function isMobileLike() {
  try {
    if (/Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(navigator.userAgent)) return true;
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches) return true;
  } catch (e) { /* ignore */ }
  return false;
}

async function saveBlob(blob, fname) {
  if (!isMobileLike() && typeof window.showSaveFilePicker === 'function') {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: fname,
        types: [{ description: 'PNG 图片', accept: { 'image/png': ['.png'] } }],
      });
      const w = await handle.createWritable();
      await w.write(blob);
      await w.close();
      return 'picker';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancel';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fname;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return 'download';
}

async function exportPNG() {
  const btn = $('#btnExport');
  btn.disabled = true;
  try {
    const L = computeLayout(state);
    const srcs = new Set();
    L.ops.forEach(op => { if (op.type === 'tile') srcs.add(op.item.icon); });
    const imgMap = new Map();
    await Promise.all([...srcs].map(async s => { imgMap.set(s, await loadImg(s)); }));

    const S = 2;
    const c = document.createElement('canvas');
    c.width = L.W * S;
    c.height = L.H * S;
    const ctx = c.getContext('2d');
    ctx.scale(S, S);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, L.W, L.H);

    for (const op of L.ops) {
      if (op.type === 'title') {
        ctx.font = FONT_TITLE;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#cbcbcb'; ctx.fillStyle = '#cbcbcb';
        ctx.strokeText(op.text, op.x + 4, op.y + 5);
        ctx.fillText(op.text, op.x + 4, op.y + 5);
        ctx.strokeStyle = '#111'; ctx.fillStyle = '#111';
        ctx.strokeText(op.text, op.x, op.y);
        ctx.fillText(op.text, op.x, op.y);
      } else if (op.type === 'label') {
        ctx.font = FONT_LABEL;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#111';
        ctx.fillText(op.text, op.x, op.cy);
      } else if (op.type === 'head') {
        ctx.font = FONT_HEAD;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = op.color;
        ctx.fillText(op.text, op.x, op.y);
      } else if (op.type === 'divider') {
        ctx.fillStyle = '#e1e1e1';
        ctx.fillRect(op.x - 1, op.y1, 2, op.y2 - op.y1);
      } else if (op.type === 'tile') {
        const im = imgMap.get(op.item.icon);
        ctx.save();
        rrPath(ctx, op.x, op.y, ICON, ICON, RADIUS);
        ctx.clip();
        ctx.drawImage(im, op.x, op.y, ICON, ICON);
        ctx.restore();
      } else if (op.type === 'name') {
        ctx.font = FONT_NAME;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#333';
        ctx.fillText(op.text, op.cx, op.y);
      }
    }

    const blob = await new Promise(res => c.toBlob(res, 'image/png'));
    if (!blob) throw new Error('生成图片失败');
    const fname = ((state.title || '个人游戏史').replace(/[\\/:*?"<>|]/g, '').trim() || '个人游戏史') + '.png';
    const how = await saveBlob(blob, fname);
    if (how === 'picker') toast('已保存 PNG');
    else if (how === 'cancel') toast('已取消导出');
    else toast('已导出 PNG（保存在浏览器默认下载目录）');
  } catch (err) {
    console.error(err);
    toast('导出失败：' + (err && err.message ? err.message : err));
  } finally {
    btn.disabled = false;
  }
}

/* ================= 配置导入导出 ================= */
function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ================= 控件同步 ================= */
function syncControls() {
  $('#inpTitle').value = state.title;
  $('#chkNames').checked = state.showNames;
  $('#chkAuto').checked = state.autoAlign;
  document.querySelectorAll('#modeSeg button').forEach(b => b.classList.toggle('on', (b.dataset.mode === 'dual') === state.dual));
  $('#dualOpts').hidden = !state.dual;
  document.body.classList.toggle('mode-single', !state.dual);
  $('#inpHdrL').value = state.headers[0];
  $('#inpHdrR').value = state.headers[1];
  $('#inpMaxPerLine').value = state.maxPerLine || 10;
  document.querySelectorAll('#poolCats button').forEach(b => b.classList.toggle('on', (b.dataset.cat || 'all') === (state.catFilter || 'all')));
}

const CAT_TITLES = { all: '个人游戏史', '二游': '二游赤史', '竞技': '竞技赤史', '单机': '单机赤史' };
const AUTO_TITLES = new Set(Object.values(CAT_TITLES));
function setCatFilter(cat) {
  if (!Object.prototype.hasOwnProperty.call(CAT_TITLES, cat)) cat = 'all';
  state.catFilter = cat;
  if (AUTO_TITLES.has(state.title)) state.title = CAT_TITLES[cat];
  syncControls();
  renderPreview();
  renderPool();
  saveDebounced();
}

/* ================= 事件绑定 ================= */
function bind() {
  const preview = $('#preview');
  const indicator = $('#insertIndicator');
  const poolGrid = $('#poolGrid');

  /* 基础控件 */
  $('#inpTitle').addEventListener('input', e => { state.title = e.target.value; renderPreview(); saveDebounced(); });
  $('#chkNames').addEventListener('change', e => { state.showNames = e.target.checked; afterMutation(); });
  $('#chkAuto').addEventListener('change', e => { state.autoAlign = e.target.checked; afterMutation(); });
  $('#modeSeg').addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]');
    if (!b) return;
    state.dual = b.dataset.mode === 'dual';
    syncControls();
    afterMutation();
  });
  $('#inpHdrL').addEventListener('input', e => { state.headers[0] = e.target.value; renderPreview(); saveDebounced(); });
  $('#inpHdrR').addEventListener('input', e => { state.headers[1] = e.target.value; renderPreview(); saveDebounced(); });
  $('#inpMaxPerLine').addEventListener('input', e => {
    let v = parseInt(e.target.value, 10);
    if (!(v >= 3) || isNaN(v)) v = 10;
    if (v > 30) v = 30;
    state.maxPerLine = v;
    renderPreview();
    saveDebounced();
  });
  $('#inpMaxPerLine').addEventListener('change', e => { e.target.value = state.maxPerLine || 10; });

  /* 行管理 */
  const rowList = $('#rowList');
  rowList.addEventListener('input', e => {
    const inp = e.target.closest('.rowlabel');
    if (!inp) return;
    state.rows[+inp.dataset.i].label = inp.value;
    renderPreview();
    saveDebounced();
  });
  rowList.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const i = +b.dataset.i;
    const act = b.dataset.act;
    if (act === 'del') {
      state.rows.splice(i, 1);
      buildRowList(); renderPreview(); saveDebounced();
      return;
    }
    if (act === 'up' && i > 0) {
      [state.rows[i - 1], state.rows[i]] = [state.rows[i], state.rows[i - 1]];
    } else if (act === 'down' && i < state.rows.length - 1) {
      [state.rows[i + 1], state.rows[i]] = [state.rows[i], state.rows[i + 1]];
    } else { return; }
    buildRowList(); renderPreview(); saveDebounced();
  });
  $('#btnAddRow').addEventListener('click', () => {
    state.rows.push({ label: nextRowLabel(), left: [], right: [] });
    buildRowList();
    renderPreview(); saveDebounced();
  });

  /* 游戏池：搜索 & 拖拽 & 点击选年份 */
  $('#poolSearch').addEventListener('input', renderPool);
  $('#poolSearch').addEventListener('focus', loadExtraLibrary);
  $('#poolCats').addEventListener('click', e => {
    const b = e.target.closest('button[data-cat]');
    if (!b) return;
    setCatFilter(b.dataset.cat || 'all');
  });
  poolGrid.addEventListener('dragstart', e => {
    const el = e.target.closest('.pool-item');
    if (!el) return;
    const g = LIB_BY_NAME.get(el.dataset.name);
    if (!g) return;
    dragSrc = { kind: 'pool', name: g.n, icon: g.i, y: g.y };
    el.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'copy';
    try { e.dataTransfer.setData('text/plain', 'pool:' + g.n); } catch (err) { /* IE */ }
    hideTileMenu();
  });
  poolGrid.addEventListener('dragend', e => {
    const el = e.target.closest('.pool-item');
    if (el) el.classList.remove('dragging');
    dragSrc = null;
    indicator.hidden = true;
  });
  poolGrid.addEventListener('click', e => {
    const el = e.target.closest('.pool-item');
    if (!el) return;
    const g = LIB_BY_NAME.get(el.dataset.name);
    if (!g) return;
    openPoolMenu({ name: g.n, icon: g.i, y: g.y }, el);
    e.stopPropagation();
  });

  /* 自定义 icon */
  $('#inpFile').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      const du = await fileToDataURL(f);
      const icon = await normalizeImage(du);
      const name = $('#inpCustomName').value.trim() || f.name.replace(/\.[^.]+$/, '') || '自定义游戏';
      openPoolMenu({ name, icon, custom: true }, e.target.closest('label') || e.target);
      e.target.value = '';
    } catch (err) {
      toast('图片读取失败');
    }
  });
  $('#btnUrlAdd').addEventListener('click', async () => {
    const url = $('#inpUrl').value.trim();
    if (!url) return;
    toast('正在获取图片…');
    try {
      const du = await fetchAsDataURL(url);
      const icon = await normalizeImage(du);
      const name = $('#inpCustomName').value.trim() || '自定义游戏';
      openPoolMenu({ name, icon, custom: true }, $('#btnUrlAdd'));
      $('#inpUrl').value = '';
    } catch (err) {
      toast('图片获取失败：可换图片链接，或直接上传本地图片');
    }
  });

  /* 数据 */
  $('#btnSaveCfg').addEventListener('click', () => {
    const name = ((state.title || '个人游戏史').replace(/[\\/:*?"<>|]/g, '').trim() || '个人游戏史') + '-配置.json';
    downloadText(name, JSON.stringify(state, null, 1));
    toast('已导出配置 JSON');
  });
  $('#btnLoadCfg').addEventListener('click', () => $('#inpCfg').click());
  $('#inpCfg').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      const st = normalizeState(JSON.parse(await f.text()));
      if (!st) throw new Error('格式不对');
      state = st;
      syncControls(); buildRowList(); renderPreview(); saveNow();
      toast('已导入配置');
    } catch (err) {
      toast('导入失败：不是有效的配置文件');
    }
    e.target.value = '';
  });
  $('#btnReset').addEventListener('click', () => {
    if (!confirm('清空当前内容并恢复默认模板？（建议先导出配置）')) return;
    state = defaultState();
    syncControls(); buildRowList(); renderPreview(); saveNow();
    toast('已重置');
  });
  $('#btnExport').addEventListener('click', exportPNG);

  /* 画布：删除 / 菜单 */
  preview.addEventListener('click', e => {
    if (e.target.closest('.tile-del')) {
      const t = e.target.closest('.tile');
      removeItem(+t.dataset.row, t.dataset.side, +t.dataset.oi);
      return;
    }
    const t = e.target.closest('.tile');
    if (t) { openTileMenu(t); e.stopPropagation(); }
  });

  /* 画布：拖拽（画布内移动 + 游戏池拖入） */
  preview.addEventListener('dragstart', e => {
    const t = e.target.closest('.tile');
    if (!t) return;
    dragSrc = { kind: 'board', row: +t.dataset.row, side: t.dataset.side, di: +t.dataset.di, oi: +t.dataset.oi };
    t.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', 'tile'); } catch (err) { /* IE */ }
    hideTileMenu();
  });
  preview.addEventListener('dragend', e => {
    const t = e.target.closest('.tile');
    if (t) t.classList.remove('dragging');
    dragSrc = null;
    indicator.hidden = true;
  });
  preview.addEventListener('dragover', e => {
    if (!dragSrc) return;
    const st = $('#stage');
    const sr = st.getBoundingClientRect();
    if (e.clientY < sr.top + 56) st.scrollTop -= 16;
    else if (e.clientY > sr.bottom - 56) st.scrollTop += 16;
    const pos = computeDrop(e);
    if (!pos) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = dragSrc.kind === 'pool' ? 'copy' : 'move';
    showIndicator(pos);
  });
  preview.addEventListener('drop', e => {
    if (!dragSrc) return;
    e.preventDefault();
    const pos = computeDrop(e);
    indicator.hidden = true;
    const src = dragSrc;
    dragSrc = null;
    if (!pos) return;
    if (src.kind === 'pool') {
      addPoolItemAt({ name: src.name, icon: src.icon, y: src.y }, pos.row, state.dual ? pos.side : 'left', pos.p);
    } else if (layoutState.view[src.row] && layoutState.view[src.row][src.side] && layoutState.view[src.row][src.side][src.di]) {
      applyDrop(src, pos);
    }
  });
  preview.addEventListener('dragleave', e => {
    if (e.relatedTarget && preview.contains(e.relatedTarget)) return;
    indicator.hidden = true;
  });

  /* 全局点击收起菜单 */
  document.addEventListener('click', e => {
    if (!e.target.closest('#tileMenu')) hideTileMenu();
  });

  window.addEventListener('resize', () => { if (layoutState) fitStage(layoutState); });
  window.addEventListener('beforeunload', saveNow);
}

/* ================= 启动 ================= */
function init() {
  state = loadStored() || defaultState();
  syncControls();
  buildRowList();
  bind();
  updatePoolPlaceholder();
  if ((state.recentPool || []).some(n => !LIB_BY_NAME.has(n))) loadExtraLibrary();
  renderPreview();
  renderPool();
}

init();

})();
