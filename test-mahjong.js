/* 麻将引擎单测（移植后回归）
 * 牌编码：0-8 万1-9，9-17 条1-9，18-26 筒1-9，27 红中（赖子）
 */
const MJ = require('./mahjong.js');

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? ' — ' + extra : '')); }
}
const T = {
  w: n => n - 1,                    // 万 n (1-9) -> 0-8
  s: n => 9 + n - 1,                // 条 n -> 9-17
  p: n => 18 + n - 1,               // 筒 n -> 18-26
  z: 27,                            // 红中（赖子）
};

console.log('— 牌面标签 —');
ok('1万 = 0', MJ.tileLabel(T.w(1)) === '1万', MJ.tileLabel(T.w(1)));
ok('9筒 = 26', MJ.tileLabel(T.p(9)) === '9筒', MJ.tileLabel(T.p(9)));
ok('红中 = 27', MJ.tileLabel(T.z) === '中', MJ.tileLabel(T.z));
ok('isLaizi(27)', MJ.isLaizi(T.z) === true);
ok('isLaizi(0) = false', MJ.isLaizi(T.w(1)) === false);

console.log('— 基本胡型：4 副 + 1 将（14 张）—');
// 4 刻子 + 1 将：111万 222万 333万 444万 + 55条
ok('4刻子+1将 = 胡', MJ.win([
  T.w(1), T.w(1), T.w(1),
  T.w(2), T.w(2), T.w(2),
  T.w(3), T.w(3), T.w(3),
  T.w(4), T.w(4), T.w(4),
  T.s(5), T.s(5),
], 0) === true);

// 4 顺子 + 1 将：123万 456万 789万 123条 + 55筒
ok('4顺子+1将 = 胡', MJ.win([
  T.w(1), T.w(2), T.w(3),
  T.w(4), T.w(5), T.w(6),
  T.w(7), T.w(8), T.w(9),
  T.s(1), T.s(2), T.s(3),
  T.p(5), T.p(5),
], 0) === true);

// 13 张不该胡（少一张）
ok('13 张不胡', MJ.win([
  T.w(1), T.w(1), T.w(1),
  T.w(2), T.w(2), T.w(2),
  T.w(3), T.w(3), T.w(3),
  T.w(4), T.w(4), T.w(4),
  T.s(5),
], 0) === false);

// 缺将
ok('缺将不胡', MJ.win([
  T.w(1), T.w(1), T.w(1),
  T.w(2), T.w(2), T.w(2),
  T.w(3), T.w(3), T.w(3),
  T.w(4), T.w(4), T.w(4),
  T.s(5), T.s(6),
], 0) === false);

console.log('— 副露（碰）后张数守恒 —');
// 1 个碰（3张已副露）+ 11 张手牌 = 14 总数
ok('1碰 + 3副1将 = 胡', MJ.win([
  T.w(1), T.w(2), T.w(3),
  T.w(4), T.w(5), T.w(6),
  T.w(7), T.w(8), T.w(9),
  T.p(5), T.p(5),
], 1) === true);
ok('碰数不符不胡', MJ.win([
  T.w(1), T.w(2), T.w(3),
  T.w(4), T.w(5), T.w(6),
  T.w(7), T.w(8), T.w(9),
  T.p(5), T.p(5),
], 0) === false);

console.log('— 赖子（红中）百搭 —');
// 赖子补顺子缺口：12万 + 中(赖子当3万) + 456条 + 789筒 + 11万... 构造 4副1将
ok('赖子补刻子 = 胡', MJ.win([
  T.w(1), T.w(1), T.z,      // 11万 + 赖子当1万 = 111万
  T.w(2), T.w(2), T.w(2),
  T.w(3), T.w(3), T.w(3),
  T.w(4), T.w(4), T.w(4),
  T.s(5), T.s(5),
], 0) === true);

// 赖子做将：合肥红中规则，2 赖子或 1 真牌+1 赖子 都可做将
ok('2 张赖子做将 = 胡', MJ.win([
  T.w(1), T.w(1), T.w(1),
  T.w(2), T.w(2), T.w(2),
  T.w(3), T.w(3), T.w(3),
  T.w(4), T.w(4), T.w(4),
  T.z, T.z,
], 0) === true);
// 1 真牌 + 1 赖子 做将（用户实战遇到的场景：8筒+中 做将）
ok('1真牌+1赖子 做将 = 胡', MJ.win([
  T.w(1), T.w(1), T.w(1),
  T.w(2), T.w(2), T.w(2),
  T.w(3), T.w(3), T.w(3),
  T.w(4), T.w(4), T.w(4),
  T.s(5), T.z,
], 0) === true);
// 用户实战牌型：5条6条+中+中+8筒（3碰副露）—— 中当7条凑顺子，8筒+中 做将
ok('实战牌型：56条+2中+8筒+3碰 = 胡', MJ.win([
  T.s(5), T.s(6), T.z, T.z, T.p(8),
], 3) === true);
// 用户截图实战牌型：44万 + 6万8万 + 999条 + 56789筒 + 中中
// 拆法：44万作将；6万8万夹中(当7万)；567筒；8筒9筒+中(当7筒)；999条
const shotWin = [
  T.w(4), T.w(4), T.w(6), T.w(8),
  T.s(9), T.s(9), T.s(9),
  T.p(5), T.p(6), T.p(7), T.p(8), T.p(9),
  T.z, T.z,
];
ok('截图牌型：44万 6万8万 999条 56789筒 中中 = 自摸胡', MJ.win(shotWin, 0) === true);
ok('顺子缺开头一张：中补7筒 + 8筒9筒 = 胡', MJ.win([
  T.w(2), T.w(2),
  T.w(7), T.w(7), T.w(7),
  T.s(9), T.s(9), T.s(9),
  T.p(5), T.p(5), T.p(5),
  T.s(3), T.z, T.z,                         // 1条2条由两张中补，和3条组成顺子
], 0) === true);
ok('非法副露数不误判', MJ.win(shotWin, -1) === false && MJ.win(shotWin, 5) === false);

console.log('— 七对（如规则支持）—');
// 七对：7 个对子（部分规则支持，此处仅记录引擎行为，不作强断言）
const sevenPairs = [
  T.w(1), T.w(1), T.w(3), T.w(3), T.w(5), T.w(5),
  T.s(2), T.s(2), T.s(4), T.s(4), T.s(6), T.s(6),
  T.p(8), T.p(8),
];
const spResult = MJ.win(sevenPairs, 0);
console.log('  七对判定 =', spResult, '（引擎含 isSevenPairs，True 表示支持）');
ok('七对要么胡要么不胡（不崩）', typeof spResult === 'boolean');
ok('七对（无副露的 7 个对子）= 胡', MJ.win([
  T.w(1), T.w(1), T.w(2), T.w(2), T.w(4), T.w(4), T.w(6),
  T.w(6), T.w(8), T.w(8), T.s(1), T.s(1), T.s(4), T.s(4),
], 0) === true);
ok('七对：6 个真对子 + 2 张赖子合成第 7 对 = 胡', MJ.win([
  T.w(1), T.w(1), T.w(3), T.w(3), T.w(5), T.w(5),
  T.w(7), T.w(7), T.w(9), T.w(9), T.s(1), T.s(1), T.z, T.z,
], 0) === true);
ok('七对：5 个真对子 + 4 张赖子分成两对 = 胡', MJ.win([
  T.w(1), T.w(1), T.w(3), T.w(3), T.w(5), T.w(5),
  T.w(7), T.w(7), T.w(9), T.w(9), T.z, T.z, T.z, T.z,
], 0) === true);
ok('七个对子少一对、多两个散张 = 不胡', MJ.win([
  T.w(1), T.w(1), T.w(3), T.w(3), T.w(5), T.w(5), T.w(7), T.w(7), T.w(9), T.w(9),
  T.s(1), T.s(1), T.s(3), T.s(4),
], 0) === false);

console.log('— 听牌检测 —');
// 123万 456万 789万 123条 + 5筒(单张) => 听 5筒
const tenpaiHand = [
  T.w(1), T.w(2), T.w(3),
  T.w(4), T.w(5), T.w(6),
  T.w(7), T.w(8), T.w(9),
  T.s(1), T.s(2), T.s(3),
  T.p(5),
];
const tp = MJ.tenpai(tenpaiHand, 0);
ok('听牌非空', Array.isArray(tp) && tp.length > 0, JSON.stringify(tp));
const tpLabels = tp.map(x => MJ.tileLabel(x.t));
ok('听 5筒', tpLabels.includes('5筒'), tpLabels.join(','));
const p5Wait = tp.find(x => x.t === T.p(5));
ok('13 张听牌按实体张数统计：手里 1 张 5筒，单钓还剩 3 张', p5Wait && p5Wait.n === 3, JSON.stringify(p5Wait));

// 截图牌型去掉一张中后的 13 张听牌：等的正是 7万 / 4筒 / 7筒 / 中
const shotWait = shotWin.slice(0, -1);
const sw = MJ.tenpai(shotWait, 0);
ok('截图 13 张：听 7万、4筒、7筒、中',
  sw.map(x => MJ.tileLabel(x.t)).join(',') === '7万,4筒,7筒,中',
  sw.map(x => MJ.tileLabel(x.t)).join(','));
ok('听牌剩余张数按手里已占用的牌扣减',
  sw.find(x => x.t === T.p(7)).n === 3 && sw.find(x => x.t === T.z).n === 3
  && sw.find(x => x.t === T.w(7)).n === 4 && sw.find(x => x.t === T.p(4)).n === 4,
  JSON.stringify(sw));
ok('听牌结果不重复，张数始终是 0~4 的实体剩余数',
  new Set(sw.map(x => x.t)).size === sw.length && sw.every(x => Number.isInteger(x.n) && x.n >= 0 && x.n <= 4));

// 14 张非胡牌型：多了一张 1条，打掉一张 1条仍回到原来的 5筒 单钓。
// 旧实现用 filter(x => x !== t) 会把原有的 1条 和摸到的 1条 一起删光，漏掉这个听牌。
const waitWithDup = tenpaiHand.concat(T.s(1));
ok('14 张非胡牌型确实未成胡', MJ.win(waitWithDup, 0) === false);
const dupWaits = MJ.tenpai(waitWithDup, 0);
const dupP5 = dupWaits.find(x => x.t === T.p(5));
ok('14 张试打只移除一张：打 1条 后可听 5筒', !!dupP5, dupWaits.map(x => MJ.tileLabel(x.t)).join(','));
ok('14 张听牌只统计剩余实体张数：手里 1 张 5筒 → 还剩 3 张', dupP5 && dupP5.n === 3, JSON.stringify(dupP5));
ok('14 张听牌张数不因多种打法重复累加', dupWaits.every(x => x.n >= 0 && x.n <= 4), JSON.stringify(dupWaits));

console.log('\n结果：' + pass + ' 通过，' + fail + ' 失败');
process.exit(fail ? 1 : 0);
