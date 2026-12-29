// Each item is [topic, detail]. Its checklist id is "<day>.<position>", which is
// what training_logs.checklist_status stores, so add new items at the end of a day.
const EVENING = 'STL sits with the DSE every evening and reviews the whole day.'
const GEO = 'Report permanently closed stores to STL/BI, find a new store on the route, and reconfirm the Geo-tag.'
const DEPOSIT = 'Deposit Part-1 and Part-2 cash or cheque the same evening.'
const PFD_PDA = 'Review every call from the PFD. Take every order on the PDA, inside the store.'
const SKU = '1 hour daily warehouse visit with the DLO to feel and learn the products.'
const SRP = 'SRP = MRP / (1 + Margin%)'
const ALL_CALLS = 'DSE makes 100% of calls with BCP. STL shadows and gives 1 demo call if needed.'
const IPDP = '0.5% extra profit on the bill per IP/DP, up to 2% for 4.'
const AR = 'Payment on 1–15: stays cash till the 30th, AR opens on the 1st. Payment on 16–30: stays cash till the 15th of next month, AR opens on the 16th.'
const CHEQUE = 'Bring the payment within 2 working days. No cheque is accepted after the 2nd bounce.'
const CCR = 'Take and save the order within 100 m of the store.'
const POWER4 = '1. Product Detailers  2. PFD  3. BCP  4. PDA & Geo-tag'
const SCHEME = 'Small-A: 4000–7999, bill 400. Small-B: 1000–3999, bill 400. Small-C & New: 400–999, bill 200.'
const VDMI = 'Value, Distribution, Merchandising, Initiative.'
const SHADOW_STL = 'Watch how the STL talks to the retailer and takes the order from the detailer.'
const SHADOW_DSE = 'STL watches how the DSE handles every call.'
const INTRO = 'Introduce the DSE and retailer by name and exchange phone numbers.'

export const BRANDS = [
  ['Fabric & Home Care', 'Ariel, Tide', '9.5%'],
  ['Hair Care', 'Head & Shoulders, Pantene', '10%'],
  ['Oral Care', 'Oral B', '20%'],
  ['Fem Care', 'Whisper', '11%'],
  ['Baby Care', 'Pampers', '20%'],
  ['Grooming', 'Gillette', '12%'],
  ['Personal Care', 'Gillette, Old Spice', '12%'],
  ['Health Care', 'Vicks', '20%'],
  ['Skin Care', 'Olay', '15%'],
  ['Air Care', 'Ambipur', '20%'],
]

export const SYLLABUS = [
  { title: 'Category, Brands & Margin', items: [
    ['Category + Brands + Margin', '10 categories and 13 brands, with the margin for each.'],
    ['SKU Product Knowledge', SKU],
    ['Shadow to STL in every call', SHADOW_STL],
    ['Use of Detailer', 'Open the page for the store’s channel, show it to the retailer, and take the order category by category.'],
  ] },
  { title: 'PFD, Schemes & Review Plan', items: [
    ['PFD (VDMI)', VDMI],
    ['Shadow to STL in every call', SHADOW_STL],
    ['Use of PFD in market', 'Shows today’s store target: Value, SBD, IP/DP and the cash or credit policy.'],
    ['Scheme / TPR Margin Calculation & Corporate Program', SCHEME],
    ['IP/DP & Retailer Benefit', IPDP],
    ['SBD benefits', 'A complete range means no customer leaves empty-handed, sales grow and the store’s channel is promoted.'],
    ['Review Plan', 'Review VDMI, size up the store from outside, confirm Geo-tag and phone, instruct the VC.'],
    ['Enter Call', 'Greet the dealer, identify with strong brands, hand over the pending bill, ask for damages.'],
    ['CCR (Call Compliance)', CCR],
    ['Evening review & Part-2 submission', EVENING],
  ] },
  { title: 'Margin, SRP & BCP Steps', items: [
    ['SKU Product Knowledge', SKU],
    ['PFD Review Plan vs Achievement', 'Discuss the objections faced in the market.'],
    ['Introduce new DSE to retailer', INTRO],
    ['Shadow to STL in every call', SHADOW_STL],
    ['Brand Margin & SRP formula', `${SRP}. Examples: 103/1.08 = 95.37, 99/1.11 = 89.18, 210/1.20 = 175.`],
    ['BCP: R – Review Plan', 'Access the PFD and review VDMI objectives.'],
    ['BCP: E – Enter Call', 'Greet, strong brands, pending bill, damages.'],
    ['BCP: S – Store Check', 'NED, checked LRTB: left to right, top to bottom.'],
    ['BCP: P – Presentation with detailer', 'Schemes, new launches and IP/DP.'],
    ['BCP: C – Confirm Order', 'Confirm the order and the bill amount.'],
    ['BCP: C – Collection', 'Collect pending payment and count the cash carefully.'],
    ['BCP: L – Leave & Analyze', 'Share the next visit and supply dates, then analyze the call outside.'],
    ['Replace dead store & reconfirm Geo-tag', GEO],
    ['Evening review', EVENING],
  ] },
  { title: 'SBD, Policies & First 6 Calls', items: [
    ['SBD', 'Shown in pink in the PDA. Deliver at least once every quarter.'],
    ['IP/DP', IPDP],
    ['Policies Overview (AR, SRN, Damage)', 'Damage: minimum 80% quantity, no old-MRP stock that has not expired.'],
    ['Use PFD & PDA in every call', PFD_PDA],
    ['6 calls by DSE / 1 perfect call by STL with BCP', 'STL shows 1 perfect call if there is a mistake.'],
    ['Part-1 & Part-2 collection deposit', DEPOSIT],
    ['Replace dead store & reconfirm Geo-tag', GEO],
    ['Evening review', EVENING],
  ] },
  { title: 'Detailer in Every Call, 12 Calls', items: [
    ['Use PFD & PDA in every call', PFD_PDA],
    ['Use Detailer in every call', 'Explain schemes, launches, IP/DP and SBD with their benefits.'],
    ['12 calls by DSE / 1 call by STL with BCP', 'STL shows 1 perfect call if there is a mistake.'],
    ['Part-1 & Part-2 collection deposit', DEPOSIT],
    ['Full BCP steps in every call', 'Review, Enter, Store check, Presentation, Confirm, Collection, Leave.'],
    ['Replace dead store & reconfirm Geo-tag', GEO],
    ['Evening review', EVENING],
  ] },
  { title: 'AR & Cheque Policies, 20 Calls', items: [
    ['AR Policy (cash conversion)', AR],
    ['Wholesale AR Policy', '14-day AR for wholesale.'],
    ['Cheque Bounce Policy', CHEQUE],
    ['SKU Product Knowledge', SKU],
    ['Use PFD & PDA in every call', PFD_PDA],
    ['20 calls by DSE / 1 call by STL with BCP', 'STL shows 1 perfect call if there is a mistake.'],
    ['Part-1 & Part-2 collection deposit', DEPOSIT],
    ['Replace dead store & reconfirm Geo-tag', GEO],
    ['Evening review', EVENING],
  ] },
  { title: '100% Calls by DSE', items: [
    ['Detailing in every call with IP/DP & SBD', 'Explain the benefits from the detailer.'],
    ['Use PFD & PDA in every call', PFD_PDA],
    ['100% calls by DSE with BCP', ALL_CALLS],
    ['Repeat Day 1: Category, Brands & SKU knowledge', 'Revise categories, brands and margins.'],
    ['Replace dead store & reconfirm Geo-tag', GEO],
    ['Part-1 & Part-2 collection deposit', DEPOSIT],
    ['Evening review & Q&A by STL', 'STL asks the DSE questions on the whole day’s work.'],
  ] },
  { title: 'Power of 4 & Landing Rate', items: [
    ['Detailing with IP/DP & SBD', 'Explain the benefits from the detailer.'],
    ['PFD (VDMI)', VDMI],
    ['Shadow to DSE in every call', SHADOW_DSE],
    ['Power of 4', POWER4],
    ['Scheme / TPR / Corporate Program', SCHEME],
    ['100% calls by DSE with BCP', ALL_CALLS],
    ['Landing Rate Calculation', `${SRP}, then subtract the scheme %.`],
    ['Evening review', EVENING],
  ] },
  { title: 'IHR, Fundamentals & Daily Routine', items: [
    ['Focus on IHR & fundamentals', 'In every call.'],
    ['Power of 4 tracking by STL', POWER4],
    ['Seller’s Daily Routine', '1. Bills and PFD  2. VDMI plan  3. Geo-tag route execution  4. BCP in every call  5. PDA sync and evening review  6. Next-day VDMI plan'],
    ['AR Policies revision', AR],
    ['Replace dead store & reconfirm Geo-tag', GEO],
    ['CCR (Call Compliance)', CCR],
    ['Evening review', EVENING],
  ] },
  { title: 'VDMI Review & DCR', items: [
    ['Focus on IHR & fundamentals', 'In every call.'],
    ['Use PFD & PDA in every call', PFD_PDA],
    ['VDMI review', VDMI],
    ['Introduce DSE to retailer', INTRO],
    ['Shadow to DSE in every call', SHADOW_DSE],
    ['100% calls by DSE with BCP', ALL_CALLS],
    ['CCR (Call Compliance)', CCR],
    ['Knowledge of DCR', 'What it is, its benefits and how to read it.'],
    ['Evening review', EVENING],
  ] },
  { title: 'Active Stores, DCR & PMS Rank', items: [
    ['Active store focus', ''],
    ['Use PFD & PDA in every call', PFD_PDA],
    ['SKU Product Knowledge', SKU],
    ['AR Policy revision', AR],
    ['Cheque Bounce Policy revision', CHEQUE],
    ['100% calls by DSE with BCP', ALL_CALLS],
    ['Part-1 & Part-2 same-day deposit', DEPOSIT],
    ['Knowledge of DCR & PMS Rank', 'Value, SBD, IP/DP achievement and Small Store IHR.'],
    ['Evening review', EVENING],
  ] },
  { title: 'Revision & Final Sign-off', items: [
    ['Detailing in every call with IP/DP & SBD', 'Explain the benefits from the detailer.'],
    ['Retailer benefit revision', IPDP],
    ['CCR report from IDSS', CCR],
    ['SBD gap report from IDSS', 'Find the SBD products still pending in each store.'],
    ['IP/DP revision', IPDP],
    ['SRN revision', 'Sales Return Note: returned stock comes back in Part-1 and reduces the DSE’s sale.'],
    ['Power of 4 tracking', POWER4],
    ['100% calls by DSE with BCP', ALL_CALLS],
    ['Introduce DSE to retailer', INTRO],
    ['Part-1 & Part-2 collection deposit', DEPOSIT],
    ['Final Day 12 completion sign-off', ''],
  ] },
]
