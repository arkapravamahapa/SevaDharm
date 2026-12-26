import React, { useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalIcon,
  Check,
  Clock,
  Eye,
  FileText,
  LogOut,
  Menu,
  Moon,
  Send,
  Sun,
  X,
} from 'lucide-react';
import '../styles/doctor-portal.css';

interface DoctorDashboardProps {
  currentUser?: any;
  onLogout?: () => void;
  onNavigateHome?: () => void;
  onNavigatePatient?: () => void;
}

type DocTab = 'dash' | 'requests' | 'calendar' | 'appts' | 'reports' | 'chambers' | 'profile';
type ReportStatus = 'requested' | 'uploaded' | 'reviewed';

interface ChamberRequest {
  id: string;
  ph: string;
  addr: string;
  owner: string;
  phMob: string;
  reg: string;
  days: string[];
  t1: string;
  t2: string;
  slot: number;
  fee: number;
  mode: 'In-pharmacy chamber' | 'Video';
  months: number;
  status: 'pending' | 'approved' | 'declined' | 'ended';
  approvedMonths?: number;
  kind: 'new' | 'renewal';
  atLabel: string;
  validFrom?: string;
  validUntil?: string;
  daysLeft?: number;
  note?: string;
  declineReason?: string;
}

interface AppointmentItem {
  id: string;
  reqId: string;
  dateOffset: number; // 0 = today
  dateLabel: string;
  time: string;
  patientName: string;
  age: number;
  gender: 'M' | 'F';
  visitType: 'New' | 'Follow-up';
  reason: string;
  via: string;
  chamber: string;
  status: 'Booked' | 'Completed' | 'No-show';
  reportStatus?: ReportStatus;
  reportItems?: string[];
  reportNote?: string;
}

const ASSETS = '/portal-assets/SevaDharam-images';

const CH_COLORS: Record<string, string> = {
  'ABC Medical Store': '#E0510F',
  'Green Cross Pharmacy': '#2A9615',
  'Care & Cure Medicos': '#7B4FB8',
  'Lifeline Pharmacy': '#1F6FB2',
  'SevaDharam Video Consult': '#B7791F',
};

const AV_GRADS = [
  'linear-gradient(135deg,#2A9615,#5BBF3E)',
  'linear-gradient(135deg,#B7791F,#E0A43A)',
  'linear-gradient(135deg,#E11D48,#FB7185)',
  'linear-gradient(135deg,#1F6FB2,#59B4F0)',
  'linear-gradient(135deg,#7B4FB8,#B592F0)',
];

function chColor(ph: string): string {
  return CH_COLORS[ph] || '#E0510F';
}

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
  const sum = [...name].reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return AV_GRADS[sum % AV_GRADS.length];
}

function to12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const ap = h >= 12 ? 'PM' : 'AM';
  const hr = h % 12 || 12;
  return `${hr}:${mStr} ${ap}`;
}

function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function addMonthsLabel(base: Date, months: number): string {
  const d = new Date(base);
  d.setMonth(d.getMonth() + months);
  return formatDate(d);
}

function Disc({ src, delay = '0s', alt = '' }: { src: string; delay?: string; alt?: string }) {
  return (
    <span className="g3" style={{ animationDelay: delay }}>
      <img className="i3d" src={src} alt={alt} />
      <i className="gl3" />
    </span>
  );
}

const INITIAL_REQUESTS: ChamberRequest[] = [
  {
    id: 'REQ-ABC-1',
    ph: 'ABC Medical Store',
    addr: 'DN-12, Sector V, Salt Lake, Kolkata',
    owner: 'Anil Banerjee',
    phMob: '+91 98765 43210',
    reg: 'WB/KOL/20B-1123',
    days: ['Mon', 'Thu'],
    t1: '11:00',
    t2: '16:00',
    slot: 15,
    fee: 800,
    mode: 'In-pharmacy chamber',
    months: 6,
    status: 'pending',
    kind: 'new',
    atLabel: '2 h ago',
    note: 'We have a private consultation room with an ECG machine. Many of our regular customers are heart patients.',
  },
  {
    id: 'REQ-GC-1',
    ph: 'Green Cross Pharmacy',
    addr: 'VIP Road, Baguiati, Kolkata',
    owner: 'Ritu Saha',
    phMob: '+91 98301 22410',
    reg: 'WB/NKP/20B-3381',
    days: ['Wed'],
    t1: '10:00',
    t2: '13:00',
    slot: 15,
    fee: 700,
    mode: 'In-pharmacy chamber',
    months: 3,
    status: 'pending',
    kind: 'new',
    atLabel: '25 Dec 2026',
  },
  {
    id: 'REQ-CC-2',
    ph: 'Care & Cure Medicos',
    addr: 'Nagerbazar, Dum Dum, Kolkata',
    owner: 'Tapas Roy',
    phMob: '+91 98300 44004',
    reg: 'WB/NKP/20B-2207',
    days: ['Sat'],
    t1: '10:00',
    t2: '13:00',
    slot: 20,
    fee: 800,
    mode: 'In-pharmacy chamber',
    months: 6,
    status: 'pending',
    kind: 'renewal',
    atLabel: '24 Dec 2026',
    note: 'Your current approval ends soon. Patients keep asking for your Saturday slots.',
  },
  {
    id: 'REQ-LF-1',
    ph: 'Lifeline Pharmacy',
    addr: 'Action Area I, New Town, Kolkata',
    owner: 'Subrata Paul',
    phMob: '+91 98300 11001',
    reg: 'WB/NKP/20B-1907',
    days: ['Tue', 'Fri'],
    t1: '17:00',
    t2: '20:00',
    slot: 15,
    fee: 900,
    mode: 'In-pharmacy chamber',
    months: 6,
    approvedMonths: 3,
    status: 'approved',
    kind: 'new',
    atLabel: '16 Nov 2026',
    validFrom: '18 Nov 2026',
    validUntil: '18 Feb 2027',
    daysLeft: 54,
  },
  {
    id: 'REQ-CC-1',
    ph: 'Care & Cure Medicos',
    addr: 'Nagerbazar, Dum Dum, Kolkata',
    owner: 'Tapas Roy',
    phMob: '+91 98300 44004',
    reg: 'WB/NKP/20B-2207',
    days: ['Sat'],
    t1: '10:00',
    t2: '13:00',
    slot: 20,
    fee: 800,
    mode: 'In-pharmacy chamber',
    months: 6,
    approvedMonths: 6,
    status: 'approved',
    kind: 'new',
    atLabel: '07 Jul 2026',
    validFrom: '09 Jul 2026',
    validUntil: '07 Jan 2027',
    daysLeft: 12,
  },
  {
    id: 'REQ-SV-1',
    ph: 'SevaDharam Video Consult',
    addr: 'Online · SevaDharam patient app',
    owner: 'SevaDharam',
    phMob: '—',
    reg: '—',
    days: ['Wed'],
    t1: '19:00',
    t2: '21:00',
    slot: 15,
    fee: 600,
    mode: 'Video',
    months: 6,
    approvedMonths: 6,
    status: 'approved',
    kind: 'new',
    atLabel: '25 Nov 2026',
    validFrom: '26 Nov 2026',
    validUntil: '26 May 2027',
    daysLeft: 151,
  },
];

const INITIAL_APPTS: AppointmentItem[] = [
  {
    id: 'BK1',
    reqId: 'REQ-CC-1',
    dateOffset: 0,
    dateLabel: '26 Dec 2026',
    time: '10:00 AM',
    patientName: 'Priyanka Saha',
    age: 60,
    gender: 'F',
    visitType: 'Follow-up',
    reason: 'Post-angioplasty review',
    via: 'Care & Cure Medicos',
    chamber: 'Care & Cure Medicos',
    status: 'Booked',
    reportStatus: 'uploaded',
    reportItems: ['Previous prescriptions', 'ECG'],
  },
  {
    id: 'BK2',
    reqId: 'REQ-CC-1',
    dateOffset: 0,
    dateLabel: '26 Dec 2026',
    time: '10:20 AM',
    patientName: 'Vikram Mondal',
    age: 51,
    gender: 'M',
    visitType: 'New',
    reason: 'Breathless on walking',
    via: 'Care & Cure Medicos',
    chamber: 'Care & Cure Medicos',
    status: 'Booked',
  },
  {
    id: 'BK3',
    reqId: 'REQ-CC-1',
    dateOffset: 0,
    dateLabel: '26 Dec 2026',
    time: '10:40 AM',
    patientName: 'Arun Mondal',
    age: 61,
    gender: 'M',
    visitType: 'Follow-up',
    reason: 'Breathless on walking',
    via: 'Care & Cure Medicos',
    chamber: 'Care & Cure Medicos',
    status: 'Booked',
  },
  {
    id: 'BK4',
    reqId: 'REQ-CC-1',
    dateOffset: 0,
    dateLabel: '26 Dec 2026',
    time: '11:00 AM',
    patientName: 'Sourav Ghosh',
    age: 53,
    gender: 'M',
    visitType: 'Follow-up',
    reason: 'Cholesterol follow-up',
    via: 'Care & Cure Medicos',
    chamber: 'Care & Cure Medicos',
    status: 'Booked',
  },
  {
    id: 'BK5',
    reqId: 'REQ-CC-1',
    dateOffset: 0,
    dateLabel: '26 Dec 2026',
    time: '12:00 PM',
    patientName: 'Debashis Banerjee',
    age: 58,
    gender: 'M',
    visitType: 'Follow-up',
    reason: 'Abnormal ECG review',
    via: 'Care & Cure Medicos',
    chamber: 'Care & Cure Medicos',
    status: 'Booked',
    reportStatus: 'uploaded',
    reportItems: ['Previous prescriptions', 'ECG'],
  },
  {
    id: 'BK6',
    reqId: 'REQ-CC-1',
    dateOffset: 0,
    dateLabel: '26 Dec 2026',
    time: '12:20 PM',
    patientName: 'Gopal Biswas',
    age: 64,
    gender: 'M',
    visitType: 'New',
    reason: 'BP follow-up',
    via: 'Care & Cure Medicos',
    chamber: 'Care & Cure Medicos',
    status: 'Booked',
    reportStatus: 'uploaded',
    reportItems: ['HbA1c / blood sugar', 'Kidney function test'],
  },
  {
    id: 'BK7',
    reqId: 'REQ-LF-1',
    dateOffset: 3,
    dateLabel: '29 Dec 2026',
    time: '5:30 PM',
    patientName: 'Subhash Ghosh',
    age: 56,
    gender: 'M',
    visitType: 'Follow-up',
    reason: 'Chest pain on exertion',
    via: 'Lifeline Pharmacy',
    chamber: 'Lifeline Pharmacy',
    status: 'Booked',
    reportStatus: 'uploaded',
    reportItems: ['Previous prescriptions', 'ECG'],
  },
  {
    id: 'BK8',
    reqId: 'REQ-SV-1',
    dateOffset: 4,
    dateLabel: '30 Dec 2026',
    time: '7:15 PM',
    patientName: 'Moumita Sen',
    age: 42,
    gender: 'F',
    visitType: 'New',
    reason: 'Palpitations',
    via: 'SevaDharam app',
    chamber: 'SevaDharam Video Consult',
    status: 'Booked',
    reportStatus: 'requested',
    reportItems: ['ECG', 'Lipid profile'],
  },
];

const REPORT_OPTIONS = [
  'Previous prescriptions',
  'ECG',
  'Lipid profile',
  'Echo report',
  'HbA1c / blood sugar',
  'Kidney function test',
  'Chest X-ray',
  'Discharge summary',
];

export default function DoctorDashboard({ currentUser, onLogout }: DoctorDashboardProps) {
  const [tab, setTab] = useState<DocTab>('dash');
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const attr = document.documentElement.getAttribute('data-theme');
    return attr === 'dark' ? 'dark' : 'dark';
  });

  // Sync dark mode on mount so it matches the screenshot by default if unset
  React.useEffect(() => {
    if (!document.documentElement.getAttribute('data-theme')) {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
  };

  const [requests, setRequests] = useState<ChamberRequest[]>(INITIAL_REQUESTS);
  const [reqMonths, setReqMonths] = useState<Record<string, number>>({});
  const [appts, setAppts] = useState<AppointmentItem[]>(INITIAL_APPTS);
  const [aptFilter, setAptFilter] = useState<'today' | 'up' | 'past'>('today');
  const [chamberFilter, setChamberFilter] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [reportModalId, setReportModalId] = useState<string | null>(null);
  const [askModalId, setAskModalId] = useState<string | null>(null);
  const [askSelection, setAskSelection] = useState<string[]>(['Previous prescriptions', 'ECG']);
  const [reviewNote, setReviewNote] = useState('');

  const [profile, setProfile] = useState({
    name: currentUser?.name || 'Dr. Aarav Sharma',
    spec: currentUser?.specialty || 'Cardiologist',
    qual: currentUser?.qualification || 'MBBS, MD (Medicine), DM (Cardiology)',
    reg: 'WBMC 64218',
    mob: currentUser?.mobile || '98765 43211',
    email: currentUser?.email || 'doctor@sevadharm.demo',
    fee: String(currentUser?.fee || 800),
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2600);
  };

  const pendingReqs = useMemo(() => requests.filter((r) => r.status === 'pending'), [requests]);
  const activeChambers = useMemo(() => requests.filter((r) => r.status === 'approved'), [requests]);
  const endingSoon = useMemo(
    () => activeChambers.filter((c) => (c.daysLeft ?? 99) <= 30),
    [activeChambers]
  );
  const todayAppts = useMemo(
    () => appts.filter((a) => a.dateOffset === 0 && a.status === 'Booked'),
    [appts]
  );
  const reportsToReview = useMemo(
    () => appts.filter((a) => a.reportStatus === 'uploaded'),
    [appts]
  );

  const todayDate = useMemo(() => new Date(), []);
  const greeting =
    todayDate.getHours() < 12
      ? 'Good morning'
      : todayDate.getHours() < 17
        ? 'Good afternoon'
        : 'Good evening';

  const handleApprove = (id: string) => {
    const req = requests.find((r) => r.id === id);
    if (!req) return;
    const months = reqMonths[id] || req.months || 6;
    setRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'approved',
              approvedMonths: months,
              validFrom: formatDate(todayDate),
              validUntil: addMonthsLabel(todayDate, months),
              daysLeft: months * 30,
            }
          : r
      )
    );
    showToast(`${req.ph} approved for ${months} month${months > 1 ? 's' : ''}`);
  };

  const handleDecline = (id: string) => {
    const req = requests.find((r) => r.id === id);
    if (!req) return;
    setRequests((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status: 'declined', declineReason: 'Schedule conflict' } : r
      )
    );
    showToast(`Declined request from ${req.ph}`);
  };

  const handleEndChamber = (id: string) => {
    const req = requests.find((r) => r.id === id);
    if (!req) return;
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'ended' } : r)));
    showToast(`Approval ended for ${req.ph}`);
  };

  const handleSendReportRequest = () => {
    if (!askModalId || askSelection.length === 0) return;
    setAppts((prev) =>
      prev.map((a) =>
        a.id === askModalId
          ? { ...a, reportStatus: 'requested', reportItems: [...askSelection] }
          : a
      )
    );
    setAskModalId(null);
    showToast('Report request sent to patient and pharmacy');
  };

  const handleMarkReviewed = () => {
    if (!reportModalId) return;
    setAppts((prev) =>
      prev.map((a) =>
        a.id === reportModalId ? { ...a, reportStatus: 'reviewed', reportNote: reviewNote } : a
      )
    );
    setReportModalId(null);
    setReviewNote('');
    showToast('Reports marked as reviewed');
  };

  const navGroups: { title: string; items: { id: DocTab; label: string; icon: string; badge?: number; amber?: boolean }[] }[] = [
    {
      title: 'OVERVIEW',
      items: [{ id: 'dash', label: 'Dashboard', icon: `${ASSETS}/icons-new/grid.png` }],
    },
    {
      title: 'PRACTICE',
      items: [
        { id: 'requests', label: 'Approval requests', icon: `${ASSETS}/icons-new/alarm.png`, badge: pendingReqs.length },
        { id: 'calendar', label: 'My calendar', icon: `${ASSETS}/icons-new/calendar.png` },
        { id: 'appts', label: 'Appointments', icon: `${ASSETS}/icons-new/users.png` },
        { id: 'reports', label: 'Patient reports', icon: `${ASSETS}/icons-original/3d_report.png`, badge: reportsToReview.length, amber: true },
      ],
    },
    {
      title: 'ACCOUNT',
      items: [
        { id: 'chambers', label: 'My chambers', icon: `${ASSETS}/icons-new/store.png` },
        { id: 'profile', label: 'Profile', icon: `${ASSETS}/icons-original/icon_3d_doctor.png` },
      ],
    },
  ];

  const renderRequestCard = (r: ChamberRequest) => {
    const m = reqMonths[r.id] || r.months || 6;
    const perDay = Math.floor((toMin(r.t2) - toMin(r.t1)) / r.slot);
    return (
      <div key={r.id} className={`rq ${r.kind === 'renewal' ? 'renew' : ''}`}>
        <div className="rq-h">
          <span className="r3">
            <Disc src={r.mode === 'Video' ? `${ASSETS}/icons-new/video.png` : `${ASSETS}/icons-new/store.png`} alt={r.ph} />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b style={{ fontSize: 16, display: 'block', color: 'var(--fg)' }}>{r.ph}</b>
            <small style={{ color: 'var(--muted)', fontSize: 12 }}>{r.addr}</small>
          </div>
          <div style={{ textAlign: 'right', flex: 'none' }}>
            <span className={`chip ${r.kind === 'renewal' ? 'info' : 'br'}`}>
              {r.kind === 'renewal' ? 'Renewal request' : 'New chamber request'}
            </span>
            <small style={{ display: 'block', marginTop: 4, color: 'var(--faint)', fontSize: 11 }}>
              {r.atLabel}
            </small>
          </div>
        </div>

        <div className="rq-b">
          <div className="sched">
            {r.days.map((d) => (
              <span key={d} className="day">
                {d}
              </span>
            ))}
            <span>
              <Clock size={13} />
              {to12h(r.t1)} – {to12h(r.t2)}
            </span>
            <span>
              {r.slot}-min slots · {perDay} per day
            </span>
            <span>Fee ₹{r.fee}</span>
            <span>{r.mode}</span>
          </div>

          <div className="kv">
            <span>Pharmacy owner</span>
            <b>
              {r.owner} · {r.phMob}
            </b>
            <span>Drug licence / reg.</span>
            <b>{r.reg}</b>
          </div>

          {r.note && <div className="rq-note">“{r.note}”</div>}

          <div className="rq-dur">
            <div>
              <b style={{ fontSize: 13, display: 'block', color: 'var(--fg)' }}>
                They asked for {r.months} month{r.months > 1 ? 's' : ''}. Approve for
              </b>
              <small style={{ color: 'var(--muted)', fontSize: 12 }}>
                Valid {formatDate(todayDate)} to <b style={{ color: 'var(--fg)' }}>{addMonthsLabel(todayDate, m)}</b>
              </small>
            </div>
            <div className="seg">
              {[1, 3, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={m === n ? 'on' : ''}
                  onClick={() => setReqMonths((p) => ({ ...p, [r.id]: n }))}
                >
                  {n} month{n > 1 ? 's' : ''}
                </button>
              ))}
            </div>
          </div>

          <div className="rq-f">
            <button type="button" className="btn btn-x" onClick={() => handleDecline(r.id)}>
              Decline
            </button>
            <button type="button" className="btn btn-ok" onClick={() => handleApprove(r.id)}>
              <Check size={15} />
              Approve for {m} month{m > 1 ? 's' : ''}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const activeReportAppt = appts.find((a) => a.id === reportModalId) || null;
  const activeAskAppt = appts.find((a) => a.id === askModalId) || null;

  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hours = Array.from({ length: 13 }, (_, i) => 9 + i); // 9 AM - 9 PM

  const filteredAppts = appts.filter((a) => {
    const matchTab =
      aptFilter === 'today' ? a.dateOffset === 0 : aptFilter === 'up' ? a.dateOffset > 0 : a.dateOffset < 0;
    const matchCh = !chamberFilter || a.reqId === chamberFilter;
    return matchTab && matchCh;
  });

  return (
    <div className="sd-doc">
      {toastMsg && (
        <div className="toast-box">
          <Check size={15} style={{ color: '#58C443' }} />
          <span>{toastMsg}</span>
        </div>
      )}

      <div className="shell">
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
              <div className="bsub">DOCTOR'S PLATFORM</div>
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
                    <span>{item.label}</span>
                    {item.badge ? (
                      <span className={`cnt ${item.amber ? 'am' : ''}`}>{item.badge}</span>
                    ) : null}
                  </button>
                ))}
              </div>
            ))}
          </nav>

          <div className="side-foot">
            <button
              type="button"
              className={`side-prof ${tab === 'profile' ? 'on' : ''}`}
              onClick={() => {
                setTab('profile');
                setMenuOpen(false);
              }}
              aria-label="View doctor profile"
              title="View profile"
            >
              <div className="av" style={{ background: 'linear-gradient(135deg,#E0510F,#F08A3C)' }}>
                {initials(profile.name)}
              </div>
              <div className="who" style={{ minWidth: 0, flex: 1 }}>
                <b style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {profile.name}
                </b>
                <span>{profile.spec}</span>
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
            <button
              type="button"
              className="menu-btn"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <div className="dt-t">Doctor's Platform</div>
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
                onClick={() => setTab('requests')}
                aria-label="Approval requests"
              >
                <Bell size={17} />
                {pendingReqs.length > 0 && <span className="dot">{pendingReqs.length}</span>}
              </button>
              <span className="live">Verified</span>
            </div>
          </header>

          <main className="content">
            {/* ===== DASHBOARD TAB ===== */}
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
                    <Disc src={`${ASSETS}/icons-original/icon_3d_doctor.png`} alt="Doctor" />
                  </span>
                  <div>
                    <h2>
                      {greeting}, {profile.name}
                    </h2>
                    <p>
                      {formatDate(todayDate)} · {profile.spec} · {activeChambers.length} active chambers
                    </p>
                  </div>
                  <div style={{ marginLeft: 'auto' }}>
                    <button type="button" className="btn btn-hero" onClick={() => setTab('calendar')}>
                      <CalIcon size={16} />
                      Open calendar
                    </button>
                  </div>
                </div>

                {pendingReqs.length > 0 && (
                  <div className="panel highlight" style={{ marginBottom: 16 }}>
                    <div className="panel-h">
                      <h3>
                        <span className="p3">
                          <Disc src={`${ASSETS}/icons-new/alarm.png`} alt="Approval" />
                        </span>
                        <span>Needs your approval</span>
                        <span className="chip br">{pendingReqs.length}</span>
                      </h3>
                      <button type="button" className="link" onClick={() => setTab('requests')}>
                        All requests →
                      </button>
                    </div>
                    <div className="g g2">{pendingReqs.slice(0, 2).map(renderRequestCard)}</div>
                  </div>
                )}

                <div className="stats">
                  <div className="stat" style={{ '--accent': 'var(--brand-tint)' } as React.CSSProperties}>
                    <span className="s3">
                      <Disc src={`${ASSETS}/icons-new/users.png`} delay="-0.2s" alt="Patients" />
                    </span>
                    <span className="l">Today's patients</span>
                    <span className="v">{todayAppts.length}</span>
                    <span className="d">Care</span>
                  </div>
                  <div className="stat" style={{ '--accent': 'var(--info-tint)' } as React.CSSProperties}>
                    <span className="s3">
                      <Disc src={`${ASSETS}/icons-new/calendar.png`} delay="-0.6s" alt="Next 7 days" />
                    </span>
                    <span className="l">Next 7 days</span>
                    <span className="v">22</span>
                    <span className="d">booked consultations</span>
                  </div>
                  <div className="stat" style={{ '--accent': 'var(--plum-tint)' } as React.CSSProperties}>
                    <span className="s3">
                      <Disc src={`${ASSETS}/icons-original/3d_report.png`} delay="-1s" alt="Reports" />
                    </span>
                    <span className="l">Reports to review</span>
                    <span className="v">{reportsToReview.length}</span>
                    <span className="d">uploaded before visits</span>
                  </div>
                  <div className="stat" style={{ '--accent': 'var(--leaf-tint)' } as React.CSSProperties}>
                    <span className="s3">
                      <Disc src={`${ASSETS}/icons-new/store.png`} delay="-1.4s" alt="Chambers" />
                    </span>
                    <span className="l">Active chambers</span>
                    <span className="v">{activeChambers.length}</span>
                    <span className="d">
                      {endingSoon.length ? `${endingSoon.length} ending within 30 days` : 'All valid'}
                    </span>
                  </div>
                </div>

                <div className="g g-main">
                  <div className="panel">
                    <div className="panel-h">
                      <h3>
                        <span className="p3">
                          <Disc src={`${ASSETS}/icons-new/users.png`} alt="Consultations" />
                        </span>
                        <span>Today's consultations</span>
                      </h3>
                      <button type="button" className="link" onClick={() => setTab('appts')}>
                        All appointments →
                      </button>
                    </div>
                    {todayAppts.map((b) => (
                      <div key={b.id} className="ag-slot">
                        <b>{b.time}</b>
                        <div className="ag-p">
                          <div className="who-cell">
                            <span className="av" style={{ background: avGrad(b.patientName) }}>
                              {initials(b.patientName)}
                            </span>
                            <div>
                              <b>{b.patientName}</b>
                              <small>
                                {b.age} / {b.gender} · {b.visitType} · {b.reason}
                              </small>
                            </div>
                          </div>
                          <div className="row" style={{ gap: 6 }}>
                            <span className="chip mut">Booked via {b.via}</span>
                            <span
                              className="chip"
                              style={{
                                background: `color-mix(in srgb, ${chColor(b.chamber)} 18%, var(--surface))`,
                                color: 'var(--fg)',
                              }}
                            >
                              {b.chamber}
                            </span>
                            {b.reportStatus === 'uploaded' ? (
                              <span className="chip info dot">Reports uploaded</span>
                            ) : b.reportStatus === 'requested' ? (
                              <span className="chip warn dot">Reports asked</span>
                            ) : b.reportStatus === 'reviewed' ? (
                              <span className="chip ok dot">Reports reviewed</span>
                            ) : (
                              <span style={{ color: 'var(--faint)', fontSize: 12 }}>No reports asked</span>
                            )}
                          </div>
                          <div className="row" style={{ gap: 6 }}>
                            {b.reportStatus === 'uploaded' || b.reportStatus === 'reviewed' ? (
                              <button
                                type="button"
                                className="btn btn-p btn-sm"
                                onClick={() => {
                                  setReportModalId(b.id);
                                  setReviewNote(b.reportNote || '');
                                }}
                              >
                                <Eye size={13} />
                                View reports
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-g btn-sm"
                                onClick={() => {
                                  setAskModalId(b.id);
                                  setAskSelection(['Previous prescriptions', 'ECG']);
                                }}
                              >
                                <FileText size={13} />
                                Ask for reports
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="stack">
                    <div className="panel">
                      <div className="panel-h">
                        <h3>
                          <span className="p3">
                            <Disc src={`${ASSETS}/icons-original/3d_report.png`} alt="Reports" />
                          </span>
                          <span>Reports to review</span>
                        </h3>
                        <button type="button" className="link" onClick={() => setTab('reports')}>
                          All →
                        </button>
                      </div>
                      {reportsToReview.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          className="nrow"
                          onClick={() => {
                            setReportModalId(b.id);
                            setReviewNote(b.reportNote || '');
                          }}
                        >
                          <span className="n3">
                            <Disc src={`${ASSETS}/icons-original/3d_report.png`} alt="" />
                          </span>
                          <div>
                            <p>
                              <b>{b.patientName}</b> · {(b.reportItems || []).join(', ')}
                            </p>
                            <small>
                              {b.dateLabel} {b.time} · {b.chamber}
                            </small>
                          </div>
                        </button>
                      ))}
                      {reportsToReview.length === 0 && <div className="empty">Nothing waiting.</div>}
                    </div>

                    {endingSoon.length > 0 && (
                      <div className="panel">
                        <div className="panel-h">
                          <h3>
                            <span className="p3">
                              <Disc src={`${ASSETS}/icons-new/alarm.png`} alt="Ending soon" />
                            </span>
                            <span>Ending soon</span>
                          </h3>
                        </div>
                        {endingSoon.map((c) => (
                          <div
                            key={c.id}
                            className="row"
                            style={{
                              justifyContent: 'space-between',
                              padding: '7px 0',
                              flexWrap: 'nowrap',
                            }}
                          >
                            <div>
                              <b style={{ fontSize: 13, color: 'var(--fg)', display: 'block' }}>{c.ph}</b>
                              <small style={{ color: 'var(--faint)', fontSize: 11.5 }}>
                                {c.days.join(' & ')} · ends {c.validUntil}
                              </small>
                            </div>
                            <span className="chip warn">{c.daysLeft} days</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ===== APPROVAL REQUESTS TAB ===== */}
            {tab === 'requests' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">
                      Dashboard › <b>Approval requests</b>
                    </div>
                    <h1>Approval requests</h1>
                    <p>Pharmacies that want to list you. You choose how long each approval lasts: 1, 3 or 6 months.</p>
                  </div>
                </div>
                {pendingReqs.length > 0 ? (
                  <div className="g g2">{pendingReqs.map(renderRequestCard)}</div>
                ) : (
                  <div className="panel empty">All caught up. No pending approval requests.</div>
                )}

                <div className="panel" style={{ marginTop: 16 }}>
                  <div className="panel-h">
                    <h3>
                      <span className="p3">
                        <Disc src={`${ASSETS}/icons-new/book.png`} alt="History" />
                      </span>
                      <span>Decision history</span>
                    </h3>
                  </div>
                  <div className="tw">
                    <table className="t">
                      <thead>
                        <tr>
                          <th>Pharmacy</th>
                          <th>Schedule</th>
                          <th>Decision</th>
                          <th>Valid</th>
                        </tr>
                      </thead>
                      <tbody>
                        {requests
                          .filter((r) => r.status !== 'pending')
                          .map((r) => (
                            <tr key={r.id}>
                              <td>
                                <b>{r.ph}</b>
                                <small style={{ display: 'block', color: 'var(--muted)' }}>{r.addr}</small>
                              </td>
                              <td>
                                {r.days.join(' & ')} · {to12h(r.t1)} – {to12h(r.t2)}
                              </td>
                              <td>
                                {r.status === 'approved' ? (
                                  <span className="chip ok dot">Approved · {r.approvedMonths} mo</span>
                                ) : r.status === 'declined' ? (
                                  <span className="chip sos dot">Declined</span>
                                ) : (
                                  <span className="chip mut">Ended</span>
                                )}
                              </td>
                              <td>{r.validFrom ? `${r.validFrom} – ${r.validUntil}` : '—'}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ===== CALENDAR TAB ===== */}
            {tab === 'calendar' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">
                      Dashboard › <b>My calendar</b>
                    </div>
                    <h1>My calendar</h1>
                    <p>Which pharmacy chamber you sit in, on which day and time.</p>
                  </div>
                </div>
                <div className="legend3">
                  {requests
                    .filter((r) => r.status === 'approved' || r.status === 'pending')
                    .map((r) => (
                      <span key={r.id}>
                        <i style={{ background: chColor(r.ph) }} />
                        {r.ph}
                        {r.status === 'pending' ? ' (awaiting approval)' : ''}
                      </span>
                    ))}
                </div>
                <div className="wkw">
                  <div className="wk">
                    <div className="wk-h" />
                    {weekDays.map((d, i) => (
                      <div key={d} className={`wk-h ${i === 5 ? 'today' : ''}`}>
                        {d}
                        <b>{21 + i}</b>
                      </div>
                    ))}
                    <div>
                      {hours.map((h) => (
                        <div key={h} className="wk-hr">
                          {h > 12 ? `${h - 12} PM` : h === 12 ? '12 PM' : `${h} AM`}
                        </div>
                      ))}
                    </div>
                    {weekDays.map((d) => (
                      <div key={d} className="wk-col" style={{ height: hours.length * 48 }}>
                        {requests
                          .filter((r) => (r.status === 'approved' || r.status === 'pending') && r.days.includes(d))
                          .map((r) => {
                            const top = ((toMin(r.t1) - 9 * 60) / 60) * 48;
                            const height = ((toMin(r.t2) - toMin(r.t1)) / 60) * 48;
                            return (
                              <div
                                key={r.id}
                                className={`blk ${r.status === 'pending' ? 'pend' : ''}`}
                                style={{
                                  ['--c' as string]: chColor(r.ph),
                                  top,
                                  height: Math.max(height - 4, 34),
                                }}
                              >
                                <b>{r.ph}</b>
                                <small>
                                  {to12h(r.t1)} – {to12h(r.t2)}
                                </small>
                                {r.status === 'pending' && (
                                  <small style={{ color: 'var(--brand-ink)' }}>Pending approval</small>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ===== APPOINTMENTS TAB ===== */}
            {tab === 'appts' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">
                      Dashboard › <b>Appointments</b>
                    </div>
                    <h1>Appointments</h1>
                    <p>Every booking, the chamber it is in, and which pharmacy or app it came through.</p>
                  </div>
                  <div className="ph-act">
                    <div className="seg">
                      {([['today', 'Today'], ['up', 'Upcoming'], ['past', 'Past']] as const).map(([k, l]) => (
                        <button
                          key={k}
                          type="button"
                          className={aptFilter === k ? 'on' : ''}
                          onClick={() => setAptFilter(k)}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                    <select
                      className="inp"
                      style={{ width: 'auto', minWidth: 180 }}
                      value={chamberFilter}
                      onChange={(e) => setChamberFilter(e.target.value)}
                    >
                      <option value="">All chambers</option>
                      {activeChambers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.ph}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="panel">
                  <div className="tw">
                    <table className="t">
                      <thead>
                        <tr>
                          <th>Date & time</th>
                          <th>Patient</th>
                          <th>Chamber</th>
                          <th>Booked via</th>
                          <th>Visit</th>
                          <th>Reports</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {filteredAppts.map((b) => (
                          <tr key={b.id}>
                            <td>
                              <b>{b.dateLabel}</b>
                              <small style={{ display: 'block', color: 'var(--faint)' }}>{b.time}</small>
                            </td>
                            <td>
                              <div className="who-cell">
                                <span className="av" style={{ background: avGrad(b.patientName) }}>
                                  {initials(b.patientName)}
                                </span>
                                <div>
                                  <b>{b.patientName}</b>
                                  <small>
                                    {b.age} / {b.gender}
                                  </small>
                                </div>
                              </div>
                            </td>
                            <td>{b.chamber}</td>
                            <td>{b.via}</td>
                            <td>
                              {b.visitType}
                              <small style={{ display: 'block', color: 'var(--faint)' }}>{b.reason}</small>
                            </td>
                            <td>
                              {b.reportStatus === 'uploaded' ? (
                                <span className="chip info dot">Uploaded</span>
                              ) : b.reportStatus === 'requested' ? (
                                <span className="chip warn dot">Requested</span>
                              ) : b.reportStatus === 'reviewed' ? (
                                <span className="chip ok dot">Reviewed</span>
                              ) : (
                                <span style={{ color: 'var(--faint)', fontSize: 12 }}>—</span>
                              )}
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              {b.reportStatus === 'uploaded' || b.reportStatus === 'reviewed' ? (
                                <button
                                  type="button"
                                  className="btn btn-p btn-sm"
                                  onClick={() => setReportModalId(b.id)}
                                >
                                  View
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-g btn-sm"
                                  onClick={() => setAskModalId(b.id)}
                                >
                                  Ask reports
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                        {filteredAppts.length === 0 && (
                          <tr>
                            <td colSpan={7} className="empty">
                              No appointments here.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ===== PATIENT REPORTS TAB ===== */}
            {tab === 'reports' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">
                      Dashboard › <b>Patient reports</b>
                    </div>
                    <h1>Patient reports</h1>
                    <p>Reports you asked patients for before their consultation.</p>
                  </div>
                </div>
                <div className="tri">
                  {(
                    [
                      ['requested', 'Waiting for upload', 'var(--amber)'],
                      ['uploaded', 'Ready to review', 'var(--info)'],
                      ['reviewed', 'Reviewed', 'var(--leaf)'],
                    ] as const
                  ).map(([status, label, color]) => {
                    const list = appts.filter((a) => a.reportStatus === status);
                    return (
                      <div key={status} className="tri-col">
                        <div className="tri-h">
                          <span>
                            <i style={{ background: color }} />
                            {label}
                          </span>
                          <span className="chip mut">{list.length}</span>
                        </div>
                        {list.map((b) => (
                          <div
                            key={b.id}
                            className="tri-card"
                            style={{ ['--c' as string]: color }}
                          >
                            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                              <b>{b.patientName}</b>
                              <small style={{ color: 'var(--faint)' }}>{b.time}</small>
                            </div>
                            <small style={{ color: 'var(--muted)' }}>{b.chamber}</small>
                            <div className="vit">
                              {(b.reportItems || []).map((it) => (
                                <span key={it}>{it}</span>
                              ))}
                            </div>
                            {status !== 'requested' ? (
                              <button
                                type="button"
                                className="btn btn-p btn-sm"
                                onClick={() => setReportModalId(b.id)}
                              >
                                <Eye size={13} />
                                {status === 'reviewed' ? 'Open' : 'Review'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-o btn-sm"
                                onClick={() => showToast(`Reminder sent to ${b.patientName}`)}
                              >
                                Remind patient
                              </button>
                            )}
                          </div>
                        ))}
                        {list.length === 0 && <div className="empty">None</div>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ===== MY CHAMBERS TAB ===== */}
            {tab === 'chambers' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">
                      Dashboard › <b>My chambers</b>
                    </div>
                    <h1>My chambers</h1>
                    <p>Pharmacies you are approved at and how long each approval lasts.</p>
                  </div>
                </div>
                <div className="chs">
                  {activeChambers.map((c) => (
                    <div
                      key={c.id}
                      className="ch"
                      style={{ ['--c' as string]: chColor(c.ph) }}
                    >
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <span style={{ width: 48, height: 48, flex: 'none' }}>
                          <Disc
                            src={c.mode === 'Video' ? `${ASSETS}/icons-new/video.png` : `${ASSETS}/icons-new/store.png`}
                            alt={c.ph}
                          />
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <b style={{ fontSize: 15, display: 'block', color: 'var(--fg)' }}>{c.ph}</b>
                          <small style={{ color: 'var(--muted)' }}>{c.addr}</small>
                        </div>
                        <span className={`chip ${(c.daysLeft ?? 99) <= 30 ? 'warn' : 'ok'} dot`}>
                          {c.daysLeft} days left
                        </span>
                      </div>
                      <div className="sched">
                        {c.days.map((d) => (
                          <span key={d} className="day">
                            {d}
                          </span>
                        ))}
                        <span>
                          {to12h(c.t1)} – {to12h(c.t2)}
                        </span>
                        <span>{c.slot} min</span>
                        <span>₹{c.fee}</span>
                      </div>
                      <div>
                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={{
                              width: `${Math.min(100, Math.max(12, 100 - ((c.daysLeft ?? 90) / 180) * 100))}%`,
                            }}
                          />
                        </div>
                        <small style={{ color: 'var(--faint)', display: 'block', marginTop: 4 }}>
                          Valid {c.validFrom} to {c.validUntil}
                        </small>
                      </div>
                      <div className="row">
                        <button type="button" className="btn btn-o btn-sm" onClick={() => setTab('calendar')}>
                          <CalIcon size={13} />
                          See in calendar
                        </button>
                        <button
                          type="button"
                          className="btn btn-x btn-sm"
                          onClick={() => handleEndChamber(c.id)}
                        >
                          End approval
                        </button>
                      </div>
                    </div>
                  ))}
                  {activeChambers.length === 0 && (
                    <div className="panel empty">No active chambers yet.</div>
                  )}
                </div>
              </div>
            )}

            {/* ===== PROFILE TAB ===== */}
            {tab === 'profile' && (
              <div className="page">
                <div className="ph">
                  <div>
                    <div className="crumb">
                      Dashboard › <b>Profile</b>
                    </div>
                    <h1>Profile</h1>
                    <p>How pharmacies and patients see you on SevaDharam.</p>
                  </div>
                </div>
                <div className="g g2">
                  <div className="panel">
                    <div className="row" style={{ marginBottom: 18 }}>
                      <div
                        className="av"
                        style={{
                          width: 64,
                          height: 64,
                          fontSize: 22,
                          borderRadius: 18,
                          background: 'linear-gradient(135deg,#E0510F,#F08A3C)',
                        }}
                      >
                        {initials(profile.name)}
                      </div>
                      <div>
                        <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--fg)' }}>{profile.name}</h2>
                        <small style={{ color: 'var(--muted)' }}>{profile.qual}</small>
                        <div className="row" style={{ marginTop: 6, gap: 6 }}>
                          <span className="chip br">{profile.spec}</span>
                          <span className="chip ok dot">Verified · {profile.reg}</span>
                        </div>
                      </div>
                    </div>

                    <div className="fg-2">
                      <div className="fld">
                        <label>Full name</label>
                        <input
                          className="inp"
                          value={profile.name}
                          onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                        />
                      </div>
                      <div className="fld">
                        <label>Specialty</label>
                        <input
                          className="inp"
                          value={profile.spec}
                          onChange={(e) => setProfile({ ...profile, spec: e.target.value })}
                        />
                      </div>
                      <div className="fld">
                        <label>Qualifications</label>
                        <input
                          className="inp"
                          value={profile.qual}
                          onChange={(e) => setProfile({ ...profile, qual: e.target.value })}
                        />
                      </div>
                      <div className="fld">
                        <label>Medical council reg. no.</label>
                        <input
                          className="inp"
                          value={profile.reg}
                          onChange={(e) => setProfile({ ...profile, reg: e.target.value })}
                        />
                      </div>
                      <div className="fld">
                        <label>Mobile</label>
                        <input
                          className="inp"
                          value={profile.mob}
                          onChange={(e) => setProfile({ ...profile, mob: e.target.value })}
                        />
                      </div>
                      <div className="fld">
                        <label>Default fee (₹)</label>
                        <input
                          className="inp"
                          value={profile.fee}
                          onChange={(e) => setProfile({ ...profile, fee: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="fld" style={{ marginTop: 12 }}>
                      <label>Email</label>
                      <input
                        className="inp"
                        value={profile.email}
                        onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                      <button
                        type="button"
                        className="btn btn-p"
                        onClick={() => showToast('Profile saved')}
                      >
                        Save profile
                      </button>
                    </div>
                  </div>

                  <div className="panel">
                    <div className="panel-h">
                      <h3>
                        <span className="p3">
                          <Disc src={`${ASSETS}/icons-new/alarm.png`} alt="Notifications" />
                        </span>
                        <span>Notifications</span>
                      </h3>
                    </div>
                    <div className="stack" style={{ gap: 12 }}>
                      {[
                        'New approval requests · Email + app',
                        'New bookings · app',
                        'Reports uploaded by patients · app',
                        'Daily schedule summary at 8 AM',
                      ].map((label) => (
                        <label key={label} className="row" style={{ gap: 10, fontSize: 13, fontWeight: 600 }}>
                          <input type="checkbox" defaultChecked />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Report Viewer Modal */}
      {activeReportAppt && (
        <div className="mwrap" onClick={() => setReportModalId(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="m-h">
              <h3>Reports · {activeReportAppt.patientName}</h3>
              <button
                type="button"
                className="icon-btn"
                style={{ marginLeft: 'auto', width: 32, height: 32 }}
                onClick={() => setReportModalId(null)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="m-b">
              <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 14 }}>
                {activeReportAppt.dateLabel} · {activeReportAppt.time} · {activeReportAppt.chamber}
              </p>
              <div className="stack" style={{ gap: 10, marginBottom: 14 }}>
                {(activeReportAppt.reportItems || []).map((item) => (
                  <div
                    key={item}
                    style={{
                      background: 'var(--surface-2)',
                      padding: 12,
                      borderRadius: 14,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <b>{item}</b>
                    <span className="chip ok">Uploaded</span>
                  </div>
                ))}
              </div>
              <div className="fld">
                <label>Your note (optional)</label>
                <textarea
                  className="inp"
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="e.g. Bring original ECG to the visit"
                />
              </div>
            </div>
            <div className="m-f">
              <button type="button" className="btn btn-ok" onClick={handleMarkReviewed}>
                <Check size={15} />
                Mark reviewed
              </button>
              <button type="button" className="btn btn-p" onClick={() => setReportModalId(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ask for Reports Modal */}
      {activeAskAppt && (
        <div className="mwrap" onClick={() => setAskModalId(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="m-h">
              <h3>Ask for reports · {activeAskAppt.patientName}</h3>
              <button
                type="button"
                className="icon-btn"
                style={{ marginLeft: 'auto', width: 32, height: 32 }}
                onClick={() => setAskModalId(null)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="m-b">
              <div className="fg-2">
                {REPORT_OPTIONS.map((opt) => (
                  <label
                    key={opt}
                    className="row"
                    style={{
                      background: 'var(--surface-2)',
                      padding: '10px 12px',
                      borderRadius: 12,
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={askSelection.includes(opt)}
                      onChange={(e) =>
                        setAskSelection((prev) =>
                          e.target.checked ? [...prev, opt] : prev.filter((x) => x !== opt)
                        )
                      }
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="m-f">
              <button type="button" className="btn btn-o" onClick={() => setAskModalId(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-p" onClick={handleSendReportRequest}>
                <Send size={14} />
                Send request
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
