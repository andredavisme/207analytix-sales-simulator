// ============================================================
// 207 Analytix Sales Simulator — app.js
// Supabase + Chart.js powered financial simulation
// ============================================================

const SUPABASE_URL = 'https://nmemmfblpzrkwyljpmvp.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5tZW1tZmJscHpya3d5bGpwbXZwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcxNDUzNzUsImV4cCI6MjA5MjcyMTM3NX0.iAEq-vnY481qdX0nmsonoDZWNFyFrao02GB_MS5BPzs';
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ── STATE ────────────────────────────────────────────────────
let chartRevenue, chartPFy1, chartPFy3;
let pfAccounts = [];
let equations  = [];
let scenarios  = [];

// ── HELPERS ─────────────────────────────────────────────────
const fmt  = n => '$' + Math.round(n).toLocaleString();
const fmtp = n => n.toFixed(1) + '%';
const get  = id => document.getElementById(id);

function getInputs() {
  return {
    grant:       +get('inp-grant').value       || 75000,
    commodity:   +get('sl-commodity').value   || 750,
    partner:     +get('sl-partner').value      || 2200,
    whitelabel:  +get('sl-whitelabel').value   || 7500,
    pilotPct:    +get('sl-pilot').value        || 20,
    salesPct:    +get('sl-sales').value        || 10,
    market:      +get('sl-market').value       || 1300,
    mpyy1:       +get('sl-mpyy1').value        || 2,
    mpyy3:       +get('sl-mpyy3').value        || 9,
  };
}

function syncSlider(name) {
  const v = +get(`sl-${name}`).value;
  const labels = { commodity:'$',partner:'$',whitelabel:'$',pilot:'',sales:'',market:'',mpyy1:'',mpyy3:'' };
  const suffix = (name==='pilot'||name==='sales') ? '%' : (name==='market'||name==='mpyy1'||name==='mpyy3') ? '' : '';
  const prefix = (name==='commodity'||name==='partner'||name==='whitelabel') ? '$' : '';
  get(`val-${name}`).textContent = prefix + v.toLocaleString() + suffix;
}

function resetDefaults() {
  get('inp-grant').value = 75000;
  [['commodity',750],['partner',2200],['whitelabel',7500],['pilot',20],['sales',10],['market',1300],['mpyy1',2],['mpyy3',9]]
    .forEach(([n,v]) => { get(`sl-${n}`).value = v; syncSlider(n); });
  runSim();
  get('scenario-badge').textContent = 'Baseline';
  get('scenario-badge').className = 'badge badge-baseline';
}

// ── SIMULATION ENGINE ────────────────────────────────────────
function calcYear(inp, yearNum) {
  // Progressive growth multipliers for each year
  const growth = [1, 1.8, 3.2, 5.2, 7.8];
  const g = growth[yearNum - 1];

  // Unit counts scale with growth × market
  const mpProjects = yearNum <= 2 ? inp.mpyy1 * 12 * (yearNum) : inp.mpyy3 * 12 * (yearNum - 1);
  const commBase   = Math.min(mpProjects, inp.market) * 0.04 * yearNum;
  const partnerU   = Math.max(0, Math.round(commBase * 0.3));
  const wlU        = yearNum >= 3 ? Math.max(0, Math.round(commBase * 0.05)) : 0;

  const commodityRev  = commBase            * inp.commodity;
  const partnerRev    = partnerU            * (inp.partner + 199 * 3); // 3 mo recurring avg
  const whitelabelRev = wlU                 * (inp.whitelabel + 499 * 3);

  const gross = commodityRev + partnerRev + whitelabelRev;
  const hopex = gross * (inp.pilotPct + inp.salesPct) / 100;
  const tax   = gross * 0.15;
  const opex  = 350 * 12 * (1 + yearNum * 0.08);
  const owner = gross * 0.20;
  const skunk = yearNum >= 2 ? gross * 0.10 : 0;
  const profit= gross * 0.10;
  const net   = gross - hopex - tax - opex;

  return { gross, hopex, tax, opex, owner, skunk, profit, net, commodityRev, partnerRev, whitelabelRev, commBase, partnerU, wlU };
}

function pfSplit(gross, inp) {
  return {
    'Tax Reserve':   gross * 0.15,
    'HOpEx':         gross * (inp.pilotPct + inp.salesPct) / 100,
    'Operating':     350 * 12,
    'Owner Pay':     gross * 0.20,
    'Skunkworks':    gross * 0.10,
    'Profit':        gross * 0.10,
  };
}

function runSim() {
  const inp = getInputs();
  const years = [1,2,3,4,5].map(y => calcYear(inp, y));
  const totals = { gross: 0, net: 0 };
  years.forEach(y => { totals.gross += y.gross; totals.net += y.net; });

  // KPIs
  get('kpi-y1-rev').textContent = fmt(years[0].gross);
  get('kpi-y1-net').textContent = `Net: ${fmt(years[0].net)} | Margin: ${fmtp(years[0].gross>0?years[0].net/years[0].gross*100:0)}`;
  get('kpi-y3-rev').textContent = fmt(years[2].gross);
  get('kpi-y3-net').textContent = `Net: ${fmt(years[2].net)} | Margin: ${fmtp(years[2].gross>0?years[2].net/years[2].gross*100:0)}`;
  get('kpi-y5-rev').textContent = fmt(years[4].gross);
  get('kpi-y5-net').textContent = `Net: ${fmt(years[4].net)} | Margin: ${fmtp(years[4].gross>0?years[4].net/years[4].gross*100:0)}`;
  get('kpi-total').textContent  = fmt(totals.gross);

  // Breakeven estimate
  const moFixed = 350 + 4000; // opex + founder draw Y1
  const avgContrib = inp.commodity * 0.65;
  const beMonths = Math.ceil(moFixed / (avgContrib * Math.max(1, inp.mpyy1)));
  get('kpi-breakeven').textContent = `Est. breakeven: Month ${Math.min(beMonths, 60)}`;

  // Revenue Chart
  const labels = ['Year 1','Year 2','Year 3','Year 4','Year 5'];
  const revData    = years.map(y => Math.round(y.gross));
  const commodData = years.map(y => Math.round(y.commodityRev));
  const partData   = years.map(y => Math.round(y.partnerRev));
  const wlData     = years.map(y => Math.round(y.whitelabelRev));

  if (chartRevenue) {
    chartRevenue.data.datasets[0].data = revData;
    chartRevenue.data.datasets[1].data = commodData;
    chartRevenue.data.datasets[2].data = partData;
    chartRevenue.data.datasets[3].data = wlData;
    chartRevenue.update();
  } else {
    chartRevenue = new Chart(get('chart-revenue'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'Total Revenue', data: revData, backgroundColor: 'rgba(79,142,247,0.85)', order: 0, type: 'line', borderColor: '#4f8ef7', tension: 0.3, fill: false, pointRadius: 5 },
          { label: 'Commodity',     data: commodData, backgroundColor: '#22c55e' },
          { label: 'Partner',       data: partData,   backgroundColor: '#7c5cfc' },
          { label: 'White-Label',   data: wlData,     backgroundColor: '#eab308' },
        ]
      },
      options: { responsive: true, scales: { x: { stacked: true, ticks:{color:'#8892a4'}, grid:{color:'#2e3350'} }, y: { stacked: true, ticks:{color:'#8892a4', callback:v=>'$'+v.toLocaleString()}, grid:{color:'#2e3350'} } }, plugins: { legend: { labels: { color: '#e2e8f0', font:{size:11} } } } }
    });
  }

  // Profit First Pie Charts
  const pfColors = ['#ef4444','#4f8ef7','#22c55e','#eab308','#a855f7','#06b6d4'];
  const pfLabels = Object.keys(pfSplit(100, inp));

  function updatePF(chart, canvasId, gross) {
    const split = pfSplit(gross, inp);
    const vals  = Object.values(split).map(Math.round);
    if (chart) {
      chart.data.datasets[0].data = vals;
      chart.update();
      return chart;
    }
    return new Chart(get(canvasId), {
      type: 'doughnut',
      data: { labels: pfLabels, datasets: [{ data: vals, backgroundColor: pfColors, borderWidth: 2, borderColor: '#1a1d27' }] },
      options: { responsive: true, plugins: { legend: { position: 'bottom', labels: { color: '#e2e8f0', font:{size:10}, padding:8 } } } }
    });
  }

  chartPFy1 = updatePF(chartPFy1, 'chart-pf-y1', years[0].gross);
  chartPFy3 = updatePF(chartPFy3, 'chart-pf-y3', years[2].gross);

  // Segment Table
  const segments = [
    { seg:'Government',    tier:'Commodity', pcts:[0.26,0.4,0.22,0.26,0.22] },
    { seg:'Government',    tier:'Partner',   pcts:[0,0,0.12,0.15,0.18] },
    { seg:'Nonprofit',     tier:'Commodity', pcts:[0.17,0.0,0.0,0.0,0.0] },
    { seg:'Nonprofit',     tier:'Partner',   pcts:[0,0.3,0.4,0.48,0.5] },
    { seg:'Sole Prop',     tier:'Commodity', pcts:[0.48,0.72,0.85,0.6,0.4] },
    { seg:'Sole Prop',     tier:'Partner',   pcts:[0,0,0,0.28,0.5] },
    { seg:'Corporate',     tier:'Commodity', pcts:[0.09,0,0,0,0] },
    { seg:'Corporate',     tier:'Partner',   pcts:[0,0.18,0.2,0.0,0.0] },
    { seg:'Corporate',     tier:'White-Label',pcts:[0,0,0.26,0.38,0.5] },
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
  if (pfAccounts.length) {
    pfAccounts.forEach(a => {
      const split = (y) => (y * a.allocation_pct / 100);
      pfbody.innerHTML += `<tr>
        <td>${a.name}</td>
        <td style="color:var(--accent)">${a.priority}</td>
        <td style="color:var(--green)">${a.allocation_pct}%</td>
        <td>${fmt(split(years[0].gross))}</td>
        <td>${fmt(split(years[2].gross))}</td>
        <td>${fmt(split(years[4].gross))}</td>
      </tr>`;
    });
  }

  // AI summary update
  generateAISummary(inp, years, totals);
}

// ── AI SUMMARY ───────────────────────────────────────────────
function generateAISummary(inp, years, totals) {
  const beMonth = Math.min(Math.ceil((350*12+48000) / Math.max(1, inp.commodity * inp.mpyy1 * 0.65)), 60);
  const satY3 = Math.min(100, ((years[2].commBase / inp.market) * 100)).toFixed(1);

  const summary = `
📊 207 ANALYTIX — SIMULATED FINANCIAL OVERVIEW
Generated for Jacob's Sales Planning Reference

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
💰 REVENUE TRAJECTORY
  • Year 1:  ${fmt(years[0].gross)}   (seed/grant-assisted launch)
  • Year 3:  ${fmt(years[2].gross)}   (operational momentum)
  • Year 5:  ${fmt(years[4].gross)}   (scaled, multi-tier)
  • 5-Year Cumulative: ${fmt(totals.gross)}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 MARKET PENETRATION (Westbrook 1300)
  • Target pool: ${inp.market.toLocaleString()} local businesses
  • Estimated Y3 saturation: ${satY3}%
  • Revenue per client (commodity): ${fmt(inp.commodity)}
  • Revenue per partner client: ${fmt(inp.partner)} + $199/mo recurring

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📐 UNIT ECONOMICS
  • Gross margin target: 65% (commodity), 60% (custom)
  • Prompt Pilot commission: ${inp.pilotPct}% of revenue
  • Sales Agent commission: ${inp.salesPct}% of revenue
  • Combined HOpEx load: ${inp.pilotPct + inp.salesPct}% of gross
  • Platform OpEx: ~$350/mo fixed

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🏦 PROFIT FIRST PIPELINE (Y3 @ ${fmt(years[2].gross)})
  • Tax Reserve (15%):    ${fmt(years[2].gross * 0.15)}
  • HOpEx (${inp.pilotPct+inp.salesPct}%):          ${fmt(years[2].gross * (inp.pilotPct+inp.salesPct)/100)}
  • Operating (15%):      ${fmt(years[2].gross * 0.15)}
  • Owner Pay (20%):      ${fmt(years[2].gross * 0.20)}
  • Skunkworks (10%):     ${fmt(years[2].gross * 0.10)}
  • Profit (10%):         ${fmt(years[2].gross * 0.10)}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚡ BREAK-EVEN SIGNAL
  • Estimated operational break-even: Month ${beMonth}
  • Grant bridge (Y1 deficit): ~${fmt(Math.max(0, 90000 - years[0].gross))}
  • Y1 assumes deferred founder pay to preserve runway

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🚀 STRATEGIC LEVERS FOR JACOB
  1. Maximize commodity volume Y1 — each sale = ${fmt(inp.commodity * 0.65)} gross margin
  2. Upgrade commodity buyers to Partner tier at renewal (3× revenue per client)
  3. Target 1 white-label anchor client by end of Y2 — single deal = ${fmt(inp.whitelabel)}
  4. Skunkworks fund unlocks at Prompt Pilot 3-project/week quota — builds product moat
  5. Westbrook 1300 is the beachhead — Presumpscot Hub (Gorham/Windham) is Y3+ expansion
  `.trim();

  get('ai-summary').textContent = summary;
}

// ── LOAD FROM SUPABASE ───────────────────────────────────────
async function loadEquations() {
  const { data } = await sb.from('biz_equations').select('*').eq('project_slug','207analytix');
  if (!data) return;
  equations = data;
  const el = get('eq-list');
  el.innerHTML = '';
  data.forEach(eq => {
    el.innerHTML += `<div class="eq-item">
      <div class="eq-name">${eq.name}</div>
      <div class="eq-formula">${eq.formula_text}</div>
      <div class="eq-desc">${eq.description || ''}</div>
    </div>`;
  });
}

async function loadPFAccounts() {
  const { data } = await sb.from('biz_financial_accounts').select('*').eq('project_slug','207analytix').order('priority');
  if (data) pfAccounts = data;
}

async function loadScenarios() {
  const { data } = await sb.from('biz_sim_scenarios').select('*').eq('project_slug','207analytix').order('created_at', { ascending: false });
  if (!data || !data.length) return;
  scenarios = data;
  const section = get('saved-section');
  const list    = get('saved-list');
  section.style.display = 'block';
  list.innerHTML = '';
  data.forEach(s => {
    const date = new Date(s.created_at).toLocaleDateString();
    list.innerHTML += `
      <div class="scenario-row">
        <div>
          <div class="s-name">${s.name} ${s.is_baseline ? '<span style="color:#60a5fa">(Baseline)</span>' : ''}</div>
          <div class="s-meta">${date} · ${s.created_by || 'Unknown'}</div>
        </div>
        <div class="s-actions">
          <button class="btn btn-outline" onclick="applyScenario('${s.id}')">Load</button>
        </div>
      </div>`;
  });
}

function applyScenario(id) {
  const s = scenarios.find(x => x.id === id);
  if (!s || !s.inputs) return;
  const inp = s.inputs;
  if (inp.grant_funding)        get('inp-grant').value = inp.grant_funding;
  if (inp.commodity_price)      { get('sl-commodity').value = inp.commodity_price; syncSlider('commodity'); }
  if (inp.partner_price)        { get('sl-partner').value = inp.partner_price; syncSlider('partner'); }
  if (inp.white_label_price)    { get('sl-whitelabel').value = inp.white_label_price; syncSlider('whitelabel'); }
  if (inp.pilot_commission_pct) { get('sl-pilot').value = inp.pilot_commission_pct; syncSlider('pilot'); }
  if (inp.sales_commission_pct) { get('sl-sales').value = inp.sales_commission_pct; syncSlider('sales'); }
  if (inp.target_market)        { get('sl-market').value = inp.target_market; syncSlider('market'); }
  if (inp.projects_per_month_y1){ get('sl-mpyy1').value = inp.projects_per_month_y1; syncSlider('mpyy1'); }
  if (inp.projects_per_month_y3){ get('sl-mpyy3').value = inp.projects_per_month_y3; syncSlider('mpyy3'); }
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
    created_by: 'Jacob / Andre',
    inputs: {
      grant_funding: inp.grant,
      commodity_price: inp.commodity,
      partner_price: inp.partner,
      white_label_price: inp.whitelabel,
      pilot_commission_pct: inp.pilotPct,
      sales_commission_pct: inp.salesPct,
      target_market: inp.market,
      projects_per_month_y1: inp.mpyy1,
      projects_per_month_y3: inp.mpyy3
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

// ── INIT ─────────────────────────────────────────────────────
async function init() {
  ['commodity','partner','whitelabel','pilot','sales','market','mpyy1','mpyy3'].forEach(syncSlider);
  await Promise.all([loadPFAccounts(), loadEquations()]);
  runSim();
}

init();