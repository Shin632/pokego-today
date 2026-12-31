// 各ページの操作・入力のテスト（Playwright / Chromium）
//   node tests/interactions.js   ※先に tests/fetch_data.sh
// 失敗したものを一覧で出す（終了コード1）。
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const CACHE = path.join(__dirname, '.cache');
const FILES = {
  'ScrapedDuck/data/events.json': 'sd_events.json', 'ScrapedDuck/data/research.json': 'sd_research.json', 'ScrapedDuck/data/eggs.json': 'sd_eggs.json',
  '/data/bonuses.json': 'bonuses.json', '/data/research.json': 'research.json', '/data/rankings.json': 'rankings.json',
  '/data/megas.json': 'megas.json', '/data/raids.json': 'raids.json', '/data/pokedex.json': 'pokedex.json', '/data/gbl.json': 'gbl.json',
};
const fails = [], passes = [];
function check(name, ok, detail = '') { (ok ? passes : fails).push(name + (ok ? '' : ` → ${detail}`)); }

async function open(browser, page, { time, width = 390, height = 844, storage } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale: 'ja-JP', timezoneId: 'Asia/Tokyo' });
  const p = await ctx.newPage();
  if (time) await p.clock.install({ time });
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.route('**/*', r => {
    const u = r.request().url();
    for (const [k, f] of Object.entries(FILES)) if (u.includes(k)) {
      const fp = path.join(CACHE, f);
      return fs.existsSync(fp) ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(fp) }) : r.abort();
    }
    return u.startsWith('file:') ? r.continue() : r.abort();
  });
  if (storage) await p.addInitScript(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, storage);
  await p.goto('file://' + path.join(ROOT, page) + (page.includes('#') ? '' : ''));
  await p.waitForTimeout(1300);
  p.ctx = ctx;
  return p;
}
const close = async (p, label) => { check(`${label}: JavaScriptエラーなし`, !p.errors.length, p.errors.join(' / ')); await p.ctx.close(); };

(async () => {
  const b = await chromium.launch();

  // ===== index.html =====
  {
    const p = await open(b, 'index.html');
    const days = await p.$$('.day');
    check('index: 日付タブが8つ', days.length === 8, days.length);
    for (let i = 0; i < days.length; i++) {
      await (await p.$$('.day'))[i].click(); await p.waitForTimeout(150);
      const sel = await p.$eval('.day.sel', e => e.dataset.day);
      check(`index: 日付タブ${i}を押すと選択される`, sel === String(i), sel);
    }
    await (await p.$$('.day'))[0].click(); await p.waitForTimeout(150);
    const row = await p.$('.row[data-day]');
    if (row) {
      const d = await row.getAttribute('data-day'); await row.click(); await p.waitForTimeout(150);
      const sel = await p.$eval('.day.sel', e => e.dataset.day);
      check('index: 「このあと7日間」の行を押すとその日に移る', +d >= 8 || sel === d, `${d} → ${sel}`);
    }
    await close(p, 'index');
  }
  // 日付が変わる瞬間（23:59:30 → 1分後）に表示の日付が進むか
  {
    const now = new Date(); const jst = new Date(now.getTime() + 9 * 3600000);
    const t = new Date(Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate(), 14, 59, 30));
    const p = await open(b, 'index.html', { time: t });
    const before = await p.$eval('#todayLabel', e => e.textContent);
    await p.clock.runFor(60000); await p.waitForTimeout(300);
    const after = await p.$eval('#todayLabel', e => e.textContent);
    check('index: 0時をまたぐと今日の日付が進む', before !== after, `${before} → ${after}`);
    const selDay = await p.$eval('.day.sel .dw', e => e.textContent);
    check('index: 0時をまたいでも「今日」が選択されたまま', selDay === '今日', selDay);
    await close(p, 'index 0時');
  }

  // ===== search.html =====
  {
    const p = await open(b, 'search.html');
    const cases = [['だんばる', 'ダンバル'], ['METAGROSS', 'メタグロス'], ['ﾋﾟｶﾁｭｳ', 'ピカチュウ'], ['ホウオウ', 'ホウオウ'], ['ho-oh', 'ホウオウ'],
      ['ポリゴン2', 'ポリゴン2'], ['ポリゴンZ', 'ポリゴンZ'], ['ニドラン', 'ニドラン'], ['mr. mime', 'バリヤード'], ['カモネギ', 'カモネギ'], ['ルカリオ', 'ルカリオ'], ['  ルカリオ  ', 'ルカリオ']];
    for (const [q, expect] of cases) {
      await p.fill('#q', ''); await p.fill('#q', q); await p.waitForTimeout(350);
      const sugg = await p.$$eval('.sg', e => e.map(x => x.textContent));
      const card = await p.$eval('.card .name', e => e.textContent).catch(() => '');
      const nf = (x) => x.normalize('NFKC');
      const ok = nf(card).includes(nf(expect)) || sugg.some(s => nf(s).includes(nf(expect)));
      check(`search: 「${q}」で「${expect}」が出る`, ok, `候補=${sugg.slice(0, 5).join(',')} カード=${card.slice(0, 20)}`);
    }
    await p.fill('#q', 'ぴかちゅう'); await p.waitForTimeout(350);
    const first = await p.$('.sg'); if (first) { await first.click(); await p.waitForTimeout(200); }
    const hash = await p.evaluate(() => location.hash);
    check('search: 選ぶとアドレスに #id が付く', /^#\w+/.test(hash), hash);
    const vb = await p.$$('.vb'); if (vb.length > 1) { await vb[1].click(); await p.waitForTimeout(200); }
    check('search: 系統ボタンで切り替えできる', (await p.$$('.vb.cur')).length === 1, '');
    await p.fill('#q', 'あいうえおかきくけこ'); await p.waitForTimeout(350);
    check('search: 見つからないときに案内が出る', (await p.$eval('#sugg', e => e.textContent)).includes('見つかりません'), '');
    // 見つからない名前を入れたら前のポケモンの情報が消える（2回目で修正）
    await p.fill('#q', ''); await p.fill('#q', 'リザードン'); await p.waitForTimeout(500);
    await p.fill('#q', 'ミライドン'); await p.waitForTimeout(500);
    check('search: 別の名前を入れると前のポケモンの情報が消える', !(await p.$eval('#main', e => e.innerText)).includes('リザードン'), '');
    await p.fill('#q', 'メタモン'); await p.waitForTimeout(500);
    check('search: メタモンが見つかる', (await p.$eval('#main', e => e.innerText)).includes('Ditto'), '');
    // 活躍の場・育成難易度・候補は最終進化だけ（11/21 追加）
    await p.fill('#q', ''); await p.fill('#q', 'メタグロス'); await p.waitForTimeout(500);
    const mt = await p.$eval('#main', e => e.innerText);
    check('search: 活躍の場がいちばん上に出る', mt.indexOf('活躍の場') >= 0 && mt.indexOf('活躍の場') < mt.indexOf('今の入手方法'), '');
    check('search: 育成難易度が出る', /育成難易度[\s\S]*★/.test(mt) && mt.includes('連れ歩き'), '');
    await p.fill('#q', ''); await p.fill('#q', 'アンノーン'); await p.waitForTimeout(500);
    check('search: 活躍の場がないときはその旨を出す', (await p.$eval('#main', e => e.innerText)).includes('活躍の場はありません'), '');
    // タイプ別は20位まで・シャドウだけなら「シャドウなら」（11/22 改善A）
    await p.fill('#q', ''); await p.fill('#q', 'ケッキング'); await p.waitForTimeout(500);
    check('search: シャドウの姿だけがランキングに入っているときは「シャドウなら」', /レイド攻略（シャドウなら）/.test(await p.$eval('#main', e => e.innerText)), '');
    await p.fill('#q', ''); await p.fill('#q', 'ダンバル'); await p.waitForTimeout(500);
    const sg = await p.$$eval('.sg', e => e.map(x => x.innerText).join(' / '));
    check('search: 候補は最終進化だけ（ダンバル→メタグロス）', /メタグロス/.test(sg) && !/^ダンバル/.test(sg) && !/メタング/.test(sg), sg);
    await p.fill('#q', ''); await p.fill('#q', 'ピカ'); await p.waitForTimeout(500);
    const sg2 = await p.$$eval('.sg', e => e.map(x => x.innerText).join(' / '));
    check('search: コスチュームのピカチュウは候補に出ない', !/マスクド|かりゆし/.test(sg2), sg2);
    // 合体・王の姿も活躍の場に含める（育成判定と食い違わないように。11/22・3回目）
    await p.fill('#q', ''); await p.fill('#q', 'ネクロズマ'); await p.waitForTimeout(500);
    check('search: ネクロズマの活躍の場に合体後の姿が入る', /あかつきのつばさ/.test((await p.$eval('#main', e => e.innerText)).split('育成難易度')[0]), '');
    // フォルム違いを同じ系統として出す（改善K）
    await p.fill('#q', 'ロトム'); await p.waitForTimeout(500);
    check('search: ロトムでウォッシュロトムなどのフォルムも出る', /ウォッシュロトム/.test(await p.$eval('#main', e => e.innerText)), '');
    // 11/28：地域限定の表示（どこで出るか・日本で出るか）と、進化の解禁待ち
    for (const [id, want, ng] of [['farfetchd', /地域限定ポケモン[\s\S]*日本でも野生で出ます/, null], ['kangaskhan', /地域限定ポケモン[\s\S]*日本では、ふだんは野生で出ません/, null],
      ['simisage', /地域限定ポケモン[\s\S]*アジア・太平洋[\s\S]*日本でも野生で出ます/, null], ['sirfetchd', null, /地域限定ポケモン/], ['duraludon', /進化の解禁待ち[\s\S]*ブリジュラス[\s\S]*とっておく/, null]]) {
      await p.evaluate(i => show(i), id); await p.waitForTimeout(150);
      const t = await p.$eval('#main', e => e.innerText);
      check(`search: ${id} の地域限定・進化の表示`, (!want || want.test(t)) && (!ng || !ng.test(t)), t.slice(0, 80));
    }
    // 12/6：「ガブ」で「メ"ガブ"リガロン」が候補に出ない
    const gab = await p.evaluate(() => search('ガブ').map(x => x.ja));
    check('search: 「ガブ」でメガブリガロンが出ない', gab.length && !gab.some(x => /ブリガロン/.test(x)), gab.join(','));
    // 12/10：PvP で使い道があるときは、おすすめ技（PvPoke）も出す
    for (const id of ['vigoroth', 'medicham']) {
      await p.evaluate(i => show(i), id); await p.waitForTimeout(150);
      const act = (await p.$eval('#main', e => e.innerText)).split('📈 育成難易度')[0];
      check(`search: ${id} の PvP の活躍の場におすすめ技が出る`, /PvP（[^\n]*\n?[\s\S]*おすすめ技[\s\S]*技1 .+／技2 /.test(act), act.slice(-200));
    }
    // 11/30：シャドウのポケモンは、シャドウのままの使い道を活躍の場にし、メガシンカは「リトレーンすると」に分ける
    for (const id of ['gardevoir_shadow', 'gallade_shadow']) {
      await p.evaluate(i => show(i), id); await p.waitForTimeout(150);
      const t = await p.$eval('#main', e => e.innerText), act = t.split('🔁')[0].split('🏟 活躍の場')[1] || '';
      check(`search: ${id} の活躍の場にメガシンカ後の姿が入らない`, !/メガ/.test(act) && /シャドウのままで/.test(act), act.slice(0, 120));
      check(`search: ${id} は「リトレーンすると」にメガシンカの使い道が出る`, /リトレーンすると[\s\S]*メガ/.test(t), '');
    }
    await close(p, 'search');
    // ハッシュ付きで開く
    const p2 = await open(b, 'search.html#metagross');
    check('search: #metagross で開くとメタグロスが出る', (await p2.$eval('.card .name', e => e.textContent).catch(() => '')).includes('メタグロス'), '');
    await close(p2, 'search hash');
  }

  // ===== iOS の「連絡先を自動入力」が出ないように（11/28）=====
  // Safari は、入力欄の見出し・例文・id・name や直前の説明に「名前」「name」があると、人の名前の欄とみなす
  for (const pg of ['search.html', 'iv.html', 'research.html', 'shop.html']) {
    const p = await open(b, pg);
    const bad = await p.evaluate(() => [...document.querySelectorAll('input[type=search], input[type=text], input:not([type])')].flatMap(el => {
      const lab = el.id ? [...document.querySelectorAll(`label[for="${el.id}"]`)].map(l => l.textContent).join(' ') : '';
      const prev = el.previousElementSibling ? el.previousElementSibling.textContent : '';
      const txt = [el.id, el.name, el.placeholder, el.getAttribute('aria-label'), lab, prev].join(' ');
      return /名前|氏名|name/i.test(txt) ? [`#${el.id}: ${txt.trim().slice(0, 60)}`] : [];
    }));
    check(`autofill: ${pg} の入力欄に「名前」「name」が無い（iOS の連絡先の自動入力を出さない）`, !bad.length, bad.join(' / '));
    await close(p, 'autofill ' + pg);
  }

  // ===== iv.html =====
  {
    const p = await open(b, 'iv.html');
    // 個体値はダイヤル。スワイプと同じく、ダイヤルをスクロールして止める（null は「－」＝未選択）
    const setIv = async (a, d, h) => {
      await p.evaluate((vs) => ['ia', 'id', 'ih'].forEach((k, i) => { document.getElementById(k).scrollTop = (vs[i] === null ? 0 : vs[i] + 1) * 44; }), [a, d, h]);
      await p.waitForTimeout(350);
    };
    // 11/28：色違い・特別な背景・コスチュームのチェックは無くした
    check('iv: 色違い・特別な背景・コスチュームの項目が無い', !(await p.$('#shiny')) && !(await p.$('#bg')) && !(await p.$('#costume')) && !/色違い|コスチューム/.test(await p.$eval('.panel', e => e.innerText)), '');
    check('iv: 個体値の入力欄（数字を打つ欄）が無く、ダイヤルが3つある', !(await p.$('input[type=number]')) && (await p.$$('.dial')).length === 3, '');
    await p.fill('#q', 'マリル'); await p.waitForTimeout(350);
    await setIv(null, 3, 3);
    check('iv: 未選択のダイヤルがあると、選ぶよう案内が出る', (await p.$eval('#main', e => e.innerText)).includes('ダイヤルで0〜15'), '');
    // キーボード：End で15、それ以上は15のまま。0から↑で未選択
    await p.focus('#ia'); await p.keyboard.press('End'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(150);
    check('iv: ダイヤルは15より上に行かない', (await p.$eval('#ia', e => e.getAttribute('aria-valuenow'))) === '15', await p.$eval('#ia', e => e.getAttribute('aria-valuenow')));
    await p.keyboard.press('Home'); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(150);
    check('iv: 0から↑で未選択に戻る', (await p.$eval('#ia', e => e.getAttribute('aria-valuetext'))) === '未選択', '');
    // 数字を押すとその値になる
    await p.click('#ih .di[data-i="1"]'); await p.waitForTimeout(800);
    check('iv: ダイヤルの数字を押すとその値になる', (await p.$eval('#ih', e => e.getAttribute('aria-valuenow'))) === '0', await p.$eval('#ih', e => e.getAttribute('aria-valuenow')));
    // 早押しボタンで3つとも回る
    await p.click('[data-iv="15,15,15"]'); await p.waitForTimeout(300);
    check('iv: 15/15/15 のボタンで3つのダイヤルが15になる', (await p.$$eval('.dial .di.sel', e => e.map(x => x.textContent))).join('/') === '15/15/15', '');
    await p.click('[data-iv="clear"]'); await p.waitForTimeout(300);
    check('iv: 「個体値を消す」でダイヤルが未選択に戻る', (await p.$$eval('.dial .di.sel', e => e.map(x => x.textContent))).join('/') === '－/－/－', '');
    const t0 = Date.now(); await setIv(0, 15, 15); const ms = Date.now() - t0;
    check('iv: マリル 0/15/15 は育成すべき（スーパー1位）', (await p.$eval('#main', e => e.innerText)).includes('育成すべき'), '');
    check('iv: PvP計算が2秒以内', ms < 2000, ms + 'ms');
    // 名前を変えると結果が更新されるか
    await p.fill('#q', ''); await p.fill('#q', 'コラッタ'); await p.waitForTimeout(350); await setIv(1, 1, 1);
    check('iv: 名前を変えると判定も変わる', (await p.$eval('#main', e => e.innerText)).includes('逃がしてOK'), '');
    // シャドウ未実装のポケモンでシャドウにチェック
    await p.fill('#q', ''); await p.fill('#q', 'ミュウ'); await p.waitForTimeout(350);
    const sg = await p.$$('.sg'); if (sg.length) { await sg[0].click(); await p.waitForTimeout(150); }
    await p.setChecked('#shadow', true); await setIv(10, 10, 10);
    const t = await p.$eval('#main', e => e.innerText);
    check('iv: シャドウ未実装のポケモンでもエラーにならない', t.length > 20, t.slice(0, 50));
    await p.setChecked('#shadow', false);
    // ダイマックスとキョダイマックスは同時に選べない
    await p.check('#dmax'); await p.check('#gmax'); await p.waitForTimeout(100);
    check('iv: ダイマックスとキョダイマックスは片方だけ', !(await p.isChecked('#dmax')) && (await p.isChecked('#gmax')), '');
    // 名前を書き換えたら前のポケモンの結果が残らない（2回目で修正）
    await p.uncheck('#gmax'); await p.fill('#q', 'ケッキング'); await p.waitForTimeout(350); await setIv(15, 15, 15);
    await p.fill('#q', 'ヌケ'); await p.waitForTimeout(350);
    check('iv: 名前を書き換えると前の結果が消える', !(await p.$eval('#main', e => e.innerText)).includes('ケッキング'), '');
    // バトルに出ないが実装済みのポケモンも選べる・進化すると伝説になるポケモンは逃がしてOKにしない
    for (const [n, want, ng] of [['メタモン', '個体値', null], ['ヌケニン', '個体値', null], ['コスモッグ', 'とっておく', '逃がしてOK']]) {
      await p.fill('#q', ''); await p.fill('#q', n); await p.waitForTimeout(350); await setIv(1, 2, 3);
      const t = await p.$eval('#main', e => e.innerText);
      check(`iv: ${n} を判定できる`, t.includes(want) && (!ng || !t.includes(ng)), t.slice(0, 40));
    }
    // 本編にはあるがGOで未解禁のメガシンカ（ポカブ→エンブオー）
    for (const [n, iv, want] of [['ポカブ', [15, 14, 13], 'とっておく'], ['ポカブ', [5, 10, 10], '逃がしてOK']]) {
      await p.fill('#q', ''); await p.fill('#q', n); await p.waitForTimeout(350); await setIv(...iv);
      const t = await p.$eval('#main', e => e.innerText);
      check(`iv: ${n} ${iv.join('/')} は「${want}」で、未解禁のメガシンカ（メガエンブオー）を知らせる`, t.includes(want) && t.includes('🔮') && t.includes('メガエンブオー'), t.slice(0, 50));
    }
    // 本編では進化するがGOで進化先が未実装（ジュラルドン→ブリジュラス）。個体値が高ければとっておく
    for (const [iv, want] of [[[15, 14, 13], 'とっておく'], [[2, 15, 15], null]]) {
      await p.fill('#q', ''); await p.fill('#q', 'ジュラルドン'); await p.waitForTimeout(350); await setIv(...iv);
      const t = await p.$eval('#main', e => e.innerText);
      check(`iv: ジュラルドン ${iv.join('/')} で未実装の進化先（ブリジュラス）を知らせる${want ? '・とっておく' : ''}`, t.includes('🔮') && t.includes('ブリジュラス') && (!want || t.includes(want)), t.slice(0, 60));
    }
    await p.fill('#q', ''); await p.fill('#q', 'ヒトカゲ'); await p.waitForTimeout(350); await setIv(15, 15, 15);
    check('iv: メガシンカが解禁済みのポケモン（ヒトカゲ）には未解禁の注意を出さない', !(await p.$eval('#main', e => e.innerText)).includes('🔮'), '');
    // マックスバトルの目安（11/22 改善B）
    await p.fill('#q', ''); await p.fill('#q', 'ハピナス'); await p.waitForTimeout(350);
    await p.setChecked('#dmax', true); await setIv(3, 15, 15);
    const mx = await p.$eval('#main', e => e.innerText);
    check('iv: ダイマックスのハピナスはマックスバトルの耐久役として出る', /マックスバトルの耐久役/.test(mx) && /育成すべき/.test(mx), mx.slice(0, 60));
    await setIv(3, 5, 5);
    check('iv: 防御・HPが低いと1段階下がる', /○ マックスバトルの耐久役/.test(await p.$eval('#main', e => e.innerText)), '');
    await p.setChecked('#dmax', false);
    await close(p, 'iv');
  }

  // ===== shop.html =====
  {
    const p = await open(b, 'shop.html');
    for (const i of [0, 1, 2, 3]) {
      await p.click(`[data-t="${i}"]`); await p.waitForTimeout(100);
      check(`shop: テンプレート${i}で判定が出る`, /^[SABCD]$/.test(await p.$eval('#result .grade', e => e.textContent)), '');
    }
    await p.click('[data-t="0"]'); await p.fill('#bprice', '0'); await p.waitForTimeout(100);
    check('shop: 価値のある中身で0コインはS', (await p.$eval('#result .grade', e => e.textContent)) === 'S', '');
    await p.fill('#bprice', '-5'); await p.waitForTimeout(100);
    check('shop: マイナスの値段は判定しない', (await p.$eval('#result .grade', e => e.textContent)) === '？', await p.$eval('#result .grade', e => e.textContent));
    await p.fill('#bprice', '99999999'); await p.waitForTimeout(100);
    check('shop: とても高い値段はD', (await p.$eval('#result .grade', e => e.textContent)) === 'D', '');
    await p.click('[data-t="0"]'); await p.click('#save'); await p.waitForTimeout(150);
    check('shop: 保存すると一覧に出る', (await p.$$('.sv')).length >= 1, '');
    await p.reload(); await p.waitForTimeout(600);
    check('shop: 再読み込み後も保存が残る', (await p.$$('.sv')).length >= 1, '');
    await p.click('#delAll'); await p.click('#delAll'); await p.waitForTimeout(150);
    check('shop: すべて消すで消える', (await p.$$('.sv')).length === 0, '');
    await close(p, 'shop');
  }

  // ===== ranks.html =====
  {
    const p = await open(b, 'ranks.html');
    for (const tab of ['raid', 'gymAttack', 'gymDefense', 'buddy']) {
      await p.click(`[data-tab="${tab}"]`); await p.waitForTimeout(150);
      const n = await p.$$eval('#main .rk', e => e.length);
      check(`ranks: ${tab} で10件`, n === 10, n);
    }
    await p.click('[data-tab="raid"]');
    const types = await p.$$eval('[data-type]', e => e.map(x => x.dataset.type));
    for (const t of types) {
      await p.click(`[data-type="${t}"]`); await p.waitForTimeout(60);
      for (const k of ['mega', 'shadow', 'legendary']) await p.click(`[data-show="${k}"]`);
      await p.click('[data-easy]'); await p.waitForTimeout(60);
      const n = await p.$$eval('#main .rk', e => e.length);
      check(`ranks: ${t} で「メガ・シャドウ・伝説なし＋育てやすいだけ」でも1件以上`, n >= 1, n);
      for (const k of ['mega', 'shadow', 'legendary']) await p.click(`[data-show="${k}"]`);
      await p.click('[data-easy]');
    }
    await close(p, 'ranks');
    const p2 = await open(b, 'ranks.html#gymDefense');
    check('ranks: #gymDefense で開くとジム防衛タブ', (await p2.$eval('.tab.sel', e => e.dataset.tab)) === 'gymDefense', '');
    await close(p2, 'ranks hash');
  }

  // ===== raids.html：いつまでいるか・これからのレイド（11/29）=====
  {
    const p = await open(b, 'raids.html');
    const r = await p.evaluate(() => {
      const now = Date.now(), H = 3600000, iso = (t) => { const d = new Date(t); const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:00.000`; };
      const boss = DATA.bosses[0], other = DATA.bosses[DATA.bosses.length - 1];
      DATA.schedule = [
        { name: 'X in 5-star Raid Battles', type: 'raid-battles', tier: '5-Star Raids', start: iso(now - 50 * H), end: iso(now + 30 * H), bosses: [{ id: boss.id, name: boss.name }] },
        { name: 'Old in 5-star Raid Battles', type: 'raid-battles', tier: '5-Star Raids', start: iso(now - 90 * H), end: iso(now - H), bosses: [{ id: other.id, name: other.name }] },
        { name: 'Mega Slowbro in Mega Raids', type: 'raid-battles', tier: 'Mega Raids', start: iso(now + 40 * H), end: iso(now + 200 * H), bosses: [{ ...boss, id: 'slowbro_mega', speciesName: 'Slowbro (Mega)', name: 'Mega Slowbro' }] },
        { name: 'Pokémon Champions Celebration 5-star Raid Battles', type: 'raid-battles', tier: '5-Star Raids', start: iso(now + 40 * H), end: iso(now + 200 * H), bosses: [] },
        { name: 'Regidrago Raid Hour', type: 'raid-hour', start: iso(now + 52 * H), end: iso(now + 53 * H), bosses: [] },
        ...[1, 2, 3, 4].map(i => ({ name: 'Raid Day', type: 'raid-day', start: iso(now + (100 + i * 30) * H), end: iso(now + (103 + i * 30) * H), bosses: [] })),
      ];
      render();
      const cards = [...document.querySelectorAll('article.boss')].map(e => e.innerText);
      const sch = document.getElementById('main').innerText.split('これからのレイド')[1] || '';
      const folded = document.querySelector('#main details.box') ? document.querySelector('#main details.box').innerText : '';
      return { first: cards[0], last: cards[cards.length - 1], sch, folded };
    });
    check('raids: 今のボスに「〜まで（あと◯日/時間）」が出る', /⏰ .+まで（あと(1日|\d+時間)）/.test(r.first), r.first.slice(0, 120));
    check('raids: 終わった日程しか無いボスは「発表されていません」', /いつまでいるかは発表されていません/.test(r.last), r.last.slice(0, 120));
    check('raids: これからのレイドにボスの名前と有利なポケモンが出る', /メガヤドラン/.test(r.sch) && /有利：/.test(r.sch), r.sch.slice(0, 120));
    check('raids: ボスが未発表のレイドは「まだ発表されていません」', /ポケモンチャンピオンズ記念イベント[\s\S]*ボスはまだ発表されていません/.test(r.sch), '');
    check('raids: レイドアワーも出る（ラベルが重ならない）', /⏱ レジドラゴ レイドアワー/.test(r.sch) && !/レイドアワー⏱/.test(r.sch), '');
    check('raids: 4つ目の日付からはたたむ', /さらに先の予定/.test(r.folded), r.folded.slice(0, 40));
    check('raids: JavaScriptエラーなし', !p.errors.length, p.errors.join(' / '));
    await close(p, 'raids schedule');
  }

  // ===== 12/6 追加：タマゴ（A）・色違い（D）・イベントの狙う順（E）・リサーチの説明をたたむ（J） =====
  {
    const p = await open(b, 'eggs.html');
    const t = await p.$eval('#main', e => e.innerText);
    check('eggs: 距離ごとのタマゴが出る', /1kmのタマゴ/.test(t) && /10kmのタマゴ/.test(t), t.slice(0, 80));
    check('eggs: 「割る価値」と当たり・ハズレの数が出る', /割る価値：/.test(t) && /種類のうち当たり \d+種類/.test(t), '');
    check('eggs: ミニリュウ（人気・貴重）が当たり', await p.evaluate(() => [...document.querySelectorAll('.ch.hit')].some(e => /ミニリュウ/.test(e.innerText))), '');
    check('eggs: おすすめは自分で選べるタマゴから（冒険モードの報酬・ギフト交換は除く）', !/いちばん割る価値が高いのは[^。]*（いつでも冒険モード|いちばん割る価値が高いのは[^。]*ギフト交換/.test(t), (t.match(/いちばん割る価値が高いのは[^。]*/) || [''])[0]);
    check('eggs: 「1 km」の空白・「〜」だけのCP・英語のフォルム名が無い', !/\d km/.test(t) && !/CP (\d+)〜\1(?!\d)/.test(t) && !/Striped/.test(t), '');
    check('eggs: JavaScriptエラーなし', !p.errors.length, p.errors.join(' / '));
    await close(p, 'eggs');
  }
  {
    const p = await open(b, 'shiny.html');
    // 12/17：日時を固定すると、そのイベントが元データから消えたときに失敗するので、作ったデータで確かめる
    const r = await p.evaluate(() => {
      const H = 3600000, now = Date.now(), iso = (t) => new Date(t).toISOString();
      SRC.events = [...(SRC.events || []), {eventID: 'test-cd', name: 'Test Community Day', eventType: 'community-day', start: iso(now - H), end: iso(now + 2 * H)}];
      SRC.bonuses = {...(SRC.bonuses || {}), events: {...((SRC.bonuses || {}).events || {}), 'test-cd': {bonuses: [], spawns: [{pokemon: [{name: 'Grookey', shiny: true}, {name: 'Zorua', shiny: true}]}]}}};
      SRC.raids = {...(SRC.raids || {}), bosses: [...(((SRC.raids || {}).bosses) || []), {name: 'Regidrago', shiny: true, tier: '5-Star Raids'}]};
      const l = collect();
      return { n: l.length, up: l.filter(m => m.up).map(m => m.name), kinds: ['w', 'r', 'e', 'q'].map(k => l.filter(m => m.routes.some(x => x.kind === k)).length) };
    });
    await p.evaluate(() => render());
    check('shiny: 野生・レイド・タマゴ・リサーチの色違いをまとめる', r.kinds.every(n => n > 0), JSON.stringify(r.kinds));
    check('shiny: コミュニティ・デイの主役は「色違いが出やすい」', r.up.includes('Grookey'), r.up.join(','));
    for (const [f, k] of [['w', '野生'], ['r', 'レイド'], ['e', 'タマゴ'], ['q', 'リサーチ']]) {
      await p.click(`[data-f="${f}"]`); await p.waitForTimeout(150);
      const ok = await p.evaluate((k) => [...document.querySelectorAll('.sc .rt')].every(e => [...e.querySelectorAll('.ro')].every(x => x.textContent.startsWith(k) || (k === 'レイド' && /レイド/.test(x.textContent)))), k);
      check(`shiny: 絞り込み「${k}」ではその入手方法だけ出す`, ok, '');
    }
    check('shiny: JavaScriptエラーなし', !p.errors.length, p.errors.join(' / '));
    await close(p, 'shiny');
  }
  {
    const p = await open(b, 'index.html');
    await p.waitForTimeout(800);
    // 12/17：日時を固定せず、コミュニティ・デイのような並び（当たり・ふつう・ハズレの混ざった5種類）で確かめる
    const r = await p.evaluate(() => {
      const d = document.createElement('div');
      d.innerHTML = monChips([{name: 'Zorua'}, {name: 'Vulpix'}, {name: 'Dratini'}, {name: 'Piplup'}, {name: 'Gible'}], true);
      document.body.appendChild(d);
      const c = [...d.querySelectorAll('.mon')].map(x => x.classList.contains('hit'));
      return {t: d.innerText, order: c};
    });
    check('index: 種類の多いコミュニティ・デイに「優先して狙う順」が出る', /優先して狙う順：.+→/.test(r.t) && /スルーしてよい：ゾロア/.test(r.t), r.t.slice(0, 120));
    check('index: 狙う順の札は 🎯 が先頭に並ぶ', r.order.indexOf(false) > 0 && r.order.slice(r.order.indexOf(false)).every(x => !x), JSON.stringify(r.order));
    await close(p, 'index order');
  }
  {
    const p = await open(b, 'research.html');
    check('research: 🎯・グレーの説明は最初はたたんである', await p.evaluate(() => { const d = document.querySelector('details.legend'); return !!d && !d.open; }), '');
    await close(p, 'research legend');
  }

  // ===== 12/9：レガシー技の新しい書き方（技の名前が次の行・覚えられる時間が別の行）=====
  {
    const p = await open(b, 'index.html');
    const r = await p.evaluate(() => {
      const ev = {start: new Date(2026, 11, 12, 14, 0), end: new Date(2026, 11, 13, 17, 0)};
      const L = parseLegacy(ev, ['The following featured attacks will be available when evolving these Pokémon from Saturday, December 12, 2026, at 9:00 a.m. local time to Sunday, December 13, 2026, at 9:00 p.m. local time.',
        'Ninetales', 'Evolve Vulpix to get a Ninetales that knows the Charged Attack', 'Energy Ball', '.', 'Vulpix',
        'Empoleon', 'Evolve Prinplup (Piplup’s Evolution) to get an Empoleon that knows the Charged Attack', 'Hydro Cannon', '.',
        'Evolve Charmeleon during the event or up to two hours afterward to get a Charizard that knows the Fast Attack Dragon Breath']);
      return L.map(l => ({from: l.from, move: l.move, s: l.start ? l.start.getHours() : null, u: l.until ? `${l.until.getDate()} ${l.until.getHours()}` : null, when: legacyWhen(ev, l)}));
    });
    check('index: レガシー技（技の名前が次の行）を読める', r.length === 3 && r[0].move === 'Energy Ball' && r[1].move === 'Hydro Cannon' && r[1].from === 'Prinplup', JSON.stringify(r));
    check('index: レガシー技を覚えられる時間（別の行）を使う', r[0].s === 9 && r[0].u === '13 21' && /イベントの時間とは別/.test(r[0].when), JSON.stringify(r[0]));
    check('index: 時間が書かれていないときはイベント中＋終了後の時間（従来の書き方）', r[2].move === 'Dragon Breath' && /12/.test(r[2].when), JSON.stringify(r[2]));
    await close(p, 'legacy parse');
  }

  // ===== 12/13：切り替わり前後（A〜D）。データを作った後に日程が進んでも正しく出るか（作った日程で確かめる）=====
  {
    const p = await open(b, 'raids.html');
    const r = await p.evaluate(() => {
      const H = 3600000, now = Date.now(), iso = (t) => { const d = new Date(t); const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:00.000`; };
      const mk = (id, name, tier, extra = {}) => ({id, name, speciesName: name, tier, shadow: false, mega: /Mega/.test(tier), types: ['dragon'], counters: [], rating: {stars: 3, reasons: []}, ...extra});
      DATA.generatedAt = new Date(now - 30 * H).toISOString();
      DATA.bosses = [mk('latias', 'Latias', '5-Star Raids'), mk('gengar_mega', 'Gengar (Mega)', 'Mega Raids'), mk('dialga_shadow', 'Dialga (Shadow)', '5-Star Shadow Raids', {shadow: true})];
      DATA.schedule = [
        {type: 'raid-battles', name: 'Champions 5-star Raid Battles', tier: '5-Star Raids', start: iso(now - 100 * H), end: iso(now - 2 * H), bosses: []},
        {type: 'raid-battles', name: 'Mega Gengar in Mega Raids', tier: 'Mega Raids', start: iso(now - 100 * H), end: iso(now - 2 * H), bosses: [{id: 'gengar_mega'}]},
        {type: 'raid-battles', name: 'Ho-Oh in 5-star Raid Battles', tier: '5-Star Raids', start: iso(now - H), end: iso(now + 100 * H), bosses: [mk('ho_oh', 'Ho-Oh', '5-Star Raids')]},
        {type: 'raid-battles', name: 'Shadow Dialga in Shadow Raids', tier: '5-Star Shadow Raids', start: iso(now - 200 * H), end: iso(now + 200 * H), bosses: [{id: 'dialga_shadow'}]},
      ];
      render();
      const names = [...document.querySelectorAll('article.boss .bname')].map(e => e.innerText);
      // B：名前の無い★5の日程が開催中なら、その終わりを当てはめる
      DATA.schedule[0].end = iso(now + 5 * H); DATA.schedule[2].start = iso(now + 10 * H);
      const sp = bossSpan(DATA.bosses[0]);
      return {names: names.join(','), note: (document.querySelector('#main > .notice') || {}).innerText || '', guessed: !!(sp && sp.guessed)};
    });
    check('raids(A): 日程で始まったボス（ホウオウ）を足す', /ホウオウ/.test(r.names), r.names);
    check('raids(A): 日程で終わったボス（ラティアス・メガゲンガー）を外す', !/ラティアス|メガゲンガー/.test(r.names) && /シャドウディアルガ/.test(r.names), r.names);
    check('raids(A): 入れ替えたことを知らせる', /日程に合わせて/.test(r.note), r.note.slice(0, 60));
    check('raids(B): 名前の無い★5の日程の終わりを当てはめる（推定と明記）', r.guessed, '');
    check('raids: JavaScriptエラーなし', !p.errors.length, p.errors.join(' / '));
    await close(p, 'raids switch');
  }
  {
    const p = await open(b, 'research.html');
    const r = await p.evaluate(() => { const i = catInfo('December Community Day 2026 - Special backgrounds Tasks'); return {ja: i.ja, base: i.base}; });
    check('research(C): 後ろに言葉の付いたイベントの見出しを日本語にし、イベント名で照らし合わせる', r.ja === '12月のコミュニティ・デイ 2026（特別な背景）' && r.base === 'December Community Day 2026', JSON.stringify(r));
    await close(p, 'research suffix');
  }
  {
    const p = await open(b, 'gbl.html');
    const r = await p.evaluate(() => {
      const H = 3600000, now = Date.now();
      DATA.events = [{name: 'x', start: new Date(now - H).toISOString(), end: new Date(now + 50 * H).toISOString(), link: '', leagues: [{label: 'Ultra League: Mega Edition', key: Object.keys(DATA.leagues)[0], kind: 'mega'}, {label: 'Holiday Cup: Great League Edition', key: null, kind: 'unknown'}]}];
      render();
      return [...document.querySelectorAll('.lname')].map(e => e.innerText);
    });
    check('gbl(D): ランキングがまだ無い特別ルールのカップを先頭に出す', /ホリデーカップ/.test(r[0] || ''), r.join(' / '));
    await close(p, 'gbl pending');
  }

  // ===== 12/17：翻訳漏れ（新しいボーナスの書き方・イベント名・コスチューム・タスク）=====
  {
    const p = await open(b, 'index.html');
    const r = await p.evaluate(() => ({
      b: ['Explore (Hatch) — 1/2 Egg Hatch Distance', 'Catch (Candy) — Additional Candy for catching Pokémon with Nice Throws or better', 'Battle (Team GO Rocket) — Extra Mysterious Components from Team GO Rocket Grunts',
        'Receive up to six free Raid Passes from spinning Gym Photo Discs from 12:00 a.m. to 11:59 p.m. local time', '50% more XP from Raid Battles', 'GO Pass Deluxe: One additional free Raid Pass per day from spinning Gym Photo Discs'].map(t => translateBonus(t).ja),
      n: ['Holiday Gift Timed Research', 'Earn XP Every Day', 'Winter Marathon: Warming Up', 'Gone Fishing', 'Ultra Night at Pokémon GO Tour: Alola - Kaohsiung 2027'].map(n => translateName({name: n, type: 'event'})),
      m: [jaMons('Winter Attire Tangela'), jaMons('Winter Attire Paldean Wooper'), jaMons('Armored Mewtwo'), jaMons('Holiday Delibird'), jaMons('Winter Holiday 2026')],
      t: translateTask('Catch 5 Pokémon while in a party').ja,
    }));
    const en = (xs) => xs.filter(x => /[A-Za-z]{4,}/.test(x.replace(/Pokémon GO Tour|GO|XP/g, '')));
    check('index: 新しいボーナスの書き方（分類（〇〇）— 本文）なども日本語に', !en(r.b).length && /GOパス デラックス：/.test(r.b[5]), en(r.b).join(' / '));
    check('index: 新しいイベント名が日本語に', !en(r.n).length, en(r.n).join(' / '));
    check('common: 「Winter Attire」のコスチューム・アーマードミュウツー', r.m[0] === 'モンジャラ（冬の衣装）' && r.m[2] === 'アーマードミュウツー' && r.m[3] === 'デリバード（ホリデーの衣装）' && r.m[4] === 'Winter Holiday 2026', r.m.join(' / '));
    {
      const x = await p.evaluate(() => [translateBonus('Increased chance of hatching Shiny Chingling').ja, translateBonus('Increased chance of receiving 2 km Eggs from spinning PokéStops').ja, translateName({name: '[Makeup] Gigantamax Inteleon Max Battle Day', type: 'max-battles'})]);
      check('index: 12/20 の翻訳漏れ（タマゴからかえりやすい・2kmのタマゴ・振り替え開催）', x[0] === 'タマゴから色違いリーシャンがかえりやすい' && x[1] === 'ポケストップを回したときに2kmのタマゴをもらいやすい' && /（振り替え開催）$/.test(x[2]) && !/Makeup/.test(x[2]), x.join(' / '));
    }
    {
      const x = await p.evaluate(() => { const ev = {start: new Date(2027, 0, 2, 14), end: new Date(2027, 0, 2, 17)};
        const L = parseLegacy(ev, ['Evolve Grovyle (Treecko’s Evolution) during the event or up to four hours afterward to get a Sceptile that knows the Charged Attack Frenzy Plant. The evolution window ends at']);
        return [L[0] && L[0].move, translateBonus('Increased chance to encounter Shiny Abra, Shiny Aipom, and Shiny Popplio from Field Research and Timed Research').ja, translateBonus('Boosted Shiny odds for Machop and Scraggy').ja,
          translateBonus('½ Egg Hatch Distance for Eggs incubated during the event with the free GO Pass').ja, translateBonus('¼ Egg Hatch Distance for Eggs incubated during the event with GO Pass Deluxe').ja, jaMons('Delibird wearing a holiday ribbon')]; });
      check('index: 12/31 の翻訳漏れ（レガシー技の名前の切り出し・リサーチの色違い・色違いが出やすい・GOパスの孵化距離・ホリデーのリボン）',
        x[0] === 'Frenzy Plant' && !x.slice(1).some(t => /[A-Za-z]{4,}/.test(t.replace(/GO/g, ''))) && /（GOパス デラックス）/.test(x[4]) && x[5] === 'デリバード（ホリデーのリボン）', x.join(' / '));
    }
    check('common: 「パーティを組んで」のタスク', r.t === 'パーティを組んでポケモンを5匹捕まえる', r.t);
    await close(p, 'translations 12/17');
  }
  {
    const p = await open(b, 'gbl.html');
    const r = await p.evaluate(() => { const k = Object.keys(DATA.leagues)[0]; DATA.leagues[k].kind = 'special'; DATA.leagues[k].rules = {...DATA.leagues[k].rules, excludeIds: ['shaymin', 'shaymin_sky'], excludeNames: ['shaymin', 'Shaymin (Sky)']}; return rulesHtml(DATA.leagues[k]); });
    check('gbl: 使えないポケモンに英語の ID（shaymin）が出ない', !/shaymin/.test(r) && /シェイミ/.test(r), r.slice(0, 120));
    await close(p, 'gbl exclude names');
  }

  // ===== 12/17：満月まであと何日（天文計算。2026/12/24 01:28 UTC が満月）=====
  {
    const p = await open(b, 'index.html', { time: new Date('2026-12-21T09:00:00+09:00') });
    const r = await p.evaluate(() => ({
      fm: nextFullMoon(new Date('2026-12-20T00:00:00Z')).toISOString(),
      fm2: nextFullMoon(new Date('2027-01-01T00:00:00Z')).toISOString(),
      pill: document.getElementById('summary').innerText,
      p8: moonPill(new Date('2026-12-16T12:00:00+09:00'), true), p0: moonPill(new Date('2026-12-24T20:00:00+09:00'), true), other: moonPill(new Date('2026-12-24T00:00:00+09:00'), false),
    }));
    check('index: 満月の時刻の計算（2026/12/24 01:28 UTC・2027/1/22 12:17 UTC から2分以内）', Math.abs(new Date(r.fm) - new Date('2026-12-24T01:28:09Z')) < 120000 && Math.abs(new Date(r.fm2) - new Date('2027-01-22T12:17:18Z')) < 120000, r.fm + ' ' + r.fm2);
    check('index: 1週間以内なら「満月まであと◯日」', /満月まであと3日（12\/24/.test(r.pill), r.pill);
    check('index: 8日以上先なら出さない・当日は「今日は満月」・ほかの日を見ているときは「この日は満月」', r.p8 === '' && /今日は満月/.test(r.p0) && /この日は満月/.test(r.other), [r.p8, r.p0, r.other].join(' | '));
    await close(p, 'full moon');
  }

  // ===== research.html =====
  {
    const p = await open(b, 'research.html');
    for (const f of await p.$$eval('[data-f]', e => e.map(x => x.dataset.f))) {
      await p.click(`[data-f="${f}"]`); await p.waitForTimeout(100);
      const n = await p.$$eval('.task', e => e.length);
      check(`research: 絞り込み ${f} でタスクが出るか案内`, n > 0 || (await p.$eval('#main', e => e.innerText)).includes('ありません'), n);
    }
    await p.click('[data-f="all"]');
    await p.fill('#q', 'ミニリュウ'); await p.waitForTimeout(400);
    const n = await p.$$eval('.task', e => e.length);
    check('research: 「ミニリュウ」で絞り込める', n >= 1, n);
    // ひらがな・半角カナでも同じ件数（7回目で修正）
    for (const q2 of ['みにりゅう', 'ﾐﾆﾘｭｳ']) {
      await p.fill('#q', q2); await p.waitForTimeout(400);
      const n2 = await p.$$eval('.task', e => e.length);
      check(`research: 「${q2}」でも「ミニリュウ」と同じ件数`, n2 === n, `${n2} / ${n}`);
    }
    await p.fill('#q', ''); await p.waitForTimeout(300);
    await p.click('details.gfold > summary'); await p.waitForTimeout(100);
    const link = await p.$('.grow'); if (link) { await link.click(); await p.waitForTimeout(300); }
    check('research: 割に合うタスクの行を押すとそのタスクへ移動', (await p.evaluate(() => location.hash)).startsWith('#task-'), await p.evaluate(() => location.hash));
    // 11/24：ボール・きのみの絞り込みは無くした
    check('research: 「ボール・きのみ」の絞り込みボタンが無い', !(await p.$('[data-f="ball"]')) && !/ボール・きのみ/.test(await p.$eval('#chips', e => e.innerText)), '');
    // 11/24：開催期間外のイベントのタスクは隠す／ハイパーボールとパッチールはグレー（作ったデータで確かめる）
    const r = await p.evaluate(() => {
      const now = Date.now(), H = 3600000;
      EVENT_SPANS = { 'ended event': [now - 100 * H, now - H], 'live event': [now - H, now + 100 * H], 'future event': [now + H, now + 100 * H] };
      const mk = (name, rewards) => ({ name, tasks: [{ text: 'Catch 10 Pokémon', rewards }] });
      CATS_DATA = prepare([
        mk('Ended Event Tasks', [{ type: 'item', name: 'Stardust', qty: 500 }]),
        mk('Live Event Tasks', [{ type: 'item', name: 'Ultra Ball', qty: 5 }, { type: 'encounter', name: 'Spinda 4' }, { type: 'item', name: 'Golden Razz Berry', qty: 1 }]),
        mk('Future Event Tasks', [{ type: 'item', name: 'Stardust', qty: 500 }]),
        mk('Unknown Event Tasks', [{ type: 'item', name: 'Stardust', qty: 500 }]),
      ]);
      filter = 'all'; render();
      const heads = [...document.querySelectorAll('section.cat:not(.goodsum) h2')].map(h => h.innerText);
      const rw = [...document.querySelectorAll('.rw')].map(e => ({ t: e.innerText, low: e.classList.contains('low') }));
      return { heads, rw };
    });
    check('research: 終わったイベントのタスクは出さない', r.heads.length === 2 && !r.heads.some(h => /Ended|エンデッド/i.test(h)), r.heads.join(' / '));
    check('research: まだ始まっていないイベントのタスクは出さない', !r.heads.some(h => /Future|フューチャー/i.test(h)), r.heads.join(' / '));
    check('research: ハイパーボールはグレー', r.rw.some(x => /ハイパーボール/.test(x.t) && x.low), JSON.stringify(r.rw));
    check('research: パッチールはグレー', r.rw.some(x => /パッチール/.test(x.t) && x.low), JSON.stringify(r.rw));
    check('research: 金のズリのみはグレーにしない', r.rw.some(x => /金のズリのみ/.test(x.t) && !x.low), JSON.stringify(r.rw));
    // 12/6：手間の説明に括弧が二重にならない（「（強化するだけ（ほしのすなを使う））」など）
    await p.evaluate(() => { CATS_DATA = null; }); await p.reload(); await p.waitForTimeout(1500);
    const nested = await p.$$eval('.meta', es => es.map(e => e.innerText).filter(t => /（[^（）]*（[^（）]*）[^（）]*）/.test(t)));
    check('research: 手間・見返りの説明に二重の括弧が無い', !nested.length, nested.slice(0, 2).join(' / '));
    // 11/28：日付つきのイベントの見出し（「Twilight Wishes - November 26–30」）
    const sd = await p.evaluate(() => {
      const now = new Date(2026, 10, 28);
      const f = (x) => { const r = splitCatDate(x, now); return r.range ? `${r.base}|${r.label}|${new Date(r.range[0]).toDateString()}|${new Date(r.range[1]).toDateString()}` : `${r.base}|none`; };
      return [f('Twilight Wishes - November 26–30'), f('Holiday Part 2 - December 30–January 3'), f('Spring Event - Mar. 5'), f('Twilight Wishes'), f('Max Battle Weekend - 3')];
    });
    check('research: 日付つきの見出しを読む（同じ月）', sd[0] === 'Twilight Wishes|11/26〜30|Thu Nov 26 2026|Mon Nov 30 2026', sd[0]);
    check('research: 日付つきの見出しを読む（年をまたぐ）', sd[1] === 'Holiday Part 2|12/30〜1/3|Wed Dec 30 2026|Sun Jan 03 2027', sd[1]);
    check('research: 日付つきの見出しを読む（1日だけ・略した月）', /^Spring Event\|3\/5\|Fri Mar 05 2027/.test(sd[2]), sd[2]);
    check('research: 日付の無い見出しはそのまま', sd[3] === 'Twilight Wishes|none' && sd[4] === 'Max Battle Weekend - 3|none', sd.slice(3).join(' / '));
    await close(p, 'research');
  }

  // ===== raids / rocket / spawns =====
  for (const pg of ['raids.html', 'rocket.html', 'spawns.html']) {
    const p = await open(b, pg);
    const txt = await p.$eval('main', e => e.innerText);
    // 野生の出現が増えるイベントが今ないときは「見つかりませんでした」と出るのが正しい
    const noSpawn = pg === 'spawns.html' && /野生の出現が増えるイベントは見つかりませんでした/.test(txt);
    check(`${pg}: 中身が表示される`, (txt.length > 100 || noSpawn) && !txt.includes('読み込み中'), txt.slice(0, 40));
    if (pg === 'raids.html') {
      for (const k of ['mega', 'shadow', 'legendary']) await p.click(`[data-show="${k}"]`);
      await p.waitForTimeout(100);
      const empty = await p.$$eval('.boss', bs => bs.filter(b => !b.querySelector('.cr')).length);
      check('raids: 全部外しても各ボスに有利なポケモンが出る', empty === 0, empty);
    }
    if (pg === 'spawns.html' && !noSpawn) {
      const t = await p.$eval('main', e => e.innerText);
      check('spawns: アメ集めにおすすめのメガシンカが出る', /アメ集めにおすすめのメガシンカ/.test(t) && /1\. メガ|1\. ゲンシ/.test(t), t.slice(0, 40));
      const names = await p.$$eval('.mrow .mname', es => es.map(e => e.innerText.split('\n')[0]));
      check('spawns: おすすめのメガシンカは3つまでで、同じものが重ならない', names.length >= 1 && names.length <= 3 && new Set(names).size === names.length, names.join(' / '));
    }
    if (pg === 'rocket.html') {
      check('rocket: 8位まで表示', (await p.$$eval('#main .tr', e => e.length)) === 8, '');
      check('rocket: サカキがランキングにいない', !(await p.$eval('#main', e => e.innerText)).includes('サカキ'), '');
    }
    await close(p, pg);
  }
  // 電波がなくても、前回のデータで検索・育成判定ができる（改善A）
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ja-JP', timezoneId: 'Asia/Tokyo' });
    let offline = false;
    await ctx.route('**/*', r => {
      const u = r.request().url();
      for (const [k, f] of Object.entries(FILES)) if (u.includes(k)) {
        if (offline) return r.abort();
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(CACHE, f)) });
      }
      return u.startsWith('file:') ? r.continue() : r.abort();
    });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.join(ROOT, 'iv.html')); await p.waitForTimeout(1300);
    await p.goto('file://' + path.join(ROOT, 'search.html')); await p.waitForTimeout(1300);
    offline = true;
    await p.reload(); await p.waitForTimeout(1300);
    await p.fill('#q', 'リザードン'); await p.waitForTimeout(500);
    check('offline: 電波なしでも検索できる', (await p.$eval('#main', e => e.innerText)).includes('Charizard'), '');
    await p.goto('file://' + path.join(ROOT, 'iv.html')); await p.waitForTimeout(1300);
    await p.fill('#q', 'マリル'); await p.waitForTimeout(400);
    await p.click('[data-iv="0,15,15"]'); await p.waitForTimeout(300);
    const t = await p.$eval('#main', e => e.innerText);
    check('offline: 電波なしでも育成判定できる（ランキングも使う）', t.includes('育成すべき') && t.includes('スーパーリーグ'), t.slice(0, 50));
    check('offline: 前回のデータで判定していると知らせる', (await p.$eval('#notice', e => e.innerText)).includes('前回取得したデータ'), '');
    check('offline: JavaScriptエラーなし', !errs.length, errs.join(' / '));
    await ctx.close();
  }
  // 前日のうちにレガシー技を予告する（改善E）
  {
    const ev = (JSON.parse(fs.readFileSync(path.join(CACHE, 'sd_events.json'), 'utf8')) || [])
      .find(e => e.eventType === 'community-day' && e.start && new Date(e.start.replace(/\.\d+$/, '') + '+09:00') > new Date());
    if (ev) {
      const st = new Date(ev.start.replace(/\.\d+$/, '') + '+09:00');
      const dayBefore = new Date(Date.parse(ev.start.slice(0, 10) + 'T21:00:00+09:00') - 86400000);   // 日本時間で前日の21時
      const q = await open(b, 'index.html', { time: dayBefore });
      const bp = await q.$eval('.bonus-panel', e => e.innerText).catch(() => '');
      const lb = await q.$eval('#main', e => e.innerText);
      // そのコミュニティ・デイにレガシー技があるときだけ確かめる
      if (/レガシー技/.test(lb)) {
        check('index: 前日のおトク欄に「明日」のレガシー技が出る', /明日/.test(bp) && /レガシー技/.test(bp), bp.slice(0, 60));
        check('index: このあと7日間の一覧に「レガシー技あり」が付く', /レガシー技あり/.test(lb), '');
      }
      await close(q, 'index(前日)');
    }
  }
  // GOバトルリーグ（11/23 追加）：特別ルールが先、そのあと CP上限の低い順
  {
    const g = JSON.parse(fs.readFileSync(path.join(CACHE, 'gbl.json'), 'utf8'));
    const live = (g.events || []).find(e => new Date(e.start) <= new Date() && new Date() < new Date(e.end));
    const q = await open(b, 'gbl.html', live ? {} : { time: new Date(new Date((g.events[0] || {}).start || Date.now()).getTime() + 3600000) });
    const cards = await q.$$eval('main > .lg', es => es.map(e => ({ kind: (e.querySelector('.kind') || {}).textContent, name: (e.querySelector('.lname') || {}).textContent, n: e.querySelectorAll('.pr').length })));
    check('gbl: 開催中のリーグが出る', cards.length >= 1, JSON.stringify(cards).slice(0, 80));
    const firstNormal = cards.findIndex(c => c.kind !== '特別ルール');
    check('gbl: 特別ルールが先に並ぶ', cards.slice(firstNormal < 0 ? cards.length : firstNormal).every(c => c.kind !== '特別ルール'), cards.map(c => c.kind).join(','));
    const cpOrder = cards.filter(c => c.kind !== '特別ルール').map(c => /スーパー/.test(c.name) ? 1 : /ハイパー/.test(c.name) ? 2 : /マスター/.test(c.name) ? 3 : 0);
    check('gbl: スーパー → ハイパー → マスターの順', cpOrder.every((v, i) => !i || v >= cpOrder[i - 1]), cpOrder.join(','));
    check('gbl: 各リーグにおすすめポケモンが出る', cards.every(c => c.n >= 1), '');
    const sp = await q.$('main > .lg.special');
    if (sp) check('gbl: 特別ルールにはルールの説明が出る', /ルール/.test(await sp.innerText()), '');
    await close(q, 'gbl');
  }
  // コミュニティ・デイ当日は主役を「捕まえるべき」に（6回目で修正）。出現ポケモンの情報があるコミュニティ・デイで確かめる
  {
    const bon = JSON.parse(fs.readFileSync(path.join(CACHE, 'bonuses.json'), 'utf8')).events || {};
    const ev = (JSON.parse(fs.readFileSync(path.join(CACHE, 'sd_events.json'), 'utf8')) || [])
      .find(e => e.eventType === 'community-day' && e.start && bon[e.eventID] && (bon[e.eventID].spawns || []).length);
    if (ev) {
      const q = await open(b, 'spawns.html', { time: new Date(new Date(ev.start.replace(/\.\d+$/, '') + '+09:00').getTime() + 30 * 60000) });
      const t = await q.$eval('main', e => e.innerText);
      const hitPart = t.split('出現しにくいポケモン')[0];
      check('spawns: コミュニティ・デイの主役が捕まえるべきに入る', hitPart.includes('コミュニティ・デイの主役'), hitPart.slice(0, 60));
      await close(q, 'spawns(CD)');
    }
  }

  await b.close();
  console.log(`合格 ${passes.length} / 失敗 ${fails.length}`);
  fails.forEach(f => console.log('✗ ' + f));
  process.exit(fails.length ? 1 : 0);
})();
