/* ==========================================================
   Enavio site generator. No dependencies: node _src/build.mjs

   Reads   _src/pages/*.html, _src/partials/*.html, _src/site.json
   Writes  the finished pages, sitemap.xml and robots.txt to the
           project root, ready for GitHub Pages.

   In a page or partial:
     {{> name}}            insert a partial
     {{key}}               insert a value from the page header or site.json
     {{asset path}}        path with a version, so browsers fetch changes
     {{#if key}}..{{/if}}  keep the block only when the value is set
   ========================================================== */

import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = dirname(fileURLToPath(import.meta.url));
const ROOT = join(SRC, "..");
const read = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const site = JSON.parse(read(join(SRC, "site.json")));
// _src/tools/form.mjs builds a second set of pages with a made-up form key, in a folder of its own
const OUT = process.env.TEST_OUT || ROOT;
if (process.env.TEST_OUT) site.form.accessKey = "11111111-1111-1111-1111-111111111111";
const problems = [];

const attr = (s) => String(s).replace(/&(?!#?\w+;)/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const versions = new Map();
const version = (path) => {
  if (!versions.has(path)) {
    const file = join(ROOT, path);
    if (!existsSync(file)) { problems.push(`missing asset ${path}`); return path; }
    versions.set(path, createHash("sha1").update(readFileSync(file)).digest("hex").slice(0, 8));
  }
  return `${path}?v=${versions.get(path)}`;
};

const partials = Object.fromEntries(readdirSync(join(SRC, "partials")).map((f) => [f.replace(/\.html$/, ""), read(join(SRC, "partials", f)).trimEnd()]));

function render(text, data, depth = 0) {
  if (depth > 8) throw new Error("Partials include each other in a loop");
  return text
    .replace(/\{\{#if ([\w-]+)\}\}([\s\S]*?)(?:\{\{else\}\}([\s\S]*?))?\{\{\/if\}\}/g, (_, key, yes, no = "") => (data[key] ? yes : no))
    .replace(/\{\{> ([\w-]+)\}\}/g, (_, name) => {
      if (!(name in partials)) throw new Error(`No partial called ${name}`);
      return render(partials[name], data, depth + 1);
    })
    .replace(/\{\{asset ([^}]+)\}\}/g, (_, path) => version(path.trim()))
    .replace(/\{\{([\w-]+)\}\}/g, (_, key) => {
      if (!(key in data)) throw new Error(`No value for {{${key}}} on ${data.file}`);
      return data[key];
    });
}

/* ---------- Structured data ---------- */

const url = (file) => site.origin + (file === "index.html" ? "/" : "/" + file);
const ID = { org: site.origin + "/#organization", site: site.origin + "/#website", person: site.origin + "/#founder" };

const organization = {
  "@type": "Organization", "@id": ID.org, name: site.name, legalName: site.legalName, url: site.origin + "/",
  logo: { "@type": "ImageObject", url: site.origin + "/icon-512.png", width: 512, height: 512 },
  email: site.email, description: "Independent AI engineering company. Document intelligence, AI knowledge systems, intelligent analytics and AI integration.",
  founder: { "@id": ID.person },
  address: { "@type": "PostalAddress", addressLocality: "Lipjan", addressCountry: "XK" },
  identifier: { "@type": "PropertyValue", name: "NUI", value: "812460947" },
  knowsAbout: ["AI engineering", "Document intelligence", "Retrieval-augmented generation", "Knowledge systems", "AI integration", "Intelligent automation"]
};
const person = {
  "@type": "Person", "@id": ID.person, name: "Qefser Karpuzi", jobTitle: "Founder & AI Engineer", worksFor: { "@id": ID.org },
  url: site.origin + "/about.html#founder", sameAs: [site.linkedin]
};
const website = { "@type": "WebSite", "@id": ID.site, url: site.origin + "/", name: site.name, publisher: { "@id": ID.org }, inLanguage: "en" };

function structuredData(page) {
  const graph = [organization, website];
  if (page.person) graph.push(person);
  graph.push({
    "@type": page.pageType || "WebPage", "@id": url(page.file) + "#page", url: url(page.file), name: page.title, description: page.description,
    isPartOf: { "@id": ID.site }, about: { "@id": page.about === "person" ? ID.person : ID.org }, inLanguage: "en"
  });
  if (page.crumb) {
    const trail = [["Home", "index.html"], ...(page.parent ? [page.parent] : []), [page.crumb, page.file]];
    graph.push({ "@type": "BreadcrumbList", itemListElement: trail.map(([name, file], i) => ({ "@type": "ListItem", position: i + 1, name, item: url(file) })) });
  }
  if (page.schema) graph.push(...[].concat(page.schema));
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 1).replace(/</g, "\\u003c");
}

function breadcrumbs(page) {
  if (!page.crumb) return "";
  const trail = [["Home", "index.html"], ...(page.parent ? [page.parent] : [])];
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${trail.map(([n, f]) => `<li><a href="${f}">${n}</a></li>`).join("")}<li aria-current="page">${page.crumb}</li></ol></nav>`;
}

/* The picture beside the closing words: the part of the Core a page is about, or a corner of it.
   endAt moves the crop on phones, for a picture whose subject isn't at its right edge. */
function endPicture(page) {
  const [small, large] = [1100, 2200].map((w) => version(`assets/core/${page.endArt || "end-about"}-${w}.webp`));
  return `<div class="end-art" aria-hidden="true"${page.endAt ? ` style="--at: ${page.endAt}"` : ""}><img src="${large}" srcset="${small} 1100w, ${large} 2200w" sizes="(max-width: 1019px) 180vw, 100vw" width="2200" height="1100" alt="" loading="lazy" decoding="async"></div>`;
}

/* A photograph dropped into assets/founder/ replaces the nameplate everywhere. */
function portrait() {
  const file = ["jpg", "jpeg", "webp", "png", "avif"].map((e) => `assets/founder/portrait.${e}`).find((p) => existsSync(join(ROOT, p)));
  return file
    ? `<img class="portrait-photo" src="${version(file)}" alt="Portrait of Qefser Karpuzi" loading="lazy" decoding="async">`
    : render(partials.portrait, {});
}

/* ---------- Pages ---------- */

const pages = readdirSync(join(SRC, "pages")).filter((f) => f.endsWith(".html")).map((file) => {
  const raw = read(join(SRC, "pages", file));
  const m = raw.match(/^<!--(\{[\s\S]*?\})-->\n/);
  if (!m) throw new Error(`${file} needs a {json} header`);
  return { file, ...JSON.parse(m[1]), body: raw.slice(m[0].length) };
}).filter((page) => !page.needsFormKey || site.form.accessKey);

const flags = {};
for (const [name, repo] of Object.entries(site.repositories)) if (repo && repo.url) { flags[`repo-${name}`] = repo.public ? repo.url : ""; }

for (const page of pages) {
  const data = {
    ...flags, email: site.email, linkedin: site.linkedin, year: site.year, legalName: site.legalName, origin: site.origin,
    formKey: site.form.accessKey, formEndpoint: site.form.endpoint, formService: site.form.service,
    file: page.file, bodyClass: "", scripts: "", preload: "", styles: "", robots: "", ...page,
    fullTitle: attr(page.title), metaDescription: attr(page.description || ""), canonical: url(page.canonicalFile || page.file),
    ogImage: site.origin + "/" + (page.og || "assets/og/home.jpg"), ogAlt: attr(page.ogAlt || "The Intelligence Core, a machined tower of seven layers, beside the words Intelligence, engineered."),
    jsonld: page.bare ? "" : structuredData(page), breadcrumbs: breadcrumbs(page), portrait: portrait(), endPicture: endPicture(page)
  };
  for (const key of ["preload", "styles", "scripts"]) data[key] = render(data[key], data);
  for (const key of ["home", "engineering", "work", "technology", "about", "contact", "assistant"]) data[`on-${key}`] = page.nav === key ? ' aria-current="page"' : page.section === key ? ' data-section="here"' : "";
  let html = page.bare ? render(page.body, data) : render(partials.layout, { ...data, content: render(page.body, data) });
  /* The 404 page is shown at any address, so its links have to start at the root */
  if (page.rooted) html = html.replace(/(\s(?:href|src)=")(?!https?:|mailto:|data:|#|\/)/g, "$1/");
  writeFileSync(join(OUT, page.file), html.trimEnd() + "\n");
}

/* ---------- Sitemap and robots ---------- */

const listed = pages.filter((p) => !p.robots && !p.bare).sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
writeFileSync(join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.map((p) => `  <url><loc>${url(p.file)}</loc></url>`).join("\n")}\n</urlset>\n`);
writeFileSync(join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /presentation/\n\nSitemap: ${site.origin}/sitemap.xml\n`);

/* ---------- Checks: every internal link, anchor and file must exist ---------- */

const built = new Map(pages.map((p) => [p.file, read(join(OUT, p.file))]));
const ids = new Map([...built].map(([f, h]) => [f, new Set([...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
for (const [file, html] of built) {
  const seen = new Set();
  for (const [, id] of html.matchAll(/\sid="([^"]+)"/g)) { if (seen.has(id)) problems.push(`${file}: id "${id}" is used twice`); seen.add(id); }
  for (const [, raw] of html.matchAll(/\s(?:href|src|poster|data-full)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|tel:|data:)/.test(raw)) continue;
    const [path, hash] = raw.split("#");
    const clean = decodeURI(path.split("?")[0]).replace(/^\//, "");
    const target = clean === "" ? (raw.startsWith("/") ? "index.html" : file) : clean;
    if (!built.has(target) && !existsSync(join(ROOT, target))) problems.push(`${file}: ${raw} does not exist`);
    else if (hash && built.has(target) && !ids.get(target).has(hash)) problems.push(`${file}: ${raw} points to a missing anchor`);
  }
  for (const [, set] of html.matchAll(/\ssrcset="([^"]+)"/g)) for (const part of set.split(",")) { const p = part.trim().split(" ")[0].split("?")[0]; if (!existsSync(join(ROOT, p))) problems.push(`${file}: ${p} does not exist`); }
  for (const [img] of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\salt="/.test(img)) problems.push(`${file}: image without alt text: ${img.slice(0, 90)}`);
    if (!/\swidth="/.test(img) && !/portrait-photo/.test(img)) problems.push(`${file}: image without size: ${img.slice(0, 90)}`);
  }
  if ((html.match(/<h1\b/g) || []).length !== 1 && !pages.find((p) => p.file === file).bare) problems.push(`${file}: needs exactly one h1`);
}

console.log(`Built ${pages.length} pages.`);
if (problems.length) {
  console.log(`\n${problems.length} to fix:\n` + problems.map((p) => "  " + p).join("\n"));
  process.exitCode = 1;
}
