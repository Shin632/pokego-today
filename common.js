/* 2ページ共通の小さな関数（ポケモン名の日本語化など） */
"use strict";
const PREFIXES = {
  "Gigantamax":"キョダイマックス","Dynamax":"ダイマックス","Eternamax":"ムゲンダイマックス","Mega":"メガ",
  "Shadow":"シャドウ","Primal":"ゲンシ","Alolan":"アローラ","Galarian":"ガラル","Hisuian":"ヒスイ","Paldean":"パルデア",
  "Shiny":"色違い", "Armored":"アーマード",
};
const FORM_WORDS = {
  "Normal":"ノーマル","Attack":"アタック","Defense":"ディフェンス","Speed":"スピード","Incarnate":"けしん","Therian":"れいじゅう",
  "Origin":"オリジン","Altered":"アナザー","Forme":"フォルム","Formes":"フォルム","Form":"フォルム","Forms":"フォルム",
  "Male":"オス","Female":"メス","Land":"ランド","Sky":"スカイ","Aria":"ボイス","Pirouette":"ステップ",
  "Hero":"ナイーブ","Crowned":"けんのおう","Sword":"けん","Shield":"たて","Ordinary":"いつも","Resolute":"かくご",
  "Dawn Wings":"あかつきのつばさ","Dusk Mane":"たそがれのたてがみ","Ultra":"ウルトラ",
  "Black":"ブラック","White":"ホワイト","Kyurem":"キュレム",
  "Busted":"ばれたすがた","Disguised":"ばけたすがた",
  "White Striped":"しろすじのすがた","Red Striped":"あかすじのすがた","Blue Striped":"あおすじのすがた",
};
function escRe(s){return s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");}
let MON_RE = null;
function buildMonRe(){
  const names = Object.keys(POKE_JA).sort((a,b)=>b.length-a.length).map(escRe);
  if (!names.length) return null;
  const pre = Object.keys(PREFIXES).join("|");
  // (先頭 or 英字以外)(接頭辞 )?(ポケモン名)( X/Y)?(英字以外 or 末尾)
  return new RegExp("(^|[^A-Za-z])(?:(" + pre + ") )?(" + names.join("|") + ")(?: ([XY]))?(?=[^A-Za-z]|$)", "g");
}
// コスチューム（「wearing 〜」）の飾りの名前
const COSTUME_JA = {"flower crown": "花かんむり", "holiday ribbon": "ホリデーのリボン"};
/** 英語の文字列中のポケモン名・フォルム・接続語を日本語化 */
// コスチュームの「◯◯ Attire」（Winter Attire Tangela など）
const ATTIRE_JA = {winter: "冬の衣装", holiday: "ホリデーの衣装", party: "パーティーの衣装"};
function jaMons(s){
  if (!s) return s;
  // 「Winter Attire Tangela」→「Tangela」＋（冬の衣装）。名前を訳したあとで括弧を付ける
  s = String(s).replace(/\b([A-Z][a-z]+) Attire ((?:(?:Alolan|Galarian|Hisuian|Paldean) )?[A-Z][\w'.é-]*)/g, (m, w, n) => `${n}\u0002${ATTIRE_JA[w.toLowerCase()] || "コスチューム"}\u0003`);
  // 「Holiday Delibird」のように、季節の衣装の名前がポケモン名の前に付くもの（後ろがポケモン名のときだけ）
  s = s.replace(/\b(Holiday|Winter|Party) ((?:(?:Alolan|Galarian|Hisuian|Paldean) )?[A-Z][\w'.é-]*)/g, (m, w, n) =>
    typeof POKE_JA !== "undefined" && POKE_JA[n.replace(/^(Alolan|Galarian|Hisuian|Paldean) /, "")] ? `${n}\u0002${ATTIRE_JA[w.toLowerCase()]}\u0003` : m);
  if (MON_RE === null) MON_RE = buildMonRe() || /$^/;
  let out = s.replace(MON_RE, (m, lead, pre, name, xy) => {
    let ja = POKE_JA[name] || name;
    if (pre) ja = PREFIXES[pre] + ja;
    if (xy) ja += xy;
    return lead + ja;
  });
  // (Normal, Defense, Attack, and Speed Formes) → （ノーマル・ディフェンス・アタック・スピードフォルム）
  out = out.replace(/\(([^()]*)\)/g, (m, inner) => {
    let t = inner;
    const keys = Object.keys(FORM_WORDS).sort((a,b)=>b.length-a.length);
    let changed = false;
    for (const k of keys){
      const re = new RegExp("\\b" + escRe(k) + "\\b", "g");
      if (re.test(t)){ t = t.replace(re, FORM_WORDS[k]); changed = true; }
    }
    if (!changed) return m;
    t = t.replace(/,? and /g, "・").replace(/, /g, "・").replace(/\s+(?=フォルム)/g, "").replace(/(\S)\s+(?=\S)/g, "$1");
    return "\u0000（" + t + "）";
  });
  out = out.replace(/\s*\u0000/g, ""); // 「名前 （フォルム）」の空白を詰める
  out = out.replace(/\u0002([^\u0003]*)\u0003/g, "（$1）");
  // 「Cottonee wearing a flower crown」→「モンメン（花かんむり）」。知らない飾りは「コスチューム」とだけ書く
  out = out.replace(/([぀-ヿ一-鿿）])\s+wearing (?:an? |a pair of )?([A-Za-z' -]+?)(?=$|[,.)]| and )/gi,
    (m, c, w) => `${c}（${COSTUME_JA[w.trim().toLowerCase()] || "コスチューム"}）`);
  // 日本語化された名前の間の and / , を「・」に
  out = out.replace(/([぀-ヿ一-鿿）XY2]),? and (?=[぀-ヿ一-鿿])/g, "$1・")
           .replace(/([぀-ヿ一-鿿）]), (?=[぀-ヿ一-鿿])/g, "$1・");
  return out;
}
function esc(s){ return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function safeUrl(u){
  try { const x = new URL(u); return x.protocol === "https:" ? x.href : null; } catch { return null; }
}
const WD = ["日","月","火","水","木","金","土"];
const pad = (n)=>String(n).padStart(2,"0");
const fmtT = (d)=>`${d.getHours()}:${pad(d.getMinutes())}`;
const fmtD = (d)=>`${d.getMonth()+1}/${d.getDate()}(${WD[d.getDay()]}${jpHoliday(d) ? "・祝" : ""})`;

// フォルム名（英語の括弧書き → 日本語）
const FORMS = {
  "Shadow": ["pre", "シャドウ"], "Mega": ["pre", "メガ"], "Primal": ["pre", "ゲンシ"],
  "Mega X": ["prepost", "メガ", "X"], "Mega Y": ["prepost", "メガ", "Y"],
  "Black": ["pre", "ブラック"], "White": ["pre", "ホワイト"],
  "Alolan": ["suf", "アローラ"], "Galarian": ["suf", "ガラル"], "Hisuian": ["suf", "ヒスイ"], "Paldean": ["suf", "パルデア"],
  "Galarian Standard": ["suf", "ガラル"], "Standard": ["drop"],
  "Busted": ["suf", "ばれたすがた"], "White Striped": ["suf", "しろすじのすがた"], "Red Striped": ["suf", "あかすじのすがた"], "Blue Striped": ["suf", "あおすじのすがた"], "Disguised": ["suf", "ばけたすがた"],
  "Origin": ["suf", "オリジンフォルム"], "Altered": ["suf", "アナザーフォルム"], "Incarnate": ["suf", "けしんフォルム"], "Therian": ["suf", "れいじゅうフォルム"],
  "Dawn Wings": ["suf", "あかつきのつばさ"], "Dusk Mane": ["suf", "たそがれのたてがみ"],
  "Crowned Sword": ["suf", "けんのおう"], "Crowned Shield": ["suf", "たてのおう"],
  "Resolute": ["suf", "かくごのすがた"], "Ordinary": ["suf", "いつものすがた"],
  "Burn": ["suf", "ブレイズカセット"], "Chill": ["suf", "フリーズカセット"], "Douse": ["suf", "アクアカセット"], "Shock": ["suf", "イナズマカセット"],
  "Unbound": ["suf", "ときはなたれし"], "Land": ["suf", "ランドフォルム"], "Sky": ["suf", "スカイフォルム"], "Aria": ["suf", "ボイスフォルム"],
  "Rapid Strike": ["suf", "れんげきのかた"], "Single Strike": ["suf", "いちげきのかた"],
  // ポワルン・デオキシス・ミノムッチ／ミノマダム・チェリム・ロトムなど
  "Rainy": ["suf", "あまみずのすがた"], "Snowy": ["suf", "ゆきぐものすがた"], "Sunny": ["suf", "たいようのすがた"],
  "Attack": ["suf", "アタックフォルム"], "Defense": ["suf", "ディフェンスフォルム"], "Speed": ["suf", "スピードフォルム"], "Normal": ["suf", "ノーマルフォルム"],
  "Plant": ["suf", "くさきのミノ"], "Sandy": ["suf", "すなちのミノ"], "Trash": ["suf", "ゴミのミノ"],
  "Overcast": ["suf", "ネガフォルム"], "Sunshine": ["suf", "ポジフォルム"],
  "Fan": ["pre", "スピン"], "Frost": ["pre", "フロスト"], "Heat": ["pre", "ヒート"], "Mow": ["pre", "カット"], "Wash": ["pre", "ウォッシュ"],
  "Female": ["suf", "メスのすがた"], "Male": ["suf", "オスのすがた"],
  "Shield": ["suf", "シールドフォルム"], "Blade": ["suf", "ブレードフォルム"],
  "Super": ["suf", "とくだいサイズ"], "Large": ["suf", "おおきいサイズ"], "Small": ["suf", "ちいさいサイズ"], "Average": ["suf", "ふつうのサイズ"],
  "10% Forme": ["suf", "10%フォルム"], "50% Forme": ["suf", "50%フォルム"], "Complete Forme": ["suf", "パーフェクトフォルム"],
  "Baile": ["suf", "めらめらスタイル"], "Pa'u": ["suf", "ふらふらスタイル"], "Pom-Pom": ["suf", "ぱちぱちスタイル"], "Sensu": ["suf", "まいまいスタイル"],
  "Dusk": ["suf", "たそがれのすがた"], "Midday": ["suf", "まひるのすがた"], "Midnight": ["suf", "まよなかのすがた"],
  "Core": ["suf", "コアのすがた"], "Meteor": ["suf", "りゅうせいのすがた"], "Full Belly": ["suf", "まんぷくもよう"], "Hangry": ["suf", "はらぺこもよう"],
  "Hero": ["suf", "れきせんのゆうしゃ"], "Armored": ["pre", "アーマード"],
  "Aqua": ["suf", "ウォーター種"], "Blaze": ["suf", "ブレイズ種"], "Combat": ["suf", "コンバット種"],
  "Curly": ["suf", "そったすがた"], "Droopy": ["suf", "たれたすがた"], "Stretchy": ["suf", "のびたすがた"],
  // ピカチュウのコスチューム
  "Libre": ["suf", "マスクド"], "Pop Star": ["suf", "ポップスター"], "Rock Star": ["suf", "ハードロック"], "Flying": ["suf", "そらとぶピカチュウ"],
  "5th Anniversary": ["suf", "5周年"], "Horizons": ["suf", "ホライズン"], "Kariyushi": ["suf", "かりゆし"], "Shaymin Scarf": ["suf", "シェイミのスカーフ"],
};
// 名前全体で置き換えるもの
const NAME_ALIAS = {"Mime (Jr)": "マネネ"};
/** PvPoke の名前（"Charizard (Mega X)" "Tornadus (Incarnate) (Shadow)" など）を日本語に */
function nameJa(en){
  if (NAME_ALIAS[en]) return NAME_ALIAS[en];
  const m = String(en).match(/^([^(]+?)\s*((?:\([^)]*\)\s*)*)$/);
  if (!m) return jaMons(en);
  const base = m[1].trim();
  let ja = (typeof POKE_JA !== "undefined" && POKE_JA[base]) || base, pre = "", post = "", suf = [];
  for (const g of m[2].match(/\(([^)]*)\)/g) || []){
    const k = g.slice(1, -1), f = FORMS[k];
    if (!f) suf.push(k);
    else if (f[0] === "pre") pre = f[1] + pre;
    else if (f[0] === "prepost"){ pre = f[1] + pre; post = f[2]; }
    else if (f[0] === "suf") suf.push(f[1]);
  }
  // 「シャドウ」は「メガ」「ゲンシ」より前に来ないので、シャドウ＋リージョンは「シャドウ〇〇（アローラ）」
  return pre + ja + post + (suf.length ? `（${suf.join("・")}）` : "");
}


// ===== イベント名の翻訳（index.html と spawns.html で使う） =====
const MONTHS = {January:1,February:2,March:3,April:4,May:5,June:6,July:7,August:8,September:9,October:10,November:11,December:12};
const MONTH_RE = "(" + Object.keys(MONTHS).join("|") + ")";
const METEORS = {
  "Leonids":"しし座流星群","Geminids":"ふたご座流星群","Perseids":"ペルセウス座流星群","Quadrantids":"しぶんぎ座流星群",
  "Lyrids":"4月こと座流星群","Orionids":"オリオン座流星群","Draconids":"10月りゅう座流星群","Taurids":"おうし座流星群",
  "Eta Aquariids":"みずがめ座η流星群","Southern Delta Aquariids":"みずがめ座δ南流星群","Ursids":"こぐま座流星群",
};
const CITIES = {"Global":"グローバル","Los Angeles":"ロサンゼルス","Kaohsiung":"高雄","New Taipei City":"新北","Taipei":"台北","Osaka":"大阪","Tokyo":"東京","Yokohama":"横浜","Sapporo":"札幌","Fukuoka":"福岡","Sendai":"仙台","Seoul":"ソウル","Paris":"パリ","London":"ロンドン","Madrid":"マドリード","Jersey City":"ジャージーシティ","New York City":"ニューヨーク"};
const LEAGUES = [
  [/\bGreat League\b/g,"スーパーリーグ"],[/\bUltra League\b/g,"ハイパーリーグ"],[/\bMaster League\b/g,"マスターリーグ"],
  [/\bLittle Cup\b/g,"リトルカップ"],[/\bLittle League\b/g,"リトルリーグ"],
];

const NAME_RULES = [
  [/^Unannounced Raid Hour$/i, ()=>"レイドアワー（ポケモンは未発表）"],
  [/^Choose Your Path: (.+?) \((\w+) (\d+), \d{4}\)$/i, (a, m, d)=>`えらべる道：${eventWordsJa(a)}（${({january:1,february:2,march:3,april:4,may:5,june:6,july:7,august:8,september:9,october:10,november:11,december:12})[m.toLowerCase()] || m}/${d}）`],
  [/^(?!.* in \d-star)(.+?) (\d)-star Raid Battles$/, (a, n)=>`${eventWordsJa(a)}：★${n}レイド`],
  [/^(.+?) Raid Hour$/, (a)=>`${jaMons(a)} レイドアワー`],
  [/^(.+?) Spotlight Hour$/, (a)=>`${jaMons(a)} スポットライトアワー`],
  [/^(.+?) in (\d)-star Raid Battles$/, (a,n)=>`★${n}レイド：${jaMons(a)}`],
  [/^(.+?) in Mega Raids$/, (a)=>`メガレイド：${jaMons(a)}`],
  [/^(.+?) in Super Mega Raids$/, (a)=>`スーパーメガレイド：${jaMons(a)}`],
  [/^(.+?) in Shadow Raids$/, (a)=>`シャドウレイド：${jaMons(a)}`],
  [/^(.+?) in Elite Raids$/, (a)=>`エリートレイド：${jaMons(a)}`],
  [/^(.+?) in Max Battles$/, (a)=>`マックスバトル：${jaMons(a)}`],
  [/^(.+?) during Max Monday$/, (a)=>`マックスマンデー：${jaMons(a)}`],
  [/^Max Monday$/, ()=>"マックスマンデー"],
  [new RegExp("^" + MONTH_RE + " Community Day Classic(?: (\\d{4}))?$"), (m, y)=>`${MONTHS[m]}月のコミュニティ・デイ クラシック${y ? " " + y : ""}`],
  [new RegExp("^" + MONTH_RE + " Community Day(?: (\\d{4}))?$"), (m, y)=>`${MONTHS[m]}月のコミュニティ・デイ${y ? " " + y : ""}`],
  [/^Twitch Drops for (.+)$/, (a)=>`Twitch ドロップ：${a}`],
  [/^(.+?) Community Day Classic$/, (a)=>`コミュニティ・デイ クラシック：${jaMons(a)}`],
  [/^(.+?) Community Day$/, (a)=>`コミュニティ・デイ：${jaMons(a)}`],
  [/^Super Mega Raid Day$/, ()=>"スーパーメガレイド・デイ"],
  [/^(.+?) Super Mega Raid Day$/, (a)=>`スーパーメガレイド・デイ：${jaMons(a)}`],
  [/^Raid Day$/, ()=>"レイド・デイ"],
  [/^(.+?) Raid Day$/, (a)=>`レイド・デイ：${jaMons(a)}`],
  [/^Max Battle Day$/, ()=>"マックスバトル・デイ"],
  [/^(.+?) Max Battle Day$/, (a)=>`マックスバトル・デイ：${jaMons(a)}`],
  [/^Hatch Day$/, ()=>"ハッチデイ"],
  [/^(.+?) Hatch Day$/, (a)=>`ハッチデイ：${jaMons(a)}`],
  [/^Research Day$/, ()=>"リサーチデイ"],
  [/^(.+?) Research Day$/, (a)=>`リサーチデイ：${jaMons(a)}`],
  [new RegExp("^GO Pass: " + MONTH_RE + "$"), (m)=>`GOパス：${MONTHS[m]}月`],
  [/^Minior Showers: (.+?)(?: (\d{4}))?$/, (a,y)=>`メテノシャワー：${METEORS[a] || a}${y ? " " + y : ""}`],
  [/^Pokémon GO Wild Area (\d{4}): (.+)$/, (y,l)=>`GO Wild Area ${y}：${l === "Global" ? "グローバル" : l}`],
  [/^Pokémon GO Tour: (.+?) - (.+?) (\d{4})$/, (a,c,y)=>`Pokémon GO Tour：${a}（${CITIES[c] || c}） ${y}`],
  // 12/17 追加
  [/^Ultra Night at (Pokémon GO Tour: .+)$/, (a)=>`${translateName({name: a, type: "event"})}・ウルトラナイト`],
  [/^Earn XP Every Day$/i, ()=>"毎日XPを獲得"],
  [/^(.+?) Timed Research$/, (a)=>`期間限定リサーチ：${jaMons(a)}`],
  [/^(.+?) Special Research$/, (a)=>`スペシャルリサーチ：${jaMons(a)}`],
  [/^(.+?) Returns$/, (a)=>`${jaMons(a)} 再登場`],
];
// イベント名によく出る英語の言葉（公式の日本語名が分からないものは、仮のカタカナ表記）。長いものから順に置き換える
const EVENT_WORDS = [
  [/\bGO Wild Area\b/g, "GOワイルドエリア"], [/\bPower Up!/g, "パワーアップ！"],
  [/\bDynamax Trails\b/g, "ダイマックス・トレイル"], [/\bTwilight Trails\b/g, "トワイライト・トレイル"], [/\bTwilight Wishes\b/g, "トワイライト・ウィッシュ"],
  [/:\s*Mega Edition\b/g, "（メガエディション）"], [/\bMega Catch Cup\b/g, "メガキャッチカップ"], [/\b(Holiday|Fighting|Jungle|Love) Cup\b/g, (m, w) => ({Holiday: "ホリデー", Fighting: "ファイティング", Jungle: "ジャングル", Love: "ラブ"})[w] + "カップ"], [/\bMountain Cup\b/g, "マウンテンカップ"], [/\s*\bEdition\b/g, "エディション"], [/\bCup\b/g, "カップ"],
  [/\bPok[eé]mon GO and (\w+)/g, "ポケモンGO × $1"], [/\bPok[eé]mon GO(?! Tour)\b/g, "ポケモンGO"], [/\bPok[eé]mon(?! GO)/g, "ポケモン"],
  [/\b(?:Latin America|LAIC) International Championships\b/g, "ラテンアメリカ・インターナショナル・チャンピオンシップス"],
  [/\b(?:North America|NAIC) International Championships\b/g, "北アメリカ・インターナショナル・チャンピオンシップス"],
  [/\b(?:Europe|EUIC) International Championships\b/g, "ヨーロッパ・インターナショナル・チャンピオンシップス"],
  [/\bWorld Championships\b/g, "ワールドチャンピオンシップス"],
  // 公式の日本語名を確かめられていないもの（カタカナに置き換えただけ）
  [/(?:Pok[eé]mon|ポケモン) Champions Celebration( Event)?\b/g, "ポケモンチャンピオンズ記念イベント"], [/\bTropical Paradise\b/g, "トロピカル・パラダイス"],
  // 12/1 追加（公式の日本語名は確かめられていない。カタカナにしたもの）
  [/\bDaydream Destinations\b/g, "デイドリーム・デスティネーション"], [/\bWinter Holiday\b/g, "ウィンターホリデー"], [/\bNew Year's\b/g, "ニューイヤー"],
  [/\bClone Special\b/g, "コピーポケモン"], [/\bHoliday Cup\b/g, "ホリデーカップ"], [/\bFighting Cup\b/g, "ファイティングカップ"],
  [/\bJungle Cup\b/g, "ジャングルカップ"], [/\bLove Cup\b/g, "ラブカップ"],
  [/\bHoliday Gift\b/g, "ホリデーギフト"], [/\bWinter Marathon\b/g, "ウィンターマラソン"], [/\bWarming Up\b/g, "ウォーミングアップ"],
  [/^Gone Fishing$/g, "ゴーン・フィッシング"],
  [/\bAlola\b/g, "アローラ"], [/\bTwilight\b/g, "トワイライト"], [/\bTrails\b/g, "トレイル"], [/\bWishes\b/g, "ウィッシュ"], [/\bDynamax\b/g, "ダイマックス"],
];
function eventWordsJa(s){ for (const [re, ja] of EVENT_WORDS) s = s.replace(re, ja); return s.replace(/([^\x00-\x7F]): /g, "$1："); }
function translateName(ev){
  // 「[Makeup] 〇〇」は中止になった回の振り替え開催
  const makeup = /^\s*\[Make-?up\]\s*/i.test(ev.name);
  if (makeup) return translateName({...ev, name: ev.name.replace(/^\s*\[Make-?up\]\s*/i, "")}) + "（振り替え開催）";
  let s = ev.name.replace(/^\s*\[(?:Canceled|Cancelled)\]\s*/i, "").trim();
  if (ev.type === "go-battle-league"){
    s = s.replace(/\s*\|\s*[^|]*$/, ""); // 末尾の「| シーズン名」を除去
    for (const [re, ja] of LEAGUES) s = s.replace(re, ja);
    s = s.replace(/,? and /g, "、").replace(/, /g, "、");
    return eventWordsJa(s);
  }
  for (const [re, fn] of NAME_RULES){
    const m = s.match(re);
    if (m) return eventWordsJa(fn(...m.slice(1)));
  }
  return eventWordsJa(jaMons(s));
}


// 出会えると人気・貴重なポケモン（このアプリの判断。ドラゴン系の進化前、化石、ラプラスなど）
const PRIZE_MONS = new Set(["Dratini","Larvitar","Bagon","Beldum","Gible","Axew","Deino","Goomy","Jangmo-o","Frigibax","Dreepy",
  "Lapras","Snorlax","Aerodactyl","Omanyte","Kabuto","Lileep","Anorith","Cranidos","Shieldon","Tirtouga","Archen","Tyrunt","Amaura",
  "Riolu","Feebas","Scyther","Chansey","Togepi","Ralts","Mawile"]);
// コレクション（模様・姿集め）以外に使い道がないポケモン。出現が少なくても、リサーチや野生ではハズレ（グレー）にする
const COLLECTION_ONLY = new Map([
  ["Spinda", "模様集め（コレクション）以外に使い道がない"],
  ["Ditto", "図鑑・コレクション以外に使い道がない（バトルではほぼ使われない）"],
]);

// ===== フィールドリサーチのタスク文の翻訳（research.html と search.html で使う） =====
const TYPES_JA = {Normal:"ノーマル",Fire:"ほのお",Water:"みず",Grass:"くさ",Electric:"でんき",Ice:"こおり",Fighting:"かくとう",Poison:"どく",
  Ground:"じめん",Flying:"ひこう",Psychic:"エスパー",Bug:"むし",Rock:"いわ",Ghost:"ゴースト",Dragon:"ドラゴン",Dark:"あく",Steel:"はがね",Fairy:"フェアリー"};
const THROWS = {Nice:"ナイス",Great:"グレート",Excellent:"エクセレント"};
const STARS = {one:1,two:2,three:3,four:4,five:5,six:6};
const N = (w) => /^an?$/i.test(w) ? 1 : w;
const row = (r) => r ? "連続で" : "";
const TASK_RULES = [
  [/^Catch (\d+|an?) Pokémon$/i, (n) => `ポケモンを${N(n)}匹捕まえる`],
  [/^Catch (\d+|an?) (\w+)- or (\w+)-type Pokémon$/i, (n, a, b) => `${TYPES_JA[a] || a}か${TYPES_JA[b] || b}タイプのポケモンを${N(n)}匹捕まえる`],
  [/^Catch (\d+|an?) (\w+)-type Pokémon$/i, (n, t) => `${TYPES_JA[t] || t}タイプのポケモンを${N(n)}匹捕まえる`],
  [/^Catch (\d+) different species of Pokémon$/i, (n) => `ちがう種類のポケモンを${n}匹捕まえる`],
  [/^Catch (\d+|an?) Pokémon with Weather Boost$/i, (n) => `天候ブーストされたポケモンを${N(n)}匹捕まえる`],
  [/^Catch (\d+|an?) Shadow Pokémon$/i, (n) => `シャドウポケモンを${N(n)}匹捕まえる`],
  [/^Use (\d+|an?) Berr(?:y|ies) to help catch Pokémon$/i, (n) => `きのみを${N(n)}個使ってポケモンを捕まえる`],
  [/^Make (\d+|an?) (Nice|Great|Excellent) Curveball Throws?( in a row)?$/i, (n, t, r) => `${THROWS[t]}カーブボールを${N(n)}回${row(r)}投げる`],
  [/^Make (\d+|an?) (Nice|Great|Excellent) Throws?( in a row)?$/i, (n, t, r) => `${THROWS[t]}スローを${N(n)}回${row(r)}投げる`],
  [/^Make (\d+|an?) Curveball Throws?( in a row)?$/i, (n, r) => `カーブボールを${N(n)}回${row(r)}投げる`],
  [/^Battle in (\d+|an?) raids?$/i, (n) => `レイドバトルに${N(n)}回参加する`],
  [/^Win (\d+|an?) raids?$/i, (n) => `レイドバトルに${N(n)}回勝つ`],
  [/^Win an? (\w+)-star raid or higher$/i, (s) => `★${STARS[s.toLowerCase()] || s}以上のレイドバトルに勝つ`],
  [/^Win (\d+|an?) Max Battles?$/i, (n) => `マックスバトルに${N(n)}回勝つ`],
  [/^Battle in (\d+|an?) Max Battles?$/i, (n) => `マックスバトルに${N(n)}回参加する`],
  [/^Unlock (\d+|an?) Max Moves?$/i, (n) => `マックスわざを${N(n)}回解放する`],
  [/^Defeat (\d+|an?) Team GO Rocket Grunts?$/i, (n) => `GOロケット団のしたっぱに${N(n)}回勝つ`],
  [/^Earn (\d+) Stardust$/i, (n) => `ほしのすなを${n}集める`],
  [/^Earn (\d+) XP$/i, (n) => `XPを${n}獲得する`],
  [/^Earn (\d+|an?) Cand(?:y|ies) walking with your buddy$/i, (n) => `相棒と歩いてアメを${N(n)}個見つける`],
  [/^Explore (\d+(?:\.\d+)?) km$/i, (n) => `${n}km歩く`],
  [/^Hatch (\d+|an?) Eggs?$/i, (n) => `タマゴを${N(n)}個かえす`],
  [/^Spin (\d+|an?) PokéStops? or Gyms?$/i, (n) => `ポケストップかジムを${N(n)}回まわす`],
  [/^Spin (\d+|an?) PokéStops?$/i, (n) => `ポケストップを${N(n)}回まわす`],
  [/^Spin (\d+|an?) PokéStops? you haven't visited before$/i, (n) => `まだ回したことのないポケストップを${N(n)}回まわす`],
  [/^Use (\d+|an?) Lure Modules? at (?:a )?PokéStops?$/i, (n) => `ポケストップでルアーモジュールを${N(n)}個使う`],
  [/^Use (\d+|an?) Incenses?$/i, (n) => `おこうを${N(n)}個使う`],
  [/^Take a snapshot of a wild Pokémon$/i, () => "野生のポケモンのGOスナップショットを撮る"],
  [/^Take (\d+|an?) snapshots? of (.+)$/i, (n, w) => `${jaMons(w)}のGOスナップショットを${N(n)}回撮る`],
  [/^Evolve (\d+|an?) Pokémon$/i, (n) => `ポケモンを${N(n)}匹進化させる`],
  [/^Power up Pokémon (\d+) times$/i, (n) => `ポケモンを${n}回強化する`],
  [/^Catch (\d+|an?) Pokémon while in a party$/i, (n) => `パーティを組んでポケモンを${N(n)}匹捕まえる`],
  [/^Power up (\w+)-type Pokémon (\d+) times$/i, (t, n) => TYPES_JA[t] ? `${TYPES_JA[t]}タイプのポケモンを${n}回強化する` : null],
  [/^Send (\d+|an?) Gifts? and add a sticker to each$/i, (n) => `ステッカーを付けてギフトを${N(n)}個送る`],
  [/^Send (\d+|an?) Gifts? to friends$/i, (n) => `フレンドにギフトを${N(n)}個送る`],
  [/^Trade (\d+|an?) Pokémon$/i, (n) => `ポケモンを${N(n)}回交換する`],
  [/^Purify (\d+|an?) Shadow Pokémon$/i, (n) => `シャドウポケモンを${N(n)}匹リトレーンする`],
  [/^Mega Evolve (\d+|an?) Pokémon$/i, (n) => `ポケモンを${N(n)}回メガシンカさせる`],
  [/^Transfer (\d+|an?) Pokémon$/i, (n) => `ポケモンを${N(n)}匹博士に送る`],
  [/^Battle in the GO Battle League (\d+) times$/i, (n) => `GOバトルリーグで${n}回対戦する`],
  [/^Win (\d+|an?) battles? in the GO Battle League$/i, (n) => `GOバトルリーグで${N(n)}回勝つ`],
  [/^Use (\d+|an?) supereffective Charged Attacks?.*$/i, (n) => `効果ばつぐんのスペシャルアタックを${N(n)}回使う`],
  [/^Play with your buddy (\d+) times$/i, (n) => `相棒と${n}回遊ぶ`],
  [/^Give your buddy (\d+|an?) treats?$/i, (n) => `相棒におやつを${N(n)}回あげる`],
  [/^Earn (\d+|an?) hearts? with your buddy$/i, (n) => `相棒とハートを${N(n)}個ためる`],
  [/^Catch (\d+|an?) (.+)$/i, (n, w) => { const j = jaMons(w); return j !== w ? `${j}を${N(n)}匹捕まえる` : null; }],
];
function translateTask(t){
  const s = String(t || "").trim();
  for (const [re, fn] of TASK_RULES){ const m = s.match(re); if (m){ const r = fn(...m.slice(1)); if (r) return {ja: r, ok: true}; } }
  return {ja: jaMons(s), ok: false};
}


// ===== 電波がないときのための保存（前回取れたデータを使う） =====
/** ブラウザに保存したデータを読む（壊れていたら null） */
function cacheGet(key){ try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; } }
/** ブラウザに保存する（容量いっぱいなどで保存できなくても止めない） */
function cacheSet(key, v){ try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } }
/**
 * データを取りに行き、取れたら保存。取れなければ前回保存した分を返す。
 * fetcher: () => Promise<data>、valid: data → true/false（形が正しいか）、unwrap: 保存した形 → data（他ページと保存の形が違うとき用）
 * 戻り値：{data, cached（前回の分を使ったか）}
 */
async function fetchWithCache(key, fetcher, valid, unwrap = (x) => x, wrap = (x) => x){
  try {
    const d = await fetcher();
    if (valid(d)){ cacheSet(key, wrap(d)); return {data: d, cached: false}; }
  } catch {}
  const c = unwrap(cacheGet(key));
  return c && valid(c) ? {data: c, cached: true} : {data: null, cached: false};
}

// ===== タイプの札の文字色：背景色に対して読みやすいほう（白か黒）を選ぶ =====
function luminance(hex){
  const m = String(hex || "").match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return 0.2;
  const v = m.slice(1).map(x => { const c = parseInt(x, 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
/** 背景色 hex に対して、白と黒（#1a1a1a）のうちコントラスト比が高いほう */
function typeFg(hex){
  const l = luminance(hex);
  return 1.05 / (l + 0.05) >= (l + 0.05) / (0.0103 + 0.05) ? "#fff" : "#1a1a1a";
}

// ===== データが古いときの注意（取得元が止まっていると気づけないため） =====
/** date（データを作った日時）から hours 時間以上たっていたら、id="stale" の欄に注意を出す。what＝何のデータか */
function staleText(date, hours, what){
  const d = date ? new Date(date) : null;
  if (!d || isNaN(d)) return "";
  const h = (Date.now() - d.getTime()) / 3600000;
  if (h < hours) return "";
  const ago = h >= 48 ? `${Math.floor(h / 24)}日` : `${Math.floor(h)}時間`;
  return `${what}が${ago}ほど更新されていません（最終：${fmtD(d)} ${fmtT(d)}）。データの取得元が止まっている可能性があり、内容が古いかもしれません。`;
}
function showStale(msgs){
  const el = document.getElementById("stale"); if (!el) return;
  const list = (Array.isArray(msgs) ? msgs : [msgs]).filter(Boolean);
  el.innerHTML = list.length ? `<div class="notice">⚠️ ${list.join("<br>⚠️ ")}</div>` : "";
}

// ===== 日本の祝日（振替休日・国民の休日を含む）。春分・秋分の日は計算式（1980〜2099年で使える近似式） =====
function jpHolidayBase(y, m, d){
  const dow = new Date(y, m - 1, d).getDay();
  const nthMon = (n) => dow === 1 && Math.ceil(d / 7) === n;
  const k = y - 1980;
  const spring = Math.floor(20.8431 + 0.242194 * k - Math.floor(k / 4));
  const autumn = Math.floor(23.2488 + 0.242194 * k - Math.floor(k / 4));
  if (m === 1 && d === 1) return "元日";
  if (m === 1 && nthMon(2)) return "成人の日";
  if (m === 2 && d === 11) return "建国記念の日";
  if (m === 2 && d === 23) return "天皇誕生日";
  if (m === 3 && d === spring) return "春分の日";
  if (m === 4 && d === 29) return "昭和の日";
  if (m === 5 && d === 3) return "憲法記念日";
  if (m === 5 && d === 4) return "みどりの日";
  if (m === 5 && d === 5) return "こどもの日";
  if (m === 7 && nthMon(3)) return "海の日";
  if (m === 8 && d === 11) return "山の日";
  if (m === 9 && nthMon(3)) return "敬老の日";
  if (m === 9 && d === autumn) return "秋分の日";
  if (m === 10 && nthMon(2)) return "スポーツの日";
  if (m === 11 && d === 3) return "文化の日";
  if (m === 11 && d === 23) return "勤労感謝の日";
  return "";
}
/** Date → 祝日名（祝日でなければ ""） */
function jpHoliday(date){
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  const base = jpHolidayBase(y, m, d);
  if (base) return base;
  // 振替休日：日曜の祝日のあと、祝日でない最初の日
  for (let i = 1; i <= 7; i++){
    const p = new Date(y, m - 1, d - i);
    if (!jpHolidayBase(p.getFullYear(), p.getMonth() + 1, p.getDate())) break;
    if (p.getDay() === 0) return "振替休日";
  }
  // 国民の休日：前の日と次の日が祝日にはさまれた平日
  const prev = new Date(y, m - 1, d - 1), next = new Date(y, m - 1, d + 1);
  if (date.getDay() !== 0 && jpHolidayBase(prev.getFullYear(), prev.getMonth() + 1, prev.getDate()) && jpHolidayBase(next.getFullYear(), next.getMonth() + 1, next.getDate())) return "国民の休日";
  return "";
}

// ===== 本編（コアシリーズ）にあるメガシンカ・ゲンシカイキ（図鑑番号 → 姿の付け足し文字） =====
// ポケモンGOに入っているかは、ゲームのデータ（pokedex.json）に「_mega」「_primal」の姿があるかで判断する。
// GOで解禁されると元データに入るので、自動で「解禁済み」扱いになる。この一覧は手で持っている（公開データに無いため）。
//  XY・ORAS（2013〜2014年）
const MAIN_MEGAS_XY = {3:[""],6:["X","Y"],9:[""],15:[""],18:[""],65:[""],80:[""],94:[""],115:[""],127:[""],130:[""],142:[""],150:["X","Y"],
  181:[""],208:[""],212:[""],214:[""],229:[""],248:[""],254:[""],257:[""],260:[""],282:[""],302:[""],303:[""],306:[""],308:[""],310:[""],
  319:[""],323:[""],334:[""],354:[""],359:[""],362:[""],373:[""],376:[""],380:[""],381:[""],382:["P"],383:["P"],384:[""],428:[""],445:[""],
  448:[""],460:[""],475:[""],531:[""],719:[""]};
//  Pokémon レジェンズ Z-A（2025年）。670 フラエッテは「えいえんのはな」だけがメガシンカできるので含めない
const MAIN_MEGAS_ZA = {36:[""],71:[""],121:[""],149:[""],154:[""],160:[""],227:[""],478:[""],500:[""],530:[""],545:[""],560:[""],604:[""],
  609:[""],652:[""],655:[""],658:[""],668:[""],687:[""],689:[""],691:[""],701:[""],718:[""],780:[""],870:[""]};
//  Pokémon レジェンズ Z-A 追加コンテンツ（2025年12月）。359 アブソル・445 ガブリアス・448 ルカリオは「Z」が追加
const MAIN_MEGAS_ZA_DLC = {26:["X","Y"],358:[""],359:["Z"],398:[""],445:["Z"],448:["Z"],485:[""],491:[""],623:[""],678:[""],740:[""],
  768:[""],801:[""],807:[""],952:[""],970:[""],978:[""],998:[""]};
/** 図鑑番号 → 本編のメガシンカの姿（[{suffix, game}]） */
function mainMegaForms(dex){
  const out = [];
  for (const [table, game] of [[MAIN_MEGAS_XY, "XY・ORAS"], [MAIN_MEGAS_ZA, "レジェンズ Z-A"], [MAIN_MEGAS_ZA_DLC, "レジェンズ Z-A 追加コンテンツ"]])
    for (const suf of table[dex] || []) out.push({suffix: suf, game});
  return out;
}
// ===== ポケモンの当たり・ハズレ（野生・イベント・タマゴ・色違いのページで共通） =====
// M：megas.json（evoUse：進化・メガ後の役立ち度、catchDust：捕まえたときのほしのすなが特別に多い分）
// floor10：個体値が最低10になる入手方法（タマゴ・リサーチ・レイド）なら true。その場合、ジム防衛・スーパー／ハイパーリーグ向きなだけのものは
//          当たりにしない（個体値が低いほうが良い・野生で捕まえても同じため）。リサーチのページと同じ基準
const JUDGE = {HIT_U: 0.55, ML_HIT: 30, DUST_HIT: 400};
const monKeyOf = (n) => String(n || "").replace(/ wearing .*$/i, "").replace(/ \(.*\)$/, "").replace(/ \d+$/, "").trim();
function judgeMon(name, M, floor10 = false){
  const k = monKeyOf(name), base = k.replace(/^(Alolan|Galarian|Hisuian|Paldean) /, "");
  const ev = M && M.evoUse ? M.evoUse[k] || null : null;
  const prize = PRIZE_MONS.has(base), u = ev ? ev.u : 0, ua = ev ? ev.ua || 0 : 0, pvp = ev && ev.pvp ? ev.pvp : null;
  const ml = ev && ev.ml && ev.ml.rank <= JUDGE.ML_HIT ? ev.ml : null;
  const dust = M && M.catchDust ? M.catchDust[k] || 0 : 0;
  const coll = COLLECTION_ONLY.get(base) || "";
  const strong = floor10 ? (ua >= JUDGE.HIT_U || !!ml) : u >= JUDGE.HIT_U;
  const cls = coll ? "miss" : prize || strong || dust >= JUDGE.DUST_HIT ? "hit" : (M && M.evoUse && !prize && u === 0 && !pvp ? "miss" : "");
  const why = [];
  if (coll) why.push(coll);
  if (prize) why.push("人気・貴重なポケモン");
  if (dust >= JUDGE.DUST_HIT) why.push(`ほしのすな稼ぎ：捕まえたときのほしのすながふつうより +${dust} 多い`);
  if (floor10){
    if (ev && ev.useA && ua >= JUDGE.HIT_U) why.push(`${nameJa(ev.bestA)}：${ev.useA}`);
    if (ml) why.push(`PvP：${nameJa(ml.best)}がマスターリーグ ${ml.rank}位`);
  } else if (ev && ev.use) why.push(`${nameJa(ev.best)}：${ev.use}`);
  if (pvp && !(floor10 && ml && pvp.league === "マスターリーグ")) why.push(`PvP：${nameJa(pvp.best)}（${pvp.league} ${pvp.rank}位）`);
  if (cls === "miss" && !coll) why.push("進化しても育成ランキング上位30位に入らず、PvPでも上位に入らない");
  const notForTask = floor10 && cls === "" && (u >= JUDGE.HIT_U || (pvp && pvp.league !== "マスターリーグ"));
  if (notForTask) why.push("ジム防衛やスーパー・ハイパーリーグ向きだが、個体値が最低10なので野生で捕まえた個体のほうが向く");
  return {cls, why, u, prize, dust, coll, ev, ml, pvp, notForTask};
}

// ===== 地域限定ポケモン（決まった地域でしか野生で出ない） =====
// [出る地域, 日本で野生で出るか]。日本："yes" 出る／"no" ふだんは出ない／"varies" 時期で入れ替わる・情報源で食い違う／"part:説明" 一部だけ
// 2026/11 にウェブ上の複数の攻略サイトで調べた内容（公式の一覧は無い）。サイトによって範囲の書き方が違うものは広めに書いている
const REGIONAL_INFO = {
  farfetchd: ["アジアの一部（日本・韓国・台湾など）", "yes"],
  kangaskhan: ["オーストラリア", "no"], mr_mime: ["ヨーロッパ", "no"], tauros: ["北アメリカ", "no"], heracross: ["中南米", "no"],
  corsola: ["赤道付近の暖かい地域", "part:日本では沖縄など南の一部だけで出ます"],
  torkoal: ["南アジア・東南アジアなど", "no"], tropius: ["アフリカなど（情報源によって範囲が違う）", "no"],
  relicanth: ["ニュージーランド周辺など", "no"], pachirisu: ["カナダ・アラスカ・ロシアなどの北の寒い地域", "no"],
  chatot: ["南半球", "no"], carnivine: ["アメリカ南東部", "no"],
  zangoose: ["2つの地域に分かれ、ハブネークと時期で入れ替わる", "varies"], seviper: ["2つの地域に分かれ、ザングースと時期で入れ替わる", "varies"],
  lunatone: ["東西の半球で分かれ、ソルロックと時期で入れ替わる", "varies"], solrock: ["東西の半球で分かれ、ルナトーンと時期で入れ替わる", "varies"],
  volbeat: ["2つの地域に分かれ、イルミーゼと時期で入れ替わる", "varies"], illumise: ["2つの地域に分かれ、バルビートと時期で入れ替わる", "varies"],
  pansage: ["アジア・太平洋", "yes"], simisage: ["アジア・太平洋", "yes"],
  pansear: ["ヨーロッパ・中東・アフリカ・インド", "no"], simisear: ["ヨーロッパ・中東・アフリカ・インド", "no"],
  panpour: ["南北アメリカ", "no"], simipour: ["南北アメリカ", "no"],
  sawk: ["ヨーロッパ・アジア・オセアニア", "yes"], throh: ["南北アメリカ・アフリカ", "no"],
  heatmor: ["東半球", "yes"], durant: ["西半球", "no"],
  bouffalant: ["ニューヨーク周辺", "no"], sigilyph: ["エジプト・ギリシャ周辺", "no"], maractus: ["中南米", "no"],
  basculin: ["あかすじ・あおすじの姿で出る地域が違う", "varies"],
  klefki: ["フランス", "no"], hawlucha: ["メキシコ", "no"], comfey: ["ハワイ", "no"], stonjourner: ["イギリス", "no"],
  shellos: ["にしのうみ・ひがしのうみの姿で出る地域が違う", "part:日本では ひがしのうみ の姿が出ます"],
  gastrodon: ["にしのうみ・ひがしのうみの姿で出る地域が違う", "part:日本では ひがしのうみ の姿が出ます"],
  oricorio_sensu: ["アジア・太平洋（まいまいスタイル）", "yes"],
  oricorio_pau: ["太平洋の島々（ふらふらスタイル）", "part:日本では小笠原諸島の周辺だけで出るとされています"],
  oricorio_baile: ["ヨーロッパ・アフリカ・中東など（めらめらスタイル）", "no"], oricorio_pom_pom: ["南北アメリカ（ぱちぱちスタイル）", "no"],
  tatsugiri_curly: ["姿によって出る地域が違う", "unknown"], tatsugiri_droopy: ["姿によって出る地域が違う", "unknown"], tatsugiri_stretchy: ["姿によって出る地域が違う", "unknown"],
};
const REGIONAL_JP = {yes: "日本でも野生で出ます", no: "日本では、ふだんは野生で出ません",
  varies: "日本で出るかは時期しだいです。情報源によって書き方が違います", unknown: "日本でどの姿が出るかは、このアプリでは確かめられていません"};
/** 地域限定の情報。sp：ポケモン、fam：系統（進化前が地域限定のときも拾う）、tagged：元データ（PvPoke）で地域限定の印があるか
 *  戻り値：{where, jp, from}（from：地域限定なのが進化前のときそのポケモン）か null */
function regionalInfo(sp, fam = [], tagged = false){
  const key = (x) => x.id.replace(/_(mega|mega_x|mega_y|shadow)$/, "");
  const hit = REGIONAL_INFO[key(sp)];
  const mk = (h, from) => ({where: h[0], jp: h[1].startsWith("part:") ? h[1].slice(5) : REGIONAL_JP[h[1]] || "", from});
  if (hit) return mk(hit, null);
  // 進化前（実際に進化のつながりがあるものだけ。カモネギとネギガナイトのように系統が同じでも姿が違うものは含めない）
  const anc = new Set([key(sp)]);
  for (let changed = true; changed;){
    changed = false;
    for (const x of fam) if (!anc.has(key(x)) && (x.evo || []).some(e => anc.has(e.replace(/_shadow$/, "")))){ anc.add(key(x)); changed = true; }
  }
  const pre = fam.find(x => key(x) !== key(sp) && anc.has(key(x)) && REGIONAL_INFO[key(x)]);
  if (pre) return mk(REGIONAL_INFO[key(pre)], pre);
  return tagged ? {where: "決まった地域", jp: "", from: null} : null;
}

/** 本編では進化するが、ポケモンGOにはまだ進化先がいないもの（ジュラルドン→ブリジュラスなど）。fam：系統のポケモン。
 *  データ（pokedex.json の futureEvo）は、本編の進化のつながり（PokeAPI）とGOの実装状況を比べて作っている */
function futureEvos(fam){
  const seen = new Set(), out = [];
  for (const f of fam || []) for (const e of f.futureEvo || []){
    if (seen.has(e.dex)) continue;
    seen.add(e.dex); out.push({...e, from: f});
  }
  return out;
}
/** 進化の解禁に備えて残す目安（メガシンカの解禁待ちと同じ）：攻撃13以上・全体80%以上 */
const FUTURE_KEEP = {atk: 13, pct: 0.8};

/**
 * 本編にはあるが、ポケモンGOではまだ解禁されていないメガシンカ。
 * species：その図鑑番号の通常の姿（{dex, name}）、goForms：GOのデータにあるその図鑑番号のメガ・ゲンシの姿の数
 * 戻り値：[{name: "メガエンブオー", game}]（GOに入っている数より本編のほうが多い分）
 */
function unreleasedMegas(species, goForms){
  const forms = mainMegaForms(species.dex);
  if (forms.length <= goForms) return [];
  const base = nameJa(species.name).replace(/（.*）$/, "");
  // GOに入っている分は、古いもの（XY・ORAS → Z-A → 追加コンテンツ）から順に入ったとみなす
  return forms.slice(goForms).map(f => ({name: f.suffix === "P" ? `ゲンシ${base}` : `メガ${base}${f.suffix}`, game: f.game}));
}

// 進化ではないが、同じ個体値のまま姿が変わるもの（王の姿・合体）。育成判定・検索で、変わった後の姿も含めて評価する
const FORM_TO = {
  zacian_hero: ["zacian_crowned_sword"], zamazenta_hero: ["zamazenta_crowned_shield"],
  necrozma: ["necrozma_dawn_wings", "necrozma_dusk_mane"], kyurem: ["kyurem_black", "kyurem_white"],
};

// ===== マックスバトルの目安（検索・育成判定で共通） =====
// ダイマックスできる最終進化の中で、攻撃（与えるダメージ）と耐久（防御×HP）が何位か。種族値だけの目安
// （技や相手のタイプは入っていない）。ページ側の SPECIES・BY_ID を使う
let MAX_RANK_CACHE = null;
function maxBattlePool(){
  if (MAX_RANK_CACHE && MAX_RANK_CACHE.src === SPECIES) return MAX_RANK_CACHE;
  const pool = SPECIES.filter(x => x.dmax && !/_(shadow|mega|mega_x|mega_y|primal)$/.test(x.id) && !(x.evo || []).some(e => BY_ID[e] && BY_ID[e].dmax));
  return MAX_RANK_CACHE = {src: SPECIES, pool, n: pool.length};
}
/** 種族 sp の、マックスバトルでの攻撃・耐久の順位（sp が一覧に無くても、種族値から何位相当かを出す） */
function maxBattleRank(sp){
  const {pool, n} = maxBattlePool();
  const others = pool.filter(x => x.id !== sp.id);
  const a = 1 + others.filter(x => x.stats[0] > sp.stats[0]).length;
  const t = 1 + others.filter(x => x.stats[1] * x.stats[2] > sp.stats[1] * sp.stats[2]).length;
  return {a, t, n: Math.max(n, others.length + 1)};
}
/** 順位 → ◎○△（種類が少ないので割合で決める：上位25%で◎、50%で○） */
function maxBattleMark(top, n){ return top <= Math.max(3, Math.round(n * 0.25)) ? "◎" : top <= Math.round(n * 0.5) ? "○" : "△"; }

// ===== 満月（天文計算。Meeus『Astronomical Algorithms』49章の式。誤差は数分程度） =====
/** k 番目の満月（2000年1月を起点に数えた番号）の時刻（Date）。k は整数 */
function fullMoonK(k){
  const kk = k + 0.5, T = kk / 1236.85, rad = Math.PI / 180;
  let jde = 2451550.09766 + 29.530588861 * kk + 0.00015437 * T * T - 0.00000015 * T ** 3 + 0.00000000073 * T ** 4;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const M = (2.5534 + 29.1053567 * kk - 0.0000014 * T * T - 0.00000011 * T ** 3) * rad;
  const Mp = (201.5643 + 385.81693528 * kk + 0.0107582 * T * T + 0.00001238 * T ** 3 - 0.000000058 * T ** 4) * rad;
  const F = (160.7108 + 390.67050284 * kk - 0.0016118 * T * T - 0.00000227 * T ** 3 + 0.000000011 * T ** 4) * rad;
  const O = (124.7746 - 1.56375588 * kk + 0.0020672 * T * T + 0.00000215 * T ** 3) * rad;
  const sin = Math.sin;
  jde += -0.40614 * sin(Mp) + 0.17302 * E * sin(M) + 0.01614 * sin(2 * Mp) + 0.01043 * sin(2 * F)
    + 0.00734 * E * sin(Mp - M) - 0.00514 * E * sin(Mp + M) + 0.00209 * E * E * sin(2 * M) - 0.00111 * sin(Mp - 2 * F)
    - 0.00057 * sin(Mp + 2 * F) + 0.00056 * E * sin(2 * Mp + M) - 0.00042 * sin(3 * Mp) + 0.00042 * E * sin(M + 2 * F)
    + 0.00038 * E * sin(M - 2 * F) - 0.00024 * E * sin(2 * Mp - M) - 0.00017 * sin(O) - 0.00007 * sin(Mp + 2 * M)
    + 0.00004 * sin(2 * Mp - 2 * F) + 0.00004 * sin(3 * M) + 0.00003 * sin(Mp + M - 2 * F) + 0.00003 * sin(2 * Mp + 2 * F)
    - 0.00003 * sin(Mp + M + 2 * F) + 0.00003 * sin(Mp - M + 2 * F) - 0.00002 * sin(Mp - M - 2 * F) - 0.00002 * sin(3 * Mp + M)
    + 0.00002 * sin(4 * Mp);
  // 惑星による小さな補正
  const A = [299.77 + 0.107408 * kk - 0.009173 * T * T, 251.88 + 0.016321 * kk, 251.83 + 26.651886 * kk, 349.42 + 36.412478 * kk,
    84.66 + 18.206239 * kk, 141.74 + 53.303771 * kk, 207.14 + 2.453732 * kk, 154.84 + 7.30686 * kk, 34.52 + 27.261239 * kk,
    207.19 + 0.121824 * kk, 291.34 + 1.844379 * kk, 161.72 + 24.198154 * kk, 239.56 + 25.513099 * kk, 331.55 + 3.592518 * kk];
  const W = [0.000325, 0.000165, 0.000164, 0.000126, 0.00011, 0.000062, 0.00006, 0.000056, 0.000047, 0.000042, 0.00004, 0.000037, 0.000035, 0.000023];
  for (let i = 0; i < 14; i++) jde += W[i] * sin(A[i] * rad);
  const dT = 69 / 86400;   // 地球の自転の遅れ（TT と UT の差。2020年代はおよそ69秒）
  return new Date((jde - dT - 2440587.5) * 86400000);
}
/** date より後（同じ時刻を含む）の最初の満月 */
function nextFullMoon(date = new Date()){
  const y = date.getUTCFullYear() + (date.getUTCMonth() + date.getUTCDate() / 31) / 12;
  let k = Math.floor((y - 2000) * 12.3685) - 2;
  for (let i = 0; i < 6; i++, k++){ const t = fullMoonK(k); if (t >= date) return t; }
  return null;
}
