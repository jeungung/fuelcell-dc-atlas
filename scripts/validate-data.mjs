// Data integrity checks: run with `npm test`.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../src/data/', import.meta.url));
const load = (f) => JSON.parse(readFileSync(dir + f, 'utf8'));

const sources = load('sources.json');
const factories = load('factories.json');
const sites = load('sites.json');
const campuses = load('campuses.json');
const markets = load('markets.json');
const timeline = load('timeline.json');
const series = load('series.json');
const tech = load('tech.json');
const states = load('states.json');

const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const sourceIds = new Set(sources.map((s) => s.id));
const factoryIds = new Set(factories.map((f) => f.id));

function uniqueIds(name, list) {
  const seen = new Set();
  for (const r of list) {
    if (!r.id) fail(name, 'record without id');
    else if (seen.has(r.id)) fail(name, `duplicate id ${r.id}`);
    seen.add(r.id);
  }
}

// Continental US + Canada bounding box (Calgary factory lives in Canada).
function coords(where, r) {
  if (typeof r.lng !== 'number' || typeof r.lat !== 'number') return fail(where, 'missing lng/lat');
  if (r.lng < -170 || r.lng > -60 || r.lat < 18 || r.lat > 60) fail(where, `coords out of range (${r.lng}, ${r.lat})`);
}

function sourced(where, r) {
  if (!Array.isArray(r.sources) || r.sources.length === 0) fail(where, 'no sources');
  for (const s of r.sources ?? []) if (!sourceIds.has(s)) fail(where, `unknown source ${s}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.asOf ?? '')) fail(where, `bad asOf ${r.asOf}`);
  if (typeof r.verified !== 'boolean') fail(where, 'verified must be boolean');
}

const STATUS = new Set(['operating', 'construction', 'announced']);
const SEGMENT = new Set(['datacenter', 'utility', 'industrial', 'commercial']);
const COMPANY = new Set(['bloom', 'fcel']);

for (const s of sources) if (!/^https:\/\//.test(s.url)) fail(`source ${s.id}`, 'url must be https');
uniqueIds('sources', sources);
uniqueIds('factories', factories);
uniqueIds('sites', sites);
uniqueIds('campuses', campuses);
uniqueIds('markets', markets);
uniqueIds('series', series);
uniqueIds('tech', tech);

for (const f of factories) {
  const w = `factory ${f.id}`;
  coords(w, f); sourced(w, f);
  if (f.targetMwYr !== null && !/^\d{4}-\d{2}$/.test(f.targetDate ?? '')) fail(w, 'target needs targetDate YYYY-MM');
  if (!COMPANY.has(f.company)) fail(w, `bad company ${f.company}`);
}
const LOC = new Set(['exact', 'approx', 'undisclosed']);
for (const s of sites) {
  const w = `site ${s.id}`;
  if (!LOC.has(s.location)) fail(w, `bad location ${s.location}`);
  if (s.location === 'undisclosed') {
    if (s.lng !== null || s.lat !== null) fail(w, 'undisclosed site must have null coords');
  } else coords(w, s);
  sourced(w, s);
  if (!COMPANY.has(s.company)) fail(w, `bad company ${s.company}`);
  if (!STATUS.has(s.status)) fail(w, `bad status ${s.status}`);
  if (!SEGMENT.has(s.segment)) fail(w, `bad segment ${s.segment}`);
  if (!factoryIds.has(s.factory)) fail(w, `unknown factory ${s.factory}`);
  const fac = factories.find((f) => f.id === s.factory);
  if (fac && fac.company !== s.company) fail(w, 'factory belongs to the other company');
  if (s.mw !== null && !(s.mw > 0)) fail(w, 'mw must be positive or null');
  if (s.year < 2000 || s.year > 2035) fail(w, `year ${s.year}`);
}
for (const c of campuses) {
  const w = `campus ${c.id}`;
  coords(w, c); sourced(w, c);
  if (!STATUS.has(c.status)) fail(w, `bad status ${c.status}`);
  if (c.mw !== null && !(c.mw > 0)) fail(w, 'mw must be positive or null');
}
for (const m of markets) {
  const w = `market ${m.id}`;
  coords(w, m); sourced(w, m);
  if ('mw' in m) fail(w, 'legacy estimated keyframes (mw) must not come back');
  if (!Array.isArray(m.points)) fail(w, 'points missing');
  if (!m.points.length && !m.note) fail(w, 'market without published figures needs a note');
  const ids = new Set(sources.map((s) => s.id));
  for (const [i, p] of m.points.entries()) {
    if (!/^\d{4}-(06|12)$/.test(p.date)) fail(w, `bad period ${p.date}`);
    if (!(p.mw > 0)) fail(w, `bad mw at ${p.date}`);
    if (!ids.has(p.source)) fail(w, `unknown source ${p.source}`);
    if (!m.sources.includes(p.source)) fail(w, `point source ${p.source} not listed in sources`);
    if (p.basis !== m.points[0].basis) fail(w, 'mixed CBRE/JLL basis in one series');
    if (i && (p.date <= m.points[i - 1].date || p.mw < m.points[i - 1].mw)) fail(w, 'points must be sorted and non-decreasing');
  }
  if (m.cbre) {
    const pt = (d) => m.points.find((p) => p.date === d)?.mw;
    if (pt('2025-12') !== m.cbre.h2_2025 || pt('2026-06') !== m.cbre.h1_2026) fail(w, 'cbre field disagrees with points');
  }
}
for (const [i, e] of timeline.entries()) {
  const w = `timeline[${i}]`;
  sourced(w, e);
  if (!/^\d{4}-\d{2}$/.test(e.date)) fail(w, `bad date ${e.date}`);
  if (i > 0 && e.date < timeline[i - 1].date) fail(w, 'timeline not sorted');
}
for (const s of series) {
  const w = `series ${s.id}`;
  sourced(w, s);
  if (!s.points?.length) fail(w, 'no points');
  for (const p of s.points) if (typeof p.y !== 'number' || Number.isNaN(p.y)) fail(w, `bad point ${p.x}`);
}
const stateAbbrs = new Set(states.map((s) => s.abbr));
for (const st of states) coords(`state ${st.abbr}`, st);
for (const r of [...sites, ...campuses, ...markets]) {
  if (!['US', 'Global'].includes(r.state) && !stateAbbrs.has(r.state)) fail(`record ${r.id}`, `unknown state ${r.state}`);
}
for (const m of markets) if (m.cbre && !(m.cbre.h1_2026 > 0 && m.cbre.h2_2025 > 0)) fail(`market ${m.id}`, 'bad cbre');

for (const t of tech) {
  for (const [k, v] of Object.entries(t.scores)) if (!(v >= 1 && v <= 5)) fail(`tech ${t.id}`, `score ${k}=${v}`);
}

const all = [...factories, ...sites, ...campuses, ...markets, ...timeline, ...series];
const unverified = all.filter((r) => r.verified === false).length;

if (errors.length) {
  console.error(`✗ ${errors.length} data error(s):\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log(
  `✓ data ok — ${sources.length} sources, ${factories.length} factories, ${sites.length} sites, ` +
    `${campuses.length} campuses, ${markets.length} markets, ${states.length} states, ${timeline.length} events, ${series.length} series ` +
    `(${unverified}/${all.length} records flagged unverified)`,
);
