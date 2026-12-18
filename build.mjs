import { readFileSync, writeFileSync } from "node:fs";

const data = JSON.parse(readFileSync("data.json", "utf8"));
const { meta, categories, verdicts, items } = data;

/* ---------- проверки ---------- */
const errs = [];
const ytId = (u) => (String(u).match(/^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/) || [])[1];
const catIds = new Set(categories.map(([id]) => id));
const verIds = new Set(Object.keys(verdicts));
const seen = new Set();
for (const [i, it] of items.entries()) {
  const at = `items[${i}] ${it.name || "?"}`;
  if (!it.id) errs.push(`${at}: нет id`);
  if (seen.has(it.id)) errs.push(`${at}: повтор id ${it.id}`);
  seen.add(it.id);
  if (!catIds.has(it.cat)) errs.push(`${at}: неизвестная категория ${it.cat}`);
  if (!verIds.has(it.verdict)) errs.push(`${at}: неизвестный вердикт ${it.verdict}`);
  for (const f of ["name", "what", "opinion", "use"]) {
    if (!it[f] || !String(it[f]).trim()) errs.push(`${at}: пустое поле ${f}`);
  }
  if (it.url && !/^https?:\/\//.test(it.url)) errs.push(`${at}: странный url ${it.url}`);
  // 18.12: видео-пояснение (YouTube), картинка-демо и другие варианты ссылками
  if (it.video && !ytId(it.video)) errs.push(`${at}: video не ссылка YouTube ${it.video}`);
  if (it.demo && !/^https:\/\//.test(it.demo)) errs.push(`${at}: странный demo ${it.demo}`);
  if (it.more && !(Array.isArray(it.more) && it.more.every((m) => Array.isArray(m) && m[0] && /^https:\/\//.test(m[1] || ""))))
    errs.push(`${at}: more — список [название, https-ссылка]`);
}
if (errs.length) {
  console.error("Ошибки в data.json:\n" + errs.map((e) => " - " + e).join("\n"));
  process.exit(1);
}

/* ---------- сайт ---------- */
const tpl = readFileSync("src/index.template.html", "utf8");
const compact = {
  meta,
  categories,
  verdicts,
  items: items.map(({ id, cat, name, url, where, verdict, what, opinion, use, how, cost, risk, img, pdf, doc, video, demo, more }) => ({
    id, cat, name, url, where, verdict, what, opinion, use, how, cost, risk, img, pdf, doc, video, demo, more,
  })),
};
const html = tpl
  .replace("/*__DATA__*/", () => JSON.stringify(compact))
  .replace("__COUNT__", String(items.length));
writeFileSync("index.html", html, "utf8");

/* ---------- markdown ---------- */
const byCat = new Map(categories.map(([id]) => [id, []]));
for (const it of items) byCat.get(it.cat).push(it);
const verOrder = (v) => verdicts[v].order;

const out = [];
out.push("# База полезного (Ярослав)");
out.push("");
out.push(
  `Каталог инструментов, скилов и сайтов с вердиктами. Всего ${items.length} карточек. Обновлено ${meta.updated}.`
);
out.push("");
out.push("Формат: название — вердикт — ссылка; что это; как начать; цена и лимиты; пригодится; мнение.");
out.push("");
for (const [cid, cname] of categories) {
  const list = byCat.get(cid).sort((a, b) => verOrder(a.verdict) - verOrder(b.verdict) || a.name.localeCompare(b.name, "ru"));
  if (!list.length) continue;
  out.push(`## ${cname}`);
  out.push("");
  for (const it of list) {
    out.push(`### ${it.name} — ${verdicts[it.verdict].label}`);
    if (it.url) out.push(it.url);
    out.push(`- Что: ${it.what}`);
    if (it.how) out.push(`- Как начать: ${it.how}`);
    if (it.pdf) out.push(`- Полный гайд: ${it.pdf}`);
    if (it.doc) out.push(`- Полная инструкция: ${it.doc}`);
    if (it.video) out.push(`- Видео: ${it.video}`);
    if (it.demo) out.push(`- Как выглядит: ${it.demo}`);
    if (it.more) out.push(`- Ещё: ${it.more.map(([n, u]) => `${n} ${u}`).join("; ")}`);
    if (it.cost) out.push(`- Цена: ${it.cost}`);
    out.push(`- Пригодится: ${it.use}`);
    out.push(`- Мнение: ${it.opinion}`);
    if (it.risk) out.push(`- Осторожно: ${it.risk}`);
    out.push("");
  }
}
writeFileSync("baza-poleznogo.md", out.join("\n"), "utf8");

const stat = categories.map(([id, name]) => `${name}: ${byCat.get(id).length}`).join(", ");
console.log(`OK: ${items.length} карточек -> index.html, baza-poleznogo.md`);
console.log(stat);
