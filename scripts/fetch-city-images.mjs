#!/usr/bin/env node
// Fetches one free-licensed photo per city from Wikimedia Commons.
//
// For each city: English Wikipedia article -> Wikidata item -> its main image
// (property P18, a single photo rather than a montage) -> Commons file info
// with author and license. IMAGE_OVERRIDES swaps in a different Commons file
// where the main image is a poor fit for a photo popup.
//
// Usage: node scripts/fetch-city-images.mjs <download-dir>
// Downloads <download-dir>/<rank>-<slug>.<ext> and writes data/city-images.json.
// Re-encode and copy the files into public/cities/ afterwards (see README).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const USER_AGENT = "cities-globe-image-fetch/1.0 (https://github.com/dean-ai-ux/cities-globe)";
const THUMB_WIDTH = 960;

// Wikipedia article titles where the city name alone is ambiguous or differs.
const TITLE_OVERRIDES = {
  "Montréal": "Montreal",
  "Fès": "Fez, Morocco",
  "Cuzco": "Cusco",
  "St Petersburg": "Saint Petersburg",
  "Salvador da Bahia": "Salvador, Bahia",
  "Santiago de Chile": "Santiago",
  "Zanzibar Town": "Stone Town",
  "Esfahan": "Isfahan",
  "Rīga": "Riga",
  "Sana’a": "Sanaa",
  "Washington DC": "Washington, D.C.",
  "Québec City": "Quebec City",
  "Hoi An": "Hội An",
  "Bath": "Bath, Somerset",
  "Memphis": "Memphis, Tennessee",
  "Savannah": "Savannah, Georgia",
  "Austin": "Austin, Texas",
  "Anchorage": "Anchorage, Alaska",
  "Antigua": "Antigua Guatemala",
  "Georgetown": "Georgetown, Guyana",
  "Granada": "Granada, Nicaragua",
  "Saint-Denis": "Saint-Denis, Réunion",
  "Beira": "Beira, Mozambique",
  "Livingstone": "Livingstone, Zambia",
  "Mendoza": "Mendoza, Argentina",
  "Cartagena": "Cartagena, Colombia",
  "San Juan": "San Juan, Puerto Rico",
  "Christiansted": "Christiansted, U.S. Virgin Islands",
};

// Commons files chosen by hand, keyed by rank, after reviewing a contact sheet
// of every image. Reasons: the Wikidata image is a collage (which crops badly),
// has no image, uses the GFDL, or the city has no unambiguous article.
const IMAGE_OVERRIDES = {
  3: "Sydney Opera House and Harbour Bridge Dusk (2) 2019-06-21.jpg", // odd composite
  10: "Istanbul Hagia Sophia Sultanahmed.JPG", // collage
  52: "The Twins SE Asia 2019 (49171985716).jpg", // only 564px wide
  53: "The Umayyad Mosque, Damascus, Syria.jpg", // collage
  83: "Wellington - Te Whanganui-a-Tara, Part III - Wellington9221.jpg", // only 339px wide
  80: "Galway Riverside Quay.jpg", // collage
  86: "Catedral de San Cristóbal de las Casas 1.jpg", // collage
  92: "East facade Hawa Mahal Jaipur from ground level (July 2022) - img 01.jpg", // collage
  123: "Hoi An, Part I - HoiAn10220.jpg", // "Hội An" is a disambiguation page
  143: "View of Belgrade from Zemun.JPG", // collage
  144: "The waterfront of Dar es Salaam.JPG", // GFDL 1.2
  163: "Belfast City Hall 007.jpg", // collage
  170: "El-salvador san-salvador Catedral metropolitana 2.JPG", // no Wikidata image
  171: "Cardiff Castle keep with Christmas trees.jpg", // collage
  176: "The Kaaba during Hajj - edited.jpg", // collage
  199: "Papua New Guinea, Madang (10.3897-zookeys.972.52853) Figure 7.jpg", // tight crop of one tower
};

const [outDir] = process.argv.slice(2);
if (!outDir) {
  console.error("Usage: node scripts/fetch-city-images.mjs <download-dir>");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const root = new URL("..", import.meta.url).pathname;
const cities = JSON.parse(readFileSync(join(root, "data/cities.json"), "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chunk = (list, size) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));

async function api(base, params) {
  const url = `${base}?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (res.ok) return res.json();
    if (attempt >= 4) throw new Error(`${res.status} from ${url}`);
    await sleep(1500 * attempt);
  }
}

const slug = (name) =>
  name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const stripHtml = (html = "") =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// 1. Wikipedia title -> Wikidata item id.
const titleFor = (city) => TITLE_OVERRIDES[city.name] ?? city.name;
const qidByTitle = new Map();
const problems = [];

for (const group of chunk(cities, 50)) {
  const data = await api("https://en.wikipedia.org/w/api.php", {
    action: "query",
    titles: group.map(titleFor).join("|"),
    redirects: "1",
    prop: "pageprops",
    ppprop: "wikibase_item|disambiguation",
  });
  const resolved = new Map();
  for (const n of data.query.normalized ?? []) resolved.set(n.from, n.to);
  for (const r of data.query.redirects ?? []) resolved.set(r.from, r.to);
  const byTitle = new Map(data.query.pages.map((p) => [p.title, p]));
  for (const city of group) {
    let title = titleFor(city);
    for (let i = 0; i < 3 && resolved.has(title); i++) title = resolved.get(title);
    const page = byTitle.get(title);
    const usable = page && !page.missing && page.pageprops?.disambiguation === undefined && page.pageprops?.wikibase_item;
    // A hand-picked image doesn't need the article; skip quietly.
    if (IMAGE_OVERRIDES[city.rank] && !usable) continue;
    if (!page || page.missing) problems.push(`#${city.rank} ${city.name}: no Wikipedia page for "${titleFor(city)}"`);
    else if (page.pageprops?.disambiguation !== undefined) problems.push(`#${city.rank} ${city.name}: "${title}" is a disambiguation page`);
    else if (!page.pageprops?.wikibase_item) problems.push(`#${city.rank} ${city.name}: "${title}" has no Wikidata item`);
    else qidByTitle.set(city.rank, { qid: page.pageprops.wikibase_item, article: title });
  }
  await sleep(300);
}

// 2. Wikidata item -> main image (P18), preferring a "preferred" rank claim.
const fileByRank = new Map();
for (const [rank, file] of Object.entries(IMAGE_OVERRIDES)) fileByRank.set(Number(rank), file);
const ranksWithItem = cities.filter((c) => qidByTitle.has(c.rank) && !IMAGE_OVERRIDES[c.rank]);
for (const group of chunk(ranksWithItem, 50)) {
  const data = await api("https://www.wikidata.org/w/api.php", {
    action: "wbgetentities",
    ids: group.map((c) => qidByTitle.get(c.rank).qid).join("|"),
    props: "claims",
  });
  for (const city of group) {
    const claims = data.entities[qidByTitle.get(city.rank).qid]?.claims?.P18 ?? [];
    const best = claims.find((c) => c.rank === "preferred") ?? claims.find((c) => c.rank !== "deprecated");
    const file = best?.mainsnak?.datavalue?.value;
    if (file) fileByRank.set(city.rank, file.replace(/^File:/, ""));
    else problems.push(`#${city.rank} ${city.name}: Wikidata item has no image`);
  }
  await sleep(300);
}

// 3. Commons file info: thumbnail URL, author and license.
const infoByFile = new Map();
for (const group of chunk([...new Set(fileByRank.values())], 50)) {
  const data = await api("https://commons.wikimedia.org/w/api.php", {
    action: "query",
    titles: group.map((f) => `File:${f}`).join("|"),
    prop: "imageinfo",
    iiprop: "url|size|mime|extmetadata",
    iiurlwidth: String(THUMB_WIDTH),
  });
  const resolved = new Map((data.query.normalized ?? []).map((n) => [n.to, n.from]));
  for (const page of data.query.pages) {
    const info = page.imageinfo?.[0];
    const original = (resolved.get(page.title) ?? page.title).replace(/^File:/, "");
    if (info) infoByFile.set(original, { ...info, title: page.title });
  }
  await sleep(300);
}

// 4. Download thumbnails, one at a time.
const results = [];
for (const city of cities) {
  const file = fileByRank.get(city.rank);
  const info = file && infoByFile.get(file);
  if (!info) {
    if (file) problems.push(`#${city.rank} ${city.name}: no Commons info for "${file}"`);
    continue;
  }
  const meta = info.extmetadata ?? {};
  const license = stripHtml(meta.LicenseShortName?.value);
  // Commons adds boilerplate around some author names; keep just the name.
  const artist = (stripHtml(meta.Artist?.value) || stripHtml(meta.Credit?.value))
    .replace(/^No machine-readable author provided\.\s*/i, "")
    .replace(/\s*assumed \(based on copyright claims\)\.?$/i, "")
    .trim();
  if (!license) problems.push(`#${city.rank} ${city.name}: "${file}" has no license metadata`);

  const res = await fetch(info.thumburl, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) {
    problems.push(`#${city.rank} ${city.name}: download failed (${res.status}) for ${info.thumburl}`);
    await sleep(1500);
    continue;
  }
  const type = res.headers.get("content-type") ?? "";
  const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
  const name = `${city.rank}-${slug(city.name)}.${ext}`;
  writeFileSync(join(outDir, name), Buffer.from(await res.arrayBuffer()));

  results.push({
    rank: city.rank,
    file: `cities/${city.rank}-${slug(city.name)}.jpg`,
    width: info.thumbwidth,
    height: info.thumbheight,
    artist: artist || "Unknown author",
    license,
    licenseUrl: meta.LicenseUrl?.value ?? "",
    source: info.descriptionurl,
    commonsFile: info.title,
    article: qidByTitle.get(city.rank)?.article ?? null,
  });
  process.stdout.write(`\r${results.length} downloaded`);
  await sleep(350);
}

writeFileSync(join(root, "data/city-images.json"), `${JSON.stringify(results, null, 2)}\n`);
console.log(`\nWrote data/city-images.json with ${results.length} of ${cities.length} cities.`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  - ${p}`);
}
