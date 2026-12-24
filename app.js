'use strict';

/* =========================================================================
   Temple Fund Drive — single-page app (no build, no server required)
   Data: localStorage (records) + IndexedDB (receipt images, photos, video)
   ========================================================================= */

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sum = a => a.reduce((s, x) => s + (+x || 0), 0);
const inr = n => '₹' + Math.round(+n || 0).toLocaleString('en-IN');
const lakh = n => Math.abs(+n || 0) < 1e5 ? inr(n) : '₹' + ((+n || 0) / 1e5).toFixed(2).replace(/\.?0+$/, '') + ' L';   // under ₹1 lakh: show the full amount
const short = v => v >= 1e5 ? (v / 1e5).toFixed(1).replace(/\.0$/, '') + 'L' : v >= 1e3 ? Math.round(v / 1e3) + 'k' : String(Math.round(v));
const pctOf = (a, b) => b > 0 ? Math.max(0, Math.min(100, a / b * 100)) : 0;
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parseD = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
const fmtD = s => s ? parseD(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—';
const fmtLong = s => s ? parseD(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const fmtWD = s => s ? parseD(s).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
const mondayOf = s => { const d = parseD(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MODES = ['UPI', 'Cash', 'Cheque', 'Bank Transfer'];
const ROLES = ['Coordinator', 'Team Lead', 'Volunteer', 'Accounts / Receipts', 'Presenter'];
const normPhone = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '0') d = d.slice(1); if (d.length === 10) d = '91' + d; return d; };

function toast(msg) {
  const t = $('#toast'), dlg = document.querySelector('dialog[open]');
  (dlg || document.body).appendChild(t); // an open modal dialog sits on top of everything, so the toast must live inside it t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}
function openWA(phone, msg) {
  const p = normPhone(phone);
  // api.whatsapp.com keeps emoji intact; the wa.me redirect can turn them into "�" on WhatsApp Desktop / some phones
  const url = 'https://api.whatsapp.com/send?' + (p ? `phone=${p}&` : '') + 'text=' + encodeURIComponent(msg);
  window.open(url, '_blank', 'noopener');
}
const SITE_URL = 'https://ramdeendwivedi.github.io/dlfmahadev/';
// Google Apps Script web app (Code.gs in the private Temple-Ledger folder). Empty = submissions stay on the resident's phone only.
const ONLINE_URL = 'https://script.google.com/macros/s/AKfycby7fJU6Dlb3-dDMm7_9e3_-OZ9OHZRhYKA3a-hhPF-XYdC-AJagY9TdAZO_qDHpPtSY/exec';
function siteLink() {
  return /^https?:$/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname) ? location.origin + location.pathname : SITE_URL;
}
async function copyText(t, msg = 'Copied to clipboard ✓') {
  let ok = false;
  try { await navigator.clipboard.writeText(t); ok = true; } catch (e) {}
  if (!ok) { const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; (document.querySelector('dialog[open]') || document.body).appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length); try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); }
  if (ok) toast(msg); else window.prompt('Copy this text:', t);
  return ok;
}
function download(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- default content ---------- */
const DEFAULT_SCRIPT_EN = `Om Namah Shivaya / Har Har Mahadev 🙏
We are from the {temple} seva team of {society} — your neighbours here in the society.

Why we are here: {temple} is coming up inside our own society, beside Towers L–T. The sacred Narmadeshwar Shivling has already arrived on site, the foundation is 100% complete, and the hand-carved pink sandstone has arrived from Rajasthan and the shilpkars have started work. Prana Pratishtha date is yet to be confirmed. We are meeting Hindu families of our society who wish to be part of this seva.

Progress so far: {achieved} of our {target} goal has been received ({pct}%). We need {remaining} more through this door-to-door seva drive — {daysLeft} days to go.

Our request: family seva starts from {min} (₹5,101 • ₹11,001 • ₹21,001 • ₹51,001 • ₹1,00,001+), and families can also sponsor a part of the temple, such as a stone pillar or the main temple door. It is completely voluntary — there is no pressure at all. Tan, Man or Dhan: every offering given with devotion is welcome. You may also pledge now and pay by 30 Nov / salary day.

Payment: HDFC UPI {upi} (GPay, PhonePe, Paytm, cards or netbanking) or cash. Every rupee is receipted and shared on a weekly ledger, and sponsors of ₹51,000 and above sit in the Day 1, 2 or 3 pooja (top 30) and are carved on the black-stone plaque (terms & conditions apply).

If you can spare 10 minutes, we would love to show you photos of the site, the seva options and a video of the temple.

Thank you for your time. Har Har Mahadev 🙏`;

const DEFAULT_SCRIPT_HI = `ॐ नमः शिवाय / हर हर महादेव 🙏
हम {society} की {temple} सेवा टीम से हैं — आपके ही पड़ोसी।

हमारे आने का उद्देश्य: हमारी अपनी सोसाइटी में, टावर L–T के पास, {temple} बन रहा है। पवित्र नर्मदेश्वर शिवलिंग स्थल पर आ चुका है, नींव 100% पूरी हो चुकी है, और राजस्थान से नक्काशीदार गुलाबी बलुआ पत्थर आ चुका है और शिल्पकारों ने काम शुरू कर दिया है। प्राण प्रतिष्ठा की तिथि अभी तय होनी है। हम उन हिन्दू परिवारों से मिल रहे हैं जो इस सेवा में योगदान देना चाहते हैं।

अब तक की प्रगति: कुल लक्ष्य {target} में से {achieved} ({pct}%) प्राप्त हो चुके हैं। इस घर-घर सेवा अभियान से हमें {remaining} और चाहिए — {daysLeft} दिन शेष।

हमारा निवेदन: पारिवारिक सेवा {min} से आरम्भ (₹5,101 • ₹11,001 • ₹21,001 • ₹51,001 • ₹1,00,001+); आप मंदिर का कोई भाग, जैसे पत्थर का स्तंभ या मुख्य द्वार, भी समर्पित कर सकते हैं। यह पूरी तरह स्वैच्छिक है — किसी भी प्रकार का दबाव नहीं। तन, मन या धन — श्रद्धा से दी गई हर सेवा का स्वागत है। आप अभी संकल्प करके 30 नवंबर / वेतन दिवस तक भी दे सकते हैं।

भुगतान: HDFC UPI {upi} (GPay, PhonePe, Paytm, कार्ड, नेटबैंकिंग) या नकद। हर रुपये की रसीद दी जाती है और साप्ताहिक हिसाब साझा किया जाता है; योगदानकर्ताओं के नाम काले पत्थर की दानदाता पट्टिका पर अंकित होंगे।

यदि आपके पास 10 मिनट हों, तो हम आपको स्थल की तस्वीरें, सेवा विकल्प और मंदिर का वीडियो दिखाना चाहेंगे।

आपके समय के लिए धन्यवाद। हर हर महादेव 🙏`;

const DEFAULT_REMINDER = `Har Har Mahadev 🙏 {name} ji,
A gentle reminder about your seva pledge of {amount} for the {temple}.
Progress so far: {achieved} of {target} ({pct}%). Prana Pratishtha: {deadline}.
You can pay by HDFC UPI {upi} (GPay / PhonePe / Paytm) or cash to your tower volunteer — a receipt will be shared.
Thank you for your support! — {coord}`;

const DEFAULT_THANKS = `Har Har Mahadev 🙏 {name} ji, thank you for your seva of {amount} towards the {temple}. Together we have now reached {achieved} ({pct}%) of our {target} goal. 🔱 — {coord}`;

const AGENDA = [
  { s: 0, e: 120, t: '0:00 – 2:00', label: 'Introduction & purpose of the visit (2-min script)' },
  { s: 120, e: 240, t: '2:00 – 4:00', label: 'Site progress: Shivling arrived, foundation 100%, bhoomi pujan photos' },
  { s: 240, e: 360, t: '4:00 – 6:00', label: 'Seva options: family tiers, temple-part sponsorship, idols, donor plaque & Yajman' },
  { s: 360, e: 420, t: '6:00 – 7:00', label: 'Temple location beside Towers L–T, road to Prana Pratishtha' },
  { s: 420, e: 570, t: '7:00 – 9:30', label: 'Video of the expected temple' },
  { s: 570, e: 600, t: '9:30 – 10:00', label: 'Questions → contribute or pledge → give receipt' },
];
const VISITED_DONE = Object.fromEntries(['A', 'B', 'C', 'D', 'E', 'L'].map(t => ['Tower ' + t, 100])); // visits completed, 26 Nov 2026
const VISITED_PART = { 'Tower F': 50, 'Tower S': 20 };   // 2 Dec 2026: F half done, a few flats in S
const SMALL_TIERS = [501, 1101, 2101, 3101];   // any amount is welcome
const TIERS = [5101, 11001, 15001, 21001, 51001, 100001, 110001, 121001, 131001, 141001, 151001, 200001];
const ROADMAP = [
  ['Stone arrived ✓', 'Carved sandstone on site · 11 Dec'], ['Work started ✓', 'Rajasthani shilpkars setting pillars & walls'],
  ['Stone erection', 'Sanctum & Shikhara assembly · in progress'], ['Prana Pratishtha', 'Consecration · date yet to be confirmed'],
];
const EV = 'assets/evidence/';
const EVIDENCE = [
  ['Site progress', [['site-foundation-front.jpg', 'Foundation 100% complete — temple site beside Towers L–T'], ['site-foundation-side.jpg', 'Central temple site, ready for stone erection']]],
  ['Bhoomi Pujan · 3 July 2026', [['bhoomi-pujan-1.jpg', 'Bhoomi pujan on the temple site'], ['bhoomi-pujan-3.jpg', 'Foundation offerings — 3 Jul 2026'], ['bhoomi-pujan-4.jpg', 'Residents offering at the foundation pit'], ['bhoomi-pujan-2.jpg', 'Vedic rituals for the temple foundation'], ['bhoomi-pujan-6.jpg', 'Marking the sanctum'], ['bhoomi-pujan-5.jpg', 'Elders join the sankalp']]],
  ['Door-to-door seva drive', [['drive-visit-1.jpg', 'Seva team on a family visit'], ['drive-visit-3.jpg', 'First contributions received'], ['drive-visit-2.jpg', 'Every visit counts']]],
  ['Our community, every festival', [['fest-ratha-yatra.jpg', 'Ratha Yatra 2026'], ['fest-bhajan.jpg', 'Bhajan sandhya'], ['fest-ganesh-2.jpg', 'Ganesh Chaturthi'], ['fest-ganesh-1.jpg', 'Ganesh puja'], ['fest-onam-1.jpg', 'Onam celebrations'], ['fest-onam-2.jpg', 'Onam'], ['fest-chhath.jpg', 'Chhath Puja'], ['fest-rajyotsava.jpg', 'Kannada Rajyotsava']]],
  ['Drive updates & recognition', [['brief-all-in-one.png', 'All-in-one seva & progress brief'], ['drive-poster.jpg', 'Day 1–3 drive update poster'], ['donor-plaque-reference.jpg', 'Reference: black-stone donor plaque']]],
];
// Quick-pick contribution levels for family seva / donations.
const SPONSOR_LEVELS = [51000, 100000, 111000, 121000, 151000, 200000];
// Sponsorship catalog (from DLF_WH_Temple_Sponsorship_Tracker.xlsx, committee review 23 Dec 2026)
// Fields: id, name, amount (unit), slots (qty), cat, status, note
const DEFAULT_SEVAS = [
  // Construction & Structure
  ['seva7',  'Door - East (Burma Teak Wood)',          215000, 1,  'Construction & Structure',   'Confirm Qty/Unit',   'Verify dimensions, Rs 6,000/cu ft note & 18% GST quote'],
  ['seva10', 'Door - North (Burma Teak Wood)',         215000, 1,  'Construction & Structure',   'Confirm Qty/Unit',   'Verify dimensions, Rs 6,000/cu ft note & 18% GST quote'],
  ['seva2',  'Shikhar & Kalash (combined)',             151000, 1,  'Construction & Structure',   'Confirm Qty/Unit',   'Confirm whether offered combined (Rs 1.51L) or split separately'],
  ['seva5',  'Mandap Floor',                            100000, 1,  'Construction & Structure',   'Initial Sheet',      'Includes mandap flooring work'],
  ['seva0',  'Garbh Gruh Sanctum',                       51000, 1,  'Construction & Structure',   'Placeholder (Rs 51k)', 'Was TBD on handwritten sheet - placeholder Rs 51k; revise after review'],
  ['seva18', 'Pillars (Large)',                          150000, 0,  'Construction & Structure',   'Confirm Qty/Unit',   'Count TBD (set to 0 placeholder) - enter count (e.g., 4) @ Rs 1.50L each'],
  ['seva19', 'Pillars (Small - 2)',                      100000, 1,  'Construction & Structure',   'Confirm Qty/Unit',   'Confirm if Rs 1.00L is total for both pillars or per pillar'],
  // Sacred Idols & Fittings
  ['seva6',  'Deep Stambh',                               51000, 1,  'Sacred Idols & Fittings',    'Initial Sheet',      'Single sponsor or joint family option'],
  ['seva9',  'Dwaja (temple flag)',                        51000, 1,  'Sacred Idols & Fittings',    'Initial Sheet',      'Temple flagstaff / dwaja'],
  ['seva31', 'Lord Murugan (Kartikeya)',                  51000, 1,  'Sacred Idols & Fittings',    'Initial Sheet',      'Deity idol sponsorship'],
  ['seva32', 'Maa Parvati',                               51000, 1,  'Sacred Idols & Fittings',    'Initial Sheet',      'Deity idol sponsorship'],
  ['seva33', 'Lord Ganesh',                               51000, 1,  'Sacred Idols & Fittings',    'Initial Sheet',      'Deity idol sponsorship'],
  ['seva34', 'Lord Hanuman',                              51000, 1,  'Sacred Idols & Fittings',    'Initial Sheet',      'Primary Hanuman idol'],
  ['seva35', 'Lord Hanuman (Small)',                      21000, 1,  'Sacred Idols & Fittings',    'Initial Sheet',      'Smaller Hanuman idol (revised from 51k on sheet)'],
  ['seva36', 'Lord Shiva',                               100000, 1,  'Sacred Idols & Fittings',    'Initial Sheet',      'Main deity sponsorship (confirm if separate from existing Shivling)'],
  ['seva37', 'Nandi',                                    100000, 1,  'Sacred Idols & Fittings',    'Confirm Qty/Unit',   'Rs 1L per 24 Dec committee sheet (was Rs 51k); Trishul bracketed with Nandi - confirm separate vs combined'],
  ['seva38', 'Trishul',                                   51000, 1,  'Sacred Idols & Fittings',    'Confirm Qty/Unit',   'Bracketed with Nandi on sheet - confirm separate (Rs 51k ea) vs combined'],
  ['seva8',  'Temple Bell (Ghanta)',                      51000, 1,  'Sacred Idols & Fittings',    'Initial Sheet',      'Main temple bell'],
  ['seva39', 'Pooja Utensils',                            51000, 1,  'Sacred Idols & Fittings',    'Initial Sheet',      'Brass/copper daily pooja utensils set'],
  // Utilities & Infrastructure
  ['seva20', 'Wiring',                                    51000, 1,  'Utilities & Infrastructure', 'Placeholder (Rs 51k)', 'Was TBD - placeholder Rs 51k; confirm against electrical quote'],
  ['seva21', 'Plumbing',                                  51000, 1,  'Utilities & Infrastructure', 'Placeholder (Rs 51k)', 'Was TBD - placeholder Rs 51k; confirm against plumbing quote'],
  ['seva22', 'Lighting',                                  51000, 1,  'Utilities & Infrastructure', 'Placeholder (Rs 51k)', 'Was TBD - placeholder Rs 51k; confirm interior & facade lighting scope'],
  ['seva23', 'Donation Box',                              51000, 1,  'Utilities & Infrastructure', 'Placeholder (Rs 51k)', 'Was TBD - placeholder Rs 51k; confirm hundi/box spec & lock'],
  ['seva24', 'Water System',                              51000, 1,  'Utilities & Infrastructure', 'Placeholder (Rs 51k)', 'Was TBD - placeholder Rs 51k; confirm water line/abhishek drainage'],
  ['seva25', 'Material',                                  51000, 1,  'Utilities & Infrastructure', 'Placeholder (Rs 51k)', 'Was TBD - placeholder Rs 51k; misc construction materials'],
  // Pooja & Events
  ['seva26', 'Pooja (Days 1-5) - Yajman (Top 30)',       51000, 30, 'Pooja & Events',             'Placeholder (Rs 51k)', '30 Yajman slots @ Rs 51k placeholder = Rs 15.30L (confirm rate & total slots)'],
  ['seva27', 'Materials - Pooja Samagri',                 50000, 1,  'Pooja & Events',             'Initial Sheet',      'Samagri items for 5-day pooja; check if extra materials needed'],
  ['seva28', 'Bhandara',                                 150000, 1,  'Pooja & Events',             'Initial Sheet',      'Prasad / community meal; partial sponsorships possible'],
  ['seva29', 'Flower Decoration',                        151000, 1,  'Pooja & Events',             'Initial Sheet',      'Temple & venue floral decoration for 5-day inauguration'],
  ['seva30', 'Hawan',                                     50000, 1,  'Pooja & Events',             'Initial Sheet',      'Hawan samagri & setup'],
].map(([id, name, amount, slots, cat, status, note]) => ({ id, name, amount, slots, cat, status, note, bookings: [] }));
// Prana Pratishtha Mahotsav sevas (kept for backward compat; main list now includes event items above)
const EVENT_SEVAS = [];
// Idols/murtis - sponsorship status tracked separately (some already sponsored)
// Note: open murti sponsorship items are listed in DEFAULT_SEVAS per the committee tracker to avoid double-counting.
const DEFAULT_IDOLS = [
  ['Narmadeshwar Shivling',        'Shri Murali ji', 0,      'Main Shivling (sponsored)'],
  ['Ganesh Ji',                    'Shri Deepak ji', 0,      'Murti (sponsored)'],
].map(([name, sponsor, amount, note], i) => ({ id: 'idol' + i, name, sponsor, amount, note }));
const FILMS = {
  short: { label: '1-minute film', en: 'film-1min-en.mp4', hi: 'film-1min-hi.mp4', poster: 'poster-1min-v2.jpg',
    chapters: [[0, 'Om Namah Shivaya'], [5, 'DLF Woodland Heights'], [10, 'Our festivals'], [15, 'Bhoomi pujan'], [20, 'Foundation 100% complete'], [25, 'Rajasthan pink sandstone'], [30, 'Prana Pratishtha'], [35, 'Where we stand'], [40, 'Families coming forward'], [45, 'Choose your offering'], [50, 'Sponsor a seva'], [55, 'Scan & give']] },
  full: { label: 'Full film (~7 min)', en: 'film-full-en.mp4', hi: 'film-full-hi.mp4', poster: 'poster-full.jpg', hiScale: 443.2 / 433.5,
    chapters: [[0, '3,000+ residents. One heart.'], [30, 'Where there is no temple, there is no dharma'], [60, 'The divine vision'], [90, 'Every festival, one family'], [150, 'Standing proud, together'], [180, 'Cultural nights'], [210, 'Our vision'], [240, 'What we are building'], [270, 'Road to Prana Pratishtha'], [300, 'Every contribution is a seva'], [330, 'Our volunteers'], [360, 'How we honour donors'], [390, 'Tan · Man · Dhan — join the Temple Committee']] },
};
const VID = 'assets/video/';
// First 3 days of the door-to-door drive (from the drive update). Dates assumed; replace with per-flat entries when available.
const SEED_DONATIONS = [
  ['seed-d1', '2026-11-22', 'Day 1 drive — consolidated', 10000, ''], ['seed-d2', '2026-11-23', 'Day 2 drive — consolidated', 8100, ''],
  ['seed-d3', '2026-11-24', 'Day 3 drive — consolidated', 24206, '9 flats'],
  ['seed-d5', '2026-11-25', 'Cash collected 21–25 Nov — consolidated', 10100, '', 'Various towers', 'Cash', 'Mr. Ram', '2026-11-21'],
  ['seed-d6', '2026-11-25', 'UPI payments 25 Nov — consolidated', 10004, '6 payments', 'Various towers'],
  ['seed-d7', '2026-11-26', 'UPI payments 26 Nov — consolidated', 2100, '1 payment', 'Various towers'],
  ['seed-d8', '2026-11-26', 'Sonali Ji (D-114), cash balance', 4000, '', 'Tower D', 'Cash', 'Mr. Ram'],
].map(([id, date, donor, amount, n, tower = 'Tower A & B', mode = 'UPI', cashWith = '', dateFrom = '']) => ({ id, created: 1, ...(dateFrom ? { dateFrom } : {}), households: parseInt(n) || 0, date, donor, phone: '', tower, cashWith, flat: n || '—', amount, status: 'Full', mode, ref: '', collectedBy: 'Seva team', notes: 'Consolidated day total from the drive update — replace with per-flat entries', receiptIds: [], consolidated: true }));
// Receipt-book families who promised to pay after the 30 Nov salary day: [receipt no, name, tower, flat, amount (0 = not given), paid so far, note]
const FOLLOWUPS = [["052","Mr. Harish Shankar","Tower L","123",0,0,""],["053","Neha","Tower L","112",0,0,""],["057","Mr. Amit","Tower L","091",0,0,""],["058","Mr. Sabareesan","Tower L","092",0,0,""],["059","Ayantisen","Tower L","084",0,0,""],["063","Mr. Kapil Shukla","Shops / other","—",0,0,""],["064","Mr. Vishwajit Ji","Tower L","032",0,0,""],["065","Mr. Pawan Ji","Tower L","024",0,0,""],["066","Gali Lenin Babu","Tower L","023",0,0,""],["068","Mr. Vijay Nadawade","Tower A","054",0,0,""],["072","Mr. Prithviraja","Tower A","021",0,0,""],["074","Subiksha","Tower A","012",0,0,""],["075","Shyamala","Tower A","611",0,0,""],["076","Amarjeet Singh","Tower E","911",0,0,""],["078","Nilesh Prasad","Tower C","121",0,0,""],["079","Naresh Ji","Tower C","093",0,0,""],["082","Mr. Kethan","Tower C","073",0,0,""],["083","Mr. Alok","Tower C","072",0,1000,"part"],["084","Arvind Ji","Tower C","062",0,0,""],["086","Mr. Balabhau","Tower C","052",0,0,""],["090","Mr. Basavaraj","Tower D","121",0,0,""],["092","Mr. Kowsik","Tower D","124",0,0,""],["093","Mr. Vasu","Tower D","—",0,0,""],["096","Mr. Shrikant","Tower D","101",0,0,""],["097","Shilpa","Tower D","104",0,0,""],["098","K Bujjiba","Tower D","105",0,0,""],["100","Anil Ji","Tower D","081",0,0,""],["203","Anurag Srivastava","Tower D","064",0,0,""],["209","Ajay Kumar Das","Tower S","051",5000,0,""],["211","Anishka Dubey","Tower S","011",0,0,""],["214","Mr. Sanjay Ji","Tower B","623",0,0,""],["215","Palu Ji","Tower B","822",0,0,""],["216","Mr. Tapas","Tower B","026",10000,0,""],["217","Prabhakar Pawar","Tower B","025",0,0,""],["218","Mr. Vijay","Tower B","046",0,0,""],["219","Mr. Gokul Raj","Tower B","041",0,0,""],["220","Mr. Ritabrata","Tower B","044",0,0,""],["222","Mr. Satish","Tower B","066",0,0,""],["223","Jayesh","Tower B","071",0,0,""],["224","Venketesh","Tower B","095",15000,0,"written"],["226","Elakkial","Tower B","091",0,0,""],["227","Lavanya","Tower J","062",0,0,""],["229","Ashlesha","Tower B","115",500,0,"written"],["231","Mr. Uddit Dutta","Tower B","012",0,0,""],["232","Ashwini Deshpande","Tower B","122",5100,0,""],["233","Bishvajeet Ji","Tower B","121",0,0,""],["236","Ashok Ji","Tower C","025",0,0,""],["237","Mr. Vairaagi","Tower A","012",0,0,""],["238","SRS Enterprises","Shops / other","—",5100,0,""],["239","Mr. Shivakumar","Shops / other","—",0,0,""],["240","Mr. Mahaveer","Shops / other","—",0,0,""],["241","Mr. Santosh Ji (Milk)","Shops / other","—",0,0,""],["242","Elegence Family Saloon","Shops / other","—",0,0,""],["243","Mr. Siva Ji","Tower A","041",402,0,""],["245","Mr. Ravi Keskar","Tower A","102",0,0,""],["246","Shanmugam","Tower A","091",0,0,""],["247","Mr. Yashwanth","Tower A","084",0,0,""],["248","Mr. Kirthy Kumar","Tower C","672",0,0,""],["002","Praveen","Tower C","000",0,0,""],["151","Ishita Das","Tower D","082",0,0,""],["155","Swapnil Sagar Ji","Tower C","083",0,0,""],["156","Rameshkumar","Tower C","081",0,0,""],["157","Sabindra Patel","Tower C","071",0,0,""],["159","Tamilselvan","Tower D","084",0,0,""],["160","Surekha Ji","Tower D","074",0,0,""],["161","(name not written)","Tower D","073",0,501,"part"],["162","Jay Krishna","Tower D","061",0,0,""]];
const SEED_PLEDGES = FOLLOWUPS.map(([no, donor, tower, flat, amount, paid, note]) => ({ id: 'fu-' + no, created: 1, donor, phone: '', tower, flat, amount, paid, open: !amount, mode: 'UPI', dueDate: '2026-11-30', reminderDate: '2026-11-30', status: 'Pending',
  notes: `Receipt ${no} · ${note === 'part' ? `paid ₹${paid.toLocaleString("en-IN")} so far, balance promised after 30 Nov` : note === 'written' ? 'amount written on receipt, not yet received' : 'promised after the 30 Nov salary day'}${amount ? '' : ' · amount not given'} · phone in the private ledger`, fromReceipt: true })).concat([
  // 2 Dec 2026: a devotee committed ₹1,50,000 as Gupt Daan for the Temple Ghanta + Nandi Ji, to come in Dec and Jan (by 10 Jan). Never show the name.
  { id: 'gupt-150k', created: 1, donor: 'Gupt Daan 🙏', phone: '', tower: 'Gupt Daan', flat: '—', amount: 150000, paid: 0, open: false, mode: 'UPI', dueDate: '2027-01-10', reminderDate: '2026-12-20', status: 'Pending',
    notes: 'Temple Ghanta + Nandi Ji sponsorship, committed as Gupt Daan · due in Dec and Jan, by 10 Jan', gupt: true },
]);
const pBal = p => p.open ? 0 : p.amount - (p.paid || 0);
const LETTER_TOWERS = [...'ABCDEFGHJKLMNOPQRSTUV'].map(c => `Tower ${c}`); // 21 towers, there is no Tower I

function defaultPolls() {
  const mk = (question, audience, opts, reminderTpl) => ({
    id: uid(), question, audience, created: Date.now(), closed: false, reminderTpl,
    options: opts.map(text => ({ id: uid(), text })), votes: [],
  });
  return [
    mk('When is the best time for our team to visit you?', 'Residents',
      ['Saturday morning', 'Saturday evening', 'Sunday morning', 'Sunday evening', 'Weekday evening (7–9 PM)'],
      'Jai Shri Ram 🙏 {name} ji, thank you for choosing "{option}". Our temple seva team will visit you then to share the progress of the {temple}. 🛕'),
    mk('Would you like to contribute to the temple fund?', 'Residents',
      ['Yes – will pay now', 'Yes – pledge for later', 'Need more information', 'Not now'],
      'Jai Shri Ram 🙏 {name} ji, following up on your response "{option}" for the {temple}. Progress so far: {achieved} of {target} ({pct}%). Prana Pratishtha: {deadline}. UPI: {upi}. Thank you!'),
    mk('Which drive slot can you join this week?', 'Volunteers',
      ['Weekday evening', 'Saturday', 'Sunday', 'All of these'],
      '🙏 {name} ji, reminder: you chose "{option}" to join the temple collection drive. Please check today\'s drive plan in the group. Thank you for your seva!'),
  ];
}

function defaults() {
  return {
    settings: { ...REAL_SETTINGS, minVols: 3, coordName: '', coordPhone: '', videoUrl: '', scriptEn: '', scriptHi: '' },
    donations: SEED_DONATIONS.map(d => ({ ...d })), pledges: SEED_PLEDGES.map(p => ({ ...p })), volunteers: [], drives: [], polls: defaultPolls(),
    weekPlans: {}, dayProofs: [], presentation: { photos: [], videoFileId: null },
    sevas: DEFAULT_SEVAS.map(s => ({ ...s, bookings: s.id === 'seva8' ? [{ id: 'b-gupt-ghanta', name: 'Gupt Daan 🙏', tower: '', flat: '', pledgeId: 'gupt-150k' }] : [] })), idols: DEFAULT_IDOLS.map(x => ({ ...x })),
    coverage: { ...VISITED_DONE, ...VISITED_PART }, meta: { version: 19 },
  };
}
// Real figures from the fundraising deck / all-in-one brief: ₹10.50 L achieved incl. the first 3 days (₹42,306).
const REAL_SETTINGS = {
  society: 'DLF Woodland Heights', temple: 'Narmadeshwar Mahadev Temple', target: 3700000, opening: 1050000 - 42306,
  deadline: '2027-01-15', minDonation: 5101, homes: 984, foundationPct: 100, builtPct: 28, towers: LETTER_TOWERS,
  upi: 'Vyapar.169022715523@hdfcbank', upiQr: 'upi://pay?pa=Vyapar.169022715523@hdfcbank&pn=Default&mc=8999&tr=STQU169022715523&cu=INR',
  auditName: 'Mr. Ram', auditPhone: '9008225906', address: 'Temple site beside Towers L–T, DLF Woodland Heights, Bommasandra–Jigani Link Rd, Bengaluru',
  mapQuery: 'DLF Woodland Heights, Jigani, Bengaluru', reminderTpl: DEFAULT_REMINDER, thanksTpl: DEFAULT_THANKS,
};
/* One-time upgrade of data saved by the first version of the app. */
function migrate(s) {
  if ((s.meta?.version || 1) >= 2) return s;
  const oldTowers = Array.from({ length: 19 }, (_, i) => `Tower ${i + 1}`);
  const usedOld = (s.settings.towers || oldTowers).join() === oldTowers.join();
  const keep = { minVols: s.settings.minVols, coordName: s.settings.coordName, coordPhone: s.settings.coordPhone, videoUrl: s.settings.videoUrl };
  s.settings = { ...s.settings, ...REAL_SETTINGS, ...keep, scriptEn: '', scriptHi: '' };
  if (usedOld) {
    const map = t => { const i = oldTowers.indexOf(t); return i >= 0 ? LETTER_TOWERS[i] : t; };
    [...s.donations, ...s.pledges, ...s.volunteers].forEach(r => { if (r.tower) r.tower = map(r.tower); if (r.towers) r.towers = r.towers.map(map); });
    s.drives.forEach(d => d.towers = (d.towers || []).map(map));
    Object.values(s.weekPlans || {}).forEach(w => { if (w.towers) w.towers = w.towers.map(map); });
  }
  SEED_DONATIONS.forEach(d => { if (!s.donations.some(x => x.id === d.id)) s.donations.push({ ...d }); });
  SEED_PLEDGES.forEach(p => { if (!s.pledges.some(x => x.id === p.id)) s.pledges.push({ ...p }); });
  s.sevas ||= DEFAULT_SEVAS.map(x => ({ ...x, bookings: x.id === 'seva8' ? [{ id: 'b-gupt-ghanta', name: 'Gupt Daan 🙏', tower: '', flat: '', pledgeId: 'gupt-150k' }] : [] }));
  s.idols ||= DEFAULT_IDOLS.map(x => ({ ...x }));
  s.coverage ||= { ...VISITED_DONE };
  s.meta = { version: 2 };
  return s;
}
/* v3: seva list, tiers and deity sevas as shown in the 22 Nov film. Keeps any bookings already made. */
function migrate3(s) {
  if ((s.meta?.version || 1) >= 3) return s;
  const old = s.sevas || [];
  const nandiOld = old.find(x => x.id === 'seva4');
  s.sevas = DEFAULT_SEVAS.map(d => { const o = old.find(x => x.id === d.id); return o ? { ...d, bookings: o.bookings || [], slots: Math.max(d.slots, (o.bookings || []).length) } : { ...d, bookings: [] }; });
  old.filter(o => !DEFAULT_SEVAS.some(d => d.id === o.id) && o.id !== 'seva4').forEach(o => s.sevas.push(o));
  if (nandiOld?.bookings?.length) s.sevas.push(nandiOld);
  const oi = s.idols || [];
  s.idols = DEFAULT_IDOLS.map(d => { const o = oi.find(x => x.name === d.name || (d.name === 'Lord Murugan (Kartikeya)' && /^Kartik/.test(x.name))); return { ...d, sponsor: o?.sponsor || d.sponsor }; });
  s.meta = { version: 3 };
  return s;
}
function migrate4(s) {
  if ((s.meta?.version || 1) >= 4) return s;
  const h = (s.idols || []).find(x => x.name === 'Hanuman Ji');
  if (h && h.sponsor) h.sponsor = 'Gupt Daan 🙏';
  s.meta = { version: 4 };
  return s;
}
function migrate5(s) {
  if ((s.meta?.version || 1) >= 5) return s;
  const n = (s.idols || []).find(x => x.name === 'Nandi Ji');
  if (n && !n.sponsor) n.sponsor = 'Gupt Daan 🙏';
  s.meta = { version: 5 };
  return s;
}
/* v6: real tower list A–V without I (was A–S). Keeps custom towers and any tower already used in records. */
function migrate6(s) {
  if ((s.meta?.version || 1) >= 6) return s;
  const st = s.settings ||= {}, old = st.towers || [];
  const used = new Set([...(s.donations || []), ...(s.pledges || []), ...(s.volunteers || [])].map(x => x.tower));
  const extra = old.filter(t => !LETTER_TOWERS.includes(t) && (t !== 'Tower I' || used.has(t)));
  if (old.length) st.towers = [...LETTER_TOWERS, ...extra];
  s.meta = { version: 6 };
  return s;
}
/* v7: temple UPI moved to the HDFC SmartHub QR account. */
function migrate7(s) {
  if ((s.meta?.version || 1) >= 7) return s;
  const st = s.settings ||= {};
  if (!st.upi || st.upi === 'Vyapar.168003185609@hdfcbank') { st.upi = REAL_SETTINGS.upi; st.upiQr = REAL_SETTINGS.upiQr; }
  s.meta = { version: 7 };
  return s;
}
/* v8+: add any new published day totals (seed-d*) that this phone doesn't have yet. */
const SEED_VERSION = 29;
function migrateSeeds(s) {
  if ((s.meta?.version || 1) >= SEED_VERSION) return s;
  const have = new Set((s.donations || []).map(d => d.id));
  SEED_DONATIONS.forEach(d => { if (!have.has(d.id)) { s.donations.push({ ...d }); have.add(d.id); } });
  const pHave = new Set((s.pledges || []).map(p => p.id));
  SEED_PLEDGES.forEach(p => { if (!pHave.has(p.id)) { s.pledges.push({ ...p }); pHave.add(p.id); } });
  const v = s.meta?.version || 1;
  if (v < 13) {
    s.coverage = { ...VISITED_DONE, ...VISITED_PART };
    (s.volunteers || []).forEach(vl => { const m = (vl.availText||'').match(/(\d+)\s*%/); if (m) { s.coverage[vl.tower] = Math.max(s.coverage[vl.tower] || 0, +m[1]); vl.availText = (vl.availText||'').replace(/\s*.\s*\d+%\s*visited/i, '').replace(/\s*\(\d+%\)\s*visited/i, '').trim(); } });
  }
  if (v < 14) (s.pledges || []).forEach(p => { const f = FOLLOWUPS.find(x => 'fu-' + x[0] === p.id); if (f && p.donor === '(name not written)') p.donor = f[1]; });
  if (v < 15) {
    if (!(s.pledges || []).some(p => p.id === 'gupt-150k')) s.pledges.push({ ...SEED_PLEDGES.find(p => p.id === 'gupt-150k') });
    const gh = (s.sevas || []).find(x => x.id === 'seva8' || x.id === 'seva15');
    if (gh && !(gh.bookings || []).some(b => b.id === 'b-gupt-ghanta')) gh.bookings.push({ id: 'b-gupt-ghanta', name: 'Gupt Daan', tower: '', flat: '', pledgeId: 'gupt-150k' });
  }
  if (v < 16) s.coverage = { ...(s.coverage || {}), ...VISITED_DONE, ...VISITED_PART };
  if (v < 11) s.coverage = { ...(s.coverage || {}), ...VISITED_DONE };
  if (v < 9) { s.drives = []; s.weekPlans = {}; s.volunteers = []; }
  if (v < 20 && s.settings) s.settings.deadline = REAL_SETTINGS.deadline;
  if (v < 21) {
    const CASH_PAID = new Set(['seed-d2', 'seed-d3', 'seed-d5']);
    (s.donations || []).forEach(d => { if (d.mode === 'Cash' && !d.cashWith) d.cashWith = 'Mr. Ram'; if (d.mode === 'Cash') d.deposited = CASH_PAID.has(d.id) ? true : false; });
    (s.dayProofs || []).forEach(p => { if (p.deposited == null) p.deposited = false; });
  }
  // v29: refresh sponsorship catalog from DLF_WH_Temple_Sponsorship_Tracker.xlsx (23 Dec 2026)
  if (v < 29) {
    const old = s.sevas || [];
    const byId = new Map(old.map(x => [x.id, x]));
    const rebuilt = DEFAULT_SEVAS.map(d => {
      const o = byId.get(d.id);
      return { ...d, bookings: o?.bookings || [], hidden: false };
    });
    old.forEach(o => { if (!rebuilt.some(x => x.id === o.id) && (o.bookings || []).length) rebuilt.push({ ...o, hidden: true }); });
    s.sevas = rebuilt;
    const oi = s.idols || [];
    s.idols = DEFAULT_IDOLS.map(d => {
      const o = oi.find(x => x.name === d.name || (d.name === 'Lord Murugan (Kartikeya)' && /^Kartik/.test(x.name)) || (d.name === 'Lord Hanuman' && x.name === 'Hanuman Ji') || (d.name === 'Nandi Ji' && x.name === 'Nandi Ji'));
      return { ...d, sponsor: o?.sponsor || d.sponsor || '' };
    });
    oi.forEach(o => { if (o.sponsor && !s.idols.some(x => x.name === o.name)) s.idols.push(o); });
    if (s.settings) s.settings.target = 3700000; // Rs 37,00,000 per tracker (excl Large Pillars qty TBD)
  }
  s.meta = { version: SEED_VERSION };
  return s;
}

function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) { const s = merge(JSON.parse(raw)); localStorage.setItem(KEY, JSON.stringify(s)); return s; } } catch (e) { console.warn(e); }
  return defaults();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ ...S, donations: S.donations.filter(d => !d.online) })); }
  catch (e) { toast('⚠ Could not save — browser storage is full or blocked.'); }
}
let S = load();

/* ---------- Online submissions (shared Google Sheet) ---------- */
const ONL_KEY = 'templeFundDrive.online', ADMIN_PW = 'templeFundDrive.key';
const ONL = { items: null, loading: false, err: '', busy: {} };
async function api(body) {
  const r = await fetch(ONLINE_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
  const j = await r.json(); if (!j.ok) throw new Error(j.error || 'failed'); return j;
}
const adminPw = () => { try { return localStorage.getItem(ADMIN_PW) || ''; } catch { return ''; } };
// Accepted online submissions appear in every phone's totals as day totals (no names), never saved locally.
function applyOnline(sum) {
  S.donations = S.donations.filter(d => !d.online);
  (sum?.days || []).forEach(x => S.donations.push({ id: `online-${x.date}-${x.mode}-${x.cashWith || ''}`, online: true, consolidated: true, created: 1, date: x.date, households: x.count,
    donor: `Google Sheet — ${x.count} entr${x.count === 1 ? 'y' : 'ies'}`, phone: '', tower: 'Google Sheet', flat: '—', amount: x.amount, status: 'Full',
    mode: x.mode, cashWith: x.mode === 'Cash' ? (x.cashWith || 'Not recorded (Google Sheet)') : '', ref: '', collectedBy: 'Resident form', notes: 'Day total from the Google Sheet (Collections + accepted resident forms)', receiptIds: [] }));
}
try { applyOnline(JSON.parse(localStorage.getItem(ONL_KEY) || 'null')); } catch {}
function loadOnline() {
  if (!ONLINE_URL) return;
  api({ action: 'summary' }).then(j => { try { localStorage.setItem(ONL_KEY, JSON.stringify(j)); } catch {} applyOnline(j); if (!document.querySelector('dialog[open]')) render(); }).catch(() => {});
}
function loadOnlineList(force) {
  if (!ONLINE_URL || !ADMIN || (ONL.loading) || (ONL.items && !force)) return;
  if (!adminPw()) { ONL.err = 'login'; return; }
  ONL.loading = true;
  api({ action: 'list', key: adminPw() }).then(j => { ONL.items = j.items; ONL.coll = j.collections || []; applySheetPledges(j.pledges || []); ONL.err = ''; ONL.at = Date.now(); }).catch(e => { ONL.err = e.message === 'auth' ? 'login' : 'net'; })
    .finally(() => { ONL.loading = false; if ((tab === 'collections' || tab === 'pledges') && !document.querySelector('dialog[open]')) render(); else renderHeader(); });
}
// Pledges live in the Google Sheet (with mobile numbers). The sheet wins; this phone keeps a copy for offline use.
const sheetOn = () => !!(ONLINE_URL && ADMIN && adminPw());
function applySheetPledges(rows) {
  if (!rows.length) return;
  rows.forEach(r => {
    const p = S.pledges.find(x => x.id === r.id), open = !(r.amount > 0);
    const v = { donor: r.donor, tower: r.tower, flat: r.flat, phone: r.phone, amount: open ? (p?.open === false ? p.amount : 0) : r.amount, open: open && r.status !== 'Fulfilled', paid: r.paid,
      status: r.status, dueDate: r.dueDate, reminderDate: r.reminderDate, lastReminded: r.lastReminded || undefined, remindCount: r.remindCount || undefined, notes: r.notes, receiptNo: r.receiptNo, fromSheet: true };
    if (p) Object.assign(p, v); else S.pledges.push({ id: r.id, created: Date.now(), mode: 'UPI', ...v });
  });
  save();
}
function syncPledge(p) {
  if (!sheetOn() || !p) return;
  const { id, receiptNo, donor, tower, flat, phone, amount, open, paid, status, dueDate, reminderDate, lastReminded, remindCount, notes } = p;
  api({ action: 'pledge', key: adminPw(), p: { id, receiptNo, donor, tower, flat, phone, amount, open, paid, status, dueDate, reminderDate, lastReminded, remindCount, notes } })
    .catch(() => toast('⚠ Saved on this phone, but the Google Sheet could not be updated. Tap ↻ Refresh later.'));
}
function sheetCollections() {
  if (!sheetOn()) return '';
  const rows = (ONL.coll || []).slice(-15).reverse();
  return `<section class="card"><div class="card-h"><h2>📗 Google Sheet — latest collections</h2><span class="muted small">${ONL.at ? 'Updated ' + new Date(ONL.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : ''} · edit or add rows in the sheet, the website follows</span></div>
    ${rows.length ? `<div class="table-wrap"><table class="rtable"><thead><tr><th>Date</th><th>Donor</th><th>Tower / Flat</th><th class="r">Amount</th><th>Mode</th><th>By</th></tr></thead><tbody>${rows.map(r => `<tr>
      <td data-label="Date">${fmtD(r.date)}</td><td data-label="Donor"><b>${esc(r.donor || '—')}</b>${r.note ? `<div class="small muted">${esc(r.note)}</div>` : ''}</td><td data-label="Tower / Flat">${esc(r.tower)} ${esc(r.flat)}</td>
      <td class="r" data-label="Amount"><b>${inr(r.amount)}</b></td><td data-label="Mode">${modeBadge(r.mode)}${r.cashWith ? ` <span class="small muted">with ${esc(r.cashWith)}</span>` : ''}</td><td data-label="By" class="small">${esc(r.by)}${r.files.length ? ` · ${r.files.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">📎${i + 1}</a>`).join(' ')}` : ''}</td></tr>`).join('')}</tbody></table></div>`
      : empty('No collections in the sheet yet. New collections you add here go straight into it.')}</section>`;
}
/* Reference files in Google Drive (admin): every screenshot, receipt-book page, visit sheet and register, searchable and matched to date / amount / flat */
const REF_FOLDERS = ['UPI screenshots', 'Receipt book pages', 'Visit & call sheets', 'Registers & reports', 'Collections', 'Resident forms', 'Ledger exports', 'Other'];
const FILES = { list: null, loading: false, err: '', q: '', folder: '' };
function loadFiles(force) {
  if (!sheetOn() || FILES.loading || (FILES.list && !force)) return;
  FILES.loading = true;
  api({ action: 'files', key: adminPw() }).then(j => { FILES.list = j.files || []; FILES.err = ''; })
    .catch(e => { FILES.err = e.message === 'unknown action' ? 'update' : 'net'; })
    .finally(() => { FILES.loading = false; if ((tab === 'ledger' || tab === 'collections') && !document.querySelector('dialog[open]')) render(); });
}
function filesList() {
  const q = FILES.q.trim().toLowerCase(), list = (FILES.list || []).filter(f => (!FILES.folder || f.folder === FILES.folder)
    && (!q || [f.name, f.donor, f.flat, f.date, String(f.amount || ''), f.linked].join(' ').toLowerCase().includes(q))).slice().reverse();
  if (!list.length) return empty(FILES.list && FILES.list.length ? 'No files match.' : 'No files yet. Tap Upload files to add screenshots, receipt pages or visit sheets.');
  return `<p class="small muted" style="margin:0 0 8px">${list.length} file${list.length === 1 ? '' : 's'}</p><div class="table-wrap"><table class="rtable"><thead><tr><th>File</th><th>Folder</th><th>Date</th><th class="r">Amount</th><th>Donor / flat</th></tr></thead><tbody>
    ${list.slice(0, 300).map(f => `<tr><td data-label="File"><a href="${esc(f.link)}" target="_blank" rel="noopener">📎 ${esc(f.name)}</a>${f.linked ? `<div class="small muted">${esc(f.linked)}</div>` : ''}</td>
      <td data-label="Folder" class="small">${esc(f.folder)}</td><td data-label="Date">${f.date ? fmtD(f.date) : '—'}</td><td class="r" data-label="Amount">${f.amount ? inr(f.amount) : '—'}</td>
      <td data-label="Donor / flat" class="small">${esc(f.donor || '')}${f.flat ? ` · ${esc(f.flat)}` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}
function filesSection() {
  if (!ONLINE_URL || !ADMIN) return '';
  if (!adminPw()) return `<section class="card"><div class="card-h"><h2>🗂 Reference files (Google Drive)</h2></div>${empty('Log in again with the committee password to see the files. <button class="btn sm" data-act="adminLogin">Log in</button>')}</section>`;
  loadFiles();
  return `<section class="card"><div class="card-h"><h2>🗂 Reference files (Google Drive)</h2>
      <div class="row-actions"><button class="btn sm primary" data-act="uploadRef">⬆ Upload files</button><button class="btn sm" data-act="reloadFiles">↻</button></div></div>
    <p class="hint">Private: stored in the committee's Google Drive, never on the public website. Search by name, flat, date or amount to match a payment with its screenshot or receipt page.</p>
    ${FILES.err === 'update' ? `<div class="callout warn">Update the Apps Script (Deploy › Manage deployments › Edit › New version) to turn on file storage.</div>` : FILES.err === 'net' ? `<div class="callout warn">Could not reach Google Drive. Tap ↻ to try again.</div>` : ''}
    <div class="filters" style="grid-template-columns:2fr 1fr">
      <input type="search" placeholder="Search: name, flat (L-121), date (2026-11-25), amount" data-files="q" value="${esc(FILES.q)}" aria-label="Search files">
      <select data-files="folder" aria-label="Folder"><option value="">All folders</option>${REF_FOLDERS.map(f => `<option ${FILES.folder === f ? 'selected' : ''}>${f}</option>`).join('')}</select>
    </div>
    <div id="files-list">${FILES.list ? filesList() : empty('Loading files…')}</div></section>`;
}
/* ---------- Payment screenshots: browse, see the not-mapped gap, map each one to a receipt / pledge / donor ---------- */
const IMG = {}, IMGQ = new Set();
const shots = () => (FILES.list || []).filter(f => f.status === 'Mapped' || f.status === 'Not mapped');
function shotImg(id, el) {
  if (IMG[id]) { el.innerHTML = `<img src="${IMG[id]}" alt="Payment screenshot">`; return; }
  if (IMGQ.has(id)) return; IMGQ.add(id);
  api({ action: 'file', key: adminPw(), id }).then(j => {
    const bin = atob(j.data), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    IMG[id] = URL.createObjectURL(new Blob([u8], { type: j.type || 'image/jpeg' }));
    document.querySelectorAll(`[data-shot="${CSS.escape(id)}"]`).forEach(e => e.innerHTML = `<img src="${IMG[id]}" alt="Payment screenshot">`);
  }).catch(() => { document.querySelectorAll(`[data-shot="${CSS.escape(id)}"]`).forEach(e => e.innerHTML = '<span class="small muted">Could not load</span>'); })
    .finally(() => IMGQ.delete(id));
}
function hydrateShots(root = document) {
  const els = [...root.querySelectorAll('[data-shot]')];
  if (!('IntersectionObserver' in window)) return els.forEach(e => shotImg(e.dataset.shot, e));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); shotImg(e.target.dataset.shot, e.target); } }), { rootMargin: '200px' });
  els.forEach(e => IMG[e.dataset.shot] ? shotImg(e.dataset.shot, e) : io.observe(e));
}
function shotsSection() {
  if (!sheetOn()) return '';
  loadFiles();
  const all = shots(), nm = all.filter(f => f.status === 'Not mapped'), f = UI.shotF ?? 'Not mapped';
  const list = all.filter(x => !f || x.status === f).slice().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const head = `<div class="card-h"><h2>🧾 Payment screenshots</h2><div class="row-actions"><button class="btn sm primary" data-act="uploadShot">⬆ Add screenshot</button><button class="btn sm" data-act="reloadFiles">↻</button></div></div>`;
  if (FILES.err === 'update') return `<section class="card">${head}<div class="callout warn">Update the Apps Script (Deploy › Manage deployments › Edit › New version) to turn on screenshots.</div></section>`;
  if (!FILES.list) return `<section class="card">${head}${empty('Loading screenshots…')}</section>`;
  return `<section class="card">${head}
    <section class="kpis" style="margin:0 0 12px">
      ${kpi('Screenshots', all.length, inr(sum(all.map(x => x.amount))) + ' collected')}
      ${kpi('Not mapped', nm.length, inr(sum(nm.map(x => x.amount))) + ' · name / receipt unknown', nm.length ? 'warn' : 'good')}
      ${kpi('Mapped', all.length - nm.length, inr(sum(all.filter(x => x.status === 'Mapped').map(x => x.amount))), 'good')}
    </section>
    <p class="hint">The money is already in the total. Mapping links each screenshot to its receipt, pledge or family, so the ledger matches and nothing is counted twice.</p>
    <div class="seg" style="margin:6px 0 12px">${[['Not mapped', 'Not mapped'], ['Mapped', 'Mapped'], ['', 'All']].map(([v, l]) => `<label><input type="radio" name="shotf" value="${v}" data-shotf ${f === v ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    ${list.length ? `<div class="shot-grid">${list.map(x => `<article class="shot-card ${x.status === 'Mapped' ? 'mapped' : ''}">
      <button type="button" class="shot-img" data-act="mapShot" data-id="${esc(x.id)}" aria-label="Open screenshot"><span data-shot="${esc(x.id)}"><span class="small muted">Loading…</span></span></button>
      <div class="shot-body"><div class="shot-amt">${inr(x.amount)}</div>
        <div class="small muted">${x.date ? fmtD(x.date) : '—'}${x.time ? ' · ' + esc(x.time) : ''}</div>
        <div class="small">${x.status === 'Mapped' ? `✅ <b>${esc(x.mappedName || x.mappedTo)}</b>${x.mappedFlat ? ' · ' + esc(x.mappedFlat) : ''}${x.mappedTo && x.mappedName ? `<div class="muted">${esc(x.mappedTo)}</div>` : ''}`
          : `<span class="badge warn">Not mapped</span> ${x.payer ? `<span class="muted">shows “${esc(x.payer)}”</span>` : '<span class="muted">no name shown</span>'}`}</div>
        <button class="btn sm ${x.status === 'Mapped' ? 'ghost' : 'primary'}" data-act="mapShot" data-id="${esc(x.id)}">${x.status === 'Mapped' ? 'Change' : 'Map'}</button></div></article>`).join('')}</div>`
      : empty(f === 'Not mapped' ? 'Every screenshot is mapped 🙏' : 'No screenshots yet.')}</section>`;
}
function shotCandidates(x) {
  const L = LG.data && !LG.data.error ? LG.data : { receipts: [] }, used = new Set(shots().filter(s => s.status === 'Mapped' && s.id !== x.id).map(s => s.mappedTo));
  const dd = d => d ? Math.abs((parseD(d) - parseD(x.date || today())) / 864e5) : 99;
  const rec = L.receipts.filter(r => (r.paid || r.amount)).map(r => ({ key: 'Receipt ' + r.no, name: r.name, flat: r.flat, amount: r.paid || r.amount, date: r.date, what: `Receipt ${r.no} · ${r.status}` }));
  const pl = S.pledges.filter(p => p.status === 'Pending').map(p => ({ key: 'Pledge ' + p.id, name: p.donor, flat: `${(p.tower || '').replace('Tower ', '')}-${p.flat}`, amount: p.open ? 0 : pBal(p), date: p.dueDate, what: p.open ? 'Pledge · amount not given' : `Pledge · ${inr(pBal(p))} due` }));
  const all = [...rec, ...pl].filter(c => !used.has(c.key));
  const same = all.filter(c => c.amount === x.amount).sort((a, b) => dd(a.date) - dd(b.date));
  return { same, all };
}
function mapShotForm(id) {
  loadLedger();
  const x = shots().find(f => f.id === id); if (!x) return;
  const { same, all } = shotCandidates(x);
  const opt = c => `<option value="${esc(c.key)}|${esc(c.name)}|${esc(c.flat)}">${esc(c.name)} · ${esc(c.flat)} · ${c.amount ? inr(c.amount) : '—'} · ${esc(c.what)}</option>`;
  openModal(`<form class="form" data-form="mapShot">
    <input type="hidden" name="id" value="${esc(x.id)}">
    <h3>🧾 ${inr(x.amount)} · ${x.date ? fmtD(x.date) : ''}${x.time ? ' · ' + esc(x.time) : ''}</h3>
    <div class="shot-big"><span data-shot="${esc(x.id)}"><span class="small muted">Loading screenshot…</span></span></div>
    <p class="small muted" style="margin:6px 0 0">${x.payer ? `Name in the screenshot: <b>${esc(x.payer)}</b> · ` : 'No name in the screenshot · '}<a href="${esc(x.link)}" target="_blank" rel="noopener">Open in Google Drive</a></p>
    ${same.length ? `<div class="callout info"><b>Same amount (${inr(x.amount)}), not yet mapped:</b><div class="rem-list compact" style="margin-top:6px">${same.slice(0, 6).map(c => `<label class="rem" style="cursor:pointer"><span><input type="radio" name="pick" value="${esc(c.key)}|${esc(c.name)}|${esc(c.flat)}"> <b>${esc(c.name)}</b> · ${esc(c.flat)} <span class="muted small">· ${esc(c.what)}${c.date ? ' · ' + fmtD(c.date) : ''}</span></span></label>`).join('')}</div></div>` : ''}
    <label>Or choose any receipt / pledge<select name="sel"><option value="">—</option>${all.slice().sort((a, b) => a.flat.localeCompare(b.flat)).map(opt).join('')}</select></label>
    <div class="grid2"><label>Or type the name<input name="name" value="${esc(x.mappedName || x.payer || '')}" placeholder="e.g. Smita"></label><label>Tower / flat<input name="flat" value="${esc(x.mappedFlat || '')}" placeholder="e.g. C-073"></label></div>
    <div class="actions">${x.status === 'Mapped' ? `<button type="button" class="btn ghost" data-act="unmapShot" data-id="${esc(x.id)}">Mark not mapped</button>` : ''}<button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn primary">Save mapping</button></div></form>`, true);
  hydrateShots($('#modal-body'));
}
function uploadRefForm(preset = '') {
  resetPending([]);
  openModal(`<form class="form" data-form="uploadRef">
    <h3>⬆ Upload reference files</h3>
    <p class="hint">Screenshots, receipt-book pages, visit or call sheets, registers. Fill in what you know so each file can be matched later; leave the rest blank.</p>
    <div class="grid2">
      <label class="span2">Folder<select name="folder">${REF_FOLDERS.filter(f => f !== 'Collections' && f !== 'Resident forms').map(f => `<option ${f === preset ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
      <label>Time of payment<input name="time" type="time" placeholder="optional"></label>
      <label>Name shown in screenshot<input name="payer" placeholder="optional"></label>
      <label>Date<input name="date" type="date" value="${today()}"></label>
      <label>Amount (₹)<input name="amount" type="number" min="0" inputmode="numeric" placeholder="optional"></label>
      <label>Donor / description<input name="donor" placeholder="e.g. Tower C call sheet, or donor name"></label>
      <label>Tower / flat<input name="flat" placeholder="e.g. C-073"></label>
    </div>
    ${dropzone('Choose files (images or PDF)')}
    <div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn primary">Upload</button></div></form>`);
}
async function shrinkImage(f, max = 1400) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return f;
  try {
    const bmp = await createImageBitmap(f), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(b => res(b || f), 'image/jpeg', 0.82));
  } catch { return f; }
}
const toB64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b); });
async function fileHash(f) {   // fingerprint of the original screenshot, to stop the same one being sent twice
  try { const h = await crypto.subtle.digest('SHA-256', await f.arrayBuffer()); return [...new Uint8Array(h)].slice(0, 20).map(x => x.toString(16).padStart(2, '0')).join(''); } catch { return ''; }
}
async function sendSubmission(rec, files, extra = {}) {
  const enc = await Promise.all(files.slice(0, 3).map(async f => { const b = await shrinkImage(f); return { type: b.type || f.type || 'image/jpeg', data: await toB64(b) }; }));
  const { receiptIds, fileHashes, ...pub } = rec;
  await api({ action: 'submit', rec: pub, files: enc, origHashes: fileHashes || [], ...extra });
}
const SUBMIT_ERR = {
  'duplicate-ref': 'This UPI transaction number has already been submitted. If you paid again, enter the new transaction number.',
  'duplicate-file': 'This screenshot has already been submitted. Please attach the screenshot of this payment.',
  duplicate: 'You already sent this amount today, and the committee has it 🙏 No need to send it again.',
  rate: 'Too many submissions from this mobile number. Please try again in an hour, or WhatsApp Mr. Ram.',
  phone: 'Please enter a valid 10-digit Indian mobile number.',
  name: 'Please enter your name using letters only.',
  flat: 'Please choose your tower and enter your flat number (e.g. 082).',
  amount: 'Please enter the amount you paid (up to ₹5,00,000 online; for more, contact Mr. Ram).',
  file: 'The attachment must be a real screenshot or PDF under 5 MB.',
  screenshot: 'Please attach the payment screenshot 📎',
};
function onlineSection() {
  if (!ONLINE_URL) return `<section class="card"><div class="card-h"><h2>📲 Online submissions</h2></div>${empty('Not connected yet: residents\' "Submit my donation" forms stay on their own phones. Connect the shared Google Sheet to receive them here.')}</section>`;
  loadOnlineList();
  const head = `<div class="card-h"><h2>📲 Online submissions from residents</h2><button class="btn sm" data-act="reloadOnline">↻ Refresh</button></div>`;
  if (ONL.err === 'login') return `<section class="card">${head}${empty('Log in again with the committee password to load submissions. <button class="btn sm" data-act="adminLogin">Log in</button>')}</section>`;
  if (ONL.err === 'net') return `<section class="card">${head}${empty('Could not reach the shared sheet. Check the connection and tap Refresh.')}</section>`;
  if (!ONL.items) return `<section class="card">${head}${empty('Loading…')}</section>`;
  const nu = ONL.items.filter(x => x.status === 'New'), done = ONL.items.filter(x => x.status !== 'New').slice(-5).reverse();
  const card = x => `<div class="rem"><div><div class="who">${esc(x.donor)} · ${inr(x.amount)} ${x.status === 'New' ? '' : statusBadge(x.status === 'Added' ? 'Fulfilled' : 'Cancelled')}</div>
    <div class="meta">Paid ${fmtD(x.date)} · ${esc(x.tower)} ${esc(x.flat)} (${esc(x.occupancy || '—')}) · ${esc(x.mode)}${x.ref ? ' · ref ' + esc(x.ref) : ''} · ${esc(x.phone)}</div>
    ${x.files.length ? `<div class="chips">${x.files.map((u, i) => `<a class="chip" href="${esc(u)}" target="_blank" rel="noopener">📎 Screenshot ${i + 1}</a>`).join('')}</div>` : '<div class="small muted">No screenshot</div>'}</div>
    <div class="row-actions">${x.status === 'New' ? `<button class="btn sm primary" data-act="markOnline" data-id="${esc(x.id)}" data-st="Added" ${ONL.busy[x.id] ? 'disabled' : ''}>✅ Add to collections</button>
      <button class="btn sm ghost" data-act="markOnline" data-id="${esc(x.id)}" data-st="Rejected" ${ONL.busy[x.id] ? 'disabled' : ''}>Not received</button>`
      : `<button class="btn sm ghost" data-act="markOnline" data-id="${esc(x.id)}" data-st="New">Undo</button>`}</div></div>`;
  return `<section class="card">${head}
    <p class="hint">Check each one against the bank statement or the payment screenshot. <b>Add to collections</b> updates the website total on every phone within a minute. Duplicates of UPI screenshots already added from WhatsApp should be marked <b>Not received</b>.</p>
    ${nu.length ? `<div class="rem-list">${nu.map(card).join('')}</div>` : empty('No new submissions 🙏')}
    ${done.length ? `<h3 style="margin:14px 0 8px">Recently checked</h3><div class="rem-list compact">${done.map(card).join('')}</div>` : ''}</section>`;
}

/* IndexedDB for files (receipts, photos, video) */
const FileDB = (() => {
  let dbp;
  const db = () => dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('templeFundDriveFiles', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const tx = async (mode, fn) => {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction('files', mode); const req = fn(t.objectStore('files'));
      t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error);
    });
  };
  return {
    put: rec => tx('readwrite', s => s.put(rec)),
    get: id => tx('readonly', s => s.get(id)),
    del: id => tx('readwrite', s => s.delete(id)),
    all: () => tx('readonly', s => s.getAll()),
    clear: () => tx('readwrite', s => s.clear()),
  };
})();
const fileCache = new Map();
async function getFile(id) {
  if (fileCache.has(id)) return fileCache.get(id);
  let rec = null;
  try { rec = await FileDB.get(id); } catch (e) { console.warn(e); }
  const out = rec ? { id, name: rec.name, type: rec.type || '', url: URL.createObjectURL(rec.blob) } : null;
  fileCache.set(id, out); return out;
}
function delFiles(ids) { (ids || []).forEach(id => { FileDB.del(id).catch(() => {}); const c = fileCache.get(id); if (c) URL.revokeObjectURL(c.url); fileCache.delete(id); }); }

async function compressImage(file, max = 1600, q = 0.75) {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    return blob && blob.size < file.size ? blob : file;
  } catch { return file; }
}
async function storeFiles(files) {
  const ids = [];
  for (const f of files) {
    const blob = await compressImage(f);
    const id = uid();
    await FileDB.put({ id, name: f.name || 'file', type: blob.type || f.type, blob, created: Date.now() });
    ids.push(id);
  }
  return ids;
}
async function hydrate(root = document) {
  for (const el of $$('[data-file]:not([data-loaded])', root)) {
    el.dataset.loaded = '1';
    const f = await getFile(el.dataset.file);
    if (!f) { el.textContent = 'missing'; continue; }
    if (el.tagName === 'VIDEO') { el.src = f.url; continue; }
    el.innerHTML = f.type.startsWith('image/') ? `<img src="${f.url}" alt="${esc(f.name)}">` : `<span class="filechip">📄 ${esc(f.name)}</span>`;
  }
}

/* ---------- computations ---------- */
function totals() {
  const st = S.settings, t = today();
  const collected = sum(S.donations.map(d => d.amount));
  const achieved = (+st.opening || 0) + collected;
  const remaining = Math.max(0, (+st.target || 0) - achieved);
  const daysLeft = Math.max(0, diffDays(t, st.deadline));   // same count as the seva countdown
  const perDay = daysLeft ? remaining / daysLeft : remaining;
  const todays = dated().filter(d => d.date === t);
  const pend = S.pledges.filter(p => p.status === 'Pending');
  return {
    collected, achieved, remaining, daysLeft, perDay, pct: pctOf(achieved, st.target),
    todayAmt: sum(todays.map(d => d.amount)), todayCount: todays.length,
    pledgedPending: sum(pend.map(pBal)), pendingCount: pend.length, openCount: pend.filter(p => p.open).length,
  };
}
// Entries with dateFrom cover several days (e.g. cash 21–25 Nov) and are not shown as one day's collection.
const spanLabel = d => `${fmtD(d.dateFrom)} – ${fmtD(d.date)}`;
const dated = () => S.donations.filter(d => !d.dateFrom);
function dayTotals() { const m = {}; dated().forEach(d => { m[d.date] = (m[d.date] || 0) + (+d.amount || 0); }); return m; }
function sumRange(a, b) { return sum(S.donations.filter(d => (d.dateFrom || d.date) >= a && d.date <= b).map(d => d.amount)); }
function spanNote() {
  const sp = S.donations.filter(d => d.dateFrom);
  return sp.length ? `<p class="small muted" style="margin:8px 0 0">Not shown as bars: ${sp.map(d => `<b>${inr(d.amount)}</b> ${esc(d.mode.toLowerCase())} collected ${spanLabel(d)} (not split by day)`).join(' · ')}. It is included in the total.</p>` : '';
}
function towerStats() {
  const m = {}; S.settings.towers.forEach(t => m[t] = { amount: 0, count: 0 });
  S.donations.forEach(d => { (m[d.tower] ||= { amount: 0, count: 0 }); m[d.tower].amount += +d.amount || 0; m[d.tower].count++; });
  return m;
}
function duePledges() {
  const t = today();
  return S.pledges.filter(p => p.status === 'Pending' && p.reminderDate && p.reminderDate <= t)
    .sort((a, b) => a.reminderDate.localeCompare(b.reminderDate));
}
function households() {
  const keys = new Set(S.donations.filter(d => !d.consolidated).map(d => `${d.tower}|${String(d.flat).trim().toLowerCase()}`));
  return keys.size + sum(S.donations.filter(d => d.consolidated).map(d => d.households || 0));
}
function topContributors(n = 5) {
  const m = {};
  const add = (r, amt, kind) => {
    if (r.consolidated || r.fromReceipt) return;
    const k = `${r.donor.trim().toLowerCase()}|${r.tower}|${String(r.flat).trim().toLowerCase()}`;
    const e = m[k] ||= { donor: r.donor, tower: r.tower, flat: r.flat, paid: 0, pledged: 0 };
    e[kind] += amt;
  };
  S.donations.forEach(d => add(d, +d.amount || 0, 'paid'));
  S.pledges.filter(p => p.status === 'Pending').forEach(p => add(p, pBal(p), 'pledged'));
  return Object.values(m).sort((a, b) => (b.paid + b.pledged) - (a.paid + a.pledged)).slice(0, n);
}
function bookingPaid(b) { return b.paid || S.pledges.find(p => p.id === b.pledgeId)?.status === 'Fulfilled'; }
function evidenceItems() {
  return [...EVIDENCE.flatMap(([, list]) => list.map(([f, cap]) => ({ src: EV + f, cap }))), ...S.presentation.photos.map(p => ({ id: p.id, cap: p.caption || '' }))];
}
// Seva booking window (2 Dec 2026: first come, first served; frozen after 10 days). Big sevas can be shared in parts and paid in instalments.
// booking rules come from the Google Sheet (admin › Settings › Online rules); these are the defaults
let SEVA_FREEZE = '2027-01-15';
const RULES = { pct: 10, min: 5000 };
function applyRules(j) { if (!j || j.bookingPct == null) return;   /* older sheet code sends only the old fixed date */ if (/^\d{4}-\d{2}-\d{2}$/.test(j.freeze || '')) SEVA_FREEZE = j.freeze; if (+j.bookingPct > 0) RULES.pct = +j.bookingPct; if (j.bookingMin != null && +j.bookingMin >= 0) RULES.min = +j.bookingMin; }
// the live seva list comes from the Google Sheet (admin › Settings › Seva list)
function applyCatalog(j) {
  if (!j || !Array.isArray(j.catalog) || !j.catalog.length || typeof S === 'undefined') return;
  // The committee sponsorship tracker (23 Dec 2026) is the source of truth for item names,
  // rates, slots, categories and notes. Sync bookings from the Google Sheet without overwriting them.
  const old = S.sevas || [];
  const byId = new Map(j.catalog.map(c => [c.id, c]));
  const byName = new Map(j.catalog.map(c => [String(c.name || '').toLowerCase(), c]));
  S.sevas = old.map(x => {
    const c = byId.get(x.id) || byName.get(String(x.name || '').toLowerCase());
    const extra = c && Array.isArray(c.bookings) ? c.bookings.filter(b => !(x.bookings || []).some(y => y.id === b.id)) : [];
    return { ...x, bookings: (x.bookings || []).concat(extra) };
  });
  j.catalog.filter(c => !/^idol/.test(c.id) && !S.sevas.some(x => x.id === c.id || String(x.name || '').toLowerCase() === String(c.name || '').toLowerCase()))
    .forEach(c => S.sevas.push({ id: c.id, name: c.name, amount: +c.amount, slots: 1, cat: 'Other', status: 'Added in Meeting', note: '', bookings: c.bookings || [] }));
  j.catalog.filter(c => /^idol/.test(c.id)).forEach(c => { const i = (S.idols || []).find(x => x.id === c.id); if (i) i.amount = +c.amount; });
}
// booking amount needed to reserve: a % of the share (rounded up to ₹1,000), at least the minimum
const minBooking = share => Math.min(share, Math.max(RULES.min, Math.ceil(share * RULES.pct / 100 / 1000) * 1000));
const bookingRule = () => `${RULES.pct}%${RULES.min ? `, at least ${inr(RULES.min)}` : ''}`;
const SEVA_PARTS = [100000, 200000, 300000, 400000];
const sevaOpen = () => today() <= SEVA_FREEZE;
const sevaDaysLeft = () => Math.max(0, diffDays(today(), SEVA_FREEZE));
const SV = { status: (() => { try { return JSON.parse(localStorage.getItem('templeFundDrive.sevas') || 'null'); } catch { return null; } })(), list: null, err: '', busy: false };
function loadSevaStatus() {
  if (!ONLINE_URL) return;
  api({ action: 'sevaStatus' }).then(j => { SV.status = j; applyRules(j); applyCatalog(j); try { localStorage.setItem('templeFundDrive.sevas', JSON.stringify(j)); } catch {} if ((tab === 'seva' || tab === 'dashboard') && !document.querySelector('dialog[open]')) render(); }).catch(() => {});
}
applyRules(SV.status); applyCatalog(SV.status);
const sheetSeva = id => SV.status && SV.status.sevas && SV.status.sevas[id];
// Kartik Ji / Mata Parvati murtis are booked like sevas
const idolSeva = x => ({ id: x.id, name: x.id === 'idol3' ? 'Nandi Ji murti & Trishul' : x.name + ' murti', amount: x.amount, slots: 1, bookings: [], idol: true });
const findSeva = id => (S.sevas || []).find(v => v.id === id) || ((S.idols || []).find(v => v.id === id && !v.sponsor) && idolSeva(S.idols.find(v => v.id === id)));
function sevaVal(x) {
  const ss = sheetSeva(x.id), total = x.amount * x.slots;
  const booked = Math.min(total, (SEVA_GIVEN[x.id] || 0) + namedSum(x.id) + (ss ? sum(ss.bookings.map(b => +b.share || 0)) : sum(x.bookings.filter(b => !SEVA_PRE_LOCAL.includes(b.id)).map(b => +b.amount || x.amount))));
  const reserved = total > 0 ? Math.min(total, Math.max(booked, SEVA_COMMIT[x.id] || 0)) : 0, open = total - reserved, parts = total >= 200000 ? SEVA_PARTS.filter(v => v < x.amount && v <= open) : [];
  return { total, booked, open, pct: pctOf(booked, total), parts, due: reserved - booked };
}
// every seva the public list shows (temple sevas + murtis still open for sponsorship)
const sevaAll = () => [...(S.sevas || []), ...(S.idols || []).filter(x => !x.sponsor && x.amount).map(idolSeva)];
function sevaStats() {
  const sv = sevaAll(), V = sv.map(sevaVal);
  const slots = sum(sv.map(x => x.slots)), booked = sum(sv.map(x => x.bookings.length));
  const value = sum(V.map(v => v.total)), bookedValue = sum(V.map(v => v.booked)), due = sum(V.map(v => v.due || 0)), open = sum(V.map(v => v.open));
  return { slots, booked, value, bookedValue, due, open, full: V.filter(v => !v.open).length, items: sv.length, openCount: V.filter(v => v.open).length };
}
function sevaBanner() {
  const st = S.settings, ph = String(st.auditPhone).replace(/\D/g, '').slice(-10);
  if (!sevaOpen()) return `<div class="callout info"><b>Seva booking closed on ${fmtD(SEVA_FREEZE)}.</b> Thank you to every sponsor 🙏 For any offering, reach out to ${esc(st.auditName)} · ${esc(fmtPhone(st.auditPhone))}.</div>`;
  const msg = encodeURIComponent(`Har Har Mahadev 🙏 I would like to know more about sponsoring a seva for ${st.temple}.`);
  return `<section class="seva-hero">
    <div class="sh-main">
      <div class="spot-flag"><span class="live-dot"></span> LIMITED PERIOD</div>
      <h2>Choose your seva before ${fmtD(SEVA_FREEZE)}</h2>
      <div class="sh-points">
        <button type="button" data-act="sevaPick" data-mode="any"><i>🙏</i><b>First come,</b> first served ›</button>
        <button type="button" data-act="sevaPick" data-mode="parts"><i>🧩</i><b>Share a seva</b> in parts of ₹1–4 L ›</button>
        <button type="button" data-act="sevaPick" data-mode="part"><i>🗓️</i><b>Pay in instalments,</b> not all at once ›</button>
      </div>
    </div>
    <div class="sh-side">
      <div class="spot-clock"><span>Booking closes in</span><b data-countdown>${sevaCountdown()}</b><small>${fmtD(SEVA_FREEZE)}</small></div>
      <a class="btn wa" href="https://api.whatsapp.com/send?phone=91${ph}&text=${msg}" target="_blank" rel="noopener">💬 Ask ${esc(st.auditName)} · ${esc(fmtPhone(st.auditPhone))}</a>
    </div>
  </section>`;
}
// Countdown to the seva freeze (12 Dec, end of day)
function sevaCountdown() {
  const end = new Date(SEVA_FREEZE + 'T23:59:59+05:30') - Date.now();
  if (end <= 0) return 'Closed';
  const d = Math.floor(end / 864e5), h = Math.floor(end / 36e5) % 24, m = Math.floor(end / 6e4) % 60;
  return `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}
setInterval(() => document.querySelectorAll('[data-countdown]').forEach(e => e.textContent = sevaCountdown()), 30000);
// Dashboard spotlight: catchy, rotating list of open sevas with a live countdown
// Weekly progress updates (newest first). Shown on the Dashboard for everyone.
const NEWS = [
  { date: '2026-12-11', icon: '🎉', title: 'Great news: the stone has arrived and work has begun!', text: 'The hand-carved pink sandstone from Rajasthan is now on site. Our Rajasthani karigars (shilpkars) have started raising the pillars and carved walls of Mahadev\'s home. Do come and see it. Har Har Mahadev 🙏',
    imgs: [['assets/news/2026-12-11-stone-site.jpg', 'Carved pillars rising on site as the shilpkars set the stone'], ['assets/news/2026-12-11-carved-walls.jpg', 'Hand-carved sandstone wall panels with floral motifs']],
    notice: 'Meeting for all members: the Temple Committee will soon call a meeting of all members. Date, time and venue will be shared here and on WhatsApp.' },
  { date: '2026-12-02', icon: '🚚', title: 'Our temple stone is on its way!', text: 'The carved pink sandstone has left Rajasthan. Arriving in the 2nd week of December.' },
  { date: '2026-11-24', icon: '🙏', title: 'Door-to-known drive', text: 'Known families in towers A, B, C, D, E and L visited; F and S in progress. Follow-ups after the 30 Nov salary day are under way.' },
  { date: '2026-11-15', icon: '🛕', title: 'Foundation complete · Shivling arrived', text: 'The temple foundation is 100% complete and the Narmadeshwar Shivling has arrived.' },
];
function newsCard() {
  const [n, ...older] = NEWS, st = S.settings;
  return `<section class="card news">
    <div class="news-main"><span class="news-icon" aria-hidden="true">${n.icon}</span>
      <div><div class="eyebrow">📢 This week's update · ${fmtD(n.date)}</div><h2>${esc(n.title)}</h2><p>${esc(n.text)}</p>${n.imgs ? `<div class="news-imgs">${n.imgs.map(([src, alt]) => `<a href="${src}" target="_blank" rel="noopener"><img src="${src}" alt="${esc(alt)}" loading="lazy" width="640" height="480"></a>`).join('')}</div>` : ''}${n.notice ? `<div class="callout info news-notice">📣 <b>${esc(n.notice.split(':')[0])}:</b>${esc(n.notice.slice(n.notice.indexOf(':') + 1))}</div>` : ''}
        <div class="row-actions" style="justify-content:flex-start"><button class="btn sm wa" data-act="shareNews">💬 Share this good news</button></div></div></div>
    ${older.length ? `<details class="news-old"><summary>Earlier updates</summary>${older.map(o => `<div class="news-row"><span>${o.icon}</span><div><b>${esc(o.title)}</b> <span class="muted small">· ${fmtD(o.date)}</span><div class="small">${esc(o.text)}</div></div></div>`).join('')}</details>` : ''}
  </section>`;
}
function sevaSpotlight() {
  if (!sevaOpen()) return '';
  const open = (S.sevas || []).map(x => [x, sevaVal(x)]).filter(([, v]) => v.open);
  if (!open.length) return '';
  const chips = open.map(([x, v]) => `<button class="spot-chip" data-act="chooseSeva" data-seva="${x.id}">${x.group === 'event' ? '🪔' : '🛕'} ${esc(x.name.replace(/\s*\(.*\)$/, ''))} · <b>${lakh(v.open < x.amount ? v.open : x.amount)}</b></button>`).join('');
  const k = sevaStats();
  return `<section class="card spotlight">
    <div class="spot-top">
      <div><div class="spot-flag"><span class="live-dot"></span> LIMITED PERIOD · FIRST COME, FIRST SERVED</div>
        <h2>Dedicate a part of Mahadev's home in your family's name</h2>
        <p>${open.length} sevas open · ₹51,000 to ₹2 lakh · pay a booking amount, the rest in instalments · 🪔 Sponsors of ₹51,000+ sit in the Day 1, 2 or 3 pooja and are carved on the black-stone plaque*</p></div>
      <div class="spot-clock"><span>Seva booking closes in</span><b data-countdown>${sevaCountdown()}</b><small>${fmtD(SEVA_FREEZE)}</small></div>
    </div>
    <div class="spot-track" aria-label="Open sevas"><div class="spot-belt">${chips}${chips}</div></div>
    <div class="spot-bar"><span class="pbar"><span style="width:${Math.max(3, pctOf(k.bookedValue, k.value))}%"></span></span><small>${lakh(k.bookedValue)} of ${lakh(k.value)} booked · ${pctOf(k.bookedValue, k.value).toFixed(0)}%</small></div>
    <div class="row-actions" style="justify-content:flex-start"><button class="btn primary glow" data-act="goto" data-tab="seva">🙏 Choose your seva</button><button class="btn wa" data-act="shareSevas">💬 Share with neighbours</button></div>
  </section>`;
}
function sevaPickForm(mode) {
  const all = [...(S.sevas || []), ...(S.idols || []).filter(x => !x.sponsor).map(idolSeva)].map(x => [x, sevaVal(x)]).filter(([, v]) => v.open > 0);
  const list = mode === 'parts' ? all.filter(([, v]) => v.parts.length) : all;
  const title = { any: '🙏 Choose your seva · first come, first served', parts: '🧩 Sevas you can share in parts', part: '🗓️ Choose a seva and pay in instalments' }[mode] || 'Choose your seva';
  const row = ([x, v]) => `<button type="button" class="pick-row" data-act="chooseSeva" data-seva="${x.id}" data-how="${mode === 'part' ? 'part' : ''}">
      <span><b>${esc(x.name)}</b><small>${v.booked ? `${lakh(v.open)} of ${lakh(v.total)} still open` : `${inr(x.amount)}${x.slots > 1 ? ` each · ${x.slots}` : ''}`}${v.parts.length ? ` · parts ${v.parts.map(a => lakh(a)).join(' / ')}` : ''}</small></span><span class="pick-go">Book ›</span></button>`;
  const ev = list.filter(([x]) => x.group === 'event'), rest = list.filter(([x]) => x.group !== 'event');
  openModal(`<div class="form"><h3>${title}</h3>
    <p class="hint" style="margin-top:0">${mode === 'part' ? 'Pay a part now and the rest by a date you choose.' : mode === 'parts' ? 'Book a ₹1–4 lakh share of a bigger seva.' : 'Once you reserve, nobody else can book your share.'} Booking closes ${fmtD(SEVA_FREEZE)}.</p>
    ${ev.length ? `<h4 class="pick-h">🪔 Prana Pratishtha Mahotsav</h4><div class="pick-list">${ev.map(row).join('')}</div>` : ''}
    ${rest.length ? `<h4 class="pick-h">🛕 Mahadev's home & murtis</h4><div class="pick-list">${rest.map(row).join('')}</div>` : ''}
    ${list.length ? '' : empty('All of these are reserved 🙏')}
    <div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Close</button></div></div>`, true);
}
function sevaChoiceForm(id, presetHow) {
  const x = findSeva(id); if (!x) return;
  const v = sevaVal(x), st = S.settings, d = draftGet();
  if (!ONLINE_URL) return toast(`Please WhatsApp ${st.auditName} · ${fmtPhone(st.auditPhone)} to book`);
  const opts = [...(v.open >= x.amount * x.slots && !v.booked ? [[x.amount * x.slots, `Full seva · ${inr(x.amount * x.slots)}`]] : x.slots === 1 && v.open === x.amount ? [[x.amount, `Full seva · ${inr(x.amount)}`]] : []), ...v.parts.map(a => [a, `${x.id === 'seva3' ? `${a / 125000} pillar${a > 125000 ? 's' : ''}` : 'A part'} · ${inr(a)}`])];
  if (x.id === 'seva3' && v.open && !opts.some(o => o[0] === v.open)) opts.unshift([v.open, `All ${v.open / 125000} open pillar${v.open > 125000 ? 's' : ''} · ${inr(v.open)}`]);
  else if (v.booked && v.open > 0 && !opts.some(o => o[0] === v.open)) opts.unshift([v.open, `The remaining open part · ${inr(v.open)}`]);
  if (!opts.length) return toast('This seva is already reserved 🙏 Please choose another one.');
  resetPending([]);
  openModal(`<form class="form donate-form" data-form="sevaBook2" data-nofocus><input type="hidden" name="seva" value="${esc(x.id)}">
    <h3>🙏 ${esc(x.name)}</h3>
    <p class="hint" style="margin-top:0">${v.booked ? `${lakh(v.booked)} of ${lakh(v.total)} already reserved · ` : ''}<b>${lakh(v.open)} open</b> · first come, first served until ${fmtD(SEVA_FREEZE)}. Pay a booking amount (${bookingRule()}) to reserve; nobody else can then book your share.</p>
    <div class="step-h"><span>1</span> Your share</div>
    <div class="seg sv-share">${opts.map(([a, l], i) => `<label><input type="radio" name="share" value="${a}" ${i === 0 ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <div class="step-h"><span>2</span> How would you like to pay?</div>
    <div class="seg">${[['full', 'Pay my full share now'], ['part', 'Pay a booking amount now, rest in instalments']].map(([k, l]) => `<label><input type="radio" name="how" value="${k}" ${k === (presetHow === 'full' ? 'full' : 'part') ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <div class="grid2 sv-pay">
      <label data-sv="now">Booking amount now (₹)<span class="small muted sv-min"></span><input name="paidNow" type="number" min="1" step="1" inputmode="numeric" placeholder="e.g. 25000"><span class="chips sv-quick" style="margin-top:6px"></span></label>
      <label data-sv="next">Next payment on<input name="next" type="date" min="${today()}" max="2027-01-15" value="${addDays(today(), 14)}"></label>
    </div>
    <p class="small sv-plan" id="sv-plan"></p>
    <div class="paybox" data-sv="paybox">
      <div class="small muted" data-sv="laterhint" hidden></div>
      ${payApps('sv')}
      <div class="pay-qr-wrap"><div id="sv-qr" aria-label="UPI QR code"></div><div><div class="small" id="sv-qr-cap">Scan to pay</div><div class="upi-id small"><b>${esc(st.upi)}</b> <button type="button" class="btn sm" data-act="copyUpi">Copy UPI ID</button></div></div></div>
      ${dropzone('Attach the payment screenshot')}
      <details class="small"><summary>Paid in cash or add UTR no.?</summary>${radios('mode', ['UPI', 'Cash to Mr. Ram'], 'UPI')}<input name="ref" inputmode="numeric" placeholder="UPI / UTR no. (optional)" aria-label="UPI or UTR number"></details>
    </div>
    <div class="step-h"><span>3</span> Your details</div>
    <label class="hp" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label>
    <div class="grid2">
      <label class="span2">Your name<input name="name" required autocomplete="name" value="${esc(d.donor || '')}"></label>
      <label>Tower<select name="tower" required><option value="">Choose…</option>${towerOpts(d.tower || '', false)}</select></label>
      <label>Flat no.<input name="flat" required inputmode="numeric" value="${esc(d.flat || '')}"></label>
      <label class="span2">Mobile (WhatsApp)<input name="phone" type="tel" required inputmode="tel" value="${esc(d.phone || '')}"></label>
    </div>
    <label class="check"><input type="checkbox" name="gupt" value="1"> Keep my name private (Gupt Daan): show "Gupt Daan 🙏" instead</label>
    <div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn primary">🔒 Reserve my seva</button></div></form>`);
  updateSevaForm();
}
function updateSevaForm() {
  const f = $('#modal-body form[data-form=sevaBook2]'); if (!f) return;
  const share = +f.share.value || 0, how = f.how.value;
  const minB = minBooking(share);
  if (how === 'full') f.paidNow.value = share;
  else if (!(+f.paidNow.value > 0) || +f.paidNow.value >= share || +f.paidNow.value < minB) f.paidNow.value = minB;
  f.paidNow.min = minB; const mh = f.querySelector('.sv-min'); if (mh) mh.textContent = `Booking amount: at least ${inr(minB)} to reserve`;
  const qk = f.querySelector('.sv-quick');
  if (qk) qk.innerHTML = [...new Set([minB, Math.round(share * 0.25), Math.round(share * 0.5)])].filter(a => a >= minB && a < share).map(a => `<button type="button" class="chip ${+f.paidNow.value === a ? 'on' : ''}" data-act="svQuick" data-v="${a}">${inr(a)}</button>`).join('');
  const now = Math.min(share, Math.round(+f.paidNow.value || 0)), bal = share - now;
  f.querySelector('[data-sv=now]').hidden = how !== 'part';
  f.querySelector('[data-sv=next]').hidden = !(bal > 0);
  f.querySelector('[data-sv=paybox]').querySelectorAll('#sv-pay, .mobile-only, .pay-qr-wrap, [data-drop], .thumbs, details').forEach(e => e.hidden = !(now > 0));
  f.querySelector('[data-sv=laterhint]').hidden = now > 0;
  $('#sv-plan').innerHTML = share ? `Your plan: <b>${inr(share)}</b> reserved${now ? ` · <b>${inr(now)}</b> now` : ''}${bal ? ` · <b>${inr(bal)}</b> by ${fmtD(f.next.value || addDays(today(), 14))}` : ' · paid in full 🙏'}` : '';
  const x = findSeva(f.seva.value), link = payLink(now, `Seva ${x ? x.name.slice(0, 30) : ''}`);
  const a = $('#sv-pay-amt'); if (a) a.textContent = now ? `Pay ${inr(now)} in 3 easy steps` : 'Pay in 3 easy steps';
  const q = $('#sv-qr'); if (q && !q.querySelector('img')) q.innerHTML = qrImg(150);
  const qc = $('#sv-qr-cap'); if (qc) qc.innerHTML = now ? `Scan, then enter <b>${inr(now)}</b>` : 'Scan to pay';
}
function sevaBookedScreen(r, x) {
  const st = S.settings, bal = r.share - r.paidNow;
  const ics = bal ? icsReminder(r, x) : '';
  openModal(`<div class="form thanks"><div class="thanks-om">🔱</div><h3>Your seva is reserved, ${esc(r.name)} ji 🙏</h3>
    <p><b>${esc(x.name)}</b> · ${inr(r.share)}${r.share < x.amount * x.slots ? ` (part of ${inr(x.amount * x.slots)})` : ''} is now reserved in your family's name${r.gupt ? ' as Gupt Daan' : ''}. Nobody else can book it.</p>
    <div class="callout info">${r.paidNow ? `<b>${inr(r.paidNow)}</b> received for checking. The committee will confirm it.` : 'No payment yet.'}${bal ? `<br>Next payment: <b>${inr(bal)}</b> by <b>${fmtD(r.next)}</b>. We will remind you on WhatsApp.` : ''}</div>
    <div class="row-actions" style="justify-content:center;flex-wrap:wrap">${bal ? `<a class="btn" href="${ics}" download="temple-seva-payment.ics">📅 Add payment reminder</a>` : ''}
      <button class="btn wa" data-act="shareFilm">💬 Share the temple with neighbours</button></div>
    <div class="actions"><button type="button" class="btn primary" data-act="closeModal">Done</button></div></div>`);
}
function icsReminder(r, x) {
  const dt = r.next.replace(/-/g, ''), body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mahadev Seva//EN', 'BEGIN:VEVENT', `UID:${r.id}@dlfmahadev`, `DTSTAMP:${dt}T040000Z`, `DTSTART;VALUE=DATE:${dt}`,
    `SUMMARY:Temple seva payment ${inr(r.share - r.paidNow)} – ${x.name}`.replace(/[,;]/g, ' '), `DESCRIPTION:UPI ${S.settings.upi}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Temple seva payment', 'TRIGGER:-PT12H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(body);
}
function tplVars(extra = {}) {
  const T = totals(), st = S.settings;
  return {
    society: st.society, temple: st.temple, target: lakh(st.target), achieved: lakh(T.achieved), remaining: lakh(T.remaining),
    pct: T.pct.toFixed(1), deadline: 'yet to be confirmed', daysLeft: T.daysLeft, min: inr(st.minDonation),
    upi: st.upi || 'society UPI', coord: st.coordName || 'Temple Seva Team', homes: st.homes || '', builtPct: st.builtPct ?? '', ...extra,
  };
}
const fillTpl = (tpl, extra) => { const v = tplVars(extra); return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m); };
const volName = id => S.volunteers.find(v => v.id === id)?.name || '';
function driveCollected(d) {
  return sum(S.donations.filter(x => x.date === d.date && (!d.towers?.length || d.towers.includes(x.tower))).map(x => x.amount));
}
function weeksData() {
  const st = S.settings, t = today(), planStart = mondayOf(t);
  if (st.deadline < planStart) return [];
  const before = sum(S.donations.filter(d => d.date < planStart).map(d => d.amount));
  const pool = Math.max(0, st.target - st.opening - before);
  const totalDays = diffDays(planStart, st.deadline) + 1;
  const res = [];
  for (let ws = planStart; ws <= st.deadline; ws = addDays(ws, 7)) {
    const we = addDays(ws, 6), end = we < st.deadline ? we : st.deadline;
    const days = diffDays(ws, end) + 1;
    const plan = S.weekPlans[ws] || {};
    const suggested = Math.round(pool * days / totalDays / 1000) * 1000;
    const target = plan.target != null && plan.target !== '' ? +plan.target : suggested;
    res.push({
      start: ws, end, days, suggested, target, custom: plan.target != null && plan.target !== '',
      towers: plan.towers || [], notes: plan.notes || '', achieved: sumRange(ws, end),
      drives: S.drives.filter(d => d.date >= ws && d.date <= end), current: t >= ws && t <= end,
    });
  }
  return res;
}

/* ---------- UI state ---------- */
const UI = {
  col: { q: '', date: '', tower: '', mode: '', status: '' },
  pledgeStatus: 'Pending', lang: 'en', lb: null, film: 'short', filmLang: 'en',
};
const pending = { files: [], keep: [], urls: [] };
function resetPending(keep = []) { pending.urls.forEach(u => URL.revokeObjectURL(u)); pending.files = []; pending.keep = [...keep]; pending.urls = []; }

/* ---------- shared fragments ---------- */
const towerOpts = (sel, placeholder = true) =>
  (placeholder ? '<option value="">Select tower…</option>' : '') +
  S.settings.towers.map(t => `<option ${t === sel ? 'selected' : ''}>${esc(t)}</option>`).join('');
const kpi = (label, val, sub = '', cls = '') => `<div class="kpi ${cls}"><div class="k-label">${label}</div><div class="k-val">${val}</div><div class="k-sub">${sub}</div></div>`;
const thumbs = (ids, cls = '') => ids?.length
  ? `<div class="thumbs">${ids.map((id, i) => `<button type="button" class="thumb ${cls}" data-act="viewFile" data-ids="${ids.join(',')}" data-i="${i}" title="View"><span data-file="${id}"></span></button>`).join('')}</div>`
  : '<span class="muted small">—</span>';
const dropzone = label => `<label class="dropzone" data-drop>
  📎 <strong>${label}</strong><br><span class="small">Tap to choose from gallery / camera · drag & drop · or paste (Ctrl/⌘+V) a WhatsApp screenshot</span>
  <input type="file" accept="image/*,application/pdf" multiple hidden data-pick>
</label><div class="thumbs" id="pending"></div>`;
const statusBadge = s => `<span class="badge ${s === 'Full' || s === 'Fulfilled' ? 'good' : s === 'Part' || s === 'Pending' ? 'warn' : ''}">${esc(s)}</span>`;
const modeBadge = m => `<span class="badge ${m === 'UPI' ? 'upi' : m === 'Cash' ? 'good' : ''}">${esc(m)}</span>`;
const empty = msg => `<div class="empty">${msg}</div>`;

/* =========================================================================
   RENDERERS
   ========================================================================= */
const TABS = [
  ['dashboard', '📊 Dashboard'], ['film', '🎬 Temple Film'], ['collections', '🧾 Collections'], ['ledger', '📒 Ledger'], ['pledges', '🔔 Pledges & Reminders'],
  ['seva', '🪔 Seva & Sponsors'], ['volunteers', '🙋 Volunteers & Drives'], ['polls', '🗳️ Polls'], ['plan', '🗓️ Weekly Plan'],
  ['script', '🛕 Visit Script & Presentation'], ['settings', '⚙️ Settings'],
];
// Committee view: 4 sections, each with its pages as sub-tabs
const GROUPS = [
  ['dashboard', '📊 Dashboard', [['dashboard', 'Dashboard']]],
  ['money', '💰 Money', [['collections', '🧾 Collections'], ['pledges', '🔔 Pledges & reminders'], ['ledger', '📒 Ledger']]],
  ['outreach', '🪔 Seva & outreach', [['seva', '🪔 Sevas'], ['volunteers', '🙋 Drives & volunteers'], ['script', '🛕 Visit script'], ['film', '🎬 Film'], ['plan', '🗓️ Weekly plan'], ['polls', '🗳️ Polls']]],
  ['settings', '⚙️ Settings', [['settings', 'Settings']]],
];
const groupOf = t => GROUPS.find(g => g[2].some(p => p[0] === t)) || GROUPS[0];
const LAST_SUB = {};
function subNav() {
  const g = groupOf(tab); if (g[2].length < 2) return '';
  return `<nav class="subnav" aria-label="${esc(g[1])}">${g[2].map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join('')}</nav>`;
}
const RENDER = {};

/* ---------- Two views: Public (residents) and Admin (temple committee) ----------
   Public is the default. Admin unlocks with the committee PIN and is remembered on that phone.
   Static site: this hides admin screens, it is not a vault — never put phones or private notes in public files. */
const ADMIN_KEY = 'templeFundDrive.admin';
const ADMIN_HASH = '81ee1a1021bbfb56ffe7d4fe82f04f37b6349193b494c867553f978aebb8a959'; // sha256('dlfmahadev:' + password in lower case, spaces removed)
const PUBLIC_TABS = ['dashboard', 'film', 'seva'];
const PUBLIC_ACTS = new Set(['goto', 'closeModal', 'copyUpi', 'shareFilm', 'setAmt', 'selfDonate', 'shareAudit', 'sendAudit', 'shareReceiptFile',
  'rmPending', 'seek', 'shareSevas', 'adminLogin', 'adminLogout', 'payNow', 'chooseSeva', 'honourAll', 'honourFix', 'shareNews', 'svPayNow', 'svQuick', 'payApp', 'saveQr', 'donateAmt', 'copySevaLink', 'sevaPick', 'toggleQr', 'printReceipt', 'askReceipt']);
let ADMIN = (() => { try { return localStorage.getItem(ADMIN_KEY) === ADMIN_HASH; } catch { return false; } })();
const isAdmin = () => ADMIN;
const visibleTabs = () => ADMIN ? TABS : TABS.filter(t => PUBLIC_TABS.includes(t[0]));
const tabOk = k => visibleTabs().some(t => t[0] === k);
async function sha256(txt) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
function stripAdmin(root) {
  if (ADMIN) return;
  root.querySelectorAll('[data-act]').forEach(el => { const a = el.dataset.act; if (!PUBLIC_ACTS.has(a) || (a === 'goto' && !PUBLIC_TABS.includes(el.dataset.tab))) el.remove(); });
  root.querySelectorAll('.admin-only, [data-join], [data-vstower]').forEach(el => el.remove());
}
function adminLoginForm() {
  openModal(`<form class="form" data-form="adminLogin">
    <h3>🔒 Temple committee login</h3>
    <p class="hint">For committee members and volunteers who enter collections, pledges and drives. Residents don't need to log in.</p>
    <label>Committee password<input name="pin" type="password" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="current-password" required autofocus></label>
    <div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn primary">Log in</button></div></form>`);
}
let tab = tabOk(location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard';

function renderHeader() {
  const st = S.settings, T = totals();
  $('#brand-title').textContent = `${st.temple}* · Seva Drive`;
  $('#brand-sub').textContent = `ॐ नमः शिवाय · ${st.society}${st.homes ? ` · ${st.homes} homes` : ''} · Prana Pratishtha: date yet to be confirmed · Temple name subject to change`;
  $('#top-progress').innerHTML = '';   // header progress line removed on request
  const due = duePledges().length;
  const newOnl = ONL.items ? ONL.items.filter(x => x.status === 'New').length : 0;
  $('#tabs').innerHTML = (ADMIN ? GROUPS.map(([g, l, pages]) => { LAST_SUB[g] = pages.some(p => p[0] === tab) ? tab : (LAST_SUB[g] || pages[0][0]);
      return `<button data-tab="${LAST_SUB[g]}" class="${pages.some(p => p[0] === tab) ? 'active' : ''}">${l}${g === 'money' && (due + newOnl) ? ` <span class="badge warn">${due + newOnl}</span>` : ''}${g === 'outreach' && sevaOpen() ? ` <span class="badge hot">${sevaDaysLeft() ? sevaDaysLeft() + 'd left' : 'last day'}</span>` : ''}</button>`; }).join('')
    : visibleTabs().map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join(''))
    + (ADMIN ? `<button class="view-tag admin" data-act="adminLogout" title="Switch to the public view">🔓 Admin · Exit</button>` : '');
  $('#vol-list').innerHTML = S.volunteers.map(v => `<option value="${esc(v.name)}">`).join('');
  document.title = `${st.temple} Seva Drive`;
}
function render() {
  const rm = location.hash.match(/^#receipt=([0-9a-f]{32,40})$/);
  if (rm) { if (RC.token !== rm[1]) { RC.token = rm[1]; RC.data = null; RC.err = ''; } tab = 'receipt'; }
  else if (tab === 'receipt') tab = 'dashboard';
  if (!tabOk(tab) && tab !== 'receipt') tab = 'dashboard';
  renderHeader();
  const main = $('#main');
  if (!ADMIN && tab !== 'receipt') {
    const want = tab; tab = 'dashboard';
    main.innerHTML = RENDER.dashboard() + viewFooter();
    $('#tabs').hidden = true;
    if (want !== 'dashboard') setTimeout(() => { const el = document.getElementById('sec-' + want); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 50);
  } else { $('#tabs').hidden = false; main.innerHTML = (ADMIN ? subNav() : '') + RENDER[tab]() + viewFooter(); }
  stripAdmin(main);
  hydrate(main);
  if (ADMIN) hydrateShots(main);
  tickTimers();
  const cs = $('.chart-scroll'), svg = cs && cs.querySelector('svg');
  if (svg) cs.scrollLeft = Math.max(0, +svg.dataset.todayX - cs.clientWidth * 0.6);
}
function viewFooter() {
  return `<footer class="view-foot">${ADMIN ? `You are in the <b>admin view</b> on this phone. <button class="btn sm" data-act="adminLogout">Switch to public view</button>`
    : `<div class="sk-foot">यत्र नास्ति देवालयः, तत्र नास्ति धर्मः</div>Har Har Mahadev 🙏 · <button class="link small" data-act="shareAudit">Questions? WhatsApp ${esc(S.settings.auditName)}</button> · <button class="link small" data-act="askReceipt">Get my receipt</button> · <button class="link small" data-act="shareSevas">Invite a family</button> · <button class="link small" data-act="adminLogin">Committee login</button>`}</footer>`;
}
function go(t) {
  if (!ADMIN && PUBLIC_TABS.includes(t)) { const el = document.getElementById('sec-' + t); if (el && t !== 'dashboard') return el.scrollIntoView({ behavior: 'smooth' }); if (t === 'dashboard') return window.scrollTo({ top: 0, behavior: 'smooth' }); }
  if (!tabOk(t)) t = 'dashboard'; tab = t; history.replaceState(null, '', '#' + t); render(); window.scrollTo({ top: 0 });
}

/* ---------- Public one-page site: hero › pay › update › sevas › film › contributors ---------- */
function publicPage(T, famN) {
  return `
  ${heroCard(T, famN)}
  ${payCard()}
  ${newsCard()}
  <div id="sec-seva">${RENDER.seva()}</div>
  <div id="sec-film">${filmCompact()}</div>
  <section class="card"><div class="card-h"><h2>🏆 Top 10 contributors</h2><span class="muted small">Thank you 🙏</span></div>${yajmanList()}</section>
  <div class="sticky-pay"><button class="btn primary" data-act="selfDonate">🙏 Donate</button><button class="btn" data-act="copyUpi">📋 Copy UPI ID</button></div>`;
}
function heroCard(T, famN) {
  const st = S.settings;
  return `
  <section class="pub-hero">
    <img class="ph-img" src="assets/temple-hero.jpg" alt="The pink sandstone temple being built" width="544" height="540">
    <div class="ph-body">
      <h1>Mahadev's home is rising</h1>
      <p class="ph-sub">Narmadeshwar Shivling Temple construction &amp; 5-day inauguration pooja. Sponsor a seva and be part of this divine journey.</p>
      <div class="ph-amt"><b>${lakh(T.achieved)}</b> <span>of ${lakh(st.target)}</span><em>${T.pct.toFixed(0)}%</em></div>
      <div class="pbar ph-bar" role="img" aria-label="${T.pct.toFixed(0)} percent of the goal"><span style="width:${Math.min(100, T.pct)}%"></span></div>
      <div class="ph-stats"><span><b>${famN}</b> families gave</span><span><b>${lakh(T.remaining)}</b> still needed</span><span><b>${T.daysLeft}</b> days left</span></div>
      <div class="ph-cta">${ADMIN ? `<button class="btn primary big-cta" data-act="goto" data-tab="collections">Collections</button><button class="btn ph-ghost" data-act="goto" data-tab="seva">Sponsorship List</button>` : `<button class="btn primary big-cta" data-act="selfDonate">Donate</button><button class="btn ph-ghost" data-act="goto" data-tab="seva">See Sponsorship List</button>`}</div>
    </div>
  </section>`;
}
function payCard() {
  const st = S.settings;
  return `<section class="card pay-card" id="donate">
    <div class="card-h"><h2>💳 Give in 3 steps</h2><span class="muted small">Any amount · every rupee receipted</span></div>
    <div class="callout warn pay-note"><b>Note:</b> For now, please use the <b>Copy UPI ID</b> option to pay.</div>
    <ol class="pay3">
      <li><b>Copy the UPI ID</b><div class="upi-row"><code>${esc(st.upi)}</code><button class="btn primary" data-act="copyUpi">📋 Copy UPI ID</button></div></li>
      <li><b>Pay in GPay / PhonePe / Paytm</b><span>Tap <b>Pay UPI ID</b> (or <b>To UPI ID</b>), paste, enter any amount.</span></li>
      <li><b>Send us the screenshot</b><span>Your thank-you receipt follows.</span><button class="btn" data-act="selfDonate">🧾 Already paid? Send screenshot</button></li>
    </ol>
    <details class="pay-qr-more"><summary>▦ Show QR code (scan from another phone)</summary><img src="assets/upi-qr-hdfc.jpg" alt="Temple UPI QR (HDFC Bank)" width="220" height="281" loading="lazy"></details>
  </section>`;
}
function filmCompact() {
  return `<section class="card film-card">
    <div class="card-h"><h2>🎬 The temple film</h2><span class="muted small">Watch, then share with a neighbour</span></div>
    ${filmPlayer(true)}
    <div class="row-actions" style="justify-content:flex-start;margin-top:10px"><button class="btn sm wa" data-act="shareFilm">💬 Share on WhatsApp</button></div>
  </section>`;
}

/* ---------- Dashboard ---------- */
RENDER.dashboard = () => {
  const st = S.settings, T = totals(), t = today();
  loadLedger();
  const famN = Math.max(households(), honourRoll().length - HONOUR_SPECIAL.length);
  const last7 = sumRange(addDays(t, -6), t), avg7 = last7 / 7;
  const projected = T.achieved + avg7 * Math.max(0, T.daysLeft - 1);
  const weekAmt = sumRange(mondayOf(t), t);
  const due = duePledges();
  const avg = S.donations.length ? T.collected / S.donations.length : 0;
  let callout;
  if (T.remaining <= 0) callout = `<div class="callout good">🎉 Target achieved! Thank you to every family and volunteer.</div>`;
  else if (!S.donations.length) callout = `<div class="callout info">Add collections in the <b>Collections</b> tab to see day-wise progress and a projection.</div>`;
  else if (projected >= st.target) callout = `<div class="callout good">✅ At the last-7-day pace (${inr(avg7)}/day) we would reach <b>${lakh(projected)}</b> by ${fmtD(st.deadline)} — on track.</div>`;
  else callout = `<div class="callout warn">⚠ At the last-7-day pace (${inr(avg7)}/day) we would reach <b>${lakh(projected)}</b> by ${fmtD(st.deadline)} — short by <b>${lakh(st.target - projected)}</b>. We need <b>${inr(T.perDay)}/day</b> from now.</div>`;

  if (!ADMIN) return publicPage(T, famN);
  const c = cashStats(), k = sevaStats(), newOnline = ONL.items ? ONL.items.filter(x => x.status === 'New').length : 0;
  return `
  ${driveAlert()}
  ${heroCard(T, famN)}
  <section class="kpis ops-kpis">
    ${kpi('Today', inr(T.todayAmt), `${T.todayCount} donor${T.todayCount === 1 ? '' : 's'}`)}
    ${kpi('This week', inr(weekAmt), `since ${fmtD(mondayOf(t))}`)}
    ${kpi('Needed per day', inr(T.perDay), `${T.daysLeft} days to ${fmtD(st.deadline)}`, projected < st.target ? 'warn' : '')}
    ${kpi('Pledged, still due', inr(T.pledgedPending), `${T.pendingCount} famil${T.pendingCount === 1 ? 'y' : 'ies'}${T.openCount ? ` · ${T.openCount} without amount` : ''}`)}
    ${kpi('Cash in hand', inr(c.inHand), c.inHand ? `of ${inr(c.total)} cash · deposit to HDFC` : 'all cash deposited', c.inHand ? 'warn' : '')}
    ${kpi('Reminders due', due.length, 'today or overdue', due.length ? 'warn' : '')}
    ${kpi('Online submissions', ONL.items ? newOnline : '—', !ONL.items ? 'open Collections to load' : newOnline ? 'new · check in Collections' : 'nothing new', newOnline ? 'warn' : '')}
    ${kpi('Sevas', `${lakh(k.bookedValue + k.due)}`, `of ${lakh(k.value)} · ${k.openCount} open`)}
  </section>
  ${callout}

  <section class="card">
    <div class="card-h"><h2>Day-wise collections</h2><span class="muted small">Dashed line = amount needed per day to hit the target</span></div>
    <div class="chart-scroll">${dailyChart()}</div>${spanNote()}
  </section>

  <div class="grid-2">
    <section class="card"><div class="card-h"><h2>🪔 Sevas</h2><button class="btn sm" data-act="goto" data-tab="seva">Open →</button></div>${sevaMini()}</section>
    <section class="card"><h2>💳 How families are giving</h2>${paymentMix()}</section>
  </div>

  <div class="grid-2">
    <section class="card"><div class="card-h"><h2>Reminders due</h2><button class="btn sm" data-act="goto" data-tab="pledges">Open →</button></div>
      ${due.length ? `<div class="rem-list compact">${due.slice(0, 5).map(remCard).join('')}</div>` : empty('No reminders due today 🙏')}
    </section>
    <section class="card"><div class="card-h"><h2>Today's drive</h2><button class="btn sm" data-act="goto" data-tab="volunteers">All drives →</button></div>${todaysDrive()}</section>
  </div>

  <section class="card">
    <div class="card-h"><h2>🏢 Tower-wise progress</h2><span class="muted small">Door-to-known round (known families only), money by tower and what is left to do</span></div>
    ${towerList()}
  </section>

  <section class="card"><div class="card-h"><h2>🏆 Top 10 contributors</h2><span class="muted small">Same list the public sees</span></div>${yajmanList()}</section>
  `;
};

function dailyChart() {
  const st = S.settings, t = today(), T = totals();
  const dates = dated().map(d => d.date).filter(Boolean).sort();
  let start = dates[0] && dates[0] < t ? dates[0] : t;
  if (diffDays(start, t) > 30) start = addDays(t, -30);
  if (diffDays(start, t) < 6) start = addDays(t, -6);
  const end = st.deadline > t ? st.deadline : t;
  const n = diffDays(start, end) + 1, by = dayTotals(), req = T.perDay;
  const vals = Array.from({ length: n }, (_, i) => { const d = addDays(start, i); return { d, v: by[d] || 0 }; });
  const rawMax = Math.max(req, ...vals.map(x => x.v), 10000);
  const p10 = 10 ** Math.floor(Math.log10(rawMax / 4)), f = rawMax / 4 / p10;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p10, maxV = step * 4 * (rawMax > step * 3.7 ? 1.25 : 1);
  const slot = 32, padL = 46, padB = 38, padT = 22, H = 250, W = padL + n * slot + 12;
  const y = v => padT + (H - padT - padB) * (1 - v / maxV);
  let g = '';
  for (let v = 0; v <= maxV + 1; v += step) g += `<line class="c-grid" x1="${padL}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text class="c-axis" x="${padL - 6}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`;
  vals.forEach(({ d, v }, i) => {
    const x = padL + i * slot + 5, w = slot - 10, dd = parseD(d), future = d > t;
    if (future) g += `<rect class="c-future" x="${x}" y="${padT}" width="${w}" height="${H - padT - padB}" rx="3"><title>${fmtWD(d)} — upcoming</title></rect>`;
    if (v > 0) {
      g += `<rect class="c-bar ${d === t ? 'today' : v >= req ? 'met' : ''}" x="${x}" y="${y(v)}" width="${w}" height="${Math.max(1, y(0) - y(v))}" rx="3"><title>${fmtWD(d)}: ${inr(v)}</title></rect>`;
      g += `<text class="c-val" x="${x + w / 2}" y="${y(v) - 4}" text-anchor="middle">${short(v)}</text>`;
    }
    const lbl = (i === 0 || dd.getDate() === 1) ? `${dd.getDate()} ${dd.toLocaleDateString('en-IN', { month: 'short' })}` : dd.getDate();
    g += `<text class="c-axis" x="${x + w / 2}" y="${H - padB + 14}" text-anchor="middle">${lbl}</text>`;
    if (d === t) g += `<text class="c-mark" x="${x + w / 2}" y="${H - padB + 28}" text-anchor="middle">TODAY</text>`;
    if (d === st.deadline) g += `<text class="c-req-t" x="${x + w / 2}" y="${H - padB + 28}" text-anchor="middle">DEADLINE</text>`;
  });
  if (req > 0) g += `<line class="c-req" x1="${padL}" x2="${W}" y1="${y(req)}" y2="${y(req)}"/><text class="c-req-t" x="${W - 8}" y="${y(req) - 6}" text-anchor="end">Need ${inr(req)}/day</text>`;
  const todayX = padL + Math.max(0, diffDays(start, t)) * slot;
  return `<svg data-today-x="${todayX}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Daily collections bar chart">${g}</svg>`;
}

function towerList() {
  loadLedger(); loadVisits();
  const st = S.settings, cov = S.coverage || {}, L = LG.data, V = VS.data;
  const letter = t => t.replace('Tower ', '');
  const R = {}; st.towers.forEach(t => R[letter(t)] = { paid: 0, paidN: 0, before: 0, beforeN: 0, follow: 0, revisit: 0 });
  const at = f => { const m = String(f || '').trim().match(/^([A-Z])\s*-?\s*\d/); return m && R[m[1]] ? R[m[1]] : null; };
  if (L && !L.error) {
    L.receipts.forEach(x => { const r = at(x.flat); if (r && /^(Paid|Part)/.test(x.status)) { r.paid += x.paid || 0; r.paidN++; } });
    L.before.forEach(x => String(x.flat).split(/[,&]/).forEach((f, i) => { const r = at(f); if (r && i === 0) { r.before += x.amount; r.beforeN++; } }));
  }
  S.pledges.filter(p => p.status === 'Pending' && !p.gupt).forEach(p => { const r = R[letter(p.tower || '')]; if (r) r.follow++; });
  if (V) Object.entries(V.towers).forEach(([t, v]) => { const r = R[t]; if (r) r.revisit = Object.values(v.notes || {}).filter(n => /revisit|lock|evening|pending|not avail/i.test(n)).length; });
  const rows = st.towers.map(t => ({ t, k: letter(t), c: +cov[t] || 0, ...R[letter(t)] }));
  const done = rows.filter(r => r.c >= 100), part = rows.filter(r => r.c > 0 && r.c < 100), todo = rows.filter(r => !r.c);
  const tot = k => sum(rows.map(r => r[k]));
  return `<div class="tw-sum">
      <div><b>${done.length}</b><span>towers: known families visited<br><small>${done.map(r => r.k).join(', ') || '—'}</small></span></div>
      <div><b>${part.length}</b><span>door-to-known in progress<br><small>${part.map(r => `${r.k} ${r.c}%`).join(', ') || '—'}</small></span></div>
      <div><b>${todo.length}</b><span>towers not started<br><small>${todo.map(r => r.k).join(', ') || '—'}</small></span></div>
      <div><b>${tot('follow')}</b><span>families to follow up<br><small>${tot('revisit')} doors to revisit</small></span></div>
    </div>
    <div class="table-wrap"><table class="rtable tw-table"><thead><tr><th>Tower</th><th>Door-to-known</th><th class="r">Drive: receipt book</th><th class="r">Before the drive</th><th class="r">Follow up</th><th class="r">Revisit</th></tr></thead><tbody>
    ${rows.map(r => `<tr class="${r.c >= 100 ? '' : r.c ? 'tw-part' : 'tw-todo'}">
      <td data-label="Tower"><button class="tn link" data-act="gotoTower" data-tower="${esc(r.t)}" title="Show ${esc(r.t)} collections">${esc(r.t)}</button></td>
      <td data-label="Door-to-known"><button class="tw-cov" data-act="setCoverage" data-tower="${esc(r.t)}" title="Set % of known families visited"><span class="pbar ${r.c >= 100 ? 'good' : ''}"><span style="width:${r.c}%"></span></span><span class="small">${r.c >= 100 ? '✅ Known families visited' : r.c ? r.c + '% of known families' : 'Not started'}</span></button></td>
      <td class="r" data-label="Drive: receipt book">${r.paid ? `<b>${inr(r.paid)}</b><div class="small muted">${r.paidN} famil${r.paidN === 1 ? 'y' : 'ies'}</div>` : '<span class="muted">—</span>'}</td>
      <td class="r" data-label="Before the drive">${r.before ? `${inr(r.before)}<div class="small muted">${r.beforeN} famil${r.beforeN === 1 ? 'y' : 'ies'}</div>` : '<span class="muted">—</span>'}</td>
      <td class="r" data-label="Follow up">${r.follow ? `<button class="badge warn link" data-act="goto" data-tab="pledges" title="Open pledges">🔔 ${r.follow}</button>` : '<span class="muted">—</span>'}</td>
      <td class="r" data-label="Revisit">${r.revisit ? `<button class="badge accent link" data-act="goto" data-tab="volunteers" title="Door-to-door status">🚪 ${r.revisit}</button>` : '<span class="muted">—</span>'}</td></tr>`).join('')}
    <tr class="tw-total"><td><b>Total</b></td><td></td><td class="r"><b>${inr(tot('paid'))}</b><div class="small muted">${tot('paidN')} families</div></td><td class="r"><b>${inr(tot('before'))}</b><div class="small muted">${tot('beforeN')} families</div></td><td class="r"><b>${tot('follow')}</b></td><td class="r"><b>${tot('revisit')}</b></td></tr>
    </tbody></table></div>
    <p class="hint" style="margin-top:8px">Drive money by tower comes from the receipt book (paid receipts with a flat). UPI payments without a flat, cash totals and Google Sheet entries are in the overall total but not split by tower. So far the drive has visited <b>known families only (door-to-known)</b>; a full door-to-door round of every flat has not started in any tower. Tap a bar to change its %. Revisit counts come from the visit sheets (towers ${V ? Object.keys(V.towers).join(', ') : '…'}).</p>`;
}
// Honour roll: special sponsors confirmed by the committee + the WH register (before the drive) + paid receipts in the drive book.
// Gupt Daan donors are never named. Corrections come from the Temple Committee (Mr. Ram).
const HONOUR_SPECIAL = [
  { donor: 'Gupt Daan 🙏', note: 'Received ₹74,000: Ghanta ₹11,000 · Nandi Ji ₹42,000 · Hanuman Ji ₹21,000', amount: 171000, committed: 'committed · ₹97,000 pending' },
  { donor: 'Shri Murali ji', note: 'Narmadeshwar Shivling', amount: 50000 },
  { donor: 'Ashok ji', note: 'Lord Shiva ₹50,000 · Nandi Ji ₹25,000 (part)', amount: 75000 },
];
const normName = n => String(n || '').toLowerCase().replace(/\b(mr|mrs|ms|shri|smt|dr|ji)\b\.?/g, '').replace(/[^a-z]/g, '');
const normFlat = f => { const m = String(f || '').toUpperCase().match(/([A-Z])\s*-?\s*0*(\d{1,3})/); return m ? `${m[1]}-${m[2].padStart(3, '0')}` : ''; };
function honourRoll() {
  const L = LG.data && !LG.data.error ? LG.data : null;
  const out = HONOUR_SPECIAL.map((x, i) => ({ ...x, order: -10 + i }));
  if (!L) return out;
  const fam = L.before.map((x, i) => ({ donor: x.name, flat: x.flat, key: normFlat(x.flat), nk: normName(x.name), amount: x.amount, before: x.amount, drive: 0, order: i }));
  L.receipts.filter(r => /^(Paid|Part)/.test(r.status) && (r.paid || 0) > 0).forEach((r, i) => {
    const k = normFlat(r.flat), nk = normName(r.name);
    const f = fam.find(x => (k && x.key === k) || (nk.length > 3 && x.nk && (x.nk.includes(nk) || nk.includes(x.nk)) && x.key[0] === k[0]));
    if (f) { if (Math.abs(f.before - r.paid) > f.before * 0.05) { f.drive += r.paid; f.amount += r.paid; } }   // same amount = the earlier gift, not a new one
    else if (!/name not written/i.test(r.name)) fam.push({ donor: r.name, flat: r.flat, key: k, nk, amount: r.paid, before: 0, drive: r.paid, order: 1000 + i });
  });
  return out.concat(fam.filter(x => x.amount > 0).sort((a, b) => b.amount - a.amount || a.order - b.order)
    .map(x => ({ donor: x.donor, note: x.flat || '', amount: x.amount, split: x.before && x.drive ? `${inr(x.before)} earlier + ${inr(x.drive)} in the drive` : '' })));
}
const honourRow = (x, i) => `<li><span class="rank">${i + 1}</span><span><b>${esc(x.donor)}</b><small>${esc(x.note)}${x.split ? ` · ${esc(x.split)}` : ''}</small></span>
    <span class="r"><b>${inr(x.amount)}</b>${x.committed ? `<small>${esc(x.committed)}</small>` : ''}</span></li>`;
// Pooja Yajman places: the 30 highest sponsors of ₹51,000 and above sit in the Day 1 / Day 2 / Day 3 pooja (10 each)
const YAJMAN_MIN = 51000, YAJMAN_SEATS = 30;
const yajmanTaken = () => Math.min(YAJMAN_SEATS, honourRoll().filter(x => (+x.amount || 0) >= YAJMAN_MIN).length);
function top10Card() {
  if (!sevaOpen()) return '';
  const taken = yajmanTaken(), left = YAJMAN_SEATS - taken;
  const days = [['Day 1 pooja', 'Top 10 sponsors'], ['Day 2 pooja', 'Sponsors 11 to 20'], ['Day 3 pooja', 'Sponsors 21 to 30']]
    .map(([d, w]) => `<div>🪔<b>${d}</b><small>${w}</small></div>`).join('');
  const levels = SPONSOR_LEVELS.map(a => `<button type="button" class="lvl" data-act="sevaPick" data-mode="any"><b>${inr(a)}</b></button>`).join('');
  return `<section class="card top10-card">
    <div class="card-h"><h2>🪔 Sit in the Prana Pratishtha pooja as Yajman</h2><span class="muted small">${left > 0 ? `${left} of ${YAJMAN_SEATS} places still open` : 'All 30 places taken'}</span></div>
    <p style="margin:0 0 10px">Sponsor <b>${inr(YAJMAN_MIN)} or more</b> and your family is invited to sit in the pooja, and your name is <b>carved on the black-stone plaque</b> beside the temple.</p>
    <div class="t10-perks">${days}<div>🪨<b>Name in black stone</b><small>every sponsor of ${inr(YAJMAN_MIN)}+</small></div></div>
    <p style="margin:12px 0 6px">Choose your seva level:</p>
    <div class="lvl-row">${levels}</div>
    <div class="row-actions" style="justify-content:flex-start;margin-top:10px"><button class="btn primary glow" data-act="sevaPick" data-mode="any">🙏 Choose my seva</button><button class="btn wa" data-act="shareSevas">💬 Invite a family</button></div>
    <p class="hint">* Terms &amp; conditions apply. Places go to the 30 highest confirmed contributions of ${inr(YAJMAN_MIN)} and above, in order; session (morning or evening) decided by the Temple Committee.</p></section>`;
}
function yajmanList() {
  loadLedger();
  const all = honourRoll();
  return `<ol class="yaj">${all.slice(0, 10).map(honourRow).join('')}</ol>
    <div class="row-actions" style="justify-content:space-between;margin-top:10px;flex-wrap:wrap">
      <button class="btn sm" data-act="honourAll">📜 See all ${all.length > 10 ? all.length + ' ' : ''}contributors</button>
      <button class="btn sm ghost" data-act="honourFix">✏️ Something not correct?</button></div>`;
}
function honourAllForm() {
  const all = honourRoll(), st = S.settings;
  openModal(`<div class="form"><h3>📜 Honour roll · every family that has given</h3>
    <p class="hint" style="margin-top:0">From the WH donor register and the drive receipt book. Gupt Daan sponsors are not named. If your name or amount is not correct, the Temple Committee will update it.</p>
    <input type="search" placeholder="Search your name or flat (e.g. L-121)" data-honour aria-label="Search contributors">
    <ol class="yaj" id="honour-list" style="margin-top:10px">${all.map(honourRow).join('')}</ol>
    <div class="actions"><button type="button" class="btn ghost wa" data-act="honourFix">✏️ Report a correction to ${esc(st.auditName)}</button><button type="button" class="btn primary" data-act="closeModal">Close</button></div></div>`, true);
}
function sevaMini() {
  const k = sevaStats();
  return `<div class="week-nums"><div><b>${lakh(k.bookedValue)}</b><span>received</span></div><div><b>${lakh(k.due)}</b><span>committed, due later</span></div><div><b>${lakh(k.open)}</b><span>still open</span></div></div>
    <div class="pbar" style="margin-top:10px"><span style="width:${Math.max(2, pctOf(k.bookedValue + k.due, k.value))}%"></span></div>
    <p class="small muted" style="margin:6px 0 0">${k.openCount} of ${k.items} sevas open · total ${lakh(k.value)} · booking closes ${fmtD(SEVA_FREEZE)}</p>`;
}
function paymentMix() {
  const st = S.settings, T = totals(), c = cashStats();
  const upi = sum(S.donations.filter(d => d.mode !== 'Cash').map(d => +d.amount || 0)), cash = c.total, drive = upi + cash;
  if (!drive) return empty('No collections yet');
  const pu = pctOf(upi, drive), pc = 100 - pu;
  const seg = (cls, v, pct, label) => `<span class="mix-seg ${cls}" style="flex:${Math.max(pct, 0.5)}" title="${label}: ${inr(v)} (${pct.toFixed(0)}%)" tabindex="0">${pct >= 14 ? `<b>${pct.toFixed(0)}%</b>` : ''}</span>`;
  return `<div class="mix">
    <div class="mix-total"><span>This drive so far</span><b>${inr(drive)}</b><small>+ ${lakh(st.opening)} received before the drive = ${lakh(T.achieved)}</small></div>
    <div class="mix-bar" role="img" aria-label="UPI ${pu.toFixed(0)} percent, cash ${pc.toFixed(0)} percent">${seg('upi', upi, pu, 'UPI / bank')}${seg('cash', cash, pc, 'Cash')}</div>
    <div class="mix-tiles">
      <div class="mix-tile"><i class="dot upi"></i><div><span>📱 UPI / bank</span><b>${inr(upi)}</b><small>${pu.toFixed(0)}% · straight into the temple's HDFC account</small></div></div>
      <div class="mix-tile"><i class="dot cash"></i><div><span>💵 Cash</span><b>${inr(cash)}</b><small>${pc.toFixed(0)}% · ${c.inHand ? `${inr(c.inHand)} with ${esc(Object.keys(c.byHolder).filter(k => !/not recorded/i.test(k)).join(', ') || st.auditName)}, to deposit` : 'all deposited ✓'}</small></div></div>
    </div></div>`;
}
function todaysDrive() {
  const ds = S.drives.filter(d => d.date === today());
  if (!ds.length) return empty(`No drive planned for today. <button class="btn sm primary" data-act="addDrive">+ Plan one</button>`);
  return ds.map(d => `<div style="display:grid;gap:6px">
    <b>${esc(d.time || '')} ${d.meet ? '· ' + esc(d.meet) : ''}</b>
    <div class="chips">${(d.towers || []).map(t => `<span class="chip">${esc(t)}</span>`).join('') || '<span class="muted small">Towers not set</span>'}</div>
    <div class="small">Volunteers: ${(d.volunteerIds || []).map(volName).filter(Boolean).map(esc).join(', ') || '<span class="muted">none yet</span>'}</div>
    <div class="small muted">Target ${inr(d.target)} · Collected so far ${inr(driveCollected(d))}</div></div>`).join('<hr style="border:0;border-top:1px solid var(--border)">');
}

/* Reload when a newer version is published (checked on open and when the tab comes back). */
(function watchUpdates() {
  if (!/^https?:$/.test(location.protocol)) return;
  const mine = (document.querySelector('script[src*="app.js"]')?.getAttribute('src') || '').split('v=')[1];
  if (!mine) return;
  const check = async () => {
    try {
      const html = await (await fetch(location.pathname + '?check=' + Date.now(), { cache: 'no-store' })).text();
      const live = (html.match(/app\.js\?v=(\w+)/) || [])[1];
      if (live && live !== mine) location.reload();
    } catch {}
  };
  setTimeout(check, 3000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
})();

/* ---------- Public ledger (assets/ledger.json, no phone numbers) ---------- */
const LG = { data: null, loading: false, q: '', sec: 'receipts', st: '' };
function loadLedger() {
  if (LG.data || LG.loading) return; LG.loading = true;
  fetch('assets/ledger.json?v=' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(d => { LG.data = d; if ((tab === 'ledger' || tab === 'volunteers' || tab === 'dashboard') && !document.querySelector('dialog[open]')) render(); })
    .catch(() => { LG.data = { error: true }; if (tab === 'ledger') render(); });
}
const ST_CLS = s => /^Paid$|Paid earlier/.test(s) ? 'good' : /Part|Pledged|Promised/.test(s) ? 'warn' : '';
RENDER.ledger = () => {
  loadLedger();
  const fs = filesSection();
  const d = LG.data;
  if (!d) return `<section class="card">${empty('Loading the ledger…')}</section>`;
  if (d.error) return `<section class="card">${empty('Could not load the ledger. Check your connection and refresh.')}</section>`;
  const R = d.receipts, paid = sum(R.map(x => x.paid)), beforeT = sum(d.before.map(x => x.amount));
  const cnt = st => R.filter(x => x.status === st).length;
  const pend = R.filter(x => /Pledged|Promised|Part/.test(x.status));
  const statuses = [...new Set(R.map(x => x.status))];
  return `
  <section class="card"><div class="card-h"><h2>📒 Temple collection ledger</h2><span class="muted small">Updated ${fmtD(d.updated)} · mobile numbers are never shown here</span></div>
    <p class="hint">Every receipt, UPI payment and earlier donation, so every family can see where we stand. Receipts that say "already paid" are listed for reference only and not counted twice. If anything about your family is wrong, message ${esc(S.settings.auditName)} on WhatsApp.</p>
    <section class="kpis" style="margin-top:12px">
      ${kpi('Before the drive', inr(beforeT), `${d.before.length} families`)}
      ${kpi('Receipt book: paid', inr(paid), `${cnt('Paid') + cnt('Part paid')} receipts`, 'good')}
      ${kpi('Promised / pledged', pend.length, 'families to follow up after 30 Nov', 'warn')}
      ${kpi('Paid earlier (reference)', cnt('Paid earlier (receipt for reference)'), 'already counted before')}
      ${kpi('UPI screenshots', inr(sum(d.upi.map(x => x.amount))), `${d.upi.length} payments`)}
    </section></section>
  <section class="card">
    <div class="filters" style="grid-template-columns:2fr 1fr 1fr">
      <input type="search" placeholder="Search name or flat (e.g. L-121)" data-lg="q" value="${esc(LG.q)}" aria-label="Search ledger">
      <select data-lg="sec" aria-label="Section">${[['receipts', 'Receipt book (drive)'], ['upi', 'UPI payments'], ['before', 'Before the drive']].map(([v, l]) => `<option value="${v}" ${LG.sec === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <select data-lg="st" aria-label="Status" ${LG.sec === 'receipts' ? '' : 'disabled'}><option value="">All statuses</option>${statuses.map(x => `<option ${LG.st === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
    </div>
    <div id="lg-list">${ledgerList()}</div>
  </section>${fs}`;
};
function ledgerList() {
  const d = LG.data, q = LG.q.trim().toLowerCase().replace(/\s+/g, '');
  const hit = x => !q || (x.name + x.flat).toLowerCase().replace(/[\s-]+/g, '').includes(q.replace(/-/g, ''));
  const tbl = (head, rows, total) => rows.length ? `<p class="small muted" style="margin:0 0 8px">${rows.length} entr${rows.length === 1 ? 'y' : 'ies'}${total != null ? ` · <b>${inr(total)}</b>` : ''}</p>
    <div class="table-wrap"><table class="rtable"><thead><tr>${head.map(h => `<th${h.r ? ' class="r"' : ''}>${h.t}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : empty('No entries match.');
  if (LG.sec === 'before') {
    const L = d.before.filter(hit);
    return tbl([{ t: 'Donor' }, { t: 'Flat' }, { t: 'Amount', r: 1 }], L.map(x => `<tr><td data-label="Donor"><b>${esc(x.name)}</b></td><td data-label="Flat">${esc(x.flat)}</td><td class="r" data-label="Amount">${inr(x.amount)}${x.note ? ` <span class="badge">${esc(x.note)}</span>` : ''}</td></tr>`), sum(L.map(x => x.amount)));
  }
  if (LG.sec === 'upi') {
    const L = d.upi.filter(hit);
    return tbl([{ t: 'Date' }, { t: 'Paid by' }, { t: 'Flat' }, { t: 'Amount', r: 1 }], L.map(x => `<tr><td data-label="Date">${fmtD(x.date)} ${esc(x.time || '')}</td><td data-label="Paid by">${esc(x.name)}</td><td data-label="Flat">${esc(x.flat || '—')}</td><td class="r" data-label="Amount"><b>${inr(x.amount)}</b></td></tr>`), sum(L.map(x => x.amount)));
  }
  const L = d.receipts.filter(x => hit(x) && (!LG.st || x.status === LG.st));
  return tbl([{ t: 'Receipt' }, { t: 'Date' }, { t: 'Name' }, { t: 'Flat' }, { t: 'Amount', r: 1 }, { t: 'Status' }, { t: 'Mode' }],
    L.map(x => `<tr><td data-label="Receipt">${esc(x.no)}</td><td data-label="Date">${x.date ? fmtD(x.date) : '—'}</td>
      <td data-label="Name"><b>${esc(x.name)}</b>${x.occ ? `<div class="small muted">${esc(x.occ)}</div>` : ''}</td><td data-label="Flat">${esc(x.flat || '—')}</td>
      <td class="r" data-label="Amount">${x.amount ? inr(x.amount) : '—'}${x.verify ? '<div class="small muted">to verify</div>' : ''}</td>
      <td data-label="Status"><span class="badge ${ST_CLS(x.status)}">${esc(x.status)}</span></td><td data-label="Mode">${esc(x.mode || '—')}</td></tr>`), sum(L.map(x => x.paid)));
}

/* ---------- Volunteer reminders: 30 minutes before each drive ---------- */
const REMIND_MIN = 30;
function driveStart(d) {
  // "7:00 PM – 9:00 PM", "7 PM", "19:00", "6.30pm" → Date of the start time (default 7 PM)
  const m = String(d.time || '').match(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/i);
  let h = 19, mi = 0;
  if (m) { h = +m[1]; mi = +(m[2] || 0); const ap = (m[3] || '').toLowerCase(); if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; if (!ap && h < 9) h += 12; }
  const dt = parseD(d.date); dt.setHours(h, mi, 0, 0); return dt;
}
const hm = dt => dt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
function remindMsg(d) {
  const st = S.settings, start = driveStart(d), vols = (d.volunteerIds || []).map(volName).filter(Boolean);
  const left = Math.round((start - new Date()) / 60000), inTxt = left > 0 && left <= 90 ? `in ${left} minutes` : d.date === today() ? 'today' : 'on ' + fmtWD(d.date);
  return [`🔔 *Reminder: Temple seva drive ${inTxt}* 🙏`, ``,
    `⏰ Starts *${hm(start)}*${d.date === today() ? ' today' : ', ' + fmtWD(d.date)}${d.meet ? ` · 📍 Meet at *${d.meet}*` : ''}`,
    `🏢 ${(d.towers || []).join(' & ') || 'Towers to be decided'}`,
    vols.length ? `🙋 Team: ${vols.join(', ')}` : null,
    ``, `Please bring: receipt book & pen · temple QR card · phone charged (film & photos ready)`,
    `Running late or can't come? Reply here so we can adjust. Har Har Mahadev 🔱`].filter(l => l !== null).join('\n');
}
function driveAlert() {
  if (!ADMIN) return '';
  const now = new Date();
  const soon = S.drives.filter(d => d.status !== 'Done' && d.date === today()).map(d => ({ d, start: driveStart(d) }))
    .filter(x => x.start - now <= 90 * 60000 && x.start - now > -60 * 60000).sort((a, b) => a.start - b.start)[0];
  if (!soon) return '';
  const mins = Math.round((soon.start - now) / 60000);
  const when = mins > 0 ? `starts in <b>${mins} min</b> (${hm(soon.start)})` : 'has started';
  return `<div class="callout ${mins <= REMIND_MIN ? 'warn' : 'info'}" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
    <span>🔔 Today's drive ${when}${soon.d.meet ? ` · meet at <b>${esc(soon.d.meet)}</b>` : ''}. ${mins > REMIND_MIN ? `Remind the team at ${hm(new Date(soon.start - REMIND_MIN * 60000))}.` : 'Send the team reminder now.'}</span>
    <button class="btn sm wa" data-act="remindDrive" data-id="${soon.d.id}">💬 Send reminder</button>
    ${'Notification' in window && Notification.permission === 'default' ? '<button class="btn sm" data-act="enableAlerts">Turn on phone alerts</button>' : ''}</div>`;
}
function icsFor(list) {
  const pad = n => String(n).padStart(2, '0'), f = dt => `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}00Z`;
  const escI = t => String(t).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const ev = list.map(d => { const a = driveStart(d), b = new Date(a.getTime() + 2 * 3600000);
    return ['BEGIN:VEVENT', `UID:${d.id}@mahadev-seva-drive`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(a)}`, `DTEND:${f(b)}`,
      `SUMMARY:${escI('🔱 Temple seva drive' + (d.towers?.length ? ' · ' + d.towers.join(' & ') : ''))}`,
      `LOCATION:${escI((d.meet ? d.meet + ', ' : '') + S.settings.society)}`,
      `DESCRIPTION:${escI('Bring receipt book, QR card and charged phone. ' + (siteLink() || ''))}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escI('Temple drive in 30 minutes' + (d.meet ? ' · meet at ' + d.meet : ''))}`, `TRIGGER:-PT${REMIND_MIN}M`, 'END:VALARM', 'END:VEVENT'].join('\r\n'); });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mahadev Seva Drive//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...ev, 'END:VCALENDAR'].join('\r\n');
}
// Phone notification 30 min before, while the site is open on this phone
const notified = new Set(); let lastAlert = null;
setInterval(() => {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const now = Date.now();
  S.drives.filter(d => d.status !== 'Done' && d.date === today()).forEach(d => {
    const lead = driveStart(d) - now;
    if (lead <= REMIND_MIN * 60000 && lead > 0 && !notified.has(d.id)) {
      notified.add(d.id);
      try { new Notification('🔔 Temple drive in ' + Math.round(lead / 60000) + ' min', { body: (d.meet ? 'Meet at ' + d.meet + '. ' : '') + 'Tap to send the team reminder.', tag: 'drive-' + d.id }).onclick = () => { window.focus(); ACTIONS.remindDrive({ id: d.id }); }; } catch {}
    }
  });
  if ((tab === 'dashboard' || tab === 'volunteers') && !document.querySelector('dialog[open]') && !document.activeElement?.matches('input,textarea,select')) {
    const html = driveAlert(); if (html !== lastAlert) { lastAlert = html; render(); }
  }
}, 60000);

/* ---------- Door-to-door status per flat (assets/visits.json + receipt book) ---------- */
const VS = { data: null, loading: false, tower: 'L' };
function loadVisits() {
  if (VS.data || VS.loading) return; VS.loading = true;
  fetch('assets/visits.json?v=' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(d => { VS.data = d; if ((tab === 'volunteers' || (tab === 'dashboard' && ADMIN)) && !document.querySelector('dialog[open]')) render(); }).catch(() => {});
}
const DOOR = [
  ['given', 'Contributed', 'good'], ['promised', 'Promised / pledged', 'warn'], ['revisit', 'Revisit', 'accent'], ['locked', 'Locked / evening', 'accent'],
  ['vacant', 'Vacant', ''], ['na', 'Not applicable / not available', ''], ['todo', 'Not visited yet', 'todo'],
];
function doorMap(tw) {
  const v = VS.data.towers[tw], L = LG.data || { receipts: [], before: [] }, m = {};
  const set = (f, k, label) => { const rank = DOOR.findIndex(x => x[0] === k), cur = m[f]; if (!cur || rank < DOOR.findIndex(x => x[0] === cur.k)) m[f] = { k, label }; };
  Object.entries(v.notes).forEach(([f, n]) => set(f, /vacant/i.test(n) ? 'vacant' : /not appl|not avail|do not/i.test(n) ? 'na' : /lock|evening/i.test(n) ? 'locked' : 'revisit', n));
  L.receipts.filter(x => x.flat.startsWith(tw + '-')).forEach(x => {
    const f = x.flat.slice(2);
    if (/^Paid|Part/.test(x.status)) set(f, 'given', x.status + (x.amount ? ' · ' + inr(x.amount) : ''));
    else if (/Pledged|Promised/.test(x.status)) set(f, 'promised', x.status);
  });
  L.before.forEach(x => String(x.flat).split(/[,&]/).forEach(p => { const mm = p.trim().match(/^([A-Z])\s*-?\s*0*(\d+)/); if (mm && mm[1] === tw) set(mm[2].padStart(3, '0'), 'given', 'Contributed before the drive · ' + inr(x.amount)); }));
  (v.flats || Object.keys(m).sort()).forEach(f => { if (!m[f]) m[f] = { k: 'todo', label: 'Not visited yet' }; });
  return m;
}
function doorStatus() {
  loadVisits(); loadLedger();
  if (!VS.data) return '';
  const tw = VS.tower, m = doorMap(tw), flats = VS.data.towers[tw].flats || Object.keys(m).sort();
  const c = k => flats.filter(f => m[f] && m[f].k === k).length;
  const floors = {}; flats.forEach(f => (floors[f.slice(0, 2)] ||= []).push(f));
  return `<section class="card"><div class="card-h"><h2>🚪 Door-to-door status</h2>
    <div class="seg">${Object.keys(VS.data.towers).map(t => `<label><input type="radio" name="vstower" value="${t}" data-vstower ${t === tw ? 'checked' : ''}> Tower ${t}</label>`).join('')}</div></div>
    <div class="legend" style="margin-bottom:10px">${DOOR.map(([k, l, cl]) => `<span><i class="door-dot ${k}"></i>${l} <b>${c(k)}</b></span>`).join('')}</div>
    ${VS.data.towers[tw].flats ? '' : '<p class="hint" style="margin-bottom:8px">Only flats with a note or a receipt are shown for this tower; send the tower\'s flat list to show every door.</p>'}
    <div class="door-grid">${Object.keys(floors).sort().reverse().map(fl => `<div class="door-floor"><span class="door-fl">${+fl}F</span>${floors[fl].map(f => `<span class="door ${m[f].k}" title="${tw}-${f}: ${esc(m[f].label)}">${f}</span>`).join('')}</div>`).join('')}</div>
    <p class="small muted" style="margin:8px 0 0">Tap and hold (or hover) a flat for details. Based on the visit sheets of ${fmtD(VS.data.updated)} and the receipt book.</p></section>`;
}

/* ---------- Donate (residents) ---------- */
const fmtPhone = p => { const d = String(p || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : p; };
function upiLink() { const st = S.settings; return st.upiQr || (st.upi ? `upi://pay?pa=${encodeURIComponent(st.upi)}&pn=${encodeURIComponent(st.temple)}&cu=INR` : ''); }
function donateCard() {
  const st = S.settings, qrOk = st.upi === REAL_SETTINGS.upi;
  return `<section class="card donate" id="donate">
    <div class="donate-grid">
      <div class="qr-box">
        ${qrOk ? `<img class="qr-img" src="assets/upi-qr-hdfc.jpg" alt="Temple UPI QR (HDFC Bank) for ${esc(st.upi)}" width="200" height="256"><button type="button" class="btn sm mobile-only qr-show" data-act="toggleQr">▦ Show QR to scan from another phone</button>` : ''}
        ${PAY_NOTE}
        <div class="upi-id"><span>${esc(st.upi)}</span> <button class="btn sm" data-act="copyUpi">📋 Copy UPI ID</button></div>
        <div class="small muted">HDFC Bank · GPay · PhonePe · Paytm · Cards</div>
      </div>
      <div class="donate-body">
        <div class="eyebrow">Donate to ${esc(st.temple)}</div>
        <h2>Scan · Pay · Send us your receipt 🙏</h2>
        <ol class="steps">
          <li>Tap <b>Donate now</b> and choose your offering, from <b>${inr(st.minDonation)}</b> or any amount your heart feels.</li>
          <li>Tap <b>Pay</b>: GPay, PhonePe or Paytm opens with the amount filled in. On a computer, scan the QR shown.</li>
          <li>Come back, attach the payment screenshot and tap <b>Submit</b>. Your thank-you receipt follows.</li>
        </ol>
        <div class="row-actions">
          <button class="btn primary big-cta" data-act="selfDonate">🙏 Donate now</button>
          <button class="btn" data-act="selfDonate">🧾 Already paid? Send receipt</button>
          <button class="btn wa" data-act="shareAudit">💬 WhatsApp ${esc(st.auditName)}</button>
          <button class="btn ghost" data-act="askReceipt">🧾 Get my receipt</button>
        </div>
      </div>
    </div>
  </section>`;
}
/* Resident donation: choose amount → pay in the UPI app from the form → come back → attach screenshot → submit.
   The form is remembered on this phone, so it is still filled in after switching to GPay / PhonePe and back. */
const DRAFT_KEY = 'templeFundDrive.donateDraft';
const draftGet = () => { try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}'); } catch { return {}; } };
const draftSet = d => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch {} };
const IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// simple person-to-account UPI request (no static merchant code/ref), which the UPI apps accept from a web link
function appLink(app, amount, note) {
  const st = S.settings, off = st.upiQr && st.upiQr.split('?')[1];
  const q = off ? off.replace(/(^|&)am=[^&]*/g, '') + (amount > 0 ? `&am=${(+amount).toFixed(2)}` : '') : `pa=${String(st.upi).toLowerCase().replace(/[^a-z0-9.@_-]/g, '')}&pn=${encodeURIComponent('WHAOWACULTURAL FUND ASSOCIATION')}${amount > 0 ? `&am=${(+amount).toFixed(2)}` : ''}&cu=INR&tn=${encodeURIComponent((note || 'Temple seva').slice(0, 50))}`;
  return { gpay: IOS ? `gpay://upi/pay?${q}` : `tez://upi/pay?${q}`, phonepe: `phonepe://pay?${q}`, paytm: `paytmmp://pay?${q}`, upi: `upi://pay?${q}` }[app];
}
const APP_NAMES = { gpay: 'GPay', phonepe: 'PhonePe', paytm: 'Paytm' };
const APP_PKG = { gpay: 'com.google.android.apps.nbu.paisa.user', phonepe: 'com.phonepe.app', paytm: 'net.one97.paytm' };
const APP_IOS = { gpay: 'gpay://', phonepe: 'phonepe://', paytm: 'paytmmp://' };
function openAppLink(app) { return IOS ? APP_IOS[app] : `intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=${APP_PKG[app]};end`; }
const PAY_NOTE = `<div class="callout warn pay-note"><b>Note:</b> For now, please use the <b>📋 Copy UPI ID</b> option to pay. Copy the UPI ID, open GPay / PhonePe / Paytm › <b>Pay UPI ID</b> › paste › enter any amount.</div>`;
const ON_PHONE = IOS || /Android|Mobile/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches;
function payApps(ctx) {
  if (!ON_PHONE) return PAY_NOTE + `<div class="callout info pay-desk"><b>📱 On a computer?</b> Open GPay / PhonePe / Paytm on your phone and <b>scan the QR code below</b>, then type the amount. <span class="small muted" id="${ctx}-pay-amt"></span></div>`;
  return PAY_NOTE + `<div class="pay-apps">
    <div class="small" style="font-weight:700;margin-bottom:6px" id="${ctx}-pay-amt">Pay</div>
    <ol class="pay-steps">
      <li>Tap your app. We copy the UPI ID and open the app:<div class="pay-app-grid">
        <button type="button" class="btn app" data-act="payApp" data-app="gpay" data-ctx="${ctx}">GPay</button>
        <button type="button" class="btn app" data-act="payApp" data-app="phonepe" data-ctx="${ctx}">PhonePe</button>
        <button type="button" class="btn app" data-act="payApp" data-app="paytm" data-ctx="${ctx}">Paytm</button></div></li>
      <li>In the app tap <b>Pay UPI ID</b> (PhonePe / Paytm: <b>To UPI ID</b> or <b>UPI ID / Number</b>), <b>paste</b> the UPI ID and type <b>any amount</b> you wish.<br><span class="small">App didn't open? Open it yourself. <button type="button" class="btn primary sm" data-act="copyUpi">📋 Copy UPI ID</button></span></li>
      <li>Pay, then come back here and attach the screenshot.</li>
    </ol>
    <div class="small muted" style="margin-top:6px">UPI ID: <b>${esc(S.settings.upi)}</b> · or <button type="button" class="link small" data-act="saveQr" data-ctx="${ctx}">save the QR</button> to scan from another phone.</div></div>`;
}
function payLink(amount, note) {
  const st0 = S.settings;
  if (st0.upiQr) { const u0 = st0.upiQr.replace(/([?&])(am)=[^&]*/g, '$1').replace(/&&+/g, '&').replace(/&$/, ''); return amount > 0 ? `${u0}&am=${(+amount).toFixed(2)}` : u0; }
  return appLink('upi', amount, note);
  const st = S.settings, base = st.upiQr || `upi://pay?pa=${encodeURIComponent(st.upi)}&cu=INR`;
  const u = base.replace(/([?&])(am|tn|pn)=[^&]*/g, '$1').replace(/&&+/g, '&').replace(/\?&/, '?').replace(/&$/, '');
  return `${u}&pn=${encodeURIComponent('WHAOWACULTURAL FUND ASSOCIATION')}${amount > 0 ? `&am=${(+amount).toFixed(2)}` : ''}&tn=${encodeURIComponent((note || 'Temple seva').slice(0, 50))}`;
}
const QR_IMG = 'assets/upi-qr-hdfc.jpg';
const qrImg = w => `<img class="qr-official" src="${QR_IMG}" alt="Temple UPI QR (HDFC Bank)" width="${w}" height="${Math.round(w * 920 / 720)}">`;
let QRLIB = null;
function loadQrLib() {
  if (QRLIB) return QRLIB;
  return QRLIB = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'; sc.onload = () => res(window.QRCode); sc.onerror = rej; document.head.appendChild(sc); });
}
function updatePayBox() {
  const f = $('#modal-body form[data-form=selfDonate]'); if (!f) return;
  const amt = Math.round(+f.amount.value || 0), who = [f.tower.value.replace('Tower ', ''), f.flat.value].filter(Boolean).join('-');
  const link = payLink(amt, `Temple seva${who ? ' ' + who : ''}`);
  const a = $('#donate-pay-amt'); if (a) a.textContent = amt > 0 ? `Pay ${inr(amt)} in 3 easy steps` : 'Pay any amount in 3 easy steps';
  const q = $('#pay-qr'); if (q && !q.querySelector('img')) q.innerHTML = qrImg(168);
  const c = $('#pay-qr-cap'); if (c) c.innerHTML = amt > 0 ? `Scan, then enter <b>${inr(amt)}</b>` : 'Scan to pay';
}
function saveDraft(extra = {}) {
  const f = $('#modal-body form[data-form=selfDonate]'); if (!f) return;
  const v = Object.fromEntries(new FormData(f)); delete v.ref;
  draftSet({ ...draftGet(), ...v, ...extra, at: Date.now() });
}
function selfDonateForm(opts = {}) {
  resetPending([]);
  const st = S.settings, d = draftGet(), back = opts.back;
  openModal(`<form class="form donate-form" data-form="selfDonate" data-nofocus>
    <h3>🙏 Donate to ${esc(st.temple)}</h3>
    ${back ? `<div class="callout good">Welcome back! If the payment went through, <b>attach the screenshot in step 3</b> and tap Submit.</div>`
      : `<p class="hint" style="margin-top:0">Three quick steps. Your details go only to the temple committee, for the receipt and audit.</p>`}
    <div class="step-h"><span>1</span> Choose your offering</div>
    <div class="chips">${[1101, 2101, ...TIERS.slice(0, 5)].map(t => `<button type="button" class="chip ${+d.amount === t ? 'on' : ''}" data-act="setAmt" data-v="${t}">${inr(t)}</button>`).join('')}</div>
    <label>Amount (₹)<input name="amount" type="number" min="1" step="1" required inputmode="numeric" placeholder="Any amount you paid, e.g. 1101" value="${esc(d.amount || '')}"></label>

    <div class="step-h"><span>2</span> Pay now</div>
    <div class="paybox">
      ${payApps('donate')}
      <div class="pay-qr-wrap"><div id="pay-qr" aria-label="UPI QR code"></div><div><div class="small" id="pay-qr-cap">Scan to pay</div>
        <div class="upi-id small"><b>${esc(st.upi)}</b> <button type="button" class="btn sm" data-act="copyUpi">Copy UPI ID</button></div>
        <div class="small muted">Payee: WHAOWACULTURAL FUND ASSOCIATION (HDFC Bank)</div></div></div>
      <details class="small"><summary>Paid another way?</summary>${radios('mode', ['UPI', 'Bank Transfer', 'Cash to volunteer'], d.mode || 'UPI')}</details>
    </div>

    <div class="step-h"><span>3</span> Your details &amp; screenshot</div>
    <label class="hp" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label>
    <div class="grid2">
      <label class="span2">Your name<input name="donor" required autocomplete="name" placeholder="e.g. Ishita Das" value="${esc(d.donor || '')}"></label>
      <label>Tower<select name="tower" required><option value="">Choose…</option>${towerOpts(d.tower || '', false)}</select></label>
      <label>Flat no.<input name="flat" required inputmode="numeric" placeholder="e.g. 082" value="${esc(d.flat || '')}"></label>
      <fieldset class="span2"><legend>I am the</legend>${radios('occupancy', ['Owner', 'Tenant'], d.occupancy || '')}</fieldset>
      <label class="span2">Mobile (WhatsApp)<input name="phone" type="tel" inputmode="tel" required autocomplete="tel" placeholder="10-digit number" value="${esc(d.phone || '')}"></label>
    </div>
    ${dropzone('Attach payment screenshot')}
    <details class="small"><summary>Add UPI transaction / UTR no. (optional)</summary><input name="ref" inputmode="numeric" autocomplete="off" aria-label="UPI transaction or UTR number"></details>
    <div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn primary">Submit 🙏</button></div></form>`);
  updatePayBox();
  if (back) setTimeout(() => { const z = $('#modal-body [data-drop]'); if (z) z.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 200);
}
function auditMsg(r) {
  const st = S.settings;
  return [`🧾 *Temple donation — receipt for audit*`, `${st.temple}`, ``,
    `Name: *${r.donor}*`, `Flat: ${r.tower} · ${r.flat} (${r.occupancy})`, `Mobile: ${r.phone}`,
    `Amount: *${inr(r.amount)}* · ${r.mode}`, r.ref ? `UPI / UTR ref: ${r.ref}` : null, `Date: ${fmtD(r.date)}`, ``,
    r.mode === 'Cash to volunteer' ? `Cash handed to a temple volunteer.` : `📎 Payment screenshot attached.`, `Har Har Mahadev 🙏`].filter(l => l !== null).join('\n');
}
function thanksScreen(r) {
  const st = S.settings, canFile = !!(UI.lastShare && navigator.canShare && navigator.canShare({ files: UI.lastShare }));
  openModal(`<div class="form thanks">
    <div class="thanks-om">🔱</div>
    <h3>Thank you, ${esc(r.donor)} ji! 🙏</h3>
    <p>Your offering of <b>${inr(r.amount)}</b> is a seva towards bringing <b>Narmadeshwar Mahadev</b> home to ${esc(st.society)}. May Mahadev bless your family.</p>
    ${r.sent ? `<div class="callout good">✅ <b>Received by the temple committee.</b> It will be added to the total once checked against the bank statement.</div>` : r.sent === false ? `<div class="callout warn">⚠ Could not send it online right now, so please use WhatsApp below.</div>` : ''}
    <div class="callout info"><b>${r.sent ? 'Optional, for audit:' : 'One last step, for audit:'}</b> send this receipt to <b>${esc(st.auditName)} (${esc(fmtPhone(st.auditPhone))})</b> on WhatsApp.
      ${canFile ? 'Tap <b>Share receipt</b>, choose <b>WhatsApp</b>, then pick ' + esc(st.auditName) + '.' : 'WhatsApp opens with your details filled in. Tap 📎 and attach your payment screenshot before sending.'}</div>
    <div class="row-actions" style="justify-content:center;flex-wrap:wrap">
      ${canFile ? `<button class="btn primary" data-act="shareReceiptFile">📤 Share receipt + screenshot</button>` : ''}
      <button class="btn ${canFile ? '' : 'primary'} wa" data-act="sendAudit">💬 WhatsApp ${esc(st.auditName)}</button>
      <button class="btn" data-act="shareFilm">🎬 Share temple film with neighbours</button>
    </div>
    <p class="small muted" style="margin-top:12px">Saved on this phone · ${fmtD(r.date)} · ${esc(r.tower)} ${esc(r.flat)}</p>
    <div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Done</button></div></div>`);
}

/* ---------- Collections ---------- */
RENDER.collections = () => {
  const f = UI.col;
  return `
  <div class="toolbar">
    <button class="btn primary" data-act="addDonation">+ Add collection</button>
    <button class="btn" data-act="addProof">📎 Upload day's receipts</button>
    <span class="spacer"></span>
    <button class="btn ghost" data-act="exportCSV">⬇ Export CSV</button>
  </div>
  <section class="card"><div class="card-h"><h2>Day-wise summary</h2><span class="muted small">Tap a day to filter the list</span></div>${daySummary()}</section>
  ${receiptsSection()}
  ${shotsSection()}
  ${onlineSection()}
  ${sheetCollections()}
  ${subsSection()}
  <section class="card" id="cash"><div class="card-h"><h2>💵 Cash collection</h2><span class="muted small">Kept separate from UPI until it reaches the temple account</span></div>${cashSection()}</section>
  <section class="card">
    <div class="card-h"><h2>All collections</h2></div>
    <div class="filters">
      <input type="search" placeholder="Search donor, flat, phone, ref…" data-filter="q" value="${esc(f.q)}" aria-label="Search">
      <input type="date" data-filter="date" value="${esc(f.date)}" aria-label="Date">
      <select data-filter="tower" aria-label="Tower"><option value="">All towers</option>${towerOpts(f.tower, false)}</select>
      <select data-filter="mode" aria-label="Mode"><option value="">All modes</option>${MODES.map(m => `<option ${m === f.mode ? 'selected' : ''}>${m}</option>`).join('')}</select>
      <select data-filter="status" aria-label="Paid"><option value="">Full & part</option>${['Full', 'Part'].map(m => `<option ${m === f.status ? 'selected' : ''}>${m}</option>`).join('')}</select>
      <button class="btn ghost sm" data-act="clearFilters">Clear</button>
    </div>
    <div id="col-list">${colList()}</div>
  </section>
  <section class="card"><div class="card-h"><h2>Daily receipt uploads</h2><button class="btn sm" data-act="addProof">+ Upload</button></div>
    <p class="hint" style="margin-bottom:10px">Upload the day's WhatsApp UPI screenshots, cash tally sheet or receipt-book photos here — kept day-wise as proof.</p>
    ${proofGallery()}
  </section>`;
};
function subsSection() {
  const list = (S.submissions || []).filter(x => !x.addedId);
  if (!list.length) return '';
  return `<section class="card"><div class="card-h"><h2>📲 Resident submissions on this phone</h2><span class="muted small">Check against the bank statement, then add to collections</span></div>
  <div class="rem-list">${list.map(x => `<div class="rem"><div><div class="who">${esc(x.donor)} · ${inr(x.amount)}</div>
    <div class="meta">${fmtD(x.date)} · ${esc(x.tower)} ${esc(x.flat)} (${esc(x.occupancy || '—')}) · ${esc(x.mode)}${x.ref ? ' · ref ' + esc(x.ref) : ''} · ${esc(x.phone)}</div>${thumbs(x.receiptIds)}</div>
    <div class="row-actions"><button class="btn sm primary" data-act="acceptSub" data-id="${x.id}">✅ Add to collections</button><button class="btn sm icon danger" data-act="delSub" data-id="${x.id}" title="Delete">🗑</button></div></div>`).join('')}</div></section>`;
}
function cashStats() {
  const cash = S.donations.filter(d => d.mode === 'Cash');
  const held = cash.filter(d => !d.depositedOn);
  const byHolder = {}; held.forEach(d => { const k = d.cashWith || d.collectedBy || 'Not recorded'; (byHolder[k] ||= []).push(d); });
  return { cash, held, byHolder, total: sum(cash.map(d => d.amount)), inHand: sum(held.map(d => d.amount)), deposited: sum(cash.filter(d => d.depositedOn).map(d => d.amount)) };
}
function cashSection() {
  const c = cashStats();
  if (!c.cash.length) return empty('No cash collections yet. When you add a collection with mode <b>Cash</b>, note who is holding it — it shows here until it is deposited.');
  const online = sum(S.donations.filter(d => d.mode !== 'Cash').map(d => d.amount));
  return `<div class="week-nums"><div><b>${inr(c.total)}</b><span>cash collected · ${c.cash.length} entries</span></div><div><b>${inr(c.deposited)}</b><span>deposited to temple account</span></div><div><b${c.inHand ? ' style="color:var(--warn)"' : ''}>${inr(c.inHand)}</b><span>still in hand</span></div><div><b>${inr(online)}</b><span>online (UPI / bank / cheque)</span></div></div>
  ${c.held.length ? `<h3 style="margin:14px 0 6px">Cash in hand — by volunteer</h3><div class="rem-list">${Object.entries(c.byHolder).sort((a, b) => sum(b[1].map(d => d.amount)) - sum(a[1].map(d => d.amount))).map(([who, list]) => `<div class="rem overdue"><div><div class="who">${esc(who)} · ${inr(sum(list.map(d => d.amount)))}</div>
    <div class="meta">${list.map(d => `${esc(d.donor)} (${esc(d.flat)}) ${inr(d.amount)} · ${d.dateFrom ? spanLabel(d) : fmtD(d.date)}`).join(' · ')}</div></div>
    <div class="row-actions"><button class="btn sm" data-act="depositCash" data-who="${esc(who)}">✅ Mark deposited today</button></div></div>`).join('')}</div>` : '<p class="small" style="margin:10px 0 0">✅ All cash has been deposited.</p>'}`;
}
function daySummary() {
  const g = {};
  S.donations.forEach(d => {
    const r = g[d.dateFrom ? d.dateFrom + '~' + d.date : d.date] ||= { n: 0, upi: 0, cash: 0, other: 0, tot: 0, rc: 0 };
    r.n++; r.tot += +d.amount || 0; r.rc += (d.receiptIds || []).length;
    if (d.mode === 'UPI') r.upi += +d.amount || 0; else if (d.mode === 'Cash') r.cash += +d.amount || 0; else r.other += +d.amount || 0;
  });
  const days = Object.keys(g).sort().reverse();
  if (!days.length) return empty('No collections yet. Tap <b>+ Add collection</b> after each visit.');
  const proofs = d => d.includes('~') ? 0 : S.dayProofs.filter(p => p.date === d).reduce((s, p) => s + p.fileIds.length, 0);
  const tot = k => sum(days.map(d => g[d][k]));
  return `<div class="table-wrap"><table style="min-width:560px"><thead><tr><th>Date</th><th class="r">Donors</th><th class="r">UPI</th><th class="r">Cash</th><th class="r">Other</th><th class="r">Total</th><th class="r">Receipts</th></tr></thead><tbody>
  ${days.map(d => { const r = g[d], sp = d.includes('~') ? d.split('~') : null; return `<tr class="click" data-act="filterDate" data-date="${sp ? sp[1] : d}">
    <td data-label="Date"><b>${sp ? `${fmtD(sp[0])} – ${fmtD(sp[1])}` : fmtWD(d)}</b>${sp ? ' <span class="muted small">not split by day</span>' : d === today() ? ' <span class="badge accent">Today</span>' : ''}</td>
    <td class="r" data-label="Donors">${r.n}</td><td class="r" data-label="UPI">${inr(r.upi)}</td><td class="r" data-label="Cash">${inr(r.cash)}</td>
    <td class="r" data-label="Other">${inr(r.other)}</td><td class="r" data-label="Total"><b>${inr(r.tot)}</b></td>
    <td class="r" data-label="Receipts">${r.rc + proofs(d)}</td></tr>`; }).join('')}
  </tbody><tfoot><tr><td data-label="">Total</td><td class="r" data-label="Donors">${tot('n')}</td><td class="r" data-label="UPI">${inr(tot('upi'))}</td><td class="r" data-label="Cash">${inr(tot('cash'))}</td><td class="r" data-label="Other">${inr(tot('other'))}</td><td class="r" data-label="Total">${inr(tot('tot'))}</td><td data-label=""></td></tr></tfoot></table></div>`;
}
function colList() {
  const f = UI.col, q = f.q.trim().toLowerCase();
  const list = S.donations.filter(d =>
    (!f.date || d.date === f.date) && (!f.tower || d.tower === f.tower) && (!f.mode || d.mode === f.mode) && (!f.status || d.status === f.status) &&
    (!q || [d.donor, d.flat, d.phone, d.ref, d.collectedBy, d.notes, d.tower].join(' ').toLowerCase().includes(q))
  ).sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));
  if (!list.length) return empty(S.donations.length ? 'No collections match these filters.' : 'No collections yet.');
  return `<p class="small muted" style="margin:0 0 8px">${list.length} entr${list.length === 1 ? 'y' : 'ies'} · <b>${inr(sum(list.map(d => d.amount)))}</b></p>
  <div class="table-wrap"><table class="rtable"><thead><tr><th>Date</th><th>Donor</th><th>Tower / Flat</th><th class="r">Amount</th><th>Paid</th><th>Mode</th><th>Collected by</th><th>Receipts</th><th></th></tr></thead><tbody>
  ${list.map(d => `<tr>
    <td data-label="Date">${d.dateFrom ? spanLabel(d) : fmtD(d.date)}</td>
    <td data-label="Donor"><b>${esc(d.donor)}</b>${d.phone ? `<div class="small muted">${esc(d.phone)}</div>` : ''}</td>
    <td data-label="Tower / Flat">${esc(d.tower)} · ${esc(d.flat)}</td>
    <td class="r" data-label="Amount"><b>${inr(d.amount)}</b>${d.status === 'Part' && d.committed ? `<div class="small muted">of ${inr(d.committed)}</div>` : ''}</td>
    <td data-label="Paid">${statusBadge(d.status)}</td>
    <td data-label="Mode">${modeBadge(d.mode)}${d.ref ? `<div class="small muted">${esc(d.ref)}</div>` : ''}</td>
    <td data-label="Collected by">${esc(d.collectedBy || '—')}</td>
    <td data-label="Receipts">${thumbs(d.receiptIds)}</td>
    <td data-label=""><div class="row-actions">
      <button class="btn sm wa" data-act="thank" data-id="${d.id}" title="Send thank-you on WhatsApp">🙏 Thank</button>
      <button class="btn sm icon" data-act="editDonation" data-id="${d.id}" title="Edit">✏️</button>
      <button class="btn sm icon danger" data-act="delDonation" data-id="${d.id}" title="Delete">🗑</button>
    </div></td></tr>`).join('')}
  </tbody></table></div>`;
}
function updateColList() { const el = $('#col-list'); if (el) { el.innerHTML = colList(); hydrate(el); } }
function proofGallery() {
  if (!S.dayProofs.length) return empty('No day-wise uploads yet.');
  const byDate = {}; S.dayProofs.forEach(p => (byDate[p.date] ||= []).push(p));
  return Object.keys(byDate).sort().reverse().map(d => `<div style="margin-bottom:14px">
    <h3 style="margin-bottom:6px">${fmtWD(d)} <span class="muted small">· ${inr(sumRange(d, d))} collected</span></h3>
    ${byDate[d].map(p => `<div style="display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;margin-bottom:6px">
      ${thumbs(p.fileIds, 'lg')}<div style="flex:1;min-width:160px" class="small">${esc(p.note || '')}</div>
      <button class="btn sm icon danger" data-act="delProof" data-id="${p.id}" title="Delete upload">🗑</button></div>`).join('')}
  </div>`).join('');
}

/* ---------- Pledges ---------- */
function remCard(p) {
  const t = today(), bal = pBal(p), late = p.reminderDate < t;
  return `<div class="rem ${late ? 'overdue' : ''}">
    <div><div class="who">${esc(p.donor)} <span class="muted small">· ${esc(p.tower)} ${esc(p.flat)}</span></div>
      <div class="meta">${p.open ? `Amount not given${p.paid ? ` (paid ${inr(p.paid)} so far)` : ''}` : `${inr(bal)} due${p.paid ? ` (paid ${inr(p.paid)} of ${inr(p.amount)})` : ''}`} · reminder ${late ? `<b>overdue since ${fmtD(p.reminderDate)}</b>` : 'today'}${p.lastReminded ? ` · last reminded ${fmtD(p.lastReminded)} (${p.remindCount || 1}×)` : ''}</div></div>
    <div class="row-actions">
      <button class="btn sm wa" data-act="remind" data-id="${p.id}">💬 Remind</button>
      <button class="btn sm" data-act="payPledge" data-id="${p.id}">₹ Record payment</button>
      <button class="btn sm ghost" data-act="snooze" data-id="${p.id}">+3 days</button>
    </div></div>`;
}
RENDER.pledges = () => {
  loadOnlineList();
  const t = today(), pend = S.pledges.filter(p => p.status === 'Pending'), due = duePledges();
  const next7 = pend.filter(p => p.reminderDate > t && p.reminderDate <= addDays(t, 7));
  const fulfilled = S.pledges.filter(p => p.status === 'Fulfilled');
  const list = S.pledges.filter(p => !UI.pledgeStatus || p.status === UI.pledgeStatus)
    .sort((a, b) => (a.reminderDate || '9').localeCompare(b.reminderDate || '9'));
  return `
  <div class="toolbar"><button class="btn primary" data-act="addPledge">+ Add pledge</button>
    ${ONLINE_URL ? `<button class="btn" data-act="reloadOnline">↻ Refresh from Google Sheet</button>` : ''}
    <span class="muted small">${!ONLINE_URL ? 'Saved on this phone only. Connect the Google Sheet to share pledges with the whole committee.' : ONL.err === 'login' ? 'Log in again with the committee password to load the Google Sheet.' : ONL.err === 'net' ? '⚠ Could not reach the Google Sheet — showing this phone\'s copy.' : ONL.at ? `📗 Live from the Google Sheet · ${new Date(ONL.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : 'Loading the Google Sheet…'}</span></div>
  <section class="kpis">
    ${kpi('Pledged, still due', inr(sum(pend.map(pBal))), `${pend.length} families${pend.some(p => p.open) ? ` · ${pend.filter(p => p.open).length} amount not given` : ''}`)}
    ${kpi('Reminders due', due.length, 'today or overdue', due.length ? 'warn' : '')}
    ${kpi('Reminders next 7 days', next7.length, inr(sum(next7.map(pBal))))}
    ${kpi('Pledges fulfilled', fulfilled.length, inr(sum(fulfilled.map(p => p.amount))), 'good')}
  </section>
  <section class="card"><div class="card-h"><h2>🔔 Send these reminders today</h2><span class="muted small">"Remind" opens WhatsApp with the message filled in and schedules the next reminder in 3 days</span></div>
    ${due.length ? `<div class="rem-list">${due.slice(0, 10).map(remCard).join('')}</div>${due.length > 10 ? `<details class="more-list"><summary>Show all ${due.length} reminders</summary><div class="rem-list">${due.slice(10).map(remCard).join('')}</div></details>` : ''}` : empty('All caught up — no reminders due today 🙏')}
  </section>
  <section class="card"><div class="card-h"><h2>All pledges</h2>
    <div class="seg">${['Pending', 'Fulfilled', 'Cancelled', ''].map(s => `<label><input type="radio" name="pf" value="${s}" data-pledge-filter ${UI.pledgeStatus === s ? 'checked' : ''}> ${s || 'All'}</label>`).join('')}</div></div>
    ${list.length ? `<div class="table-wrap"><table class="rtable"><thead><tr><th>Donor</th><th>Tower / Flat</th><th class="r">Pledged</th><th class="r">Balance</th><th>Pay by</th><th>Next reminder</th><th>Status</th><th></th></tr></thead><tbody>
    ${list.map(p => `<tr>
      <td data-label="Donor"><b>${esc(p.donor)}</b>${p.phone ? `<div class="small muted">${esc(p.phone)}</div>` : ''}${p.notes ? `<div class="small muted">${esc(p.notes)}</div>` : ''}</td>
      <td data-label="Tower / Flat">${esc(p.tower)} · ${esc(p.flat)}</td>
      <td class="r" data-label="Pledged">${p.open ? '<span class="badge warn">Amount not given</span>' : inr(p.amount)}</td>
      <td class="r" data-label="Balance"><b>${p.open ? '—' : inr(pBal(p))}</b></td>
      <td data-label="Pay by">${fmtD(p.dueDate)}</td>
      <td data-label="Next reminder">${p.status === 'Pending' ? `${fmtD(p.reminderDate)}${p.reminderDate && p.reminderDate <= t ? ' <span class="badge warn">due</span>' : ''}` : '—'}</td>
      <td data-label="Status">${statusBadge(p.status)}</td>
      <td data-label=""><div class="row-actions">
        ${p.status === 'Pending' ? `<button class="btn sm wa" data-act="remind" data-id="${p.id}">💬</button><button class="btn sm" data-act="payPledge" data-id="${p.id}">₹ Paid</button>` : ''}
        <button class="btn sm icon" data-act="editPledge" data-id="${p.id}">✏️</button>
        <button class="btn sm icon danger" data-act="delPledge" data-id="${p.id}">🗑</button></div></td></tr>`).join('')}
    </tbody></table></div>` : empty('No pledges in this view.')}
  </section>`;
};

/* ---------- Temple film ---------- */
function filmPlayer(compact = false) {
  const f = FILMS[UI.film], lang = UI.filmLang, scale = lang === 'hi' ? (f.hiScale || 1) : 1;
  return `<div class="film-ctrls">
      <div class="seg">${Object.entries(FILMS).map(([k, v]) => `<label><input type="radio" name="film" value="${k}" data-film ${UI.film === k ? 'checked' : ''}> ${v.label}</label>`).join('')}</div>
      <div class="seg"><label><input type="radio" name="filmLang" value="en" data-film-lang ${lang === 'en' ? 'checked' : ''}> English</label><label><input type="radio" name="filmLang" value="hi" data-film-lang ${lang === 'hi' ? 'checked' : ''}> हिन्दी</label></div>
    </div>
    <div class="film-frame"><video id="film" controls playsinline preload="metadata" poster="${VID + f.poster}" src="${VID + f[lang]}"></video></div>
    ${compact ? '' : `<div class="chapters">${f.chapters.map(([t, l]) => { const ts = Math.round(t * scale); return `<button class="chap" data-act="seek" data-t="${ts}"><span class="at">${Math.floor(ts / 60)}:${pad(ts % 60)}</span>${esc(l)}</button>`; }).join('')}</div>`}`;
}
RENDER.film = () => {
  const st = S.settings, T = totals();
  return `
  <section class="card film-card">
    <div class="card-h"><h2>🎬 ${esc(st.temple)} — the temple film</h2><span class="muted small">Play it during the 10-minute visit, or share it before you knock</span></div>
    ${filmPlayer()}
    <div class="row-actions" style="justify-content:flex-start;margin-top:10px">
      <button class="btn sm wa" data-act="shareFilm">💬 Share message on WhatsApp</button>
      <a class="btn sm" href="${VID + FILMS[UI.film][UI.filmLang]}" download>⬇ Download for WhatsApp</a>
    </div>
  </section>
  <section class="quote card"><div class="sk">यत्र नास्ति देवालयः, तत्र नास्ति धर्मः</div><div class="muted">"Where there is no temple, there is no dharma."</div></section>
  <div class="grid-2">
    <section class="card"><h2>What the film tells every family</h2><ul class="film-points">
      <li><b>One family.</b> 3,000+ residents across ${st.homes || 984} homes — every generation under one sky.</li>
      <li><b>A sacred space for every age.</b> Where little feet learn to fold in prayer, young hearts find stillness and elders sit in the evening light with Mahadev.</li>
      <li><b>Already happening.</b> Foundation ${st.foundationPct}% complete near the L–M–N–P towers; the Narmadeshwar Shivling has arrived; the carved pink sandstone has arrived and Rajasthani shilpkars have started setting the stone.</li>
      <li><b>Every festival, one family.</b> Ratha Yatra, Ganesh Chaturthi, Onam, Chhath, Rajyotsava — the temple becomes our home for all of them.</li>
      <li><b>Where we stand.</b> ${lakh(T.achieved)} received (${T.pct.toFixed(0)}%) — ${lakh(T.remaining)} more needed to complete Mahadev's home.</li>
      <li><b>Prana Pratishtha: date yet to be confirmed.</b> “The temple does not belong to us. We belong to the temple.”</li>
    </ul></section>
    <section class="card film-cta"><h2>Moved by the film? Be part of it 🙏</h2>
      <p class="muted" style="margin-top:0">Give any amount from ${inr(st.minDonation)}, or dedicate a seva in your family's name, booking closes ${fmtD(SEVA_FREEZE)}.</p>
      <div class="row-actions" style="justify-content:flex-start;flex-wrap:wrap">
        <button class="btn primary big-cta" data-act="selfDonate">🙏 Donate now</button>
        <button class="btn glow" data-act="goto" data-tab="seva">🪔 Choose a seva</button>
        <button class="btn wa" data-act="shareFilm">💬 Share the film</button>
      </div></section>
  </div>
  <section class="card"><h2>Tan · Man · Dhan — every form of seva is the greatest support</h2><div class="flow">
    <div class="step"><b>तन · Your time</b>Volunteer at drives, festivals, events and construction days.</div>
    <div class="step"><b>मन · Your heart</b>Your prayers, your ideas, and spreading the word to every home.</div>
    <div class="step"><b>धन · Your offering</b>Any amount from ${inr(st.minDonation)} — every rupee becomes a brick of faith.</div>
  </div><p class="hint" style="margin-top:10px">Owners · Tenants · Every age · Every community — please reach out to the Temple Committee to volunteer.</p></section>`;
};

/* ---------- Seva & sponsors ---------- */
function sevaContact() {
  const st = S.settings, ph = String(st.auditPhone).replace(/\D/g, ''), wa = ph.length === 10 ? '91' + ph : ph;
  const msg = encodeURIComponent(`Har Har Mahadev 🙏 I would like to book a seva for ${st.temple}.`);
  return `<div class="callout info seva-contact" style="margin-top:12px">
    <div><b>To book a seva, contact ${esc(st.auditName)} · ${esc(fmtPhone(st.auditPhone))}</b><br><span class="small">Pay in parts if you wish · Gupt Daan welcome</span></div>
    <div class="row-actions" style="justify-content:flex-start;margin-top:8px">
      <a class="btn sm wa" href="https://api.whatsapp.com/send?phone=${wa}&text=${msg}" target="_blank" rel="noopener">💬 WhatsApp ${esc(st.auditName)}</a>
      <a class="btn sm" href="tel:+${wa}">📞 Call ${esc(fmtPhone(st.auditPhone))}</a>
      <a class="btn sm" href="${SITE_URL}#seva" target="_blank" rel="noopener">🌐 Open seva page</a>
    </div></div>`;
}
function sevaChips(x) {
  const ss = sheetSeva(x.id), local = x.bookings.filter(b => !SEVA_PRE_LOCAL.includes(b.id));
  const chips = local.map(b => `<span class="chip vol">${esc(b.name)}${b.amount && +b.amount < x.amount ? ` · ${lakh(+b.amount)}` : ''}${b.flat ? ` · ${esc(b.tower)} ${esc(b.flat)}` : ''} ${bookingPaid(b) ? '✓' : '⏳'}<button data-act="unbookSeva" data-seva="${x.id}" data-b="${b.id}" title="Cancel booking">×</button></span>`);
  (ss ? ss.bookings : []).forEach(b => chips.push(`<span class="chip booked">🔒 ${esc(b.name)}${b.share < x.amount * x.slots ? ` · ${lakh(b.share)}` : ''}<small>${b.received >= b.share ? '✓ paid in full' : b.received ? `${lakh(b.received)} paid · next ${b.next ? fmtD(b.next) : 'soon'}` : `reserved · ${b.next ? 'pays by ' + fmtD(b.next) : 'payment to confirm'}`}</small></span>`));
  if (SEVA_GIVEN[x.id]) chips.unshift(`<span class="chip booked">🙏 Gupt Daan · ${lakh(SEVA_GIVEN[x.id])}<small>received · rest open to all</small></span>`);
  return chips.join('') || '<span class="muted small">—</span>';
}
const SEVA_PRE_LOCAL = ['b-gupt-ghanta'];
// money already received for a seva before online booking (Gupt Daan): shown as progress, the rest stays open for everyone
const SEVA_GIVEN = { seva8: 11000, seva34: 21000, seva37: 42000 }; // Gupt Daan received: Ghanta 11k, Hanuman 21k, Nandi 21k (12 Dec) + 21k (24 Dec)
// Named donors' money received (committee sheet, 24 Dec 2026). Their payments are in the Collections tab as day totals, so never also add them as bookings.
const SEVA_NAMED = { seva36: [{ name: 'Ashok ji', amount: 50000 }], seva37: [{ name: 'Ashok ji', amount: 25000 }], seva32: [{ name: 'Niladri ji', amount: 21000 }] };
const namedSum = id => (SEVA_NAMED[id] || []).reduce((a, b) => a + b.amount, 0);
// Gupt Daan has committed the whole Ghanta and Nandi Ji sevas; the balance comes in the next instalment, so they are not open to others
const SEVA_COMMIT = { seva8: 51000 }; // Gupt Daan committed the Temple Ghanta
function sevaRows(list) {
  return list.map(x => {
      const v = sevaVal(x), left = x.slots - x.bookings.length;
      return `<tr><td data-label="Seva"><b>${esc(x.name)}</b>${v.parts.length ? `<div class="small muted">Share in parts: ${v.parts.map(a => lakh(a)).join(' · ')}</div>` : ''}</td>
        <td class="r" data-label="Offering">${inr(x.amount)}${x.slots > 1 ? ` each · ${x.slots}` : ''}</td>
        <td data-label="Progress"><div class="seva-prog"><span class="pbar ${v.open ? '' : 'good'}"><span style="width:${v.pct}%"></span></span><span class="small">${v.open ? (v.booked ? `${lakh(v.booked)} reserved · <b>${lakh(v.open)} open</b>` : `<b>Open</b> · ${lakh(v.total)}`) : '🔒 Fully reserved'}</span></div></td>
        <td data-label="Sponsors"><div class="chips">${sevaChips(x)}</div></td>
        <td data-label=""><div class="row-actions">${v.open && sevaOpen() ? `<button class="btn sm primary glow" data-act="chooseSeva" data-seva="${x.id}">🙏 ${v.booked ? 'Book the open part' : 'Choose this seva'}</button>` : !v.open ? '<span class="badge good">🔒 Reserved</span>' : ''}${!ONLINE_URL && v.open && left > 0 ? `<button class="btn sm" data-act="bookSeva" data-seva="${x.id}">Book</button>` : ''}<button class="btn sm icon" data-act="editSeva" data-seva="${x.id}" title="Edit">✏️</button></div></td></tr>`;
  }).join('');
}
function loadSevaList(force) {
  if (!sheetOn() || SV.busy || (SV.list && !force)) return; SV.busy = true;
  api({ action: 'sevaList', key: adminPw() }).then(j => { SV.list = j.bookings || []; SV.err = ''; }).catch(e => { SV.err = e.message === 'unknown action' ? 'update' : 'net'; })
    .finally(() => { SV.busy = false; if (tab === 'seva' && !document.querySelector('dialog[open]')) render(); });
}
function sevaAdmin() {
  if (!sheetOn()) return '';
  loadSevaList();
  const head = `<div class="card-h"><h2>📒 Seva bookings · committee tracker</h2><button class="btn sm" data-act="reloadSeva">↻ Refresh</button></div>`;
  if (SV.err === 'update') return `<section class="card">${head}<div class="callout warn">Deploy the new Apps Script version to turn on seva bookings.</div></section>`;
  if (!SV.list) return `<section class="card">${head}${empty('Loading bookings…')}</section>`;
  const t = today(), live = SV.list.filter(b => b.status !== 'Cancelled');
  const dueSoon = live.filter(b => b.balance > 0 && b.next && b.next <= addDays(t, 7));
  return `<section class="card">${head}
    <section class="kpis" style="margin:0 0 12px">
      ${kpi('Reserved', inr(sum(live.map(b => b.share))), `${live.length} booking${live.length === 1 ? '' : 's'}`)}
      ${kpi('Received', inr(sum(live.map(b => b.received))), 'confirmed by the committee', 'good')}
      ${kpi('Balance still due', inr(sum(live.map(b => b.balance))), `${dueSoon.length} due in the next 7 days`, dueSoon.length ? 'warn' : '')}
    </section>
    ${live.length ? `<div class="table-wrap"><table class="rtable"><thead><tr><th>Seva</th><th>Sponsor</th><th>Paid</th><th>Next payment</th><th></th></tr></thead><tbody>
    ${live.sort((a, b) => (a.next || '9').localeCompare(b.next || '9')).map(b => `<tr>
      <td data-label="Seva"><b>${esc(b.seva)}</b><div class="small muted">${inr(b.share)}${b.share < b.total ? ` of ${inr(b.total)}` : ''} · ${fmtD(b.at.slice(0, 10))}</div></td>
      <td data-label="Sponsor"><b>${esc(b.name)}</b>${b.showName ? '' : ' <span class="badge">Gupt Daan</span>'}<div class="small muted">${esc(b.tower)} ${esc(b.flat)} · ${esc(fmtPhone(b.phone))}</div></td>
      <td data-label="Paid"><div class="seva-prog"><span class="pbar ${b.balance ? '' : 'good'}"><span style="width:${pctOf(b.received, b.share)}%"></span></span><span class="small">${inr(b.received)} of ${inr(b.share)}${b.paidNow && !b.received ? ` · <b>${inr(b.paidNow)} to confirm</b>` : ''}</span></div>
        ${b.files.length ? b.files.map((u, i) => `<a class="small" href="${esc(u)}" target="_blank" rel="noopener">📎 screenshot ${i + 1}</a>`).join(' ') : ''}</td>
      <td data-label="Next payment">${b.balance ? `${inr(b.balance)}<div class="small ${b.next && b.next < t ? 'bad-text' : 'muted'}">${b.next ? (b.next < t ? 'overdue since ' : 'by ') + fmtD(b.next) : 'no date'}</div>` : '<span class="badge good">Fully paid</span>'}</td>
      <td data-label=""><div class="row-actions">
        ${b.paidNow && !b.received ? `<button class="btn sm primary" data-act="svConfirm" data-id="${esc(b.id)}">✅ Confirm ${inr(b.paidNow)}</button>` : ''}
        ${b.balance ? `<button class="btn sm" data-act="svPay" data-id="${esc(b.id)}">₹ Record payment</button><button class="btn sm wa" data-act="svRemind" data-id="${esc(b.id)}">🔔 Remind</button>` : ''}
        <button class="btn sm ghost" data-act="svCancel" data-id="${esc(b.id)}">Cancel</button></div></td></tr>`).join('')}
    </tbody></table></div>` : empty('No seva bookings yet.')}</section>`;
}
function svPayForm(b) {
  openModal(`<form class="form" data-form="svPay"><input type="hidden" name="id" value="${esc(b.id)}"><h3>₹ Payment for ${esc(b.seva)} · ${esc(b.name)}</h3>
    <p class="hint" style="margin-top:0">${inr(b.received)} received of ${inr(b.share)} · balance ${inr(b.balance)}</p>
    <div class="grid2"><label>Amount received (₹)<input name="amount" type="number" min="1" max="${b.balance}" required value="${b.balance}"></label><label>Date<input name="date" type="date" value="${today()}"></label>
      <label>Mode<select name="mode"><option>UPI</option><option>Cash</option></select></label><label>UPI / UTR ref<input name="ref" inputmode="numeric"></label>
      <label class="span2">Next payment on (if a balance is left)<input name="next" type="date" value="${b.next || addDays(today(), 14)}"></label></div>
    <div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn primary">Save payment</button></div></form>`);
}
async function svUpdate(body, okMsg) {
  try { const j = await api({ action: 'sevaUpdate', key: adminPw(), by: 'Committee (website)', ...body }); if (j.summary) { try { localStorage.setItem(ONL_KEY, JSON.stringify(j.summary)); } catch {} applyOnline(j.summary); }
    SV.list = null; loadSevaList(true); loadSevaStatus(); closeModal(); render(); toast(okMsg); }
  catch (e) { toast(e.message === 'duplicate-ref' ? 'That UTR is already recorded for a seva payment' : 'Could not update the Google Sheet'); }
}
/* ---------- Donation receipts ---------- */
const ORG = { name: 'WHAOWA Cultural Fund Association', fund: 'Narmadeshwar Mahadev Temple Construction Fund', addr: 'DLF Woodland Heights, Jigani, Bengaluru, Karnataka',
  upi: 'Vyapar.169022715523@hdfcbank (HDFC Bank)' };
function inWords(n) {
  n = Math.round(+n || 0); if (!n) return 'Zero';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const t = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = x => x < 20 ? a[x] : t[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : '');
  const three = x => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
  const parts = [[1e7, 'Crore'], [1e5, 'Lakh'], [1e3, 'Thousand']]; let out = [], r = n;
  parts.forEach(([v, w]) => { if (r >= v) { out.push(three(Math.floor(r / v)) + ' ' + w); r %= v; } });
  if (r) out.push(three(r));
  return out.join(' ');
}
const RC = { token: '', data: null, err: '', busy: false, list: null, issued: {} };
function receiptDoc(r) {
  return `<article class="receipt-doc" aria-label="Donation receipt ${esc(r.no)}">
    <header class="rc-head"><div class="rc-om">🔱</div><div><div class="rc-org">${esc(ORG.name)}</div><div class="rc-fund">${esc(ORG.fund)}</div><div class="rc-addr">${esc(ORG.addr)}</div></div>
      <div class="rc-title">DONATION RECEIPT<small>Acknowledgement · for reference only</small></div></header>
    <div class="rc-meta"><div><span>Receipt no.</span><b>${esc(r.no)}</b></div><div><span>Date of issue</span><b>${fmtLong(r.issued)}</b></div><div><span>Date of payment</span><b>${fmtLong(r.date)}</b></div></div>
    <table class="rc-table"><tbody>
      <tr><th>Received with thanks from</th><td><b>${esc(r.name)}</b></td></tr>
      <tr><th>Tower / flat</th><td>${esc(r.tower)} · ${esc(r.flat)}, DLF Woodland Heights</td></tr>
      <tr><th>Registered mobile</th><td>${esc(r.phone)}</td></tr>
      <tr><th>Amount</th><td><b class="rc-amt">${inr(r.amount)}</b><div class="rc-words">Rupees ${esc(inWords(r.amount))} only</div></td></tr>
      <tr><th>Payment mode</th><td>${esc(r.mode)}${r.ref ? ` · Ref / UTR ${esc(r.ref)}` : ''}</td></tr>
      <tr><th>Paid to</th><td>${esc(r.mode === 'Cash' ? 'Temple Committee (cash, deposited to the association account)' : ORG.upi)}</td></tr>
      <tr><th>Purpose</th><td>${esc(r.purpose)}</td></tr>
    </tbody></table>
    <div class="rc-note"><b>Important:</b> ${esc(ORG.name)} is yet to obtain registration under Section 80G of the Income Tax Act, 1961. This receipt is an acknowledgement of your contribution for your reference only and <b>cannot be used to claim any tax deduction or exemption</b>.</div>
    <footer class="rc-foot"><div>This is a computer-generated receipt and does not require a signature. Verified by the Temple Committee · receipt ${esc(r.no)}.</div><div class="rc-sign">For ${esc(ORG.name)}<br><b>Temple Committee</b></div></footer>
    <div class="rc-bless">Har Har Mahadev 🙏 Thank you for your seva towards Narmadeshwar Mahadev's home.</div>
  </article>`;
}
RENDER.receipt = () => {
  const st = S.settings;
  if (RC.data) return `<section class="card rc-wrap">${receiptDoc(RC.data)}
    <div class="row-actions rc-actions"><button class="btn primary" data-act="printReceipt">⬇ Download PDF / Print</button><a class="btn" href="#dashboard">← Back to the website</a></div>
    <p class="small muted rc-actions">On a phone: tap Download, then choose “Save as PDF”.</p></section>`;
  return `<section class="card" style="max-width:520px;margin:0 auto">
    <h2>🧾 Your donation receipt</h2>
    <p class="hint" style="margin-top:0">For your security, confirm two details before the receipt opens.</p>
    ${RC.err ? `<div class="callout warn">${esc(RC.err)}</div>` : ''}
    <form class="form" data-form="receiptOpen" style="padding:0">
      <div class="grid2"><label>Last 4 digits of your mobile<input name="last4" inputmode="numeric" maxlength="4" pattern="\\d{4}" required autocomplete="off"></label>
        <label>Your flat number<input name="flat" inputmode="numeric" maxlength="6" required placeholder="e.g. 082"></label></div>
      <div class="actions"><button class="btn primary">Open my receipt</button></div></form>
    <p class="small muted">Problem opening it? WhatsApp ${esc(st.auditName)} · ${esc(fmtPhone(st.auditPhone))}.</p></section>`;
};
function receiptRequestForm() {
  const d = draftGet();
  openModal(`<form class="form" data-form="receiptAsk"><h3>🧾 Get my donation receipt</h3>
    <p class="hint" style="margin-top:0">Receipts are issued for payments the temple committee has confirmed. We will send a secure receipt link to <b>your WhatsApp number</b>.</p>
    <label class="hp" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label>
    <div class="grid2"><label class="span2">Your name<input name="name" value="${esc(d.donor || '')}" autocomplete="name"></label>
      <label>Mobile (WhatsApp) used for the donation<input name="phone" type="tel" inputmode="tel" required value="${esc(d.phone || '')}"></label>
      <label>Flat no.<input name="flat" required inputmode="numeric" value="${esc(d.flat || '')}"></label></div>
    <p class="small muted">Not under 80G: the receipt is for your reference only and cannot be used for tax deduction.</p>
    <div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn primary">Request receipt</button></div></form>`);
}
// Admin: confirmed payments that can get a receipt
function receiptCandidates() {
  const out = [];
  (ONL.items || []).filter(x => x.status === 'Added').forEach(x => out.push({ source: 'Submission', id: x.id, payIndex: 0, date: x.date, name: x.donor, flat: `${x.tower} ${x.flat}`, phone: x.phone, amount: x.amount, what: 'Resident form' }));
  (ONL.coll || []).forEach(x => { const p = x.pledgeId ? S.pledges.find(q => q.id === x.pledgeId) : null; out.push({ source: 'Collection', id: x.id, payIndex: 0, date: x.date, name: x.donor, flat: `${x.tower || ''} ${x.flat || ''}`.trim(), phone: x.phone || (p && p.phone) || '', amount: x.amount, what: x.pledgeId ? 'Pledge payment' : 'Collection' }); });
  (SV.list || []).filter(b => b.status !== 'Cancelled').forEach(b => (b.payments || []).forEach((p, i) => out.push({ source: 'Seva', id: b.id, payIndex: i, date: p.date, name: b.name, flat: `${b.tower} ${b.flat}`, phone: b.phone, amount: +p.amount, what: `Seva · ${b.seva}` })));
  return out;
}
function loadReceipts(force) {
  if (!sheetOn() || RC.busy || (RC.list && !force)) return; RC.busy = true;
  api({ action: 'receiptList', key: adminPw() }).then(j => { RC.list = j; RC.lerr = ''; }).catch(e => { RC.lerr = e.message === 'unknown action' ? 'update' : 'net'; })
    .finally(() => { RC.busy = false; if (tab === 'collections' && !document.querySelector('dialog[open]')) render(); });
}
const rcLink = t => `${SITE_URL}#receipt=${t}`;
function receiptsSection() {
  if (!sheetOn()) return '';
  loadReceipts(); loadSevaList();
  const head = `<div class="card-h"><h2>🧾 Donation receipts</h2><button class="btn sm" data-act="reloadReceipts">↻</button></div>`;
  if (RC.lerr === 'update') return `<section class="card">${head}<div class="callout warn">Deploy the new Apps Script version to turn on receipts.</div></section>`;
  if (!RC.list) return `<section class="card">${head}${empty('Loading…')}</section>`;
  const issued = RC.list.receipts.filter(r => r.status === 'Issued'), key = c => `${c.source}|${c.id}|${c.payIndex + 1}`;
  const done = new Set(issued.map(r => `${r.source}|${r.sourceId}|${r.payNo}`));
  const todo = receiptCandidates().filter(c => !done.has(key(c)) && c.amount > 0);
  const reqs = RC.list.requests.filter(r => r.status === 'New');
  const send = (phone, no, token, name) => `https://api.whatsapp.com/send?phone=91${String(phone).replace(/\D/g, '').slice(-10)}&text=${encodeURIComponent(`Har Har Mahadev 🙏 ${name} ji, thank you for your seva towards the Narmadeshwar Mahadev Temple.\nYour donation receipt ${no} is ready:\n${rcLink(token)}\nTo open it, enter the last 4 digits of this mobile number and your flat number.\n(Not an 80G receipt; for your reference only.)\n— ${S.settings.auditName}, Temple Committee`)}`;
  return `<section class="card">${head}
    <p class="hint"><b>How it works:</b> 1) a payment is confirmed → 2) tap <b>🧾 Issue receipt</b> → 3) tap <b>💬 Send to donor</b> (WhatsApp opens to the donor's own number with their private link) → 4) the donor opens it with the last 4 digits of their mobile and their flat. Receipts are only possible for <b>confirmed</b> payments. Each link opens only after the donor enters the last 4 digits of their mobile and their flat number; every open is logged.</p>
    ${reqs.length ? `<h3 style="margin:10px 0 6px">📩 Receipt requests (${reqs.length})</h3><div class="rem-list compact">${reqs.map(r => { const m = todo.concat(issued.map(i => ({ ...i, issued: true }))).filter(c => String(c.phone).slice(-10) === String(r.phone).slice(-10)); return `<div class="rem"><div><div class="who">${esc(r.name || '—')} · ${esc(fmtPhone(r.phone))} · flat ${esc(r.flat)}</div><div class="meta">${fmtD(r.at.slice(0, 10))} · ${m.length ? `${m.length} matching payment${m.length > 1 ? 's' : ''} below` : '<b>no confirmed payment with this number yet</b>'}</div></div>
      <div class="row-actions"><button class="btn sm ghost" data-act="rcReqDone" data-phone="${esc(r.phone)}">Mark handled</button></div></div>`; }).join('')}</div>` : ''}
    <h3 style="margin:14px 0 6px">Ready to issue (${todo.length})</h3>
    ${todo.length ? `<div class="rem-list compact">${todo.map(c => `<div class="rem"><div><div class="who">${esc(c.name || '—')} · ${inr(c.amount)}</div><div class="meta">${fmtD(c.date)} · ${esc(c.flat || 'no flat')} · ${c.phone ? esc(fmtPhone(c.phone)) : '<b>no mobile: add it in the sheet</b>'} · ${esc(c.what)}</div></div>
      <div class="row-actions"><button class="btn sm primary" data-act="rcIssue" data-source="${c.source}" data-id="${esc(c.id)}" data-i="${c.payIndex}" ${c.phone && c.flat ? '' : 'disabled'}>🧾 Issue receipt</button></div></div>`).join('')}</div>` : empty('Every confirmed payment has a receipt 🙏')}
    <h3 style="margin:14px 0 6px">Issued (${issued.length})</h3>
    ${issued.length ? `<div class="table-wrap"><table class="rtable"><thead><tr><th>Receipt</th><th>Donor</th><th class="r">Amount</th><th>Opened</th><th></th></tr></thead><tbody>${issued.slice().reverse().map(r => `<tr>
      <td data-label="Receipt"><b>${esc(r.no)}</b><div class="small muted">${fmtD(r.date)}</div></td><td data-label="Donor">${esc(r.name)}<div class="small muted">${esc(r.flat)} · ${esc(fmtPhone(r.phone))}</div></td>
      <td class="r" data-label="Amount">${inr(r.amount)}</td><td data-label="Opened">${r.downloads ? `${r.downloads}× · last ${new Date(r.last).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : '<span class="muted">not yet</span>'}${r.fails ? `<div class="small bad-text">${r.fails} wrong attempt${r.fails > 1 ? 's' : ''}${r.fails >= 5 ? ' · locked' : ''}</div>` : ''}</td>
      <td data-label=""><div class="row-actions"><a class="btn sm wa" href="${send(r.phone, r.no, r.token, r.name)}" target="_blank" rel="noopener">💬 Send to donor</a><button class="btn sm" data-act="rcCopy" data-token="${esc(r.token)}">🔗 Copy link</button><a class="btn sm" href="${rcLink(r.token)}" target="_blank" rel="noopener">👁 Open</a><button class="btn sm ghost" data-act="rcCancel" data-no="${esc(r.no)}">Cancel</button></div></td></tr>`).join('')}</tbody></table></div>` : empty('No receipts issued yet.')}
  </section>`;
}
// One practical seva section: grouped by sponsorship category from the committee tracker (23 Dec 2026)
function sevaItem(x) {
  const v = sevaVal(x);
  const given = (typeof SEVA_GIVEN !== 'undefined' && SEVA_GIVEN[x.id]) ? SEVA_GIVEN[x.id] : 0;
  const ss = typeof sheetSeva === 'function' ? sheetSeva(x.id) : null;
  const names = [...(given ? [`Gupt Daan ${lakh(given)}`] : []), ...(SEVA_NAMED[x.id] || []).map(n => `${n.name} ${lakh(n.amount)}`), ...((ss && ss.bookings) ? ss.bookings.map(b => `${b.name} ${lakh(b.share)}`) : [])];
  const status = x.status || '';
  const isConfirm = /confirm/i.test(status);
  const isPlaceholder = /placeholder|tbd/i.test(status);
  const tag = (x.slots === 0) ? 'Qty TBD' : (isConfirm ? 'Confirm' : (isPlaceholder ? 'Placeholder' : ''));
  const tagCls = (x.slots === 0 || isConfirm) ? 'warn' : 'muted';
  const note = x.note ? esc(x.note) : '';
  const qtyLabel = x.slots > 1 ? ` <span class="sv-tag">${x.slots} slots</span>` : (x.slots === 0 ? ' <span class="sv-tag warn">Qty TBD</span>' : '');
  const amt = x.slots > 0 ? inr(x.amount * x.slots) : `${inr(x.amount)} / unit`;
  const sub = x.slots > 0
    ? (v.open ? (v.booked ? `${lakh(v.booked)} given - <b>${lakh(v.open)} open</b>` : '<b>Open for sponsorship</b>') : 'Fully sponsored')
    : '<b>Qty to be confirmed in meeting</b>';
  return `<div class="sv-row ${v.open ? '' : 'full'} ${isConfirm || isPlaceholder || x.slots===0 ? 'tbd' : ''}">
    <div class="sv-main">
      <div class="sv-name"><b>${esc(x.name)}</b>${qtyLabel}${tag && x.slots !== 0 ? ` <span class="sv-tag ${tagCls}">${tag}</span>` : ''}</div>
      ${v.booked && x.slots > 0 ? `<div class="sv-bar"><span style="width:${Math.max(4, v.pct)}%"></span></div>` : ''}
      <small>${sub}${names.length ? ` - ${esc(names.join(', '))}` : ''}${v.parts && v.parts.length ? ` - can be shared: ${v.parts.map(a => lakh(a)).join(' / ')}` : ''}</small>
      ${note ? `<small class="muted" style="display:block;margin-top:2px">${note}</small>` : ''}
    </div>
    <div class="sv-side"><b>${amt}</b>${v.open && x.slots > 0 && sevaOpen() ? `<button class="btn sm primary" data-act="chooseSeva" data-seva="${x.id}">Choose</button>` : ''}</div>
  </div>`;
}
RENDER.seva = () => {
  loadSevaStatus.done || (loadSevaStatus(), loadSevaStatus.done = true);
  const st = S.settings;
  const all = (S.sevas || []).filter(x => !x.hidden);
  const idols = (S.idols || []);
  const total = sum(all.map(x => (x.slots || 0) * (x.amount || 0)));
  const given = sum(all.map(x => sevaVal(x).booked));
  const openAmt = Math.max(0, total - given);
  const ph = String(st.auditPhone || '').replace(/\D/g, ''), wa = ph.length === 10 ? '91' + ph : ph;
  const cats = ['Construction & Structure', 'Sacred Idols & Fittings', 'Utilities & Infrastructure', 'Pooja & Events'];
  const catEmoji = { 'Construction & Structure': '🛕', 'Sacred Idols & Fittings': '🪔', 'Utilities & Infrastructure': '⚡', 'Pooja & Events': '🌸' };
  const groups = cats.map(c => {
    const items = all.filter(x => x.cat === c);
    const catTotal = sum(items.map(x => (x.slots || 0) * (x.amount || 0)));
    return { name: c, icon: catEmoji[c] || '', items, catTotal };
  }).filter(g => g.items.length);
  const known = new Set(cats);
  const other = all.filter(x => !known.has(x.cat));
  if (other.length) groups.push({ name: 'Other', icon: '📌', items: other, catTotal: sum(other.map(x => (x.slots||0)*(x.amount||0))) });
  const sponsoredIdols = idols.filter(x => x.sponsor && !x.amount);

  return `
  ${sevaAdmin()}
  <section class="card seva-one">
    <div class="card-h"><h2>Sponsorship List (Tentative)</h2><span class="muted small">Committee review: 23 Dec 2026</span></div>
    <p class="hint" style="margin:0 0 10px">Narmadeshwar Shivling Temple construction &amp; 5-day inauguration pooja. Amounts marked "Confirm/Placeholder" will be finalized after vendor quotes / committee decision.</p>
    <div class="sv-total"><span class="pbar"><span style="width:${Math.max(2, pctOf(given, total))}%"></span></span><small>${lakh(given)} received of <b>${lakh(total)}</b> target - <b>${lakh(openAmt)} open</b> (excl. Large Pillars qty TBD)</small></div>
    <div class="week-nums" style="margin:10px 0 6px">
      <div><b>${lakh(total)}</b><span>Total target</span></div>
      <div><b>${all.length}</b><span>Items</span></div>
      <div><b>${sum(all.map(x=>x.slots||0))}</b><span>Total slots</span></div>
    </div>
    <details class="small" style="margin:0 0 10px"><summary>Key items to confirm at the 23 Dec committee meeting</summary>
      <ul style="margin:6px 0 0;padding-left:18px">
        <li><b>Large Pillars (Item 18):</b> Qty TBD (set to 0) @ Rs 1.50L each - excluded from total until finalized (e.g. 4 pillars = +Rs 6.00L).</li>
        <li><b>Small Pillars - 2 (Item 19):</b> Rs 1.00L assumed total for both; confirm if per pillar (+Rs 1.00L).</li>
        <li><b>Nandi &amp; Trishul (Items 13-14):</b> Rs 51,000 each assumed; confirm if combined Rs 51,000 (-Rs 51,000).</li>
        <li><b>Shikhar &amp; Kalash (Item 3):</b> Combined Rs 1.51L; confirm if split separately.</li>
        <li><b>Yajman Top 30 (Item 26):</b> 30 slots @ Rs 51,000 = Rs 15.30L; confirm rate and total slots.</li>
        <li><b>Burma Teak Doors (Items 1-2):</b> Rs 2.15L each; verify dimensions, timber quote &amp; 18% GST.</li>
        <li><b>Placeholder Rs 51k items (17, 20-25):</b> confirm against vendor quotes; consider adding Pandit dakshina, sound/PA, CCTV, gate, plaques.</li>
      </ul>
    </details>
    ${groups.map(g => `
      <h3 class="sv-h">${g.icon} ${esc(g.name)} <span class="muted small" style="font-weight:400">(${g.items.length} items - ${lakh(g.catTotal)})</span></h3>
      <div class="sv-list">${g.items.map(sevaItem).join('')}</div>
    `).join('')}
    ${sponsoredIdols.length ? `<h3 class="sv-h">🙏 Already Sponsored (Murtis)</h3><div class="sv-list">${sponsoredIdols.map(x => `<div class="sv-row sponsored"><div class="sv-main"><b>${esc(x.name)}</b><small>Sponsored - ${esc(x.sponsor)}</small></div><div class="sv-side">${x.name === 'Narmadeshwar Shivling' ? '<b>Rs 50,000</b>' : '<b>Sponsored</b>'}</div></div>`).join('')}</div>` : ''}
    <p class="sv-any-line">Any amount is seva too. <button class="link" data-act="selfDonate">Donate any amount &gt;</button></p>
    <div class="row-actions sv-contact"${ADMIN ? '' : ' hidden'}><a class="btn sm wa" href="https://api.whatsapp.com/send?phone=${wa}&text=${encodeURIComponent(`Har Har Mahadev, I would like to sponsor a seva for ${st.temple}.`)}" target="_blank" rel="noopener">Questions? WhatsApp ${esc(st.auditName)}</a><button class="btn sm wa" data-act="shareSevas">Invite a family</button></div>
    <p class="hint">* Tentative schedule (more or less) subject to committee review. Items marked "Confirm Qty/Unit" or "Placeholder (Rs 51k)" need final confirmation. Large Pillars qty is TBD (set to 0) and excluded from total until finalized. Every rupee is receipted.</p>
  </section>
  ${ADMIN ? `<section class="card"><h2>Admin - seva tools</h2><div class="row-actions" style="justify-content:flex-start"><button class="btn sm" data-act="addSeva">+ Add seva item</button><a class="btn sm" href="assets/seva-slide.jpg" download="Temple-seva-slide.jpg">Seva slide</a><a class="btn sm" href="assets/mahotsav-seva-slide.jpg" download="Prana-Pratishtha-seva-slide.jpg">Mahotsav slide</a></div>
    <div class="rem-list" style="margin-top:10px">${(S.idols || []).map(x => `<div class="rem"><div><div class="who">${esc(x.name)}${x.amount ? ` - ${inr(x.amount)}` : ''}</div><div class="meta">${x.sponsor ? `Sponsored by <b>${esc(x.sponsor)}</b>` : 'Open'}</div></div><div class="row-actions"><button class="btn sm" data-act="setIdol" data-id="${x.id}">${x.sponsor ? 'Edit' : 'Assign sponsor'}</button></div></div>`).join('')}</div></section>` : ''}`;
};

/* ---------- Volunteers & drives ---------- */
function driveCard(d) {
  const t = today(), st = S.settings, dd = parseD(d.date);
  const vols = (d.volunteerIds || []).map(id => S.volunteers.find(v => v.id === id)).filter(Boolean);
  const need = Math.max(0, (+st.minVols || 0) - vols.length);
  const others = S.volunteers.filter(v => !(d.volunteerIds || []).includes(v.id));
  const wd = DAYS[dd.getDay()];
  return `<article class="drive">
    <div class="drive-date"><b>${dd.getDate()}</b><span>${dd.toLocaleDateString('en-IN', { month: 'short' })}</span><small>${wd}</small></div>
    <div class="drive-body">
      <div class="drive-h"><h3>${esc(d.time || 'Time TBD')}${d.meet ? ' · ' + esc(d.meet) : ''}</h3>
        ${d.date === t ? '<span class="badge accent">Today</span>' : ''}
        ${d.status === 'Done' ? '<span class="badge good">Done</span>' : need ? `<span class="badge warn">Need ${need} more volunteer${need > 1 ? 's' : ''}</span>` : '<span class="badge good">Fully staffed</span>'}</div>
      <div class="chips">${(d.towers || []).map(x => `<span class="chip">${esc(x)}</span>`).join('') || '<span class="muted small">No towers selected</span>'}</div>
      <div class="small muted">Target ${inr(d.target)} · Collected ${inr(driveCollected(d))}${d.notes ? ' · ' + esc(d.notes) : ''}</div>
      <div class="chips">
        ${vols.map(v => `<span class="chip vol">🙋 ${esc(v.name)}<button data-act="unjoin" data-drive="${d.id}" data-vol="${v.id}" title="Remove" aria-label="Remove ${esc(v.name)}">×</button></span>`).join('')}
        ${others.length ? `<select data-join="${d.id}" aria-label="Add volunteer"><option value="">+ Add volunteer…</option>${others.map(v => `<option value="${v.id}">${esc(v.name)}${(v.avail || []).includes(wd) ? ' ✓ ' + wd : ''}</option>`).join('')}</select>` : ''}
      </div>
      <div class="row-actions" style="justify-content:flex-start">
        <button class="btn sm wa" data-act="shareDrive" data-id="${d.id}">💬 Share & ask to join</button>
        ${d.status !== 'Done' && d.date >= t ? `<button class="btn sm wa" data-act="remindDrive" data-id="${d.id}">🔔 30-min reminder</button><button class="btn sm" data-act="icsDrive" data-id="${d.id}">📅 Add to calendar</button>` : ''}
        ${d.status !== 'Done' ? `<button class="btn sm" data-act="driveDone" data-id="${d.id}">✓ Mark done</button>` : ''}
        <button class="btn sm icon" data-act="editDrive" data-id="${d.id}">✏️</button>
        <button class="btn sm icon danger" data-act="delDrive" data-id="${d.id}">🗑</button>
      </div>
    </div></article>`;
}
/* ---------- Works & quotations (admin only). Contacts are encrypted with the committee password,
   so phone numbers never appear in the public website code. ---------- */
const WORKS_ENC = {"s": "StFnsCsRl44fpaCUW8Q/Jw==", "i": "oreeWU4INb2CshN7", "c": "6fzWKsw7UAg/xXiuZVJY/icWYGD0l/pMJWXlIriNiWr/66wmn4fTNcL+gWY9TmgOhPAdj8V6XodAE073DIp1j1HIt7w1mse+Qkis5yEU0XILj6ApAQLuKyzeDkjj3fGXRWv0Mcw3UPrm85aA47QJ1bYR/jus1r2Ni+mViz3Vr1hFFxuTVwra49pSNwsB/bzCSfhoxHA53djqs9YXYwUJXYmUJE2sUxJ4I32Em689uuPaj5NH3soV0xOIMfiSdV7NgC9EBh9Q+KnBE3IuT793v5Xop+Me4PIWaWdEzOy6TqTGNeONEE/3L+fJcRVPpzLHAr0K8KUAcbDqzmt32wT6KL7dcgj+TRiEsxN9GHwGvx7bRCLCF9I9ccgvh+l19xIHklgaM63BOchjdJNP+2yTxkq/A3rOwXEODvb6LHOdT3/dTJK3F/1mzz1/k8Qo9X5L940eV9SeBshz7yO4dcZDf4rf6cBh01+AkG6P+ZkFWk71OgQlfd3ebWXTS/+j7bNFYxjn2bcdq9l8UhGtDY0nDyDAgjaqGASK0iXRt7Reeo7LQWa4t8npzH7k+BNeQfMg2oWMjSpgJnmFSAcZ5lXTTzXd59Uh2Cg13j78WHtb3Fb0wXeoG+TRsnr33UboKrSSa7UWuGOyQbWFT0wLQnLAQ60snEKTmBzyuB+hxNrQ6YYPGJJE0Ww9puLzOk5ojrDJcoiQ82ZhLr14JcjQCoC2swROS+E14/UqCDhyv0uj0PMvOZxln8PuC90BHPr2PiQDlFh+qEbb/hBbOKaH0zB/m5+zV+yc7KQ68Ww5rFQQRcJVGTZyoyrnVvKbbfGnDsppQ8tbb8yyRtBIB5WhJ7kScJDU/CubwP+73vr/qiSS4TyTnAG3TomolIZVWTEgv5PGmcH7qIr8ubB4gEYNnRSBjmChelF+xVdC7EWJx4tkXuRwK7ugUIJP3YsUWNsVyJMp8BWIUWs7W2pi+wmgTTnTm3PCVcob/kWb46Zv457P1O8qy0DUmat37DrkeOlXOTGdU3bdndb9MVZtRSJsJMpOsVqHGhLuGo3E0jjBpProSq38GV06MSijbZlcgIC+fsDP7A2HTHINzD1Fk4EORj+VJHKmr84Zau+rli0EgE8rCMrZ7vsHV4xO1gbkxfX3ZQo/vdRSTnmGHtGVoCrE/1Wz/y/i53tPXTgO+oGgQEjz5/IJEc+3d1ITnIrnw3CnrarfIzxn/hk0rlyKCPQjfLOLHytpNvdWt2V6pYKko7k8SFiEU02qJPITNVAJ/D6Q5hUrgeeRvMZJoVh4JIooFC1kqAKs9pURpqlMv7jXeWLLe+S6o44yG1Qz/0oNsdMkUOQju/exvLJusSMZv6/bR9tzvbkB2huUHQNmuYB8wkTiTx++UFh4BvmHboHw7q+YO5/eINueXyBuf1ZruoywTH+G34Cl/dpozB70sC74Xmc4F8gd6lXtNWTOGIQz7y2P8kwKyMjMgCX10c/zaIf5pG0NMXfys8f6xQ0NRIP2CAmhbOmpv+1iIaQc4Ysa4/9e8SkEKsz3Mbo7h1h12FN00LgqkeaPemM0Zu8SBtnGUUiVtc+AkNb8EPk/AD0DzbSdYrMMga+Y/YDmD3rlY3G2PL1YlePqVSNN02+tzkBJOcUvpn6PO6XGoyoTwPtodOZcsp1Ac+TpE8SPhgBG7anBmFDIoa1qwKUjR7MPaalqB9oiGDtc570x3CilZVJME/+T/Fdv2/YH7qQGgPx74P+v+qG8MLhdnJbEJCXbxbJr5GUCG3BEHwFQMjQkNYGde3gFLBDad+G6LxgShybmnqIpKCOahAUJiiq9O7/rEzImIKBF5u8oHasXhmdlgzlBtKqchdY/3n12pcSLfKtSMSL9jNWJAxin6mdcOeDBBTsgC1T7Y7Zcxw0aXJ3QeGawIPwzVvm677cTjA9UNb/7M5Gf0tdrCIwbK0Y2C2WJvgC7EvDMUcemvOgwGkuf8gZsr+vPNzGEF5Gv2In4MveMBsh0NQef1tvsgpK0F9oOsucRbyczwaNX4huuMKm6Ju0hAKe06alNEnCXfwgTyQQgtZTaOY3lu210b9rTRVsrjMQsyfTQDlUaPrv5PiDa6rj+hnegkdLt"};
const WK = { data: null, err: '', busy: false };
async function loadWorks() {
  if (WK.data || WK.busy || !ADMIN) return; const pw = adminPw(); if (!pw) { WK.err = 'login'; return; }
  WK.busy = true;
  try {
    const b = x => Uint8Array.from(atob(x), c => c.charCodeAt(0));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b(WORKS_ENC.s), iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    WK.data = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(WORKS_ENC.i) }, key, b(WORKS_ENC.c)))); WK.err = '';
  } catch (e) { WK.err = 'login'; }
  WK.busy = false; if (tab === 'volunteers' && !document.querySelector('dialog[open]')) render();
}
function worksSection() {
  if (!ADMIN) return '';
  loadWorks();
  const head = `<div class="card-h"><h2>🏗️ Works &amp; quotations</h2><span class="muted small">Crane, civil and site works for the Prana Pratishtha · committee only</span></div>`;
  if (WK.err === 'login') return `<section class="card">${head}${empty('Log in again with the committee password to see the contractors. <button class="btn sm" data-act="adminLogin">Log in</button>')}</section>`;
  if (!WK.data) return `<section class="card">${head}${empty('Loading…')}</section>`;
  const W = WK.data, wa = (ph, msg) => `https://api.whatsapp.com/send?phone=${ph.replace(/\D/g, '')}&text=${encodeURIComponent(msg)}`;
  const quote = v => `Namaste ${v.name.replace(/\s*\(.*\)/, '')} 🙏 This is from the Narmadeshwar Mahadev Temple committee, DLF Woodland Heights. Please share your quotation (hourly and per-day rates) for: crane service to unload and place the carved stone (arriving in the 2nd week of December), and civil / fabrication / painting works. Thank you.`;
  return `<section class="card">${head}
    <div class="task-list">${W.tasks.map(t => `<article class="task">
      <div class="task-h"><b>${esc(t.work)}</b><span class="badge warn">${esc(t.status)}</span></div>
      <p class="small muted">${esc(t.note)}</p>
      <div class="task-meta"><span class="chip vol">🙋 ${esc(t.owner)}</span><span class="small">📅 Do by <b>${fmtD(t.due)}</b>${t.due && t.due < today() ? ' <span class="badge hot">overdue</span>' : ''}</span></div>
    </article>`).join('')}</div>
    <h3 style="margin:14px 0 8px">Contractors to ask for quotations</h3>
    <div class="rem-list">${W.vendors.map(v => `<div class="rem"><div><div class="who">${esc(v.name)} · <span class="muted small">${esc(fmtPhone(v.phone))}</span></div><div class="meta">${esc(v.trade)} · for ${esc(v.for)}</div></div>
      <div class="row-actions"><a class="btn sm" href="tel:${esc(v.phone)}">📞 Call</a><a class="btn sm wa" href="${wa(v.phone, quote(v))}" target="_blank" rel="noopener">💬 Ask for quotation</a></div></div>`).join('')}</div>
    <h3 style="margin:14px 0 8px">Support on costing &amp; construction</h3>
    <div class="rem-list">${W.support.map(v => `<div class="rem"><div><div class="who">${esc(v.name)} · <span class="muted small">${esc(fmtPhone(v.phone))}</span></div><div class="meta">${esc(v.role)}</div></div>
      <div class="row-actions"><a class="btn sm" href="tel:${esc(v.phone)}">📞 Call</a><a class="btn sm wa" href="${wa(v.phone, 'Namaste Sonali ji 🙏 Need your help on costing for a temple construction quotation:')}" target="_blank" rel="noopener">💬 WhatsApp</a></div></div>`).join('')}</div>
    <div class="callout info" style="margin-top:12px"><b>Before you agree a price</b><ul class="small" style="margin:6px 0 0;padding-left:18px">${W.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
  </section>`;
}
RENDER.volunteers = () => {
  const t = today(), wd = DAYS[parseD(t).getDay()];
  const upcoming = S.drives.filter(d => d.date >= t).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
  const past = S.drives.filter(d => d.date < t).sort((a, b) => b.date.localeCompare(a.date));
  const inToday = new Set(S.drives.filter(d => d.date === t).flatMap(d => d.volunteerIds || []));
  const availToday = S.volunteers.filter(v => (v.avail || []).includes(wd) && !inToday.has(v.id));
  const short = upcoming.filter(d => (d.volunteerIds || []).length < (+S.settings.minVols || 0)).length;
  const collectedBy = n => sum(S.donations.filter(d => (d.collectedBy || '').trim().toLowerCase() === n.trim().toLowerCase()).map(d => d.amount));
  return `
  <div class="toolbar"><button class="btn primary" data-act="addDrive">+ Plan a drive</button><button class="btn" data-act="addVolunteer">+ Add volunteer</button><button class="btn" data-act="icsAll">📅 All drives to calendar</button></div>
  ${driveAlert()}
  ${worksSection()}
  ${doorStatus()}
  <section class="kpis">
    ${kpi('Volunteers', S.volunteers.length, `${availToday.length + inToday.size} available today`)}
    ${kpi('Upcoming drives', upcoming.length, `${upcoming.filter(d => d.date === t).length} today`)}
    ${kpi('Drives short of volunteers', short, `minimum ${S.settings.minVols} per drive`, short ? 'warn' : '')}
    ${kpi('Drives done', S.drives.filter(d => d.status === 'Done').length, '')}
  </section>
  <section class="card"><div class="card-h"><h2>Upcoming drives — join one!</h2><span class="muted small">✓ in the dropdown = volunteer is usually free that day</span></div>
    ${upcoming.length ? upcoming.map(driveCard).join('') : empty('No drives planned yet. Tap <b>+ Plan a drive</b>.')}
  </section>
  ${availToday.length ? `<section class="card"><h2>Free today (${wd}) but not in a drive</h2><div class="chips">
    ${availToday.map(v => `<span class="chip">${esc(v.name)} ${v.phone ? `<button data-act="inviteVol" data-id="${v.id}" title="Invite on WhatsApp">💬</button>` : ''}</span>`).join('')}</div></section>` : ''}
  <section class="card"><div class="card-h"><h2>Volunteer directory (${S.volunteers.length})</h2></div>
    ${S.volunteers.length ? `<div class="table-wrap"><table class="rtable"><thead><tr><th>Name</th><th>Phone</th><th>Lives in</th><th>Role</th><th>Free on</th><th>Assigned towers</th><th class="r">Drives</th><th class="r">Collected</th><th></th></tr></thead><tbody>
    ${S.volunteers.map(v => `<tr>
      <td data-label="Name"><b>${esc(v.name)}</b>${v.slot ? `<div class="small muted">${esc(v.slot)}</div>` : ''}</td>
      <td data-label="Phone">${esc(v.phone || '—')}</td>
      <td data-label="Lives in">${esc(v.tower || '')} ${esc(v.flat || '')}</td>
      <td data-label="Role"><span class="badge accent">${esc(v.role || 'Volunteer')}</span></td>
      <td data-label="Free on">${(v.avail || []).length === 7 ? 'All days' : (v.avail || []).join(', ') || '—'}</td>
      <td data-label="Assigned towers">${(v.towers || []).map(esc).join(', ') || '—'}</td>
      <td class="r" data-label="Drives">${S.drives.filter(d => (d.volunteerIds || []).includes(v.id)).length}</td>
      <td class="r" data-label="Collected">${inr(collectedBy(v.name))}</td>
      <td data-label=""><div class="row-actions">${v.phone ? `<button class="btn sm wa" data-act="inviteVol" data-id="${v.id}" title="WhatsApp">💬</button>` : ''}
        <button class="btn sm icon" data-act="editVolunteer" data-id="${v.id}">✏️</button><button class="btn sm icon danger" data-act="delVolunteer" data-id="${v.id}">🗑</button></div></td></tr>`).join('')}
    </tbody></table></div>` : empty('No volunteers added yet.')}
  </section>
  ${past.length ? `<details class="card"><summary>Past drives (${past.length})</summary>${past.map(driveCard).join('')}</details>` : ''}`;
};

/* ---------- Polls ---------- */
function pollCard(p) {
  const total = p.votes.length;
  const counts = p.options.map(o => p.votes.filter(v => v.optionId === o.id).length);
  const top = Math.max(0, ...counts);
  return `<section class="card poll">
    <div class="card-h" style="margin:0"><span class="badge accent">${esc(p.audience)}</span>${p.closed ? '<span class="badge">Closed</span>' : '<span class="badge good">Open</span>'}</div>
    <div class="poll-q">${esc(p.question)}</div>
    ${p.options.map((o, i) => `<div class="opt ${counts[i] && counts[i] === top ? 'lead' : ''}">
      <div class="opt-h"><span>${esc(o.text)}</span><span class="cnt">${counts[i]} · ${pctOf(counts[i], total).toFixed(0)}%
        <button class="btn sm wa" data-act="pollRemind" data-poll="${p.id}" data-opt="${o.id}" ${counts[i] ? '' : 'disabled'} title="Send reminder to these voters">💬 Remind</button></span></div>
      <div class="pbar"><span style="width:${pctOf(counts[i], total)}%"></span></div></div>`).join('')}
    <div class="small muted">${total} vote${total === 1 ? '' : 's'}</div>
    <div class="row-actions" style="justify-content:flex-start">
      ${p.closed ? '' : `<button class="btn sm primary" data-act="addVote" data-poll="${p.id}">+ Record vote</button>`}
      <button class="btn sm wa" data-act="sharePoll" data-poll="${p.id}">Share in group</button>
      <button class="btn sm" data-act="pollVoters" data-poll="${p.id}">Voters</button>
      <button class="btn sm ghost" data-act="togglePoll" data-poll="${p.id}">${p.closed ? 'Reopen' : 'Close'}</button>
      <button class="btn sm icon" data-act="editPoll" data-poll="${p.id}">✏️</button>
      <button class="btn sm icon danger" data-act="delPoll" data-poll="${p.id}">🗑</button>
    </div></section>`;
}
RENDER.polls = () => `
  <div class="toolbar"><button class="btn primary" data-act="addPoll">+ New poll</button>
    <span class="muted small">Share a poll in the society WhatsApp group, record replies here, then send a reminder to everyone who picked an option.</span></div>
  ${S.polls.length ? `<div class="grid-cards">${S.polls.map(pollCard).join('')}</div>` : empty('No polls yet.')}`;

/* ---------- Weekly plan ---------- */
RENDER.plan = () => {
  const st = S.settings, T = totals(), W = weeksData(), t = today();
  const assigned = new Set(W.flatMap(w => w.towers)), ts = towerStats();
  const unplanned = st.towers.filter(x => !assigned.has(x) && !ts[x]?.count);
  const days = []; for (let d = t; d <= st.deadline; d = addDays(d, 1)) days.push(d);
  return `
  <div class="toolbar"><button class="btn primary" data-act="autoPlan">✨ Auto-plan weeks</button>
    <button class="btn wa" data-act="shareLedger">💬 Share weekly ledger</button>
    <button class="btn" data-act="addDrive">+ Plan a drive</button>
    <span class="muted small">Auto-plan splits the remaining amount by days and spreads towers (least-covered first) across the weeks.</span></div>
  <section class="kpis">
    ${kpi('Remaining to raise', lakh(T.remaining), `${T.daysLeft} days · ${inr(T.perDay)}/day`)}
    ${kpi('Weeks left', W.length, W.length ? `${fmtD(W[0].start)} → ${fmtD(st.deadline)}` : '')}
    ${kpi('Towers not yet planned', unplanned.length, unplanned.length ? 'and no collection yet' : 'all covered 👍', unplanned.length ? 'warn' : 'good')}
    ${kpi('Drives planned ahead', S.drives.filter(d => d.date >= t).length, '')}
  </section>
  ${W.length ? `<div class="grid-cards">${W.map(w => {
    const gap = w.target - w.achieved, p = pctOf(w.achieved, w.target);
    return `<section class="card week ${w.current ? 'current' : ''}">
      <div class="week-h"><h2>${fmtD(w.start)} – ${fmtD(w.end)}</h2>${w.current ? '<span class="badge accent">This week</span>' : w.end < t ? '<span class="badge">Past</span>' : ''}</div>
      <div class="week-nums">
        <div><b>${inr(w.target)}</b><span>target${w.custom ? '' : ' (suggested)'}</span></div>
        <div><b>${inr(w.achieved)}</b><span>achieved</span></div>
        <div><b style="color:var(${gap > 0 ? '--warn' : '--good'})">${gap > 0 ? inr(gap) : '✓ met'}</b><span>${gap > 0 ? 'gap' : ''}</span></div>
      </div>
      <div class="pbar ${p >= 100 ? 'good' : ''}"><span style="width:${p}%"></span></div>
      <div class="small muted">${w.days} days · ${inr(w.target / w.days)}/day · ${Math.ceil(Math.max(0, gap) / Math.max(1, st.minDonation))} families at ${inr(st.minDonation)}</div>
      <div><div class="small muted" style="margin-bottom:4px">Towers to cover</div><div class="chips">${w.towers.map(x => `<span class="chip">${esc(x)}</span>`).join('') || '<span class="muted small">None assigned</span>'}</div></div>
      <div class="small">Drives planned: <b>${w.drives.length}</b>${w.drives.length ? ' — ' + w.drives.map(d => fmtWD(d.date)).join(', ') : ''}</div>
      <label>Focus / notes<textarea rows="2" data-week-note="${w.start}" placeholder="e.g. Cover A & B wings, follow up pledges">${esc(w.notes)}</textarea></label>
      <div class="row-actions" style="justify-content:flex-start"><button class="btn sm" data-act="editWeek" data-week="${w.start}">✏️ Edit target & towers</button></div>
    </section>`;
  }).join('')}</div>` : empty('The deadline has passed. Update it in Settings.')}
  <section class="card"><div class="card-h"><h2>Day-by-day plan</h2><span class="muted small">Needed/day is recalculated from what's still remaining</span></div>
    <div class="table-wrap"><table class="rtable"><thead><tr><th>Day</th><th>Drives & towers</th><th class="r">Volunteers</th><th class="r">Target</th><th class="r">Collected</th><th></th></tr></thead><tbody>
    ${days.map(d => {
      const ds = S.drives.filter(x => x.date === d), col = sumRange(d, d), tgt = sum(ds.map(x => x.target)) || T.perDay;
      return `<tr><td data-label="Day"><b>${fmtWD(d)}</b>${d === t ? ' <span class="badge accent">Today</span>' : ''}${d === st.deadline ? ' <span class="badge bad">Deadline</span>' : ''}</td>
        <td data-label="Drives & towers">${ds.length ? ds.map(x => `${esc(x.time || '')} — ${(x.towers || []).map(esc).join(', ') || 'towers TBD'}`).join('<br>') : '<span class="muted">No drive yet</span>'}</td>
        <td class="r" data-label="Volunteers">${sum(ds.map(x => (x.volunteerIds || []).length))}</td>
        <td class="r" data-label="Target">${inr(tgt)}</td>
        <td class="r" data-label="Collected">${col ? `<b>${inr(col)}</b>` : '—'}</td>
        <td data-label=""><div class="row-actions">${ds.length ? '' : `<button class="btn sm" data-act="addDrive" data-date="${d}">+ Drive</button>`}</div></td></tr>`;
    }).join('')}
    </tbody></table></div>
  </section>`;
};

/* ---------- Script & presentation ---------- */
const scriptTpl = () => UI.lang === 'hi' ? (S.settings.scriptHi || DEFAULT_SCRIPT_HI) : (S.settings.scriptEn || DEFAULT_SCRIPT_EN);
const timerHTML = k => `<div class="timer" data-timer="${k}"><div class="t-time">0:00</div><div class="pbar"><span style="width:0"></span></div>
  <button class="btn sm primary" data-act="timerToggle" data-k="${k}">▶ Start</button><button class="btn sm ghost" data-act="timerReset" data-k="${k}">Reset</button></div>`;
function ytEmbed(url) {
  const m = String(url).match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}
const AUDIO = { en: { file: 'assets/audio/visit-script-en.m4a', label: 'English · 1:46' }, hi: { file: 'assets/audio/visit-script-hi.m4a', label: 'हिन्दी · 1:57' } };
function scriptAudio() {
  const a = AUDIO[UI.lang] || AUDIO.en;
  return `<div class="audio-box"><div class="small"><b>🔊 Listen to the script</b> <span class="muted">(${a.label}): practise before a visit, or play it at the door</span></div>
    <audio controls preload="none" src="${a.file}"></audio>
    <div class="row-actions"><button class="btn sm wa" data-act="shareAudio">📤 Share audio on WhatsApp</button><a class="btn sm" href="${a.file}" download>⬇ Download</a></div></div>`;
}
RENDER.script = () => {
  const st = S.settings, pr = S.presentation;
  const mapQ = st.mapQuery || st.address;
  const yt = st.videoUrl && ytEmbed(st.videoUrl);
  let video;
  if (!pr.videoFileId && !st.videoUrl) video = filmPlayer(true);
  else if (pr.videoFileId) video = `<div class="media-frame"><video controls playsinline data-file="${pr.videoFileId}"></video></div><div class="row-actions" style="margin-top:8px"><button class="btn sm danger" data-act="delVideo">Remove video</button></div>`;
  else if (yt) video = `<div class="media-frame"><iframe src="${yt}" title="Temple video" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
  else if (st.videoUrl) video = `<p><a class="btn" href="${esc(st.videoUrl)}" target="_blank" rel="noopener">▶ Open temple video</a></p>`;
  else if (false) video = `<div class="media-frame"><img src="${EV}video-still.jpg" alt="Temple video still" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.55"></div>
    <label class="dropzone" style="margin-top:8px">🎬 <strong>Upload the temple video (3:14)</strong><br><span class="small">or paste a YouTube / Drive link in Settings</span><input type="file" accept="video/*" hidden data-upload="video"></label>`;
  return `
  <section class="card"><h2>Every visit in 3 steps</h2><div class="flow">
    <div class="step"><b>1 · Introduce (2 min)</b>Greet, read the script below, share current progress and the suggested ${inr(st.minDonation)}.</div>
    <div class="step"><b>2 · Show evidence (10 min, only if they have time)</b>Site & bhoomi pujan photos → seva options → location → temple video.</div>
    <div class="step"><b>3 · Record immediately</b>Collection, pledge or "visit later" — log it in the app and upload the receipt photo.</div>
  </div></section>
  <div class="grid-2">
    <section class="card">
      <div class="card-h"><h2>2-minute introduction</h2>
        <div class="seg"><label><input type="radio" name="lang" value="en" data-lang ${UI.lang === 'en' ? 'checked' : ''}> English</label><label><input type="radio" name="lang" value="hi" data-lang ${UI.lang === 'hi' ? 'checked' : ''}> हिन्दी</label></div></div>
      ${timerHTML('script')}
      ${scriptAudio()}
      <div class="script">${esc(fillTpl(scriptTpl())).replace(/\n/g, '<br>')}</div>
      <div class="row-actions" style="margin-top:10px"><button class="btn sm" data-act="copyScript">Copy</button><button class="btn sm wa" data-act="shareScript">Share with volunteers</button><button class="btn sm" data-act="editScript">✏️ Edit script</button></div>
      <p class="hint" style="margin-top:8px">Numbers (achieved, remaining, days left) update automatically from the dashboard.</p>
    </section>
    <section class="card guidelines"><h2>Ground rules for every visit</h2><ul>
      <li><b>Purely voluntary</b> — no force, no pressure, no follow-up if someone says no. Thank them and move on politely.</li>
      <li>We approach <b>Hindu families only</b>, and only those who <b>wish to donate</b>.</li>
      <li>Keep the introduction to <b>2 minutes</b>; offer the 10-minute presentation only if they're interested.</li>
      <li>Suggested contribution: <b>${inr(st.minDonation)} or more</b> per family — any amount given with devotion is welcome.</li>
      <li>Accept <b>HDFC UPI${st.upi ? ` (${esc(st.upi)})` : ''}</b> or <b>cash</b>. Always issue a receipt and photograph it.</li>
      <li>Offer the <b>seva options</b>: family tiers from ${inr(st.minDonation)}, temple-part sponsorship (pillar, main door…) and open idols (see the Seva tab).</li>
      <li>If they wish to give later, record a <b>pledge</b> with a reminder date — the app will remind you.</li>
      <li>Visit in pairs, wear the seva ID, respect "do not disturb" timings.</li>
    </ul></section>
  </div>
  <section class="card"><div class="card-h"><h2>10-minute presentation</h2><span class="muted small">Start the timer when you begin — the current segment is highlighted</span></div>
    ${timerHTML('pres')}
    <ol class="agenda">${AGENDA.map((a, i) => `<li data-seg="${i}"><span class="at">${a.t}</span><span>${a.label}</span></li>`).join('')}</ol>
  </section>
  <div class="grid-2">
    <section class="card"><h2>Project & funding status</h2><div class="stack" style="gap:10px">
      ${[['Foundation completed', st.foundationPct], ['Overall temple built', st.builtPct], [`Funds received (${lakh(totals().achieved)} of ${lakh(st.target)})`, totals().pct]].filter(x => x[1] != null && x[1] !== '').map(([l, v]) => `<div class="opt"><div class="opt-h"><span>${l}</span><b>${(+v).toFixed(0)}%</b></div><div class="pbar ${+v >= 100 ? 'good' : ''}"><span style="width:${pctOf(+v, 100)}%"></span></div></div>`).join('')}
    </div></section>
    <section class="card"><h2>Road to Prana Pratishtha</h2><ol class="road">${ROADMAP.map(([t, d], i) => `<li><span class="n">0${i + 1}</span><span><b>${t}</b><small>${d}</small></span></li>`).join('')}</ol></section>
  </div>
  <section class="card"><div class="card-h"><h2>Progress evidence</h2><button class="btn sm primary" data-act="slideshow">▶ Slideshow (${evidenceItems().length})</button></div>
    ${(() => { let k = 0; return EVIDENCE.map(([group, list]) => `<h3 style="margin:14px 0 8px">${group}</h3><div class="gallery">${list.map(([f, cap]) => { const i = k++; return `<figure><button type="button" class="thumb" data-act="slideshow" data-i="${i}"><img src="${EV + f}" alt="${esc(cap)}" loading="lazy"></button><figcaption class="small muted">${esc(cap)}</figcaption></figure>`; }).join('')}</div>`).join(''); })()}
  </section>
  <section class="card"><div class="card-h"><h2>More photos you added (${pr.photos.length})</h2>
    <div class="row-actions"><label class="btn sm">+ Add photos<input type="file" accept="image/*" multiple hidden data-upload="photos"></label></div></div>
    ${pr.photos.length ? `<div class="gallery">${pr.photos.map((ph, i) => `<figure>
      <button type="button" class="thumb" data-act="slideshow" data-i="${EVIDENCE.reduce((n, g) => n + g[1].length, 0) + i}"><span data-file="${ph.id}"></span></button>
      <input value="${esc(ph.caption || '')}" placeholder="Caption (e.g. Foundation – Oct)" data-caption="${ph.id}" aria-label="Caption">
      <button class="btn sm ghost danger" data-act="delPhoto" data-id="${ph.id}">Remove</button></figure>`).join('')}</div>`
      : `<label class="dropzone">🖼️ <strong>Add new photos</strong><br><span class="small">Rajasthan stone carving, dispatch, crane, erection progress…</span><input type="file" accept="image/*" multiple hidden data-upload="photos"></label>`}
  </section>
  <div class="grid-2">
    <section class="card"><div class="card-h"><h2>Temple location</h2>${mapQ ? `<a class="btn sm" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQ)}">Open in Maps ↗</a>` : ''}</div>
      ${st.address ? `<p style="margin-top:0">${esc(st.address)}</p>` : ''}
      ${mapQ ? `<div class="media-frame"><iframe loading="lazy" title="Temple location map" src="https://www.google.com/maps?q=${encodeURIComponent(mapQ)}&output=embed"></iframe></div>`
        : empty('Add the temple address or map pin in <button class="btn sm" data-act="goto" data-tab="settings">Settings</button>')}
    </section>
    <section class="card"><h2>Video of the expected temple</h2>${video}</section>
  </div>`;
};

/* ---------- Settings ---------- */
function catalogCard() {
  if (!ONLINE_URL) return '';
  const cat = (SV.status && SV.status.catalog) || [...(S.sevas || []).map(x => ({ id: x.id, name: x.name, amount: x.amount * x.slots, group: x.group || '' })), ...(S.idols || []).filter(x => !x.sponsor).map(x => ({ id: x.id, name: x.name + ' murti', amount: x.amount, group: '' }))];
  const row = c => `<tr data-row="${esc(c.id)}"><td><input name="cname" value="${esc(c.name)}" aria-label="Seva name" required></td>
    <td><input name="camount" type="number" min="1000" step="1000" value="${+c.amount}" aria-label="Amount" required list="lvls"></td>
    <td><select name="cgroup" aria-label="Section"><option value="">Temple</option><option value="event" ${c.group === 'event' ? 'selected' : ''}>Mahotsav</option></select></td>
    <td>${/^idol/.test(c.id) ? '<span class="muted small">murti</span>' : '<button type="button" class="btn sm ghost" data-act="catRm">Remove</button>'}</td></tr>`;
  return `<form class="card form" data-form="catalog">
    <h2>Seva list <span class="muted small">· saved in the Google Sheet, shown on every phone</span></h2>
    <datalist id="lvls">${SPONSOR_LEVELS.map(a => `<option value="${a}">`).join('')}</datalist>
    <div class="table-wrap"><table class="rtable"><thead><tr><th>Seva</th><th>Amount (₹)</th><th>Section</th><th></th></tr></thead><tbody id="cat-rows">${cat.map(row).join('')}</tbody></table></div>
    <p class="hint">Total: <b id="cat-total">${inr(sum(cat.map(c => +c.amount)))}</b> · a seva that families have already reserved cannot be removed or made smaller than what is reserved.</p>
    <div class="actions"><button type="button" class="btn" data-act="catAdd">+ Add seva</button><button class="btn primary">Save seva list</button></div></form>`;
}
function rulesCard() {
  if (!ONLINE_URL) return '';
  return `<form class="card form" data-form="rules">
    <h2>Online rules <span class="muted small">· saved in the Google Sheet, apply on every phone</span></h2>
    <div class="grid2">
      <label>Seva booking closes on<input type="date" name="freeze" value="${esc(SEVA_FREEZE)}" required></label>
      <label>Booking amount (% of the share)<input type="number" name="pct" min="1" max="100" step="1" value="${RULES.pct}" required></label>
      <label>Minimum booking amount (₹)<input type="number" name="min" min="0" step="500" value="${RULES.min}" required></label>
    </div>
    <p class="hint">Example: a ₹1,00,000 seva needs ${inr(minBooking(100000))} to reserve. No code change or redeploy needed.</p>
    <div class="actions"><button class="btn primary">Save online rules</button></div></form>`;
}
RENDER.settings = () => {
  const st = S.settings;
  const f = (name, label, type = 'text', extra = '') => `<label>${label}<input type="${type}" name="${name}" value="${esc(st[name])}" ${extra}></label>`;
  return `${rulesCard()}${catalogCard()}
  <form class="card form" data-form="settings">
    <h2>Drive settings</h2>
    <div class="grid2">
      ${f('society', 'Society name', 'text', 'required')}
      ${f('temple', 'Temple name', 'text', 'required')}
      ${f('target', 'Total budget / target (₹)', 'number', 'min="0" step="1000" required')}
      ${f('opening', 'Already collected before this drive (₹)', 'number', 'min="0" step="1"')}
      ${f('deadline', 'Collection deadline', 'date', 'required')}
      ${f('minDonation', 'Suggested minimum donation (₹)', 'number', 'min="0" step="1"')}
      ${f('minVols', 'Minimum volunteers per drive', 'number', 'min="0" step="1"')}
      ${f('homes', 'Homes in the society', 'number', 'min="0" step="1"')}
      ${f('foundationPct', 'Foundation completed (%)', 'number', 'min="0" max="100"')}
      ${f('builtPct', 'Overall temple built (%)', 'number', 'min="0" max="100"')}
      ${f('upi', 'Society UPI ID (shown in script & reminders)')}
      ${f('coordName', 'Coordinator name (signs reminders)')}
      ${f('coordPhone', 'Coordinator phone', 'tel')}
      <label class="span2">Towers (one per line — ${st.towers.length} now). Renaming a tower does not update entries already saved under its old name.<textarea name="towers" rows="5">${esc(st.towers.join('\n'))}</textarea></label>
      ${f('address', 'Temple address (shown in presentation)')}
      ${f('mapQuery', 'Map search / pin (e.g. society name + city, or lat,long)')}
      <label class="span2">Temple video link (YouTube / Drive) — or upload a file in the Visit Script tab<input name="videoUrl" value="${esc(st.videoUrl)}"></label>
      <label class="span2">Pledge reminder message<textarea name="reminderTpl" rows="5">${esc(st.reminderTpl)}</textarea></label>
      <label class="span2">Thank-you message<textarea name="thanksTpl" rows="3">${esc(st.thanksTpl)}</textarea></label>
    </div>
    <p class="hint">Placeholders you can use in messages: {name} {amount} {society} {temple} {target} {achieved} {remaining} {pct} {deadline} {daysLeft} {min} {upi} {coord} {homes} {builtPct}</p>
    <div class="actions"><button class="btn primary">Save settings</button></div>
  </form>
  <section class="card"><h2>Data & backup</h2>
    <p class="hint" style="margin-bottom:12px">All data is saved in <b>this browser on this device</b>. Download a backup regularly and share it with the co-ordinator, who can import it on their device.</p>
    <div class="toolbar">
      <button class="btn primary" data-act="exportBackup">⬇ Download full backup (with photos)</button>
      <label class="btn">⬆ Import backup<input type="file" accept="application/json,.json" hidden data-import></label>
      <button class="btn" data-act="exportCSV">⬇ Collections CSV</button>
      <button class="btn" data-act="exportPledgesCSV">⬇ Pledges CSV</button>
      <span class="spacer"></span>
      <button class="btn ghost" data-act="demo">Load demo data</button>
      <button class="btn ghost danger" data-act="reset">Reset everything</button>
    </div>
  </section>`;
};

/* =========================================================================
   FORMS (modal)
   ========================================================================= */
const modal = () => $('#modal');
function openModal(html, wide = false) {
  $('#modal-body').innerHTML = html;
  modal().classList.toggle('wide', wide);
  if (!modal().open) modal().showModal();
  hydrate($('#modal-body'));
  renderPending();
  const first = $('#modal-body input:not([type=hidden]):not([type=radio]):not([type=checkbox]), #modal-body select');
  if (first && !wide && !$('#modal-body [data-nofocus]')) setTimeout(() => first.focus(), 30);
}
function closeModal() { if (modal().open) modal().close(); }
const cancelSave = (label = 'Save') => `<div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn primary">${label}</button></div>`;
const radios = (name, opts, sel) => `<div class="seg">${opts.map(o => `<label><input type="radio" name="${name}" value="${esc(o)}" ${o === sel ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>`;
const checks = (name, opts, sel = [], labelFn = x => x, valFn = x => x) => `<div class="checks">${opts.map(o => `<label><input type="checkbox" name="${name}" value="${esc(valFn(o))}" ${sel.includes(valFn(o)) ? 'checked' : ''}> ${esc(labelFn(o))}</label>`).join('')}</div>`;

function renderPending() {
  const el = $('#pending'); if (!el) return;
  pending.urls.forEach(u => URL.revokeObjectURL(u)); pending.urls = [];
  el.innerHTML = pending.keep.map((id, i) => `<span class="thumb"><span data-file="${id}"></span><button type="button" class="x" data-act="rmKeep" data-i="${i}" aria-label="Remove">×</button></span>`).join('') +
    pending.files.map((f, i) => {
      const u = URL.createObjectURL(f); pending.urls.push(u);
      return `<span class="thumb">${f.type.startsWith('image/') ? `<img src="${u}" alt="">` : `<span class="filechip">📄 ${esc(f.name)}</span>`}<button type="button" class="x" data-act="rmPending" data-i="${i}" aria-label="Remove">×</button></span>`;
    }).join('');
  hydrate(el);
}
function addPending(files) {
  const ok = [...files].filter(f => f.type.startsWith('image/') || f.type === 'application/pdf');
  if (!ok.length) return toast('Only images or PDFs can be attached');
  pending.files.push(...ok); renderPending(); toast(`${ok.length} file${ok.length > 1 ? 's' : ''} attached`);
}

function donationForm(d = {}) {
  const st = S.settings;
  resetPending(d.receiptIds || []);
  const status = d.status || 'Full';
  openModal(`<form class="form" data-form="donation">
    <h3>${d.id ? 'Edit collection' : d.pledgeId ? 'Record pledge payment' : 'Add collection'}</h3>
    <input type="hidden" name="id" value="${esc(d.id || '')}"><input type="hidden" name="pledgeId" value="${esc(d.pledgeId || '')}">
    <div class="grid2">
      <label>Date<input type="date" name="date" required value="${esc(d.date || today())}"></label>
      <label>Amount received (₹)<input type="number" name="amount" min="1" step="1" required inputmode="numeric" value="${esc(d.amount || '')}" placeholder="${st.minDonation}"></label>
      <label class="span2">Donor name<input name="donor" required value="${esc(d.donor || '')}" autocomplete="off"></label>
      <label>Tower<select name="tower" required>${towerOpts(d.tower)}</select></label>
      <label>Flat no.<input name="flat" required value="${esc(d.flat || '')}" placeholder="e.g. 082"></label>
      <fieldset class="span2"><legend>Resident</legend>${radios('occupancy', ['Owner', 'Tenant'], d.occupancy || '')}</fieldset>
      <label>Phone (WhatsApp)<input name="phone" type="tel" inputmode="tel" value="${esc(d.phone || '')}"></label>
      <label>Collected by<input name="collectedBy" list="vol-list" value="${esc(d.collectedBy || '')}" placeholder="Volunteer name"></label>
    </div>
    <div class="chips">${TIERS.map(t => `<button type="button" class="chip" data-act="setAmt" data-v="${t}">${inr(t)}</button>`).join('')}</div>
    <fieldset><legend>Paid</legend>${radios('status', ['Full', 'Part'], status)}
      <div class="grid2" data-part ${status === 'Part' ? '' : 'hidden'}>
        <label>Total amount committed (₹)<input type="number" name="committed" min="0" step="1" value="${esc(d.committed || '')}" placeholder="e.g. 11000"></label>
        <label>Remind for balance on<input type="date" name="reminderDate" value="${esc(d.reminderDate || addDays(today(), 7))}"></label>
        <p class="hint span2">The balance is saved automatically as a pledge with this reminder date.</p>
      </div>
    </fieldset>
    <fieldset><legend>Mode</legend>${radios('mode', MODES, d.mode || 'UPI')}
      <label>UPI txn ID / receipt book no.<input name="ref" value="${esc(d.ref || '')}"></label>
      <div class="grid2"><label>Cash held by <span class="muted small">(cash only)</span><input name="cashWith" list="vol-list" value="${esc(d.cashWith || '')}" placeholder="Who has the cash now"></label>
      <label>Deposited to temple account on <span class="muted small">(cash only)</span><input type="date" name="depositedOn" value="${esc(d.depositedOn || '')}"></label></div></fieldset>
    <label>Notes<textarea name="notes" rows="2">${esc(d.notes || '')}</textarea></label>
    ${dropzone('Attach receipt(s)')}
    ${cancelSave()}
  </form>`);
}
function pledgeForm(p = {}) {
  openModal(`<form class="form" data-form="pledge">
    <h3>${p.id ? 'Edit pledge' : 'Add pledge (pay later)'}</h3>
    <input type="hidden" name="id" value="${esc(p.id || '')}">
    <div class="grid2">
      <label class="span2">Donor name<input name="donor" required value="${esc(p.donor || '')}"></label>
      <label>Tower<select name="tower" required>${towerOpts(p.tower)}</select></label>
      <label>Flat no.<input name="flat" required value="${esc(p.flat || '')}"></label>
      <label>Phone (WhatsApp)<input name="phone" type="tel" value="${esc(p.phone || '')}"></label>
      <label>Pledged amount (₹)<input type="number" name="amount" min="1" step="1" required value="${esc(p.amount || S.settings.minDonation)}"></label>
      <label>Will pay by<input type="date" name="dueDate" value="${esc(p.dueDate || addDays(today(), 7))}"></label>
      <label>Next reminder on<input type="date" name="reminderDate" value="${esc(p.reminderDate || addDays(today(), 5))}"></label>
      ${p.id ? `<label>Already paid (₹)<input type="number" name="paid" min="0" step="1" value="${esc(p.paid || 0)}"></label>` : ''}
      <label>Preferred mode<select name="mode">${MODES.map(m => `<option ${m === (p.mode || 'UPI') ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
      ${p.id ? `<label>Status<select name="status">${['Pending', 'Fulfilled', 'Cancelled'].map(s => `<option ${s === p.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>` : ''}
      <label class="span2">Notes<textarea name="notes" rows="2">${esc(p.notes || '')}</textarea></label>
    </div>${cancelSave()}</form>`);
}
function volunteerForm(v = {}) {
  openModal(`<form class="form" data-form="volunteer">
    <h3>${v.id ? 'Edit volunteer' : 'Add volunteer'}</h3><input type="hidden" name="id" value="${esc(v.id || '')}">
    <div class="grid2">
      <label class="span2">Name<input name="name" required value="${esc(v.name || '')}"></label>
      <label>Phone (WhatsApp)<input name="phone" type="tel" value="${esc(v.phone || '')}"></label>
      <label>Role<select name="role">${ROLES.map(r => `<option ${r === (v.role || 'Volunteer') ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
      <label>Lives in tower<select name="tower">${towerOpts(v.tower)}</select></label>
      <label>Flat no.<input name="flat" value="${esc(v.flat || '')}"></label>
      <label class="span2">Preferred time<input name="slot" value="${esc(v.slot || '')}" placeholder="e.g. Evenings after 7 PM, weekend mornings"></label>
    </div>
    <fieldset><legend>Usually free on</legend>${checks('avail', DAYS, v.avail || [])}</fieldset>
    <fieldset><legend>Assigned towers</legend>${checks('vtowers', S.settings.towers, v.towers || [])}</fieldset>
    <label>Notes<textarea name="notes" rows="2">${esc(v.notes || '')}</textarea></label>
    ${cancelSave()}</form>`);
}
function driveForm(d = {}) {
  const date = d.date || today();
  openModal(`<form class="form" data-form="drive">
    <h3>${d.id ? 'Edit drive' : 'Plan a drive'}</h3><input type="hidden" name="id" value="${esc(d.id || '')}">
    <div class="grid2">
      <label>Date<input type="date" name="date" required value="${esc(date)}"></label>
      <label>Time<input name="time" value="${esc(d.time || '7:00 PM – 9:00 PM')}"></label>
      <label>Meeting point<input name="meet" value="${esc(d.meet || '')}" placeholder="e.g. Clubhouse gate"></label>
      <label>Target (₹)<input type="number" name="target" min="0" step="1" value="${esc(d.target ?? Math.round(totals().perDay / 100) * 100)}"></label>
      ${d.id ? `<label>Status<select name="status">${['Planned', 'Done'].map(s => `<option ${s === (d.status || 'Planned') ? 'selected' : ''}>${s}</option>`).join('')}</select></label>` : ''}
    </div>
    <fieldset><legend>Towers to cover</legend>${checks('towers', S.settings.towers, d.towers || [])}</fieldset>
    <fieldset><legend>Volunteers (✓ = usually free that weekday)</legend>
      ${S.volunteers.length ? checks('vols', S.volunteers, d.volunteerIds || [], v => `${v.name}${(v.avail || []).includes(DAYS[parseD(date).getDay()]) ? ' ✓' : ''}`, v => v.id) : '<p class="hint">Add volunteers first — or share the drive in WhatsApp and add them as they join.</p>'}
    </fieldset>
    <label>Notes<textarea name="notes" rows="2">${esc(d.notes || '')}</textarea></label>
    ${cancelSave()}</form>`);
}
function pollForm(p = {}) {
  openModal(`<form class="form" data-form="poll">
    <h3>${p.id ? 'Edit poll' : 'New poll'}</h3><input type="hidden" name="id" value="${esc(p.id || '')}">
    <label>Question<input name="question" required value="${esc(p.question || '')}" placeholder="e.g. When can we visit you?"></label>
    <label>Audience<select name="audience">${['Residents', 'Volunteers'].map(a => `<option ${a === p.audience ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
    <label>Options (one per line)<textarea name="options" rows="5" required>${esc((p.options || []).map(o => o.text).join('\n'))}</textarea></label>
    ${p.id ? '<p class="hint">Renaming an option keeps its votes; removing an option deletes its votes.</p>' : ''}
    <label>Reminder message for voters<textarea name="reminderTpl" rows="3">${esc(p.reminderTpl || 'Jai Shri Ram 🙏 {name} ji, as per your choice "{option}" — gentle reminder from the {temple} seva team. Thank you!')}</textarea></label>
    <p class="hint">Use {name} {option} {question} and any dashboard placeholder like {achieved} {deadline}.</p>
    ${cancelSave()}</form>`);
}
function voteForm(p) {
  openModal(`<form class="form" data-form="vote"><h3>Record vote</h3><p class="muted" style="margin:0">${esc(p.question)}</p>
    <input type="hidden" name="poll" value="${p.id}">
    <fieldset><legend>Choice</legend><div class="seg">${p.options.map((o, i) => `<label><input type="radio" name="optionId" value="${o.id}" ${i === 0 ? 'checked' : ''}> ${esc(o.text)}</label>`).join('')}</div></fieldset>
    <div class="grid2">
      <label class="span2">Name<input name="name" required></label>
      <label>Phone (WhatsApp)<input name="phone" type="tel"></label>
      <label>Tower<select name="tower">${towerOpts('')}</select></label>
      <label>Flat no.<input name="flat"></label>
    </div>
    <div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Done</button><button class="btn" name="again" value="1">Save & add another</button><button class="btn primary">Save</button></div></form>`);
}

const FORMS = {
  async receiptOpen(fd) {
    const btn = $('#modal-body button.primary') || document.querySelector('form[data-form=receiptOpen] button.primary'); if (btn) { btn.disabled = true; btn.textContent = 'Checking…'; }
    try { const j = await api({ action: 'receiptGet', token: RC.token, last4: fd.last4, flat: fd.flat, ua: (navigator.userAgent.match(/(Android|iPhone|iPad|Windows|Mac OS X)/) || ['web'])[0] }); RC.data = j.receipt; RC.err = ''; }
    catch (e) { RC.err = { verify: 'Those details do not match this receipt. Please check and try again.', locked: 'Too many wrong attempts. This receipt is locked; please WhatsApp Mr. Ram.', invalid: 'This receipt link is not valid or has been cancelled.', rate: 'Too many tries. Please wait a while and try again.' }[e.message] || 'Could not open the receipt. Please check your connection.'; }
    render();
  },
  async receiptAsk(fd) {
    const phone = String(fd.phone).replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(phone)) return toast(SUBMIT_ERR.phone);
    try { await api({ action: 'receiptRequest', phone, flat: fd.flat, name: fd.name, website: fd.website || '' }); closeModal(); toast('Request received 🙏 If we find a confirmed payment, the committee will WhatsApp your receipt link to this number.'); }
    catch (e) { toast(e.message === 'rate' ? 'You have already requested it. The committee will be in touch.' : 'Could not send the request. Please try again.'); }
  },
  svPay(fd) { svUpdate({ id: fd.id, op: 'pay', amount: Math.round(+fd.amount), date: fd.date, mode: fd.mode, ref: fd.ref, next: fd.next }, 'Payment recorded 🙏 total updated'); },
  async sevaBook2(fd) {
    const x = findSeva(fd.seva), share = Math.round(+fd.share || 0), how = fd.how;
    const paidNow = how === 'full' ? share : Math.round(+fd.paidNow || 0);
    const phone = String(fd.phone).replace(/\D/g, '').slice(-10);
    if (how === 'part' && !(paidNow >= minBooking(share) && paidNow <= share)) return toast(`A booking amount of at least ${inr(minBooking(share))} is needed to reserve`);
    if (!/^[6-9]\d{9}$/.test(phone)) return toast(SUBMIT_ERR.phone);
    if (paidNow < share && !fd.next) return toast('Choose the date of your next payment');
    const cash = /cash/i.test(fd.mode || '');
    if (paidNow > 0 && !cash && !pending.files.length) return toast('Please attach the payment screenshot 📎');
    const btn = $('#modal-body button.primary'); if (btn) { btn.disabled = true; btn.textContent = 'Reserving your seva…'; }
    const rec = { id: uid(), sevaId: x.id, share, paidNow, next: paidNow < share ? fd.next : '', plan: how === 'full' ? 'Paid in full' : 'Booking + instalments',
      name: fd.name.trim(), tower: fd.tower, flat: fd.flat.trim(), phone, gupt: !!fd.gupt, mode: cash ? 'Cash' : 'UPI', ref: (fd.ref || '').trim() };
    try {
      const files = await Promise.all(pending.files.slice(0, 2).map(async f => { const b = await shrinkImage(f); return { type: b.type || f.type || 'image/jpeg', data: await toB64(b) }; }));
      await api({ action: 'sevaBook', rec, files, website: fd.website || '' });
    } catch (e) {
      if (btn) { btn.disabled = false; btn.textContent = '🔒 Reserve my seva'; }
      const m = { taken: 'Sorry, someone has just reserved this share. Please choose from what is still open.', already: 'You have already reserved this seva 🙏 Mr. Ram will be in touch.', closed: 'Seva booking has closed.', booking: `A booking amount of at least ${inr(minBooking(share))} is needed to reserve this seva.`,
        share: 'Please choose one of the shares shown.', next: 'Choose the date of your next payment.', ...SUBMIT_ERR }[e.message];
      if (e.message === 'taken') { loadSevaStatus(); closeModal(); }
      return toast(m || 'Could not reserve right now. Please try again, or WhatsApp Mr. Ram.');
    }
    draftSet({ ...draftGet(), donor: rec.name, tower: rec.tower, flat: rec.flat, phone });
    resetPending(); loadSevaStatus(); sevaBookedScreen(rec, x);
  },
  async mapShot(fd) {
    const [k1, n1, f1] = String(fd.pick || fd.sel || '').split('|');
    const name = (fd.name || '').trim(), flat = (fd.flat || '').trim();
    const mappedTo = k1 || (name ? 'Donor (typed)' : ''), mappedName = k1 ? n1 : name, mappedFlat = k1 ? f1 : flat;
    if (!mappedTo) return toast('Pick a receipt / pledge, or type the name');
    const btn = $('#modal-body button.primary'); if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
    try {
      await api({ action: 'mapFile', key: adminPw(), id: fd.id, status: 'Mapped', mappedTo, mappedName, mappedFlat, by: 'Committee (website)' });
      const x = shots().find(f => f.id === fd.id); if (x) Object.assign(x, { status: 'Mapped', mappedTo, mappedName, mappedFlat });
      closeModal(); render(); toast(`Mapped to ${mappedName || mappedTo} 🙏`);
    } catch (e) { if (btn) { btn.disabled = false; btn.textContent = 'Save mapping'; } toast('Could not update the Google Sheet'); }
  },
  async uploadRef(fd) {
    const files = [...pending.files]; if (!files.length) return toast('Choose at least one file');
    const btn = $('#modal-body button.primary'); let ok = 0, dup = 0, bad = 0;
    for (let i = 0; i < files.length; i++) {
      if (btn) { btn.disabled = true; btn.textContent = `Uploading ${i + 1} of ${files.length}…`; }
      const f = files[i], b = /^image\//.test(f.type) ? await shrinkImage(f, 2000) : f;
      const type = /^image\//.test(f.type) ? (b.type || 'image/jpeg') : f.type;
      const base = (f.name || `file-${i + 1}`).replace(/\.[^.]+$/, ''), ext = type === 'application/pdf' ? 'pdf' : /png/.test(type) ? 'png' : 'jpg';
      const name = [fd.date, fd.flat, base].filter(Boolean).join('_').replace(/\s+/g, '-') + '.' + ext;
      try {
        if (b.size > 30e6) throw new Error('too big');
        const j = await api({ action: 'upload', key: adminPw(), folder: fd.folder, name, file: { type, data: await toB64(b) },
          meta: { date: fd.date, amount: fd.amount, donor: fd.donor, flat: fd.flat, time: fd.time, payer: fd.payer, status: 'Not mapped' }, by: 'Committee (website)' });
        j.duplicate ? dup++ : ok++;
      } catch (e) { bad++; }
    }
    FILES.list = null; resetPending(); closeModal(); loadFiles(true); render();
    toast(`${ok} uploaded${dup ? `, ${dup} already there` : ''}${bad ? `, ⚠ ${bad} failed` : ''}`);
  },
  adminLogin: async (v, form) => {
    let h = ''; try { h = await sha256('dlfmahadev:' + String(v.pin || '').toLowerCase().replace(/\s+/g, '')); } catch { return toast('Login needs the https site link'); }
    if (h !== ADMIN_HASH) { form.pin.value = ''; form.pin.focus(); return toast('Wrong password'); }
    ADMIN = true; try { localStorage.setItem(ADMIN_KEY, h); localStorage.setItem(ADMIN_PW, String(v.pin || '').toLowerCase().replace(/\s+/g, '')); } catch {}
    ONL.items = null; ONL.err = ''; WK.data = null; WK.err = '';
    closeModal(); render(); toast('Admin view on — remembered on this phone');
  },
  async selfDonate(fd) {
    const amount = Math.round(+fd.amount);
    if (!(amount > 0)) return toast('Enter the amount you paid');
    if (!fd.occupancy) return toast('Please choose Owner or Tenant');
    const phone = String(fd.phone).replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(phone)) return toast(SUBMIT_ERR.phone);
    if (fd.mode !== 'Cash to volunteer' && !pending.files.length) return toast(SUBMIT_ERR.screenshot);
    if (pending.files.some(f => f.size > 15e6)) return toast(SUBMIT_ERR.file);
    const files = [...pending.files];
    const fileHashes = (await Promise.all(files.map(fileHash))).filter(Boolean);
    const mine = S.submissions || [];
    if (fileHashes.some(h => mine.some(x => (x.fileHashes || []).includes(h)))) return toast(SUBMIT_ERR['duplicate-file']);
    if ((fd.ref || '').replace(/\D/g, '').length >= 6 && mine.some(x => x.ref && x.ref.replace(/\D/g, '') === fd.ref.replace(/\D/g, ''))) return toast(SUBMIT_ERR['duplicate-ref']);
    const rec = { id: uid(), created: Date.now(), date: today(), donor: fd.donor.trim(), tower: fd.tower, flat: fd.flat.trim(), occupancy: fd.occupancy,
      phone, amount, mode: fd.mode, ref: (fd.ref || '').trim(), receiptIds: [], fileHashes };
    if (ONLINE_URL) {
      const btn = $('#modal-body button.primary'); if (btn) { btn.disabled = true; btn.textContent = 'Sending to the temple committee…'; }
      try { await sendSubmission(rec, files, { website: fd.website || '' }); rec.sent = true; }
      catch (e) {
        if (SUBMIT_ERR[e.message]) { if (btn) { btn.disabled = false; btn.textContent = 'Submit 🙏'; } return toast(SUBMIT_ERR[e.message]); }
        rec.sent = false;   // network problem: keep it on this phone and offer WhatsApp
      }
    }
    rec.receiptIds = await storeFiles(files);
    (S.submissions ||= []).push(rec); save();
    UI.lastSub = rec;
    { const d = draftGet(); delete d.payAt; delete d.amount; delete d.mode; draftSet(d); }
    UI.lastShare = files.filter(f => f.type.startsWith('image/') || f.type === 'application/pdf').map((f, i) => f instanceof File ? f : new File([f], `receipt-${i + 1}.jpg`, { type: f.type || 'image/jpeg' }));
    thanksScreen(rec);
  },
  async donation(fd) {
    const amount = Math.round(+fd.amount);
    if (!(amount > 0)) return toast('Enter the amount received');
    const btn = $('#modal-body button.primary'); if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
    const newIds = await storeFiles(pending.files);
    let d = fd.id ? S.donations.find(x => x.id === fd.id) : null;
    if (d) delFiles((d.receiptIds || []).filter(id => !pending.keep.includes(id)));
    const rec = {
      date: fd.date, donor: fd.donor.trim(), phone: fd.phone.trim(), tower: fd.tower, flat: fd.flat.trim(), amount,
      status: fd.status || 'Full', mode: fd.mode || 'UPI', ref: fd.ref.trim(), collectedBy: fd.collectedBy.trim(), notes: fd.notes.trim(),
      committed: fd.status === 'Part' ? Math.round(+fd.committed || 0) : 0, reminderDate: fd.reminderDate || '',
      receiptIds: [...(d ? pending.keep : []), ...newIds],
      occupancy: fd.occupancy || '', cashWith: fd.mode === 'Cash' ? (fd.cashWith || '').trim() || fd.collectedBy.trim() : '', depositedOn: fd.mode === 'Cash' ? fd.depositedOn || '' : '',
    };
    let msg = 'Collection saved 🙏', toSheet = false;
    if (!d && sheetOn()) {
      d = { id: uid(), created: Date.now(), ...rec };
      try {
        const files = await Promise.all(pending.files.slice(0, 3).map(async f => { const b = await shrinkImage(f); return { type: b.type || f.type || 'image/jpeg', data: await toB64(b) }; }));
        const { receiptIds, ...pub } = rec;
        const body = { action: 'collect', key: adminPw(), rec: { ...pub, id: d.id, pledgeId: fd.pledgeId || '', by: rec.collectedBy || 'Committee (website)' }, files };
        let j;
        try { j = await api(body); }
        catch (e) {
          if (e.message !== 'duplicate-ref') throw e;
          if (!confirm(`UPI / UTR ${rec.ref} is already recorded in the Google Sheet. Save this collection anyway?`)) { if (btn) { btn.disabled = false; btn.textContent = 'Save'; } return; }
          j = await api({ ...body, force: true });
        }
        try { localStorage.setItem(ONL_KEY, JSON.stringify(j.summary)); } catch {} applyOnline(j.summary);
        (ONL.coll ||= []).push({ ...pub, id: d.id, files: [], by: rec.collectedBy || 'Committee (website)', note: rec.notes });
        toSheet = true; msg = 'Saved to the Google Sheet 🙏 the website total is updated';
      } catch (e) { toast('⚠ Google Sheet not reachable — saved on this phone only'); }
    }
    if (!toSheet) { if (d && fd.id) Object.assign(d, rec); else { d ||= { id: uid(), created: Date.now(), ...rec }; S.donations.push(d); } }
    if (rec.status === 'Part') {
      const bal = rec.committed - amount, p = S.pledges.find(x => x.sourceDonationId === d.id);
      if (bal > 0) {
        if (p) Object.assign(p, { amount: bal, reminderDate: rec.reminderDate || p.reminderDate, dueDate: rec.reminderDate || p.dueDate });
        else { const np = { id: uid(), created: Date.now(), donor: rec.donor, phone: rec.phone, tower: rec.tower, flat: rec.flat, amount: bal, paid: 0, mode: rec.mode, dueDate: rec.reminderDate, reminderDate: rec.reminderDate, status: 'Pending', notes: 'Balance of part payment', sourceDonationId: d.id }; S.pledges.push(np); syncPledge(np); }
        msg = `Saved — balance ${inr(bal)} added to pledges with reminder on ${fmtD(rec.reminderDate)}`;
      }
    }
    if (fd.pledgeId && !fd.id) {
      const p = S.pledges.find(x => x.id === fd.pledgeId);
      if (p) {
        p.paid = (p.paid || 0) + amount;
        if (p.open || p.paid >= p.amount) { if (p.open) { p.amount = p.paid; p.open = false; } p.status = 'Fulfilled'; msg = 'Pledge fulfilled 🎉' + (toSheet ? ' · Google Sheet updated' : ''); }
        else { p.reminderDate = addDays(today(), 7); msg = `Part paid — ${inr(p.amount - p.paid)} still due`; }
        syncPledge(p);
      }
    }
    resetPending(); save(); closeModal(); render(); toast(msg);
  },
  pledge(fd) {
    const p = fd.id ? S.pledges.find(x => x.id === fd.id) : null;
    const rec = {
      donor: fd.donor.trim(), tower: fd.tower, flat: fd.flat.trim(), phone: fd.phone.trim(), amount: Math.round(+fd.amount),
      dueDate: fd.dueDate, reminderDate: fd.reminderDate, mode: fd.mode, notes: fd.notes.trim(),
    };
    let q = p;
    if (p) Object.assign(p, rec, { paid: Math.round(+fd.paid || 0), status: fd.status || p.status, open: !(rec.amount > 0) });
    else S.pledges.push(q = { id: uid(), created: Date.now(), paid: 0, status: 'Pending', ...rec, open: !(rec.amount > 0) });
    save(); syncPledge(q); closeModal(); render(); toast('Pledge saved — reminder on ' + fmtD(rec.reminderDate));
  },
  volunteer(fd, form) {
    const all = new FormData(form);
    const rec = { name: fd.name.trim(), phone: fd.phone.trim(), role: fd.role, tower: fd.tower, flat: fd.flat.trim(), slot: fd.slot.trim(), notes: fd.notes.trim(), avail: all.getAll('avail'), towers: all.getAll('vtowers') };
    const v = fd.id ? S.volunteers.find(x => x.id === fd.id) : null;
    if (v) Object.assign(v, rec); else S.volunteers.push({ id: uid(), created: Date.now(), ...rec });
    save(); closeModal(); render(); toast('Volunteer saved 🙋');
  },
  drive(fd, form) {
    const all = new FormData(form);
    const rec = { date: fd.date, time: fd.time.trim(), meet: fd.meet.trim(), target: Math.round(+fd.target || 0), notes: fd.notes.trim(), towers: all.getAll('towers'), volunteerIds: all.getAll('vols') };
    const d = fd.id ? S.drives.find(x => x.id === fd.id) : null;
    if (d) Object.assign(d, rec, { status: fd.status || d.status }); else S.drives.push({ id: uid(), created: Date.now(), status: 'Planned', ...rec });
    save(); closeModal(); render(); toast('Drive saved');
  },
  poll(fd) {
    const lines = fd.options.split('\n').map(s => s.trim()).filter(Boolean);
    if (lines.length < 2) return toast('Add at least 2 options');
    const p = fd.id ? S.polls.find(x => x.id === fd.id) : null;
    if (p) {
      const old = p.options;
      p.options = lines.map((text, i) => ({ id: old[i]?.id || uid(), text }));
      const ids = new Set(p.options.map(o => o.id));
      p.votes = p.votes.filter(v => ids.has(v.optionId));
      Object.assign(p, { question: fd.question.trim(), audience: fd.audience, reminderTpl: fd.reminderTpl });
    } else S.polls.unshift({ id: uid(), created: Date.now(), closed: false, question: fd.question.trim(), audience: fd.audience, reminderTpl: fd.reminderTpl, options: lines.map(text => ({ id: uid(), text })), votes: [] });
    save(); closeModal(); render(); toast('Poll saved');
  },
  vote(fd, form, submitter) {
    const p = S.polls.find(x => x.id === fd.poll); if (!p) return;
    p.votes.push({ id: uid(), optionId: fd.optionId, name: fd.name.trim(), phone: fd.phone.trim(), tower: fd.tower, flat: fd.flat.trim(), at: Date.now() });
    save(); render(); toast('Vote recorded');
    if (submitter?.name === 'again') { form.reset(); form.querySelector('[name=name]').focus(); } else closeModal();
  },
  sevaBook(fd) {
    const x = S.sevas.find(v => v.id === fd.seva), amt = Math.round(+fd.amount || (x && x.amount));
    if (!x || sevaVal(x).open < amt) return toast('Not enough of this seva is open');
    const b = { id: uid(), name: fd.name.trim(), phone: fd.phone.trim(), tower: fd.tower, flat: fd.flat.trim(), date: today(), paid: fd.pay === 'Paid now', amount: amt };
    const base = { donor: b.name, phone: b.phone, tower: b.tower || 'Seva sponsor', flat: b.flat || '—', mode: fd.mode, notes: `Seva: ${x.name}` };
    if (b.paid) { const d = { id: uid(), created: Date.now(), date: today(), amount: amt, status: 'Full', ref: '', collectedBy: '', receiptIds: [], ...base }; S.donations.push(d); b.donationId = d.id; }
    else { const p = { id: uid(), created: Date.now(), amount: amt, paid: 0, dueDate: fd.reminderDate, reminderDate: fd.reminderDate, status: 'Pending', ...base }; S.pledges.push(p); b.pledgeId = p.id; syncPledge(p); }
    x.bookings.push(b); save(); closeModal(); render(); toast(`${x.name} booked for ${b.name} 🙏`);
  },
  sevaEdit(fd) {
    const rec = { name: fd.name.trim(), amount: Math.round(+fd.amount), slots: Math.max(1, Math.round(+fd.slots)) };
    const x = S.sevas.find(v => v.id === fd.id);
    if (x) Object.assign(x, rec, { slots: Math.max(rec.slots, x.bookings.length) }); else S.sevas.push({ id: uid(), bookings: [], ...rec });
    save(); closeModal(); render();
  },
  week(fd, form) {
    const all = new FormData(form);
    S.weekPlans[fd.week] = { ...(S.weekPlans[fd.week] || {}), target: fd.target === '' ? null : Math.round(+fd.target), towers: all.getAll('towers') };
    save(); closeModal(); render(); toast('Week plan saved');
  },
  proof(fd) {
    if (!pending.files.length) return toast('Attach at least one image');
    const btn = $('#modal-body button.primary'); if (btn) { btn.disabled = true; btn.textContent = 'Uploading…'; }
    storeFiles(pending.files).then(ids => {
      S.dayProofs.push({ id: uid(), date: fd.date, note: fd.note.trim(), fileIds: ids, created: Date.now() });
      resetPending(); save(); closeModal(); render(); toast(`${ids.length} file${ids.length > 1 ? 's' : ''} uploaded for ${fmtD(fd.date)}`);
    });
  },
  script(fd) {
    const key = fd.lang === 'hi' ? 'scriptHi' : 'scriptEn', def = fd.lang === 'hi' ? DEFAULT_SCRIPT_HI : DEFAULT_SCRIPT_EN;
    S.settings[key] = fd.text.trim() === def.trim() ? '' : fd.text;
    save(); closeModal(); render(); toast('Script saved');
  },
  async catalog() {
    const rows = [...document.querySelectorAll('#cat-rows tr')].map(tr => ({ id: tr.dataset.row, name: tr.querySelector('[name=cname]').value.trim(), amount: Math.round(+tr.querySelector('[name=camount]').value || 0), group: tr.querySelector('[name=cgroup]').value }));
    if (rows.some(r => !r.name || r.amount < 1000)) return toast('Every seva needs a name and an amount');
    try { await api({ action: 'catalog', key: adminPw(), catalog: rows }); toast('Seva list saved ✓ all phones now show it'); loadSevaStatus(); }
    catch (e) { toast(e.message === 'unknown action' ? 'The Google Sheet code needs one update first (paste the new Code.gs once).' : /booked/.test(e.message) ? 'A family has already reserved one of these sevas, so it cannot be removed or reduced.' : 'Could not save: ' + e.message); }
  },
  async rules(fd) {
    try { const j = await api({ action: 'rules', key: adminPw(), rules: { freeze: fd.freeze, pct: +fd.pct, min: +fd.min } });
      applyRules({ freeze: j.rules.freeze, bookingPct: j.rules.pct, bookingMin: j.rules.min }); toast('Online rules saved ✓ all phones now use them'); loadSevaStatus(); render(); }
    catch (e) { toast(e.message === 'unknown action' ? 'The Google Sheet code needs one update first (paste the new Code.gs once).' : 'Could not save: ' + e.message); }
  },
  settings(fd) {
    const towers = fd.towers.split('\n').map(s => s.trim()).filter(Boolean);
    if (!towers.length) return toast('Add at least one tower');
    Object.assign(S.settings, {
      society: fd.society.trim(), temple: fd.temple.trim(), target: Math.round(+fd.target || 0), opening: Math.round(+fd.opening || 0),
      deadline: fd.deadline, minDonation: Math.round(+fd.minDonation || 0), minVols: Math.round(+fd.minVols || 0), upi: fd.upi.trim(),
      homes: Math.round(+fd.homes || 0), foundationPct: Math.round(+fd.foundationPct || 0), builtPct: Math.round(+fd.builtPct || 0),
      coordName: fd.coordName.trim(), coordPhone: fd.coordPhone.trim(), towers, address: fd.address.trim(), mapQuery: fd.mapQuery.trim(),
      videoUrl: fd.videoUrl.trim(), reminderTpl: fd.reminderTpl, thanksTpl: fd.thanksTpl,
    });
    save(); render(); toast('Settings saved');
  },
};

/* =========================================================================
   ACTIONS (click handlers)
   ========================================================================= */
const findD = id => S.donations.find(x => x.id === id);
const findP = id => S.pledges.find(x => x.id === id);
const findPoll = id => S.polls.find(x => x.id === id);
const ACTIONS = {
  goto: ds => go(ds.tab),
  reloadSeva: () => { SV.list = null; loadSevaList(true); loadSevaStatus(); render(); },
  svConfirm: ds => { const b = SV.list.find(x => x.id === ds.id); if (b && confirm(`Confirm ${inr(b.paidNow)} received for ${b.seva} from ${b.name}?`)) svUpdate({ id: b.id, op: 'pay', amount: b.paidNow, mode: b.mode, ref: b.ref, date: b.at.slice(0, 10), next: b.next }, 'Payment confirmed 🙏 total updated'); },
  svPay: ds => { const b = SV.list.find(x => x.id === ds.id); if (b) svPayForm(b); },
  svCancel: ds => { const b = SV.list.find(x => x.id === ds.id); if (b && confirm(`Cancel the booking of ${b.seva} by ${b.name}? The seva becomes open again.`)) svUpdate({ id: b.id, op: 'cancel' }, 'Booking cancelled · seva open again'); },
  svRemind: ds => { const b = SV.list.find(x => x.id === ds.id), st = S.settings; if (!b) return; openWA(b.phone, `Har Har Mahadev 🙏 ${b.name} ji,\nThank you for reserving *${b.seva}* (${inr(b.share)}) for our Narmadeshwar Mahadev Temple.\nA gentle reminder: your next payment of *${inr(b.balance)}*${b.next ? ` is due on ${fmtD(b.next)}` : ''}.\nUPI: ${st.upi}\nPlease share the screenshot here after paying. — ${st.auditName}`); },
  uploadRef: () => uploadRefForm(),
  uploadShot: () => uploadRefForm('UPI screenshots'),
  mapShot: ds => mapShotForm(ds.id),
  unmapShot: async ds => {
    try { await api({ action: 'mapFile', key: adminPw(), id: ds.id, status: 'Not mapped' }); const x = shots().find(f => f.id === ds.id); if (x) Object.assign(x, { status: 'Not mapped', mappedTo: '', mappedName: '', mappedFlat: '' }); closeModal(); render(); toast('Marked not mapped'); }
    catch (e) { toast('Could not update the Google Sheet'); }
  },
  reloadFiles: () => { FILES.list = null; loadFiles(true); render(); },
  reloadOnline: () => { ONL.items = null; ONL.err = ''; loadOnline(); loadOnlineList(true); render(); toast('Refreshing from the Google Sheet…'); },
  markOnline: async ds => {
    if (ds.st === 'Rejected' && !confirm('Mark this submission as not received? It will not be counted.')) return;
    ONL.busy[ds.id] = true; render();
    try {
      const j = await api({ action: 'mark', key: adminPw(), id: ds.id, status: ds.st, by: 'Committee (website)' });
      const x = ONL.items.find(v => v.id === ds.id); if (x) x.status = ds.st;
      try { localStorage.setItem(ONL_KEY, JSON.stringify(j.summary)); } catch {} applyOnline(j.summary);
      toast(ds.st === 'Added' ? 'Added — the website total is updated 🙏' : ds.st === 'New' ? 'Moved back to new' : 'Marked not received');
    } catch (e) { toast(e.message === 'auth' ? 'Log in again with the committee password' : 'Could not update the sheet — try again'); }
    delete ONL.busy[ds.id]; render();
  },
  adminLogin: () => adminLoginForm(),
  adminLogout: () => { ADMIN = false; ONL.items = null; WK.data = null; try { localStorage.removeItem(ADMIN_KEY); localStorage.removeItem(ADMIN_PW); } catch {} closeModal(); go(PUBLIC_TABS.includes(tab) ? tab : 'dashboard'); toast('Public view — this is what residents see'); },
  gotoTower: ds => { UI.col = { q: '', date: '', tower: ds.tower, mode: '', status: '' }; go('collections'); },
  closeModal,
  addDonation: () => donationForm(),
  editDonation: ds => findD(ds.id)?.online ? toast('This total comes from the online submissions sheet — change it there') : donationForm(findD(ds.id)),
  delDonation: ds => {
    if (findD(ds.id)?.online) return toast('This total comes from the online submissions sheet — mark the submission "Not received" instead');
    const d = findD(ds.id); if (!d || !confirm(`Delete ${d.donor}'s collection of ${inr(d.amount)}?`)) return;
    delFiles(d.receiptIds); S.donations = S.donations.filter(x => x !== d); save(); render(); toast('Deleted');
  },
  thank: ds => { const d = findD(ds.id); openWA(d.phone, fillTpl(S.settings.thanksTpl, { name: d.donor, amount: inr(d.amount) })); },
  filterDate: ds => { UI.col.date = ds.date; const i = $('[data-filter=date]'); if (i) i.value = ds.date; updateColList(); $('#col-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  clearFilters: () => { UI.col = { q: '', date: '', tower: '', mode: '', status: '' }; render(); },
  addProof: () => {
    resetPending();
    openModal(`<form class="form" data-form="proof"><h3>Upload day's receipts</h3>
      <label>Collection date<input type="date" name="date" required value="${today()}"></label>
      ${dropzone('Add WhatsApp screenshots / receipt photos')}
      <label>Note<input name="note" placeholder="e.g. Tower 5 & 6 evening drive — 9 UPI screenshots + cash sheet"></label>
      ${cancelSave('Upload')}</form>`);
  },
  delProof: ds => { const p = S.dayProofs.find(x => x.id === ds.id); if (!p || !confirm('Delete this upload?')) return; delFiles(p.fileIds); S.dayProofs = S.dayProofs.filter(x => x !== p); save(); render(); },
  rmPending: ds => { pending.files.splice(+ds.i, 1); renderPending(); },
  rmKeep: ds => { pending.keep.splice(+ds.i, 1); renderPending(); },
  viewFile: async ds => {
    const ids = ds.ids.split(','), i = +ds.i, f = await getFile(ids[i]);
    if (f && !f.type.startsWith('image/')) return window.open(f.url, '_blank');
    UI.lb = { items: ids.map(id => ({ id, cap: '' })), i }; lightbox();
  },
  slideshow: ds => {
    const items = evidenceItems(); if (!items.length) return;
    UI.lb = { items, i: Math.min(+ds.i || 0, items.length - 1) }; lightbox();
  },
  lbNav: ds => { const lb = UI.lb; lb.i = (lb.i + +ds.d + lb.items.length) % lb.items.length; lightbox(); },

  addPledge: () => pledgeForm(),
  editPledge: ds => pledgeForm(findP(ds.id)),
  delPledge: ds => { const p = findP(ds.id); if (!p || !confirm(`${sheetOn() ? 'Cancel' : 'Delete'} the pledge of ${p.donor}?`)) return; if (sheetOn()) { p.status = 'Cancelled'; syncPledge(p); } else S.pledges = S.pledges.filter(x => x !== p); save(); render(); },
  remind: ds => {
    const p = findP(ds.id), t = today();
    openWA(p.phone, fillTpl(S.settings.reminderTpl, { name: p.donor, amount: p.open ? 'any amount you wish (from ' + inr(S.settings.minDonation) + ')' : inr(pBal(p)) }));
    Object.assign(p, { lastReminded: t, remindCount: (p.remindCount || 0) + 1, reminderDate: addDays(t, 3) });
    save(); syncPledge(p); render(); toast(`${p.phone ? '' : 'No phone saved — pick the contact in WhatsApp. '}Next reminder: ${fmtD(p.reminderDate)}`);
  },
  snooze: ds => { const p = findP(ds.id); p.reminderDate = addDays(today(), 3); save(); syncPledge(p); render(); toast('Reminder moved to ' + fmtD(p.reminderDate)); },
  payPledge: ds => { const p = findP(ds.id); donationForm({ donor: p.donor, phone: p.phone, tower: p.tower, flat: p.flat, amount: p.open ? '' : pBal(p), mode: p.mode, pledgeId: p.id, status: 'Full' }); },

  addVolunteer: () => volunteerForm(),
  editVolunteer: ds => volunteerForm(S.volunteers.find(v => v.id === ds.id)),
  delVolunteer: ds => {
    const v = S.volunteers.find(x => x.id === ds.id); if (!v || !confirm(`Remove ${v.name}?`)) return;
    S.volunteers = S.volunteers.filter(x => x !== v); S.drives.forEach(d => d.volunteerIds = (d.volunteerIds || []).filter(id => id !== v.id)); save(); render();
  },
  inviteVol: ds => {
    const v = S.volunteers.find(x => x.id === ds.id), next = S.drives.filter(d => d.date >= today() && d.status !== 'Done').sort((a, b) => a.date.localeCompare(b.date))[0];
    openWA(v.phone, `🙏 ${v.name} ji, can you join the temple collection drive${next ? ` on ${fmtWD(next.date)} (${next.time})${next.towers?.length ? ' for ' + next.towers.join(', ') : ''}` : ' this week'}? We are at ${lakh(totals().achieved)} of ${lakh(S.settings.target)} — ${totals().daysLeft} days to go. Please reply 👍`);
  },
  addDrive: ds => driveForm(ds.date ? { date: ds.date } : {}),
  editDrive: ds => driveForm(S.drives.find(d => d.id === ds.id)),
  delDrive: ds => { if (confirm('Delete this drive?')) { S.drives = S.drives.filter(d => d.id !== ds.id); save(); render(); } },
  driveDone: ds => { const d = S.drives.find(x => x.id === ds.id); d.status = 'Done'; save(); render(); toast(`Drive marked done — ${inr(driveCollected(d))} collected`); },
  unjoin: ds => { const d = S.drives.find(x => x.id === ds.drive); d.volunteerIds = d.volunteerIds.filter(id => id !== ds.vol); save(); render(); },
  shareDrive: ds => {
    const d = S.drives.find(x => x.id === ds.id), T = totals(), need = Math.max(0, S.settings.minVols - (d.volunteerIds || []).length);
    const st = S.settings, vols = (d.volunteerIds || []).map(volName).filter(Boolean), towers = d.towers || [];
    const lines = [
      `🔱 *Har Har Mahadev* 🙏`,
      `*${st.temple} — Seva Drive*`,
      ``,
      `📅 *${fmtWD(d.date)}*${d.time ? ` · ${d.time}` : ''}`,
      d.meet ? `📍 Meet at: *${d.meet}*` : null,
      `🏢 Visiting: ${towers.length ? towers.join(' & ').replace(/ & (?=.* & )/g, ', ') : 'towers to be decided'}`,
      d.target ? `🎯 Goal for the evening: ${inr(d.target)}` : null,
      ``,
      vols.length ? `🙋 Joining: ${vols.join(', ')}` : null,
      need ? `👉 *We need ${need} more volunteer${need > 1 ? 's' : ''}.* Reply *"I'm in"* to join — even one hour helps.` : `✅ Team is complete — thank you! More hands are always welcome.`,
      ``,
      `📊 So far: *${lakh(T.achieved)}* of ${lakh(st.target)} (${T.pct.toFixed(0)}%) · Prana Pratishtha date yet to be confirmed`,
      siteLink() ? `🎬 Temple film & details: ${siteLink()}` : null,
      ``,
      `Tan · Man · Dhan — every seva counts 🙏`,
    ];
    openWA('', lines.filter(l => l !== null).join('\n').trim());
  },

  addPoll: () => pollForm(),
  editPoll: ds => pollForm(findPoll(ds.poll)),
  delPoll: ds => { if (confirm('Delete this poll and all its votes?')) { S.polls = S.polls.filter(p => p.id !== ds.poll); save(); render(); } },
  togglePoll: ds => { const p = findPoll(ds.poll); p.closed = !p.closed; save(); render(); },
  addVote: ds => voteForm(findPoll(ds.poll)),
  sharePoll: ds => {
    const p = findPoll(ds.poll);
    openWA('', `🗳️ *${p.question}*\n\n${p.options.map((o, i) => `${i + 1}. ${o.text}`).join('\n')}\n\nPlease reply with the option number + your tower & flat 🙏 — ${S.settings.temple} seva team`);
  },
  pollVoters: ds => {
    const p = findPoll(ds.poll);
    openModal(`<h3>${esc(p.question)}</h3><div class="table-wrap" style="margin-top:10px">${p.votes.length ? `<table class="rtable"><thead><tr><th>Name</th><th>Flat</th><th>Phone</th><th>Choice</th><th></th></tr></thead><tbody>
      ${p.votes.map(v => `<tr><td data-label="Name">${esc(v.name)}</td><td data-label="Flat">${esc(v.tower)} ${esc(v.flat)}</td><td data-label="Phone">${esc(v.phone || '—')}</td>
      <td data-label="Choice">${esc(p.options.find(o => o.id === v.optionId)?.text || '')}</td>
      <td data-label=""><button class="btn sm icon danger" data-act="delVote" data-poll="${p.id}" data-vote="${v.id}">🗑</button></td></tr>`).join('')}</tbody></table>` : empty('No votes yet')}</div>
      <div class="actions" style="margin-top:12px"><button class="btn" data-act="closeModal">Close</button></div>`, true);
  },
  delVote: ds => { const p = findPoll(ds.poll); p.votes = p.votes.filter(v => v.id !== ds.vote); save(); render(); ACTIONS.pollVoters(ds); },
  pollRemind: ds => {
    const p = findPoll(ds.poll), o = p.options.find(x => x.id === ds.opt), voters = p.votes.filter(v => v.optionId === o.id);
    const generic = fillTpl(p.reminderTpl, { name: '', option: o.text, question: p.question }).replace(/ +ji,/, ',').replace(/🙏 ,/, '🙏');
    openModal(`<h3>Remind ${voters.length} voter${voters.length === 1 ? '' : 's'} who chose "${esc(o.text)}"</h3>
      <p class="hint" style="margin:6px 0 12px">Tap 💬 for each person — WhatsApp opens with their personalised message. People without a phone can be reached via the group message below.</p>
      <div class="rem-list">${voters.map(v => `<div class="rem"><div><div class="who">${esc(v.name)} <span class="muted small">· ${esc(v.tower)} ${esc(v.flat)}</span></div><div class="meta">${esc(v.phone || 'no phone')}${v.reminded ? ` · reminded ${fmtD(v.reminded)}` : ''}</div></div>
        <div class="row-actions"><button class="btn sm wa" data-act="waVoter" data-poll="${p.id}" data-vote="${v.id}" data-opt="${o.id}">💬 Remind</button></div></div>`).join('')}</div>
      <div class="actions" style="margin-top:14px"><button class="btn" data-act="copyNumbers" data-poll="${p.id}" data-opt="${o.id}">Copy numbers</button>
        <button class="btn wa" data-act="waGroup" data-msg="${esc(generic)}">Send one group message</button><button class="btn primary" data-act="closeModal">Done</button></div>`, true);
  },
  waVoter: ds => {
    const p = findPoll(ds.poll), o = p.options.find(x => x.id === ds.opt), v = p.votes.find(x => x.id === ds.vote);
    openWA(v.phone, fillTpl(p.reminderTpl, { name: v.name || '', option: o.text, question: p.question }));
    v.reminded = today(); save();
    const btn = $(`[data-act=waVoter][data-vote="${v.id}"]`); if (btn) { btn.textContent = '✓ Sent'; btn.classList.remove('wa'); }
  },
  copyNumbers: ds => { const p = findPoll(ds.poll); copyText(p.votes.filter(v => v.optionId === ds.opt && v.phone).map(v => v.phone).join(', ') || '(no phone numbers)'); },
  waGroup: ds => openWA('', ds.msg),

  editWeek: ds => {
    const w = weeksData().find(x => x.start === ds.week);
    openModal(`<form class="form" data-form="week"><h3>Week of ${fmtD(w.start)} – ${fmtD(w.end)}</h3><input type="hidden" name="week" value="${w.start}">
      <label>Target for this week (₹) — leave blank to use suggested ${inr(w.suggested)}<input type="number" name="target" min="0" step="1000" value="${w.custom ? w.target : ''}"></label>
      <fieldset><legend>Towers to cover this week</legend>${checks('towers', S.settings.towers, w.towers)}</fieldset>${cancelSave()}</form>`);
  },
  autoPlan: () => {
    const W = weeksData(); if (!W.length) return;
    if (Object.keys(S.weekPlans).some(k => W.some(w => w.start === k && (S.weekPlans[k].towers?.length || S.weekPlans[k].target != null))) && !confirm('Replace the current week targets & tower assignments?')) return;
    const ts = towerStats();
    const towers = [...S.settings.towers].sort((a, b) => (ts[a]?.amount || 0) - (ts[b]?.amount || 0));
    const eligible = W.filter(w => w.days >= 3 && w.end >= today());
    const plan = eligible.length ? eligible : W;
    const totalDays = sum(plan.map(w => w.days));
    let k = 0;
    plan.forEach((w, i) => {
      const n = i === plan.length - 1 ? towers.length - k : Math.round(towers.length * w.days / totalDays);
      S.weekPlans[w.start] = { ...(S.weekPlans[w.start] || {}), target: null, towers: towers.slice(k, k + n) };
      k += n;
    });
    W.filter(w => !plan.includes(w)).forEach(w => S.weekPlans[w.start] = { ...(S.weekPlans[w.start] || {}), target: null, towers: [], notes: S.weekPlans[w.start]?.notes || 'Final follow-ups & pledge collection' });
    save(); render(); toast('Weeks planned ✨');
  },

  timerToggle: ds => { const t = TIMERS[ds.k]; if (t.running) { t.acc += Date.now() - t.start; t.running = false; } else { t.start = Date.now(); t.running = true; } tickTimers(); },
  timerReset: ds => { Object.assign(TIMERS[ds.k], { acc: 0, running: false, start: 0 }); tickTimers(); },
  copyScript: () => copyText(fillTpl(scriptTpl())),
  shareScript: () => openWA('', `🛕 *Visit script (2 min)*\n\n${fillTpl(scriptTpl())}`),
  editScript: () => openModal(`<form class="form" data-form="script"><h3>Edit ${UI.lang === 'hi' ? 'Hindi' : 'English'} script</h3><input type="hidden" name="lang" value="${UI.lang}">
    <textarea name="text" rows="16">${esc(scriptTpl())}</textarea><p class="hint">Placeholders: {society} {temple} {achieved} {target} {pct} {remaining} {deadline} {daysLeft} {min} {upi}</p>
    <div class="actions"><button type="button" class="btn ghost" data-act="resetScript">Reset to default</button><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn primary">Save</button></div></form>`, true),
  resetScript: () => { const ta = $('#modal-body textarea[name=text]'); ta.value = UI.lang === 'hi' ? DEFAULT_SCRIPT_HI : DEFAULT_SCRIPT_EN; },
  delPhoto: ds => { if (!confirm('Remove this photo?')) return; delFiles([ds.id]); S.presentation.photos = S.presentation.photos.filter(p => p.id !== ds.id); save(); render(); },
  delVideo: () => { if (!confirm('Remove the uploaded video?')) return; delFiles([S.presentation.videoFileId]); S.presentation.videoFileId = null; save(); render(); },

  setAmt: ds => { const i = $('#modal-body [name=amount]'); if (!i) return; i.value = ds.v; document.querySelectorAll('#modal-body .chip[data-v]').forEach(c => c.classList.toggle('on', c.dataset.v === ds.v)); updatePayBox(); saveDraft(); },
  saveQr: ds => {
    const f = $(`#modal-body form[data-form=${ds.ctx === 'sv' ? 'sevaBook2' : 'selfDonate'}]`);
    const amt = f ? Math.round(+(ds.ctx === 'sv' ? (f.how.value === 'full' ? f.share.value : f.paidNow.value) : f.amount.value) || 0) : 0;
    saveDraft({ payAt: Date.now() });
    const a = document.createElement('a'); a.href = QR_IMG; a.download = 'Temple-seva-UPI-QR.jpg'; document.body.appendChild(a); a.click(); a.remove();
    toast(IOS ? 'If the QR opens as a picture: press and hold it › Save to Photos. Then scan it from GPay › gallery.' : `QR saved ✓ Open GPay / PhonePe › Scan › gallery, then type ${amt ? inr(amt) : 'the amount'}`);
  },
  payApp: async (ds, b) => {
    let amt, note;
    if (ds.ctx === 'sv') { const f = $('#modal-body form[data-form=sevaBook2]'); if (!f) return; const share = +f.share.value || 0; amt = f.how.value === 'full' ? share : Math.min(share, Math.round(+f.paidNow.value || 0)); const x = findSeva(f.seva.value); note = `Seva ${x ? x.name.slice(0, 30) : ''}`; }
    else { const f = $('#modal-body form[data-form=selfDonate]'); if (!f) return; amt = Math.round(+f.amount.value || 0);
      const who = [f.tower.value.replace('Tower ', ''), f.flat.value].filter(Boolean).join('-'); note = `Temple seva${who ? ' ' + who : ''}`; }
    saveDraft({ payAt: Date.now() });
    // GPay, PhonePe and Paytm all refuse website payment links to this business UPI ID (tested 12 Dec),
    // so every button copies the UPI ID and just opens the app; the donor pastes it under "Pay UPI ID".
    const prefill = false;
    const ok = await copyText(S.settings.upi, prefill ? `Opening ${APP_NAMES[ds.app]} with the UPI ID and ${inr(amt)} filled in. UPI ID also copied ✓` : `UPI ID copied ✓ In ${APP_NAMES[ds.app]} tap "Pay UPI ID", paste, enter ${amt > 0 ? inr(amt) : 'any amount'}`);
    if (ok && b) { b.classList.add('copied'); setTimeout(() => b.classList.remove('copied'), 3000); }
    if (!ON_PHONE) return toast('On a computer, scan the QR code with your phone to pay 🙏');
    setTimeout(() => { location.href = prefill ? appLink(ds.app, amt, note) : openAppLink(ds.app); }, prefill ? 600 : 1200);
  },
  catAdd: () => { const tb = $('#cat-rows'); if (!tb) return; const id = 's' + Date.now().toString(36).slice(-6);
    tb.insertAdjacentHTML('beforeend', `<tr data-row="${id}"><td><input name="cname" placeholder="New seva" aria-label="Seva name" required></td><td><input name="camount" type="number" min="1000" step="1000" value="51000" list="lvls" aria-label="Amount" required></td><td><select name="cgroup" aria-label="Section"><option value="">Temple</option><option value="event">Mahotsav</option></select></td><td><button type="button" class="btn sm ghost" data-act="catRm">Remove</button></td></tr>`); tb.lastElementChild.querySelector('input').focus(); },
  catRm: (ds, b) => b.closest('tr').remove(),
  payNow: (ds, b) => {
    const f = $('#modal-body form[data-form=selfDonate]'), amt = Math.round(+f.amount.value || 0);
    if (!(amt > 0)) { f.amount.focus(); return toast('Choose or type the amount first'); }
    saveDraft({ payAt: Date.now() }); updatePayBox();
    location.href = b.href;   // opens the UPI app chooser on the phone
  },
  setCoverage: ds => {
    const cur = (S.coverage || {})[ds.tower] || 0;
    const v = window.prompt(`Door-to-known: what % of the known families in ${ds.tower} have been visited?`, cur); if (v == null) return;
    const n = Math.max(0, Math.min(100, Math.round(+v || 0)));
    (S.coverage ||= {})[ds.tower] = n; save(); render(); toast(`${ds.tower}: ${n}% of known families visited`);
  },
  copyUpi: async (ds, b) => {
    const ok = await copyText(S.settings.upi, `UPI ID copied ✓ ${S.settings.upi}`);
    if (ok && b) { const old = b.innerHTML; b.innerHTML = '✓ Copied'; b.classList.add('copied'); setTimeout(() => { b.innerHTML = old; b.classList.remove('copied'); }, 2500); }
  },
  seek: ds => { const v = $('#film'); if (!v) return; v.currentTime = +ds.t; v.play().catch(() => {}); v.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
  shareFilm: () => {
    const T = totals(), st = S.settings;
    openWA('', `🔱 *${st.temple}* — ${st.society}\n\n“Where there is no temple, there is no dharma.”\n\nFoundation ${st.foundationPct}% complete · Shivling arrived · Carved stone has arrived and Rajasthani shilpkars have started work.\n${lakh(T.achieved)} received — ${lakh(T.remaining)} more needed. Prana Pratishtha: date yet to be confirmed.\n\nGive from ${inr(st.minDonation)} or sponsor a seva. HDFC UPI: ${st.upi}\n\n🎬 Watch our temple film.\nHar Har Mahadev 🙏`);
  },
  bookSeva: ds => {
    const x = S.sevas.find(v => v.id === ds.seva);
    const v = sevaVal(x), amts = [...(v.open >= x.amount ? [x.amount] : []), ...v.parts];
    openModal(`<form class="form" data-form="sevaBook"><h3>Book: ${esc(x.name)} — ${inr(x.amount)}</h3><input type="hidden" name="seva" value="${x.id}">
      <label>Amount booked<select name="amount">${amts.map(a => `<option value="${a}">${a === x.amount ? 'Full seva · ' : 'Part · '}${inr(a)}</option>`).join('')}</select></label>
      <div class="grid2"><label class="span2">Sponsor name (as on plaque)<input name="name" required></label>
        <label>Tower<select name="tower">${towerOpts('')}</select></label><label>Flat no.<input name="flat"></label>
        <label>Phone (WhatsApp)<input name="phone" type="tel"></label><label>Mode<select name="mode">${MODES.map(m => `<option>${m}</option>`).join('')}</select></label></div>
      <fieldset><legend>Payment</legend>${radios('pay', ['Pledge — pay later', 'Paid now'], 'Pledge — pay later')}
        <label>Pledge reminder on<input type="date" name="reminderDate" value="${addDays(today(), 5)}"></label></fieldset>${cancelSave('Book slot')}</form>`);
  },
  unbookSeva: ds => {
    const x = S.sevas.find(v => v.id === ds.seva), b = x.bookings.find(v => v.id === ds.b);
    if (!confirm(`Cancel ${b.name}'s booking for ${x.name}?${b.donationId ? ' (The recorded collection stays.)' : ''}`)) return;
    const p = S.pledges.find(v => v.id === b.pledgeId); if (p && p.status === 'Pending') p.status = 'Cancelled';
    x.bookings = x.bookings.filter(v => v !== b); save(); render();
  },
  addSeva: () => ACTIONS.editSeva({}),
  editSeva: ds => {
    const x = S.sevas.find(v => v.id === ds.seva) || {};
    openModal(`<form class="form" data-form="sevaEdit"><h3>${x.id ? 'Edit' : 'Add'} seva item</h3><input type="hidden" name="id" value="${esc(x.id || '')}">
      <div class="grid2"><label class="span2">Name<input name="name" required value="${esc(x.name || '')}"></label>
      <label>Offering (₹)<input type="number" name="amount" min="1" required value="${esc(x.amount || '')}"></label>
      <label>Slots<input type="number" name="slots" min="${x.bookings?.length || 1}" required value="${esc(x.slots || 1)}"></label></div>
      <div class="actions">${x.id && !x.bookings.length ? '<button type="button" class="btn ghost danger" data-act="delSeva" data-seva="' + x.id + '">Delete</button>' : ''}<button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn primary">Save</button></div></form>`);
  },
  delSeva: ds => { S.sevas = S.sevas.filter(v => v.id !== ds.seva); save(); closeModal(); render(); },
  chooseSeva: ds => sevaChoiceForm(ds.seva, ds.how || ''),
  sevaPick: ds => sevaPickForm(ds.mode),
  printReceipt: () => { const t = document.title; document.title = `Receipt ${RC.data.no.replace(/\//g, '-')}`; window.print(); setTimeout(() => document.title = t, 1000); },
  askReceipt: () => receiptRequestForm(),
  reloadReceipts: () => { RC.list = null; loadReceipts(true); ONL.items = null; loadOnlineList(true); render(); },
  rcIssue: async (ds, b) => {
    b.disabled = true; b.textContent = 'Issuing…';
    try {
      const j = await api({ action: 'receiptIssue', key: adminPw(), source: ds.source, id: ds.id, payIndex: +ds.i, by: 'Committee (website)' });
      RC.list = null; loadReceipts(true); toast(`Receipt ${j.no} ${j.existing ? 'already existed' : 'issued'} · tap 💬 Send to WhatsApp it`);
    } catch (e) { toast({ 'not-paid': 'Not confirmed as paid, so no receipt', 'no-phone': 'Add the donor mobile number in the Google Sheet first', 'no-flat': 'Add the flat number in the Google Sheet first' }[e.message] || 'Could not issue the receipt'); b.disabled = false; b.textContent = '🧾 Issue receipt'; }
  },
  rcCopy: ds => copyText(rcLink(ds.token)),
  rcCancel: async ds => { if (!confirm(`Cancel receipt ${ds.no}? Its link will stop working.`)) return; try { await api({ action: 'receiptCancel', key: adminPw(), no: ds.no }); RC.list = null; loadReceipts(true); toast('Receipt cancelled'); } catch (e) { toast('Could not cancel'); } },
  rcReqDone: async ds => { try { await api({ action: 'requestDone', key: adminPw(), phone: ds.phone, by: 'Committee (website)' }); RC.list = null; loadReceipts(true); } catch (e) { toast('Could not update'); } },
  toggleQr: (ds, b) => { const box = b.closest('.qr-box'); box.classList.toggle('qr-open'); b.textContent = box.classList.contains('qr-open') ? 'Hide QR' : '▦ Show QR to scan from another phone'; },
  copySevaLink: () => copyText(SITE_URL + '#seva'),
  donateAmt: ds => { selfDonateForm(); ACTIONS.setAmt({ v: ds.v }); },
  svQuick: ds => { const f = $('#modal-body form[data-form=sevaBook2]'); if (!f) return; f.paidNow.value = ds.v; updateSevaForm(); },
  svPayNow: (ds, b) => { const f = $('#modal-body form[data-form=sevaBook2]'); if (f) saveDraft(); location.href = b.href; },
  honourAll: () => honourAllForm(),
  shareNews: () => { const n = NEWS[0], st = S.settings, T = totals(); openWA('', `${n.icon} *${n.title}*\n${st.temple}\n\n${n.text}${n.notice ? `\n\n📣 *${n.notice.split(':')[0]}:*${n.notice.slice(n.notice.indexOf(':') + 1)}` : ''}\n\n🙏 ${lakh(T.achieved)} of ${lakh(st.target)} received so far · Prana Pratishtha: date yet to be confirmed\nChoose your seva or give any amount: ${siteLink()}\nHar Har Mahadev 🔱`); },
  honourFix: () => { const st = S.settings; openWA(st.auditPhone, `🙏 Correction for the temple honour roll — ${st.temple}\n\nName: \nTower & flat: \nCorrect amount: ₹\nWhat is wrong: \n\n(Please attach the receipt or UPI screenshot if you have it.) Har Har Mahadev`); },
  shareSevas: () => {
    const open = S.sevas.map(x => [x, sevaVal(x)]).filter(([, v]) => v.open);
    const line = ([x, v]) => `• ${x.name}: ${inr(x.amount)}${x.slots > 1 ? ' each' : ''}${v.booked ? ` (${lakh(v.open)} still open)` : ''}${v.parts.length ? ` · parts of ${v.parts.map(a => lakh(a)).join('/')}` : ''}`;
    const ev = open.filter(([x]) => x.group === 'event').map(line).join('\n');
    openWA('', `🔱 *Dedicate a part of Mahadev's home* — ${S.settings.temple}\n⏳ First come, first served · booking closes on *${fmtD(SEVA_FREEZE)}*\n\n${open.filter(([x]) => x.group !== 'event').map(([x, v]) => `• ${x.name}: ${inr(x.amount)}${x.slots > 1 ? ' each' : ''}${v.booked ? ` (${lakh(v.open)} still open)` : ''}${v.parts.length ? ` · parts of ${v.parts.map(a => lakh(a)).join('/')}` : ''}`).join('\n')}${ev ? `\n\n🪔 *Prana Pratishtha Mahotsav sevas* (date yet to be confirmed):\n${ev}` : ''}\n\nSevas from ₹51,000 to ₹2 lakh · pay a booking amount now, the rest in instalments.\n🪔 Sponsors of ₹51,000+ (top 30) sit in the Day 1, 2 or 3 pooja and are carved on the black-stone plaque.\nFamily seva from ${inr(S.settings.minDonation)} • UPI: ${S.settings.upi}\n📞 To book a seva: *${S.settings.auditName} · ${fmtPhone(S.settings.auditPhone)}* (call or WhatsApp)\n🌐 See all sevas: ${siteLink()}#seva\nHar Har Mahadev 🙏`);
  },
  setIdol: ds => {
    const x = S.idols.find(v => v.id === ds.id);
    const v = window.prompt(`Sponsor for ${x.name} (leave blank if open):`, x.sponsor || ''); if (v == null) return;
    x.sponsor = v.trim(); save(); render();
  },
  shareLedger: () => {
    const t = today(), ws = mondayOf(t), T = totals();
    const days = []; for (let d = ws; d <= t; d = addDays(d, 1)) days.push(d);
    const lines = days.map(d => { const ds = S.donations.filter(x => x.date === d); return ds.length ? `${fmtWD(d)}: ${inr(sum(ds.map(x => x.amount)))} (${ds.length} entr${ds.length === 1 ? 'y' : 'ies'})` : null; }).filter(Boolean);
    openWA('', `📒 *Weekly ledger — ${S.settings.temple}*\nWeek of ${fmtD(ws)}\n\n${lines.join('\n') || 'No collections recorded yet this week.'}\n\n*This week:* ${inr(sumRange(ws, t))}\n*Total achieved:* ${lakh(T.achieved)} of ${lakh(S.settings.target)} (${T.pct.toFixed(1)}%)\n*Pledged, still due:* ${inr(T.pledgedPending)}\n*Remaining:* ${lakh(T.remaining)} · ${T.daysLeft} days to Prana Pratishtha\n\nEvery rupee receipted 🙏 Har Har Mahadev`);
  },
  selfDonate: () => selfDonateForm(),
  remindDrive: ds => { const d = S.drives.find(x => x.id === ds.id); if (d) openWA('', remindMsg(d)); },
  icsDrive: ds => { const d = S.drives.find(x => x.id === ds.id); if (d) { download(`temple-drive-${d.date}.ics`, icsFor([d]), 'text/calendar'); toast('Open the file to add it: your phone will alert 30 min before'); } },
  icsAll: () => { const L = S.drives.filter(d => d.status !== 'Done' && d.date >= today()); if (!L.length) return toast('No upcoming drives'); download('temple-drives.ics', icsFor(L), 'text/calendar'); toast(`${L.length} drives: each alerts 30 min before`); },
  enableAlerts: async () => { try { const p = await Notification.requestPermission(); toast(p === 'granted' ? 'Alerts on: this phone will notify 30 min before each drive (while the site is open)' : 'Alerts not allowed'); render(); } catch { toast('This browser does not support alerts'); } },
  shareAudio: async () => {
    const a = AUDIO[UI.lang] || AUDIO.en, name = `Temple-visit-script-${UI.lang === 'hi' ? 'Hindi' : 'English'}.m4a`;
    try {
      const blob = await (await fetch(a.file)).blob(), file = new File([blob], name, { type: 'audio/mp4' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) return await navigator.share({ files: [file], text: `🔊 ${S.settings.temple}: 2-minute visit script (${a.label}). Har Har Mahadev 🙏` });
    } catch (e) { if (e.name === 'AbortError') return; }
    const l = document.createElement('a'); l.href = a.file; l.download = name; l.click();
    toast('Audio downloaded. Attach it in WhatsApp with 📎');
  },
  acceptSub: ds => {
    const x = S.submissions.find(v => v.id === ds.id); if (!x) return;
    const d = { id: uid(), created: Date.now(), date: x.date, donor: x.donor, phone: x.phone, tower: x.tower, flat: x.flat, occupancy: x.occupancy, amount: x.amount,
      status: 'Full', mode: x.mode === 'Cash to volunteer' ? 'Cash' : x.mode, ref: x.ref, collectedBy: 'Self (resident form)', notes: 'Submitted by resident', receiptIds: [...x.receiptIds], committed: 0 };
    S.donations.push(d); x.addedId = d.id; save(); render(); toast(`${x.donor} added to collections 🙏`);
  },
  delSub: ds => { if (!confirm('Delete this submission?')) return; const x = S.submissions.find(v => v.id === ds.id); delFiles(x.receiptIds); S.submissions = S.submissions.filter(v => v.id !== ds.id); save(); render(); },
  shareAudit: () => {
    const st = S.settings;
    openWA(st.auditPhone, `🧾 *Temple donation — receipt for audit*\n${st.temple}\n\nName: \nTower & flat: \nOwner / Tenant: \nAmount: ₹\nUPI / UTR ref: \n\n📎 Payment screenshot attached.\nHar Har Mahadev 🙏`);
  },
  sendAudit: () => { const r = UI.lastSub; if (r) openWA(S.settings.auditPhone, auditMsg(r)); },
  shareReceiptFile: async () => {
    const r = UI.lastSub; if (!r) return;
    try { await navigator.share({ files: UI.lastShare, text: auditMsg(r) }); }
    catch (e) { if (e.name !== 'AbortError') { toast('Sharing not available — opening WhatsApp instead'); openWA(S.settings.auditPhone, auditMsg(r)); } }
  },
  depositCash: ds => {
    const list = cashStats().byHolder[ds.who] || [];
    if (!list.length || !confirm(`Mark ${inr(sum(list.map(d => d.amount)))} cash held by ${ds.who} as deposited to the temple account today?`)) return;
    list.forEach(d => d.depositedOn = today()); save(); render(); toast('Cash marked as deposited ✅');
  },
  exportCSV: () => {
    const cols = ['date', 'donor', 'phone', 'tower', 'flat', 'amount', 'status', 'committed', 'occupancy', 'mode', 'ref', 'collectedBy', 'cashWith', 'depositedOn', 'notes'];
    const rows = [...S.donations].sort((a, b) => a.date.localeCompare(b.date)).map(d => cols.map(c => d[c] ?? '').concat((d.receiptIds || []).length));
    download(`collections-${today()}.csv`, toCSV([[...cols, 'receipts'], ...rows]), 'text/csv');
  },
  exportPledgesCSV: () => {
    const cols = ['donor', 'phone', 'tower', 'flat', 'amount', 'paid', 'dueDate', 'reminderDate', 'status', 'lastReminded', 'notes'];
    download(`pledges-${today()}.csv`, toCSV([cols, ...S.pledges.map(p => cols.map(c => p[c] ?? ''))]), 'text/csv');
  },
  exportBackup: async () => {
    toast('Preparing backup…');
    const files = await FileDB.all().catch(() => []);
    const enc = await Promise.all(files.map(async f => ({ id: f.id, name: f.name, type: f.type, data: await blobToDataURL(f.blob) })));
    download(`temple-drive-backup-${today()}.json`, JSON.stringify({ app: 'templeFundDrive', version: 1, exported: new Date().toISOString(), state: S, files: enc }), 'application/json');
  },
  demo: () => { if ((S.donations.length || S.volunteers.length) && !confirm('Replace current data with demo data?')) return; loadDemo(); },
  reset: async () => {
    if (!confirm('Delete ALL data (collections, pledges, volunteers, photos)? Download a backup first if needed.')) return;
    await FileDB.clear().catch(() => {}); fileCache.clear(); S = defaults(); save(); render(); toast('All data cleared');
  },
};
const toCSV = rows => '﻿' + rows.map(r => r.map(v => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n');
const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });

function lightbox() {
  const lb = UI.lb, it = lb.items[lb.i], n = lb.items.length;
  openModal(`<div class="lightbox"><div class="stage">${it.src ? `<img src="${it.src}" alt="${esc(it.cap)}">` : `<span data-file="${it.id}"></span>`}</div>
    ${it.cap ? `<div class="cap">${esc(it.cap)}</div>` : ''}
    <div class="nav">${n > 1 ? `<button class="btn" data-act="lbNav" data-d="-1">← Prev</button>` : '<span></span>'}<span class="muted small">${lb.i + 1} / ${n}</span>
    ${n > 1 ? `<button class="btn" data-act="lbNav" data-d="1">Next →</button>` : '<span></span>'}</div>
    <div class="actions"><button class="btn primary" data-act="closeModal">Close</button></div></div>`, true);
}

/* ---------- timers ---------- */
const TIMERS = { script: { dur: 120, acc: 0, start: 0, running: false }, pres: { dur: 600, acc: 0, start: 0, running: false } };
const mmss = s => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;
function tickTimers() {
  for (const [k, t] of Object.entries(TIMERS)) {
    const el = $(`[data-timer="${k}"]`); if (!el) continue;
    const elapsed = (t.acc + (t.running ? Date.now() - t.start : 0)) / 1000, rem = t.dur - elapsed;
    el.querySelector('.t-time').textContent = rem >= 0 ? mmss(Math.ceil(rem)) : '+' + mmss(-rem);
    el.querySelector('.pbar span').style.width = pctOf(elapsed, t.dur) + '%';
    el.classList.toggle('over', rem < 0);
    el.querySelector('[data-act=timerToggle]').textContent = t.running ? '⏸ Pause' : elapsed > 0 ? '▶ Resume' : '▶ Start';
    if (k === 'pres') $$('.agenda li').forEach((li, i) => {
      const a = AGENDA[i], started = elapsed > 0;
      li.classList.toggle('now', started && elapsed >= a.s && elapsed < a.e);
      li.classList.toggle('done', started && elapsed >= a.e);
    });
  }
}
setInterval(() => { if (TIMERS.script.running || TIMERS.pres.running) tickTimers(); }, 250);

/* ---------- demo data ---------- */
function loadDemo() {
  const st = S.settings, t = today();
  const names = ['Ramesh Sharma', 'Sunita Gupta', 'Anil Mehta', 'Priya Iyer', 'Vikas Patel', 'Neha Joshi', 'Suresh Reddy', 'Kavita Nair', 'Rajesh Agarwal', 'Pooja Verma', 'Manoj Kulkarni', 'Deepa Rao', 'Amit Singh', 'Swati Desai', 'Harish Pillai', 'Meena Chauhan', 'Sanjay Tiwari', 'Ritu Bansal', 'Gopal Krishnan', 'Anjali Mishra', 'Prakash Jain', 'Lata Bhat', 'Vivek Saxena', 'Rekha Menon', 'Arun Dubey', 'Shalini Kapoor', 'Mahesh Yadav', 'Nidhi Arora'];
  const amts = [5100, 5100, 5100, 11000, 2100, 21000, 11000, 3100, 51000, 1100, 5100, 7100];
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const vols = ['Ravi Kumar', 'Anita Shah', 'Deepak Rao', 'Kiran Joshi', 'Mohan Das', 'Seema Pandey', 'Ajay Thakur'].map((name, i) => ({
    id: uid(), name, phone: '', role: i === 0 ? 'Coordinator' : i === 1 ? 'Accounts / Receipts' : i === 2 ? 'Team Lead' : 'Volunteer',
    tower: st.towers[i % st.towers.length], flat: String(101 + i * 100), slot: i % 2 ? 'Evenings after 7 PM' : 'Weekend mornings',
    avail: i % 2 ? ['Mon', 'Wed', 'Fri', 'Sat'] : ['Tue', 'Thu', 'Sat', 'Sun'], towers: st.towers.slice(i * 2, i * 2 + 3), notes: '',
  }));
  const donations = []; let ni = 0;
  for (let back = 6; back >= 0; back--) {
    const date = addDays(t, -back), n = 3 + Math.floor(Math.random() * 5);
    for (let j = 0; j < n; j++) {
      const amount = pick(amts), part = Math.random() < 0.12;
      donations.push({
        id: uid(), created: Date.now() - back * 864e5 + j, date, donor: names[ni++ % names.length], phone: '',
        tower: st.towers[(back * 3 + j) % 12], flat: String((1 + Math.floor(Math.random() * 15)) * 100 + 1 + Math.floor(Math.random() * 4)),
        amount, status: part ? 'Part' : 'Full', committed: part ? amount * 2 : 0, mode: Math.random() < 0.65 ? 'UPI' : 'Cash',
        ref: '', collectedBy: pick(vols).name, notes: '', receiptIds: [], reminderDate: addDays(t, 2),
      });
    }
  }
  const pledges = donations.filter(d => d.status === 'Part').map(d => ({ id: uid(), created: Date.now(), donor: d.donor, phone: '', tower: d.tower, flat: d.flat, amount: d.committed - d.amount, paid: 0, mode: d.mode, dueDate: addDays(t, 2), reminderDate: addDays(t, Math.random() < .5 ? -1 : 2), status: 'Pending', notes: 'Balance of part payment', sourceDonationId: d.id }));
  pledges.push(
    { id: uid(), created: Date.now(), donor: 'Yogesh Malhotra', phone: '', tower: st.towers[13], flat: '904', amount: 11000, paid: 0, mode: 'UPI', dueDate: addDays(t, 5), reminderDate: t, status: 'Pending', notes: 'Salary on 1st' },
    { id: uid(), created: Date.now(), donor: 'Bhavna Sethi', phone: '', tower: st.towers[14], flat: '1203', amount: 5100, paid: 0, mode: 'Cash', dueDate: addDays(t, 4), reminderDate: addDays(t, 3), status: 'Pending', notes: 'Call before visiting' },
  );
  const drives = [0, 1, 2, 4].map((k, i) => ({
    id: uid(), created: Date.now(), date: addDays(t, k), time: k % 2 ? '10:00 AM – 1:00 PM' : '7:00 PM – 9:00 PM', meet: 'Clubhouse gate',
    towers: st.towers.slice(12 + i * 2, 14 + i * 2), volunteerIds: vols.slice(i, i + 2 + (i % 2)).map(v => v.id), target: 100000, status: 'Planned', notes: '',
  }));
  const polls = defaultPolls();
  polls.forEach(p => { const n = 6 + Math.floor(Math.random() * 10); for (let i = 0; i < n; i++) p.votes.push({ id: uid(), optionId: pick(p.options).id, name: pick(names), phone: '', tower: pick(st.towers), flat: String(100 + i * 101), at: Date.now() }); });
  S = { ...S, donations, pledges, volunteers: vols, drives, polls, weekPlans: {} };
  save(); render(); toast('Demo data loaded — use "Reset everything" in Settings to clear it');
}

/* =========================================================================
   EVENT WIRING
   ========================================================================= */
document.addEventListener('click', e => {
  const tb = e.target.closest('[data-tab]:not([data-act])');
  if (tb && tb.closest('#tabs, .subnav')) return go(tb.dataset.tab);
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  if (!ADMIN && !PUBLIC_ACTS.has(b.dataset.act)) return;
  const fn = ACTIONS[b.dataset.act];
  if (fn) { e.preventDefault(); fn(b.dataset, b, e); }
});
modal().addEventListener('click', e => { if (e.target === modal()) closeModal(); });
modal().addEventListener('close', () => { if ($('#modal-body form[data-form=selfDonate]')) { const d = draftGet(); delete d.payAt; draftSet(d); } resetPending(); UI.lb = null; });

document.addEventListener('submit', e => {
  const form = e.target.closest('form[data-form]'); if (!form) return;
  e.preventDefault();
  FORMS[form.dataset.form](Object.fromEntries(new FormData(form)), form, e.submitter);
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.filter) { UI.col[el.dataset.filter] = el.value; updateColList(); }
  if (el.closest && el.closest('form[data-form=sevaBook2]')) updateSevaForm();
  if (el.closest && el.closest('form[data-form=selfDonate]')) { if (el.name === 'amount') { document.querySelectorAll('#modal-body .chip[data-v]').forEach(c => c.classList.toggle('on', c.dataset.v === el.value)); } updatePayBox(); saveDraft(); }
  if (el.matches && el.matches('[data-honour]')) { const q = el.value.trim().toLowerCase().replace(/[\s-]+/g, ''); const l = $('#honour-list'); if (l) l.innerHTML = honourRoll().map((x, i) => ({ x, i })).filter(({ x }) => !q || (x.donor + x.note).toLowerCase().replace(/[\s-]+/g, '').includes(q)).map(({ x, i }) => honourRow(x, i)).join('') || '<li class="muted">No match. Use “Report a correction” and the committee will add you.</li>'; }
  if (el.dataset.files === 'q') { FILES.q = el.value; const l = $('#files-list'); if (l) l.innerHTML = filesList(); }
  if (el.dataset.lg === 'q') { LG.q = el.value; const l = $('#lg-list'); if (l) l.innerHTML = ledgerList(); }
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.closest && el.closest('form[data-form=sevaBook2]')) updateSevaForm();
  if (el.matches('[data-shotf]')) { UI.shotF = el.value; render(); return; }
  if (el.dataset.files === 'folder') { FILES.folder = el.value; const l = $('#files-list'); if (l) l.innerHTML = filesList(); }
  if (el.name === 'status' && el.closest('form[data-form=donation]')) { const p = $('[data-part]'); if (p) p.hidden = el.value !== 'Part'; }
  if (el.matches('[data-pick]')) { addPending(el.files); el.value = ''; }
  if (el.matches('[data-vstower]')) { VS.tower = el.value; render(); }
  if (el.dataset.lg && el.dataset.lg !== 'q') { LG[el.dataset.lg] = el.value; if (el.dataset.lg === 'sec') LG.st = ''; render(); }
  if (el.matches('[data-join]') && el.value) {
    const d = S.drives.find(x => x.id === el.dataset.join); (d.volunteerIds ||= []).push(el.value); save(); render(); toast(`${volName(el.value)} joined the drive 🙋`);
  }
  if (el.matches('[data-pledge-filter]')) { UI.pledgeStatus = el.value; render(); }
  if (el.matches('[data-lang]')) { UI.lang = el.value; render(); }
  if (el.matches('[data-film]')) { UI.film = el.value; render(); }
  if (el.matches('[data-film-lang]')) { UI.filmLang = el.value; render(); }
  if (el.matches('[data-week-note]')) { S.weekPlans[el.dataset.weekNote] = { ...(S.weekPlans[el.dataset.weekNote] || {}), notes: el.value }; save(); toast('Note saved'); }
  if (el.matches('[data-caption]')) { const p = S.presentation.photos.find(x => x.id === el.dataset.caption); if (p) { p.caption = el.value; save(); } }
  if (el.matches('[data-upload=photos]') && el.files.length) {
    toast('Uploading photos…'); const ids = await storeFiles([...el.files]);
    S.presentation.photos.push(...ids.map(id => ({ id, caption: '' }))); save(); render(); toast(`${ids.length} photo${ids.length > 1 ? 's' : ''} added`);
  }
  if (el.matches('[data-upload=video]') && el.files[0]) {
    toast('Saving video…'); const [id] = await storeFiles([el.files[0]]);
    if (S.presentation.videoFileId) delFiles([S.presentation.videoFileId]);
    S.presentation.videoFileId = id; save(); render(); toast('Video saved');
  }
  if (el.matches('[data-import]') && el.files[0]) {
    try {
      const obj = JSON.parse(await el.files[0].text());
      if (!obj.state) throw new Error('Not a backup file');
      if (!confirm('Importing replaces all current data on this device. Continue?')) return;
      await FileDB.clear(); fileCache.clear();
      for (const f of obj.files || []) await FileDB.put({ id: f.id, name: f.name, type: f.type, blob: await (await fetch(f.data)).blob(), created: Date.now() });
      S = merge(obj.state); save(); render(); toast('Backup imported ✅');
    } catch (err) { toast('Import failed: ' + err.message); }
    el.value = '';
  }
});

/* drag & drop + paste for receipts */
document.addEventListener('dragover', e => { const z = e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.add('over'); } });
document.addEventListener('dragleave', e => { const z = e.target.closest('[data-drop]'); if (z) z.classList.remove('over'); });
document.addEventListener('drop', e => { const z = e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.remove('over'); addPending(e.dataTransfer.files); } });
document.addEventListener('paste', e => {
  if (!modal().open || !$('#modal-body [data-drop]')) return;
  const files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
  if (files.length) { e.preventDefault(); addPending(files); }
});
document.addEventListener('keydown', e => {
  if (UI.lb && modal().open && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) ACTIONS.lbNav({ d: e.key === 'ArrowRight' ? 1 : -1 });
});
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (/^receipt=/.test(h) || tab === 'receipt') return render(); if (h === 'admin') return ADMIN ? go('collections') : adminLoginForm(); if (tabOk(h) && h !== tab) { tab = h; render(); } });
if (location.hash === '#admin' && !ADMIN) setTimeout(adminLoginForm, 0);

loadOnline(); loadSevaStatus(); setInterval(() => { loadSevaStatus(); loadOnline(); if (ADMIN && ONLINE_URL && !document.querySelector('dialog[open]')) loadOnlineList(true); }, 5 * 60000);
// Returning from GPay / PhonePe: if the page was reloaded, reopen the form; if not, jump to the screenshot step
function resumeDonate() {
  const d = draftGet(); if (!d.payAt || Date.now() - d.payAt > 3 * 3600000) return;
  const open = $('#modal-body form[data-form=selfDonate]');
  if (open) { const c = open.querySelector('.callout.good'); if (!c) { open.querySelector('h3').insertAdjacentHTML('afterend', '<div class="callout good">Welcome back! If the payment went through, <b>attach the screenshot in step 3</b> and tap Submit.</div>'); } const z = open.querySelector('[data-drop]'); if (z) z.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  else if (!modal().open) { if (!PUBLIC_TABS.includes(tab)) go('dashboard'); selfDonateForm({ back: true }); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(resumeDonate, 400); });
setTimeout(resumeDonate, 600);
render();
