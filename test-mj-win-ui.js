/* 截图牌型端到端回归：
 * 固定洗牌 → 玩家起手 14 张（含一张多余的 1万）→ 打掉 1万 → 三家 AI 各打一张
 * → 玩家摸到红中，补成「44万 6万8万 999条 56789筒 中中」→ 必须出现「胡」按钮。
 *
 * 注意：这里不直接改引擎内部状态；只替换 Math.random 控制 buildWall 的发牌顺序，
 * 其余回合、摸牌、渲染、按钮与结算都走真实对局代码。
 */
'use strict';

function makeEl() {
  const el = {
    className: '', textContent: '', style: { setProperty() {} },
    dataset: {}, children: [], _innerHTML: '',
    set innerHTML(v) {
      this._innerHTML = v;
      this.children = [];
      if (!v) return;
      const re = /<([a-zA-Z0-9_-]+)([^>]*)>/g;
      let m;
      while ((m = re.exec(v)) !== null) {
        const child = makeEl();
        child.tagName = m[1];
        const cls = m[2].match(/class="([^"]*)"/);
        if (cls) child.className = cls[1];
        const id = m[2].match(/id="([^"]*)"/);
        if (id) child.id = id[1];
        child.parentNode = this;
        this.children.push(child);
      }
    },
    get innerHTML() { return this._innerHTML; },
    listeners: {},
    classList: {
      set: new Set(),
      add(c) { this.set.add(c); },
      remove(c) { this.set.delete(c); },
      toggle(c, on) { if (on === undefined) { if (this.set.has(c)) this.set.delete(c); else this.set.add(c); } else if (on) this.set.add(c); else this.set.delete(c); },
      contains(c) { return this.set.has(c); },
    },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
    addEventListener(t, fn) { (this.listeners[t] || (this.listeners[t] = [])).push(fn); },
    removeEventListener(t, fn) { if (this.listeners[t]) this.listeners[t] = this.listeners[t].filter(f => f !== fn); },
    dispatch(t, ev) { (this.listeners[t] || []).forEach(fn => fn(ev || {})); },
    get firstChild() { return this.children[0] || null; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; },
    querySelector(sel) {
      const walk = node => {
        if (!node) return null;
        if (sel.startsWith('.') && node.className && node.className.split(/\s+/).includes(sel.slice(1))) return node;
        if (sel.startsWith('#') && node.id === sel.slice(1)) return node;
        for (const c of (node.children || [])) { const r = walk(c); if (r) return r; }
        return null;
      };
      return walk(this);
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = node => {
        if (!node) return;
        if (sel.startsWith('.') && node.className && node.className.split(/\s+/).includes(sel.slice(1))) out.push(node);
        for (const c of (node.children || [])) walk(c);
      };
      walk(this);
      return out;
    },
  };
  return el;
}

global.window = { addEventListener() {}, removeEventListener() {} };
global.document = {
  createElement: makeEl,
  querySelector: () => null,
  querySelectorAll: () => [],
};
global.localStorage = { _data: {}, getItem(k) { return this._data[k] || null; }, setItem(k, v) { this._data[k] = v; } };

const MJ = require('./mahjong.js');
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? ' — ' + extra : '')); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 构造只影响发牌的固定随机序列 ---------- */
function riggedShuffle(target) {
  const arr = [];
  for (let t = 0; t <= 27; t++) for (let k = 0; k < 4; k++) arr.push(t);
  const seq = [];
  for (let i = arr.length - 1; i >= 1; i--) {
    const j = arr.indexOf(target[i]);     // target[i] 必须仍在尚未固定的 0..i 中
    if (j < 0 || j > i) throw new Error('目标牌墙不是合法排列，index=' + i + ' j=' + j);
    seq.push((j + 0.5) / (i + 1));        // Math.floor(seq * (i+1)) === j，且避开边界取整误差
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (arr.some((x, i) => x !== target[i])) throw new Error('逆推洗牌序列未还原目标牌墙');
  return seq;
}

function buildTargetWall(initial, drawTile) {
  const pool = new Array(28).fill(4);
  for (const t of initial) pool[t]--;
  pool[drawTile]--;
  if (pool.some(n => n < 0)) throw new Error('固定起手用牌超出实体张数');

  // buildWall 之后牌墙下标 111..0，newGame 从末尾 pop。
  // 庄家/玩家(0)起手：111,107,...,63 共 13 张，再三家各 1 张后庄家额外 POP 下标 59。
  // 玩家首次出牌后：下家摸 58、对家摸 57、上家摸 56，玩家再次摸下标 55。
  const target = new Array(112);
  const p0 = [];
  for (let k = 0; k < 13; k++) p0.push(111 - 4 * k);
  p0.push(59);
  initial.forEach((t, i) => { target[p0[i]] = t; });
  target[55] = drawTile;

  const rest = [];
  for (let t = 0; t <= 27; t++) for (let k = 0; k < pool[t]; k++) rest.push(t);
  const free = [];
  for (let i = 0; i < 112; i++) if (target[i] === undefined) free.push(i);
  if (free.length !== rest.length) throw new Error('牌墙填充数量不符: ' + free.length + ' != ' + rest.length);
  // 其余 97 张只决定三家 AI 的起手和摸牌；找一个固定排列，保证三家 AI 摸牌后都不会先胡。
  // 用固定 LCG，不放宽断言、不依赖真实随机数，因此每次运行牌局完全一致。
  const aiDraw = [58, 57, 56];
  for (let attempt = 1; attempt <= 500; attempt++) {
    const pool2 = rest.slice();
    let seed = attempt * 2654435761 >>> 0;
    for (let i = pool2.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [pool2[i], pool2[j]] = [pool2[j], pool2[i]];
    }
    free.forEach((pos, i) => { target[pos] = pool2[i]; });
    let aiAlreadyWin = false;
    for (let s = 1; s <= 3 && !aiAlreadyWin; s++) {
      const hand = [];
      for (let k = 0; k < 13; k++) hand.push(target[111 - 4 * k - s]);
      hand.push(target[aiDraw[s - 1]]);
      if (MJ.win(hand, 0)) aiAlreadyWin = true;
    }
    if (!aiAlreadyWin) return target;
  }
  throw new Error('未能构造三家 AI 不先胡的固定牌墙');
}

(async () => {
  // 与截图完全相同的 14 张胡牌：44万 6万8万 999条 56789筒 中中
  const shotWin = [
    3, 3, 5, 7,
    17, 17, 17,
    22, 23, 24, 25, 26,
    27, 27,
  ];
  ok('固定起手前的纯逻辑：截图 14 张是胡牌', MJ.win(shotWin, 0) === true);
  const initial = shotWin.slice(0, -1).concat(0);  // 少一张红中，多一张 1万
  ok('固定起手 14 张不是胡牌', MJ.win(initial, 0) === false, initial.map(MJ.tileLabel).join(' '));

  const target = buildTargetWall(initial, MJ.LAIZI);
  const seq = riggedShuffle(target);
  let randomCall = 0;
  const origRandom = Math.random;
  Math.random = () => randomCall < seq.length ? seq[randomCall++] : 0.5;

  const statuses = [], ends = [];
  const host = makeEl();
  const inst = MJ.factory();
  inst.onDiffChange('easy');       // 简单 AI 不碰不杠，确保三次准确轮转回玩家
  try {
    inst.mount(host, {
      setStatus: s => statuses.push(String(s || '')),
      onGameEnd: who => ends.push(who),
      llm: () => Promise.reject(new Error('no-llm')),
    });
  } finally {
    Math.random = origRandom;
  }

  const actions = () => host.querySelector('.mj-actions');
  const buttonTexts = () => (actions() ? actions().children : []).map(b => b.textContent);
  const hasHu = () => buttonTexts().includes('胡');

  console.log('— 固定牌局：打 1万 → 三家AI → 摸红中 —');
  let st = window.__smokeState();
  ok('发牌脚本恰好驱动一次 111 步洗牌', randomCall === 111, String(randomCall));
  ok('起手为玩家回合 14 张，牌墙 59 张，全桌 112 张',
    st.phase === 'turn' && st.hands[0] === 14 && st.wall === 59 && st.total === 112, JSON.stringify({ phase: st.phase, hands: st.hands, wall: st.wall, total: st.total }));
  ok('摸到胡牌张之前没有「胡」按钮', !hasHu(), buttonTexts().join('|'));

  window.__mjDiscard(0);            // 排序后最左是多余的 1万
  st = window.__smokeState();
  ok('打掉多余 1万 后手牌回到 13 张，未提前成胡', st.hands[0] === 13 && !st.win, JSON.stringify({ hand: st.hands[0], win: st.win }));

  const deadline = Date.now() + 6500;
  while (!window.__smokeState().win && Date.now() < deadline) await sleep(40);
  st = window.__smokeState();
  const actionTexts = buttonTexts();
  console.log('  最终状态:', JSON.stringify({ phase: st.phase, win: st.win, hand: st.hands[0], wall: st.wall, status: statuses[statuses.length - 1], buttons: actionTexts }));
  ok('三家 AI 出牌后玩家摸到红中并进入自摸待胡阶段', st.phase === 'win' && st.win === true, JSON.stringify({ phase: st.phase, win: st.win, status: statuses[statuses.length - 1] }));
  ok('自摸后手牌为 14 张且全桌仍为 112 张', st.hands[0] === 14 && st.total === 112, JSON.stringify({ hand: st.hands[0], total: st.total }));
  ok('界面出现且仅出现一个「胡」按钮', actionTexts.length === 1 && actionTexts[0] === '胡' && hasHu(), actionTexts.join('|'));
  ok('状态栏提示自摸点「胡」结算', /自摸！点「胡」结算/.test(statuses[statuses.length - 1] || ''), statuses[statuses.length - 1]);

  const huBtn = actions().children.find(b => b.textContent === '胡');
  if (huBtn) huBtn.dispatch('click');
  st = window.__smokeState();
  ok('点「胡」后本局正常结算为玩家自摸', st.phase === 'over' && st.winner === 0 && ends[0] === 'player', JSON.stringify({ phase: st.phase, winner: st.winner, ends }));
  ok('结算后统计与积分入账', st.stats.win === 1 && st.stats.selfDraw === 1 && st.score[0] > 0, JSON.stringify({ stats: st.stats, score: st.score }));
  ok('结算状态明确显示自摸胡了', /自摸！你胡了/.test(statuses[statuses.length - 1] || ''), statuses[statuses.length - 1]);

  console.log('\n结果：' + pass + ' 通过，' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
