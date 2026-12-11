// Live Stratum V2 block stats for the Adoption section: the block count with its growth chart, and
// the pool leaderboard. Both are drawn from the data file sv2blocks.com publishes every few minutes.
//
// The browser first reads that file from this site's own address. When the host proxies it to
// sv2blocks.com (public/_redirects on Netlify, the dev-server proxy in vite.config.js), a
// visitor's browser never contacts another domain and nothing is framed. On static hosts that do
// not support _redirects (such as GitHub Pages), it falls back to fetching sv2blocks.com directly.
//
// Loaded on demand by src/main.js. Pool names come from miners, so text is only ever set as text,
// never as HTML. If the data cannot be read, the section stays hidden.
import './sv2blocks-live.css';

const DATA_URL = import.meta.env?.VITE_SV2BLOCKS_DATA || '/sv2blocks-data/summary.json';
const FALLBACK_DATA_URL = import.meta.env?.VITE_SV2BLOCKS_DATA ? null : 'https://sv2blocks.com/data/summary.json';
const REFRESH_MS = 5 * 60 * 1000;
const BOARD_SIZE = 5;
const MAX_BLOCKS = 200000;

// The chart is drawn in a 1000 x 300 box that the SVG stretches to its element.
const WIDTH = 1000;
const HEIGHT = 300;
const TOP = 14;
const BOTTOM = 292;
const STEP_LIMIT = 40; // few blocks: draw honest steps; many: a line through them reads better

const isInt = (value) => typeof value === 'number' && Number.isSafeInteger(value);
const isUnixTime = (value) => isInt(value) && value >= 0 && value <= 8.64e12;
const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round = (value) => String(Math.round(value * 10) / 10);

const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const fmtInt = (value) => integer.format(value);
const fmtBtc = (sats) => (sats / 1e8).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function fmtUsd(dollars) {
  if (dollars >= 1e9) return `$${(dollars / 1e9).toFixed(2)}B`;
  if (dollars >= 1e6) return `$${(dollars / 1e6).toFixed(2)}M`;
  return `$${fmtInt(Math.round(dollars))}`;
}

/**
 * Checks sv2blocks.com's summary.json (format version 1) and keeps only what is drawn here.
 * Returns null when the file is not in the expected format.
 */
export function parseSummary(json) {
  if (json === null || typeof json !== 'object' || Array.isArray(json) || json.v !== 1) return null;
  const { start, tip, updatedAt } = json;
  if (!isInt(start) || !isInt(tip) || !isUnixTime(updatedAt)) return null;

  const blocks = [];
  const list = Array.isArray(json.sv2) ? json.sv2.slice(0, MAX_BLOCKS) : [];
  for (const item of list) {
    if (item === null || typeof item !== 'object') continue;
    if (!isInt(item.h) || item.h < start || item.h > tip || !isUnixTime(item.t) || !isInt(item.reward) || item.reward < 0) continue;
    blocks.push({
      t: item.t,
      pool: text(item.pool, 48) || 'Unknown',
      slug: text(item.slug, 48) || 'unknown',
      reward: item.reward
    });
  }

  const price = json.price;
  const usd = price !== null && typeof price === 'object' && typeof price.usd === 'number' && Number.isFinite(price.usd) && price.usd > 0 ? price.usd : null;
  return { updatedAt, start, tip, blocks, usd };
}

/** Blocks grouped by pool and ranked by revenue (subsidy plus fees), as on sv2blocks.com. */
export function boardRows(blocks, limit) {
  const pools = new Map();
  for (const block of blocks) {
    const entry = pools.get(block.slug) ?? { name: block.pool, blocks: 0, sats: 0 };
    entry.name = block.pool;
    entry.blocks += 1;
    entry.sats += block.reward;
    pools.set(block.slug, entry);
  }
  return [...pools.values()]
    .sort((a, b) => b.sats - a.sats || b.blocks - a.blocks || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** Number of entries in a sorted list that are <= value. */
function countUpTo(sorted, value) {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle] <= value) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * "{n} blocks" in the page's language. The wording comes from the locale files as plural forms
 * ("one:{n} block|other:{n} blocks"), picked with the language's own plural rules.
 */
function createCountLabel(forms, lang) {
  const byCategory = {};
  for (const entry of forms.split('|')) {
    const colon = entry.indexOf(':');
    if (colon > 0) byCategory[entry.slice(0, colon).trim()] = entry.slice(colon + 1).trim();
  }
  let rules;
  try {
    rules = new Intl.PluralRules(lang);
  } catch (error) {
    rules = new Intl.PluralRules('en');
  }
  return (count) => (byCategory[rules.select(count)] || byCategory.other || '{n}').replace('{n}', fmtInt(count));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * A day in the visitor's time zone: "24 Jun" in English, as on sv2blocks.com, and the page's own
 * language elsewhere (with Western digits, like the rest of the page).
 */
function createDayLabel(lang) {
  const english = (unixSeconds) => {
    const date = new Date(unixSeconds * 1000);
    return `${date.getDate()} ${MONTHS[date.getMonth()] ?? ''}`;
  };
  if (/^en\b/i.test(lang)) return english;
  try {
    const format = new Intl.DateTimeFormat(`${lang}-u-nu-latn`, { day: 'numeric', month: 'short' });
    return (unixSeconds) => format.format(new Date(unixSeconds * 1000));
  } catch (error) {
    return english;
  }
}

/**
 * The small "i" next to the heading, a <details>: it opens on hover with a mouse, on click or tap,
 * and from the keyboard, and closes on Escape or a press outside.
 */
function initHelp(help) {
  let previewing = false;
  const close = () => {
    previewing = false;
    help.open = false;
  };
  help.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse' || help.open) return;
    previewing = true;
    help.open = true;
  });
  help.addEventListener('pointerleave', () => {
    if (previewing) close();
  });
  help.querySelector('summary')?.addEventListener('click', (event) => {
    if (!previewing) return;
    event.preventDefault();
    previewing = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && help.open) close();
  });
  document.addEventListener('pointerdown', (event) => {
    if (help.open && event.target instanceof Node && !help.contains(event.target)) close();
  });
}

export function initSv2BlocksLive(container) {
  const part = (name) => container.querySelector(`[data-live="${name}"]`);
  const el = {
    total: part('total'),
    help: part('help'),
    since: part('since'),
    chart: part('chart'),
    area: part('area'),
    guides: part('guides'),
    line: part('line'),
    dot: part('dot'),
    cursor: part('cursor'),
    cursorDot: part('cursor-dot'),
    readout: part('readout'),
    scale: part('scale'),
    ticks: part('ticks'),
    boardCard: part('board-card'),
    board: part('board'),
    unit: part('unit'),
    countForms: part('count-forms')
  };
  if (Object.values(el).some((node) => !node) || typeof fetch !== 'function') return;

  const lang = document.documentElement.lang || 'en';
  const countLabel = createCountLabel(el.countForms.textContent || '', lang);
  const dayLabel = createDayLabel(lang);
  // "since block {n}", in the page's language.
  const sinceText = el.since.textContent || '{n}';
  initHelp(el.help);

  let summary = null;
  let unit = 'BTC';
  let loading = false;
  // What the chart currently shows: block times (oldest first) between tStart and tEnd.
  let model = null;

  const span = () => Math.max(1, model.tEnd - model.tStart);
  const xOf = (time) => clamp((time - model.tStart) / span(), 0, 1) * WIDTH;
  const yOf = (count) => (model.times.length === 0 ? HEIGHT / 2 : BOTTOM - (count / model.times.length) * (BOTTOM - TOP));

  function hideCursor() {
    el.cursor.hidden = true;
    el.cursorDot.hidden = true;
    el.readout.hidden = true;
  }

  function showCursor(clientX) {
    if (!model) return;
    const rect = el.chart.getBoundingClientRect();
    if (rect.width <= 0) return;
    const fraction = clamp((clientX - rect.left) / rect.width, 0, 1);
    const time = model.tStart + fraction * span();
    const count = countUpTo(model.times, time);
    const left = `${fraction * 100}%`;
    el.cursor.style.left = left;
    el.cursorDot.style.left = left;
    el.cursorDot.style.top = `${(yOf(count) / HEIGHT) * 100}%`;
    el.readout.textContent = `${fmtInt(count)} · ${dayLabel(time)}`;
    el.readout.hidden = false;
    const half = el.readout.offsetWidth / 2;
    el.readout.style.left = `${clamp(fraction * rect.width, half, Math.max(half, rect.width - half))}px`;
    el.cursor.hidden = false;
    el.cursorDot.hidden = false;
  }

  el.chart.addEventListener('pointermove', (event) => showCursor(event.clientX));
  el.chart.addEventListener('pointerdown', (event) => showCursor(event.clientX));
  el.chart.addEventListener('pointerleave', hideCursor);
  el.chart.addEventListener('pointercancel', hideCursor);

  /** The block count and the chart of cumulative blocks since the first one. */
  function renderBlocks(data) {
    const times = data.blocks.map((block) => block.t).sort((a, b) => a - b);
    const tEnd = data.updatedAt;
    const tStart = Math.min(times[0] ?? tEnd - 86400, tEnd - 1);
    model = { times, tStart, tEnd };
    hideCursor();
    el.total.textContent = fmtInt(times.length);
    el.since.textContent = sinceText.replace('{n}', fmtInt(data.start));

    const stepped = times.length <= STEP_LIMIT;
    let path = `M0 ${round(yOf(0))}`;
    times.forEach((time, index) => {
      const x = round(xOf(time));
      const y = round(yOf(index + 1));
      path += stepped ? `H${x}V${y}` : `L${x} ${y}`;
    });
    path += `H${WIDTH}`;
    el.line.setAttribute('d', path);
    el.area.setAttribute('d', `${path}V${HEIGHT}H0Z`);
    el.dot.style.top = `${(yOf(times.length) / HEIGHT) * 100}%`;

    const levels = [...new Set([0, Math.floor(times.length / 2), times.length])];
    el.guides.setAttribute('d', levels.map((count) => `M0 ${round(yOf(count))}H${WIDTH}`).join(' '));
    el.scale.replaceChildren(
      ...levels.map((count) => {
        const tick = document.createElement('span');
        tick.textContent = fmtInt(count);
        tick.style.top = `${(yOf(count) / HEIGHT) * 100}%`;
        return tick;
      })
    );
    const length = tEnd - tStart;
    el.ticks.replaceChildren(
      ...[tStart, tStart + length / 3, tStart + (2 * length) / 3, tEnd].map((time) => {
        const tick = document.createElement('span');
        tick.textContent = dayLabel(time);
        return tick;
      })
    );
  }

  /** Pools ranked by revenue, in BTC or at today's dollar price. */
  function renderBoard(data) {
    const inUsd = unit === 'USD' && data.usd !== null;
    el.unit.hidden = data.usd === null;
    for (const button of el.unit.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.unit === (inUsd ? 'USD' : 'BTC')));
    }
    const rows = boardRows(data.blocks, BOARD_SIZE);
    el.board.replaceChildren(
      ...rows.map((row, index) => {
        const item = document.createElement('li');
        item.className = index === 0 ? 'live-board-row is-lead' : 'live-board-row';
        const name = document.createElement('span');
        name.className = 'live-board-name';
        name.textContent = row.name;
        name.title = row.name;
        const count = document.createElement('span');
        count.className = 'live-board-count';
        count.textContent = countLabel(row.blocks);
        const revenue = document.createElement('span');
        revenue.className = 'live-board-revenue';
        revenue.dir = 'ltr';
        const amount = document.createElement('span');
        amount.textContent = inUsd ? fmtUsd((row.sats / 1e8) * data.usd) : fmtBtc(row.sats);
        revenue.append(amount);
        if (!inUsd) {
          const label = document.createElement('span');
          label.className = 'live-board-unit';
          label.textContent = 'BTC';
          revenue.append(label);
        }
        item.append(name, count, revenue);
        return item;
      })
    );
    el.boardCard.hidden = rows.length === 0;
  }

  function render() {
    if (!summary) return;
    renderBlocks(summary);
    renderBoard(summary);
    container.hidden = false;
  }

  let activeUrl = DATA_URL;

  async function fetchSummary(url) {
    const response = await fetch(url, { cache: 'no-cache', credentials: 'omit' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const next = parseSummary(await response.json());
    if (!next) throw new Error('Unexpected data format');
    return next;
  }

  async function refresh() {
    if (loading) return;
    loading = true;
    try {
      let next;
      try {
        next = await fetchSummary(activeUrl);
      } catch (error) {
        if (!FALLBACK_DATA_URL || activeUrl === FALLBACK_DATA_URL) throw error;
        next = await fetchSummary(FALLBACK_DATA_URL);
        activeUrl = FALLBACK_DATA_URL;
      }
      const changed = !summary || next.updatedAt !== summary.updatedAt || next.tip !== summary.tip;
      summary = next;
      if (changed) render();
    } catch (error) {
      // Not reachable, or not the expected file: keep what is shown, or stay hidden.
    } finally {
      loading = false;
    }
  }

  el.unit.addEventListener('click', (event) => {
    const next = event.target instanceof Element ? event.target.closest('button')?.dataset.unit : null;
    if ((next !== 'BTC' && next !== 'USD') || !summary) return;
    unit = next;
    renderBoard(summary);
  });

  void refresh();
  window.setInterval(() => {
    if (document.visibilityState === 'visible') void refresh();
  }, REFRESH_MS);
}
