// ============================================================
// 207 Analytix Sales Simulator — app.js v2.0
// Founders: André Maurice Davis (LOO), Eraj Ismatulloev (Lead Dev), Jacob Hutton (LMO)
// Supabase + Chart.js powered financial simulation
// ============================================================

const SUPABASE_URL = 'https://hhyhulqngdkwsxhymmcd.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhoeWh1bHFuZ2Rrd3N4aHltbWNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDY1NTE2MTEsImV4cCI6MjA2MjEyNzYxMX0.Xf6VjhYCWRHb7rGPiSHvzETwN-2P6pnMRvJYbhfm5OU';
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ── STATE ────────────────────────────────────────────────────
let chartRevenue, chartPFy1, chartPFy3, chartNeighborhoods, chartIndustries;
let pfAccounts = [];
let equations  = [];
let scenarios  = [];

// ── BUSINESS MODEL DATA (from business-model.json) ──────────
const BM = {
  phases: [
    { phase: 1, region: 'Westbrook, ME',                     pool: 1300, status: 'active' },
    { phase: 2, region: 'Gorham, ME',                        pool: null, status: 'planned' },
    { phase: 3, region: 'Presumpscot Hub (Westbrook+Gorham)',pool: null, status: 'planned' },
    { phase: 4, region: 'Sebago Gateway',                    pool: null, status: 'future' },
    { phase: 5, region: 'Portland Perimeter',                pool: null, status: 'future' },
  ],
  neighborhoods: [
    { zone: 'City Center (Downtown)',    share: 35 },
    { zone: 'Gateway Business District', share: 25 },
    { zone: 'Industrial General',        share: 20 },
    { zone: 'Residential / Rural',       share: 20 },
  ],
  industries: [
    { sector: 'Professional & Tech',    share: 25 },
    { sector: 'Manufacturing & Trades', share: 20 },
    { sector: 'Retail & Hospitality',   share: 20 },
    { sector: 'Micro-Enterprise',       share: 20 },
    { sector: 'Health & Social',        share: 15 },
  ],
  profitFirst: [
    { priority: 1, name: 'Tax Reserve',        pct: 15, color: '#ef4444' },
    { priority: 2, name: 'HOpEx',              pct: 30, color: '#4f8ef7' },
    { priority: 3, name: 'Operating Expenses', pct: 15, color: '#22c55e' },
    { priority: 4, name: 'Owner Pay',          pct: 20, color: '#eab308' },
    { priority: 5, name: 'Skunkworks R&D',     pct: 10, color: '#a855f7' },
    { priority: 6, name: 'Profit',             pct: 10, color: '#06b6d4' },
  ],
};

// ── HELPERS ─────────────────────────────────────────────────
const fmt  = n => '$' + Math.round(n).toLocaleString();
const fmtp = n => n.toFixed(1) + '%';
const get  = id => document.getElementById(id);

function showTab(name, btn) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
  get('tab-' + name).classList.add('active');
  btn.classList.add('active');
  if (name === 'westbrook') renderWestbrook();
  if (name === 'business-model') renderBMTab();
}

function getInputs() {
  return {
    grant:      +get('inp-grant').value    || 75000,
    commodity:  +get('sl-commodity').value || 750,
    sub:        +get('sl-sub').value       || 149,
    whitelabel: +get('sl-whitelabel').value|| 7500,
    pilotPct:   +get('sl-pilot').value     || 20,
    salesPct:   +get('sl-sales').value     || 10,
    market:     +get('sl-market').value    || 1300,
    mpyy1:      +get('sl-mpyy1').value     || 2,
    mpyy3:      +get('sl-mpyy3').value     || 9,
    subrate:    +get('sl-subrate').value   || 40,
  };
}

function syncSlider(name) {
  const v = +get(`sl-${name}`).value;
  const isPct = ['pilot','sales','subrate'].includes(name);
  const isDollar = ['commodity','sub','whitelabel'].includes(name);
  get(`val-${name}`).textContent = (isDollar ? '$' : '') + v.toLocaleString() + (isPct ? '%' : '');
}

function resetDefaults() {
  get('inp-grant').value = 75000;
  [['commodity',750],['sub',149],['whitelabel',7500],['pilot',20],['sales',10],['market',1300],['mpyy1',2],['mpyy3',9],['subrate',40]]
    .forEach(([n,v]) => { get(`sl-${n}`).value = v; syncSlider(n); });
  runSim();
  get('scenario-badge').textContent = 'Baseline';
  get('scenario-badge').className = 'badge badge-baseline';
}

// ── SIMULATION ENGINE ────────────────────────────────────────
function calcYear(inp, yearNum) {
  const growth = [1, 1.8, 3.2, 5.2, 7.8];
  const mpProjects = yearNum <= 2
    ? inp.mpyy1 * 12 * yearNum
    : inp.mpyy3 * 12 * (yearNum - 1);
  const commBase = Math.min(mpProjects, inp.market) * 0.04 * yearNum;
  const subClients = Math.round(commBase * inp.subrate / 100);
  const consultU   = yearNum >= 3 ? Math.max(0, Math.round(commBase * 0.05)) : 0;

  const commodityRev = commBase    * inp.commodity;
  const subRev       = subClients  * inp.sub * 12;
  const consultRev   = consultU    * inp.whitelabel;

  const gross = commodityRev + subRev + consultRev;
  const hopex = gross * (inp.pilotPct + inp.salesPct) / 100;
  const tax   = gross * 0.15;
  const opex  = 350 * 12 * (1 + yearNum * 0.08);
  const owner = gross * 0.20;
  const skunk = yearNum >= 2 ? gross * 0.10 : 0;
  const profit= gross * 0.10;
  const net   = gross - hopex - tax - opex;

  return { gross, hopex, tax, opex, owner, skunk, profit, net, commodityRev, subRev, consultRev, commBase, subClients, consultU };
}

function pfSplit(gross, inp) {
  return [
    { name: 'Tax Reserve',        pct: 15,                           val: gross * 0.15 },
    { name: 'HOpEx',              pct: inp.pilotPct + inp.salesPct,  val: gross * (inp.pilotPct + inp.salesPct) / 100 },
    { name: 'Operating Expenses', pct: 15,                           val: gross * 0.15 },
    { name: 'Owner Pay',          pct: 20,                           val: gross * 0.20 },
    { name: 'Skunkworks R&D',     pct: 10,                           val: gross * 0.10 },
    { name: 'Profit',             pct: 10,                           val: gross * 0.10 },
  ];
}

function runSim() {
  const inp = getInputs();
  const years = [1,2,3,4,5].map(y => calcYear(inp, y));
  const totals = { gross: 0, net: 0 };
  years.forEach(y => { totals.gross += y.gross; totals.net += y.net; });

  get('kpi-y1-rev').textContent = fmt(years[0].gross);
  get('kpi-y1-net').textContent = `Net: ${fmt(years[0].net)} | Margin: ${fmtp(years[0].gross>0?years[0].net/years[0].gross*100:0)}`;
  get('kpi-y3-rev').textContent = fmt(years[2].gross);
  get('kpi-y3-net').textContent = `Net: ${fmt(years[2].net)} | Margin: ${fmtp(years[2].gross>0?years[2].net/years[2].gross*100:0)}`;
  get('kpi-y5-rev').textContent = fmt(years[4].gross);
  get('kpi-y5-net').textContent = `Net: ${fmt(years[4].net)} | Margin: ${fmtp(years[4].gross>0?years[4].net/years[4].gross*100:0)}`;
  get('kpi-total').textContent  = fmt(totals.gross);

  const moFixed = 350 + 4000;
  const avgContrib = inp.commodity * 0.65;
  const beMonths = Math.ceil(moFixed / (avgContrib * Math.max(1, inp.mpyy1)));
  get('kpi-breakeven').textContent = `Est. breakeven: Month ${Math.min(beMonths, 60)}`;

  // Revenue Chart
  const labels = ['Year 1','Year 2','Year 3','Year 4','Year 5'];
  const revData    = years.map(y => Math.round(y.gross));
  const commodData = years.map(y => Math.round(y.commodityRev));
  const subData    = years.map(y => Math.round(y.subRev));
  const consultData= years.map(y => Math.round(y.consultRev));

  if (chartRevenue) {
    chartRevenue.data.datasets[0].data = revData;
    chartRevenue.data.datasets[1].data = commodData;
    chartRevenue.data.datasets[2].data = subData;
    chartRevenue.data.datasets[3].data = consultData;
    chartRevenue.update();
  } else {
    chartRevenue = new Chart(get('chart-revenue'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'Total Revenue', data: revData,    type: 'line', borderColor: '#4f8ef7', backgroundColor: 'rgba(79,142,247,0.15)', tension: 0.3, fill: true, pointRadius: 5, order: 0 },
          { label: 'Commodity',     data: commodData,  backgroundColor: '#22c55e' },
          { label: 'Subscription',  data: subData,     backgroundColor: '#7c5cfc' },
          { label: 'Consult',       data: consultData, backgroundColor: '#eab308' },
        ]
      },
      options: { responsive: true, scales: { x: { stacked: true, ticks:{color:'#8892a4'}, grid:{color:'#2e3350'} }, y: { stacked: true, ticks:{color:'#8892a4', callback:v=>'$'+v.toLocaleString()}, grid:{color:'#2e3350'} } }, plugins: { legend: { labels: { color: '#e2e8f0', font:{size:11} } } } }
    });
  }

  // Profit First Pies
  const pfColors = BM.profitFirst.map(a => a.color);
  const pfLabels = BM.profitFirst.map(a => a.name);
  function updatePF(chart, canvasId, gross) {
    const vals = pfSplit(gross, inp).map(a => Math.round(a.val));
    if (chart) { chart.data.datasets[0].data = vals; chart.update(); return chart; }
    return new Chart(get(canvasId), {
      type: 'doughnut',
      data: { labels: pfLabels, datasets: [{ data: vals, backgroundColor: pfColors, borderWidth:2, borderColor:'#1a1d27' }] },
      options: { responsive: true, plugins: { legend: { position:'bottom', labels:{color:'#e2e8f0',font:{size:10},padding:8} } } }
    });
  }
  chartPFy1 = updatePF(chartPFy1, 'chart-pf-y1', years[0].gross);
  chartPFy3 = updatePF(chartPFy3, 'chart-pf-y3', years[2].gross);

  // Segment Table
  const segments = [
    { seg:'Professional & Tech', tier:'Commodity',    pcts:[0.25,0.35,0.30,0.25,0.20] },
    { seg:'Professional & Tech', tier:'Subscription', pcts:[0,0.10,0.15,0.18,0.20] },
    { seg:'Manufacturing',       tier:'Commodity',    pcts:[0.20,0.25,0.22,0.20,0.18] },
    { seg:'Retail & Hospitality',tier:'Commodity',    pcts:[0.20,0.22,0.18,0.15,0.12] },
    { seg:'Retail & Hospitality',tier:'Subscription', pcts:[0,0.08,0.12,0.15,0.18] },
    { seg:'Micro-Enterprise',    tier:'Commodity',    pcts:[0.20,0.18,0.15,0.12,0.10] },
    { seg:'Health & Social',     tier:'Commodity',    pcts:[0.15,0.00,0.00,0.00,0.00] },
    { seg:'Health & Social',     tier:'Subscription', pcts:[0,0.05,0.08,0.10,0.12] },
    { seg:'Corporate',           tier:'Consult',      pcts:[0,0,0.10,0.15,0.20] },
  ];
  const tbody = get('seg-tbody');
  tbody.innerHTML = '';
  segments.forEach(row => {
    const yVals = row.pcts.map((pct,i) => Math.round(years[i].gross * pct));
    const total = yVals.reduce((a,b)=>a+b,0);
    tbody.innerHTML += `<tr><td>${row.seg}</td><td>${row.tier}</td>${yVals.map(v=>`<td>${fmt(v)}</td>`).join('')}<td style="font-weight:700;color:#4f8ef7">${fmt(total)}</td></tr>`;
  });

  // Profit First Pipeline Table
  const pfbody = get('pf-tbody');
  pfbody.innerHTML = '';
  const pfData = pfSplit(1, inp); // use 1 as base, multiply below
  BM.profitFirst.forEach((a, i) => {
    const calcPct = pfData[i].pct;
    pfbody.innerHTML += `<tr>
      <td style="color:${a.color}">${a.name}</td>
      <td style="color:var(--accent)">${a.priority}</td>
      <td style="color:var(--green)">${calcPct}%</td>
      <td>${fmt(years[0].gross * calcPct/100)}</td>
      <td>${fmt(years[2].gross * calcPct/100)}</td>
      <td>${fmt(years[4].gross * calcPct/100)}</td>
    </tr>`;
  });

  generateAISummary(inp, years, totals);
}

// ── AI SUMMARY ───────────────────────────────────────────────
function generateAISummary(inp, years, totals) {
  const beMonth = Math.min(Math.ceil((350*12+48000) / Math.max(1, inp.commodity * inp.mpyy1 * 0.65)), 60);
  const satY3 = Math.min(100, (years[2].commBase / inp.market * 100)).toFixed(1);
  const summary = `
207 ANALYTIX — SIMULATED FINANCIAL OVERVIEW
Prepared for Jacob Hutton (LMO) · André Maurice Davis (LOO) · Eraj Ismatulloev (Lead Dev)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
💰 REVENUE TRAJECTORY
  Year 1:  ${fmt(years[0].gross)}   (seed/grant-assisted launch)
  Year 3:  ${fmt(years[2].gross)}   (operational momentum)
  Year 5:  ${fmt(years[4].gross)}   (scaled, multi-tier)
  5-Year Cumulative: ${fmt(totals.gross)}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 MARKET PENETRATION — WESTBROOK 1300
  Target pool: ${inp.market.toLocaleString()} local businesses
  Estimated Y3 saturation: ${satY3}%
  Revenue per commodity client: ${fmt(inp.commodity)}
  Revenue per subscription client: ${fmt(inp.sub)}/mo · ${fmt(inp.sub*12)}/yr
  Subscription attach rate: ${inp.subrate}%

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📐 UNIT ECONOMICS
  Gross margin target: 65% (commodity), 60% (consult)
  Prompt Pilot commission: ${inp.pilotPct}%
  Sales Agent commission: ${inp.salesPct}%  |  OTE: $80k–$100k at capacity
  Combined HOpEx load: ${inp.pilotPct + inp.salesPct}% of gross
  Platform OpEx: ~$350/mo fixed base

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🏦 PROFIT FIRST PIPELINE (Y3 @ ${fmt(years[2].gross)})
  1. Tax Reserve (15%):      ${fmt(years[2].gross * 0.15)}
  2. HOpEx (${inp.pilotPct+inp.salesPct}%):           ${fmt(years[2].gross * (inp.pilotPct+inp.salesPct)/100)}
  3. Operating (15%):        ${fmt(years[2].gross * 0.15)}
  4. Owner Pay (20%):        ${fmt(years[2].gross * 0.20)}
  5. Skunkworks R&D (10%):   ${fmt(years[2].gross * 0.10)}
  6. Profit (10%):           ${fmt(years[2].gross * 0.10)}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚡ BREAK-EVEN SIGNAL
  Estimated break-even: Month ${beMonth}
  Grant bridge (Y1 deficit): ~${fmt(Math.max(0, 90000 - years[0].gross))}
  Y1 assumes deferred founder pay to preserve runway

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🚀 JACOB'S STRATEGIC LEVERS
  1. Max commodity volume Y1 — each sale = ${fmt(inp.commodity * 0.65)} gross margin
  2. Upgrade commodity clients to Subscription at renewal → 3× revenue per client
  3. Target 1 consult anchor client by end of Y2 → single deal = ${fmt(inp.whitelabel)}
  4. Skunkworks fund unlocks at Pilot 3-project/week quota — builds product moat
  5. Westbrook 1300 is the beachhead — Presumpscot Hub (Gorham) opens at Y3+
  `.trim();
  get('ai-summary').textContent = summary;
}

// ── BUSINESS MODEL TAB ───────────────────────────────────────
function renderBMTab() {
  const pfList = get('bm-pf-list');
  if (!pfList || pfList.innerHTML) return;
  pfList.innerHTML = BM.profitFirst.map((a,i) =>
    `<div class="pf-row" style="border-left:3px solid ${a.color};padding:0.5rem 0.75rem;margin-bottom:0.5rem;background:rgba(255,255,255,0.03);border-radius:4px">
      <span style="color:${a.color};font-weight:700">#${a.priority} ${a.name}</span>
      <span style="float:right;color:#8892a4">${a.pct}%</span>
    </div>`
  ).join('');
}

// ── WESTBROOK 1300 TAB ───────────────────────────────────────
async function renderWestbrook() {
  // Phase list
  const phaseEl = get('phase-list');
  if (phaseEl && !phaseEl.innerHTML) {
    phaseEl.innerHTML = BM.phases.map(p => {
      const statusColors = { active:'#22c55e', planned:'#eab308', future:'#8892a4' };
      return `<div class="phase-row" style="display:flex;justify-content:space-between;align-items:center;padding:0.6rem 0;border-bottom:1px solid #2e3350">
        <span>Phase ${p.phase} — <strong>${p.region}</strong></span>
        <span style="color:${statusColors[p.status]};font-size:0.8rem;text-transform:uppercase">${p.status}${p.pool ? ' · '+p.pool.toLocaleString()+' biz' : ''}</span>
      </div>`;
    }).join('');
  }

  // Neighborhood chart
  if (!chartNeighborhoods) {
    chartNeighborhoods = new Chart(get('chart-neighborhoods'), {
      type: 'pie',
      data: {
        labels: BM.neighborhoods.map(n => n.zone),
        datasets: [{ data: BM.neighborhoods.map(n => n.share), backgroundColor: ['#4f8ef7','#22c55e','#eab308','#a855f7'], borderColor:'#1a1d27', borderWidth:2 }]
      },
      options: { responsive: true, plugins: { legend: { position:'bottom', labels:{color:'#e2e8f0',font:{size:10}} } } }
    });
  }

  // Industry chart
  if (!chartIndustries) {
    chartIndustries = new Chart(get('chart-industries'), {
      type: 'doughnut',
      data: {
        labels: BM.industries.map(n => n.sector),
        datasets: [{ data: BM.industries.map(n => n.share), backgroundColor: ['#4f8ef7','#22c55e','#eab308','#a855f7','#ef4444'], borderColor:'#1a1d27', borderWidth:2 }]
      },
      options: { responsive: true, plugins: { legend: { position:'bottom', labels:{color:'#e2e8f0',font:{size:10}} } } }
    });
  }

  // Live saturation from Supabase
  try {
    const { data, error } = await sb.from('businesses').select('id, neighborhood, industry, is_active').eq('is_active', true);
    const active = data ? data.length : 0;
    const total  = 1300;
    const pct    = (active / total * 100).toFixed(1);
    const barEl  = get('sat-bar');
    const lblEl  = get('sat-label');
    if (barEl) barEl.style.width = Math.min(pct, 100) + '%';
    if (lblEl) lblEl.textContent = `${active.toLocaleString()} / ${total.toLocaleString()} businesses (${pct}% saturation)`;

    // Breakdown by neighborhood
    if (data && data.length) {
      const byHood = {};
      data.forEach(b => { const h = b.neighborhood || 'Unknown'; byHood[h] = (byHood[h]||0)+1; });
      const bdEl = get('sat-breakdown');
      if (bdEl) bdEl.innerHTML = '<strong>Active by Neighborhood:</strong><br>' +
        Object.entries(byHood).map(([h,c]) => `<span style="color:#8892a4">${h}:</span> ${c}`).join(' &nbsp;|&nbsp; ');
    }
  } catch(e) {}

  // Cohort revenue table
  const cohortEl = get('cohort-table-wrap');
  if (cohortEl && !cohortEl.innerHTML) {
    const rows = BM.neighborhoods.map(n => {
      const pool = Math.round(1300 * n.share / 100);
      const at10 = Math.round(pool * 0.10);
      const rev  = at10 * 750;
      return `<tr><td>${n.zone}</td><td>${pool.toLocaleString()}</td><td>${at10}</td><td style="color:#22c55e;font-weight:700">${fmt(rev)}</td></tr>`;
    });
    cohortEl.innerHTML = `<table><thead><tr><th>Neighborhood</th><th>Pool</th><th>10% Penetration</th><th>Revenue @ $750</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }
}

// ── SUPABASE LOADERS ─────────────────────────────────────────
async function loadEquations() {
  const { data } = await sb.from('golden_prompts').select('title,prompt_body,category').eq('active',true).limit(10);
  if (!data) return;
  const el = get('eq-list');
  el.innerHTML = data.map(p =>
    `<div class="eq-item">
      <div class="eq-name">${p.title}</div>
      <div class="eq-desc" style="color:#8892a4;font-size:0.75rem">${p.category || ''}</div>
    </div>`
  ).join('');
}

async function loadPFAccounts() {
  // Use Supabase financial_accounts if populated, else fall back to BM constants
  const { data } = await sb.from('financial_accounts').select('*').order('priority');
  if (data && data.length) pfAccounts = data;
  else pfAccounts = BM.profitFirst.map(a => ({ name:a.name, priority:a.priority, allocation_pct:a.pct }));
}

async function loadScenarios() {
  const { data } = await sb.from('biz_sim_scenarios').select('*').order('created_at', { ascending: false }).limit(20);
  if (!data || !data.length) return;
  scenarios = data;
  const section = get('saved-section');
  const list    = get('saved-list');
  section.style.display = 'block';
  list.innerHTML = '';
  data.forEach(s => {
    const date = new Date(s.created_at).toLocaleDateString();
    list.innerHTML += `<div class="scenario-row">
      <div>
        <div class="s-name">${s.name} ${s.is_baseline ? '<span style="color:#60a5fa">(Baseline)</span>' : ''}</div>
        <div class="s-meta">${date} · ${s.created_by || 'Unknown'}</div>
      </div>
      <div class="s-actions"><button class="btn btn-outline" onclick="applyScenario('${s.id}')">Load</button></div>
    </div>`;
  });
}

function applyScenario(id) {
  const s = scenarios.find(x => x.id === id);
  if (!s || !s.inputs) return;
  const inp = s.inputs;
  if (inp.grant_funding)         get('inp-grant').value = inp.grant_funding;
  if (inp.commodity_price)       { get('sl-commodity').value = inp.commodity_price; syncSlider('commodity'); }
  if (inp.sub_price)             { get('sl-sub').value = inp.sub_price; syncSlider('sub'); }
  if (inp.white_label_price)     { get('sl-whitelabel').value = inp.white_label_price; syncSlider('whitelabel'); }
  if (inp.pilot_commission_pct)  { get('sl-pilot').value = inp.pilot_commission_pct; syncSlider('pilot'); }
  if (inp.sales_commission_pct)  { get('sl-sales').value = inp.sales_commission_pct; syncSlider('sales'); }
  if (inp.target_market)         { get('sl-market').value = inp.target_market; syncSlider('market'); }
  if (inp.projects_per_month_y1) { get('sl-mpyy1').value = inp.projects_per_month_y1; syncSlider('mpyy1'); }
  if (inp.projects_per_month_y3) { get('sl-mpyy3').value = inp.projects_per_month_y3; syncSlider('mpyy3'); }
  if (inp.sub_attach_rate)       { get('sl-subrate').value = inp.sub_attach_rate; syncSlider('subrate'); }
  get('scenario-badge').textContent = s.name;
  get('scenario-badge').className = 'badge badge-custom';
  runSim();
}

async function saveScenario() {
  const name = prompt('Scenario name:', 'Custom Scenario ' + new Date().toLocaleDateString());
  if (!name) return;
  const inp = getInputs();
  const years = [1,2,3,4,5].map(y => calcYear(inp, y));
  const { error } = await sb.from('biz_sim_scenarios').insert({
    project_slug: '207analytix',
    name,
    created_by: 'Jacob / André / Eraj',
    inputs: {
      grant_funding: inp.grant,
      commodity_price: inp.commodity,
      sub_price: inp.sub,
      white_label_price: inp.whitelabel,
      pilot_commission_pct: inp.pilotPct,
      sales_commission_pct: inp.salesPct,
      target_market: inp.market,
      projects_per_month_y1: inp.mpyy1,
      projects_per_month_y3: inp.mpyy3,
      sub_attach_rate: inp.subrate,
    },
    outputs: {
      y1_revenue: Math.round(years[0].gross),
      y3_revenue: Math.round(years[2].gross),
      y5_revenue: Math.round(years[4].gross),
      y1_net: Math.round(years[0].net),
      y3_net: Math.round(years[2].net),
      y5_net: Math.round(years[4].net)
    }
  });
  if (!error) { alert('✅ Scenario saved!'); loadScenarios(); }
  else alert('Error saving: ' + error.message);
}

// ── CSS FOR TABS & BM (injected) ─────────────────────────────
const extraCSS = `
.tab-bar{display:flex;gap:0.5rem;padding:0.75rem 1.5rem;background:var(--surface);border-bottom:1px solid #2e3350;}
.tab-btn{background:transparent;border:1px solid #2e3350;color:#8892a4;padding:0.4rem 1rem;border-radius:6px;cursor:pointer;font-size:0.85rem;transition:all 0.2s;}
.tab-btn.active,.tab-btn:hover{background:var(--accent);color:#fff;border-color:var(--accent);}
.tab-content{display:none;}
.tab-content.active{display:block;}
.bm-layout{max-width:1200px;margin:0 auto;padding:1.5rem;}
.bm-hero{text-align:center;margin-bottom:1.5rem;}
.bm-hero h2{font-size:1.8rem;color:var(--accent);margin:0 0 0.25rem;}
.bm-tagline{color:#22c55e;font-style:italic;margin:0 0 0.75rem;}
.bm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:1.5rem;}
.founder-list{display:flex;flex-direction:column;gap:0.75rem;}
.founder-card{background:rgba(255,255,255,0.04);border-radius:8px;padding:0.75rem;border-left:3px solid var(--accent);}
.founder-name{font-weight:700;color:#e2e8f0;font-size:1rem;}
.founder-title{color:#4f8ef7;font-size:0.85rem;margin-bottom:0.4rem;}
.founder-card ul{margin:0;padding-left:1.2rem;color:#8892a4;font-size:0.82rem;}
.tier-list{display:flex;flex-direction:column;gap:0.75rem;}
.tier-card{border-radius:8px;padding:0.75rem;}
.tier-commodity{border-left:3px solid #22c55e;background:rgba(34,197,94,0.05);}
.tier-sub{border-left:3px solid #4f8ef7;background:rgba(79,142,247,0.05);}
.tier-consult{border-left:3px solid #eab308;background:rgba(234,179,8,0.05);}
.tier-badge{font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:#8892a4;margin-bottom:0.2rem;}
.tier-name{font-weight:700;color:#e2e8f0;}
.tier-price{color:#4f8ef7;font-size:0.85rem;margin-bottom:0.35rem;}
.role-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:0.75rem;}
.role-card{background:rgba(255,255,255,0.04);border-radius:8px;padding:0.75rem;}
.role-title{font-weight:700;color:#e2e8f0;margin-bottom:0.2rem;}
.role-comm{color:#22c55e;font-size:0.8rem;margin-bottom:0.4rem;}
.role-card ul{margin:0;padding-left:1.2rem;color:#8892a4;font-size:0.8rem;}
.pipeline-flow{display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin:0.75rem 0;}
.pipe-stage{background:#2e3350;border-radius:4px;padding:0.3rem 0.6rem;font-size:0.8rem;color:#e2e8f0;}
.pipe-commoditized{background:#22c55e;color:#000;}
.pipe-archived{background:#4b5563;color:#e2e8f0;}
.pipe-arrow{color:#4f8ef7;font-size:1.1rem;}
.pipeline-steps{padding-left:1.5rem;color:#8892a4;font-size:0.88rem;line-height:1.8;}
.pipeline-steps li{margin-bottom:0.25rem;}
.metrics-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:0.75rem;}
.metric{background:rgba(255,255,255,0.04);border-radius:8px;padding:0.75rem;text-align:center;}
.metric-val{display:block;font-size:1.4rem;font-weight:700;color:var(--accent);}
.metric-lbl{font-size:0.75rem;color:#8892a4;}
.phase-row{color:#8892a4;font-size:0.87rem;}
.sat-bar-wrap{height:24px;background:#2e3350;border-radius:12px;overflow:hidden;margin-bottom:0.5rem;}
.sat-bar{height:100%;background:linear-gradient(90deg,#22c55e,#4f8ef7);border-radius:12px;transition:width 0.8s ease;width:0%;}
.sat-label{color:#e2e8f0;font-weight:700;}
`;
const styleEl = document.createElement('style');
styleEl.textContent = extraCSS;
document.head.appendChild(styleEl);

// ── INIT ─────────────────────────────────────────────────────
async function init() {
  ['commodity','sub','whitelabel','pilot','sales','market','mpyy1','mpyy3','subrate'].forEach(syncSlider);
  await Promise.all([loadPFAccounts(), loadEquations()]);
  runSim();
}

init();
