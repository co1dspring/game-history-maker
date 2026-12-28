/* 游戏史生成器 —— 纯前端单页应用（无依赖） */
(function () {
'use strict';

/* ================= 常量 ================= */
const STORE_KEY = 'gameHistoryMaker.v1';
const ICON = 84, RADIUS = 16, GAP_X = 10, GAP_Y = 16, MARGIN = 56, LABEL_GAP = 26, SECTION_GAP = 64;
const NAME_H = 26;
const TITLE_SIZE = 118, LABEL_SIZE = 54, HEAD_SIZE = 40, NAME_SIZE = 15;
const TOP = 46;
const FONT_STACK = '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "Source Han Sans SC", "Hiragino Sans GB", sans-serif';
const FONT_TITLE = `700 ${TITLE_SIZE}px ${FONT_STACK}`;
const FONT_LABEL = `700 ${LABEL_SIZE}px ${FONT_STACK}`;
const FONT_HEAD = `700 ${HEAD_SIZE}px ${FONT_STACK}`;
const FONT_NAME = `600 ${NAME_SIZE}px ${FONT_STACK}`;
const LIBRARY = window.GAME_LIBRARY || [];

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
  toastTimer = setTimeout(() => { t.style.opacity = '0'; setTimeout(() => { t.hidden = true; }, 260); }, 1800);
}

function isItem(it) { return it && typeof it.name === 'string' && typeof it.icon === 'string' && it.icon.startsWith('data:image'); }

/* ================= 自动对齐算法 =================
 * 与本地 build_dual.py 相同的规则：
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
  const colsL = Math.max(0, ...viewL.map(a => a.length));
  const colsR = dual ? Math.max(0, ...viewR.map(a => a.length)) : 0;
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
  const rowH = ICON + nameH + GAP_Y;
  const rowsTop = TOP + titleH + headerH;
  const rowsH = rows.length * rowH - GAP_Y;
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
    const y = rowsTop + i * rowH;
    ops.push({ type: 'label', text: rows[i].label || '', x: xLabel, cy: y + ICON / 2 });
    const sides = dual ? [['left', viewL[i], xL], ['right', viewR[i], xR]] : [['left', viewL[i], xL]];
    for (const [side, arr, secX] of sides) {
      arr.forEach((v, j) => {
        const x = secX + j * (ICON + GAP_X);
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
    geom: { xLabel, xL, xR, wL, wR, rowsTop, rowH, rowsH, dual, colsL, colsR, titleH, headerH, nameH },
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

/* ================= 增删改 ================= */
function afterMutation() {
  renderPreview();
  saveDebounced();
}

function rowYear(label) {
  const m = /(19|20)\d{2}/.exec(String(label || ''));
  return m ? +m[0] : null;
}
function releaseYearOf(item) {
  if (item && typeof item.y === 'number' && item.y > 0) return item.y;
  const hit = LIBRARY.find(g => g.n === item.name);
  return hit && hit.y ? hit.y : null;
}
function yearBlocked(item, rowIdx) {
  const y = releaseYearOf(item);
  const ry = rowYear(state.rows[rowIdx] && state.rows[rowIdx].label);
  if (y && ry && ry < y) return { y, ry };
  return null;
}

function addGameToTarget(item) {
  const ri = +$('#selRow').value;
  if (!state.rows[ri]) { toast('请先在左侧选择要加到的行'); return; }
  const blocked = yearBlocked(item, ri);
  if (blocked) {
    toast(`「${item.name}」${blocked.y} 年才上线，不能加到 ${blocked.ry} 年`);
    return;
  }
  const side = state.dual ? $('#selSide').value : 'left';
  const entry = { name: item.name, icon: item.icon };
  const y = releaseYearOf(item);
  if (y) entry.y = y;
  state.rows[ri][side].push(entry);
  afterMutation();
  const rowName = state.rows[ri].label || '该行';
  toast(`已添加「${item.name}」→ ${rowName}${state.dual ? (side === 'left' ? ' · 左栏' : ' · 右栏') : ''}`);
}

function removeItem(row, side, oi) {
  state.rows[row][side].splice(oi, 1);
  afterMutation();
}

function moveSide(row, side, oi) {
  const other = side === 'left' ? 'right' : 'left';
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

/* ================= 拖拽 ================= */
let dragSrc = null;

function computeDrop(e) {
  if (!layoutState) return null;
  const rect = $('#preview').getBoundingClientRect();
  const g = layoutState.geom;
  const x = (e.clientX - rect.left) / scale;
  const y = (e.clientY - rect.top) / scale;
  let i = Math.floor((y - g.rowsTop + GAP_Y / 2) / g.rowH);
  i = Math.max(0, Math.min(state.rows.length - 1, i));
  let side = 'left';
  if (state.dual) side = x >= (g.xR - SECTION_GAP / 2) ? 'right' : 'left';
  const secX = side === 'left' ? g.xL : g.xR;
  const n = layoutState.view[i][side].length;
  let p = Math.round((x - secX) / (ICON + GAP_X));
  p = Math.max(0, Math.min(n, p));
  return { row: i, side, p };
}

function showIndicator(pos) {
  const ind = $('#insertIndicator');
  const g = layoutState.geom;
  const secX = pos.side === 'left' ? g.xL : g.xR;
  const ix = secX + pos.p * (ICON + GAP_X) - GAP_X / 2 - 1;
  const iy = g.rowsTop + pos.row * g.rowH;
  ind.style.left = Math.round(ix * scale) + 'px';
  ind.style.top = Math.round((iy + 2) * scale) + 'px';
  ind.style.height = Math.round((ICON - 4) * scale) + 'px';
  ind.hidden = false;
}

function applyDrop(src, tgt) {
  const movedItem = layoutState.view[src.row][src.side][src.di].item;
  const blocked = yearBlocked(movedItem, tgt.row);
  if (blocked) {
    toast(`「${movedItem.name}」${blocked.y} 年才上线，不能移到 ${blocked.ry} 年`);
    return;
  }
  if (src.row === tgt.row && src.side === tgt.side) {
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

/* ================= 图标菜单 ================= */
function hideTileMenu() { $('#tileMenu').hidden = true; }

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
  mk('删除', () => removeItem(row, side, oi), 'danger');

  menu.hidden = false;
  const r = tileEl.getBoundingClientRect();
  const mw = menu.offsetWidth || 140, mh = menu.offsetHeight || 140;
  const mx = Math.min(window.innerWidth - mw - 8, Math.max(8, r.left));
  let my = r.bottom + 6;
  if (my + mh > window.innerHeight - 8) my = Math.max(8, r.top - mh - 6);
  menu.style.left = mx + 'px';
  menu.style.top = my + 'px';
}

/* ================= 侧栏：行管理 ================= */
function refreshRowSelect() {
  const sel = $('#selRow');
  const cur = sel.value;
  sel.innerHTML = state.rows.map((r, i) => `<option value="${i}">${esc(r.label || '（未命名）')}</option>`).join('');
  if (cur !== '' && +cur < state.rows.length) sel.value = cur;
  else sel.value = String(Math.max(0, state.rows.length - 1));
}

function buildRowList() {
  const box = $('#rowList');
  box.innerHTML = '';
  state.rows.forEach((r, i) => {
    const div = document.createElement('div');
    div.className = 'rowitem';
    div.innerHTML = `<input class="rowlabel" data-i="${i}" maxlength="8" placeholder="年份 / 学段">
      <button type="button" class="mini add" data-act="add" data-i="${i}" title="向这一行添加游戏">＋</button>
      <button type="button" data-act="up" data-i="${i}" title="上移">↑</button>
      <button type="button" data-act="down" data-i="${i}" title="下移">↓</button>
      <button type="button" class="del" data-act="del" data-i="${i}" title="删除这一行">✕</button>`;
    div.querySelector('input').value = r.label;
    box.appendChild(div);
  });
  refreshRowSelect();
}

function nextRowLabel() {
  const last = state.rows.length ? state.rows[state.rows.length - 1].label.trim() : '';
  if (/^\d+$/.test(last)) return String(+last + 1);
  return '新行';
}

/* ================= 侧栏：搜索添加 ================= */
function renderSearch(showDefault) {
  const box = $('#searchResults');
  const q = $('#inpSearch').value.trim().toLowerCase();
  let list;
  if (!q) {
    if (!showDefault) { box.hidden = true; return; }
    list = LIBRARY;
  } else {
    const tokens = q.split(/\s+/).filter(Boolean);
    list = LIBRARY.filter(g => {
      const hay = (g.n + ' ' + (g.a || '')).toLowerCase();
      return tokens.every(t => hay.includes(t));
    });
  }
  if (!list.length) {
    box.innerHTML = `<div class="resnote">没找到「${esc($('#inpSearch').value.trim())}」，可以试试「自定义导入 icon」</div>`;
    box.hidden = false;
    return;
  }
  const ri = +$('#selRow').value;
  const ry = rowYear(state.rows[ri] && state.rows[ri].label);
  box.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'reshead';
  head.textContent = (q ? `找到 ${list.length} 款` : `全部游戏（${list.length} 款）`) + (ry ? ` · 目标 ${ry} 年` : ' · 目标行无年份，不做限制');
  box.appendChild(head);
  for (const g of list) {
    const blocked = !!(ry && g.y && ry < g.y);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gameres' + (blocked ? ' blocked' : '');
    const img = document.createElement('img'); img.src = g.i; img.alt = '';
    const sp = document.createElement('span'); sp.className = 'nm'; sp.textContent = g.n;
    const yr = document.createElement('span'); yr.className = 'yr'; yr.textContent = g.y ? String(g.y) : '';
    b.append(img, sp);
    if (g.y) b.append(yr);
    if (blocked) b.title = `${g.n}（${g.y} 年上线，晚于目标年份）`;
    else b.title = g.n;
    b.addEventListener('click', () => addGameToTarget({ name: g.n, icon: g.i, y: g.y }));
    box.appendChild(b);
  }
  box.hidden = false;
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
  return o;
}
function normalizeState(s) {
  const d = defaultState();
  if (!s || typeof s !== 'object') return null;
  const rows = (Array.isArray(s.rows) ? s.rows : d.rows).map(r => ({
    label: String((r && r.label) ?? ''),
    left: ((r && r.left) || []).filter(isItem).map(cleanItem),
    right: ((r && r.right) || []).filter(isItem).map(cleanItem),
  }));
  const headers = [d.headers[0], d.headers[1]];
  if (Array.isArray(s.headers)) {
    if (typeof s.headers[0] === 'string') headers[0] = s.headers[0];
    if (typeof s.headers[1] === 'string') headers[1] = s.headers[1];
  }
  return {
    title: typeof s.title === 'string' ? s.title : d.title,
    dual: !!s.dual,
    showNames: !!s.showNames,
    autoAlign: s.autoAlign !== false,
    headers,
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
    const a = document.createElement('a');
    const fname = ((state.title || '个人游戏史').replace(/[\\/:*?"<>|]/g, '').trim() || '个人游戏史') + '.png';
    a.href = URL.createObjectURL(blob);
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('已导出 PNG');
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
}

/* ================= 事件绑定 ================= */
function bind() {
  const preview = $('#preview');
  const indicator = $('#insertIndicator');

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

  /* 行管理 */
  const rowList = $('#rowList');
  rowList.addEventListener('input', e => {
    const inp = e.target.closest('.rowlabel');
    if (!inp) return;
    state.rows[+inp.dataset.i].label = inp.value;
    refreshRowSelect();
    renderPreview();
    saveDebounced();
  });
  rowList.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const i = +b.dataset.i;
    const act = b.dataset.act;
    if (act === 'add') {
      $('#selRow').value = String(i);
      if (state.dual) $('#selSide').value = 'left';
      $('#inpSearch').focus();
      $('#inpSearch').scrollIntoView({ block: 'nearest' });
      return;
    }
    if (act === 'del') {
      if (!confirm(`删除行「${state.rows[i].label || '未命名'}」？该行上的游戏会一起删除。`)) return;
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
    $('#selRow').value = String(state.rows.length - 1);
    renderPreview(); saveDebounced();
  });

  /* 搜索添加 */
  const inpSearch = $('#inpSearch');
  const searchResults = $('#searchResults');
  searchResults.addEventListener('mousedown', e => e.preventDefault());
  inpSearch.addEventListener('input', () => renderSearch(false));
  inpSearch.addEventListener('focus', () => renderSearch(true));
  inpSearch.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const first = searchResults.querySelector('.gameres');
      if (first && !searchResults.hidden) first.click();
    }
  });
  $('#selRow').addEventListener('change', () => { if (!searchResults.hidden) renderSearch(false); });

  /* 自定义 icon */
  $('#inpFile').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      const du = await fileToDataURL(f);
      const icon = await normalizeImage(du);
      const name = $('#inpCustomName').value.trim() || f.name.replace(/\.[^.]+$/, '') || '自定义游戏';
      addGameToTarget({ name, icon });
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
      addGameToTarget({ name, icon });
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

  /* 预览交互：删除 / 菜单 */
  preview.addEventListener('click', e => {
    if (e.target.closest('.tile-del')) {
      const t = e.target.closest('.tile');
      removeItem(+t.dataset.row, t.dataset.side, +t.dataset.oi);
      return;
    }
    const t = e.target.closest('.tile');
    if (t) { openTileMenu(t); e.stopPropagation(); }
  });

  /* 拖拽 */
  preview.addEventListener('dragstart', e => {
    const t = e.target.closest('.tile');
    if (!t) return;
    dragSrc = { row: +t.dataset.row, side: t.dataset.side, di: +t.dataset.di, oi: +t.dataset.oi };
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
    const pos = computeDrop(e);
    if (!pos) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    showIndicator(pos);
  });
  preview.addEventListener('drop', e => {
    if (!dragSrc) return;
    e.preventDefault();
    const pos = computeDrop(e);
    indicator.hidden = true;
    const src = dragSrc;
    dragSrc = null;
    if (pos && layoutState.view[src.row][src.side][src.di]) applyDrop(src, pos);
  });
  preview.addEventListener('dragleave', e => {
    if (e.relatedTarget && preview.contains(e.relatedTarget)) return;
    indicator.hidden = true;
  });

  /* 全局点击收起 */
  document.addEventListener('click', e => {
    if (!e.target.closest('#tileMenu')) hideTileMenu();
    if (!e.target.closest('#searchResults') && e.target !== inpSearch) searchResults.hidden = true;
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
  renderPreview();
}

init();

})();
