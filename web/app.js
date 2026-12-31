'use strict';

const $ = (id) => document.getElementById(id);
const icons = {
  calendar:'<rect x="3" y="5" width="14" height="12" rx="2"/><path d="M6 3v4m8-4v4M3 9h14m-10 4h2m3 0h2"/>',
  settings:'<path d="M3 5h14M3 10h14M3 15h14"/><circle cx="7" cy="5" r="2" fill="var(--paper)"/><circle cx="13" cy="10" r="2" fill="var(--paper)"/><circle cx="8" cy="15" r="2" fill="var(--paper)"/>',
  plus:'<path d="M10 4v12M4 10h12"/>', left:'<path d="m12 5-5 5 5 5"/>', right:'<path d="m8 5 5 5-5 5"/>',
  down:'<path d="m5 8 5 5 5-5"/>', up:'<path d="m5 12 5-5 5 5"/>',
  sort:'<path d="M4 5h10M4 10h7m-7 5h4m7-5v6m-2-2 2 2 2-2"/>',
  zoom:'<circle cx="8.5" cy="8.5" r="4.5"/><path d="m12 12 4 4M6.5 8.5h4m-2-2v4"/>',
  check:'<path d="m4 10 4 4 8-8"/>',
  list:'<path d="M7 5h10M7 10h10M7 15h10M3 5h.1M3 10h.1M3 15h.1"/>',
  close:'<path d="m5 5 10 10M15 5 5 15"/>',
  sun:'<circle cx="10" cy="10" r="3.5"/><path d="M10 2v2m0 12v2M2 10h2m12 0h2M4.4 4.4l1.4 1.4m8.4 8.4 1.4 1.4m0-11.2-1.4 1.4m-8.4 8.4-1.4 1.4"/>',
  dawn:'<path d="M3 13h14M6 16h8m-8-6a4 4 0 0 1 8 0m-4-7v2M4 6l1 1m10 0 1-1"/>',
  dusk:'<path d="M3 13h14M5 16h10m-8-5a3 3 0 1 1 6 0m-3-8v2m-6 2 1 1m10 0 1-1"/>',
  moon:'<path d="M15.5 12A6.5 6.5 0 0 1 8 4.5a6.5 6.5 0 1 0 7.5 7.5Z"/>',
  edit:'<path d="m4 13-1 4 4-1 9-9-3-3zM12 5l3 3"/>',
  link:'<path d="m8 12 4-4m-5 3-2 2a2.2 2.2 0 0 0 3 3l2-2m0-8 2-2a2.2 2.2 0 0 1 3 3l-2 2"/>',
  resize:'<path d="M3 5h14M5 3v4m10-4v4M5 10v7m-2-2 2 2 2-2m3-2h7m-2-2 2 2-2 2"/>',
  download:'<path d="M10 3v9m-3-3 3 3 3-3M4 13v4h12v-4"/>',
  upload:'<path d="M10 13V4m-3 3 3-3 3 3m-9 6v4h12v-4"/>',
  target:'<circle cx="10" cy="10" r="6.5"/><circle cx="10" cy="10" r="2.2"/><path d="M10 1.8v2M10 16.2v2M1.8 10h2m12.4 0h2"/>'
};
const moments = [
  {cls:'morning', label:'清晨', icon:'dawn', from:5},
  {cls:'am', label:'上午', icon:'sun', from:9},
  {cls:'noon', label:'中午', icon:'sun', from:11},
  {cls:'pm', label:'下午', icon:'dusk', from:14},
  {cls:'night', label:'晚上', icon:'moon', from:18}
];
const themes = [
  ['zen','禅意','#6a7961'], ['green','松绿','#285645'], ['blue','湖蓝','#365b86'], ['rose','玫瑰','#8b4661'],
  ['amber','暖橙','#a46f29'], ['violet','暮紫','#65517f'], ['slate','雾灰','#45606f'], ['ink','水墨','#373e3b']
];
const fontSizes = [8,9,10,10.5,11,12,14,16,18,20,22,24,26,28,36];
const weekdays = ['周日','周一','周二','周三','周四','周五','周六'];
const defaultBackground = {mode:'theme', color:'#e3ebe0', image:'', fit:'cover', strength:40};
const imageFormats = ['image/png','image/jpeg','image/webp','image/bmp','image/avif'];
const maxBackgroundLength = 1400000;
const itemsPerPage = 24;
const defaultPrefs = {
  theme:'zen', fontSize:12, fontColor:'', zoom:100, defaultView:'week', background:defaultBackground,
  introEnabled:true, introMessage:'新的一天，我们一起加油！', soundEffects:true,
  doneMode:'recorded', doneDirection:'asc', todoMode:'recorded', todoDirection:'asc',
  columnSize:164, rowSize:108, fitColumns:true, columnWidths:{}, rowHeights:{}, manual:{done:{},todo:{}}
};
const native = window.chrome?.webview;
const demo = !native && new URLSearchParams(location.search).has('demo');
const storageKey = 'RiGe.timeline.v1';
const pending = new Map();
let messageId = 0;
let state = {version:1, items:[], prefs:structuredClone(defaultPrefs)};
let view = 'week';
let anchor = new Date();
let todoOpen = false;
let page = 'timeline';
let period = [];
let selected = null;
let hovered = null;
let editing = null;
let dragging = null;
const dragThreshold = 6;
let suppressManualClick = false;
let toastTimer;
let hoverTimer;
let layoutFrame;
let savePing;
let syncing = false;
let activeResize = false;
let healthy = false;
let formBusy = false;
let imageLoading = false;
const expandedRows = new Map();
let soundAssets = null;
let lastCardSound = 0;
let welcomeTimer;
let welcomeMessageTimer;
let welcomeFrame;
let storageWarningShown = false;

function graphic(name) {
  return '<svg viewBox="0 0 20 20" aria-hidden="true">' + (icons[name] || '') + '</svg>';
}
function playSound(name) {
  if (!state.prefs.soundEffects || page !== 'timeline') return;
  const now = performance.now();
  if (now - lastCardSound < 105) return;
  lastCardSound = now;
  try {
    if (!soundAssets) {
      soundAssets = {
        step:new Audio(new URL('audio/footstep.wav',location.href)),
        page:new Audio(new URL('audio/page-turn.wav',location.href))
      };
      soundAssets.step.volume = .48;
      soundAssets.page.volume = .42;
    }
    const audio = soundAssets[name];
    audio.currentTime = 0;
    void audio.play().catch(() => {});
  } catch (_) {}
}
function element(tag, cls, value) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (value !== undefined) node.textContent = value;
  return node;
}
function symbol(name, cls = '') {
  const node = element('span', cls);
  node.dataset.icon = name;
  node.innerHTML = graphic(name);
  return node;
}
function iconButton(name, label, action, cls = 'icon-button') {
  const node = element('button', cls);
  node.type = 'button';
  node.append(symbol(name));
  node.setAttribute('aria-label', label);
  node.title = label;
  node.addEventListener('click', action);
  return node;
}
function pad(n) { return String(n).padStart(2, '0'); }
function dateKey(date) {
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}
function dayOf(stamp) { return stamp.slice(0, 10); }
function dateFor(key) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);
  return date;
}
function plusDays(date, count) {
  const next = new Date(date);
  next.setDate(next.getDate() + count);
  return next;
}
function stamp(date = new Date()) {
  const offset = -date.getTimezoneOffset();
  return dateKey(date) + 'T' + pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' +
    pad(date.getSeconds()) + '.' + String(date.getMilliseconds()).padStart(3, '0') +
    (offset < 0 ? '-' : '+') + pad(Math.floor(Math.abs(offset) / 60)) + ':' + pad(Math.abs(offset) % 60);
}
function fullTime(value) {
  const [y, m, d] = dayOf(value).split('-');
  return y + '年' + m + '月' + d + '日 ' + value.slice(11, 19);
}
function moment(value) {
  const hour = Number(value.slice(11, 13));
  return moments.findLast((part) => hour >= part.from) || moments[4];
}
function shownDate(item, lane) {
  return dayOf(lane === 'done' && item.finished ? item.finished : item.created);
}
function getPeriod() {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), view === 'month' ? 1 : anchor.getDate(), 12);
  if (view === 'week') first.setDate(first.getDate() - (first.getDay() + 6) % 7);
  const count = view === 'day' ? 1 : view === 'week' ? 7 : new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return Array.from({length:count}, (_, index) => plusDays(first, index));
}
function isStamp(value) {
  return typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}[+-]\d{2}:\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && dateKey(dateFor(dayOf(value))) === dayOf(value);
}
function plainObject(value) { return value && typeof value === 'object' && !Array.isArray(value); }
function numeric(value, minimum, maximum, fallback) {
  return Number.isInteger(value) && value >= minimum && value <= maximum ? value : fallback;
}
function isColor(value) {
  return typeof value === 'string' && /^#[a-f\d]{6}$/i.test(value);
}
function validWallpaper(value) {
  return typeof value === 'string' && value.length <= maxBackgroundLength &&
    /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}
function readBackground(value) {
  if (!plainObject(value)) return {...defaultBackground};
  return {
    mode:['theme','color','image'].includes(value.mode) ? value.mode : defaultBackground.mode,
    color:isColor(value.color) ? value.color : defaultBackground.color,
    image:validWallpaper(value.image) ? value.image : '',
    fit:value.fit === 'contain' ? 'contain' : defaultBackground.fit,
    strength:numeric(value.strength,10,70,defaultBackground.strength)
  };
}
function readState(raw) {
  if (!plainObject(raw) || raw.version !== 1 || !Array.isArray(raw.items) || !plainObject(raw.prefs)) {
    throw new Error('无法识别此数据文件。');
  }
  const ids = new Set();
  const items = raw.items.map((item) => {
    if (!plainObject(item) || typeof item.id !== 'string' || !/^[a-zA-Z0-9-]{1,70}$/.test(item.id) ||
        ids.has(item.id) || !['todo','done'].includes(item.kind) || typeof item.title !== 'string' ||
        !item.title.trim() || item.title.length > 160 || typeof item.note !== 'string' ||
        item.note.length > 1400 || !isStamp(item.created) ||
        (item.finished !== null && (item.kind !== 'todo' || !isStamp(item.finished) ||
          Date.parse(item.finished) < Date.parse(item.created)))) {
      throw new Error('数据文件包含无法读取的事项。');
    }
    ids.add(item.id);
    return {id:item.id, kind:item.kind, title:item.title, note:item.note, created:item.created, finished:item.finished};
  });
  const incoming = raw.prefs;
  const prefs = structuredClone(defaultPrefs);
  for (const [key, allowed] of Object.entries({
    theme:themes.map(([name]) => name), zoom:[80,90,100,110,125,150], defaultView:['day','week','month'],
    doneMode:['recorded','completed','manual'], todoMode:['recorded','manual'],
    doneDirection:['asc','desc'], todoDirection:['asc','desc']
  })) {
    if (allowed.includes(incoming[key])) prefs[key] = incoming[key];
  }
  if (isColor(incoming.fontColor)) prefs.fontColor = incoming.fontColor;
  prefs.background = readBackground(incoming.background);
  if (fontSizes.includes(incoming.fontSize)) prefs.fontSize = incoming.fontSize;
  if (typeof incoming.introEnabled === 'boolean') prefs.introEnabled = incoming.introEnabled;
  if (typeof incoming.soundEffects === 'boolean') prefs.soundEffects = incoming.soundEffects;
  if (typeof incoming.introMessage === 'string') {
    prefs.introMessage = Array.from(incoming.introMessage.trim()).slice(0,60).join('') || defaultPrefs.introMessage;
  }
  prefs.columnSize = numeric(incoming.columnSize, 100, 480, prefs.columnSize);
  prefs.rowSize = numeric(incoming.rowSize, 82, 360, prefs.rowSize);
  if (typeof incoming.fitColumns === 'boolean') prefs.fitColumns = incoming.fitColumns;
  for (const [key,value] of Object.entries(plainObject(incoming.columnWidths) ? incoming.columnWidths : {})) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(key) && numeric(value, 100, 480)) prefs.columnWidths[key] = value;
  }
  for (const [key,value] of Object.entries(plainObject(incoming.rowHeights) ? incoming.rowHeights : {})) {
    if (/^(done|todo):\d{1,6}$/.test(key) && numeric(value, 82, 360)) prefs.rowHeights[key] = value;
  }
  for (const lane of ['done','todo']) {
    const orders = incoming.manual?.[lane];
    if (!plainObject(orders)) continue;
    for (const [key, order] of Object.entries(orders)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && Array.isArray(order)) {
        const kept = [...new Set(order.filter((id) => ids.has(id)))];
        if (kept.length) prefs.manual[lane][key] = kept;
      }
    }
  }
  return {version:1, items, prefs};
}
function rpc(method, value = null) {
  if (!native) {
    if (method === 'load') return Promise.resolve({state:JSON.parse(localStorage.getItem(storageKey)), startup:false});
    if (method === 'save') localStorage.setItem(storageKey, JSON.stringify(value));
    return Promise.resolve(null);
  }
  const id = ++messageId;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error('桌面程序响应超时。')); }, 20000);
    pending.set(id, {resolve, reject, timeout});
    native.postMessage({id, method, value});
  });
}
native?.addEventListener('message', ({data}) => {
  const request = pending.get(data?.id);
  if (!request) return;
  clearTimeout(request.timeout);
  pending.delete(data.id);
  if (data.error) request.reject(new Error(data.error));
  else request.resolve(data.value);
});
function saveStatus(label, status) {
  $('saveState').dataset.status = status;
  $('saveState').lastElementChild.textContent = label;
}
async function persist() {
  if (!healthy) return false;
  if (demo) return true;
  saveStatus('正在保存', 'busy');
  const previous = savePing;
  const snapshot = structuredClone(state);
  const work = (async () => {
    if (previous) await previous.catch(() => {});
    await rpc('save', snapshot);
  })();
  savePing = work;
  try {
    await work;
    if (savePing === work) saveStatus('已保存到本机', 'ready');
    return true;
  } catch (error) {
    if (savePing === work) {
      saveStatus('保存失败', 'error');
      toast(error.message || '本地保存失败。', '重试保存', persist, 12000);
    }
    return false;
  } finally {
    if (savePing === work) savePing = null;
  }
}
function toast(message, label, action, duration = 5200) {
  const node = $('toast');
  clearTimeout(toastTimer);
  node.replaceChildren(element('span', '', message));
  if (action) {
    const button = element('button', '', label);
    button.addEventListener('click', () => { node.hidden = true; action(); });
    node.append(button);
  }
  node.hidden = false;
  toastTimer = setTimeout(() => { node.hidden = true; }, duration);
}
function contrastingText(color) {
  const linear = color.slice(1).match(/../g).map((pair) => {
    const channel = parseInt(pair,16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const lightness = linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  return lightness >= 0.19 ? '#171c18' : '#fffdf8';
}
function applyBackground(background) {
  const root = document.documentElement;
  const image = background.mode === 'image' ? background.image : '';
  const color = background.mode === 'color' ? background.color : '';
  root.dataset.backgroundMode = image ? 'image' : color ? 'color' : 'theme';
  root.style.setProperty('--workspace-color', color);
  root.style.setProperty('--outside-ink', color ? contrastingText(color) : '');
  root.style.setProperty('--wallpaper', image ? 'url("' + image + '")' : 'none');
  root.style.setProperty('--wallpaper-fit', background.fit);
  root.style.setProperty('--wallpaper-strength', image ? background.strength / 100 : 0);
}
function applyAppearance() {
  const root = document.documentElement;
  root.dataset.theme = state.prefs.theme;
  root.style.setProperty('--zoom', state.prefs.zoom / 100);
  root.style.setProperty('--card-font', state.prefs.fontSize * state.prefs.zoom / 100 + 'pt');
  root.style.setProperty('--card-text', state.prefs.fontColor || 'var(--ink)');
  applyBackground(state.prefs.background);
}
function setPage(target) {
  page = target;
  $('timelinePage').hidden = target !== 'timeline';
  $('settingsPage').hidden = target !== 'settings';
  for (const button of document.querySelectorAll('[data-page]')) {
    if (button.dataset.page === target) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  hovered = null;
  paintSelection();
  if (target === 'settings') fillSettings();
  else renderBoard();
}
function timeFor(item, mode) {
  return Date.parse(mode === 'completed' ? item.finished || item.created : item.created);
}
function sortedItems(items, lane, key) {
  const mode = state.prefs[lane + 'Mode'];
  const direction = state.prefs[lane + 'Direction'] === 'asc' ? 1 : -1;
  const result = items.slice().sort((a, b) => direction *
    (timeFor(a, mode === 'manual' || lane === 'todo' ? 'recorded' : mode) -
     timeFor(b, mode === 'manual' || lane === 'todo' ? 'recorded' : mode)) || a.id.localeCompare(b.id));
  if (mode !== 'manual') return result;
  const order = new Map((state.prefs.manual[lane][key] || []).map((id, index) => [id,index]));
  return result.sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity));
}
function belongs(item, lane) {
  return lane === 'done' ? item.kind === 'done' || item.finished !== null : item.kind === 'todo';
}
function captureLaneRects(lane, key) {
  return new Map([...document.querySelectorAll(`.card[data-lane="${lane}"][data-date="${key}"]`)]
    .map((card) => [card.dataset.id,card.getBoundingClientRect()]));
}
function animateLaneReflow(before, lane, key, duration = 270) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const card of document.querySelectorAll(`.card[data-lane="${lane}"][data-date="${key}"]`)) {
    const from = before.get(card.dataset.id);
    if (!from) continue;
    const to = card.getBoundingClientRect();
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    card.animate([
      {transform:`translate(${dx}px,${dy}px) scale(.985)`},
      {transform:'translate(0,0) scale(1)'}
    ],{duration,easing:'cubic-bezier(.2,.78,.2,1)'});
  }
}
function dragSlot(index) {
  const slot = element('div','drag-slot');
  slot.setAttribute('aria-label','卡片将放在这里');
  if (dragging?.origin?.height) slot.style.height = dragging.origin.height + 'px';
  slot.style.minHeight = '0';
  slot.dataset.slotIndex = String(index);
  return slot;
}
function beginManualDrag(event, item, lane, key) {
  suppressManualClick = false;
  if (event.button !== 0 || event.target.closest('button,input,select,textarea')) return;
  dragging = {id:item.id,lane,key,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,active:false,card:event.currentTarget,origin:null,offsetX:0,offsetY:0};
}
function moveManualDrag(event) {
  if (!dragging || event.pointerId !== dragging.pointerId) return;
  const dx = event.clientX - dragging.startX;
  const dy = event.clientY - dragging.startY;
  if (!dragging.active && Math.hypot(dx,dy) < dragThreshold) return;
  if (!dragging.active) {
    const before = captureLaneRects(dragging.lane,dragging.key);
    dragging.active = true;
    const rect = dragging.card.getBoundingClientRect();
    dragging.offsetX = event.clientX - rect.left;
    dragging.offsetY = event.clientY - rect.top;
    dragging.origin = {width:rect.width,height:rect.height};
    dragging.card.classList.add('is-dragging');
    dragging.card.style.width = rect.width + 'px';
    dragging.card.style.height = rect.height + 'px';
    dragging.card.style.left = rect.left + 'px';
    dragging.card.style.top = rect.top + 'px';
    dragging.card.style.position = 'fixed';
    dragging.card.style.pointerEvents = 'none';
    dragging.card.style.zIndex = '1000';
    dragging.card.style.margin = '0';
    document.body.append(dragging.card);
    renderBoard();
    animateLaneReflow(before,dragging.lane,dragging.key,250);
  }
  event.preventDefault();
  dragging.card.style.left = (event.clientX - dragging.offsetX) + 'px';
  dragging.card.style.top = (event.clientY - dragging.offsetY) + 'px';
  const movingRect = dragging.card.getBoundingClientRect();
  const movingArea = movingRect.width * movingRect.height;
  const candidates = [...document.querySelectorAll(`.cell[data-lane="${dragging.lane}"][data-date="${dragging.key}"]`)];
  let target = null, bestRatio = 0;
  for (const cell of candidates) {
    const box = cell.getBoundingClientRect();
    const overlap = Math.max(0, Math.min(box.right,movingRect.right)-Math.max(box.left,movingRect.left)) *
      Math.max(0, Math.min(box.bottom,movingRect.bottom)-Math.max(box.top,movingRect.top));
    const ratio = movingArea ? overlap / movingArea : 0;
    if (ratio > bestRatio) { bestRatio = ratio; target = cell; }
  }
  if (target && bestRatio > 0.5) {
    const current = sortedItems(state.items.filter((candidate) => belongs(candidate, dragging.lane) && shownDate(candidate, dragging.lane) === dragging.key), dragging.lane, dragging.key).map((candidate) => candidate.id);
    const ordered = current.filter((id) => id !== dragging.id);
    const row = Math.min(Math.max(0,Number(target.dataset.row) || 0),ordered.length);
    ordered.splice(row,0,dragging.id);
    const orderChanged = ordered.join('|') !== current.join('|');
    if (orderChanged || dragging.slotIndex !== row) {
      const before = captureLaneRects(dragging.lane,dragging.key);
      dragging.slotIndex = row;
      if (orderChanged) state.prefs.manual[dragging.lane][dragging.key] = ordered;
      renderBoard();
      animateLaneReflow(before,dragging.lane,dragging.key,270);
      if (orderChanged) playSound('page');
    }
  }
}
function finishManualDrag(event) {
  if (!dragging || (event && event.pointerId !== dragging.pointerId)) return;
  const move = dragging;
  dragging = null;
  if (!move.active) return;
  const from = move.card.getBoundingClientRect();
  move.card.classList.remove('is-dragging');
  for (const prop of ['width','height','left','top','position','pointerEvents','zIndex','margin']) move.card.style[prop] = '';
  move.card.remove();
  renderBoard();
  const destination = [...document.querySelectorAll(`.card[data-lane="${move.lane}"][data-date="${move.key}"]`)]
    .find((card) => card.dataset.id === move.id);
  if (destination && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const to = destination.getBoundingClientRect();
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    destination.animate([
      {transform:`translate(${dx}px,${dy}px) scale(1.045)`,opacity:.86},
      {transform:'translate(0,0) scale(1)',opacity:1}
    ],{duration:290,easing:'cubic-bezier(.18,.82,.22,1)'});
  }
  suppressManualClick = true;
  void persist();
}
function manualMove(lane, key, source, dest, place) {
  const items = sortedItems(state.items.filter((item) => belongs(item, lane) && shownDate(item, lane) === key), lane, key);
  const order = items.map((item) => item.id).filter((id) => id !== source);
  const target = order.indexOf(dest);
  if (target < 0 || !items.some((item) => item.id === source)) return;
  order.splice(target + (place === 'after' ? 1 : 0), 0, source);
  const before = new Map([...document.querySelectorAll(`.card[data-lane="${lane}"][data-id]`)].map((card) => [card.dataset.id, card.getBoundingClientRect()]));
  state.prefs.manual[lane][key] = order;
  renderBoard();
  const moved = document.querySelector(`.card[data-lane="${lane}"][data-id="${source}"]`);
  moved?.focus({preventScroll:true});
  for (const card of document.querySelectorAll(`.card[data-lane="${lane}"][data-id]`)) {
    const from = before.get(card.dataset.id);
    if (!from) continue;
    const to = card.getBoundingClientRect();
    const dy = from.top - to.top;
    if (Math.abs(dy) > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      card.animate([{transform:`translateY(${dy}px)`},{transform:'translateY(0)'}], {duration:290,easing:'cubic-bezier(.18,.72,.27,1)'});
    }
  }
  playSound('page');
  persist();
}
function selectCard(item, lane) {
  if (selected?.id === item.id && selected.lane === lane) selected = null;
  else selected = {id:item.id,lane};
  paintSelection();
}
function cardFor(item, lane, key, order, index) {
  const part = moment(item.created);
  const archived = lane === 'todo' && item.finished !== null;
  const card = element('article', 'card ' + part.cls + (archived ? ' archived' : ''));
  card.tabIndex = 0;
  card.dataset.id = item.id;
  card.dataset.lane = lane;
  card.dataset.date = key;
  card.setAttribute('aria-label', item.title + (archived ? '，原待办已完成' : '') + '。' + datesFor(item).join('。'));
  const header = element('div', 'card-head');
  const time = element('span');
  time.append(symbol(part.icon), element('time', '', item.created.slice(11, 16)));
  time.title = part.label;
  const headerActions = element('div', 'card-actions');
  const action = (name, label, callback, className = 'card-action') => iconButton(name, label, (event) => {
    event.stopPropagation();
    callback();
  }, className);
  if (lane === 'todo') {
    const toggle = action('check', (item.finished ? '取消完成 ' : '标记完成 ') + item.title,
      () => item.finished ? undoComplete(item) : complete(item), 'card-action done-toggle');
    toggle.setAttribute('aria-pressed', String(!!item.finished));
    toggle.classList.toggle('is-done', !!item.finished);
    toggle.innerHTML = graphic('check');
    headerActions.append(toggle);
  }
  headerActions.append(action('edit', '编辑 ' + item.title, () => openEditor(lane, item)));
  header.append(time, headerActions);
  card.append(header, element('strong', 'card-title', item.title));
  if (item.note) card.append(element('span', 'card-note', item.note));
  if (item.finished) card.append(element('span', 'card-status', archived ? '原待办 · 已完成' : '由待办转入 · ' + item.finished.slice(11,16)));
  card.addEventListener('pointerenter', () => {
    clearTimeout(hoverTimer);
    if (hovered?.id !== item.id || hovered.lane !== lane) {
      hovered = {id:item.id,lane};
      playSound('step');
      paintSelection();
    }
  });
  card.addEventListener('pointerleave', () => {
    hoverTimer = setTimeout(() => { hovered = null; paintSelection(); }, 105);
  });
  card.addEventListener('click', () => { if (suppressManualClick) return; selectCard(item, lane); });
  card.addEventListener('focus', () => {
    if (document.activeElement === card && !hovered) {
      hovered = {id:item.id,lane};
      paintSelection();
    }
  });
  card.addEventListener('blur', () => {
    if (hovered?.id === item.id && hovered.lane === lane && !card.matches(':hover')) {
      hovered = null;
      paintSelection();
    }
  });
  card.addEventListener('dblclick', (event) => {
    if (!event.target.closest('button')) openEditor(lane, item);
  });
  card.addEventListener('keydown', (event) => {
    if (event.target !== card) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      selectCard(item, lane);
    } else if (event.key === 'F2') {
      event.preventDefault();
      openEditor(lane, item);
    } else if (card.draggable && event.altKey && ['ArrowUp','ArrowDown'].includes(event.key)) {
      const up = event.key === 'ArrowUp';
      const neighbor = order[index + (up ? -1 : 1)];
      event.preventDefault();
      if (neighbor) manualMove(lane, key, item.id, neighbor.id, up ? 'before' : 'after');
    }
  });
  if (state.prefs[lane + 'Mode'] === 'manual') {
    card.dataset.manual = 'true';
    card.title = '拖动卡片调整同一天内的位置；也可按 Alt + ↑ / ↓';
    card.addEventListener('pointerdown', (event) => beginManualDrag(event,item,lane,key));
  }
  return card;
}
function datesFor(item) {
  const dates = ['记录时间：' + fullTime(item.created)];
  if (item.finished) dates.push('完成时间：' + fullTime(item.finished));
  return dates;
}
function paintSelection() {
  const active = hovered || selected;
  const item = active && state.items.find((entry) => entry.id === active.id);
  const inspector = $('inspector');
  if (view === 'day') {
    inspector.hidden = true;
    inspector.dataset.current = '';
    return;
  }
  document.querySelectorAll('.card').forEach((card) => {
    const related = item && card.dataset.id === item.id && (item.finished || card.dataset.lane === active.lane);
    card.classList.toggle('related', !!related);
  });
  if (!item || page !== 'timeline' || $('editor').open) {
    inspector.hidden = true;
    inspector.dataset.current = '';
    return;
  }
  const pinned = selected?.id === item.id && selected.lane === active.lane;
  const other = active.lane === 'todo' ? 'done' : 'todo';
  const otherKey = shownDate(item, other);
  const outside = !period.some((date) => dateKey(date) === otherKey) || (other === 'todo' && !todoOpen);
  const signature = JSON.stringify([item.id, item.title, item.finished, active.lane, pinned, outside]);
  if (inspector.dataset.current === signature && !inspector.hidden) return;
  inspector.dataset.current = signature;
  const head = element('div');
  head.append(element('strong', '', item.title));
  if (pinned) head.append(iconButton('close', '关闭详情', () => {
    selected = null;
    hovered = null;
    paintSelection();
  }));
  inspector.replaceChildren(head, ...datesFor(item).map((line) => element('p', '', line)));
  if (item.finished) {
    const linked = element('div', 'linked-preview');
    const label = other === 'todo' ? '原待办' : '对应已办';
    linked.append(element('p', '', label + ' · ' + otherKey));
    if (pinned) {
      const locate = element('button', 'outline', '定位' + label);
      locate.addEventListener('click', () => reveal(item, other));
      linked.append(locate);
      const undo = element('button', '', '撤销完成');
      undo.addEventListener('click', () => undoComplete(item));
      linked.append(undo);
    } else if (outside) {
      linked.append(element('p', '', item.title));
    }
    inspector.append(linked);
  }
  inspector.style.pointerEvents = pinned ? '' : 'none';
  inspector.hidden = false;
}
function reveal(item, lane) {
  if (lane === 'todo') todoOpen = true;
  const key = shownDate(item, lane);
  if (!period.some((day) => dateKey(day) === key)) anchor = dateFor(key);
  hovered = null;
  selected = {id:item.id,lane};
  setPage('timeline');
  requestAnimationFrame(() => {
    const target = document.querySelector(`.card[data-id="${item.id}"][data-lane="${lane}"]`);
    target?.scrollIntoView({block:'nearest',inline:'center'});
    target?.focus({preventScroll:true});
  });
}
async function complete(item) {
  if (!healthy || item.finished) return;
  const now = stamp();
  if (Date.parse(now) < Date.parse(item.created)) {
    toast('当前系统时间早于这条待办的记录时间。请校准系统时钟。');
    return;
  }
  item.finished = now;
  if (state.prefs.doneMode === 'manual') {
    const day = dayOf(now);
    const order = state.prefs.manual.done[day] || (state.prefs.manual.done[day] = []);
    if (!order.includes(item.id)) order.push(item.id);
  }
  hovered = null;
  renderBoard();
  persist();
  toast('已完成，归入今天的已办。', '查看已办', () => reveal(item, 'done'));
}
function undoComplete(item) {
  if (!healthy || !item.finished) return;
  item.finished = null;
  reveal(item, 'todo');
  persist();
  toast('已恢复为未完成待办。');
}
function zoomFactor() { return state.prefs.zoom / 100; }
function columnLayout() {
  const p = state.prefs;
  const scaled = period.map((day) => (p.columnWidths[dateKey(day)] || p.columnSize) * zoomFactor());
  const unsized = period.filter((day) => !p.columnWidths[dateKey(day)]).length;
  const available = $('scroller').clientWidth;
  const free = (view === 'day' || (view === 'week' && p.fitColumns)) && unsized ?
    Math.max(0, available - scaled.reduce((n, size) => n + size, 0)) / unsized : 0;
  return scaled.map((size, index) => size + (p.columnWidths[dateKey(period[index])] ? 0 : free));
}
function resizeWindowForView() {
  if (!['day','week'].includes(view) || typeof window.resizeTo !== 'function') return;
  const units = period.length ? period : getPeriod();
  const factor = zoomFactor();
  const columns = units.map((day) => (state.prefs.columnWidths[dateKey(day)] || state.prefs.columnSize) * factor);
  const pageStyle = getComputedStyle($('timelinePage'));
  const chromeWidth = Math.max(18,window.outerWidth - document.documentElement.clientWidth);
  const padding = parseFloat(pageStyle.paddingLeft) + parseFloat(pageStyle.paddingRight);
  const extra = view === 'day' ? 56 : 24;
  const minimum = view === 'day' ? 620 : 900;
  const maximum = Math.max(360,screen.availWidth - 28);
  const desired = Math.ceil(columns.reduce((sum,value) => sum + value,0) + padding + chromeWidth + extra);
  const width = Math.min(maximum,Math.max(Math.min(minimum,maximum),desired));
  const height = window.outerHeight || window.innerHeight;
  try { window.resizeTo(width,height); } catch (_) {}
}
function applyGridSizes(lane) {
  if (lane === 'column') {
    const columns = columnLayout();
    const value = columns.map((width) => width + 'px').join(' ');
    for (const id of ['sheet','todoSheet']) $(id).style.setProperty('--columns', value);
    for (const empty of document.querySelectorAll('.empty')) empty.style.width = $('scroller').clientWidth + 'px';
    return;
  }
  const grid = $(lane + 'Grid');
  const rows = Array.from({length:Number(grid.dataset.rows || 1)}, (_, index) =>
    ((state.prefs.rowHeights[lane + ':' + index] || state.prefs.rowSize) * zoomFactor()) + 'px');
  const floor = lane === 'done' ? 216 : 105;
  if (Number(grid.dataset.rows) <= 1 && !state.prefs.rowHeights[lane + ':0']) {
    rows.push('minmax(calc(' + Math.max(0, floor - state.prefs.rowSize) + 'px * var(--zoom)), 1fr)');
  }
  grid.style.gridTemplateRows = rows.join(' ');
}
function changeSize(axis, lane, key, size) {
  const map = axis === 'column' ? state.prefs.columnWidths : state.prefs.rowHeights;
  const [min, max] = axis === 'column' ? [100,480] : [82,360];
  map[key] = Math.round(Math.min(max, Math.max(min, size)));
  applyGridSizes(axis === 'column' ? axis : lane);
}
function resizeHandle(axis, lane, key, value, label, tabbable = true) {
  const handle = element('div', axis === 'column' ? 'resize-col' : 'resize-row');
  handle.tabIndex = tabbable ? 0 : -1;
  handle.setAttribute('role', 'separator');
  handle.setAttribute('aria-orientation', axis === 'column' ? 'vertical' : 'horizontal');
  handle.setAttribute('aria-label', label);
  handle.title = label;
  const initial = () => {
    if (axis === 'row') return state.prefs.rowHeights[key] || state.prefs.rowSize;
    return columnLayout()[value] / zoomFactor();
  };
  const coordinate = (event) => axis === 'column' ? event.clientX : event.clientY;
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || activeResize || !healthy) return;
    event.preventDefault();
    const start = coordinate(event);
    const base = initial();
    const pointer = event.pointerId;
    activeResize = true;
    let changed = false;
    handle.classList.add('resizing');
    handle.setPointerCapture(pointer);
    const move = (next) => {
      if (next.pointerId !== pointer) return;
      const delta = coordinate(next) - start;
      if (!changed && Math.abs(delta) < 2) return;
      changed = true;
      changeSize(axis, lane, key, base + delta / zoomFactor());
    };
    const end = (next) => {
      if (next.pointerId !== pointer) return;
      activeResize = false;
      handle.classList.remove('resizing');
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      handle.removeEventListener('lostpointercapture', end);
      if (changed) persist();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
    handle.addEventListener('lostpointercapture', end);
  });
  handle.addEventListener('keydown', (event) => {
    const steps = axis === 'column' ? {ArrowLeft:-8, ArrowRight:8} : {ArrowUp:-8, ArrowDown:8};
    if (!steps[event.key] || !healthy) return;
    event.preventDefault();
    changeSize(axis, lane, key, initial() + steps[event.key]);
    persist();
  });
  return handle;
}
function dayHeading(date, index, today, lane) {
  const key = dateKey(date);
  const heading = element('div', 'day' + (key === today ? ' today' : ''));
  const dateNumber = element('time', 'day-num', pad(date.getDate()));
  dateNumber.dateTime = key;
  const meta = element('span', 'day-meta');
  meta.append(element('b', '', weekdays[date.getDay()]), element('span', '', key === today ? '今天' : date.getMonth() + 1 + ' 月'));
  heading.append(dateNumber, meta, resizeHandle('column', lane, key, index, '调整 ' + key + ' 的列宽'));
  return heading;
}
function mapVisibleItems() {
  const keys = new Set(period.map(dateKey));
  const done = new Map(period.map((day) => [dateKey(day), []]));
  const todo = new Map(period.map((day) => [dateKey(day), []]));
  let completed = 0;
  let openVisible = 0;
  let openTotal = 0;
  for (const item of state.items) {
    if (item.kind === 'todo') {
      const todoDay = dayOf(item.created);
      todo.get(todoDay)?.push(item);
      if (!item.finished) {
        openTotal++;
        if (keys.has(todoDay)) openVisible++;
      }
    }
    if (item.kind === 'done' || item.finished) {
      const doneDay = shownDate(item, 'done');
      done.get(doneDay)?.push(item);
      if (keys.has(doneDay)) completed++;
    }
  }
  return {done, todo, completed, openVisible, openTotal};
}
function buildTrack(lane, today, bucket) {
  const track = $(lane + 'Grid');
  const columns = [...bucket].map(([key, items]) => [key, sortedItems(items, lane, key).filter((item) =>
    !(dragging?.active && dragging.lane === lane && dragging.key === key && dragging.id === item.id))]);
  const visibleColumns = columns.map(([key, items]) => {
    const limit = expandedRows.get(lane + ':' + key) || itemsPerPage;
    const visible = items.slice(0, limit);
    const hasSlot = !!(dragging?.active && dragging.lane === lane && dragging.key === key && dragging.slotIndex !== null && dragging.slotIndex !== undefined);
    const slotIndex = hasSlot ? Math.min(dragging.slotIndex,visible.length) : -1;
    return {key, items, visible, hasSlot, slotIndex};
  });
  const rows = Math.max(1, ...visibleColumns.map(({items,visible,hasSlot}) => visible.length + Number(hasSlot) + Number(visible.length < items.length)));
  const total = [...bucket.values()].reduce((sum,items) => sum + items.length,0);
  const body = document.createDocumentFragment();
  track.dataset.rows = rows;
  const singleFiller = rows === 1 && !state.prefs.rowHeights[lane + ':0'];
  for (let row = 0; row < rows + Number(singleFiller); row++) {
    visibleColumns.forEach(({key,items,visible,hasSlot,slotIndex}, column) => {
      const day = period[column].getDay();
      const classes = 'cell' + (day === 0 || day === 6 ? ' weekend' : '') +
        (key === today ? ' today' : '') + (row === rows ? ' filler' : '');
      const cell = element('div', classes);
      cell.style.gridColumn = column + 1;
      cell.style.gridRow = row + 1;
      cell.dataset.lane = lane;
      cell.dataset.date = key;
      cell.dataset.row = row;
      if (row < rows) {
        const showSlot = hasSlot && row === slotIndex;
        const visibleIndex = row - Number(hasSlot && row > slotIndex);
        if (showSlot) cell.append(dragSlot(slotIndex));
        else if (visible[visibleIndex]) cell.append(cardFor(visible[visibleIndex], lane, key, items, visibleIndex));
        else if (visibleIndex === visible.length && visible.length < items.length) {
          const remaining = items.length - visible.length;
          const more = element('button','more-cards', '再显示 ' + Math.min(remaining,itemsPerPage) + ' 件 · 还剩 ' + remaining + ' 件');
          more.type = 'button';
          more.addEventListener('click', () => {
            expandedRows.set(lane + ':' + key, visible.length + itemsPerPage);
            renderBoard();
          });
          cell.append(more);
        }
        cell.append(resizeHandle('row', lane, lane + ':' + row, row, '调整第 ' + (row + 1) + ' 行高度', column === 0));
      }
      body.append(cell);
    });
  }
  if (total === 0) {
    const empty = element('div', 'empty');
    empty.style.gridRow = '1 / span ' + (rows + Number(singleFiller));
    const label = lane === 'done' ? '这段时间还没有已办事项' : '这段时间还没有待办事项';
    empty.append(symbol(lane === 'done' ? 'calendar' : 'list', 'empty-icon'), element('strong','',label));
    if (lane === 'done') empty.append(element('span', '', '手动记录一件已办，或从待办中标记完成。'));
    body.append(empty);
  }
  track.replaceChildren(body);
  applyGridSizes(lane);
  return total;
}
function formatPeriod() {
  const first = period[0];
  const last = period.at(-1);
  const yearMonth = first.getFullYear() + ' 年 ' + (first.getMonth() + 1) + ' 月';
  if (view === 'month') return yearMonth;
  if (view === 'day') return yearMonth + ' ' + first.getDate() + ' 日 · ' + weekdays[first.getDay()];
  if (first.getMonth() === last.getMonth()) return yearMonth + ' ' + first.getDate() + '–' + last.getDate() + ' 日';
  const tail = (first.getFullYear() === last.getFullYear() ? '' : last.getFullYear() + ' 年 ') + (last.getMonth() + 1) + ' 月 ' + last.getDate() + ' 日';
  return yearMonth + ' ' + first.getDate() + ' 日 – ' + tail;
}
function syncReturnCurrent(today) {
  const chosen = period[0];
  const current = dateFor(today);
  let matches;
  if (view === 'month') {
    matches = chosen.getFullYear() === current.getFullYear() && chosen.getMonth() === current.getMonth();
  } else if (view === 'week') {
    current.setDate(current.getDate() - (current.getDay() + 6) % 7);
    matches = dateKey(chosen) === dateKey(current);
  } else {
    matches = dateKey(chosen) === today;
  }
  const button = $('returnCurrent');
  const unit = view === 'month' ? '本月' : view === 'week' ? '本周' : '今天';
  button.hidden = matches;
  button.querySelector('span').textContent = '回到' + unit;
  button.title = '回到' + unit;
  button.setAttribute('aria-label','回到' + unit);
}
function renderBoard(resetScroll = false) {
  if (page !== 'timeline') return;
  const today = dateKey(new Date());
  document.body.classList.toggle('day-mode',view === 'day');
  period = getPeriod();
  syncReturnCurrent(today);
  const doneScroll = $('scroller').scrollLeft;
  $('periodTitle').textContent = formatPeriod();
  $('goToday').textContent = view === 'day' ? period[0].getDate() + ' 日' :
    view === 'week' ? period[0].getMonth() + 1 + '/' + period[0].getDate() + '–' + period.at(-1).getDate() :
      period[0].getFullYear() + ' 年 ' + (period[0].getMonth() + 1) + ' 月';
  $('goToday').title = '返回今天';
  $('dateJump').value = dateKey(anchor);
  for (const unit of ['month','week','day']) $(unit + 'View').setAttribute('aria-pressed', String(unit === view));
  const unitText = view === 'week' ? '周' : view === 'month' ? '月' : '日';
  for (const [id, label] of [['prevPeriod','上一' + unitText],['nextPeriod','下一' + unitText]]) {
    $(id).setAttribute('aria-label', label);
    $(id).title = label;
  }
  $('toggleTodo').setAttribute('aria-expanded', String(todoOpen));
  $('todoChevron').innerHTML = graphic(todoOpen ? 'up' : 'down');
  $('todoPanel').hidden = !todoOpen;
  $('todoGrid').hidden = !todoOpen;
  const buckets = mapVisibleItems();
  $('dayHeaders').replaceChildren(...period.map((day,index) => dayHeading(day,index,today,'done')));
  const completed = buildTrack('done', today, buckets.done);
  if (todoOpen) {
    $('todoHeaders').replaceChildren(...period.map((day,index) => dayHeading(day,index,today,'todo')));
    buildTrack('todo', today, buckets.todo);
  }
  $('periodSummary').textContent = '已办 ' + completed + ' 件 · 待办 ' + buckets.openVisible + ' 件';
  $('doneCount').textContent = completed + ' 件';
  $('todoCount').textContent = buckets.openVisible + ' 件未完成';
  $('todoHint').textContent = '已完成的待办留在原日期。全部未完成 ' + buckets.openTotal + ' 件。';
  for (const lane of ['done','todo']) {
    const mode = state.prefs[lane + 'Mode'];
    const ascending = state.prefs[lane + 'Direction'] === 'asc';
    $(lane + 'Mode').value = mode;
    $(lane + 'Direction').textContent = ascending ? '从早到晚 ↑' : '从晚到早 ↓';
    $(lane + 'Direction').disabled = mode === 'manual';
  }
  $('toolbarZoom').value = String(state.prefs.zoom);
  syncSortDropdown($('toolbarZoom'));
  $('boardHint').textContent = [state.prefs.doneMode,state.prefs.todoMode].includes('manual') ?
    '拖动同日卡片，或用 Alt + ↑ / ↓ 排序' : '卡片色彩随记录时段渐变';
  applyGridSizes('column');
  $('scroller').scrollLeft = resetScroll ? 0 : doneScroll;
  $('todoScroller').scrollLeft = $('scroller').scrollLeft;
  paintSelection();
}
function locateDay(date, align = 'center') {
  const index = period.findIndex((day) => dateKey(day) === dateKey(date));
  if (index < 0) return;
  const widths = columnLayout();
  const x = widths.slice(0,index).reduce((sum,width) => sum + width,0);
  const offset = align === 'center' ? ($('scroller').clientWidth - widths[index]) / 2 : 0;
  $('scroller').scrollLeft = x - offset;
  $('todoScroller').scrollLeft = $('scroller').scrollLeft;
}
function navigateBy(step) {
  anchor = view === 'week' ? plusDays(anchor, step * 7) : view === 'day' ? plusDays(anchor, step) :
    new Date(anchor.getFullYear(), anchor.getMonth() + step, 1, 12);
  hovered = selected = null;
  renderBoard(true);
}
function setToday() {
  anchor = new Date();
  hovered = selected = null;
  renderBoard(true);
  locateDay(anchor);
}
function openEditor(lane, item = null) {
  if (!healthy) return;
  editing = {lane,item};
  $('editorTitle').textContent = item ? '编辑事项' : lane === 'todo' ? '添加待办' : '记录已办';
  $('itemTitle').value = item?.title || '';
  $('itemNote').value = item?.note || '';
  $('deleteItem').hidden = !item;
  $('editorError').hidden = true;
  $('editorTimes').replaceChildren(...(item ? datesFor(item) : ['记录时间在保存时自动生成。']).map((line) => element('p','',line)));
  $('editor').showModal();
  paintSelection();
  $('itemTitle').focus();
}
function ask(title, description) {
  const dialog = $('confirmDialog');
  $('confirmTitle').textContent = title;
  $('confirmText').textContent = description;
  dialog.returnValue = 'cancel';
  dialog.showModal();
  return new Promise((resolve) => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), {once:true}));
}
function editSave(event) {
  event.preventDefault();
  if (!editing || !healthy || formBusy) return;
  const title = $('itemTitle').value.trim();
  if (!title) {
    $('editorError').textContent = '请输入事项名称。';
    $('editorError').hidden = false;
    $('itemTitle').focus();
    return;
  }
  const note = $('itemNote').value.trim();
  const lane = editing.lane;
  let item = editing.item;
  if (item) {
    item.title = title;
    item.note = note;
  } else {
    item = {id:crypto.randomUUID(), kind:lane, title, note, created:stamp(), finished:null};
    state.items.push(item);
  }
  $('editor').close();
  reveal(item, lane);
  persist();
}
async function deleteItem() {
  const item = editing?.item;
  if (!item || !healthy || formBusy) return;
  formBusy = true;
  try {
    const label = item.finished ? '这会同时删除原待办及对应的已办记录。' : '此事项将从时间轴移除。';
    if (!await ask('删除这条事项？', label)) return;
    state.items = state.items.filter((entry) => entry.id !== item.id);
    for (const lane of ['done','todo']) {
      for (const order of Object.values(state.prefs.manual[lane])) {
        const index = order.indexOf(item.id);
        if (index >= 0) order.splice(index, 1);
      }
    }
    selected = hovered = null;
    $('editor').close();
    renderBoard();
    persist();
    toast('事项已删除。');
  } finally {
    formBusy = false;
  }
}
function syncAppearanceInputs() {
  const p = state.prefs;
  for (const button of $('themes').children) button.setAttribute('aria-pressed', String(p.theme === button.dataset.theme));
  $('fontSize').value = String(p.fontSize);
  $('fontColor').value = p.fontColor || getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
  $('resetColor').disabled = !healthy || !p.fontColor;
  $('settingsZoom').value = String(p.zoom);
  syncSortDropdown($('settingsZoom'));
}
function showBackgroundOptions() {
  const background = state.prefs.background;
  document.querySelectorAll('[data-background]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.background === background.mode));
    button.disabled = !healthy;
  });
  $('backgroundColorFields').hidden = background.mode !== 'color';
  $('backgroundImageFields').hidden = background.mode !== 'image';
  $('backgroundImageOptions').hidden = !background.image;
  $('backgroundColor').value = background.color;
  $('backgroundFit').value = background.fit;
  $('backgroundStrength').value = String(background.strength);
  $('backgroundStrengthLabel').value = background.strength + '%';
  $('chooseBackgroundImage').disabled = !healthy || imageLoading;
  $('chooseBackgroundImage').lastElementChild.textContent = imageLoading ? '正在导入' : background.image ? '更换图片' : '选择图片';
  $('removeBackgroundImage').hidden = !background.image;
  $('removeBackgroundImage').disabled = imageLoading;
}
function fillSettings() {
  const p = state.prefs;
  syncAppearanceInputs();
  showBackgroundOptions();
  $('defaultView').value = p.defaultView;
  $('columnSize').value = p.columnSize;
  $('rowSize').value = p.rowSize;
  $('fitColumns').checked = p.fitColumns;
  $('introMessage').value = p.introMessage;
  $('introEnabled').checked = p.introEnabled;
  $('soundEffects').checked = p.soundEffects;
}
function updateBackground(changes) {
  if (!healthy) return Promise.resolve(false);
  Object.assign(state.prefs.background, changes);
  applyBackground(state.prefs.background);
  showBackgroundOptions();
  return persist();
}
async function importBackgroundImage(file) {
  if (!file || !healthy || imageLoading) return;
  if (file.size > 24 * 1024 * 1024) {
    toast('请选择 24 MB 以内的图片。');
    return;
  }
  if (!imageFormats.includes(file.type) && !/\.(?:png|jpe?g|webp|bmp|avif)$/i.test(file.name)) {
    toast('请选择 PNG、JPG、WebP、BMP 或 AVIF 图片。');
    return;
  }
  imageLoading = true;
  const originalBackground = state.prefs.background;
  showBackgroundOptions();
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    if (state.prefs.background !== originalBackground) return;
    const scale = Math.min(1, 2160 / Math.max(bitmap.width, bitmap.height));
    const canvas = element('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('无法处理图片。');
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82,0.68,0.50]) {
      const image = canvas.toDataURL('image/webp', quality);
      if (validWallpaper(image)) {
        if (await updateBackground({image})) toast('背景图片已保存。');
        return;
      }
    }
    throw new Error('图片压缩后仍然过大，请换一张较小的图片。');
  } catch (error) {
    toast(error.name === 'InvalidStateError' ? '无法读取此图片，请换一张图片。' : error.message);
  } finally {
    bitmap?.close();
    imageLoading = false;
    showBackgroundOptions();
  }
}
function updateSetting(key, value) {
  if (!healthy) return;
  state.prefs[key] = value;
  if (key === 'defaultView') view = value;
  applyAppearance();
  if (page === 'settings') syncAppearanceInputs();
  else renderBoard();
  persist();
}
function applySize() {
  const column = numeric($('columnSize').valueAsNumber,100,480);
  const row = numeric($('rowSize').valueAsNumber,82,360);
  if (!column || !row) {
    toast('列宽请输入 100–480，行高请输入 82–360。');
    return;
  }
  Object.assign(state.prefs, {columnSize:column, rowSize:row, fitColumns:false, columnWidths:{}, rowHeights:{}});
  fillSettings();
  persist();
  toast('已将尺寸应用到全部行列。');
}
function setupEvents() {
  document.addEventListener('pointermove', moveManualDrag, {passive:false});
  document.addEventListener('pointerup', finishManualDrag);
  document.addEventListener('pointercancel', finishManualDrag);
  document.addEventListener('dragstart', (event) => { if (event.target.closest('.card[data-manual]')) event.preventDefault(); });
  for (const node of document.querySelectorAll('[data-icon]')) node.innerHTML = graphic(node.dataset.icon);
  for (const id of ['doneMode','todoMode','toolbarZoom','settingsZoom']) enhanceSortDropdown($(id));
  $('themes').replaceChildren(...themes.map(([key,label,color]) => {
    const button = element('button');
    const swatch = element('span','swatch');
    button.dataset.theme = key;
    swatch.style.setProperty('--swatch',color);
    button.append(swatch, element('span','',label));
    button.addEventListener('click', () => updateSetting('theme', key));
    return button;
  }));
  document.querySelectorAll('[data-background]').forEach((button) => {
    button.addEventListener('click', () => updateBackground({mode:button.dataset.background}));
  });
  $('backgroundColor').addEventListener('input', () => {
    applyBackground({...state.prefs.background, color:$('backgroundColor').value});
  });
  $('backgroundColor').addEventListener('change', () => updateBackground({color:$('backgroundColor').value}));
  $('chooseBackgroundImage').addEventListener('click', () => $('backgroundImage').click());
  $('backgroundImage').addEventListener('change', (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    importBackgroundImage(file);
  });
  $('removeBackgroundImage').addEventListener('click', () => updateBackground({image:''}));
  $('backgroundFit').addEventListener('change', () => updateBackground({fit:$('backgroundFit').value}));
  $('backgroundStrength').addEventListener('input', () => {
    const strength = Number($('backgroundStrength').value);
    $('backgroundStrengthLabel').value = strength + '%';
    applyBackground({...state.prefs.background, strength});
  });
  $('backgroundStrength').addEventListener('change', () => updateBackground({strength:Number($('backgroundStrength').value)}));
  $('introMessage').addEventListener('change', () => {
    const message = Array.from($('introMessage').value.trim()).slice(0,60).join('');
    updateSetting('introMessage', message || defaultPrefs.introMessage);
    $('introMessage').value = message || defaultPrefs.introMessage;
  });
  $('introEnabled').addEventListener('change', () => updateSetting('introEnabled', $('introEnabled').checked));
  $('soundEffects').addEventListener('change', () => updateSetting('soundEffects', $('soundEffects').checked));
  $('replayWelcome').addEventListener('click', () => showWelcome(true));
  $('skipWelcome').addEventListener('click', closeWelcome);
  $('welcome').addEventListener('cancel', (event) => {
    event.preventDefault();
    closeWelcome();
  });
  $('previewStepSound').addEventListener('click', () => {
    const previous = state.prefs.soundEffects;
    if (!previous) { state.prefs.soundEffects = true; playSound('step'); state.prefs.soundEffects = false; }
    else playSound('step');
  });
  for (const button of document.querySelectorAll('[data-page]')) {
    button.addEventListener('click', () => setPage(button.dataset.page));
  }
  document.querySelector('.brand').addEventListener('click', (event) => { event.preventDefault(); setPage('timeline'); });
  $('backTimeline').addEventListener('click', () => setPage('timeline'));
  $('goToday').addEventListener('click', setToday);
  $('returnCurrent').addEventListener('click', setToday);
  $('prevPeriod').addEventListener('click', () => navigateBy(-1));
  $('nextPeriod').addEventListener('click', () => navigateBy(1));
  $('dateJump').addEventListener('change', () => {
    if (!$('dateJump').value) return;
    anchor = dateFor($('dateJump').value);
    if (!Number.isFinite(anchor.valueOf()) || anchor.getFullYear() < 1900 || anchor.getFullYear() > 9998) {
      setToday();
      return;
    }
    hovered = selected = null;
    renderBoard(true);
    locateDay(anchor);
  });
  document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => {
    view = button.dataset.view;
    hovered = selected = null;
    renderBoard(true);
    locateDay(anchor);
    resizeWindowForView();
  }));
  for (const lane of ['done','todo']) {
    const mode = $(lane + 'Mode');
    mode.addEventListener('change', () => {
      updateSetting(lane + 'Mode', mode.value);
      syncSortDropdown(mode);
    });
    $(lane + 'Direction').addEventListener('click', () => updateSetting(lane + 'Direction', state.prefs[lane + 'Direction'] === 'asc' ? 'desc' : 'asc'));
  }
  for (const id of ['toolbarZoom','settingsZoom']) {
    const control = $(id);
    control.addEventListener('change', () => {
      updateSetting('zoom', Number(control.value));
      syncSortDropdown(control);
    });
  }
  $('toggleTodo').addEventListener('click', () => { todoOpen = !todoOpen; hovered = null; renderBoard(); });
  $('addDone').addEventListener('click', () => openEditor('done'));
  $('addTodo').addEventListener('click', () => openEditor('todo'));
  $('editForm').addEventListener('submit', editSave);
  $('deleteItem').addEventListener('click', deleteItem);
  $('closeEditor').addEventListener('click', () => $('editor').close());
  $('cancelEditor').addEventListener('click', () => $('editor').close());
  $('editor').addEventListener('close', () => { editing = null; paintSelection(); });
  $('editor').addEventListener('cancel', (event) => { if (formBusy) event.preventDefault(); });
  $('inspector').addEventListener('pointerenter', () => { clearTimeout(hoverTimer); hovered = null; paintSelection(); });
  document.addEventListener('keydown', (event) => {
    if ($('welcome').open) return;
    if (event.key === 'Escape' && !$('editor').open && !$('confirmDialog').open) {
      hovered = selected = null;
      paintSelection();
    }
  });
  for (const [source,target] of [['scroller','todoScroller'],['todoScroller','scroller']]) {
    $(source).addEventListener('scroll', () => {
      if (syncing || !todoOpen) return;
      syncing = true;
      $(target).scrollLeft = $(source).scrollLeft;
      syncing = false;
    }, {passive:true});
  }
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(layoutFrame);
    layoutFrame = requestAnimationFrame(() => { if (page === 'timeline') applyGridSizes('column'); });
  });
  observer.observe($('scroller'));
  for (const part of moments) {
    const item = element('span', part.cls);
    item.append(symbol(part.icon), element('b','',part.label));
    item.title = ['05:00–08:59','09:00–10:59','11:00–13:59','14:00–17:59','18:00–次日 04:59'][moments.indexOf(part)];
    $('dayLegend').append(item);
  }
  $('fontSize').replaceChildren(...fontSizes.map((size) => {
    const option = element('option', '', size + ' 磅');
    option.value = String(size);
    return option;
  }));
  $('defaultView').addEventListener('change', () => updateSetting('defaultView', $('defaultView').value));
  $('fontSize').addEventListener('change', () => updateSetting('fontSize', Number($('fontSize').value)));
  $('fontColor').addEventListener('input', () => document.documentElement.style.setProperty('--card-text',$('fontColor').value));
  $('fontColor').addEventListener('change', () => updateSetting('fontColor', $('fontColor').value));
  $('resetColor').addEventListener('click', () => updateSetting('fontColor',''));
  $('fitColumns').addEventListener('change', () => updateSetting('fitColumns', $('fitColumns').checked));
  $('applySize').addEventListener('click', () => { if (healthy) applySize(); });
}
function examples() {
  const monday = new Date();
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  function at(day,hour,minute) {
    const value = plusDays(monday,day);
    value.setHours(hour,minute,0,0);
    return stamp(value);
  }
  return [
    ['done','整理一周读书笔记','摘录三段，记下页码',0,8,35],
    ['done','更新设计稿','把反馈合并进第二轮',1,9,20],
    ['done','午间散步','沿街走了一圈',1,12,40],
    ['todo','交付项目周报','附上本周进度清单',2,10,15,3,10,30],
    ['done','对齐下周安排','已记录会议决定',3,15,10],
    ['done','归档本月照片','按拍摄日期整理',4,20,5],
    ['todo','准备下周阅读清单','先整理书签',4,16,15],
    ['done','整理桌面和书架','',5,11,45]
  ].map(([kind,title,note,day,hour,minute,finishedDay,finishedHour,finishedMinute], index) => ({
    id:'example-' + index, kind, title, note, created:at(day,hour,minute),
    finished:finishedDay === undefined ? null : at(finishedDay,finishedHour,finishedMinute)
  }));
}
function closeWelcome() {
  const welcome = $('welcome');
  if (!welcome.open || welcome.classList.contains('leaving')) return;
  cancelAnimationFrame(welcomeFrame);
  clearTimeout(welcomeTimer);
  clearTimeout(welcomeMessageTimer);
  const finish = () => {
    welcome.close();
    welcome.classList.remove('shown','revealed','leaving');
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    finish();
  } else {
    welcome.classList.add('leaving');
    window.setTimeout(finish, 260);
  }
}
function showWelcome(force = false) {
  const welcome = $('welcome');
  if (welcome.open || (!force && (!healthy || demo || !state.prefs.introEnabled))) return;
  const message = state.prefs.introMessage || defaultPrefs.introMessage;
  const greeting = $('welcomeMessage');
  greeting.textContent = message;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealDelay = reducedMotion ? 0 : 1540;
  const fadeDuration = reducedMotion ? 0 : 460;
  const readingHold = Math.max(1800,Math.min(5200,Array.from(message).length * 95));
  greeting.setAttribute('aria-hidden',String(!reducedMotion));
  welcome.showModal();
  welcomeFrame = requestAnimationFrame(() => {
    welcome.classList.add('shown');
    welcomeMessageTimer = window.setTimeout(() => {
      greeting.removeAttribute('aria-hidden');
      welcome.classList.add('revealed');
    },revealDelay);
    welcomeTimer = window.setTimeout(closeWelcome,revealDelay + fadeDuration + readingHold);
  });
}
function syncSortDropdown(select) {
  const wrap = select.closest('.select-wrap');
  const trigger = wrap?.querySelector('.sort-trigger');
  if (!trigger) return;
  const active = [...select.options].find((option) => option.value === select.value);
  trigger.querySelector('.sort-label').textContent = active?.textContent || '';
  wrap.querySelectorAll('.sort-option').forEach((option) => {
    const picked = option.dataset.value === select.value;
    option.setAttribute('aria-selected',String(picked));
    option.classList.toggle('is-current',picked);
  });
}
function enhanceSortDropdown(select) {
  const wrap = select.closest('.select-wrap');
  if (!wrap) return;
  select.classList.add('sort-native');
  const trigger = element('button','sort-trigger');
  trigger.type = 'button';
  trigger.setAttribute('aria-haspopup','listbox');
  trigger.setAttribute('aria-expanded','false');
  const label = element('span','sort-label');
  const chevron = element('span','sort-chevron');
  chevron.innerHTML = graphic('down');
  trigger.append(label,chevron);
  const menu = element('div','sort-menu');
  menu.setAttribute('role','listbox');
  menu.setAttribute('aria-label',select.getAttribute('aria-label') || '排序方式');
  for (const option of select.options) {
    const row = element('button','sort-option');
    row.type = 'button';
    row.dataset.value = option.value;
    row.setAttribute('role','option');
    row.append(element('span','sort-option-label',option.textContent),element('span','sort-check'));
    row.addEventListener('click',() => {
      select.value = option.value;
      select.dispatchEvent(new Event('change',{bubbles:true}));
      wrap.classList.remove('is-open');
      trigger.setAttribute('aria-expanded','false');
      trigger.focus();
    });
    menu.append(row);
  }
  trigger.addEventListener('click',() => {
    const open = !wrap.classList.contains('is-open');
    document.querySelectorAll('.select-wrap.is-open').forEach((other) => {
      other.classList.remove('is-open');
      other.querySelector('.sort-trigger')?.setAttribute('aria-expanded','false');
    });
    wrap.classList.toggle('is-open',open);
    trigger.setAttribute('aria-expanded',String(open));
    if (open) {
      const rect = trigger.getBoundingClientRect();
      const menuHeight = menu.scrollHeight || 120;
      const width = Math.max(rect.width,145);
      const left = Math.min(window.innerWidth - width - 8,Math.max(8,rect.right - width));
      const top = rect.bottom + menuHeight + 10 <= window.innerHeight ? rect.bottom + 6 : Math.max(8,rect.top - menuHeight - 6);
      menu.style.left = left + 'px';
      menu.style.top = top + 'px';
      menu.style.minWidth = width + 'px';
      menu.querySelector('.is-current')?.focus();
    }
  });
  trigger.addEventListener('keydown',(event) => {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      trigger.click();
      menu.querySelector('.is-current')?.focus();
    }
    if (event.key === 'Escape') { wrap.classList.remove('is-open'); trigger.setAttribute('aria-expanded','false'); }
  });
  menu.addEventListener('keydown',(event) => {
    const rows = [...menu.querySelectorAll('.sort-option')];
    const index = rows.indexOf(document.activeElement);
    if (event.key === 'Escape') { wrap.classList.remove('is-open'); trigger.setAttribute('aria-expanded','false'); trigger.focus(); }
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      rows[(index + (event.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length]?.focus();
    }
  });
  wrap.append(trigger,menu);
  syncSortDropdown(select);
  document.addEventListener('pointerdown',(event) => {
    if (!wrap.contains(event.target)) {
      wrap.classList.remove('is-open');
      trigger.setAttribute('aria-expanded','false');
    }
  });
  window.addEventListener('scroll',() => {
    if (wrap.classList.contains('is-open')) {
      wrap.classList.remove('is-open');
      trigger.setAttribute('aria-expanded','false');
    }
  },true);
}
async function init() {
  setupEvents();
  try {
    const response = demo ? {state:null} : await rpc('load');
    if (response.state) state = readState(response.state);
    if (demo) state.items = examples();
    healthy = true;
    saveStatus(demo ? '示例数据' : response.state ? '已保存到本机' : '本地记录', 'ready');
  } catch (error) {
    healthy = false;
    for (const id of ['addDone','addTodo','applySize']) $(id).disabled = true;
    saveStatus('数据载入失败', 'error');
    toast(error.message, '', null, 15000);
  }
  view = state.prefs.defaultView;
  applyAppearance();
  renderBoard(true);
  locateDay(anchor);
  resizeWindowForView();
  showWelcome();
  let previousToday = dateKey(new Date());
  setInterval(() => {
    const today = dateKey(new Date());
    if (today === previousToday) return;
    const followToday = dateKey(anchor) === previousToday;
    previousToday = today;
    if (followToday) anchor = new Date();
    if (page === 'timeline') {
      renderBoard(followToday);
      if (followToday) locateDay(anchor);
    }
  }, 30000);
}
init();
