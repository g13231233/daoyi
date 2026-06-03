/**
 * 道弈内测 - 10玩家全功能自动化测试
 * 运行: node beta_test.js
 */
const BASE = 'http://localhost:3003/api';
const H = { 'Content-Type': 'application/json' };

let total = 0, pass = 0, fail = 0;
const issues = [];
function sev(s, p, f, d) { issues.push({ s, p, f, d }); }
function ok(c, m) { total++; c ? pass++ : fail++; }

const api = async (p, m = 'GET', b = null, t = null) => {
  const o = { method: m, headers: { ...H } };
  if (b) o.body = JSON.stringify(b);
  if (t) o.headers['Authorization'] = `Bearer ${t}`;
  return fetch(`${BASE}${p}`, o).then(r => r.json());
};
const G = p => `/game${p}`;
const sl = ms => new Promise(r => setTimeout(r, ms));

async function battle(t, mapId) {
  const s = await api(G('/battle/start'), 'POST', { mapId }, t);
  if (s.code !== 0) return { ok: false, msg: s.message };
  let st = 'unknown', tk = 0;
  while (tk < 50) {
    const r = await api(G('/battle/tick'), 'POST', {}, t); tk++;
    if (r.code !== 0) { st = 'err_' + r.code; break; }
    if (r.data?.state === 'victory' || r.data?.state === 'defeat') { st = r.data.state; break; }
    await sl(300);
  }
  const f = await api(G('/battle/finish'), 'POST', {}, t);
  return { ok: st !== 'err_', state: st, reward: f.data };
}

async function main() {
  console.log('╔═══════════════════════════════════════╗');
  console.log('║    道弈 · 10名玩家全功能内测报告      ║');
  console.log('╚═══════════════════════════════════════╝');
  console.log(`时间: ${new Date().toISOString()}\n`);

  // 注册
  console.log('═══ 注册 ═══');
  const pl = [];
  const cset = '天地玄黄宇宙洪荒日月星辰乾坤坎离';
  for (let i = 0; i < 10; i++) {
    const un = `p${i}_${String(Date.now()).slice(-3)}`;
    const reg = await api('/auth/register', 'POST', { username: un, password: 'test123' });
    ok(reg.code === 0, `注册P${i}`);
    if (reg.code !== 0) { sev('严重', un, '注册', reg.message); continue; }

    const log = await api('/auth/login', 'POST', { username: un, password: 'test123' });
    if (!log.data?.token) { sev('严重', un, '登录', '无token'); continue; }

    const cn = `${cset[i%cset.length]}${cset[(i+3)%cset.length]}${cset[(i+7)%cset.length]}`;
    const cc = await api('/character/create', 'POST', { name: cn, gender: i%2===0?'male':'female' }, log.data.token);
    if (cc.code !== 0) {
      const inf = await api('/character/info', 'GET', null, log.data.token);
      if (inf.code === 0) { pl.push({ un, tk: log.data.token, idx: i, cn }); }
      else { sev('警告', un, '创建角色', cc.message); continue; }
    } else { pl.push({ un, tk: log.data.token, idx: i, cn }); }
  }
  console.log(`玩家 ${pl.length}/10\n`);

  if (pl.length < 5) { console.log('玩家不足'); return; }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // P1 新手流程
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log('═══ P1 新手流程 ═══');
  const t1 = pl[0]?.tk;
  const n1 = pl[0]?.un;
  const inf1 = await api('/character/info', 'GET', null, t1);
  ok(inf1.code === 0, 'P1角色');
  console.log(`  境界:${inf1.data?.realm} Lv${inf1.data?.realmLevel} 灵石:${inf1.data?.spiritStones} 体力:${inf1.data?.stamina}`);

  // 每日签到
  const cs = await api(G('/daily-checkin/status'), 'GET', null, t1);
  ok(cs.code === 0, 'P1签到状态');
  if (cs.data?.signedToday === false) {
    const sg = await api(G('/daily-checkin/sign'), 'POST', null, t1);
    ok(sg.code === 0, 'P1签到');
    if (sg.code !== 0) sev('轻微', n1, '签到', sg.message);
  }

  // 基础功能
  for (const [nm, p] of [
    ['地图', G('/maps')], ['背包', G('/bag')], ['技能', G('/skills')],
    ['装备', G('/equipment/list')], ['邮件', G('/mails')], ['排行榜', G('/leaderboard')],
    ['商店', G('/shop/status')], ['在线', G('/online')], ['月卡', G('/monthly-card/status')],
    ['成就', G('/achievements')], ['通天塔', G('/tower/progress')], ['坊市', G('/market/listings')],
    ['灵田', G('/farm/info')], ['炼丹', G('/alchemy/info')], ['丹方', G('/alchemy/recipes')],
    ['灵田草药', G('/farm/herbs')],
  ]) { const r = await api(p, 'GET', null, t1); ok(r.code === 0, `P1 ${nm}`); if (r.code !== 0) sev('轻微', n1, nm, `code=${r.code}`); }

  // 战斗
  console.log('  ⚔️ 战斗...');
  for (let i = 0; i < 3; i++) { const b = await battle(t1, 1); ok(b.ok, `P1战斗${i+1}`); }
  console.log('  战斗OK');

  // 使用道具
  const bg1 = await api(G('/bag'), 'GET', null, t1);
  if (bg1.data?.items) {
    const pls = bg1.data.items.filter(x => x.type === 'pill');
    if (pls.length) { const u = await api(G('/bag/use-item'), 'POST', { itemId: pls[0]._id, quantity: 1 }, t1); console.log(`  用药: code=${u.code}`); }
  }
  // 强化
  const eq1 = await api(G('/equipment/list'), 'GET', null, t1);
  if (eq1.data?.length) {
    const fr = eq1.data.find(e => !e.isEquipped);
    if (fr) { const en = await api(G('/equipment/enhance'), 'POST', { equipmentId: fr._id }, t1); console.log(`  强化: code=${en.code}`); }
  }
  // 离线&套装&称号
  for (const [nm, p] of [['离线经验', '/character/online-exp'], ['套装', '/character/set-bonuses'], ['称号', '/title/list']]) {
    const r = await api(p, 'GET', null, t1); ok(r.code === 0, `P1 ${nm}`);
    if (r.code !== 0) sev('轻微', n1, nm, `code=${r.code}`);
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // P2 战斗与技能
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log('\n═══ P2 战斗与技能 ═══');
  const t2 = pl[1]?.tk;
  const n2 = pl[1]?.un;
  for (let i = 0; i < 5; i++) await battle(t2, 1);

  // 装备技能
  const bg2 = await api(G('/bag'), 'GET', null, t2);
  if (bg2.data?.items) {
    const si = bg2.data.items.filter(x => x.type === 'skill');
    for (const s of si.slice(0, 3)) { const r = await api(G('/skills/equip'), 'POST', { skillId: s._id }, t2); console.log(`  装技能: code=${r.code}`); }
  }
  // 技能方案
  const sc = await api(G('/skills/schemes'), 'GET', null, t2);
  ok(sc.code === 0, 'P2方案');
  if (sc.data?.length > 0) { const sw = await api(G('/skills/schemes/switch'), 'POST', { schemeId: sc.data[0]._id }, t2); console.log(`  切方案: code=${sw.code}`); }

  // 通天塔
  console.log('  🗼 塔...');
  const ts = await api(G('/tower/start'), 'POST', { floor: 1 }, t2);
  if (ts.code === 0 || ts.code === 8008) {
    let ov = false, tks = 0;
    while (!ov && tks < 50) {
      const tk = await api(G('/tower/tick'), 'POST', {}, t2); tks++;
      if (tk.code !== 0 || tk.data?.state === 'victory' || tk.data?.state === 'defeat') {
        const fn = await api(G('/tower/finish'), 'POST', {}, t2);
        console.log(`  塔: ${tk.data?.state||'结束'} exp=${fn.data?.exp||0}`);
        ov = true;
      }
      if (!ov) await sl(300);
    }
  } else { console.log(`  塔进入失败: code=${ts.code}`); sev('轻微', n2, '通天塔', `code=${ts.code}`); }

  // 商店
  for (const [nm, p] of [['抽功法', G('/shop/draw/skill')], ['抽丹药', G('/shop/draw/pill')]]) {
    const r = await api(p, 'POST', { count: 1 }, t2);
    if (r.code !== 0 && r.code !== 9006) sev('轻微', n2, nm, `code=${r.code}`);
  }
  // 成就
  const ach = await api(G('/achievements'), 'GET', null, t2);
  if (ach.data?.achievements) {
    const uc = ach.data.achievements.filter(a => a.achieved && !a.claimed);
    if (uc.length) { const cl = await api(G('/achievements/claim'), 'POST', { achievementId: uc[0].id }, t2); console.log(`  领成就: code=${cl.code}`); }
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // P3 灵田与炼丹
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log('\n═══ P3 灵田炼丹 ═══');
  const t3 = pl[2]?.tk;
  const n3 = pl[2]?.un;
  for (let i = 0; i < 3; i++) await battle(t3, 2);

  const fi = await api(G('/farm/info'), 'GET', null, t3);
  ok(fi.code === 0, 'P3灵田');
  const hb = await api(G('/farm/herbs'), 'GET', null, t3);
  ok(hb.code === 0, 'P3草药');
  if (fi.data?.plots) {
    const em = fi.data.plots.find(p => !p.plant);
    if (em && hb.data?.length) {
      const pt = await api(G('/farm/plant'), 'POST', { plotIndex: em.index, herbId: hb.data[0].id }, t3);
      console.log(`  种植: code=${pt.code}`);
      if (pt.code === 0) { const ir = await api(G('/farm/irrigate'), 'POST', { plotIndex: em.index }, t3); console.log(`  灌溉: code=${ir.code}`); }
    }
    for (const p of fi.data.plots) { if (p.plant?.ready) { const hv = await api(G('/farm/harvest'), 'POST', { plotIndex: p.index }, t3); console.log(`  收获: code=${hv.code}`); } }
  }
  const fe = await api(G('/farm/expand'), 'POST', {}, t3); console.log(`  灵田扩展: code=${fe.code}`);

  // 炼丹
  const rc = await api(G('/alchemy/recipes'), 'GET', null, t3);
  if (rc.data?.length && rc.data[0]) {
    const bg3 = await api(G('/bag'), 'GET', null, t3);
    const rcp = rc.data[0];
    const hi = bg3.data?.items?.filter(x => x.name === rcp.herbName && x.type === 'herb') || [];
    if (hi.length >= rcp.quantity) {
      const al = await api(G('/alchemy/start'), 'POST', { recipeId: rcp.pillName }, t3);
      console.log(`  炼丹: code=${al.code}`);
      if (al.code === 0) { const rf = await api(G('/alchemy/release-fire'), 'POST', { furnaceIndex: 0 }, t3); console.log(`  催火: code=${rf.code}`); }
    } else { console.log(`  材料不足: ${rcp.pillName}(${hi.length}/${rcp.quantity})`); }
  }
  const bf = await api(G('/alchemy/buy-furnace'), 'POST', {}, t3); console.log(`  买丹炉: code=${bf.code}`);

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // P4 市场交易
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log('\n═══ P4 市场交易 ═══');
  const t4 = pl[3]?.tk;
  const n4 = pl[3]?.un;
  for (let i = 0; i < 4; i++) await battle(t4, 1);
  const mi = await api(G('/market/info'), 'GET', null, t4);
  ok(mi.code === 0, 'P4市场信息');
  console.log(`  货架:${mi.data?.slots} 额度:${mi.data?.dailyBuyLimit}`);
  const li = await api(G('/market/listings'), 'GET', null, t4);
  ok(li.code === 0, 'P4浏览');
  console.log(`  在售:${li.data?.length||0}`);
  const eq4 = await api(G('/equipment/list'), 'GET', null, t4);
  if (eq4.data?.length) {
    const ex = eq4.data.filter(e => !e.isEquipped);
    if (ex.length) {
      const ls = await api(G('/market/list'), 'POST', { itemId: ex[0]._id, itemType: 'equipment', price: 100, quantity: 1 }, t4);
      console.log(`  上架: code=${ls.code}`);
      if (ls.code !== 0) sev('警告', n4, '上架', ls.message);
    }
  }
  const ml = await api(G('/market/my-listings'), 'GET', null, t4);
  console.log(`  我的上架:${ml.data?.length||0}`);
  await api(G('/redeem'), 'POST', { code: 'X' + Date.now() }, t4);
  await api(G('/market/expand-slot'), 'POST', {}, t4);
  if (li.data?.length) { await api(G('/market/buy'), 'POST', { listingId: li.data[0]._id, quantity: 1 }, t4); }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // P5 斩仙台 & 道奕
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log('\n═══ P5 PVP ═══');
  const t5 = pl[4]?.tk;
  const n5 = pl[4]?.un;
  for (let i = 0; i < 4; i++) await battle(t5, 1);
  const rk = await api(G('/arena/ranking'), 'GET', null, t5);
  ok(rk.code === 0, 'P5排行');
  const oc = await api(G('/arena/occupy'), 'POST', {}, t5);
  if (rk.data?.length) {
    const i5 = await api('/character/info', 'GET', null, t5);
    const tg = rk.data.find(r => r.characterId !== i5.data?.characterId);
    if (tg && oc.code === 0) {
      await api(G(`/arena/position/${tg.characterId}`), 'GET', null, t5);
      const bt = await api(G('/arena/start-battle'), 'POST', { targetId: tg.characterId }, t5);
      if (bt.code === 0) {
        let ov = false, tks = 0;
        while (!ov && tks < 50) {
          const tk = await api(G('/arena/tick'), 'POST', {}, t5); tks++;
          if (tk.code !== 0 || tk.data?.state === 'victory' || tk.data?.state === 'defeat') {
            await api(G('/arena/finish-battle'), 'POST', {}, t5); ov = true;
          }
          if (!ov) await sl(300);
        }
      }
    }
  }
  await api(G('/arena/defense-scheme'), 'POST', { scheme: { skillIds: [] } }, t5);
  await api(G('/daoyi/status'), 'GET', null, t5);
  await api(G('/daoyi/occupy'), 'POST', {}, t5);
  await api(G('/daoyi/exchange'), 'POST', {}, t5);

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // P6 装备强化
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log('\n═══ P6 装备强化 ═══');
  const t6 = pl[5]?.tk;
  const n6 = pl[5]?.un;
  for (let i = 0; i < 10; i++) { if (!(await battle(t6, 1)).ok) break; }
  const eq6 = await api(G('/equipment/list'), 'GET', null, t6);
  if (eq6.data?.length) {
    const tg = eq6.data.find(e => !e.isEquipped);
    if (tg) {
      for (let i = 0; i < 10; i++) {
        const en = await api(G('/equipment/enhance'), 'POST', { equipmentId: tg._id }, t6);
        if (en.code !== 0) break;
      }
    }
  }
  const eq6d = await api(G('/equipment/list'), 'GET', null, t6);
  const dc = eq6d.data?.filter(e => !e.isEquipped && !e.isLocked);
  if (dc?.length) { await api(G('/equipment/decompose'), 'POST', { equipmentId: dc[0]._id }, t6); }
  // 锁定切换
  if (eq6d.data?.length) { await api(G('/equipment/toggle-lock'), 'POST', { equipmentId: eq6d.data[0]._id }, t6); }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // P7 组队
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log('\n═══ P7 组队 ═══');
  const t7 = pl[6]?.tk;
  for (let i = 0; i < 3; i++) await battle(t7, 1);
  ok((await api(G('/team/current'), 'GET', null, t7)).code === 0, 'P7队伍');
  const tl = await api(G('/team/list'), 'GET', null, t7); ok(tl.code === 0, 'P7列表');
  const cr = await api(G('/team/create'), 'POST', { mapId: 1 }, t7);
  if (cr.code === 0) { await sl(500); await api(G('/team/leave'), 'POST', {}, t7); }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // P8 仙界首领 & 灵宝阁
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log('\n═══ P8 首领&宝库 ═══');
  const t8 = pl[7]?.tk;
  for (let i = 0; i < 3; i++) await battle(t8, 1);
  const hb2 = await api(G('/heaven-boss/current'), 'GET', null, t8);
  ok(hb2.code === 0, 'P8首领');
  if (hb2.data?.boss) {
    await api(G('/heaven-boss/ranking'), 'GET', null, t8);
    const hbs = await api(G('/heaven-boss/battle/start'), 'POST', {}, t8);
    if (hbs.code === 0) {
      let ov = false, tks = 0;
      while (!ov && tks < 50) {
        const tk = await api(G('/heaven-boss/battle/tick'), 'POST', {}, t8); tks++;
        if (tk.code !== 0 || tk.data?.state === 'victory' || tk.data?.state === 'defeat') {
          await api(G('/heaven-boss/battle/finish'), 'POST', {}, t8); ov = true;
        }
        if (!ov) await sl(300);
      }
    }
  }
  await api(G('/treasure/current'), 'GET', null, t8);
  await api(G('/treasure/pool'), 'GET', null, t8);

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // P9 月卡 & 邮箱
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log('\n═══ P9 月卡邮箱 ═══');
  const t9 = pl[8]?.tk;
  await api(G('/monthly-card/status'), 'GET', null, t9);
  const mp = await api(G('/monthly-card/purchase'), 'POST', { type: 'monthly' }, t9);
  if (mp.code === 0) { await api(G('/monthly-card/status'), 'GET', null, t9); }
  const ml2 = await api(G('/mails'), 'GET', null, t9);
  if (ml2.data?.length > 0) {
    await api(G('/mails/mark-all-read'), 'POST', {}, t9);
    await api(G('/mails/claim-all'), 'POST', {}, t9);
    await api(G('/mails/delete-read'), 'POST', {}, t9);
  }
  await api(G('/bag/buffs'), 'GET', null, t9);
  await api(G('/bag/expand'), 'POST', {}, t9);

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // P10 压力 & 边界测试
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log('\n═══ P10 压力&边界 ═══');
  const t10 = pl[9]?.tk;
  // 并发
  console.log('  并发...');
  const proms = [];
  for (let i = 0; i < 8; i++) {
    proms.push(api(G('/maps'), 'GET', null, t10).catch(() => ({ code: -1 })));
    proms.push(api(G('/bag'), 'GET', null, t10).catch(() => ({ code: -1 })));
  }
  const rs = await Promise.all(proms);
  const er = rs.filter(r => r.code === -1 || r.code === 500 || r.status === 429);
  if (er.length) sev('警告', pl[9].un, '并发', `${er.length}/${proms.length}失败`);
  else console.log(`  并发 ${proms.length} 全成功`);
  // 连续战斗
  console.log('  连续战斗...');
  let bc = 0;
  for (let i = 0; i < 20; i++) {
    const b = await battle(t10, 1);
    if (!b.ok) { console.log(`  第${i+1}次: ${b.msg}`); break; }
    bc++;
  }
  console.log(`  完成 ${bc} 场`);
  // 边界
  console.log('  边界...');
  for (const [p, m, b, nm] of [
    [G('/equipment/enhance'), 'POST', {}, '空参强化'],
    [G('/equipment/enhance'), 'POST', { equipmentId: '507f1f77bcf86cd799439011' }, '无效ID强化'],
    [G('/bag/use-item'), 'POST', { itemId: 'x', quantity: -1 }, '负数使用'],
    [G('/market/buy'), 'POST', { listingId: 'x', quantity: 99999 }, '超量购买'],
    [G('/battle/start'), 'POST', { mapId: 999 }, '非法地图'],
  ]) {
    const r = await api(p, m, b, t10);
    ok(r.code !== 0, `P10 ${nm}`);
    if (r.code === 0) sev('严重', pl[9].un, '边界', `${nm}返回成功`);
  }
  await api(G('/mails/delete-read'), 'POST', null, t10);
  const sk = await api(G('/skills'), 'GET', null, t10);
  if (sk.data?.equipped?.length) { await api(G('/skills/toggle-lock'), 'POST', { skillId: sk.data.equipped[0]._id }, t10); }
  await api(G('/skills/unequip-all'), 'POST', {}, t10);

  // ── 突破 & 修炼 ──
  console.log('\n═══ 突破&修炼 ═══');
  for (let i = 0; i < 3; i++) {
    const bk = await api('/character/breakthrough', 'POST', {}, pl[i].tk);
    console.log(`  P${i+1} 突破: code=${bk.code}`);
    const cu = await api('/character/toggle-cultivation', 'POST', {}, pl[i].tk);
    console.log(`  P${i+1} 修炼: code=${cu.code}`);
  }

  // ── 历练 ──
  console.log('\n═══ 历练 ═══');
  for (let i = 0; i < 2; i++) {
    const av = await api('/character/adventure/start', 'POST', {}, pl[i].tk);
    if (av.code === 0) { await sl(500); await api('/character/adventure/end', 'POST', {}, pl[i].tk); }
  }

  // ── 战斗中放技能 ──
  console.log('\n═══ 技能战斗 ═══');
  const bs = await api(G('/battle/start'), 'POST', { mapId: 1 }, t1);
  if (bs.code === 0) {
    const tk1 = await api(G('/battle/tick'), 'POST', {}, t1);
    if (tk1.data?.skillCooldowns?.length > 0) { await api(G('/battle/skill'), 'POST', { skillIndex: 0 }, t1); }
    let ov = false, tks = 0;
    while (!ov && tks < 30) {
      const t = await api(G('/battle/tick'), 'POST', {}, t1); tks++;
      if (t.code !== 0 || t.data?.state === 'victory' || t.data?.state === 'defeat') {
        await api(G('/battle/finish'), 'POST', {}, t1); ov = true;
      }
      if (!ov) await sl(300);
    }
  }

  // ── 服务端日志检查 ──
  console.log('\n═══ 服务端日志 ═══');
  try {
    const fs = require('fs');
    const log = fs.readFileSync('C:/Users/11099/Desktop/new/server/server.log', 'utf8');
    const errLines = log.split('\n').filter(l => l.includes('Error') || l.includes('error') || l.includes('异常') || l.includes('500'));
    const unique = [...new Set(errLines.map(l => l.replace(/\[\d{4}-\d{2}-\d{2}T[^\]]+\]/g, '').trim()))].slice(0, 15);
    if (unique.length) {
      sev('警告', '系统', '服务端日志', `发现 ${errLines.length} 条异常`);
      for (const e of unique) console.log(`  ${e.slice(0, 200)}`);
    } else { console.log('  无异常'); }
  } catch(e) { console.log('  日志不可读'); }

  // ════════════════════════════════════════════
  // 评分
  // ════════════════════════════════════════════
  console.log('\n═════════════════════════════════════════');
  console.log('          内 测 总 结 报 告');
  console.log('═════════════════════════════════════════');
  console.log(`\n📊 统计: 总${total} 通过${pass} 失败${fail} (${(pass/total*100).toFixed(1)}%)`);

  const sCount = { '严重': 0, '警告': 0, '轻微': 0 };
  for (const iss of issues) sCount[iss.s] = (sCount[iss.s] || 0) + 1;

  console.log(`\n🐛 共 ${issues.length} 个问题:`);
  const ord = { '严重': 0, '警告': 1, '轻微': 2 };
  issues.sort((a, b) => (ord[a.s]||9) - (ord[b.s]||9));
  for (const iss of issues) {
    console.log(`  [${iss.s}] ${iss.f}: ${iss.d} (${iss.p})`);
  }
  if (!issues.length) console.log('  ✅ 未发现问题');

  let score = 100;
  score -= sCount['严重'] * 15;
  score -= sCount['警告'] * 5;
  score -= sCount['轻微'] * 2;
  if (pass / total < 0.9) score -= Math.round((0.9 - pass / total) * 50);
  if (score < 0) score = 0;

  console.log(`\n📝 扣分:`);
  console.log(`  严重 ${sCount['严重']}×(-15)=-${sCount['严重']*15}`);
  console.log(`  警告 ${sCount['警告']}×(-5)=-${sCount['警告']*5}`);
  console.log(`  轻微 ${sCount['轻微']}×(-2)=-${sCount['轻微']*2}`);

  const grade = score >= 90 ? 'S (优秀)' : score >= 80 ? 'A (良好)' : score >= 70 ? 'B (一般)' : score >= 60 ? 'C (及格)' : 'D (不及格)';
  console.log(`\n🏆 评分: ${score}/100 → ${grade}`);
}

main().catch(e => console.error('异常:', e));
