# 207 Analytix — Sales Simulator

Interactive financial planning and sales simulation dashboard for **207 Analytix**, a data analytics company operating in the Presumpscot River Hub corridor (Westbrook, Gorham, Windham, ME).

Built for Jacob (co-founder, sales lead) to model revenue projections, test pricing scenarios, and understand unit economics — with a Circana-style dashboard UX.

---

## 🚀 Live App
Deploy to Netlify (drag-and-drop the folder) or serve locally with any static server.

```bash
npx serve .
```

---

## 🏗 Architecture

| Layer | Tool |
|---|---|
| Frontend | Vanilla HTML/CSS/JS (no build step) |
| Charts | Chart.js |
| Database | Supabase (Web App Dev Course project) |
| Hosting | Netlify |

---

## 📊 Database Tables (Supabase)

All tables are prefixed `biz_` in the shared `public` schema.

| Table | Description |
|---|---|
| `biz_financial_accounts` | Profit First priority pipeline + allocation %s |
| `biz_product_tiers` | Catalog pricing (commodity, partner, white-label, custom) |
| `biz_revenue_projections` | 5-year revenue seeds by segment + tier |
| `biz_expense_projections` | Y1/Y3/Y5 expense line items by category |
| `biz_sim_scenarios` | Saved simulation runs (JSON inputs + outputs) |
| `biz_equations` | Reference equations library with JS implementations |

---

## 🎛 Simulation Inputs

| Input | Default | Range |
|---|---|---|
| Grant / Seed Funding | $75,000 | $0 – $500K |
| Commodity Price | $750 | $300 – $1,500 |
| Partner Dashboard Price | $2,200 | $1,000 – $5,000 |
| White-Label Price | $7,500 | $3,000 – $15,000 |
| Prompt Pilot Commission | 20% | 5% – 35% |
| Sales Agent Commission | 10% | 5% – 25% |
| Target Market Pool | 1,300 | 100 – 2,600 |
| Monthly Projects (Y1) | 2 | 1 – 20 |
| Monthly Projects (Y3) | 9 | 2 – 40 |

---

## 💰 Profit First Pipeline (6 Accounts)

1. **Tax Reserve** — 15% — Paid first, always
2. **HOpEx** — 30% — Prompt Pilot (20%) + Sales Agent (10%) commissions
3. **Operating Expenses** — 15% — $350/mo platform tools (flat Y1)
4. **Owner Pay** — 20% — Founder distributions (deferred Y1)
5. **Skunkworks R&D** — 10% — Unlocked at 3-project/week Pilot quota
6. **Profit** — 10% — Retained earnings

---

## 🗺 Market Strategy (Westbrook 1300)

The **Westbrook 1300** represents the ~1,300 local businesses in Westbrook, ME as the beachhead market. The simulator tracks saturation rate and models tier upgrade paths (commodity → partner → white-label).

**Expansion path:** Westbrook → Gorham → Windham → full Presumpscot Hub

---

## 📁 Files

```
207analytix-sales-simulator/
├── index.html      # App shell + layout
├── style.css       # Dark dashboard theme
├── app.js          # Simulation engine + Supabase integration
└── README.md
```

---

*Built by Andre Davis · Supabase project: Web App Development Course · May 2026*