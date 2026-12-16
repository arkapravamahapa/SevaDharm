import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Camera,
  Check,
  CheckCircle,
  Clock,
  DollarSign,
  FileCheck,
  FileText,
  MapPin,
  Package,
  Phone,
  Pill,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Store,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import '../portal.css';
import { supabase } from '../supabase';
import { API_BASE_URL } from '../config';

interface PharmacyDashboardProps {
  currentUser?: any;
}

interface PharmacyProfile {
  id: string;
  name: string;
  regNo: string;
  gstn: string;
  mobile: string;
  location: string;
}

interface ActionItem {
  id: string;
  patient: string;
  phone: string;
  action: string;
  tagColor: string;
  details: string;
  time: string;
  type: 'verify' | 'consent' | 'consult' | 'refill' | 'review';
}

interface ExtractedMed {
  id: string;
  name: string;
  dosage: string;
  freq: string;
  duration: string;
  stock: string;
  verified: boolean;
}

interface PosItem {
  id: string;
  name: string;
  batch: string;
  expiry: string;
  qty: number;
  mrp: number;
  discount: number;
  gstRate: number;
}

interface DoctorRecord {
  id: string;
  name: string;
  specialty: string;
  reg: string;
  phone: string;
  fee: string;
  status: string;
  rating: number;
  patientsToday: number;
}

interface InventoryRecord {
  id: string;
  name: string;
  salt: string;
  batch: string;
  stock: number;
  reorderLevel: number;
  mrp: number;
  status: 'In Stock' | 'Low Stock' | 'Out of Stock' | string;
}

interface RefillRecord {
  id: string;
  patient: string;
  phone: string;
  medicine: string;
  dueDays: string;
  status: string;
}

interface DeliveryRecord {
  id: string;
  patient: string;
  items: string;
  amount: string;
  address: string;
  time: string;
  status: string;
}

export default function PharmacyDashboard({ currentUser }: PharmacyDashboardProps) {
  const [activeTab, setActiveTab] = useState<
    | 'dashboard'
    | 'prescriptions'
    | 'verification'
    | 'pos'
    | 'doctors'
    | 'inventory'
    | 'refills'
    | 'deliveries'
  >('dashboard');

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  const [pharmacyInfo, setPharmacyInfo] = useState<PharmacyProfile>({
    id: currentUser?.id || '',
    name: currentUser?.pharmacy_name || currentUser?.pharmacyName || currentUser?.name || '',
    regNo: currentUser?.pharmacy_reg_no || currentUser?.pharmacyRegNo || '',
    gstn: currentUser?.gstn || '',
    mobile: currentUser?.mobile || currentUser?.ownerMobile || '',
    location: currentUser?.location || '',
  });

  // ================= TAB 1: DASHBOARD METRICS & QUEUE =================
  const [metrics, setMetrics] = useState({
    prescriptionsToday: 0,
    pendingVerification: 0,
    patientsServed: 0,
    medicinesDispensed: 0,
    refillsDueToday: 0,
    consultRequests: 0,
    earningsToday: 0,
    pendingSettlement: 0,
    lastSettlement: 0,
    nextSettlement: 'Pending',
  });

  const [actionItems, setActionItems] = useState<ActionItem[]>([]);
  const [notifications, setNotifications] = useState<{ id: string; text: string; time: string }[]>([]);

  // ================= TAB 2 & 3: PRESCRIPTION UPLOAD & AI STATE =================
  const [selectedRxFile, setSelectedRxFile] = useState<string | null>(null);
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
  const [aiConfidence, setAiConfidence] = useState<number | null>(null);
  const [extractedDoctor, setExtractedDoctor] = useState('');
  const [extractedPatient, setExtractedPatient] = useState('');
  const [extractedDate, setExtractedDate] = useState('');
  const [extractedDiagnosis, setExtractedDiagnosis] = useState('');
  const [extractedMeds, setExtractedMeds] = useState<ExtractedMed[]>([]);

  // Verification step states
  const [isPharmacistSigned, setIsPharmacistSigned] = useState(false);
  const [patientConsentOtp, setPatientConsentOtp] = useState('');
  const [isConsentVerified, setIsConsentVerified] = useState(false);
  const [consentOtpSent, setConsentOtpSent] = useState(false);

  // ================= TAB 4: POS BILLING STATE =================
  const [posCustomer, setPosCustomer] = useState({
    name: '',
    phone: '',
    doctor: '',
    rxNumber: '',
  });
  const [posItems, setPosItems] = useState<PosItem[]>([]);
  const [newItemName, setNewItemName] = useState('');
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  // ================= TAB 5: DOCTORS DIRECTORY =================
  const [doctorSpecialtyFilter, setDoctorSpecialtyFilter] = useState('All');
  const [isAddDoctorModalOpen, setIsAddDoctorModalOpen] = useState(false);
  const [newDoctorForm, setNewDoctorForm] = useState({
    name: '',
    specialty: 'General Physician',
    regNo: '',
    phone: '',
    fee: '400',
  });
  const [doctorsList, setDoctorsList] = useState<DoctorRecord[]>([]);

  // ================= TAB 6, 7, 8: INVENTORY, REFILLS, DELIVERIES =================
  const [inventoryList, setInventoryList] = useState<InventoryRecord[]>([]);
  const [refillsList, setRefillsList] = useState<RefillRecord[]>([]);
  const [deliveriesList, setDeliveriesList] = useState<DeliveryRecord[]>([]);

  const loadPharmacyWorkspace = useCallback(async () => {
    setLoadingData(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = currentUser || session?.user;

      if (user) {
        const { data: pharmRow } = await supabase
          .from('pharmacies')
          .select('*')
          .eq('owner_id', user.id)
          .maybeSingle();

        if (pharmRow) {
          setPharmacyInfo({
            id: pharmRow.id,
            name: pharmRow.name || user.user_metadata?.pharmacy_name || user.email || 'Pharmacy',
            regNo: pharmRow.registration_number || user.user_metadata?.pharmacy_reg_no || 'N/A',
            gstn: pharmRow.gstn || user.user_metadata?.gstn || 'N/A',
            mobile: pharmRow.mobile || user.user_metadata?.mobile || 'N/A',
            location: pharmRow.location || 'India',
          });
        } else {
          setPharmacyInfo({
            id: user.id,
            name:
              user.user_metadata?.pharmacy_name ||
              user.user_metadata?.full_name ||
              user.email ||
              'Pharmacy Portal',
            regNo: user.user_metadata?.pharmacy_reg_no || 'Pending Reg.',
            gstn: user.user_metadata?.gstn || 'Pending GSTN',
            mobile: user.user_metadata?.mobile || '',
            location: user.user_metadata?.location || '',
          });
        }
      }

      const [
        { data: queueRows },
        { data: notifRows },
        { data: refillRows },
        { data: deliveryRows },
        { data: invoiceRows },
      ] = await Promise.all([
        supabase.from('pharmacy_action_items').select('*').order('created_at', { ascending: false }),
        supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(5),
        supabase.from('refill_reminders').select('*').order('created_at', { ascending: false }),
        supabase.from('deliveries').select('*').order('created_at', { ascending: false }),
        supabase.from('pharmacy_invoices').select('*').order('created_at', { ascending: false }),
      ]);

      if (queueRows) {
        setActionItems(
          queueRows.map((r: any) => ({
            id: r.id,
            patient: r.patient_name || 'Patient',
            phone: r.phone || '',
            action: r.action || 'Review',
            tagColor: 'bg-brand-light text-brand border-brand-soft',
            details: r.details || '',
            time: r.time_label || '',
            type: r.type || 'verify',
          }))
        );
      }

      if (notifRows) {
        setNotifications(
          notifRows.map((n: any) => ({
            id: n.id,
            text: n.message || n.title || 'Update',
            time: n.created_at ? new Date(n.created_at).toLocaleTimeString() : '',
          }))
        );
      }

      if (refillRows) {
        setRefillsList(
          refillRows.map((rf: any) => ({
            id: rf.id,
            patient: rf.patient_name || 'Patient',
            phone: rf.phone || '',
            medicine: rf.medicine || '',
            dueDays: rf.due_label || '',
            status: rf.status || 'Scheduled',
          }))
        );
      }

      if (deliveryRows) {
        setDeliveriesList(
          deliveryRows.map((d: any) => ({
            id: d.id,
            patient: d.patient_name || 'Patient',
            items: d.items_summary || '',
            amount: d.amount ? `₹${Number(d.amount).toFixed(2)}` : '₹0.00',
            address: d.address || '',
            time: d.time_label || '',
            status: d.status || 'Pending',
          }))
        );
      }

      // Fetch verified doctors from FastAPI or Supabase
      let loadedDoctors: DoctorRecord[] = [];
      try {
        const docResp = await fetch(`${API_BASE_URL}/api/doctors`);
        if (docResp.ok) {
          const docJson = await docResp.json();
          if (Array.isArray(docJson)) {
            loadedDoctors = docJson.map((d: any) => ({
              id: String(d.id),
              name: d.name || d.full_name || 'Doctor',
              specialty: d.specialty || 'General Physician',
              reg: d.medical_license || d.reg_no || 'Verified',
              phone: d.phone || '',
              fee: d.consultation_fee ? `₹${d.consultation_fee}` : '₹500',
              status: d.is_verified === false ? 'Pending Verification' : 'Verified',
              rating: Number(d.rating) || 4.8,
              patientsToday: Number(d.patients_today) || 0,
            }));
          }
        }
      } catch {
        // Fallback to Supabase query below
      }

      if (loadedDoctors.length === 0) {
        const { data: supaDocs } = await supabase.from('doctors').select('*');
        if (supaDocs) {
          loadedDoctors = supaDocs.map((d: any) => ({
            id: String(d.id),
            name: d.name || d.full_name || 'Doctor',
            specialty: d.specialty || 'General Physician',
            reg: d.medical_license || d.reg_no || 'Verified',
            phone: d.phone || '',
            fee: d.consultation_fee ? `₹${d.consultation_fee}` : '₹500',
            status: d.is_verified === false ? 'Pending Verification' : 'Verified',
            rating: Number(d.rating) || 4.8,
            patientsToday: Number(d.patients_today) || 0,
          }));
        }
      }
      setDoctorsList(loadedDoctors);

      // Fetch real pharmacy products / inventory
      let loadedInventory: InventoryRecord[] = [];
      try {
        const prodResp = await fetch(`${API_BASE_URL}/api/pharmacy/products`);
        if (prodResp.ok) {
          const prodJson = await prodResp.json();
          if (Array.isArray(prodJson)) {
            loadedInventory = prodJson.map((p: any, idx: number) => {
              const qty = Number(p.stock ?? p.quantity ?? 0);
              const reorder = Number(p.reorder_level ?? 20);
              return {
                id: String(p.id || idx),
                name: p.name || 'Medicine',
                salt: p.salt || p.pack || '',
                batch: p.batch || '',
                stock: qty,
                reorderLevel: reorder,
                mrp: Number(p.price ?? p.mrp ?? 0),
                status: qty <= 0 ? 'Out of Stock' : qty <= reorder ? 'Low Stock' : 'In Stock',
              };
            });
          }
        }
      } catch {
        // Fallback to Supabase products table
      }

      if (loadedInventory.length === 0) {
        const { data: supaProds } = await supabase.from('products').select('*').limit(30);
        if (supaProds) {
          loadedInventory = supaProds.map((p: any, idx: number) => {
            const qty = Number(p.stock ?? p.quantity ?? 0);
            const reorder = Number(p.reorder_level ?? 20);
            return {
              id: String(p.id || idx),
              name: p.name || 'Medicine',
              salt: p.salt || p.pack || '',
              batch: p.batch || '',
              stock: qty,
              reorderLevel: reorder,
              mrp: Number(p.price ?? p.mrp ?? 0),
              status: qty <= 0 ? 'Out of Stock' : qty <= reorder ? 'Low Stock' : 'In Stock',
            };
          });
        }
      }
      setInventoryList(loadedInventory);

      const totalSales = (invoiceRows || []).reduce(
        (sum: number, inv: any) => sum + Number(inv.total_amount || 0),
        0
      );

      setMetrics({
        prescriptionsToday: queueRows?.length || 0,
        pendingVerification: (queueRows || []).filter((r: any) => r.type === 'verify').length,
        patientsServed: invoiceRows?.length || 0,
        medicinesDispensed: (invoiceRows || []).reduce(
          (sum: number, inv: any) => sum + Number(inv.items_count || 0),
          0
        ),
        refillsDueToday: refillRows?.length || 0,
        consultRequests: (queueRows || []).filter((r: any) => r.type === 'consult').length,
        earningsToday: totalSales,
        pendingSettlement: totalSales,
        lastSettlement: 0,
        nextSettlement: 'Automated T+1',
      });
    } finally {
      setLoadingData(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadPharmacyWorkspace();
  }, [loadPharmacyWorkspace]);

  const stats = useMemo(
    () => [
      {
        label: "Today's Prescriptions",
        value: String(metrics.prescriptionsToday),
        color: 'text-brand',
        border: 'border-t-brand',
      },
      {
        label: 'Pending Verification',
        value: String(metrics.pendingVerification),
        color: 'text-amber-600',
        border: 'border-t-amber-500',
      },
      {
        label: 'Patients Served',
        value: String(metrics.patientsServed),
        color: 'text-[var(--color-navy)]',
        border: 'border-t-[var(--color-navy)]',
      },
      {
        label: 'Medicines Dispensed',
        value: String(metrics.medicinesDispensed),
        color: 'text-brand-dark',
        border: 'border-t-brand-dark',
      },
      {
        label: 'Refills Due Today',
        value: String(metrics.refillsDueToday),
        color: 'text-emerald-700',
        border: 'border-t-emerald-600',
      },
      {
        label: 'Consult Requests',
        value: String(metrics.consultRequests),
        color: 'text-rose-600',
        border: 'border-t-rose-500',
      },
    ],
    [metrics]
  );

  // POS Calculations
  const posTotals = useMemo(() => {
    let subtotal = 0;
    let totalDiscount = 0;
    let totalGst = 0;

    posItems.forEach((item) => {
      const gross = item.qty * item.mrp;
      const disc = (gross * item.discount) / 100;
      const taxable = gross - disc;
      const gst = (taxable * item.gstRate) / 100;
      subtotal += gross;
      totalDiscount += disc;
      totalGst += gst;
    });

    const netTotal = subtotal - totalDiscount + totalGst;
    const rounded = Math.round(netTotal);
    const roundOff = (rounded - netTotal).toFixed(2);

    return {
      subtotal: subtotal.toFixed(2),
      discount: totalDiscount.toFixed(2),
      cgst: (totalGst / 2).toFixed(2),
      sgst: (totalGst / 2).toFixed(2),
      grandTotal: rounded.toFixed(2),
      roundOff,
    };
  }, [posItems]);

  const handleAddPosItem = () => {
    if (!newItemName.trim()) return;
    const matched = inventoryList.find((inv) =>
      inv.name.toLowerCase().includes(newItemName.trim().toLowerCase())
    );
    const item: PosItem = {
      id: 'p-' + Date.now(),
      name: matched ? matched.name : newItemName.trim(),
      batch: matched?.batch || '',
      expiry: '',
      qty: 1,
      mrp: matched ? matched.mrp : 0,
      discount: 0,
      gstRate: 12,
    };
    setPosItems((prev) => [...prev, item]);
    setNewItemName('');
    showToast(`Added ${item.name} to bill`);
  };

  const handleRemovePosItem = (id: string) => {
    setPosItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleUpdatePosQty = (id: string, qty: number) => {
    if (qty < 1) return;
    setPosItems((prev) => prev.map((i) => (i.id === id ? { ...i, qty } : i)));
  };

  const handleCollectPosPayment = async () => {
    const amountNum = Number(posTotals.grandTotal) || 0;
    const itemsCount = posItems.reduce((sum, i) => sum + i.qty, 0);

    const { error } = await supabase.from('pharmacy_invoices').insert({
      pharmacy_id: pharmacyInfo.id || null,
      patient_name: posCustomer.name || null,
      patient_phone: posCustomer.phone || null,
      doctor_name: posCustomer.doctor || null,
      rx_number: posCustomer.rxNumber || null,
      total_amount: amountNum,
      items_count: itemsCount,
      items_json: posItems,
    });

    if (error) {
      showToast(`Could not save invoice: ${error.message}`);
      return;
    }

    setMetrics((prev) => ({
      ...prev,
      patientsServed: prev.patientsServed + 1,
      medicinesDispensed: prev.medicinesDispensed + itemsCount,
      earningsToday: prev.earningsToday + amountNum,
      pendingSettlement: prev.pendingSettlement + amountNum,
    }));
    showToast(`Invoice recorded for ₹${posTotals.grandTotal}.`);
    setIsPrintModalOpen(true);
  };

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDoctorForm.name.trim()) return;
    const formattedName = newDoctorForm.name.startsWith('Dr.')
      ? newDoctorForm.name.trim()
      : `Dr. ${newDoctorForm.name.trim()}`;

    const { data, error } = await supabase
      .from('doctors')
      .insert({
        name: formattedName,
        specialty: newDoctorForm.specialty,
        medical_license: newDoctorForm.regNo || null,
        phone: newDoctorForm.phone || null,
        consultation_fee: Number(newDoctorForm.fee) || 0,
        is_verified: true,
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      showToast(`Could not add doctor: ${error.message}`);
      return;
    }

    const doc: DoctorRecord = {
      id: String(data?.id || Date.now()),
      name: formattedName,
      specialty: newDoctorForm.specialty,
      reg: newDoctorForm.regNo || 'Verified',
      phone: newDoctorForm.phone || '',
      fee: `₹${newDoctorForm.fee}`,
      status: 'Active',
      rating: 5.0,
      patientsToday: 0,
    };

    setDoctorsList((prev) => [doc, ...prev]);
    setIsAddDoctorModalOpen(false);
    setNewDoctorForm({
      name: '',
      specialty: 'General Physician',
      regNo: '',
      phone: '',
      fee: '400',
    });
    showToast(`Added ${doc.name} to Medical Network.`);
  };

  const handleTriggerAiScan = async () => {
    if (!selectedRxFile) return;
    setIsAiAnalyzing(true);
    try {
      const { error } = await supabase.from('prescriptions').insert({
        pharmacy_id: pharmacyInfo.id || null,
        document_url: selectedRxFile,
        status: 'pending_review',
      });
      if (error) {
        showToast(`Prescription upload warning: ${error.message}`);
      } else {
        showToast('Prescription saved for clinical review.');
      }
      setAiConfidence(null);
    } finally {
      setIsAiAnalyzing(false);
    }
  };

  const handleSendConsentOtp = async () => {
    if (!posCustomer.phone.trim()) {
      showToast('Enter a patient phone number first.');
      return;
    }
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const targetEmail = session?.user?.email;
    if (!targetEmail) {
      showToast('Sign in with a verified email session to dispatch OTP.');
      return;
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: targetEmail,
      options: { shouldCreateUser: false },
    });
    if (error) {
      showToast(`OTP request failed: ${error.message}`);
      return;
    }
    setConsentOtpSent(true);
    showToast(`Verification OTP dispatched to ${targetEmail}.`);
  };

  const handleVerifyConsentOtp = async () => {
    if (!patientConsentOtp.trim() || patientConsentOtp.trim().length < 4) {
      showToast('Enter the verification code sent.');
      return;
    }
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const targetEmail = session?.user?.email;
    if (!targetEmail) {
      showToast('Active authenticated email session required to verify OTP.');
      return;
    }
    const { error } = await supabase.auth.verifyOtp({
      email: targetEmail,
      token: patientConsentOtp.trim(),
      type: 'email',
    });
    if (error) {
      showToast(`OTP verification failed: ${error.message}`);
      return;
    }
    setIsConsentVerified(true);
    showToast('Patient consent OTP verified.');
  };

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    []
  );

  return (
    <div className="portal-scope space-y-8 font-sans antialiased text-neutral-800">
      {/* Toast Alert */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-6 right-6 z-50 bg-[var(--color-navy)] text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-neutral-700 text-xs font-semibold"
          >
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TOP BRAND & PROFILE HEADER */}
      <header className="bg-white rounded-3xl p-6 md:p-8 border border-[#f0dac5] shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-80 h-80 bg-brand-soft rounded-full blur-3xl -z-10 opacity-30 pointer-events-none" />

        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-brand to-brand-hover text-white flex items-center justify-center font-serif italic text-3xl font-bold shadow-md shadow-brand/25 shrink-0 overflow-hidden">
            {currentUser?.profilePic || currentUser?.avatar_url ? (
              <img
                src={currentUser.profilePic || currentUser.avatar_url}
                alt={pharmacyInfo.name || 'Pharmacy'}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>S</span>
            )}
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl md:text-2xl font-extrabold text-neutral-900 tracking-tight">
                {pharmacyInfo.name || 'Pharmacy Portal'}
              </h1>
              <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold rounded-full flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                Active
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500 mt-1 font-medium">
              {pharmacyInfo.regNo && (
                <span className="font-mono">
                  Reg: <strong className="text-neutral-800">{pharmacyInfo.regNo}</strong>
                </span>
              )}
              {pharmacyInfo.gstn && (
                <span className="font-mono">
                  GSTN: <strong className="text-neutral-800">{pharmacyInfo.gstn}</strong>
                </span>
              )}
              {pharmacyInfo.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-brand" /> {pharmacyInfo.location}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Quick Sync & New POS Action */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <button
            type="button"
            onClick={loadPharmacyWorkspace}
            className="px-3 py-2 bg-[#fdfaf6] border border-[#f0dac5] hover:bg-orange-50/60 rounded-2xl text-[11px] font-bold text-neutral-700 flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-brand ${loadingData ? 'animate-spin' : ''}`} />
            <span>Sync Records</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pos')}
            className="px-5 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-2xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer shadow-md shadow-brand/20"
          >
            <Receipt className="w-3.5 h-3.5 text-white" />
            <span>New POS Bill</span>
          </button>
        </div>
      </header>

      {/* HORIZONTAL NAVIGATION BAR */}
      <nav className="flex items-center gap-2 overflow-x-auto pb-2 custom-scrollbar">
        {[
          { key: 'dashboard', label: 'Dashboard', icon: Store },
          { key: 'prescriptions', label: 'Prescription Upload', icon: FileCheck },
          { key: 'verification', label: 'Clinical Verification', icon: ShieldCheck },
          { key: 'pos', label: 'POS Billing', icon: Receipt },
          { key: 'doctors', label: 'Doctors Network', icon: Stethoscope },
          { key: 'inventory', label: 'Inventory', icon: Package },
          { key: 'refills', label: 'Refill Reminders', icon: Clock },
          { key: 'deliveries', label: 'Delivery Dispatches', icon: Truck },
        ].map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.key;
          return (
            <button
              type="button"
              key={item.key}
              onClick={() => setActiveTab(item.key as any)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-brand text-white shadow-md shadow-brand/20'
                  : 'bg-white hover:bg-orange-50/50 text-neutral-600 border border-[#f0dac5]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ========================================================================= */}
      {/* 1. DASHBOARD VIEW */}
      {/* ========================================================================= */}
      {activeTab === 'dashboard' && (
        <div className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-serif text-neutral-900">
                Welcome,{' '}
                <span className="text-brand font-medium italic">
                  {pharmacyInfo.name || 'Pharmacy'}
                </span>
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Live pharmacy dispensing, verification queue, and billing overview.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-neutral-600 bg-white px-3.5 py-2 rounded-2xl border border-[#f0dac5]">
              <span>{todayFormatted}</span>
            </div>
          </div>

          {/* 6 STATS CARDS */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {stats.map((s, idx) => (
              <div
                key={idx}
                className={`bg-white p-4 rounded-2xl border border-[#f0dac5] border-t-4 ${s.border} shadow-xs space-y-1.5`}
              >
                <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider block">
                  {s.label}
                </span>
                <span className={`text-2xl md:text-3xl font-black ${s.color} tracking-tight`}>
                  {s.value}
                </span>
              </div>
            ))}
          </div>

          {/* MAIN 2-COLUMN GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              {/* Action Required Table */}
              <div className="bg-white rounded-3xl border border-[#f0dac5] p-5 md:p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-brand-light text-brand rounded-xl">
                      <AlertCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900">
                        Action Required ({actionItems.length})
                      </h3>
                      <p className="text-[11px] text-neutral-500">
                        Prescriptions and requests from the database
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('prescriptions')}
                    className="text-xs font-bold text-brand hover:underline cursor-pointer"
                  >
                    View All →
                  </button>
                </div>

                {actionItems.length === 0 ? (
                  <div className="py-8 text-center text-xs font-medium text-neutral-400">
                    No pending action items found in the queue.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#f0dac5] text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-400">
                          <th className="pb-3 pl-2">Patient</th>
                          <th className="pb-3">Action Stage</th>
                          <th className="pb-3">Details</th>
                          <th className="pb-3">Time</th>
                          <th className="pb-3 pr-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 text-xs">
                        {actionItems.map((item) => (
                          <tr key={item.id} className="hover:bg-orange-50/20 transition-colors">
                            <td className="py-3.5 pl-2">
                              <div className="font-bold text-neutral-900">{item.patient}</div>
                              <div className="text-[11px] text-neutral-500 font-mono">{item.phone}</div>
                            </td>
                            <td className="py-3.5">
                              <span
                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${item.tagColor}`}
                              >
                                {item.action}
                              </span>
                            </td>
                            <td className="py-3.5 text-neutral-600 font-medium">{item.details}</td>
                            <td className="py-3.5 text-neutral-400 font-mono text-[11px]">
                              {item.time}
                            </td>
                            <td className="py-3.5 pr-2 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  if (item.type === 'verify' || item.type === 'review') {
                                    setActiveTab('prescriptions');
                                  } else if (item.type === 'consent') {
                                    setActiveTab('verification');
                                  } else if (item.type === 'refill') {
                                    setActiveTab('refills');
                                  } else {
                                    setActiveTab('doctors');
                                  }
                                }}
                                className="px-3.5 py-1.5 bg-brand hover:bg-brand-hover text-white rounded-xl text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-xs"
                              >
                                Open
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Sub-Grid: Doctor Consultations + Earnings */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white rounded-3xl border border-[#f0dac5] p-5 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-neutral-900 flex items-center gap-1.5">
                      <Stethoscope className="w-3.5 h-3.5 text-brand" />
                      <span>Doctors Network</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('doctors')}
                      className="text-[11px] font-bold text-brand hover:underline cursor-pointer"
                    >
                      Directory →
                    </button>
                  </div>

                  <div className="p-4 bg-[#fdfaf6] border border-[#f0dac5] rounded-2xl flex items-center justify-between text-xs">
                    <span className="text-neutral-600 font-medium">Available Doctors</span>
                    <strong className="text-lg font-black text-brand font-mono">
                      {doctorsList.length}
                    </strong>
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-[#f0dac5] p-5 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-neutral-900 flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5 text-brand" />
                      <span>Billing &amp; Settlement</span>
                    </h3>
                    <span className="text-[10px] font-mono text-brand font-bold bg-brand-light px-2 py-0.5 rounded-full border border-brand-soft">
                      {metrics.nextSettlement}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 bg-[#fdfaf6] rounded-xl border border-neutral-100">
                      <span className="text-[10px] text-neutral-500 block">Recorded Billing</span>
                      <strong className="text-sm font-bold text-neutral-900 font-mono">
                        ₹{metrics.earningsToday.toFixed(2)}
                      </strong>
                    </div>
                    <div className="p-2.5 bg-[#fdfaf6] rounded-xl border border-neutral-100">
                      <span className="text-[10px] text-neutral-500 block">Pending Settlement</span>
                      <strong className="text-sm font-bold text-brand font-mono">
                        ₹{metrics.pendingSettlement.toFixed(2)}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: QUICK ACTIONS & NOTIFICATIONS */}
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-[#f0dac5] p-5 shadow-xs space-y-3.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-neutral-900">
                  Quick Actions
                </h3>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('prescriptions')}
                    className="p-3 bg-brand text-white rounded-2xl text-left hover:bg-brand-hover transition-colors flex flex-col justify-between h-24 cursor-pointer shadow-sm shadow-brand/20"
                  >
                    <div className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center">
                      <Camera className="w-3.5 h-3.5 text-white" />
                    </div>
                    <div>
                      <div className="text-xs font-bold leading-tight">Capture Rx</div>
                      <div className="text-[10px] text-white/80">Camera / File</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('prescriptions')}
                    className="p-3 bg-white border border-[#f0dac5] hover:bg-orange-50/50 rounded-2xl text-left transition-colors flex flex-col justify-between h-24 cursor-pointer"
                  >
                    <div className="w-7 h-7 rounded-xl bg-brand-light text-brand flex items-center justify-center">
                      <Upload className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-neutral-900 leading-tight">Upload Rx</div>
                      <div className="text-[10px] text-neutral-500">PDF / Image</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('pos')}
                    className="p-3 bg-white border border-[#f0dac5] hover:bg-orange-50/50 rounded-2xl text-left transition-colors flex flex-col justify-between h-24 cursor-pointer"
                  >
                    <div className="w-7 h-7 rounded-xl bg-brand-light text-brand flex items-center justify-center">
                      <Receipt className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-neutral-900 leading-tight">POS Bill</div>
                      <div className="text-[10px] text-neutral-500">Create Invoice</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('doctors')}
                    className="p-3 bg-white border border-[#f0dac5] hover:bg-orange-50/50 rounded-2xl text-left transition-colors flex flex-col justify-between h-24 cursor-pointer"
                  >
                    <div className="w-7 h-7 rounded-xl bg-brand-light text-brand flex items-center justify-center">
                      <Stethoscope className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-neutral-900 leading-tight">Doctors</div>
                      <div className="text-[10px] text-neutral-500">Find Doctor</div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-[#f0dac5] p-5 shadow-xs space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-neutral-900 flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-brand" />
                    <span>Notifications</span>
                  </h3>
                  <span className="text-[10px] font-bold text-brand">{notifications.length}</span>
                </div>

                {notifications.length === 0 ? (
                  <p className="text-xs text-neutral-400 py-4 text-center">No recent notifications.</p>
                ) : (
                  <div className="space-y-3 text-xs">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className="p-2.5 bg-[#fdfaf6] border border-[#f0dac5] rounded-xl flex items-start gap-2.5"
                      >
                        <FileText className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-neutral-800">{n.text}</p>
                          {n.time && <span className="text-[10px] text-neutral-400">{n.time}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. PRESCRIPTION UPLOAD & REVIEW */}
      {/* ========================================================================= */}
      {activeTab === 'prescriptions' && (
        <div className="space-y-8">
          <div className="bg-white rounded-3xl border border-[#f0dac5] p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-brand" />
                <span>Prescription Upload &amp; Clinical Review</span>
              </h2>
              <p className="text-xs text-neutral-500 mt-1">
                Upload a prescription file and record clinical details for pharmacist review.
              </p>
            </div>
            <button
              type="button"
              onClick={handleTriggerAiScan}
              disabled={isAiAnalyzing || !selectedRxFile}
              className="px-4 py-2 bg-brand hover:bg-brand-hover text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAiAnalyzing ? 'Saving...' : 'Save Prescription'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <div className="bg-white rounded-3xl border border-[#f0dac5] p-6 shadow-xs space-y-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-neutral-900">
                Prescription Document
              </h3>

              <div className="border-2 border-dashed border-[#f0dac5] bg-[#fdfaf6] rounded-2xl p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-brand-light text-brand mx-auto flex items-center justify-center">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-neutral-800">
                    Select a prescription image or PDF
                  </p>
                  <p className="text-[11px] text-neutral-500 mt-0.5">JPG, PNG, WebP, or PDF</p>
                </div>
                <label className="inline-block px-4 py-2 bg-white border border-[#f0dac5] hover:bg-orange-50/50 rounded-xl text-xs font-bold text-neutral-700 cursor-pointer shadow-xs transition-colors">
                  Browse Local File
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setSelectedRxFile(URL.createObjectURL(e.target.files[0]));
                      }
                    }}
                  />
                </label>
              </div>

              {selectedRxFile && (
                <div className="rounded-2xl overflow-hidden border border-neutral-200 max-h-96 bg-neutral-900 flex items-center justify-center">
                  <img
                    src={selectedRxFile}
                    alt="Prescription Preview"
                    className="w-full h-full object-contain max-h-96"
                  />
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-[#f0dac5] p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-[#f0dac5] pb-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-neutral-900">
                  Prescription Details
                </h3>
                {aiConfidence !== null && (
                  <span className="px-2.5 py-1 bg-brand-light text-brand border border-brand-soft text-[10px] font-mono font-bold rounded-full">
                    Confidence: {aiConfidence}%
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[10px] font-bold text-neutral-400 uppercase block mb-1">
                    Doctor
                  </label>
                  <input
                    type="text"
                    value={extractedDoctor}
                    onChange={(e) => setExtractedDoctor(e.target.value)}
                    placeholder="Doctor name"
                    className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-3 py-2 text-neutral-800 outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-neutral-400 uppercase block mb-1">
                    Patient
                  </label>
                  <input
                    type="text"
                    value={extractedPatient}
                    onChange={(e) => setExtractedPatient(e.target.value)}
                    placeholder="Patient name"
                    className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-3 py-2 text-neutral-800 outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-neutral-400 uppercase block mb-1">
                    Date Prescribed
                  </label>
                  <input
                    type="text"
                    value={extractedDate}
                    onChange={(e) => setExtractedDate(e.target.value)}
                    placeholder="YYYY-MM-DD"
                    className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-3 py-2 text-neutral-800 outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-neutral-400 uppercase block mb-1">
                    Diagnosis
                  </label>
                  <input
                    type="text"
                    value={extractedDiagnosis}
                    onChange={(e) => setExtractedDiagnosis(e.target.value)}
                    placeholder="Diagnosis"
                    className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-3 py-2 text-neutral-800 outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2">
                {extractedMeds.length === 0 ? (
                  <div className="p-4 bg-[#fdfaf6] border border-[#f0dac5] rounded-2xl text-xs text-neutral-400 text-center">
                    No parsed medications yet.
                  </div>
                ) : (
                  extractedMeds.map((med) => (
                    <div
                      key={med.id}
                      className="p-3.5 bg-[#fdfaf6] border border-[#f0dac5] rounded-2xl flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-neutral-900">{med.name}</div>
                        <p className="text-[11px] text-neutral-500 font-mono">
                          {med.dosage} · {med.freq} · {med.duration}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setExtractedMeds((prev) =>
                            prev.map((m) => (m.id === med.id ? { ...m, verified: !m.verified } : m))
                          )
                        }
                        className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase cursor-pointer ${
                          med.verified ? 'bg-emerald-600 text-white' : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {med.verified ? 'Verified' : 'Verify'}
                      </button>
                    </div>
                  ))
                )}
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('verification')}
                className="w-full py-3.5 bg-brand hover:bg-brand-hover text-white rounded-2xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-md shadow-brand/20 cursor-pointer"
              >
                <span>Proceed to Clinical Verification</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. CLINICAL VERIFICATION & PATIENT CONSENT */}
      {/* ========================================================================= */}
      {activeTab === 'verification' && (
        <div className="space-y-8 max-w-4xl mx-auto">
          <div className="bg-white rounded-3xl border border-[#f0dac5] p-6 shadow-xs space-y-2">
            <h2 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-brand" />
              <span>Pharmacist Sign-Off &amp; Patient Consent</span>
            </h2>
            <p className="text-xs text-neutral-500">
              Record pharmacist verification and verify OTP against your authenticated session.
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#f0dac5] p-6 md:p-8 shadow-xs space-y-6">
            <div className="space-y-3 pb-6 border-b border-[#f0dac5]">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-neutral-900">
                  Step 1: Pharmacist Clinical Review
                </h3>
                {isPharmacistSigned && (
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold rounded-full flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Signed</span>
                  </span>
                )}
              </div>

              <div className="p-4 bg-[#fdfaf6] border border-[#f0dac5] rounded-2xl text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Pharmacy:</span>
                  <strong>{pharmacyInfo.name || 'Not set'}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Reg. Number:</span>
                  <span className="font-mono font-bold text-neutral-800">
                    {pharmacyInfo.regNo || 'Not set'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsPharmacistSigned((prev) => !prev);
                  showToast(
                    !isPharmacistSigned
                      ? 'Pharmacist sign-off recorded.'
                      : 'Pharmacist sign-off cleared.'
                  );
                }}
                className={`w-full py-3 rounded-2xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                  isPharmacistSigned
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                    : 'bg-brand text-white hover:bg-brand-hover shadow-md shadow-brand/20'
                }`}
              >
                <Check className="w-4 h-4" />
                <span>
                  {isPharmacistSigned
                    ? 'Signed (Click to Clear)'
                    : 'Affix Pharmacist Sign-Off'}
                </span>
              </button>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-neutral-900">
                Step 2: OTP Consent Verification
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <input
                  type="text"
                  value={posCustomer.phone}
                  onChange={(e) => setPosCustomer({ ...posCustomer, phone: e.target.value })}
                  placeholder="Patient phone number"
                  className="bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-4 py-2.5 outline-none focus:border-brand"
                />
              </div>

              {!consentOtpSent ? (
                <button
                  type="button"
                  onClick={handleSendConsentOtp}
                  className="px-5 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-2xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-2 cursor-pointer shadow-sm shadow-brand/20"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Verification OTP</span>
                </button>
              ) : (
                <div className="p-5 bg-brand-light/70 border border-brand-soft rounded-2xl space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={patientConsentOtp}
                      onChange={(e) => setPatientConsentOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter OTP code"
                      className="flex-1 bg-white border border-brand-soft rounded-xl px-4 py-2.5 text-center font-mono font-bold text-sm tracking-widest outline-none focus:border-brand"
                    />
                    <button
                      type="button"
                      onClick={handleVerifyConsentOtp}
                      className="px-6 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-sm"
                    >
                      Verify OTP
                    </button>
                  </div>
                </div>
              )}

              {isConsentVerified && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-3 text-emerald-800 text-xs font-bold">
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>Consent OTP verified.</span>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#f0dac5]">
              <button
                type="button"
                disabled={!isPharmacistSigned || !isConsentVerified}
                onClick={() => setActiveTab('pos')}
                className="w-full py-3.5 bg-brand hover:bg-brand-hover disabled:opacity-50 text-white rounded-2xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-md shadow-brand/20 cursor-pointer disabled:cursor-not-allowed"
              >
                <Receipt className="w-4 h-4" />
                <span>Create POS Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. POS BILLING SCREEN */}
      {/* ========================================================================= */}
      {activeTab === 'pos' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#f0dac5] rounded-3xl p-5 md:p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black uppercase tracking-wider text-neutral-900 flex items-center gap-2">
                <Receipt className="w-5 h-5 text-brand" />
                <span>Pharmacy POS &amp; Billing</span>
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Build an invoice from inventory items and save billing records to Supabase.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsPrintModalOpen(true)}
              className="px-4 py-2 bg-brand hover:bg-brand-hover text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm shadow-brand/20"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Preview Receipt</span>
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-[#f0dac5] p-5 shadow-xs grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-1">
                Patient Name
              </label>
              <input
                type="text"
                value={posCustomer.name}
                onChange={(e) => setPosCustomer({ ...posCustomer, name: e.target.value })}
                placeholder="Patient name"
                className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-3 py-2 font-bold text-neutral-800 outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-1">
                Mobile Number
              </label>
              <input
                type="text"
                value={posCustomer.phone}
                onChange={(e) => setPosCustomer({ ...posCustomer, phone: e.target.value })}
                placeholder="Mobile number"
                className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-3 py-2 font-mono font-bold text-neutral-800 outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-1">
                Prescribing Doctor
              </label>
              <input
                type="text"
                value={posCustomer.doctor}
                onChange={(e) => setPosCustomer({ ...posCustomer, doctor: e.target.value })}
                placeholder="Doctor name"
                className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-3 py-2 font-bold text-neutral-800 outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-1">
                Rx Reference Number
              </label>
              <input
                type="text"
                value={posCustomer.rxNumber}
                onChange={(e) => setPosCustomer({ ...posCustomer, rxNumber: e.target.value })}
                placeholder="Prescription ID"
                className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-3 py-2 font-mono font-bold text-brand outline-none focus:border-brand uppercase"
              />
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#f0dac5] p-4 shadow-xs flex gap-3">
            <div className="flex-1 relative flex items-center">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5" />
              <input
                type="text"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddPosItem()}
                placeholder="Search medicine from inventory..."
                className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-2xl pl-10 pr-4 py-2.5 text-xs font-medium text-neutral-800 outline-none focus:border-brand focus:bg-white transition-all"
              />
            </div>
            <button
              type="button"
              onClick={handleAddPosItem}
              className="px-5 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-2xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 shadow-sm shadow-brand/20"
            >
              <Plus className="w-4 h-4" />
              <span>Add Item</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 bg-white rounded-3xl border border-[#f0dac5] p-5 shadow-xs overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#f0dac5] text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-400">
                    <th className="pb-3 pl-2">#</th>
                    <th className="pb-3">Medicine</th>
                    <th className="pb-3">Batch</th>
                    <th className="pb-3 text-center">Qty</th>
                    <th className="pb-3 text-right">MRP</th>
                    <th className="pb-3 text-right">Disc%</th>
                    <th className="pb-3 text-right">Net</th>
                    <th className="pb-3 text-center">Del</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-xs">
                  {posItems.map((item, idx) => {
                    const gross = item.qty * item.mrp;
                    const net = (gross * (1 - item.discount / 100)).toFixed(2);
                    return (
                      <tr key={item.id} className="hover:bg-orange-50/20 transition-colors">
                        <td className="py-3 pl-2 font-mono text-[11px] text-neutral-400">{idx + 1}</td>
                        <td className="py-3 font-bold text-neutral-900">{item.name}</td>
                        <td className="py-3 font-mono text-[11px] text-neutral-600">
                          {item.batch || '—'}
                        </td>
                        <td className="py-3 text-center">
                          <div className="inline-flex items-center border border-neutral-200 rounded-lg overflow-hidden bg-neutral-50">
                            <button
                              type="button"
                              onClick={() => handleUpdatePosQty(item.id, item.qty - 1)}
                              className="px-2 py-0.5 text-neutral-600 hover:bg-neutral-200 cursor-pointer"
                            >
                              -
                            </button>
                            <span className="px-2 font-bold font-mono text-xs">{item.qty}</span>
                            <button
                              type="button"
                              onClick={() => handleUpdatePosQty(item.id, item.qty + 1)}
                              className="px-2 py-0.5 text-neutral-600 hover:bg-neutral-200 cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="py-3 text-right font-mono font-medium">
                          ₹{item.mrp.toFixed(2)}
                        </td>
                        <td className="py-3 text-right font-mono text-brand">{item.discount}%</td>
                        <td className="py-3 text-right font-mono font-bold text-neutral-900">
                          ₹{net}
                        </td>
                        <td className="py-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemovePosItem(item.id)}
                            className="text-neutral-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {posItems.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-neutral-400 text-xs">
                        No items added yet. Search or add medicines above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="bg-white rounded-3xl border border-[#f0dac5] p-6 shadow-xs space-y-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-neutral-900 border-b border-[#f0dac5] pb-3">
                Invoice Total Calculation
              </h3>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-neutral-600">
                  <span>Gross Subtotal:</span>
                  <span className="font-mono">₹{posTotals.subtotal}</span>
                </div>
                <div className="flex justify-between text-brand">
                  <span>Total Discount:</span>
                  <span className="font-mono">-₹{posTotals.discount}</span>
                </div>
                <div className="flex justify-between text-neutral-500">
                  <span>CGST (6%):</span>
                  <span className="font-mono">₹{posTotals.cgst}</span>
                </div>
                <div className="flex justify-between text-neutral-500">
                  <span>SGST (6%):</span>
                  <span className="font-mono">₹{posTotals.sgst}</span>
                </div>
                <div className="flex justify-between text-neutral-400 text-[11px]">
                  <span>Round off:</span>
                  <span className="font-mono">₹{posTotals.roundOff}</span>
                </div>
                <div className="pt-3 border-t border-neutral-200 flex justify-between items-center">
                  <span className="font-bold text-sm text-neutral-900">Net Payable:</span>
                  <span className="font-mono text-2xl font-black text-brand">
                    ₹{posTotals.grandTotal}
                  </span>
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  onClick={handleCollectPosPayment}
                  className="w-full py-3.5 bg-brand hover:bg-brand-hover text-white rounded-2xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-brand/20"
                >
                  <Check className="w-4 h-4" />
                  <span>Record Payment &amp; Save Bill</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsPrintModalOpen(true)}
                  className="w-full py-2.5 bg-[#fdfaf6] hover:bg-orange-50/50 text-neutral-800 border border-[#f0dac5] rounded-2xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-brand" />
                  <span>Print Receipt</span>
                </button>
              </div>
            </div>
          </div>

          <AnimatePresence>
            {isPrintModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white rounded-3xl shadow-2xl p-6 md:p-8 max-w-sm w-full space-y-4 font-mono text-xs relative text-neutral-900 border border-[#f0dac5]"
                >
                  <button
                    type="button"
                    onClick={() => setIsPrintModalOpen(false)}
                    className="absolute top-4 right-4 p-1 rounded-full hover:bg-neutral-100 text-neutral-400 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  <div className="text-center space-y-1 border-b border-dashed border-neutral-300 pb-3">
                    <h4 className="font-bold text-sm text-neutral-900">
                      {pharmacyInfo.name || 'Pharmacy'}
                    </h4>
                    {pharmacyInfo.location && (
                      <p className="text-[10px] text-neutral-500">{pharmacyInfo.location}</p>
                    )}
                    {pharmacyInfo.regNo && <p className="text-[10px]">Reg: {pharmacyInfo.regNo}</p>}
                    {pharmacyInfo.gstn && <p className="text-[10px]">GSTN: {pharmacyInfo.gstn}</p>}
                  </div>

                  <div className="text-[10px] space-y-0.5 border-b border-dashed border-neutral-300 pb-2">
                    <div>
                      Patient: {posCustomer.name || '—'}{' '}
                      {posCustomer.phone ? `(${posCustomer.phone})` : ''}
                    </div>
                    {posCustomer.doctor && <div>Doctor: {posCustomer.doctor}</div>}
                    <div>Date: {todayFormatted}</div>
                  </div>

                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {posItems.map((item) => (
                      <div key={item.id} className="flex justify-between text-[11px]">
                        <span>
                          {item.qty}x {item.name}
                        </span>
                        <span>
                          ₹{(item.qty * item.mrp * (1 - item.discount / 100)).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-dashed border-neutral-300 pt-2">
                    <div className="flex justify-between text-sm font-bold text-brand">
                      <span>TOTAL AMOUNT:</span>
                      <span>₹{posTotals.grandTotal}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="w-full py-2.5 bg-brand hover:bg-brand-hover text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer shadow-sm shadow-brand/20"
                  >
                    Print
                  </button>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. DOCTORS DIRECTORY */}
      {/* ========================================================================= */}
      {activeTab === 'doctors' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-[#f0dac5] p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-brand" />
                <span>Doctors Network</span>
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Doctors loaded from your backend and Supabase directory.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsAddDoctorModalOpen(true)}
              className="px-4 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm shadow-brand/20"
            >
              <Plus className="w-4 h-4" />
              <span>Add Doctor</span>
            </button>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {[
              'All',
              'Cardiologist',
              'General Physician',
              'Dermatologist',
              'Gynecologist',
              'Internal Medicine',
            ].map((sp) => (
              <button
                type="button"
                key={sp}
                onClick={() => setDoctorSpecialtyFilter(sp)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                  doctorSpecialtyFilter === sp
                    ? 'bg-brand text-white shadow-xs'
                    : 'bg-white border border-[#f0dac5] text-neutral-600 hover:bg-orange-50/50'
                }`}
              >
                {sp}
              </button>
            ))}
          </div>

          {doctorsList.filter(
            (d) => doctorSpecialtyFilter === 'All' || d.specialty === doctorSpecialtyFilter
          ).length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#f0dac5] p-8 text-center text-xs text-neutral-400">
              No doctors found in the database for this filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {doctorsList
                .filter((d) => doctorSpecialtyFilter === 'All' || d.specialty === doctorSpecialtyFilter)
                .map((doc) => (
                  <div
                    key={doc.id}
                    className="bg-white rounded-3xl border border-[#f0dac5] p-5 shadow-xs space-y-4 hover:border-brand transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-bold text-sm text-neutral-900">{doc.name}</h4>
                        <p className="text-xs text-brand font-semibold">{doc.specialty}</p>
                        <p className="text-[10px] text-neutral-400 font-mono">{doc.reg}</p>
                      </div>
                      <span className="text-xs font-mono font-bold text-neutral-800 bg-[#fdfaf6] border border-[#f0dac5] px-2 py-0.5 rounded-lg">
                        {doc.fee}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-neutral-500 pt-2 border-t border-neutral-100">
                      <span>{doc.status}</span>
                      <span className="font-mono text-brand">★ {doc.rating}</span>
                    </div>

                    {doc.phone && (
                      <div className="flex gap-2 pt-1">
                        <a
                          href={`tel:${doc.phone}`}
                          className="w-full py-2 bg-[#fdfaf6] border border-[#f0dac5] hover:bg-orange-50/50 text-neutral-700 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{doc.phone}</span>
                        </a>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}

          <AnimatePresence>
            {isAddDoctorModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white rounded-3xl shadow-2xl p-6 md:p-8 max-w-md w-full space-y-4 border border-[#f0dac5]"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900">
                      Add Doctor to Network
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsAddDoctorModalOpen(false)}
                      className="p-1 rounded-full hover:bg-neutral-100 text-neutral-400 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={handleAddDoctor} className="space-y-3 text-xs">
                    <div>
                      <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">
                        Doctor Name
                      </label>
                      <input
                        type="text"
                        required
                        value={newDoctorForm.name}
                        onChange={(e) => setNewDoctorForm({ ...newDoctorForm, name: e.target.value })}
                        placeholder="Doctor full name"
                        className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-3 py-2.5 outline-none focus:border-brand"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">
                        Specialty
                      </label>
                      <select
                        value={newDoctorForm.specialty}
                        onChange={(e) =>
                          setNewDoctorForm({ ...newDoctorForm, specialty: e.target.value })
                        }
                        className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-3 py-2.5 outline-none focus:border-brand"
                      >
                        <option value="General Physician">General Physician</option>
                        <option value="Cardiologist">Cardiologist</option>
                        <option value="Pediatrician">Pediatrician</option>
                        <option value="Dermatologist">Dermatologist</option>
                        <option value="Gynecologist">Gynecologist</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">
                          Reg. Number
                        </label>
                        <input
                          type="text"
                          value={newDoctorForm.regNo}
                          onChange={(e) =>
                            setNewDoctorForm({ ...newDoctorForm, regNo: e.target.value })
                          }
                          placeholder="License / Reg. No."
                          className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-3 py-2.5 outline-none focus:border-brand"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">
                          Consult Fee (₹)
                        </label>
                        <input
                          type="number"
                          value={newDoctorForm.fee}
                          onChange={(e) => setNewDoctorForm({ ...newDoctorForm, fee: e.target.value })}
                          className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-3 py-2.5 outline-none focus:border-brand"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={newDoctorForm.phone}
                        onChange={(e) => setNewDoctorForm({ ...newDoctorForm, phone: e.target.value })}
                        placeholder="Phone number"
                        className="w-full bg-[#fdfaf6] border border-[#f0dac5] rounded-xl px-3 py-2.5 outline-none focus:border-brand"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full mt-2 py-3 bg-brand hover:bg-brand-hover text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-sm shadow-brand/20"
                    >
                      Save Doctor
                    </button>
                  </form>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. INVENTORY */}
      {/* ========================================================================= */}
      {activeTab === 'inventory' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-[#f0dac5] p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-brand" />
                <span>Pharmacy Inventory</span>
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Live stock items loaded from your backend and Supabase `products` table.
              </p>
            </div>

            <button
              type="button"
              onClick={loadPharmacyWorkspace}
              className="px-4 py-2.5 bg-[#fdfaf6] hover:bg-orange-50/50 text-neutral-800 border border-[#f0dac5] rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-brand" />
              <span>Refresh Stock</span>
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-[#f0dac5] p-5 shadow-xs overflow-x-auto">
            {inventoryList.length === 0 ? (
              <div className="py-10 text-center text-xs text-neutral-400">
                No inventory items found in the database.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#f0dac5] text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-400">
                    <th className="pb-3 pl-2">Medicine</th>
                    <th className="pb-3">Salt / Pack</th>
                    <th className="pb-3">Batch</th>
                    <th className="pb-3 text-right">Available Qty</th>
                    <th className="pb-3 text-right">MRP</th>
                    <th className="pb-3 pr-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {inventoryList.map((item) => (
                    <tr key={item.id} className="hover:bg-orange-50/20 transition-colors">
                      <td className="py-3 pl-2 font-bold text-neutral-900">{item.name}</td>
                      <td className="py-3 text-neutral-600">{item.salt || '—'}</td>
                      <td className="py-3 font-mono text-[11px] text-neutral-500">
                        {item.batch || '—'}
                      </td>
                      <td className="py-3 text-right font-mono font-bold text-neutral-800">
                        {item.stock}
                      </td>
                      <td className="py-3 text-right font-mono text-neutral-700">
                        ₹{item.mrp.toFixed(2)}
                      </td>
                      <td className="py-3 pr-2 text-right">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            item.status === 'In Stock'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : item.status === 'Low Stock'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. REFILL REMINDERS */}
      {/* ========================================================================= */}
      {activeTab === 'refills' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-[#f0dac5] p-6 shadow-xs">
            <h2 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-brand" />
              <span>Refill Reminders</span>
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Patient refill records from `refill_reminders`.
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#f0dac5] p-5 shadow-xs space-y-3">
            {refillsList.length === 0 ? (
              <div className="py-10 text-center text-xs text-neutral-400">
                No refill reminders scheduled.
              </div>
            ) : (
              refillsList.map((rf) => (
                <div
                  key={rf.id}
                  className="p-4 bg-[#fdfaf6] border border-[#f0dac5] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-neutral-900">{rf.patient}</div>
                    <div className="text-[11px] text-neutral-500 font-mono">{rf.phone}</div>
                    <div className="text-xs font-semibold text-brand mt-1">{rf.medicine}</div>
                  </div>
                  <span className="px-3 py-1 bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold rounded-full">
                    {rf.dueDays || rf.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 8. DELIVERY DISPATCHES */}
      {/* ========================================================================= */}
      {activeTab === 'deliveries' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-[#f0dac5] p-6 shadow-xs">
            <h2 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
              <Truck className="w-5 h-5 text-brand" />
              <span>Delivery Dispatches</span>
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Active orders from `deliveries`.
            </p>
          </div>

          {deliveriesList.length === 0 ? (
            <div className="bg-white p-10 rounded-3xl border border-[#f0dac5] text-center text-xs text-neutral-400">
              No delivery dispatches found.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {deliveriesList.map((del) => (
                <div
                  key={del.id}
                  className="bg-white p-5 rounded-3xl border border-[#f0dac5] shadow-xs space-y-3 text-xs"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-neutral-900 text-sm">{del.patient}</h4>
                      <span className="font-mono text-[10px] text-neutral-400">
                        {del.id} {del.time ? `• ${del.time}` : ''}
                      </span>
                    </div>
                    <strong className="text-brand font-mono text-sm">{del.amount}</strong>
                  </div>

                  <div className="space-y-1 text-neutral-600">
                    {del.items && (
                      <div className="flex items-center gap-1.5">
                        <Pill className="w-3.5 h-3.5 text-neutral-400" /> {del.items}
                      </div>
                    )}
                    {del.address && (
                      <div className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />{' '}
                        {del.address}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 flex items-center justify-between text-[11px] font-bold text-neutral-500">
                    <span>Status: {del.status}</span>
                    {del.patient && (
                      <button
                        type="button"
                        onClick={() => showToast(`Order ${del.id} marked for dispatch.`)}
                        className="px-4 py-2 bg-brand hover:bg-brand-hover text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer"
                      >
                        Dispatch
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}