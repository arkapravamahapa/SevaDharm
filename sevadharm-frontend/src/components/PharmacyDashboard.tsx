import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Eye,
  Lock,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Send,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import '../styles/pharmacy-portal.css';
import {
  AdjRecord,
  AttRec,
  BatchInfo,
  calcBill,
  CartLine,
  daysDiff,
  dk,
  DoctorRecord,
  expM,
  fd,
  fexp,
  ft,
  INITIAL_ADJ,
  INITIAL_BATCHES,
  INITIAL_CAMPS,
  INITIAL_DOCTORS,
  INITIAL_EVENTS,
  INITIAL_LEDGER,
  INITIAL_MEDS,
  INITIAL_OFFERS,
  INITIAL_PATIENTS,
  INITIAL_PENDING,
  INITIAL_POS,
  INITIAL_SALES,
  INITIAL_STAFF,
  INITIAL_SUPPLIERS,
  INITIAL_USERS,
  inr,
  inr0,
  inWords,
  LedgerEntry,
  MedInfo,
  MON,
  OfferRec,
  PatientRecord,
  PendingRow,
  PromoCamp,
  PurchaseOrder,
  ReturnRecord,
  SaleEventRec,
  SaleRecord,
  StaffRec,
  StoreInfo,
  SupplierRecord,
  TODAY,
  UserRole,
  addD,
} from './pharmacy/pharmacyData';

interface PharmacyDashboardProps {
  currentUser?: any;
  onLogout?: () => void;
}

type PharmTab =
  | 'dash'
  | 'rx'
  | 'patients'
  | 'doctors'
  | 'refills'
  | 'pos'
  | 'sales'
  | 'returns'
  | 'inventory'
  | 'purchases'
  | 'promos'
  | 'reports'
  | 'staff'
  | 'settings';

const ASSETS = '/portal-assets/SevaDharam-images';

const AV_GRADS = [
  'linear-gradient(135deg,#7B4FB8,#B592F0)',
  'linear-gradient(135deg,#E0510F,#F08A3C)',
  'linear-gradient(135deg,#1F6FB2,#59B4F0)',
  'linear-gradient(135deg,#2A9615,#5BBF3E)',
  'linear-gradient(135deg,#E11D48,#FB7185)',
];

function initials(name: string): string {
  return name
    .replace(/^Dr\.?\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function avGrad(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) % AV_GRADS.length;
  return AV_GRADS[h];
}

function Disc({ src, delay = '0s', alt = '' }: { src: string; delay?: string; alt?: string }) {
  return (
    <span className="g3" style={{ animationDelay: delay }}>
      <span className="gl3" />
      <img className="i3d" src={src} alt={alt} />
    </span>
  );
}

const WALKIN: PatientRecord = {
  id: 'walk',
  name: 'Walk-in Customer',
  age: 0,
  g: 'Other',
  mob: '',
  doc: '',
  last: 0,
  refill: 30,
  meds: [],
  status: 'Active',
  due: 0,
};

const SALES_7D = [
  { day: 'Sun', val: 7820 },
  { day: 'Mon', val: 5210 },
  { day: 'Tue', val: 6450 },
  { day: 'Wed', val: 4890 },
  { day: 'Thu', val: 4720 },
  { day: 'Fri', val: 4053 },
  { day: 'Sat', val: 5533, today: true },
];

const TOP_MEDS = [
  { name: 'Atorvastatin 10mg', sold: 154, pct: 100, hot: true },
  { name: 'Metformin 500mg', sold: 130, pct: 84, hot: false },
  { name: 'Dextromethorphan Syrup', sold: 86, pct: 56, hot: false },
  { name: 'Vitamin D3 60K', sold: 76, pct: 49, hot: false },
  { name: 'ORS Sachet 21g', sold: 74, pct: 48, hot: false },
];

const NOTIFICATIONS = [
  { text: 'New prescription uploaded by Rahul Sharma', time: '2 mins ago', icon: `${ASSETS}/icons-new/alarm.png` },
  { text: 'Patient consent completed for Suman Das', time: '12 mins ago', icon: `${ASSETS}/icons-new/users.png` },
  { text: 'Consultation confirmed for Arun Patnaik with Dr. Amit Verma', time: '25 mins ago', icon: `${ASSETS}/icons-original/icon_3d_doctor.png` },
  { text: 'Refill due today for Neha Gupta', time: '1 hr ago', icon: `${ASSETS}/icons-new/alarm.png` },
  { text: 'Settlement of ₹8,750 processed to your bank', time: '2 hr ago', icon: `${ASSETS}/icons-new/package.png` },
];

const APPR_LABEL: Record<DoctorRecord['appr'], [string, string]> = {
  approved: ['Approved', 'ok'],
  pending: ['Request pending', 'warn'],
  expired: ['Approval expired', 'info'],
};

const PO_TONE: Record<PurchaseOrder['status'], string> = {
  Draft: 'mut',
  Sent: 'info',
  Confirmed: 'vio',
  Shipped: 'warn',
  Received: 'ok',
};

export default function PharmacyDashboard({ currentUser, onLogout }: PharmacyDashboardProps) {
  const [tab, setTab] = useState<PharmTab>('dash');
  const [menuOpen, setMenuOpen] = useState(false);
  const [globalQ, setGlobalQ] = useState('');
  const [showGres, setShowGres] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const attr = document.documentElement.getAttribute('data-theme');
    return attr === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    if (!document.documentElement.getAttribute('data-theme')) {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'F2') {
        e.preventDefault();
        setTab('pos');
      } else if (e.key === 'Escape') {
        setShowGres(false);
        setDrawerDocId(null);
        setInvModal(null);
        setPatientModalId(null);
        setReturnModalSale(null);
        setAddPatientOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
  };

  // Core store state
  const [store, setStore] = useState<StoreInfo>({
    name: currentUser?.pharmacyName || currentUser?.name || 'ABC Medical Store',
    addr: currentUser?.address || 'DN-12, Sector V, Salt Lake, Kolkata 700091',
    gstin: currentUser?.gstin || '19ABCDE1234F1Z5',
    dl: currentUser?.registrationNo || 'WB/KOL/20B-1123, 21B-1124',
    phone: '+91 33 4000 1122',
    ownerName: currentUser?.ownerName || 'Anil Banerjee',
    ownerMob: currentUser?.mobile || '+91 98765 43210',
    email: currentUser?.email || 'pharmacy@sevadharm.demo',
    prefix: 'SD-INV',
    low: 30,
    expAlert: 90,
    state: 'West Bengal',
    hours: '8:30 AM – 10:30 PM (Daily)',
    upiId: 'abcmedical@okaxis',
    bank: 'HDFC Bank · **** 4821',
  });

  const [meds, setMeds] = useState<MedInfo[]>(INITIAL_MEDS);
  const [batches, setBatches] = useState<BatchInfo[]>(INITIAL_BATCHES);
  const [patients, setPatients] = useState<PatientRecord[]>(INITIAL_PATIENTS);
  const [doctors, setDoctors] = useState<DoctorRecord[]>(INITIAL_DOCTORS);
  const [suppliers] = useState<SupplierRecord[]>(INITIAL_SUPPLIERS);
  const [posList, setPosList] = useState<PurchaseOrder[]>(INITIAL_POS);
  const [sales, setSales] = useState<SaleRecord[]>(INITIAL_SALES);
  const [returns, setReturns] = useState<ReturnRecord[]>([
    {
      no: 'RET-2041',
      inv: INITIAL_SALES[0].no,
      date: addD(-2),
      cname: INITIAL_SALES[0].cname,
      items: [{ name: INITIAL_SALES[0].items[0].name, qty: 1 }],
      amt: Math.round(INITIAL_SALES[0].items[0].mrp),
      mode: 'Cash',
      reason: 'Doctor changed medicine',
    },
  ]);
  const [adjLog, setAdjLog] = useState<AdjRecord[]>(INITIAL_ADJ);
  const [ledger, setLedger] = useState<LedgerEntry[]>(INITIAL_LEDGER);
  const [users, setUsers] = useState<UserRole[]>(INITIAL_USERS);
  const [pending, setPending] = useState<PendingRow[]>(INITIAL_PENDING);

  // Promotions state
  const [wallet, setWallet] = useState(2450);
  const [promoTab, setPromoTab] = useState<'overview' | 'campaigns' | 'offers' | 'events'>('overview');
  const [camps, setCamps] = useState<PromoCamp[]>(INITIAL_CAMPS);
  const [offers, setOffers] = useState<OfferRec[]>(INITIAL_OFFERS);
  const [events, setEvents] = useState<SaleEventRec[]>(INITIAL_EVENTS);

  // Attendance state (admin PIN gated, demo code 246810)
  const [staff] = useState<StaffRec[]>(INITIAL_STAFF);
  const [attUnlocked, setAttUnlocked] = useState(false);
  const [attPin, setAttPin] = useState('');
  const [attTries, setAttTries] = useState(0);
  const [attTab, setAttTab] = useState<'day' | 'month' | 'bio' | 'log'>('day');
  const [attMap, setAttMap] = useState<Record<string, AttRec>>(() => {
    const today = dk(TODAY);
    return {
      [`E01|${today}`]: { adm: 'P', admAt: new Date(), bin: new Date() },
      [`E02|${today}`]: { adm: null, bin: new Date() },
      [`E05|${today}`]: { adm: null, bin: new Date() },
      [`E06|${today}`]: { adm: 'P', admAt: new Date() },
      [`E04|${today}`]: { adm: 'P', admAt: new Date() },
    };
  });
  const [attLog, setAttLog] = useState<{ t: Date; who: string; txt: string }[]>([
    { t: new Date(), who: 'Anil Banerjee', txt: 'Biometric punch in' },
    { t: new Date(), who: 'Riya Mondal', txt: 'Biometric punch in' },
    { t: new Date(), who: 'Puja Sen', txt: 'Biometric punch in' },
  ]);

  // Lock attendance whenever leaving tab
  useEffect(() => {
    if (tab !== 'staff') setAttUnlocked(false);
  }, [tab]);

  // POS state
  const [cart, setCart] = useState<CartLine[]>([]);
  const [posQ, setPosQ] = useState('');
  const [posCust, setPosCust] = useState<PatientRecord>(WALKIN);
  const [posDoc, setPosDoc] = useState('');
  const [posDiscType, setPosDiscType] = useState<'pct' | 'amt'>('pct');
  const [posDiscVal, setPosDiscVal] = useState(0);
  const [posPay, setPosPay] = useState<'Cash' | 'UPI' | 'Card' | 'Cheque' | 'Credit'>('Cash');
  const [posRef, setPosRef] = useState('');
  const [posCash, setPosCash] = useState('');
  const [posRxOk, setPosRxOk] = useState(false);
  const [heldBills, setHeldBills] = useState<{ cart: CartLine[]; cust: PatientRecord; doctor: string }[]>([]);
  const [invCounter, setInvCounter] = useState(1297);

  // Prescription Analyzer 4-step wizard
  const [rxStep, setRxStep] = useState<1 | 2 | 3>(1);
  const [rxAnalyzed, setRxAnalyzed] = useState(false);
  const [rxScanning, setRxScanning] = useState(false);
  const [rxOtpSent, setRxOtpSent] = useState(false);
  const [rxOtpVal, setRxOtpVal] = useState('');
  const [rxVerified, setRxVerified] = useState(false);
  const [rxData, setRxData] = useState({
    doc: 'Dr. Amit Verma',
    qual: 'MBBS, MD',
    reg: 'WBMC12345',
    pat: 'Rahul Sharma',
    age: '45',
    g: 'Male',
    mob: '9876543210',
    date: fd(addD(-2)),
    conf: 92,
    meds: [
      ['Metformin', '500 mg', '1 Tablet', 'BD (Twice a day)', '30 Days', '60'],
      ['Glimepiride', '2 mg', '1 Tablet', 'OD (Once a day)', '30 Days', '30'],
      ['Telmisartan', '40 mg', '1 Tablet', 'OD (Once a day)', '30 Days', '30'],
    ],
  });

  // Filters
  const [patQ, setPatQ] = useState('');
  const [patDoc, setPatDoc] = useState('');
  const [patSt, setPatSt] = useState('');
  const [docQ, setDocQ] = useState('');
  const [docAppr, setDocAppr] = useState('');
  const [invTab, setInvTab] = useState<'meds' | 'batches' | 'expiry' | 'adj'>('meds');
  const [invQ, setInvQ] = useState('');
  const [salesQ, setSalesQ] = useState('');
  const [salesMode, setSalesMode] = useState('');
  const [puTab, setPuTab] = useState<'po' | 'sup'>('po');
  const [repTab, setRepTab] = useState<'analytics' | 'ledger' | 'gst'>('analytics');

  // Modals / Drawer
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [invModal, setInvModal] = useState<SaleRecord | null>(null);
  const [patientModalId, setPatientModalId] = useState<string | null>(null);
  const [drawerDocId, setDrawerDocId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'slots' | 'hist'>('slots');
  const [returnModalSale, setReturnModalSale] = useState<SaleRecord | null>(null);
  const [returnQtys, setReturnQtys] = useState<Record<number, number>>({});
  const [addPatientOpen, setAddPatientOpen] = useState(false);
  const [newPat, setNewPat] = useState({ name: '', mob: '', age: '35', g: 'M' as 'M' | 'F' | 'Other', doc: 'Dr. Amit Verma' });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 2800);
  };

  // Helpers
  const getMed = (id: string) => meds.find((m) => m.id === id);
  const getBat = (id: string) => batches.find((b) => b.id === id);
  const stockOf = (id: string) => batches.filter((b) => b.med === id && b.exp >= TODAY).reduce((a, b) => a + b.stock, 0);
  const stockState = (id: string): [string, string] => {
    const s = stockOf(id);
    return s === 0 ? ['Out of stock', 'bad'] : s < store.low ? ['Low stock', 'warn'] : ['In stock', 'ok'];
  };
  const expState = (b: BatchInfo): [string, string] => {
    const d = daysDiff(b.exp, TODAY);
    return d < 0 ? ['Expired', 'bad'] : d <= 30 ? ['≤ 30 days', 'bad'] : d <= store.expAlert ? ['≤ 90 days', 'warn'] : ['Good', 'ok'];
  };

  const cartCalc = useMemo(() => calcBill(cart, posDiscType, posDiscVal), [cart, posDiscType, posDiscVal]);
  const needRx = cart.some((i) => ['H', 'H1'].includes(getMed(i.med)?.sch || ''));

  const addToCart = (medId: string, qty = 1) => {
    const m = getMed(medId);
    if (!m) return false;
    const avail = batches.filter((b) => b.med === medId && b.exp >= TODAY && b.stock > 0).sort((a, b) => a.exp.getTime() - b.exp.getTime());
    const b = avail[0];
    if (!b) {
      showToast(`${m.name} is out of stock`);
      return false;
    }
    setCart((prev) => {
      const ex = prev.find((i) => i.batch === b.id);
      if (ex) {
        return prev.map((i) => (i.batch === b.id ? { ...i, qty: Math.min(b.stock, i.qty + qty) } : i));
      }
      return [...prev, { med: m.id, name: m.name, batch: b.id, bno: b.no, exp: b.exp, hsn: m.hsn, qty: Math.min(qty, b.stock), mrp: b.mrp, gst: m.gst }];
    });
    return true;
  };

  const handleCheckout = () => {
    if (cart.length === 0) return;
    if (needRx && !posRxOk) {
      showToast('Confirm prescription check for Schedule H/H1 items');
      return;
    }
    if (posPay === 'Credit' && posCust.id === 'walk') {
      showToast('Select a patient to bill on credit');
      return;
    }
    setBatches((prev) =>
      prev.map((b) => {
        const line = cart.find((c) => c.batch === b.id);
        return line ? { ...b, stock: Math.max(0, b.stock - line.qty) } : b;
      }),
    );
    const sale: SaleRecord = {
      no: `${store.prefix}-${invCounter}`,
      date: new Date(),
      cust: posCust.id,
      cname: posCust.name,
      mob: posCust.mob,
      doctor: posDoc,
      items: cart.map((i) => ({ ...i })),
      discType: posDiscType,
      discVal: posDiscVal,
      calc: cartCalc,
      pay: { mode: posPay, ref: posRef },
      by: store.ownerName,
    };
    setSales((prev) => [sale, ...prev]);
    setInvCounter((n) => n + 1);
    if (posPay === 'Credit') {
      setPatients((prev) => prev.map((p) => (p.id === posCust.id ? { ...p, due: p.due + cartCalc.total } : p)));
    }
    setCart([]);
    setPosCust(WALKIN);
    setPosDoc('');
    setPosDiscVal(0);
    setPosRef('');
    setPosCash('');
    setPosRxOk(false);
    setInvModal(sale);
    showToast(`Invoice ${sale.no} generated`);
  };

  // KPI computations
  const todaySales = sales.filter((s) => dk(s.date) === dk(TODAY)).reduce((a, s) => a + s.calc.total, 0);
  const billsTodayCount = sales.filter((s) => dk(s.date) === dk(TODAY)).length;
  const refillsDueCount = patients.filter((p) => p.status === 'Active' && p.refill <= 0).length;
  const lowCount = meds.filter((m) => stockState(m.id)[0] === 'Low stock').length;
  const outCount = meds.filter((m) => stockOf(m.id) === 0).length;
  const nearExpCount = batches.filter((b) => {
    const d = daysDiff(b.exp, TODAY);
    return d >= 0 && d <= store.expAlert && b.stock > 0;
  }).length;
  const expiredCount = batches.filter((b) => daysDiff(b.exp, TODAY) < 0 && b.stock > 0).length;
  const attPendingCount = staff.filter((e) => {
    const r = attMap[`${e.id}|${dk(TODAY)}`];
    return !(r && r.adm && r.bin);
  }).length;

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  }, []);

  const navGroups: { title: string; items: { id: PharmTab; label: string; icon: string; badge?: number; amber?: boolean }[] }[] = [
    { title: 'Overview', items: [{ id: 'dash', label: 'Dashboard', icon: `${ASSETS}/icons-new/grid.png` }] },
    {
      title: 'Clinical',
      items: [
        { id: 'rx', label: 'Prescription Analyzer', icon: `${ASSETS}/icons-original/3d_report.png`, badge: pending.length },
        { id: 'patients', label: 'Patient Records', icon: `${ASSETS}/icons-new/users.png` },
        { id: 'doctors', label: 'Doctors', icon: `${ASSETS}/icons-original/icon_3d_doctor.png` },
        { id: 'refills', label: 'Refill Reminders', icon: `${ASSETS}/icons-new/alarm.png`, badge: refillsDueCount },
      ],
    },
    {
      title: 'Billing & Stock',
      items: [
        { id: 'pos', label: 'Billing / POS', icon: `${ASSETS}/icons-original/3d_report.png` },
        { id: 'sales', label: 'Sales & Invoices', icon: `${ASSETS}/icons-new/book.png` },
        { id: 'returns', label: 'Returns', icon: `${ASSETS}/icons-new/package.png` },
        { id: 'inventory', label: 'Inventory', icon: `${ASSETS}/icons-new/package.png`, badge: lowCount + outCount, amber: true },
        { id: 'purchases', label: 'Purchases & Suppliers', icon: `${ASSETS}/icons-new/store.png` },
      ],
    },
    { title: 'Growth', items: [{ id: 'promos', label: 'Promotions & Ads', icon: `${ASSETS}/icons-new/alarm.png` }] },
    {
      title: 'Business',
      items: [
        { id: 'reports', label: 'Reports & Ledger', icon: `${ASSETS}/icons-new/grid.png` },
        { id: 'staff', label: 'Staff Attendance', icon: `${ASSETS}/icons-new/user.png`, badge: attPendingCount, amber: true },
        { id: 'settings', label: 'Settings & Users', icon: `${ASSETS}/icons-new/lock.png` },
      ],
    },
  ];

  // Global search results
  const globalResults = useMemo(() => {
    const q = globalQ.trim().toLowerCase();
    if (!q) return [];
    return [
      ...patients.filter((p) => (p.name + p.mob).toLowerCase().includes(q)).slice(0, 3).map((p) => ({ label: p.name, sub: 'Patient', kind: 'patient' as const, id: p.id })),
      ...meds.filter((m) => (m.name + m.gen).toLowerCase().includes(q)).slice(0, 3).map((m) => ({ label: m.name, sub: `${stockOf(m.id)} in stock`, kind: 'med' as const, id: m.id })),
      ...sales.filter((s) => (s.no + s.cname).toLowerCase().includes(q)).slice(0, 3).map((s) => ({ label: s.no, sub: s.cname, kind: 'inv' as const, id: s.no })),
      ...doctors.filter((d) => d.name.toLowerCase().includes(q)).slice(0, 2).map((d) => ({ label: d.name, sub: d.spec, kind: 'doc' as const, id: d.id })),
    ];
  }, [globalQ, patients, meds, sales, doctors, batches]);

  const maxSale = Math.max(...SALES_7D.map((d) => d.val), todaySales);
  const drawerDoc = doctors.find((d) => d.id === drawerDocId) || null;
  const activePatientModal = patients.find((p) => p.id === patientModalId) || null;

  const startRxSample = () => {
    setRxScanning(true);
    setRxAnalyzed(false);
    window.setTimeout(() => {
      setRxScanning(false);
      setRxAnalyzed(true);
      showToast('AI analysis complete');
    }, 1000);
  };

  const handleSaveRx = (goToPos: boolean) => {
    const existing = patients.find((p) => p.name.toLowerCase() === rxData.pat.toLowerCase());
    const targetPatient: PatientRecord = existing || {
      id: `p${patients.length + 1}`,
      name: rxData.pat,
      age: Number(rxData.age) || 35,
      g: rxData.g[0] === 'F' ? 'F' : 'M',
      mob: rxData.mob,
      doc: rxData.doc,
      last: 0,
      refill: 30,
      meds: ['m1', 'm2', 'm3'],
      status: 'Active',
      due: 0,
    };
    if (!existing) setPatients((prev) => [targetPatient, ...prev]);
    setPending((prev) => prev.filter((x) => x.p !== rxData.pat));
    setRxStep(1);
    setRxAnalyzed(false);
    setRxOtpSent(false);
    setRxOtpVal('');
    setRxVerified(false);
    if (goToPos) {
      setPosCust(targetPatient);
      setPosDoc(rxData.doc);
      setPosRxOk(true);
      addToCart('m1', 2);
      addToCart('m2', 1);
      setTab('pos');
      showToast('Prescription saved · items added to bill');
    } else {
      setTab('patients');
      showToast('Patient record saved · refill reminder scheduled');
    }
  };

  const attStatus = (e: StaffRec, key: string): [string, string, string] => {
    const r = attMap[`${e.id}|${key}`];
    if (r?.adm === 'L') return ['On leave', 'L', 'info'];
    if (r?.adm === 'A') return r.bin ? ['Mismatch', '!', 'bad'] : ['Absent', 'A', 'bad'];
    if (r?.adm === 'P' || r?.adm === 'H') return r.bin ? [r.adm === 'H' ? 'Half day' : 'Confirmed', r.adm === 'H' ? '½' : 'P', 'ok'] : ['Awaiting bio', '?', 'warn'];
    if (r?.bin) return ['Awaiting mark', '?', 'warn'];
    return ['Not marked', '–', 'mut'];
  };

  return (
    <div className="sd-doc">
      <div className={`shell ${menuOpen ? 'm-open' : ''}`}>
        {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} />}

        {/* Sidebar */}
        <aside className={`side ${menuOpen ? 'open' : ''}`}>
          <div className="brand">
            <div className="logo">
              <img src={`${ASSETS}/logo/sevadharm_logo.png`} alt="SevaDharam" />
            </div>
            <div>
              <div className="bname">
                Seva<b>Dharam</b>
              </div>
              <div className="bsub">PHARMACY PORTAL</div>
            </div>
          </div>

          <nav>
            {navGroups.map((grp) => (
              <div key={grp.title}>
                <div className="ng">{grp.title}</div>
                {grp.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`nv ${tab === item.id ? 'on' : ''}`}
                    onClick={() => {
                      setTab(item.id);
                      setMenuOpen(false);
                    }}
                  >
                    <span className="n3">
                      <Disc src={item.icon} alt={item.label} />
                    </span>
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.label}
                    </span>
                    {item.badge ? (
                      <span className={`cnt ${item.amber ? 'am' : ''}`}>{item.badge}</span>
                    ) : null}
                  </button>
                ))}
              </div>
            ))}
          </nav>

          {/* Clickable Pharmacy Profile in lower left + Logout */}
          <div className="side-foot">
            <button
              type="button"
              className={`side-prof ${tab === 'settings' ? 'on' : ''}`}
              onClick={() => {
                setTab('settings');
                setMenuOpen(false);
              }}
              aria-label="Open pharmacy profile and settings"
              title="Pharmacy profile & settings"
            >
              <div className="av" style={{ background: 'linear-gradient(135deg,#1C3D5E,#3E6A93)' }}>
                {initials(store.ownerName)}
              </div>
              <div className="who" style={{ minWidth: 0, flex: 1 }}>
                <b style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{store.ownerName}</b>
                <span>Admin · Pharmacist</span>
              </div>
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 34, height: 34 }}
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </aside>

        {/* Main */}
        <div className="main">
          <header className="top">
            <button type="button" className="menu-btn" onClick={() => setMenuOpen((o) => !o)} aria-label="Open menu">
              <Menu size={18} />
            </button>

            <div className="ph-search">
              <Search size={15} style={{ color: 'var(--faint)', flex: 'none' }} />
              <input
                ref={searchRef}
                value={globalQ}
                onChange={(e) => {
                  setGlobalQ(e.target.value);
                  setShowGres(true);
                }}
                onFocus={() => globalQ && setShowGres(true)}
                placeholder="Search patient, invoice, medicine or doctor…"
              />
              <span className="ph-kbd">Ctrl K</span>
              {showGres && globalQ.trim() && (
                <div className="ph-gres">
                  {globalResults.length === 0 ? (
                    <div className="empty" style={{ padding: 12 }}>No results</div>
                  ) : (
                    globalResults.map((r, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setShowGres(false);
                          setGlobalQ('');
                          if (r.kind === 'patient') setPatientModalId(r.id);
                          else if (r.kind === 'med') {
                            addToCart(r.id, 1);
                            setTab('pos');
                            showToast(`${r.label} added to bill`);
                          } else if (r.kind === 'inv') {
                            const found = sales.find((s) => s.no === r.id);
                            if (found) setInvModal(found);
                          } else {
                            setTab('doctors');
                            setDrawerDocId(r.id);
                          }
                        }}
                      >
                        <b>{r.label}</b>
                        <small>{r.sub}</small>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="top-r">
              <button
                type="button"
                className={`theme-sw ${theme === 'dark' ? 'dark' : ''}`}
                onClick={toggleTheme}
                aria-label="Switch light or dark mode"
              >
                <Sun size={14} />
                <Moon size={14} />
                <span className="knob">{theme === 'dark' ? <Moon size={13} /> : <Sun size={13} />}</span>
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setTab('dash');
                  window.setTimeout(() => document.getElementById('ph-notifs')?.scrollIntoView({ behavior: 'smooth' }), 80);
                }}
                aria-label="Notifications"
              >
                <Bell size={17} />
                <span className="dot">{NOTIFICATIONS.length}</span>
              </button>
              <div className="ph-store">
                <span className="sm">
                  <Disc src={`${ASSETS}/icons-new/store.png`} alt="Store" />
                </span>
                <div>
                  <b>{store.name}</b>
                  <span>Salt Lake, Kolkata</span>
                </div>
              </div>
              <span className="live">Online</span>
            </div>
          </header>

          <main className="content">
            {/* ===== DASHBOARD ===== */}
            {tab === 'dash' && (
              <div className="page">
                <div className="welcome">
                  <span
                    className="orb"
                    style={{
                      width: 220,
                      height: 220,
                      right: -60,
                      top: -90,
                      background: 'radial-gradient(circle, rgba(255,255,255,.25), transparent 65%)',
                    }}
                  />
                  <span className="w3">
                    <Disc src={`${ASSETS}/icons-new/store.png`} alt="Pharmacy" />
                  </span>
                  <div>
                    <h2>{greeting}, {store.name}</h2>
                    <p>{fd(TODAY)} · Here's what's happening at your pharmacy today.</p>
                  </div>
                  <div className="row" style={{ marginLeft: 'auto', gap: 8 }}>
                    <button type="button" className="btn btn-hero" onClick={() => setTab('pos')}>
                      <Plus size={15} /> New Bill <span style={{ opacity: 0.78, fontSize: 11, marginLeft: 4 }}>F2</span>
                    </button>
                    <button type="button" className="btn btn-hero" onClick={() => setTab('rx')}>
                      <Upload size={15} /> Upload Rx
                    </button>
                  </div>
                </div>

                <div className="stats-6">
                  <div className="stat" style={{ '--accent': 'rgba(242,184,75,.28)' } as React.CSSProperties}>
                    <span className="s3"><Disc src={`${ASSETS}/icons-new/book.png`} delay="-0.1s" alt="Sales" /></span>
                    <span className="l">Today's Sales</span>
                    <span className="v">{inr0(todaySales || 5533)}</span>
                    <span className="d">Yesterday ₹4,053</span>
                  </div>
                  <div className="stat" style={{ '--accent': 'var(--info-tint)' } as React.CSSProperties}>
                    <span className="s3"><Disc src={`${ASSETS}/icons-original/3d_report.png`} delay="-0.4s" alt="Bills" /></span>
                    <span className="l">Bills Today</span>
                    <span className="v">{billsTodayCount}</span>
                    <span className="d">Avg {inr0((todaySales || 5533) / Math.max(1, billsTodayCount))} per bill</span>
                  </div>
                  <div className="stat" style={{ '--accent': 'var(--plum-tint)' } as React.CSSProperties}>
                    <span className="s3"><Disc src={`${ASSETS}/icons-original/3d_diagnosis.png`} delay="-0.7s" alt="Rx" /></span>
                    <span className="l">Pending Prescriptions</span>
                    <span className="v">{pending.length}</span>
                    <span className="d bad">2 need AI review</span>
                  </div>
                  <div className="stat" style={{ '--accent': 'var(--leaf-tint)' } as React.CSSProperties}>
                    <span className="s3"><Disc src={`${ASSETS}/icons-new/alarm.png`} delay="-1s" alt="Refills" /></span>
                    <span className="l">Refills Due</span>
                    <span className="v">{refillsDueCount}</span>
                    <span className="d">Today & overdue</span>
                  </div>
                  <div className="stat" style={{ '--accent': 'var(--brand-tint)' } as React.CSSProperties}>
                    <span className="s3"><Disc src={`${ASSETS}/icons-new/package.png`} delay="-1.3s" alt="Stock" /></span>
                    <span className="l">Low / Out of Stock</span>
                    <span className="v">{lowCount + outCount}</span>
                    <span className="d bad">{outCount} out of stock</span>
                  </div>
                  <div className="stat" style={{ '--accent': 'rgba(225,29,72,.22)' } as React.CSSProperties}>
                    <span className="s3"><Disc src={`${ASSETS}/icons-new/calendar.png`} delay="-1.6s" alt="Expiry" /></span>
                    <span className="l">Near / Past Expiry</span>
                    <span className="v">{nearExpCount + expiredCount}</span>
                    <span className="d bad">{expiredCount} already expired</span>
                  </div>
                </div>

                <div className="ph-grid">
                  <div className="ph-left">
                    <div className="panel">
                      <div className="panel-h">
                        <h3><span className="p3"><Disc src={`${ASSETS}/icons-new/alarm.png`} alt="" /></span><span>Action required</span></h3>
                        <button type="button" className="link" onClick={() => setTab('rx')}>View all →</button>
                      </div>
                      <div className="ph-tbl-wrap">
                        <table className="ph-tbl">
                          <thead><tr><th>Patient</th><th>Action</th><th>Details</th><th>Time</th><th /></tr></thead>
                          <tbody>
                            {pending.map((r, i) => (
                              <tr key={i}>
                                <td>
                                  <div className="who-cell">
                                    <span className="av" style={{ background: avGrad(r.p), width: 34, height: 34, fontSize: 12 }}>{initials(r.p)}</span>
                                    <div><b>{r.p}</b><small>+91 {r.mob}</small></div>
                                  </div>
                                </td>
                                <td><span className={`chip ${r.cls === 'plum' ? 'vio' : r.cls === 'sos' ? 'bad' : r.cls}`}>{r.act}</span></td>
                                <td><b>{r.det}</b><small>{r.sub}</small></td>
                                <td style={{ color: 'var(--muted)', fontSize: 12.5 }}>{r.time}</td>
                                <td style={{ textAlign: 'right' }}>
                                  <button type="button" className={i === 0 ? 'btn-pill-w' : 'btn-pill-o'} onClick={() => setTab(r.go as PharmTab)}>{r.btn}</button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="ph-two">
                      <div className="panel">
                        <div className="panel-h">
                          <h3><span className="p3"><Disc src={`${ASSETS}/icons-new/grid.png`} alt="" /></span><span>Sales · last 7 days</span></h3>
                          <button type="button" className="link" onClick={() => setTab('reports')}>Reports →</button>
                        </div>
                        <div className="ph-bars">
                          {SALES_7D.map((d) => {
                            const val = d.today ? todaySales || d.val : d.val;
                            const hPct = Math.max(18, Math.round((val / maxSale) * 100));
                            return (
                              <div key={d.day} className="ph-bar-col">
                                {d.today && <span className="ph-bar-val">{inr0(val)}</span>}
                                <div className={`ph-bar ${d.today ? 'hot' : ''}`} style={{ height: `${hPct}%` }} />
                                <span className="ph-bar-lbl">{d.day}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="panel">
                        <div className="panel-h">
                          <h3><span className="p3"><Disc src={`${ASSETS}/icons-original/3d_medicine.png`} alt="" /></span><span>Top medicines</span></h3>
                        </div>
                        <div className="ph-med-list">
                          {TOP_MEDS.map((m) => (
                            <div key={m.name} className="ph-med-row">
                              <div className="ph-med-top"><b>{m.name}</b><span>{m.sold} sold</span></div>
                              <div className="ph-med-track"><div className={`ph-med-fill ${m.hot ? 'hot' : ''}`} style={{ width: `${m.pct}%` }} /></div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="ph-two">
                      <div className="panel">
                        <div className="panel-h">
                          <h3><span className="p3"><Disc src={`${ASSETS}/icons-original/icon_3d_doctor.png`} alt="" /></span><span>Doctor consultation</span></h3>
                          <button type="button" className="link" onClick={() => setTab('doctors')}>View all →</button>
                        </div>
                        <div className="ph-mini4">
                          <div className="ph-mini-card"><b style={{ color: '#fb7185' }}>3</b><small>New requests</small></div>
                          <div className="ph-mini-card"><b style={{ color: '#60a5fa' }}>2</b><small>Scheduled today</small></div>
                          <div className="ph-mini-card"><b style={{ color: '#4ade80' }}>8</b><small>Completed</small></div>
                          <div className="ph-mini-card"><b style={{ color: '#c084fc' }}>1</b><small>Follow-up</small></div>
                        </div>
                      </div>

                      <div className="panel">
                        <div className="panel-h">
                          <h3><span className="p3"><Disc src={`${ASSETS}/icons-original/3d_report.png`} alt="" /></span><span>Recent bills</span></h3>
                          <button type="button" className="link" onClick={() => setTab('sales')}>View all →</button>
                        </div>
                        {sales.slice(0, 4).map((s) => (
                          <button key={s.no} type="button" className="ph-bill-row" style={{ width: '100%', textAlign: 'left' }} onClick={() => setInvModal(s)}>
                            <div><b>{s.cname}</b><small>{s.no} · {ft(s.date)}</small></div>
                            <div style={{ textAlign: 'right' }}><b>{inr0(s.calc.total)}</b><small>{s.pay.mode}</small></div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="panel">
                      <div className="panel-h">
                        <h3><span className="p3"><Disc src={`${ASSETS}/icons-new/book.png`} alt="" /></span><span>Earnings & settlement</span></h3>
                        <button type="button" className="link" onClick={() => setTab('reports')}>View transactions →</button>
                      </div>
                      <div className="ph-earn4">
                        <div><small>Today's transactions</small><b>{inr0(todaySales || 5533)}</b></div>
                        <div><small>Pending settlement</small><b>₹12,400</b></div>
                        <div><small>Last settlement</small><b>₹8,750</b></div>
                        <div><small>Next settlement</small><b>{fd(addD(4))}</b></div>
                      </div>
                    </div>
                  </div>

                  <div className="ph-right">
                    <div className="panel">
                      <div className="panel-h"><h3><span>Quick actions</span></h3></div>
                      <div className="qa-grid">
                        <button type="button" className="qa-tile hero" onClick={() => setTab('pos')}>
                          <span className="qa-ic"><Disc src={`${ASSETS}/icons-original/3d_report.png`} alt="" /></span>
                          <b>New bill</b><small>Billing / POS · F2</small>
                        </button>
                        <button type="button" className="qa-tile" onClick={() => setTab('rx')}>
                          <span className="qa-ic"><Disc src={`${ASSETS}/icons-original/3d_diagnosis.png`} alt="" /></span>
                          <b>Upload prescription</b><small>AI analysis</small>
                        </button>
                        <button type="button" className="qa-tile" onClick={() => setAddPatientOpen(true)}>
                          <span className="qa-ic"><Disc src={`${ASSETS}/icons-new/user.png`} alt="" /></span>
                          <b>Add patient</b><small>Create new record</small>
                        </button>
                        <button type="button" className="qa-tile" onClick={() => setTab('purchases')}>
                          <span className="qa-ic"><Disc src={`${ASSETS}/icons-new/package.png`} alt="" /></span>
                          <b>Purchase order</b><small>Order from supplier</small>
                        </button>
                      </div>
                    </div>

                    <div className="panel" id="ph-notifs">
                      <div className="panel-h">
                        <h3><span className="p3"><Disc src={`${ASSETS}/icons-new/alarm.png`} alt="" /></span><span>Recent notifications</span></h3>
                      </div>
                      {NOTIFICATIONS.map((n, i) => (
                        <div key={i} className="nrow" style={{ cursor: 'default' }}>
                          <span className="n3"><Disc src={n.icon} alt="" /></span>
                          <div><p>{n.text}</p><small>{n.time}</small></div>
                        </div>
                      ))}
                    </div>

                    <div className="panel">
                      <div className="panel-h">
                        <h3><span className="p3"><Disc src={`${ASSETS}/icons-new/alarm.png`} alt="" /></span><span>Upcoming refills</span></h3>
                        <button type="button" className="link" onClick={() => setTab('refills')}>View all →</button>
                      </div>
                      <div className="ph-trio">
                        <div className="ph-trio-tile red"><small>Today</small><b>{refillsDueCount}</b></div>
                        <div className="ph-trio-tile amb"><small>Tomorrow</small><b>{patients.filter((p) => p.refill === 1).length}</b></div>
                        <div className="ph-trio-tile grn"><small>Next 7 days</small><b>{patients.filter((p) => p.refill > 1 && p.refill <= 7).length}</b></div>
                      </div>
                    </div>

                    <div className="panel">
                      <div className="panel-h">
                        <h3><span className="p3"><Disc src={`${ASSETS}/icons-new/package.png`} alt="" /></span><span>Inventory alerts</span></h3>
                        <button type="button" className="link" onClick={() => setTab('inventory')}>View all →</button>
                      </div>
                      <div className="ph-trio">
                        <div className="ph-trio-tile amb"><small>Low stock</small><b>{lowCount}</b></div>
                        <div className="ph-trio-tile blu"><small>Near expiry</small><b>{nearExpCount}</b></div>
                        <div className="ph-trio-tile red"><small>Out of stock</small><b>{outCount}</b></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ===== PRESCRIPTION ANALYZER (4-STEP WIZARD) ===== */}
            {tab === 'rx' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">Dashboard › <b>Prescription</b></div>
                    <h1>Prescription Analyzer</h1>
                    <p>Upload a prescription, let AI read it, verify, take consent, and save to the patient record.</p>
                  </div>
                </div>
                <div className="ph-stepper">
                  {['Upload Prescription', 'AI Analysis', 'Verify & Edit', 'Consent & Save'].map((s, i) => {
                    const cur = rxStep === 1 ? (rxAnalyzed ? 2 : 1) : rxStep + 1;
                    return (
                      <React.Fragment key={s}>
                        <div className={`ph-step ${i + 1 < cur ? 'done' : i + 1 === cur ? 'on' : ''}`}>
                          <span className="cc">{i + 1 < cur ? '✓' : i + 1}</span>
                          {s}
                        </div>
                        {i < 3 && <span className={`ph-sline ${i + 1 < cur ? 'done' : ''}`} />}
                      </React.Fragment>
                    );
                  })}
                </div>

                {rxStep === 1 && (
                  <div className="g g2">
                    <div className="panel">
                      <div className="panel-h"><h3>Upload prescription</h3></div>
                      <div className="ph-drop" onClick={startRxSample}>
                        {rxAnalyzed ? (
                          <div className="ph-rx-paper">
                            <h4>{rxData.doc}, {rxData.qual}</h4>
                            <small style={{ color: '#666' }}>Reg. {rxData.reg} · Salt Lake Clinic</small>
                            <div style={{ margin: '6px 0', fontSize: 12 }}>Pt: {rxData.pat} · {rxData.age}/{rxData.g[0]} · {rxData.date}</div>
                            <div className="rx">℞</div>
                            {rxData.meds.map((m, i) => (
                              <div key={i}>{i + 1}. Tab {m[0]} {m[1]} — {m[3]} × {m[4]}</div>
                            ))}
                          </div>
                        ) : (
                          <>
                            <span style={{ width: 64, height: 64 }}><Disc src={`${ASSETS}/icons-original/3d_report.png`} alt="" /></span>
                            <b style={{ color: 'var(--fg)' }}>{rxScanning ? 'Reading prescription…' : 'Click to run sample prescription analysis'}</b>
                            <small style={{ color: 'var(--muted)' }}>JPG, PNG or PDF · max 10 MB</small>
                          </>
                        )}
                      </div>
                      <div className="row" style={{ marginTop: 12, justifyContent: 'space-between' }}>
                        <small style={{ color: 'var(--muted)' }}>Clear, well-lit photos improve AI accuracy.</small>
                        {rxAnalyzed ? (
                          <button type="button" className="btn btn-o btn-sm" onClick={() => { setRxAnalyzed(false); setRxStep(1); }}>Start over</button>
                        ) : (
                          <button type="button" className="btn btn-p btn-sm" onClick={startRxSample}>Use sample prescription</button>
                        )}
                      </div>
                    </div>
                    <div className="panel">
                      <div className="panel-h">
                        <h3>AI analysis preview</h3>
                        <span className={`chip ${rxAnalyzed ? 'ok' : rxScanning ? 'info' : 'mut'} dot`}>
                          {rxAnalyzed ? `Confidence ${rxData.conf}%` : rxScanning ? 'Reading…' : 'Waiting'}
                        </span>
                      </div>
                      {rxAnalyzed ? (
                        <>
                          <div className="ph-kv" style={{ marginBottom: 12 }}>
                            <span>Doctor</span><b>{rxData.doc}</b>
                            <span>Patient</span><b>{rxData.pat}</b>
                            <span>Date</span><b>{rxData.date}</b>
                          </div>
                          <div className="ph-tbl-wrap">
                            <table className="ph-tbl" style={{ minWidth: 420 }}>
                              <thead><tr><th>Medicine</th><th>Strength</th><th>Freq</th><th>Duration</th><th>Qty</th></tr></thead>
                              <tbody>
                                {rxData.meds.map((m, i) => (
                                  <tr key={i}><td><b>{m[0]}</b></td><td>{m[1]}</td><td>{m[3]}</td><td>{m[4]}</td><td>{m[5]}</td></tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
                            <button type="button" className="btn btn-p" onClick={() => setRxStep(2)}>Next: Verify & Edit →</button>
                          </div>
                        </>
                      ) : (
                        <div className="empty">Upload a prescription to extract doctor, patient and medicines automatically.</div>
                      )}
                    </div>
                  </div>
                )}

                {rxStep === 2 && (
                  <div className="panel">
                    <div className="panel-h"><h3>Verify & edit extracted details</h3></div>
                    <div className="fg-2" style={{ marginBottom: 16 }}>
                      <div className="fld"><label>Patient name</label><input className="inp" value={rxData.pat} onChange={(e) => setRxData({ ...rxData, pat: e.target.value })} /></div>
                      <div className="fld"><label>Mobile number</label><input className="inp" value={rxData.mob} onChange={(e) => setRxData({ ...rxData, mob: e.target.value })} /></div>
                      <div className="fld"><label>Doctor name</label><input className="inp" value={rxData.doc} onChange={(e) => setRxData({ ...rxData, doc: e.target.value })} /></div>
                      <div className="fld"><label>Registration no.</label><input className="inp" value={rxData.reg} onChange={(e) => setRxData({ ...rxData, reg: e.target.value })} /></div>
                    </div>
                    <div className="ph-tbl-wrap">
                      <table className="ph-tbl">
                        <thead><tr><th>Medicine</th><th>Strength</th><th>Dose</th><th>Frequency</th><th>Duration</th><th>Qty</th><th /></tr></thead>
                        <tbody>
                          {rxData.meds.map((m, i) => (
                            <tr key={i}>
                              {m.map((v, j) => (
                                <td key={j}>
                                  <input
                                    className="inp"
                                    style={{ padding: '6px 8px', fontSize: 12.5 }}
                                    value={v}
                                    onChange={(e) => {
                                      const next = rxData.meds.map((row, ri) => (ri === i ? row.map((cell, ci) => (ci === j ? e.target.value : cell)) : row));
                                      setRxData({ ...rxData, meds: next });
                                    }}
                                  />
                                </td>
                              ))}
                              <td>
                                <button type="button" className="icon-btn" onClick={() => setRxData({ ...rxData, meds: rxData.meds.filter((_, ri) => ri !== i) })}>
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="row" style={{ justifyContent: 'space-between', marginTop: 14 }}>
                      <button type="button" className="btn btn-o" onClick={() => setRxStep(1)}>← Back</button>
                      <div className="row" style={{ gap: 8 }}>
                        <button type="button" className="btn btn-o" onClick={() => setRxData({ ...rxData, meds: [...rxData.meds, ['', '', '1 Tablet', 'OD', '30 Days', '30']] })}>
                          <Plus size={14} /> Add medicine
                        </button>
                        <button type="button" className="btn btn-p" onClick={() => setRxStep(3)}>Next: Patient consent →</button>
                      </div>
                    </div>
                  </div>
                )}

                {rxStep === 3 && (
                  <div className="g g2">
                    <div className="panel">
                      <div className="panel-h"><h3>Patient consent via OTP</h3></div>
                      <div className="fld" style={{ marginBottom: 12 }}>
                        <label>Mobile number</label>
                        <input className="inp" value={`+91 ${rxData.mob}`} readOnly />
                      </div>
                      {!rxOtpSent ? (
                        <button type="button" className="btn btn-p" onClick={() => { setRxOtpSent(true); showToast(`OTP sent to +91 ${rxData.mob}`); }}>
                          <Send size={14} /> Send OTP to patient
                        </button>
                      ) : (
                        <>
                          <div className="fld" style={{ marginBottom: 12 }}>
                            <label>Enter 6-digit OTP (any 6 digits work in preview)</label>
                            <input className="inp" maxLength={6} value={rxOtpVal} onChange={(e) => setRxOtpVal(e.target.value.replace(/\D/g, ''))} placeholder="123456" />
                          </div>
                          {rxVerified ? (
                            <span className="chip ok dot">Consent verified</span>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-p"
                              onClick={() => {
                                if (rxOtpVal.length < 6) return showToast('Enter all 6 digits');
                                setRxVerified(true);
                                showToast('Consent verified');
                              }}
                            >
                              Verify OTP
                            </button>
                          )}
                        </>
                      )}
                    </div>
                    <div className="panel">
                      <div className="panel-h"><h3>Record summary</h3></div>
                      <div className="ph-kv" style={{ marginBottom: 16 }}>
                        <span>Patient</span><b>{rxData.pat}</b>
                        <span>Doctor</span><b>{rxData.doc}</b>
                        <span>Date</span><b>{rxData.date}</b>
                        <span>Medicines</span><b>{rxData.meds.length}</b>
                        <span>Next refill</span><b>{fd(addD(28))}</b>
                      </div>
                      <div className="row" style={{ justifyContent: 'space-between' }}>
                        <button type="button" className="btn btn-o" onClick={() => setRxStep(2)}>← Edit</button>
                        <div className="row" style={{ gap: 8 }}>
                          <button type="button" className="btn btn-o" disabled={!rxVerified} onClick={() => handleSaveRx(true)}>Save & create bill</button>
                          <button type="button" className="btn btn-p" disabled={!rxVerified} onClick={() => handleSaveRx(false)}>Save record</button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ===== PATIENT RECORDS ===== */}
            {tab === 'patients' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">Dashboard › <b>Patient Records</b></div>
                    <h1>Patient Health Records</h1>
                    <p>Consented patient records with prescriptions, refills and dues.</p>
                  </div>
                  <button type="button" className="btn btn-hero" onClick={() => setAddPatientOpen(true)}>
                    <Plus size={15} /> Add patient record
                  </button>
                </div>
                <div className="panel">
                  <div className="row" style={{ marginBottom: 14, gap: 10 }}>
                    <input className="inp" style={{ maxWidth: 260 }} placeholder="Search name or mobile" value={patQ} onChange={(e) => setPatQ(e.target.value)} />
                    <select className="inp" style={{ maxWidth: 200 }} value={patDoc} onChange={(e) => setPatDoc(e.target.value)}>
                      <option value="">All doctors</option>
                      {[...new Set(patients.map((p) => p.doc))].map((d) => <option key={d}>{d}</option>)}
                    </select>
                    <select className="inp" style={{ maxWidth: 160 }} value={patSt} onChange={(e) => setPatSt(e.target.value)}>
                      <option value="">All status</option>
                      <option>Active</option>
                      <option>Inactive</option>
                    </select>
                  </div>
                  <div className="ph-tbl-wrap">
                    <table className="ph-tbl">
                      <thead><tr><th>ID</th><th>Patient</th><th>Age/G</th><th>Doctor</th><th>Next refill</th><th>Meds</th><th>Due</th><th>Status</th><th /></tr></thead>
                      <tbody>
                        {patients
                          .filter((p) => (!patQ || (p.name + p.mob).toLowerCase().includes(patQ.toLowerCase())) && (!patDoc || p.doc === patDoc) && (!patSt || p.status === patSt))
                          .map((p) => (
                            <tr key={p.id}>
                              <td style={{ color: 'var(--faint)' }}>#{p.id.toUpperCase()}</td>
                              <td><div className="who-cell"><span className="av" style={{ background: avGrad(p.name), width: 32, height: 32, fontSize: 11 }}>{initials(p.name)}</span><div><b>{p.name}</b><small>+91 {p.mob}</small></div></div></td>
                              <td>{p.age} / {p.g}</td>
                              <td>{p.doc}</td>
                              <td>{p.refill <= 0 && p.status === 'Active' ? <span className="chip bad">{p.refill < 0 ? `Overdue ${-p.refill}d` : 'Due today'}</span> : fd(addD(p.refill))}</td>
                              <td>{p.meds.length}</td>
                              <td>{p.due ? <b style={{ color: '#fb7185' }}>{inr0(p.due)}</b> : '—'}</td>
                              <td><span className={`chip ${p.status === 'Active' ? 'ok' : 'mut'} dot`}>{p.status}</span></td>
                              <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                <button type="button" className="btn btn-o btn-sm" onClick={() => setPatientModalId(p.id)}><Eye size={13} /> View</button>{' '}
                                <button type="button" className="btn btn-p btn-sm" onClick={() => { setPosCust(p); setPosDoc(p.doc); setTab('pos'); }}>Bill</button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ===== DOCTORS ===== */}
            {tab === 'doctors' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">Dashboard › <b>Doctors</b></div>
                    <h1>Doctors List</h1>
                    <p>Manage partnered doctors, consultation slots and 6-month approvals.</p>
                  </div>
                </div>
                <div className="row" style={{ marginBottom: 14, gap: 10 }}>
                  <input className="inp" style={{ maxWidth: 280 }} placeholder="Search name, specialty or reg." value={docQ} onChange={(e) => setDocQ(e.target.value)} />
                  <select className="inp" style={{ maxWidth: 200 }} value={docAppr} onChange={(e) => setDocAppr(e.target.value)}>
                    <option value="">All approval status</option>
                    <option value="approved">Approved</option>
                    <option value="pending">Request pending</option>
                    <option value="expired">Approval expired</option>
                  </select>
                </div>
                <div className="g g2">
                  {doctors
                    .filter((d) => (!docQ || (d.name + d.spec + d.reg).toLowerCase().includes(docQ.toLowerCase())) && (!docAppr || d.appr === docAppr))
                    .map((d) => {
                      const [lbl, tone] = APPR_LABEL[d.appr];
                      const sl = d.slots[dk(TODAY)];
                      const av = sl ? sl.list.filter((s) => !s.bk && !s.blk).length : 0;
                      const bk = sl ? sl.list.filter((s) => s.bk).length : 0;
                      return (
                        <div key={d.id} className="panel">
                          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
                            <div className="who-cell">
                              <span className="av" style={{ background: avGrad(d.name), width: 46, height: 46, borderRadius: 14 }}>{initials(d.name)}</span>
                              <div><b>{d.name}</b><small>{d.qual} · {d.spec}</small></div>
                            </div>
                            <span className={`chip ${tone} dot`}>{lbl}</span>
                          </div>
                          <div className="ph-two" style={{ marginBottom: 12 }}>
                            <div className="ph-mini-card"><b style={{ color: '#4ade80' }}>{av}</b><small>Today available</small></div>
                            <div className="ph-mini-card"><b style={{ color: '#fb7185' }}>{bk}</b><small>Today booked</small></div>
                          </div>
                          <small style={{ color: 'var(--muted)', display: 'block', marginBottom: 10 }}>Reg. {d.reg} · {d.mode}</small>
                          <div className="row" style={{ gap: 8 }}>
                            <button type="button" className="btn btn-p btn-sm" onClick={() => { setDrawerDocId(d.id); setDrawerTab('slots'); }}>Manage slots</button>
                            <button type="button" className="btn btn-o btn-sm" onClick={() => showToast(`${d.name} · +91 ${d.mob}`)}>Contact</button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* ===== REFILL REMINDERS ===== */}
            {tab === 'refills' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">Dashboard › <b>Refill Reminders</b></div>
                    <h1>Refill Reminders</h1>
                    <p>Patients whose medicines are about to run out. Remind them or bill the refill in one click.</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-hero"
                    onClick={() => {
                      setPatients((prev) => prev.map((p) => (p.status === 'Active' && p.refill <= 0 ? { ...p, reminded: 'WhatsApp' } : p)));
                      showToast('WhatsApp reminders sent to all due today');
                    }}
                  >
                    <Send size={14} /> Remind all due today
                  </button>
                </div>
                <div className="stack">
                  {([
                    ['Overdue & today', patients.filter((p) => p.status === 'Active' && p.refill <= 0), 'bad'],
                    ['Tomorrow', patients.filter((p) => p.status === 'Active' && p.refill === 1), 'warn'],
                    ['Next 7 days', patients.filter((p) => p.status === 'Active' && p.refill > 1 && p.refill <= 7), 'ok'],
                  ] as [string, PatientRecord[], string][]).map(([title, list, tone]) => (
                    <div key={title} className="panel">
                      <div className="panel-h"><h3><span>{title}</span> <span className={`chip ${tone}`}>{list.length}</span></h3></div>
                      {list.length === 0 ? (
                        <div className="empty">Nothing here.</div>
                      ) : (
                        <div className="ph-tbl-wrap">
                          <table className="ph-tbl">
                            <thead><tr><th>Patient</th><th>Medicines</th><th>Doctor</th><th>Due date</th><th>Reminder</th><th /></tr></thead>
                            <tbody>
                              {list.map((p) => (
                                <tr key={p.id}>
                                  <td><b>{p.name}</b><small>+91 {p.mob}</small></td>
                                  <td>{p.meds.map((mid) => <span key={mid} className="chip mut" style={{ marginRight: 4 }}>{getMed(mid)?.name}</span>)}</td>
                                  <td>{p.doc}</td>
                                  <td>{fd(addD(p.refill))}</td>
                                  <td style={{ color: 'var(--faint)' }}>{p.reminded || '—'}</td>
                                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                    <button type="button" className="btn btn-o btn-sm" onClick={() => { setPatients((prev) => prev.map((x) => (x.id === p.id ? { ...x, reminded: 'WhatsApp' } : x))); showToast(`Reminder sent to ${p.name}`); }}>Remind</button>{' '}
                                    <button type="button" className="btn btn-p btn-sm" onClick={() => { setPosCust(p); setPosDoc(p.doc); p.meds.forEach((mid) => addToCart(mid, 1)); setTab('pos'); }}>Bill refill</button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ===== BILLING / POS ===== */}
            {tab === 'pos' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">Dashboard › <b>Billing</b></div>
                    <h1>Billing / POS</h1>
                    <p>Bill no. <b>{store.prefix}-{invCounter}</b> · {fd(TODAY)} · Counter 1</p>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    {heldBills.map((h, i) => (
                      <button
                        key={i}
                        type="button"
                        className="btn btn-hero btn-sm"
                        onClick={() => {
                          setCart(h.cart);
                          setPosCust(h.cust);
                          setPosDoc(h.doctor);
                          setHeldBills((prev) => prev.filter((_, idx) => idx !== i));
                        }}
                      >
                        Resume {h.cust.name.split(' ')[0]} ({h.cart.length})
                      </button>
                    ))}
                    <button
                      type="button"
                      className="btn btn-hero"
                      disabled={cart.length === 0}
                      onClick={() => {
                        setHeldBills((prev) => [...prev, { cart, cust: posCust, doctor: posDoc }]);
                        setCart([]);
                        setPosCust(WALKIN);
                        setPosDoc('');
                        showToast('Bill put on hold');
                      }}
                    >
                      Hold F8
                    </button>
                  </div>
                </div>

                <div className="ph-pos">
                  <div className="stack">
                    <div className="panel">
                      <input className="inp" placeholder="Search medicine or generic name to add…" value={posQ} onChange={(e) => setPosQ(e.target.value)} style={{ marginBottom: 12 }} />
                      <div className="ph-med-pick">
                        {meds
                          .filter((m) => !posQ || (m.name + m.gen).toLowerCase().includes(posQ.toLowerCase()))
                          .slice(0, 8)
                          .map((m) => {
                            const st = stockOf(m.id);
                            const [sl, sc] = stockState(m.id);
                            const bat = batches.find((b) => b.med === m.id && b.exp >= TODAY && b.stock > 0);
                            return (
                              <div key={m.id} className="ph-pick-card">
                                <b>{m.name}</b>
                                <small>{m.pack} · Rack {m.rack} · {m.sch}</small>
                                <div className="row" style={{ justifyContent: 'space-between' }}>
                                  <b style={{ color: 'var(--brand)' }}>{bat ? inr(bat.mrp) : '—'}</b>
                                  <span className={`chip ${sc}`}>{sl === 'Out of stock' ? 'Out' : `${st} left`}</span>
                                </div>
                                <button type="button" className="btn btn-p btn-sm" onClick={() => { if (addToCart(m.id, 1)) showToast(`Added ${m.name}`); }}>
                                  <Plus size={13} /> Add
                                </button>
                              </div>
                            );
                          })}
                      </div>
                    </div>

                    <div className="panel">
                      <div className="panel-h"><h3>Cart <span className="chip br">{cart.length} items</span></h3></div>
                      {cart.length === 0 ? (
                        <div className="empty">Cart is empty. Add medicines above.</div>
                      ) : (
                        <div className="ph-tbl-wrap">
                          <table className="ph-tbl">
                            <thead><tr><th>Medicine</th><th>Batch</th><th>Qty</th><th>MRP</th><th>GST</th><th>Amt</th><th /></tr></thead>
                            <tbody>
                              {cart.map((c, idx) => (
                                <tr key={c.batch}>
                                  <td><b>{c.name}</b><small>HSN {c.hsn}</small></td>
                                  <td>{c.bno}<small>Exp {fexp(c.exp)}</small></td>
                                  <td>
                                    <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                                      <button type="button" className="btn btn-o btn-sm" onClick={() => setCart((p) => p.map((x, i) => (i === idx ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))}>−</button>
                                      <b style={{ minWidth: 20, textAlign: 'center' }}>{c.qty}</b>
                                      <button type="button" className="btn btn-o btn-sm" onClick={() => setCart((p) => p.map((x, i) => (i === idx ? { ...x, qty: x.qty + 1 } : x)))}>+</button>
                                    </div>
                                  </td>
                                  <td>{inr(c.mrp)}</td>
                                  <td>{c.gst}%</td>
                                  <td><b>{inr(c.mrp * c.qty)}</b></td>
                                  <td><button type="button" className="icon-btn" onClick={() => setCart((p) => p.filter((_, i) => i !== idx))}><X size={14} /></button></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="stack">
                    <div className="panel">
                      <div className="panel-h"><h3>Customer</h3></div>
                      <select
                        className="inp"
                        style={{ marginBottom: 10 }}
                        value={posCust.id}
                        onChange={(e) => {
                          const found = patients.find((p) => p.id === e.target.value);
                          setPosCust(found || WALKIN);
                          if (found) setPosDoc(found.doc);
                        }}
                      >
                        <option value="walk">Walk-in Customer</option>
                        {patients.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.mob})</option>)}
                      </select>
                      <div className="fld" style={{ marginBottom: 10 }}>
                        <label>Prescribing doctor</label>
                        <input className="inp" value={posDoc} onChange={(e) => setPosDoc(e.target.value)} placeholder="Optional" />
                      </div>
                      {needRx && (
                        <label className="row" style={{ gap: 8, fontSize: 12, color: '#f2b84b' }}>
                          <input type="checkbox" checked={posRxOk} onChange={(e) => setPosRxOk(e.target.checked)} />
                          Schedule H/H1 items · prescription checked
                        </label>
                      )}
                    </div>

                    <div className="panel">
                      <div className="panel-h"><h3>Bill Summary</h3></div>
                      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
                        <span style={{ color: 'var(--muted)', fontSize: 12.5 }}>Discount</span>
                        <div className="row" style={{ gap: 6 }}>
                          <button type="button" className={`btn btn-sm ${posDiscType === 'pct' ? 'btn-p' : 'btn-o'}`} onClick={() => setPosDiscType('pct')}>%</button>
                          <button type="button" className={`btn btn-sm ${posDiscType === 'amt' ? 'btn-p' : 'btn-o'}`} onClick={() => setPosDiscType('amt')}>₹</button>
                          <input className="inp" type="number" style={{ width: 68, padding: '5px 8px' }} value={posDiscVal} onChange={(e) => setPosDiscVal(Number(e.target.value) || 0)} />
                        </div>
                      </div>
                      <div className="ph-kv" style={{ marginBottom: 12 }}>
                        <span>Subtotal (MRP)</span><b>{inr(cartCalc.sub)}</b>
                        <span>Discount</span><b style={{ color: '#4ade80' }}>− {inr(cartCalc.disc)}</b>
                        <span>Taxable value</span><b>{inr(cartCalc.taxable)}</b>
                        <span>CGST + SGST</span><b>{inr(cartCalc.gst)}</b>
                        <span>Round off</span><b>{inr(cartCalc.round)}</b>
                      </div>
                      <div className="row" style={{ justifyContent: 'space-between', borderTop: '1px dashed var(--line)', paddingTop: 10, marginBottom: 4 }}>
                        <b>Grand Total</b>
                        <b style={{ fontSize: 22, color: 'var(--brand)' }}>{inr0(cartCalc.total)}</b>
                      </div>
                      {cartCalc.total > 0 && <small style={{ color: 'var(--faint)', display: 'block', marginBottom: 12 }}>{inWords(cartCalc.total)} Rupees only</small>}

                      <div className="ph-paym" style={{ marginBottom: 10 }}>
                        {(['Cash', 'UPI', 'Card', 'Cheque', 'Credit'] as const).map((m) => (
                          <button key={m} type="button" className={posPay === m ? 'on' : ''} onClick={() => setPosPay(m)}>{m}</button>
                        ))}
                      </div>
                      {posPay === 'Cash' && (
                        <div className="fld" style={{ marginBottom: 10 }}>
                          <label>Cash received</label>
                          <input className="inp" type="number" value={posCash} onChange={(e) => setPosCash(e.target.value)} placeholder={String(cartCalc.total)} />
                          {Number(posCash) >= cartCalc.total && cartCalc.total > 0 && (
                            <small style={{ color: '#4ade80' }}>Return change: {inr0(Number(posCash) - cartCalc.total)}</small>
                          )}
                        </div>
                      )}
                      {(posPay === 'UPI' || posPay === 'Card' || posPay === 'Cheque') && (
                        <div className="fld" style={{ marginBottom: 10 }}>
                          <label>Reference / UTR / Cheque No.</label>
                          <input className="inp" value={posRef} onChange={(e) => setPosRef(e.target.value)} placeholder="Optional reference" />
                        </div>
                      )}
                      <button type="button" className="btn btn-p" style={{ width: '100%' }} disabled={cart.length === 0} onClick={handleCheckout}>
                        <Check size={15} /> Generate Invoice · {inr0(cartCalc.total)}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ===== SALES & INVOICES ===== */}
            {tab === 'sales' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">Dashboard › <b>Sales</b></div>
                    <h1>Sales & Invoices</h1>
                    <p>Every bill with its full GST invoice. Click View to inspect or process a return.</p>
                  </div>
                  <button type="button" className="btn btn-hero" onClick={() => setTab('pos')}><Plus size={15} /> New bill</button>
                </div>
                <div className="panel">
                  <div className="row" style={{ marginBottom: 14, gap: 10 }}>
                    <input className="inp" style={{ maxWidth: 260 }} placeholder="Search invoice or customer" value={salesQ} onChange={(e) => setSalesQ(e.target.value)} />
                    <select className="inp" style={{ maxWidth: 180 }} value={salesMode} onChange={(e) => setSalesMode(e.target.value)}>
                      <option value="">All payment modes</option>
                      <option>Cash</option><option>UPI</option><option>Card</option><option>Cheque</option><option>Credit</option>
                    </select>
                  </div>
                  <div className="ph-tbl-wrap">
                    <table className="ph-tbl">
                      <thead><tr><th>Invoice</th><th>Customer</th><th>Mode</th><th>Items</th><th>GST</th><th>Total</th><th /></tr></thead>
                      <tbody>
                        {sales
                          .filter((s) => (!salesQ || (s.no + s.cname).toLowerCase().includes(salesQ.toLowerCase())) && (!salesMode || s.pay.mode === salesMode))
                          .map((s) => (
                            <tr key={s.no}>
                              <td><b>{s.no}</b><small>{fd(s.date)}</small></td>
                              <td>{s.cname}</td>
                              <td><span className="chip info">{s.pay.mode}</span></td>
                              <td>{s.items.length}</td>
                              <td>{inr(s.calc.gst)}</td>
                              <td><b>{inr(s.calc.total)}</b></td>
                              <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                <button type="button" className="btn btn-o btn-sm" onClick={() => setInvModal(s)}><Eye size={13} /> View</button>{' '}
                                <button type="button" className="btn btn-g btn-sm" onClick={() => { setReturnModalSale(s); setReturnQtys({}); }}>Return</button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ===== RETURNS ===== */}
            {tab === 'returns' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">Dashboard › <b>Returns</b></div>
                    <h1>Returns & Refunds</h1>
                    <p>Returned items restock their batch and record the refund in your ledger.</p>
                  </div>
                </div>
                <div className="panel">
                  <div className="ph-tbl-wrap">
                    <table className="ph-tbl">
                      <thead><tr><th>Return no.</th><th>Date</th><th>Invoice</th><th>Customer</th><th>Items</th><th>Mode</th><th>Amount</th></tr></thead>
                      <tbody>
                        {returns.map((r) => (
                          <tr key={r.no}>
                            <td><b>{r.no}</b></td>
                            <td>{fd(r.date)}</td>
                            <td>{r.inv}</td>
                            <td>{r.cname}</td>
                            <td>{r.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</td>
                            <td><span className="chip mut">{r.mode}</span></td>
                            <td><b style={{ color: '#fb7185' }}>− {inr(r.amt)}</b></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ===== INVENTORY ===== */}
            {tab === 'inventory' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">Dashboard › <b>Inventory</b></div>
                    <h1>Inventory</h1>
                    <p>{meds.length} medicines · {batches.length} batches · Stock value {inr0(batches.reduce((a, b) => a + (b.exp >= TODAY ? b.stock * b.cost : 0), 0))} at cost</p>
                  </div>
                </div>
                <div className="panel">
                  <div className="ph-tabs">
                    {([['meds', 'Medicines'], ['batches', 'Batches & Stock'], ['expiry', 'Expiry Report'], ['adj', 'Stock Adjustments']] as const).map(([k, l]) => (
                      <button key={k} type="button" className={invTab === k ? 'on' : ''} onClick={() => setInvTab(k)}>{l}</button>
                    ))}
                  </div>
                  {invTab === 'meds' && (
                    <>
                      <input className="inp" style={{ maxWidth: 280, marginBottom: 12 }} placeholder="Search medicine or generic" value={invQ} onChange={(e) => setInvQ(e.target.value)} />
                      <div className="ph-tbl-wrap">
                        <table className="ph-tbl">
                          <thead><tr><th>Medicine</th><th>Pack</th><th>Sch</th><th>HSN</th><th>GST</th><th>Rack</th><th>Stock</th><th>Status</th></tr></thead>
                          <tbody>
                            {meds.filter((m) => !invQ || (m.name + m.gen).toLowerCase().includes(invQ.toLowerCase())).map((m) => {
                              const [sl, sc] = stockState(m.id);
                              return (
                                <tr key={m.id}>
                                  <td><b>{m.name}</b><small>{m.gen} · {m.mfr}</small></td>
                                  <td>{m.pack}</td>
                                  <td><span className={`chip ${m.sch === 'OTC' ? 'mut' : 'warn'}`}>{m.sch}</span></td>
                                  <td>{m.hsn}</td>
                                  <td>{m.gst}%</td>
                                  <td>{m.rack}</td>
                                  <td><b>{stockOf(m.id)}</b></td>
                                  <td><span className={`chip ${sc} dot`}>{sl}</span></td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                  {(invTab === 'batches' || invTab === 'expiry') && (
                    <div className="ph-tbl-wrap">
                      <table className="ph-tbl">
                        <thead><tr><th>Batch</th><th>Medicine</th><th>Expiry</th><th>Days left</th><th>Stock</th><th>MRP</th><th>Status</th><th /></tr></thead>
                        <tbody>
                          {batches
                            .filter((b) => invTab === 'batches' || (b.stock > 0 && daysDiff(b.exp, TODAY) <= store.expAlert))
                            .sort((a, b) => a.exp.getTime() - b.exp.getTime())
                            .map((b) => {
                              const [l, c] = expState(b);
                              const d = daysDiff(b.exp, TODAY);
                              return (
                                <tr key={b.id}>
                                  <td><b>{b.no}</b></td>
                                  <td>{getMed(b.med)?.name}</td>
                                  <td>{fexp(b.exp)}</td>
                                  <td style={{ color: d < 0 ? '#fb7185' : d <= 90 ? '#f2b84b' : undefined }}>{d < 0 ? 'Expired' : d}</td>
                                  <td><b>{b.stock}</b></td>
                                  <td>{inr(b.mrp)}</td>
                                  <td><span className={`chip ${c} dot`}>{l}</span></td>
                                  <td style={{ textAlign: 'right' }}>
                                    {d < 0 && b.stock > 0 && (
                                      <button
                                        type="button"
                                        className="btn btn-x btn-sm"
                                        onClick={() => {
                                          setAdjLog((p) => [{ d: new Date(), med: b.med, bno: b.no, delta: -b.stock, reason: 'Expired – written off', by: store.ownerName }, ...p]);
                                          setBatches((p) => p.map((x) => (x.id === b.id ? { ...x, stock: 0 } : x)));
                                          showToast(`Batch ${b.no} written off`);
                                        }}
                                      >
                                        Write off
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {invTab === 'adj' && (
                    <div className="ph-tbl-wrap">
                      <table className="ph-tbl">
                        <thead><tr><th>Date</th><th>Medicine</th><th>Batch</th><th>Change</th><th>Reason</th><th>By</th></tr></thead>
                        <tbody>
                          {adjLog.map((a, i) => (
                            <tr key={i}>
                              <td>{fd(a.d)}</td>
                              <td>{getMed(a.med)?.name}</td>
                              <td>{a.bno}</td>
                              <td><b style={{ color: a.delta < 0 ? '#fb7185' : '#4ade80' }}>{a.delta > 0 ? '+' : ''}{a.delta}</b></td>
                              <td>{a.reason}</td>
                              <td>{a.by}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ===== PURCHASES & SUPPLIERS ===== */}
            {tab === 'purchases' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">Dashboard › <b>Purchases</b></div>
                    <h1>Purchases & Suppliers</h1>
                    <p>Raise purchase orders, track supplier status, and receive stock into new batches.</p>
                  </div>
                </div>
                <div className="panel">
                  <div className="ph-tabs">
                    <button type="button" className={puTab === 'po' ? 'on' : ''} onClick={() => setPuTab('po')}>Purchase orders</button>
                    <button type="button" className={puTab === 'sup' ? 'on' : ''} onClick={() => setPuTab('sup')}>Suppliers</button>
                  </div>
                  {puTab === 'po' ? (
                    <div className="ph-tbl-wrap">
                      <table className="ph-tbl">
                        <thead><tr><th>PO no.</th><th>Date</th><th>Supplier</th><th>Items</th><th>Amount</th><th>Status</th><th /></tr></thead>
                        <tbody>
                          {posList.map((p, idx) => (
                            <tr key={p.no}>
                              <td><b>{p.no}</b></td>
                              <td>{fd(p.date)}</td>
                              <td>{suppliers.find((s) => s.id === p.sup)?.name}</td>
                              <td>{p.items.map(([m, q]) => <span key={m} className="chip mut" style={{ marginRight: 4 }}>{getMed(m)?.name} × {q}</span>)}</td>
                              <td><b>{inr0(p.items.reduce((a, [, q, c]) => a + q * c, 0))}</b></td>
                              <td><span className={`chip ${PO_TONE[p.status]} dot`}>{p.status}</span></td>
                              <td style={{ textAlign: 'right' }}>
                                {p.status !== 'Received' ? (
                                  <button
                                    type="button"
                                    className="btn btn-p btn-sm"
                                    onClick={() => {
                                      setPosList((prev) => prev.map((x, i) => (i === idx ? { ...x, status: 'Received' } : x)));
                                      p.items.forEach(([m, q, c]) => {
                                        const newBatch: BatchInfo = { id: `b${Date.now()}-${m}`, med: m, no: `${m.toUpperCase()}26R`, exp: expM(18), stock: q, mrp: Math.round(c * 1.4), cost: c };
                                        setBatches((prev) => [...prev, newBatch]);
                                      });
                                      showToast(`${p.no} received into stock`);
                                    }}
                                  >
                                    Receive stock
                                  </button>
                                ) : (
                                  <span style={{ color: 'var(--faint)', fontSize: 12 }}>Stock added</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="ph-tbl-wrap">
                      <table className="ph-tbl">
                        <thead><tr><th>Supplier</th><th>Contact</th><th>GSTIN</th><th>City</th><th>Payable</th><th>Status</th></tr></thead>
                        <tbody>
                          {suppliers.map((s) => (
                            <tr key={s.id}>
                              <td><b>{s.name}</b></td>
                              <td>{s.person}<small>+91 {s.mob}</small></td>
                              <td>{s.gstin}</td>
                              <td>{s.city}</td>
                              <td>{s.due ? <b style={{ color: '#fb7185' }}>{inr0(s.due)}</b> : '—'}</td>
                              <td><span className={`chip ${s.status === 'Active' ? 'ok' : 'mut'} dot`}>{s.status}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ===== PROMOTIONS & ADS ===== */}
            {tab === 'promos' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">Dashboard › <b>Promotions</b></div>
                    <h1>Promotions & Ads</h1>
                    <p>Promote doctors, your pharmacy and OTC products in the SevaDharam app.</p>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <span className="chip ok">Wallet {inr0(wallet)}</span>
                    <button type="button" className="btn btn-hero" onClick={() => { setWallet((w) => w + 1000); showToast('₹1,000 added to ad wallet'); }}>+ Recharge ₹1,000</button>
                  </div>
                </div>
                <div className="panel">
                  <div className="ph-tabs">
                    {([['overview', 'Overview'], ['campaigns', 'Ad campaigns'], ['offers', 'Offers & deals'], ['events', 'Sale events']] as const).map(([k, l]) => (
                      <button key={k} type="button" className={promoTab === k ? 'on' : ''} onClick={() => setPromoTab(k)}>{l}</button>
                    ))}
                  </div>
                  {(promoTab === 'overview' || promoTab === 'campaigns') && (
                    <div className="ph-tbl-wrap">
                      <table className="ph-tbl">
                        <thead><tr><th>Campaign</th><th>Budget/day</th><th>Spent</th><th>Views</th><th>Clicks</th><th>Status</th><th /></tr></thead>
                        <tbody>
                          {camps.map((c) => (
                            <tr key={c.id}>
                              <td><b>{c.head}</b><small>{c.id} · {c.radius} km</small></td>
                              <td>{inr0(c.daily)}</td>
                              <td>{inr0(c.spend)}</td>
                              <td>{c.views.toLocaleString('en-IN')}</td>
                              <td>{c.clicks}</td>
                              <td><span className={`chip ${c.status === 'Live' ? 'ok' : c.status === 'Paused' ? 'warn' : 'mut'} dot`}>{c.status}</span></td>
                              <td style={{ textAlign: 'right' }}>
                                {(c.status === 'Live' || c.status === 'Paused') && (
                                  <button type="button" className="btn btn-o btn-sm" onClick={() => setCamps((p) => p.map((x) => (x.id === c.id ? { ...x, status: x.status === 'Live' ? 'Paused' : 'Live' } : x)))}>
                                    {c.status === 'Live' ? 'Pause' : 'Resume'}
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {promoTab === 'offers' && (
                    <div className="ph-tbl-wrap">
                      <table className="ph-tbl">
                        <thead><tr><th>Offer</th><th>Type</th><th>Applies to</th><th>Valid till</th><th>Used</th><th>Status</th><th /></tr></thead>
                        <tbody>
                          {offers.map((o) => (
                            <tr key={o.id}>
                              <td><b>{o.title}</b><small>{o.id}</small></td>
                              <td>{o.type}</td>
                              <td>{o.on}</td>
                              <td>{fd(o.till)}</td>
                              <td>{o.uses}</td>
                              <td><span className={`chip ${o.status === 'Active' ? 'ok' : o.status === 'Paused' ? 'warn' : 'mut'} dot`}>{o.status}</span></td>
                              <td style={{ textAlign: 'right' }}>
                                {o.status !== 'Expired' && (
                                  <button type="button" className="btn btn-o btn-sm" onClick={() => setOffers((p) => p.map((x) => (x.id === o.id ? { ...x, status: x.status === 'Active' ? 'Paused' : 'Active' } : x)))}>
                                    {o.status === 'Active' ? 'Pause' : 'Activate'}
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {promoTab === 'events' && (
                    <div className="g g3">
                      {events.map((ev) => (
                        <div key={ev.id} className="ph-evt" style={{ background: ev.g }}>
                          <span className="chip" style={{ background: 'rgba(255,255,255,.2)', color: '#fff', alignSelf: 'flex-start' }}>{ev.dates}</span>
                          <h3 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>{ev.name}</h3>
                          <small style={{ opacity: 0.92 }}><b>Requirement:</b> {ev.req}</small>
                          <small style={{ opacity: 0.92 }}><b>You get:</b> {ev.perk}</small>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ background: '#fff', color: '#0B1220', marginTop: 6, alignSelf: 'flex-start' }}
                            onClick={() => {
                              setEvents((p) => p.map((x) => (x.id === ev.id ? { ...x, joined: !x.joined } : x)));
                              showToast(ev.joined ? `Left ${ev.name}` : `Joined ${ev.name}`);
                            }}
                          >
                            {ev.joined ? '✓ Joined · Leave' : 'Join event'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ===== REPORTS & LEDGER ===== */}
            {tab === 'reports' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">Dashboard › <b>Reports</b></div>
                    <h1>Reports & Ledger</h1>
                    <p>Sales trends, payments, profit, ledger and GST in one place.</p>
                  </div>
                </div>
                <div className="panel">
                  <div className="ph-tabs">
                    {([['analytics', 'Analytics'], ['ledger', 'Ledger'], ['gst', 'GST summary']] as const).map(([k, l]) => (
                      <button key={k} type="button" className={repTab === k ? 'on' : ''} onClick={() => setRepTab(k)}>{l}</button>
                    ))}
                  </div>
                  {repTab === 'analytics' && (
                    <div className="ph-earn4">
                      <div><small>Today's sales</small><b>{inr0(todaySales || 5533)}</b></div>
                      <div><small>30-day revenue</small><b>{inr0(sales.reduce((a, s) => a + s.calc.total, 0) + 148200)}</b></div>
                      <div><small>Expenses</small><b>{inr0(ledger.filter((l) => l.type === 'Expense').reduce((a, l) => a + l.amt, 0))}</b></div>
                      <div><small>Pending settlement</small><b>₹12,400</b></div>
                    </div>
                  )}
                  {repTab === 'ledger' && (
                    <div className="ph-tbl-wrap">
                      <table className="ph-tbl">
                        <thead><tr><th>Date</th><th>Type</th><th>Particulars</th><th>Mode</th><th>Amount</th></tr></thead>
                        <tbody>
                          {ledger.map((l, i) => (
                            <tr key={i}>
                              <td>{fd(l.d)}</td>
                              <td><span className={`chip ${l.type === 'Income' ? 'ok' : l.type === 'Return' ? 'warn' : 'bad'}`}>{l.type}</span></td>
                              <td>{l.head}</td>
                              <td>{l.mode}</td>
                              <td><b style={{ color: l.type === 'Expense' ? '#fb7185' : '#4ade80' }}>{l.type === 'Expense' ? '− ' : '+ '}{inr(l.amt)}</b></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {repTab === 'gst' && (
                    <div className="ph-tbl-wrap">
                      <table className="ph-tbl">
                        <thead><tr><th>GST Rate</th><th>Taxable Value</th><th>CGST</th><th>SGST</th><th>Total Tax</th></tr></thead>
                        <tbody>
                          {Object.entries(
                            sales.reduce<Record<string, { tx: number; g: number }>>((acc, s) => {
                              Object.entries(s.calc.slabs).forEach(([r, v]) => {
                                acc[r] = acc[r] || { tx: 0, g: 0 };
                                acc[r].tx += v.tx;
                                acc[r].g += v.g;
                              });
                              return acc;
                            }, {}),
                          ).map(([r, v]) => (
                            <tr key={r}>
                              <td><b>{r}%</b></td>
                              <td>{inr(v.tx)}</td>
                              <td>{inr(v.g / 2)}</td>
                              <td>{inr(v.g / 2)}</td>
                              <td><b>{inr(v.g)}</b></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ===== STAFF ATTENDANCE (ADMIN PIN GATE) ===== */}
            {tab === 'staff' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">Dashboard › <b>Staff Attendance</b></div>
                    <h1>Staff Attendance</h1>
                    <p>A day counts only when the admin's mark and a biometric punch both agree.</p>
                  </div>
                  {attUnlocked && (
                    <button type="button" className="btn btn-hero" onClick={() => setAttUnlocked(false)}>
                      <Lock size={14} /> Lock
                    </button>
                  )}
                </div>

                {!attUnlocked ? (
                  <div className="panel" style={{ maxWidth: 440, margin: '20px auto', textAlign: 'center', padding: 28 }}>
                    <span style={{ width: 68, height: 68, display: 'inline-block', marginBottom: 12 }}>
                      <Disc src={`${ASSETS}/icons-new/lock.png`} alt="" />
                    </span>
                    <h2 style={{ fontSize: 19, fontWeight: 800, color: 'var(--fg)', marginBottom: 6 }}>Enter admin access code</h2>
                    <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 16 }}>Only the store admin can mark or change staff attendance.</p>
                    <input
                      className="inp"
                      type="password"
                      maxLength={6}
                      value={attPin}
                      onChange={(e) => setAttPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="6-digit PIN"
                      style={{ textAlign: 'center', letterSpacing: '0.35em', fontSize: 18, fontWeight: 800, marginBottom: 12 }}
                    />
                    {attTries > 0 && <small style={{ color: '#fb7185', display: 'block', marginBottom: 10 }}>{5 - attTries} tries remaining</small>}
                    <button
                      type="button"
                      className="btn btn-p"
                      style={{ width: '100%' }}
                      onClick={() => {
                        if (attPin === '246810') {
                          setAttUnlocked(true);
                          setAttPin('');
                          setAttTries(0);
                          showToast('Attendance unlocked');
                        } else {
                          setAttTries((t) => t + 1);
                          showToast('Wrong access code (demo: 246810)');
                        }
                      }}
                    >
                      Unlock attendance
                    </button>
                    <small style={{ color: 'var(--faint)', display: 'block', marginTop: 10 }}>Demo code: 246810 · locks when you leave this page</small>
                  </div>
                ) : (
                  <div className="panel">
                    <div className="ph-tabs">
                      {([['day', 'Daily attendance'], ['log', 'Activity log']] as const).map(([k, l]) => (
                        <button key={k} type="button" className={attTab === k ? 'on' : ''} onClick={() => setAttTab(k)}>{l}</button>
                      ))}
                    </div>
                    {attTab === 'day' ? (
                      <div className="ph-tbl-wrap">
                        <table className="ph-tbl">
                          <thead><tr><th>Employee</th><th>Shift</th><th>Admin mark</th><th>Biometric</th><th>Status</th></tr></thead>
                          <tbody>
                            {staff.map((e) => {
                              const key = `${e.id}|${dk(TODAY)}`;
                              const r = attMap[key] || { adm: null };
                              const [sl, , tone] = attStatus(e, dk(TODAY));
                              return (
                                <tr key={e.id}>
                                  <td><b>{e.name}</b><small>{e.id} · {e.role}</small></td>
                                  <td>{e.shift}</td>
                                  <td>
                                    <div className="row" style={{ gap: 4 }}>
                                      {(['P', 'H', 'L', 'A'] as const).map((code) => (
                                        <button
                                          key={code}
                                          type="button"
                                          className={`btn btn-sm ${r.adm === code ? 'btn-p' : 'btn-o'}`}
                                          onClick={() => {
                                            setAttMap((prev) => ({ ...prev, [key]: { ...r, adm: r.adm === code ? null : code, admAt: new Date() } }));
                                            setAttLog((prev) => [{ t: new Date(), who: e.name, txt: `Marked ${code}` }, ...prev]);
                                          }}
                                        >
                                          {code}
                                        </button>
                                      ))}
                                    </div>
                                  </td>
                                  <td>
                                    {r.bin ? (
                                      <span className="chip ok">In {ft(r.bin)}</span>
                                    ) : (
                                      <button
                                        type="button"
                                        className="btn btn-g btn-sm"
                                        onClick={() => {
                                          setAttMap((prev) => ({ ...prev, [key]: { ...r, bin: new Date() } }));
                                          setAttLog((prev) => [{ t: new Date(), who: e.name, txt: 'Biometric punch in' }, ...prev]);
                                          showToast(`${e.name} punched in`);
                                        }}
                                      >
                                        Scan finger
                                      </button>
                                    )}
                                  </td>
                                  <td><span className={`chip ${tone} dot`}>{sl}</span></td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="ph-tl">
                        {attLog.map((l, i) => (
                          <div key={i} className="ph-tl-i">
                            <small style={{ color: 'var(--faint)' }}>{fd(l.t)} · {ft(l.t)}</small>
                            <div style={{ fontSize: 13 }}><b>{l.who}</b> · {l.txt}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ===== SETTINGS & PHARMACY PROFILE ===== */}
            {tab === 'settings' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">Dashboard › <b>Settings & Profile</b></div>
                    <h1>Settings & Pharmacy Profile</h1>
                    <p>Store details printed on invoices, alert thresholds, and staff access.</p>
                  </div>
                </div>
                <div className="g g2" style={{ marginBottom: 16 }}>
                  <div className="panel">
                    <div className="row" style={{ marginBottom: 16 }}>
                      <div className="av" style={{ width: 60, height: 60, fontSize: 20, borderRadius: 16, background: 'linear-gradient(135deg,#E0510F,#F08A3C)' }}>
                        {initials(store.name)}
                      </div>
                      <div>
                        <h2 style={{ fontSize: 19, fontWeight: 800, color: 'var(--fg)', margin: 0 }}>{store.name}</h2>
                        <small style={{ color: 'var(--muted)' }}>Owner: {store.ownerName}</small>
                        <div className="row" style={{ marginTop: 6, gap: 6 }}>
                          <span className="chip br">{store.gstin}</span>
                          <span className="chip ok dot">Verified Store</span>
                        </div>
                      </div>
                    </div>
                    <div className="fg-2">
                      <div className="fld"><label>Store name</label><input className="inp" value={store.name} onChange={(e) => setStore({ ...store, name: e.target.value })} /></div>
                      <div className="fld"><label>Owner name</label><input className="inp" value={store.ownerName} onChange={(e) => setStore({ ...store, ownerName: e.target.value })} /></div>
                      <div className="fld"><label>GSTIN</label><input className="inp" value={store.gstin} onChange={(e) => setStore({ ...store, gstin: e.target.value })} /></div>
                      <div className="fld"><label>Drug licence / reg. no.</label><input className="inp" value={store.dl} onChange={(e) => setStore({ ...store, dl: e.target.value })} /></div>
                      <div className="fld"><label>Owner mobile</label><input className="inp" value={store.ownerMob} onChange={(e) => setStore({ ...store, ownerMob: e.target.value })} /></div>
                      <div className="fld"><label>Email</label><input className="inp" value={store.email} onChange={(e) => setStore({ ...store, email: e.target.value })} /></div>
                      <div className="fld" style={{ gridColumn: '1 / -1' }}><label>Address</label><input className="inp" value={store.addr} onChange={(e) => setStore({ ...store, addr: e.target.value })} /></div>
                    </div>
                    <div style={{ marginTop: 14 }}>
                      <button type="button" className="btn btn-p" onClick={() => showToast('Store settings saved')}><Check size={14} /> Save settings</button>
                    </div>
                  </div>
                  <div className="stack">
                    <div className="panel">
                      <div className="panel-h"><h3>Alerts & billing</h3></div>
                      <div className="fg-2">
                        <div className="fld"><label>Low stock below (units)</label><input className="inp" type="number" value={store.low} onChange={(e) => setStore({ ...store, low: Number(e.target.value) || 10 })} /></div>
                        <div className="fld"><label>Expiry alert (days)</label><input className="inp" type="number" value={store.expAlert} onChange={(e) => setStore({ ...store, expAlert: Number(e.target.value) || 30 })} /></div>
                        <div className="fld"><label>Invoice prefix</label><input className="inp" value={store.prefix} onChange={(e) => setStore({ ...store, prefix: e.target.value })} /></div>
                        <div className="fld"><label>State</label><input className="inp" value={store.state} onChange={(e) => setStore({ ...store, state: e.target.value })} /></div>
                      </div>
                    </div>
                    <div className="panel">
                      <div className="panel-h"><h3>Security</h3></div>
                      <div className="ph-kv" style={{ marginBottom: 14 }}>
                        <span>Password hashing</span><b>BCrypt</b>
                        <span>Failed login lockout</span><b>5 attempts · 15 min</b>
                        <span>Session timeout</span><b>2 hours idle</b>
                        <span>Patient data</span><b>OTP consent required</b>
                      </div>
                      <button type="button" className="btn btn-x" onClick={onLogout}><LogOut size={14} /> Log out</button>
                    </div>
                  </div>
                </div>
                <div className="panel">
                  <div className="panel-h"><h3>Users & roles</h3></div>
                  <div className="ph-tbl-wrap">
                    <table className="ph-tbl">
                      <thead><tr><th>User</th><th>Role</th><th>Can access</th><th>Last login</th><th>Enabled</th></tr></thead>
                      <tbody>
                        {users.map((u, i) => (
                          <tr key={u.name}>
                            <td><b>{u.name}</b><small>+91 {u.mob}</small></td>
                            <td><span className={`chip ${u.role === 'Admin' ? 'br' : u.role === 'Pharmacist' ? 'info' : 'mut'}`}>{u.role}</span></td>
                            <td style={{ color: 'var(--muted)' }}>{u.role === 'Admin' ? 'Everything' : u.role === 'Pharmacist' ? 'Prescriptions, patients, billing, inventory' : 'Billing, sales, returns'}</td>
                            <td>{u.last}</td>
                            <td>
                              <input
                                type="checkbox"
                                checked={u.on}
                                disabled={u.role === 'Admin'}
                                onChange={(e) => setUsers((prev) => prev.map((x, idx) => (idx === i ? { ...x, on: e.target.checked } : x)))}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Doctor Slot Drawer */}
      {drawerDoc && (
        <>
          <div className="ph-dr-sc" onClick={() => setDrawerDocId(null)} />
          <aside className="ph-drawer">
            <div className="ph-dr-h">
              <span className="av" style={{ background: avGrad(drawerDoc.name), width: 46, height: 46, borderRadius: 14 }}>{initials(drawerDoc.name)}</span>
              <div>
                <b style={{ fontSize: 16, display: 'block', color: 'var(--fg)' }}>{drawerDoc.name}</b>
                <small style={{ color: 'var(--muted)' }}>{drawerDoc.qual} · {drawerDoc.spec}</small>
              </div>
              <button type="button" className="icon-btn" style={{ marginLeft: 'auto' }} onClick={() => setDrawerDocId(null)}><X size={16} /></button>
            </div>
            <div className="ph-dr-b">
              <div className="ph-tabs">
                <button type="button" className={drawerTab === 'slots' ? 'on' : ''} onClick={() => setDrawerTab('slots')}>Manage slots</button>
                <button type="button" className={drawerTab === 'hist' ? 'on' : ''} onClick={() => setDrawerTab('hist')}>Approval history</button>
              </div>
              {drawerTab === 'slots' ? (
                <>
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
                    <span className={`chip ${APPR_LABEL[drawerDoc.appr][1]} dot`}>{APPR_LABEL[drawerDoc.appr][0]}</span>
                    <button
                      type="button"
                      className="btn btn-p btn-sm"
                      onClick={() => {
                        setDoctors((prev) => prev.map((d) => (d.id === drawerDoc.id ? { ...d, appr: 'pending', hist: [{ d: new Date(), t: 'Renewal requested', n: '6-month renewal sent to doctor', c: '#f2b84b' }, ...d.hist] } : d)));
                        showToast(`Renewal request sent to ${drawerDoc.name}`);
                      }}
                    >
                      Request renewal
                    </button>
                  </div>
                  <div className="ph-slots">
                    {(drawerDoc.slots[dk(TODAY)]?.list || []).map((s, j) => (
                      <button
                        key={j}
                        type="button"
                        className={`ph-slot ${s.blk ? 'blk' : s.bk ? 'bk' : 'free'}`}
                        onClick={() => {
                          if (s.bk) return showToast(`Booked by ${s.bk}`);
                          setDoctors((prev) =>
                            prev.map((d) => {
                              if (d.id !== drawerDoc.id) return d;
                              const cur = d.slots[dk(TODAY)];
                              if (!cur) return d;
                              return { ...d, slots: { ...d.slots, [dk(TODAY)]: { ...cur, list: cur.list.map((sl, idx) => (idx === j ? { ...sl, blk: !sl.blk } : sl)) } } };
                            }),
                          );
                        }}
                      >
                        {s.t}
                        <small>{s.blk ? 'Blocked' : s.bk || 'Available'}</small>
                      </button>
                    ))}
                  </div>
                  {!(drawerDoc.slots[dk(TODAY)]?.list?.length) && <div className="empty">No slots scheduled for today.</div>}
                </>
              ) : (
                <div className="ph-tl">
                  {drawerDoc.hist.map((h, i) => (
                    <div key={i} className="ph-tl-i">
                      <small style={{ color: 'var(--faint)' }}>{fd(h.d)}</small>
                      <div><b>{h.t}</b> — {h.n}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </>
      )}

      {/* Tax Invoice Modal */}
      {invModal && (
        <div className="sd-mbg" onClick={() => setInvModal(null)}>
          <div className="sd-modal wide" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ fontSize: 17, fontWeight: 800, color: 'var(--fg)' }}>Tax Invoice · {invModal.no}</h3>
              <button type="button" className="icon-btn" onClick={() => setInvModal(null)}><X size={16} /></button>
            </div>
            <div className="ph-inv">
              <div className="ph-inv-h">
                <div>
                  <h2>{store.name}</h2>
                  <small>{store.addr} · GSTIN {store.gstin}<br />DL No. {store.dl}</small>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <b style={{ color: '#c2410c' }}>TAX INVOICE</b>
                  <div><b>{invModal.no}</b></div>
                  <small>{fd(invModal.date)} · {ft(invModal.date)}</small>
                </div>
              </div>
              <div style={{ marginBottom: 8 }}>
                <b>Billed to:</b> {invModal.cname} {invModal.mob ? `· +91 ${invModal.mob}` : ''} {invModal.doctor ? `· Dr. ${invModal.doctor.replace(/^Dr\.?\s*/i, '')}` : ''}
              </div>
              <table>
                <thead><tr><th>#</th><th>Item</th><th>Batch</th><th>Exp</th><th className="n">Qty</th><th className="n">MRP</th><th className="n">GST</th><th className="n">Amount</th></tr></thead>
                <tbody>
                  {invModal.calc.lines.map((l, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td><td>{l.name}</td><td>{l.bno}</td><td>{fexp(new Date(l.exp))}</td>
                      <td className="n">{l.qty}</td><td className="n">{l.mrp.toFixed(2)}</td><td className="n">{l.gst}%</td><td className="n">{l.amt.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
                <small><b>In words:</b> {inWords(invModal.calc.total)} Rupees only<br /><b>Paid by:</b> {invModal.pay.mode}</small>
                <div style={{ textAlign: 'right' }}>
                  <div>Taxable: ₹{invModal.calc.taxable.toFixed(2)}</div>
                  <div>CGST + SGST: ₹{invModal.calc.gst.toFixed(2)}</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#c2410c' }}>Total: ₹{invModal.calc.total.toFixed(2)}</div>
                </div>
              </div>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12, gap: 8 }}>
              <button type="button" className="btn btn-o" onClick={() => showToast(invModal.mob ? `Invoice sent to +91 ${invModal.mob}` : 'Add a mobile number to share')}>Send on WhatsApp</button>
              <button type="button" className="btn btn-p" onClick={() => setInvModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Patient Detail Modal */}
      {activePatientModal && (
        <div className="sd-mbg" onClick={() => setPatientModalId(null)}>
          <div className="sd-modal" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
              <h3 style={{ fontSize: 17, fontWeight: 800, color: 'var(--fg)' }}>{activePatientModal.name}</h3>
              <button type="button" className="icon-btn" onClick={() => setPatientModalId(null)}><X size={16} /></button>
            </div>
            <div className="ph-kv" style={{ marginBottom: 16 }}>
              <span>Age / Gender</span><b>{activePatientModal.age} / {activePatientModal.g}</b>
              <span>Mobile</span><b>+91 {activePatientModal.mob}</b>
              <span>Doctor</span><b>{activePatientModal.doc}</b>
              <span>Next refill</span><b>{fd(addD(activePatientModal.refill))}</b>
              <span>Credit due</span><b style={{ color: activePatientModal.due ? '#fb7185' : undefined }}>{activePatientModal.due ? inr0(activePatientModal.due) : 'None'}</b>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
              {activePatientModal.due > 0 && (
                <button
                  type="button"
                  className="btn btn-o"
                  onClick={() => {
                    setLedger((p) => [{ d: new Date(), type: 'Income', head: `Due collected · ${activePatientModal.name}`, amt: activePatientModal.due, mode: 'Cash' }, ...p]);
                    setPatients((p) => p.map((x) => (x.id === activePatientModal.id ? { ...x, due: 0 } : x)));
                    showToast(`Collected ${inr0(activePatientModal.due)}`);
                    setPatientModalId(null);
                  }}
                >
                  Collect due
                </button>
              )}
              <button type="button" className="btn btn-p" onClick={() => { setPosCust(activePatientModal); setPosDoc(activePatientModal.doc); setPatientModalId(null); setTab('pos'); }}>Create bill</button>
            </div>
          </div>
        </div>
      )}

      {/* Return Modal */}
      {returnModalSale && (
        <div className="sd-mbg" onClick={() => setReturnModalSale(null)}>
          <div className="sd-modal" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ fontSize: 17, fontWeight: 800, color: 'var(--fg)' }}>Return · {returnModalSale.no}</h3>
              <button type="button" className="icon-btn" onClick={() => setReturnModalSale(null)}><X size={16} /></button>
            </div>
            {returnModalSale.items.map((it, idx) => (
              <div key={idx} className="ph-bill-row">
                <div><b>{it.name}</b><small>Sold qty {it.qty} · MRP {inr(it.mrp)}</small></div>
                <input
                  className="inp"
                  type="number"
                  min={0}
                  max={it.qty}
                  style={{ width: 70 }}
                  value={returnQtys[idx] || 0}
                  onChange={(e) => setReturnQtys({ ...returnQtys, [idx]: Math.min(it.qty, Math.max(0, Number(e.target.value) || 0)) })}
                />
              </div>
            ))}
            <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14, gap: 8 }}>
              <button type="button" className="btn btn-o" onClick={() => setReturnModalSale(null)}>Cancel</button>
              <button
                type="button"
                className="btn btn-p"
                onClick={() => {
                  const chosen = returnModalSale.items
                    .map((it, i) => ({ it, q: returnQtys[i] || 0 }))
                    .filter((x) => x.q > 0);
                  if (chosen.length === 0) return showToast('Enter a quantity to return');
                  const amt = chosen.reduce((a, x) => a + x.it.mrp * x.q, 0);
                  setReturns((p) => [{ no: `RET-${2042 + p.length}`, inv: returnModalSale.no, date: new Date(), cname: returnModalSale.cname, items: chosen.map((x) => ({ name: x.it.name, qty: x.q })), amt: Math.round(amt), mode: 'Cash', reason: 'Returned' }, ...p]);
                  setBatches((prev) =>
                    prev.map((b) => {
                      const hit = chosen.find((x) => x.it.batch === b.id);
                      return hit ? { ...b, stock: b.stock + hit.q } : b;
                    }),
                  );
                  setReturnModalSale(null);
                  setTab('returns');
                  showToast('Return processed & restocked');
                }}
              >
                Process return
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Patient Modal */}
      {addPatientOpen && (
        <div className="sd-mbg" onClick={() => setAddPatientOpen(false)}>
          <div className="sd-modal" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
              <h3 style={{ fontSize: 17, fontWeight: 800, color: 'var(--fg)' }}>Add Patient Record</h3>
              <button type="button" className="icon-btn" onClick={() => setAddPatientOpen(false)}><X size={16} /></button>
            </div>
            <div className="fg-2">
              <div className="fld" style={{ gridColumn: '1 / -1' }}><label>Full name</label><input className="inp" value={newPat.name} onChange={(e) => setNewPat({ ...newPat, name: e.target.value })} /></div>
              <div className="fld"><label>Mobile</label><input className="inp" value={newPat.mob} onChange={(e) => setNewPat({ ...newPat, mob: e.target.value })} /></div>
              <div className="fld"><label>Age</label><input className="inp" type="number" value={newPat.age} onChange={(e) => setNewPat({ ...newPat, age: e.target.value })} /></div>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14, gap: 8 }}>
              <button type="button" className="btn btn-o" onClick={() => setAddPatientOpen(false)}>Cancel</button>
              <button
                type="button"
                className="btn btn-p"
                onClick={() => {
                  if (!newPat.name.trim()) return showToast('Enter patient name');
                  setPatients((p) => [{ id: `p${p.length + 1}`, name: newPat.name.trim(), mob: newPat.mob || '90000 00000', age: Number(newPat.age) || 30, g: newPat.g, doc: newPat.doc, last: 0, refill: 30, meds: [], status: 'Active', due: 0 }, ...p]);
                  setAddPatientOpen(false);
                  setNewPat({ name: '', mob: '', age: '35', g: 'M', doc: 'Dr. Amit Verma' });
                  showToast('Patient added');
                }}
              >
                Save patient
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMsg && <div className="sd-toast">{toastMsg}</div>}
    </div>
  );
}
