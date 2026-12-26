export interface StoreInfo {
  name: string;
  addr: string;
  gstin: string;
  dl: string;
  phone: string;
  ownerName: string;
  ownerMob: string;
  email: string;
  prefix: string;
  low: number;
  expAlert: number;
  state: string;
  hours: string;
  upiId: string;
  bank: string;
}

export interface MedInfo {
  id: string;
  name: string;
  gen: string;
  form: string;
  pack: string;
  hsn: string;
  gst: number;
  rack: string;
  sch: 'OTC' | 'H' | 'H1' | 'X';
  mfr: string;
}

export interface BatchInfo {
  id: string;
  med: string;
  no: string;
  exp: Date;
  stock: number;
  mrp: number;
  cost: number;
}

export interface CartLine {
  med: string;
  name: string;
  batch: string;
  bno: string;
  exp: Date;
  hsn: string;
  qty: number;
  mrp: number;
  gst: number;
}

export interface CalcResult {
  sub: number;
  disc: number;
  net: number;
  taxable: number;
  gst: number;
  cgst: number;
  sgst: number;
  round: number;
  total: number;
  lines: (CartLine & { amt: number; tx: number; g: number })[];
  slabs: Record<string, { tx: number; g: number }>;
}

export interface SaleRecord {
  no: string;
  date: Date;
  cust: string;
  cname: string;
  mob: string;
  doctor: string;
  items: CartLine[];
  discType: 'pct' | 'amt';
  discVal: number;
  calc: CalcResult;
  pay: { mode: 'Cash' | 'UPI' | 'Card' | 'Cheque' | 'Credit'; ref: string };
  by: string;
}

export interface PatientRecord {
  id: string;
  name: string;
  age: number;
  g: 'M' | 'F' | 'Other';
  mob: string;
  doc: string;
  last: number;
  refill: number;
  meds: string[];
  status: 'Active' | 'Inactive';
  due: number;
  reminded?: string;
}

export interface DoctorSlot {
  t: string;
  bk: string | null;
  blk: boolean;
}

export interface DoctorRecord {
  id: string;
  name: string;
  qual: string;
  spec: string;
  reg: string;
  mob: string;
  mode: string;
  appr: 'approved' | 'pending' | 'expired';
  from?: number;
  to?: number;
  sent?: number;
  active: boolean;
  slots: Record<string, { status: 'live' | 'pending' | 'full'; start: string; dur: number; list: DoctorSlot[] }>;
  unav: string[];
  hist: { d: Date; t: string; n: string; c: string }[];
}

export interface SupplierRecord {
  id: string;
  name: string;
  person: string;
  mob: string;
  gstin: string;
  city: string;
  due: number;
  status: 'Active' | 'Inactive';
}

export interface PurchaseOrder {
  no: string;
  sup: string;
  date: Date;
  items: [string, number, number][];
  status: 'Draft' | 'Sent' | 'Confirmed' | 'Shipped' | 'Received';
}

export interface AdjRecord {
  d: Date;
  med: string;
  bno: string;
  delta: number;
  reason: string;
  by: string;
}

export interface ReturnRecord {
  no: string;
  inv: string;
  date: Date;
  cname: string;
  items: { name: string; qty: number }[];
  amt: number;
  mode: string;
  reason: string;
}

export interface LedgerEntry {
  d: Date;
  type: 'Income' | 'Expense' | 'Return';
  head: string;
  amt: number;
  mode: string;
}

export interface UserRole {
  name: string;
  role: 'Admin' | 'Pharmacist' | 'Billing Staff';
  mob: string;
  on: boolean;
  last: string;
}

export interface StaffRec {
  id: string;
  name: string;
  role: string;
  shift: string;
  off: number;
  bio: boolean;
}

export interface AttRec {
  adm: 'P' | 'H' | 'L' | 'A' | null;
  admAt?: Date | null;
  bin?: Date;
  bout?: Date;
}

export interface PromoCamp {
  id: string;
  type: 'doctor' | 'pharmacy' | 'medicine';
  ref: string;
  head: string;
  place: string[];
  radius: number;
  daily: number;
  start: Date;
  end: Date;
  status: 'Live' | 'In review' | 'Paused' | 'Ended';
  views: number;
  clicks: number;
  conv: number;
  rev: number;
  spend: number;
}

export interface OfferRec {
  id: string;
  title: string;
  type: string;
  val: number;
  min: number;
  on: string;
  till: Date;
  uses: number;
  status: 'Active' | 'Paused' | 'Expired';
}

export interface SaleEventRec {
  id: string;
  name: string;
  dates: string;
  req: string;
  perk: string;
  joined: boolean;
  g: string;
}

export interface PendingRow {
  p: string;
  mob: string;
  act: string;
  cls: 'info' | 'warn' | 'plum' | 'ok' | 'sos';
  det: string;
  sub: string;
  time: string;
  btn: string;
  go: string;
}

export const TODAY = new Date();
TODAY.setHours(0, 0, 0, 0);

export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const addD = (n: number, b: Date = TODAY) => {
  const d = new Date(b);
  d.setDate(d.getDate() + n);
  return d;
};
export const expM = (n: number) => new Date(TODAY.getFullYear(), TODAY.getMonth() + n + 1, 0);
export const fd = (d: Date) => `${String(d.getDate()).padStart(2, '0')} ${MON[d.getMonth()]} ${d.getFullYear()}`;
export const fexp = (d: Date) => `${MON[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
export const ft = (d: Date) => d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
export const dk = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const daysDiff = (a: Date, b: Date) => Math.round((a.getTime() - b.getTime()) / 864e5);
export const inr = (n: number) => '₹' + (Math.round(n * 100) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const inr0 = (n: number) => (n < 0 ? '− ₹' : '₹') + Math.abs(Math.round(n)).toLocaleString('en-IN');

export function inWords(n: number): string {
  let num = Math.round(n);
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const w = (x: number) => (x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : ''));
  const h = (x: number) => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + w(x % 100) : '') : w(x));
  if (!num) return 'Zero';
  let s = '';
  const cr = Math.floor(num / 1e7);
  num %= 1e7;
  const la = Math.floor(num / 1e5);
  num %= 1e5;
  const th = Math.floor(num / 1e3);
  num %= 1e3;
  if (cr) s += h(cr) + ' Crore ';
  if (la) s += h(la) + ' Lakh ';
  if (th) s += h(th) + ' Thousand ';
  if (num) s += h(num);
  return s.trim();
}

export function calcBill(items: CartLine[], discType: 'pct' | 'amt', discVal: number): CalcResult {
  const sub = items.reduce((a, i) => a + i.mrp * i.qty, 0);
  const disc = discType === 'pct' ? (sub * Math.min(discVal || 0, 100)) / 100 : Math.min(discVal || 0, sub);
  const net = sub - disc;
  const f = sub ? net / sub : 0;
  let taxable = 0;
  let gst = 0;
  const slabs: Record<string, { tx: number; g: number }> = {};
  const lines = items.map((i) => {
    const amt = i.mrp * i.qty * f;
    const tx = amt / (1 + i.gst / 100);
    const g = amt - tx;
    taxable += tx;
    gst += g;
    slabs[i.gst] = slabs[i.gst] || { tx: 0, g: 0 };
    slabs[i.gst].tx += tx;
    slabs[i.gst].g += g;
    return { ...i, amt, tx, g };
  });
  const total = Math.round(net);
  return { sub, disc, net, taxable, gst, cgst: gst / 2, sgst: gst / 2, round: total - net, total, lines, slabs };
}

export const INITIAL_MEDS: MedInfo[] = [
  { id: 'm1', name: 'Metformin 500mg', gen: 'Metformin', form: 'Tablet', pack: '10 Tab', hsn: '30049099', gst: 12, rack: 'A1', sch: 'H', mfr: 'Sun Pharma' },
  { id: 'm2', name: 'Glimepiride 2mg', gen: 'Glimepiride', form: 'Tablet', pack: '10 Tab', hsn: '30049099', gst: 12, rack: 'A1', sch: 'H', mfr: 'Sanofi' },
  { id: 'm3', name: 'Telmisartan 40mg', gen: 'Telmisartan', form: 'Tablet', pack: '10 Tab', hsn: '30049099', gst: 12, rack: 'A2', sch: 'H', mfr: 'Glenmark' },
  { id: 'm4', name: 'Amlodipine 5mg', gen: 'Amlodipine', form: 'Tablet', pack: '10 Tab', hsn: '30049099', gst: 12, rack: 'A2', sch: 'H', mfr: 'Cipla' },
  { id: 'm5', name: 'Atorvastatin 10mg', gen: 'Atorvastatin', form: 'Tablet', pack: '10 Tab', hsn: '30049099', gst: 12, rack: 'A3', sch: 'H', mfr: 'Lupin' },
  { id: 'm6', name: 'Paracetamol 650mg', gen: 'Paracetamol', form: 'Tablet', pack: '15 Tab', hsn: '30049063', gst: 12, rack: 'B1', sch: 'OTC', mfr: 'Micro Labs' },
  { id: 'm7', name: 'Pantoprazole 40mg', gen: 'Pantoprazole', form: 'Tablet', pack: '15 Tab', hsn: '30049099', gst: 12, rack: 'B2', sch: 'H', mfr: 'Alkem' },
  { id: 'm8', name: 'Azithromycin 500mg', gen: 'Azithromycin', form: 'Tablet', pack: '3 Tab', hsn: '30042019', gst: 12, rack: 'B3', sch: 'H1', mfr: 'Cipla' },
  { id: 'm9', name: 'Cetirizine 10mg', gen: 'Cetirizine', form: 'Tablet', pack: '10 Tab', hsn: '30049099', gst: 12, rack: 'B1', sch: 'OTC', mfr: "Dr. Reddy's" },
  { id: 'm10', name: 'ORS Sachet 21g', gen: 'Oral Rehydration Salts', form: 'Powder', pack: '1 Sachet', hsn: '30049099', gst: 12, rack: 'C1', sch: 'OTC', mfr: 'FDC' },
  { id: 'm11', name: 'Vitamin D3 60K', gen: 'Cholecalciferol', form: 'Capsule', pack: '4 Cap', hsn: '21069099', gst: 18, rack: 'C2', sch: 'OTC', mfr: 'Mankind' },
  { id: 'm12', name: 'Insulin Glargine 100IU', gen: 'Insulin Glargine', form: 'Injection', pack: '3ml Pen', hsn: '30043110', gst: 5, rack: 'F1 (Fridge)', sch: 'H', mfr: 'Biocon' },
  { id: 'm13', name: 'Dextromethorphan Syrup', gen: 'Dextromethorphan', form: 'Syrup', pack: '100 ml', hsn: '30049099', gst: 12, rack: 'C3', sch: 'H', mfr: 'Abbott' },
  { id: 'm14', name: 'Amoxicillin 500mg', gen: 'Amoxicillin', form: 'Capsule', pack: '10 Cap', hsn: '30041010', gst: 12, rack: 'B3', sch: 'H', mfr: 'Alkem' },
  { id: 'm15', name: 'Glucometer Strips', gen: 'Blood glucose strips', form: 'Device', pack: '50 Strips', hsn: '38220090', gst: 12, rack: 'D1', sch: 'OTC', mfr: 'Accu-Chek' },
];

export const INITIAL_BATCHES: BatchInfo[] = (
  [
    ['m1', 'MTF24A11', 14, 240, 28, 19],
    ['m1', 'MTF25B02', 22, 120, 28, 19.5],
    ['m2', 'GLM24C07', 9, 90, 62, 44],
    ['m3', 'TLM24D19', 11, 160, 60, 41],
    ['m4', 'AML24E02', 16, 200, 35, 22],
    ['m5', 'ATV24F15', 2, 18, 45, 30],
    ['m5', 'ATV25A03', 20, 60, 45, 31],
    ['m6', 'PCM24G08', 12, 22, 33, 21],
    ['m7', 'PAN24H11', 7, 140, 95, 62],
    ['m8', 'AZI24J05', 1, 25, 72, 49],
    ['m9', 'CTZ23K10', -1, 30, 18, 10],
    ['m9', 'CTZ25L01', 24, 80, 18, 10],
    ['m10', 'ORS24M04', 0, 45, 21, 13],
    ['m11', 'VTD24N09', 10, 64, 128, 82],
    ['m12', 'INS24P02', 5, 8, 1240, 960],
    ['m13', 'DXM24Q06', 3, 26, 115, 74],
    ['m14', 'AMX24R01', 6, 0, 98, 64],
    ['m15', 'GLS24S03', 15, 12, 849, 610],
  ] as [string, string, number, number, number, number][]
).map(([m, b, e, st, mrp, c], i) => ({ id: 'b' + (i + 1), med: m, no: b, exp: expM(e), stock: st, mrp, cost: c }));

export const INITIAL_PATIENTS: PatientRecord[] = [
  { id: 'p1', name: 'Rahul Sharma', age: 45, g: 'M', mob: '98765 43210', doc: 'Dr. Amit Verma', last: -2, refill: 0, meds: ['m1', 'm2', 'm3'], status: 'Active', due: 0 },
  { id: 'p2', name: 'Suman Das', age: 38, g: 'F', mob: '91234 56781', doc: 'Dr. Priya Nair', last: -1, refill: 1, meds: ['m7', 'm9'], status: 'Active', due: 240 },
  { id: 'p3', name: 'Arun Patnaik', age: 52, g: 'M', mob: '98811 22334', doc: 'Dr. Amit Verma', last: -5, refill: 3, meds: ['m4', 'm5'], status: 'Active', due: 0 },
  { id: 'p4', name: 'Neha Gupta', age: 29, g: 'F', mob: '90011 22334', doc: 'Dr. Rohit Singh', last: -29, refill: 0, meds: ['m1'], status: 'Active', due: 0 },
  { id: 'p5', name: 'Prakash Shaw', age: 61, g: 'M', mob: '99001 12233', doc: 'Dr. Amit Verma', last: -12, refill: -1, meds: ['m3', 'm4', 'm12'], status: 'Active', due: 1180 },
  { id: 'p6', name: 'Meena Kumari', age: 55, g: 'F', mob: '98300 44556', doc: 'Dr. Meena Kapoor', last: -8, refill: 5, meds: ['m11', 'm6'], status: 'Active', due: 0 },
  { id: 'p7', name: 'Kavita Joshi', age: 34, g: 'F', mob: '97480 11223', doc: 'Dr. Meena Kapoor', last: -3, refill: 6, meds: ['m14', 'm9'], status: 'Active', due: 0 },
  { id: 'p8', name: 'Lakshmi Devi', age: 62, g: 'F', mob: '94330 77889', doc: 'Dr. Amit Verma', last: -15, refill: 2, meds: ['m1', 'm4', 'm15'], status: 'Active', due: 0 },
  { id: 'p9', name: 'Sourav Ghosh', age: 47, g: 'M', mob: '98742 66110', doc: 'Dr. Rohit Singh', last: -60, refill: -20, meds: ['m6'], status: 'Inactive', due: 0 },
  { id: 'p10', name: 'Priyanka Roy', age: 31, g: 'F', mob: '90073 55441', doc: 'Dr. Priya Nair', last: -6, refill: 7, meds: ['m11'], status: 'Active', due: 0 },
];

export const INITIAL_DOCTORS: DoctorRecord[] = [
  {
    id: 'd1',
    name: 'Dr. Amit Verma',
    qual: 'MBBS, MD',
    spec: 'General Physician',
    reg: 'WBMC12345',
    mob: '98300 12345',
    mode: 'Video + In-Pharmacy',
    appr: 'approved',
    from: -50,
    to: 130,
    active: true,
    unav: [dk(addD(4))],
    hist: [
      { d: addD(-50), t: 'Approved', n: 'Valid until ' + fd(addD(130)), c: '#2a9615' },
      { d: addD(-232), t: 'Approved', n: 'Expired ' + fd(addD(-50)), c: '#8a97a8' },
    ],
    slots: {
      [dk(TODAY)]: {
        status: 'live',
        start: '10:00 AM',
        dur: 15,
        list: ['10:00 AM', '10:15 AM', '10:30 AM', '10:45 AM', '11:00 AM', '11:15 AM'].map((t, idx) => ({
          t,
          bk: idx === 0 ? 'Rahul Sharma' : idx === 2 ? 'Suman Das' : idx === 5 ? 'Arun Patnaik' : null,
          blk: false,
        })),
      },
    },
  },
  {
    id: 'd2',
    name: 'Dr. Priya Nair',
    qual: 'MBBS, DGO',
    spec: 'Gynecologist',
    reg: 'WBMC58210',
    mob: '98311 58210',
    mode: 'Video',
    appr: 'pending',
    sent: 0,
    active: true,
    unav: [],
    hist: [{ d: addD(0), t: 'Request sent', n: 'Awaiting doctor approval', c: '#f2b84b' }],
    slots: {},
  },
  {
    id: 'd3',
    name: 'Dr. Rohit Singh',
    qual: 'MBBS, MS',
    spec: 'Orthopedic',
    reg: 'WBMC33487',
    mob: '98312 33487',
    mode: 'In-Pharmacy',
    appr: 'expired',
    from: -235,
    to: -52,
    active: false,
    unav: [],
    hist: [{ d: addD(-235), t: 'Approved', n: 'Expired ' + fd(addD(-52)), c: '#8a97a8' }],
    slots: {},
  },
  {
    id: 'd4',
    name: 'Dr. Meena Kapoor',
    qual: 'MBBS, MD',
    spec: 'Pediatrician',
    reg: 'WBMC90911',
    mob: '98313 90911',
    mode: 'Video + In-Pharmacy',
    appr: 'approved',
    from: -95,
    to: 88,
    active: true,
    unav: [],
    hist: [{ d: addD(-95), t: 'Approved', n: 'Valid until ' + fd(addD(88)), c: '#2a9615' }],
    slots: {
      [dk(TODAY)]: {
        status: 'live',
        start: '09:30 AM',
        dur: 15,
        list: ['09:30 AM', '09:45 AM', '10:00 AM', '10:15 AM', '10:30 AM', '10:45 AM'].map((t, idx) => ({
          t,
          bk: idx === 2 ? 'Meena Kumari' : idx === 4 ? 'Kavita Joshi' : null,
          blk: false,
        })),
      },
    },
  },
];

export const INITIAL_SUPPLIERS: SupplierRecord[] = [
  { id: 's1', name: 'Eastern Medico Agencies', person: 'Subrata Paul', mob: '98300 11001', gstin: '19AAACE1111A1Z2', city: 'Kolkata', due: 18450, status: 'Active' },
  { id: 's2', name: 'Kalyani Pharma Distributors', person: 'Rina Sen', mob: '98300 22002', gstin: '19AAACK2222B1Z3', city: 'Kalyani', due: 0, status: 'Active' },
  { id: 's3', name: 'Howrah Drug House', person: 'Md. Imran', mob: '98300 33003', gstin: '19AAACH3333C1Z4', city: 'Howrah', due: 6200, status: 'Active' },
  { id: 's4', name: 'Sealdah Medical Suppliers', person: 'Tapas Roy', mob: '98300 44004', gstin: '19AAACS4444D1Z5', city: 'Kolkata', due: 0, status: 'Inactive' },
];

export const INITIAL_POS: PurchaseOrder[] = [
  { no: 'PO-2611-014', sup: 's1', date: addD(-1), items: [['m14', 200, 64], ['m6', 150, 21]], status: 'Shipped' },
  { no: 'PO-2611-013', sup: 's3', date: addD(-3), items: [['m12', 20, 960]], status: 'Confirmed' },
  { no: 'PO-2610-012', sup: 's2', date: addD(-9), items: [['m1', 300, 19], ['m4', 200, 22]], status: 'Received' },
  { no: 'PO-2610-011', sup: 's1', date: addD(-16), items: [['m9', 100, 10]], status: 'Received' },
];

export const INITIAL_USERS: UserRole[] = [
  { name: 'Anil Banerjee', role: 'Admin', mob: '98765 43210', on: true, last: 'Today, 09:02 AM' },
  { name: 'Riya Mondal', role: 'Pharmacist', mob: '90070 11223', on: true, last: 'Today, 08:47 AM' },
  { name: 'Babu Das', role: 'Billing Staff', mob: '90070 44556', on: true, last: 'Yesterday, 08:55 PM' },
  { name: 'Sanjay Kar', role: 'Billing Staff', mob: '90070 77889', on: false, last: '12 days ago' },
];

export const INITIAL_STAFF: StaffRec[] = [
  { id: 'E01', name: 'Anil Banerjee', role: 'Owner / Admin', shift: '09:00-21:00', off: 0, bio: true },
  { id: 'E02', name: 'Riya Mondal', role: 'Pharmacist', shift: '09:00-17:00', off: 3, bio: true },
  { id: 'E03', name: 'Babu Das', role: 'Billing Staff', shift: '13:00-21:00', off: 2, bio: true },
  { id: 'E04', name: 'Sanjay Kar', role: 'Billing Staff', shift: '09:00-17:00', off: 4, bio: false },
  { id: 'E05', name: 'Puja Sen', role: 'Pharmacy Assistant', shift: '10:00-18:00', off: 5, bio: true },
  { id: 'E06', name: 'Rakesh Yadav', role: 'Delivery', shift: '11:00-20:00', off: 1, bio: true },
];

export const INITIAL_PENDING: PendingRow[] = [
  { p: 'Rahul Sharma', mob: '98765 43210', act: 'Verify prescription', cls: 'info', det: 'Uploaded · 2 mins ago', sub: 'Rx #1024', time: '10:24 AM', btn: 'Verify', go: 'rx' },
  { p: 'Suman Das', mob: '91234 56781', act: 'Patient consent', cls: 'warn', det: 'Consent pending', sub: 'Rx #1023', time: '09:50 AM', btn: 'Send OTP', go: 'rx' },
  { p: 'Arun Patnaik', mob: '98811 22334', act: 'Consultation request', cls: 'plum', det: 'Dr. Amit Verma', sub: 'Rx #1021', time: '09:15 AM', btn: 'View', go: 'doctors' },
  { p: 'Neha Gupta', mob: '90011 22334', act: 'Refill due', cls: 'ok', det: 'Metformin 500mg', sub: 'Due today', time: '08:45 AM', btn: 'Bill refill', go: 'refills' },
  { p: 'Prakash Shaw', mob: '99001 12233', act: 'Review AI analysis', cls: 'sos', det: 'Confidence 72%', sub: 'Rx #1018', time: '08:20 AM', btn: 'Review', go: 'rx' },
];

export const INITIAL_CAMPS: PromoCamp[] = [
  {
    id: 'AD-1031',
    type: 'doctor',
    ref: 'd1',
    head: 'Dr. Amit Verma, MBBS, MD · General Physician · Consult at ABC Medical Store',
    place: ['Home · Leading doctors', 'Doctor search results'],
    radius: 5,
    daily: 300,
    start: addD(-12),
    end: addD(18),
    status: 'Live',
    views: 18420,
    clicks: 612,
    conv: 41,
    rev: 24600,
    spend: 3060,
  },
  {
    id: 'AD-1029',
    type: 'pharmacy',
    ref: 'OF-21',
    head: 'ABC Medical Store · Free home delivery above ₹499',
    place: ['Home · Pharmacies near you', 'Medicine search results'],
    radius: 3,
    daily: 200,
    start: addD(-20),
    end: addD(10),
    status: 'Live',
    views: 26310,
    clicks: 840,
    conv: 96,
    rev: 41280,
    spend: 3360,
  },
  {
    id: 'AD-1027',
    type: 'medicine',
    ref: 'm11',
    head: 'Vitamin D3 60K · 4 Cap · in stock near you',
    place: ['Medicine search results'],
    radius: 5,
    daily: 150,
    start: addD(-9),
    end: addD(5),
    status: 'Paused',
    views: 7120,
    clicks: 205,
    conv: 22,
    rev: 2816,
    spend: 615,
  },
  {
    id: 'AD-1024',
    type: 'doctor',
    ref: 'd4',
    head: 'Dr. Meena Kapoor, MBBS, MD · Pediatrician · Consult at ABC Medical Store',
    place: ['Home · Leading doctors', 'Specialty pages'],
    radius: 10,
    daily: 250,
    start: addD(-44),
    end: addD(-14),
    status: 'Ended',
    views: 30110,
    clicks: 980,
    conv: 57,
    rev: 34200,
    spend: 4900,
  },
];

export const INITIAL_OFFERS: OfferRec[] = [
  { id: 'OF-21', title: 'Free home delivery above ₹499', type: 'Free delivery', val: 0, min: 499, on: 'All OTC & devices', till: addD(10), uses: 96, status: 'Active' },
  { id: 'OF-19', title: '10% off on diabetes care', type: 'Percent off', val: 10, min: 299, on: 'Diabetes care', till: addD(4), uses: 38, status: 'Active' },
  { id: 'OF-17', title: 'Free BP & sugar check with any purchase', type: 'Free health check', val: 0, min: 0, on: 'All OTC & devices', till: addD(20), uses: 61, status: 'Active' },
  { id: 'OF-12', title: '₹50 off on vitamins above ₹399', type: 'Flat ₹ off', val: 50, min: 399, on: 'Vitamins & supplements', till: addD(-6), uses: 44, status: 'Expired' },
];

export const INITIAL_EVENTS: SaleEventRec[] = [
  { id: 'EV1', name: 'SevaDharam Health Week', dates: '01 Jan – 07 Jan', req: 'At least 10% off on 5 or more OTC products', perk: '2× visibility on the patient app home screen', joined: false, g: 'linear-gradient(130deg,#C2410C,#E0510F 55%,#F47A2E)' },
  { id: 'EV2', name: 'World Diabetes Day', dates: '03 Jan', req: 'Free blood sugar check with any purchase', perk: 'Featured in the "Diabetes care" banner', joined: true, g: 'linear-gradient(130deg,#0F2A44,#1F6FB2)' },
  { id: 'EV3', name: 'Winter Wellness Sale', dates: '20 Jan – 29 Jan', req: 'At least 15% off on vitamins & immunity products', perk: 'Push notification to 25,000 nearby app users', joined: false, g: 'linear-gradient(130deg,#1E6A10,#2A9615 60%,#5BBF3E)' },
];

export const INITIAL_LEDGER: LedgerEntry[] = [
  { d: addD(-25), type: 'Expense', head: 'Shop rent', amt: 15000, mode: 'Bank' },
  { d: addD(-20), type: 'Expense', head: 'Electricity bill', amt: 3840, mode: 'UPI' },
  { d: addD(-5), type: 'Expense', head: 'Staff salary (2)', amt: 22000, mode: 'Bank' },
  { d: addD(-2), type: 'Expense', head: 'Courier & packaging', amt: 960, mode: 'Cash' },
];

export const INITIAL_ADJ: AdjRecord[] = [
  { d: addD(-3), med: 'm6', bno: 'PCM24G08', delta: -6, reason: 'Damaged in transit', by: 'Riya Mondal' },
  { d: addD(-7), med: 'm11', bno: 'VTD24N09', delta: 4, reason: 'Stock count correction', by: 'Anil Banerjee' },
];

export const INITIAL_SALES: SaleRecord[] = [
  {
    no: 'SD-INV-1294',
    date: addD(0),
    cust: 'p2',
    cname: 'Suman Das',
    mob: '91234 56781',
    doctor: 'Dr. Priya Nair',
    items: [{ med: 'm7', name: 'Pantoprazole 40mg', batch: 'b9', bno: 'PAN24H11', exp: expM(7), hsn: '30049099', qty: 1, mrp: 95, gst: 12 }, { med: 'm9', name: 'Cetirizine 10mg', batch: 'b12', bno: 'CTZ25L01', exp: expM(24), hsn: '30049099', qty: 3, mrp: 18, gst: 12 }],
    discType: 'pct',
    discVal: 3,
    calc: calcBill([{ med: 'm7', name: 'Pantoprazole 40mg', batch: 'b9', bno: 'PAN24H11', exp: expM(7), hsn: '30049099', qty: 1, mrp: 95, gst: 12 }, { med: 'm9', name: 'Cetirizine 10mg', batch: 'b12', bno: 'CTZ25L01', exp: expM(24), hsn: '30049099', qty: 3, mrp: 18, gst: 12 }], 'pct', 3),
    pay: { mode: 'UPI', ref: 'UPI4182930112' },
    by: 'Riya Mondal',
  },
  {
    no: 'SD-INV-1296',
    date: addD(0),
    cust: 'walk',
    cname: 'Walk-in Customer',
    mob: '',
    doctor: '',
    items: [{ med: 'm15', name: 'Glucometer Strips', batch: 'b18', bno: 'GLS24S03', exp: expM(15), hsn: '38220090', qty: 1, mrp: 849, gst: 12 }, { med: 'm3', name: 'Telmisartan 40mg', batch: 'b4', bno: 'TLM24D19', exp: expM(11), hsn: '30049099', qty: 2, mrp: 60, gst: 12 }],
    discType: 'amt',
    discVal: 0,
    calc: calcBill([{ med: 'm15', name: 'Glucometer Strips', batch: 'b18', bno: 'GLS24S03', exp: expM(15), hsn: '38220090', qty: 1, mrp: 849, gst: 12 }, { med: 'm3', name: 'Telmisartan 40mg', batch: 'b4', bno: 'TLM24D19', exp: expM(11), hsn: '30049099', qty: 2, mrp: 60, gst: 12 }], 'amt', 0),
    pay: { mode: 'Cash', ref: '' },
    by: 'Babu Das',
  },
  {
    no: 'SD-INV-1292',
    date: addD(0),
    cust: 'p3',
    cname: 'Arun Patnaik',
    mob: '98811 22334',
    doctor: 'Dr. Amit Verma',
    items: [{ med: 'm5', name: 'Atorvastatin 10mg', batch: 'b7', bno: 'ATV25A03', exp: expM(20), hsn: '30049099', qty: 3, mrp: 45, gst: 12 }],
    discType: 'amt',
    discVal: 0,
    calc: calcBill([{ med: 'm5', name: 'Atorvastatin 10mg', batch: 'b7', bno: 'ATV25A03', exp: expM(20), hsn: '30049099', qty: 3, mrp: 45, gst: 12 }], 'amt', 0),
    pay: { mode: 'UPI', ref: 'UPI7749201823' },
    by: 'Riya Mondal',
  },
  {
    no: 'SD-INV-1295',
    date: addD(0),
    cust: 'p9',
    cname: 'Sourav Ghosh',
    mob: '98742 66110',
    doctor: 'Dr. Rohit Singh',
    items: [{ med: 'm12', name: 'Insulin Glargine 100IU', batch: 'b15', bno: 'INS24P02', exp: expM(5), hsn: '30043110', qty: 3, mrp: 1240, gst: 5 }, { med: 'm11', name: 'Vitamin D3 60K', batch: 'b14', bno: 'VTD24N09', exp: expM(10), hsn: '21069099', qty: 2, mrp: 128, gst: 18 }],
    discType: 'amt',
    discVal: 6,
    calc: calcBill([{ med: 'm12', name: 'Insulin Glargine 100IU', batch: 'b15', bno: 'INS24P02', exp: expM(5), hsn: '30043110', qty: 3, mrp: 1240, gst: 5 }, { med: 'm11', name: 'Vitamin D3 60K', batch: 'b14', bno: 'VTD24N09', exp: expM(10), hsn: '21069099', qty: 2, mrp: 128, gst: 18 }], 'amt', 6),
    pay: { mode: 'UPI', ref: 'UPI9912345611' },
    by: 'Anil Banerjee',
  },
];
