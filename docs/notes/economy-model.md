# Economy model — implementation notes (Claude)

How the Milestone 1 village economy actually works in code, and which knobs were tuned.
Design intent is in `docs/design/08-economy.md`; this file is the "how".

## Daily tick (`src/systems/economy.ts` → `economyDay`)
1. **Production** in `PRODUCTION_ORDER` (raw producers first, then processors).
   - capacity = workers × resource richness × season × weather × tools factor.
   - Processors stop if output value < 0.9 × input value (Patrician rule), and never take food
     that's already scarce (price > 1.25 × base). They may use at most 50% of a food stock.
   - **Glut slowdown:** work × clamp((outputPrice/base − 0.3)/0.35, 0.1, 1).
   - `utilization` (EMA) tracks how fully each workshop could run.
2. **Consumption** per need (`src/data/classes.ts`), per class, budget-limited by
   income × incomeMultiplier × budget share.
   - Round 1 (subsistence, poorest first): each class buys up to 60% of its need.
   - Round 2 (wealthy first): the rest.
   - Goods chosen by appeal = preference × (base/price)^1.5 × sqrt(availability).
   - **Demand** ("wanted") counts preference × price elasticity, whether stocked or not.
3. **Prices:** target = base × clamp((demand × (1 + stockDays) / supply)^0.8, 0.3, 3.5),
   supply = start-of-day stock + today's production. Price moves 35% toward target per day.
4. **Spoilage** after pricing: max(good's spoil rate, 0.3% storage loss).
5. **Wellbeing:** class satisfaction = weighted sat^1.5 (food weight 8, fuel 3, others 1–1.5).
   Prosperity → EMA toward 100 × (0.5 needs² + 0.2 services + 0.15 wealth + 0.15 market health) − 8.

## Monthly (every 30 days)
- 6–14% of coin leaves (`outflowRate`, per village: tribute, debts, imports of private goods).
- Up to 4 labour moves from low-pressure to high-pressure trades (only to trades that can work).
- Population: rate = clamp((prosperity − 58)/40 × 1.5%, −2%, +1.5%) ± noise.
- Level follows population thresholds (250/400/600/800) with prosperity hysteresis.

## Traders (`src/systems/traders.ts`)
Arrive every 7–20 days (+3 in winter; storms delay), stay 2–4 days, trade once per day:
export surplus of non-perishables if local price ≤ outside × (1 − margin); import if short
or local price > outside × (1 + margin) × 1.05, spending ≤ 25% of village coin per good per day.

## Dev tool
`npx tsx scripts/sim-report.ts [seeds] [days]` prints population, prosperity, coin,
time-averaged price ratios and hardship lows. Use it after any economy change.

## Tuning targets (as of v0.1.0, 12 seeds × 360 days)
Prosperity avg 60–78 · poor food avg 0.71–0.97, min > 0.3 · population +2–10% over 3 years ·
most prices average 0.7–2.4× base; fruit/eggs scarce in winter/spring; crafts often in glut.
