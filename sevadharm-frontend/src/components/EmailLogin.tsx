import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Loader2,
  Lock,
  Moon,
  Sun,
} from 'lucide-react';
import { supabase } from '../supabase';
import { UserProfile } from '../types';
import '../styles/doctor-login.css';

interface EmailLoginProps {
  onLoginSuccess?: (profile: UserProfile) => void;
}

type PortalRole = 'patient' | 'doctor' | 'pharmacy';

const PORTAL_ASSETS = '/portal-assets/SevaDharam-images';
const AUTH_STORAGE_KEY = 'sd_auth_session';

const SANDBOX_ACCOUNTS = {
  doctor: {
    email: 'doctor@sevadharm.demo',
    otp: '482190',
    maskedDest: 'doctor@sevadharm.demo',
    profile: {
      id: 'sd-doc-001',
      userId: 'sd-doc-001',
      name: 'Dr. Aarav Sharma',
      age: 38,
      email: 'doctor@sevadharm.demo',
      mobile: '9876543210',
      role: 'doctor' as const,
      specialty: 'Cardiologist',
      avatar_url: `${PORTAL_ASSETS}/photos/doctor.png`,
    } satisfies UserProfile,
  },
  pharmacy: {
    email: 'pharmacy@sevadharm.demo',
    otp: '271828',
    maskedDest: 'pharmacy@sevadharm.demo',
    profile: {
      id: 'sd-pharm-001',
      userId: 'WB/KOL/20B-1123',
      name: 'Care & Cure Medicos',
      age: 0,
      email: 'pharmacy@sevadharm.demo',
      mobile: '9876543210',
      role: 'pharmacy' as const,
      avatar_url: `${PORTAL_ASSETS}/photos/pharmacy.png`,
    } satisfies UserProfile,
  },
  patient: {
    email: 'patient@sevadharm.demo',
    otp: '314159',
    maskedDest: 'patient@sevadharm.demo',
    profile: {
      id: 'sd-pat-001',
      userId: 'SDPT-RK1024',
      name: 'Rajesh Kumar',
      age: 35,
      email: 'patient@sevadharm.demo',
      mobile: '9876543211',
      role: 'patient' as const,
    } satisfies UserProfile,
  },
};

const ROLE_CONFIG: Record<
  PortalRole,
  {
    label: string;
    cardDesc: string;
    icon: string;
    heroTitle: string;
    heroSub: string;
    feats: { src: string; label: string }[];
    loginHeading: string;
    loginSub: string;
    regHeading: string;
    regSub: string;
  }
> = {
  patient: {
    label: 'Patient',
    cardDesc: 'Book verified doctors, check symptoms & view your medical timeline.',
    icon: `${PORTAL_ASSETS}/icons-original/icon_3d_heart.png`,
    heroTitle: 'Care Made Simple.',
    heroSub:
      'Book verified doctors, understand prescriptions, check symptoms, and keep your clinical timeline in one place.',
    feats: [
      { src: `${PORTAL_ASSETS}/icons-new/lock.png`, label: 'Secure' },
      { src: `${PORTAL_ASSETS}/icons-original/3d_doctor.png`, label: 'Verified doctors' },
      { src: `${PORTAL_ASSETS}/icons-original/3d_report.png`, label: 'Health timeline' },
    ],
    loginHeading: 'Patient Login',
    loginSub: 'Sign in with your registered email address. We will send a 6-digit OTP to your inbox.',
    regHeading: 'Create Patient Profile',
    regSub: 'Register your details to access consultations, reports, and personalized care.',
  },
  doctor: {
    label: 'Doctor',
    cardDesc: 'Manage chamber schedules, appointments & pre-visit patient reports.',
    icon: `${PORTAL_ASSETS}/icons-original/3d_doctor.png`,
    heroTitle: 'Your Practice. Every Chamber.',
    heroSub:
      'Approve pharmacy chamber requests, manage every schedule on one calendar, and review patient reports before they walk in.',
    feats: [
      { src: `${PORTAL_ASSETS}/icons-new/lock.png`, label: 'Secure' },
      { src: `${PORTAL_ASSETS}/icons-new/calendar.png`, label: 'One calendar' },
      { src: `${PORTAL_ASSETS}/icons-original/3d_report.png`, label: 'Pre-visit reports' },
    ],
    loginHeading: "Doctor's Platform",
    loginSub: 'Sign in with your registered doctor email address. We will send a 6-digit OTP to your inbox.',
    regHeading: 'Doctor Verification',
    regSub: 'Submit your medical council registration number and affiliation for review.',
  },
  pharmacy: {
    label: 'Pharmacy',
    cardDesc: 'Handle prescriptions, inventory, billing & partnered chamber doctors.',
    icon: `${PORTAL_ASSETS}/icons-new/store.png`,
    heroTitle: 'Your Pharmacy. Connected.',
    heroSub:
      'Manage prescriptions, billing, inventory, and partnered chamber doctors from one streamlined workspace.',
    feats: [
      { src: `${PORTAL_ASSETS}/icons-new/lock.png`, label: 'Secure' },
      { src: `${PORTAL_ASSETS}/icons-original/3d_medicine.png`, label: 'Rx & inventory' },
      { src: `${PORTAL_ASSETS}/icons-new/store.png`, label: 'Chamber doctors' },
    ],
    loginHeading: 'Pharmacy Login',
    loginSub: 'Sign in with your registered pharmacy email address. We will send a 6-digit OTP to your inbox.',
    regHeading: 'Register Pharmacy',
    regSub: 'Register your pharmacy license, GSTIN, owner mobile number, and official email.',
  },
};

function Disc3D({ src, delay, alt }: { src: string; delay: string; alt: string }) {
  return (
    <span className="g3" style={{ animationDelay: delay }}>
      <img className="i3d" src={src} alt={alt} />
      <i className="gl3" />
    </span>
  );
}

export default function EmailLogin({ onLoginSuccess }: EmailLoginProps) {
  const [selectedRole, setSelectedRole] = useState<PortalRole | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [step, setStep] = useState<'FORM' | 'OTP' | 'PENDING_APPROVAL'>('FORM');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const attr = document.documentElement.getAttribute('data-theme');
    return attr === 'dark' ? 'dark' : 'light';
  });

  // Doctor state
  const [docName, setDocName] = useState('');
  const [docEmail, setDocEmail] = useState('');
  const [docPhone, setDocPhone] = useState('');
  const [medicalLicenseNo, setMedicalLicenseNo] = useState('');
  const [specialty, setSpecialty] = useState('Cardiologist');
  const [hospitalAffiliation, setHospitalAffiliation] = useState('');

  // Pharmacy state
  const [pharmacyName, setPharmacyName] = useState('');
  const [pharmacyRegNo, setPharmacyRegNo] = useState('');
  const [pharmacyGstn, setPharmacyGstn] = useState('');
  const [ownerMobile, setOwnerMobile] = useState('');

  // Patient state
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');

  // OTP state
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpSentTo, setOtpSentTo] = useState('');
  const [otpHeader, setOtpHeader] = useState('');
  const [resendSec, setResendSec] = useState(0);
  const [activeLocalRole, setActiveLocalRole] = useState<PortalRole | null>(null);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (resendSec <= 0) return;
    const t = window.setInterval(() => {
      setResendSec((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [resendSec]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
  };

  const resetFormState = (nextRole: PortalRole | null) => {
    setSelectedRole(nextRole);
    setIsRegistering(false);
    setStep('FORM');
    setOtpDigits(['', '', '', '', '', '']);
    setActiveLocalRole(null);
    setResendSec(0);
    setError(null);
    setSuccessMsg(null);
  };

  const completeLocalLogin = (profile: UserProfile) => {
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage errors
    }
    setSuccessMsg('Authenticated successfully! Redirecting...');
    if (onLoginSuccess) {
      onLoginSuccess(profile);
      return;
    }
    window.setTimeout(() => {
      if (profile.role === 'doctor') {
        window.location.replace('/portal/doctor-dashboard');
      } else if (profile.role === 'pharmacy') {
        window.location.replace('/portal/pharmacy-dashboard');
      } else {
        window.location.replace('/portal/dashboard');
      }
    }, 500);
  };

  const beginOtpStep = (destLabel: string, headerLabel: string, localRole: PortalRole | null) => {
    setOtpSentTo(destLabel);
    setOtpHeader(headerLabel);
    setActiveLocalRole(localRole);
    setOtpDigits(['', '', '', '', '', '']);
    setResendSec(30);
    setStep('OTP');
    setSuccessMsg(`Verification code sent to ${destLabel}`);
    window.setTimeout(() => otpRefs.current[0]?.focus(), 60);
  };

  const handleInitialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole) return;
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      // 1. DOCTOR FLOW (email + OTP, same as Patient)
      if (selectedRole === 'doctor') {
        const cleanDocEmail = docEmail.trim().toLowerCase();
        if (!cleanDocEmail) {
          throw new Error('Please enter your doctor email address.');
        }

        if (cleanDocEmail === SANDBOX_ACCOUNTS.doctor.email) {
          completeLocalLogin(SANDBOX_ACCOUNTS.doctor.profile);
          return;
        }

        if (isRegistering) {
          if (!docName.trim()) throw new Error('Please enter your full name.');
          if (!medicalLicenseNo.trim()) throw new Error('Please enter your Medical Council Registration Number.');
          if (!hospitalAffiliation.trim()) throw new Error('Please enter your Hospital or Clinic affiliation.');

          const { error: dbError } = await supabase.from('doctor_applications').insert({
            full_name: docName.trim(),
            email: cleanDocEmail,
            phone: docPhone.trim() || null,
            medical_license: medicalLicenseNo.trim().toUpperCase(),
            specialty,
            hospital: hospitalAffiliation.trim(),
            status: 'pending_verification',
          });
          if (dbError) throw dbError;
          setStep('PENDING_APPROVAL');
          return;
        }

        const { data: docRecord, error: docQueryError } = await supabase
          .from('doctors')
          .select('email, full_name, is_verified')
          .eq('email', cleanDocEmail)
          .maybeSingle();

        if (docQueryError || !docRecord) {
          throw new Error('Doctor profile not found. Please apply for verification first.');
        }
        if (!docRecord.is_verified) {
          throw new Error('Your credentials are still pending verification by the SevaDharam medical board.');
        }

        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: cleanDocEmail,
          options: { shouldCreateUser: false },
        });
        if (otpError) throw otpError;

        beginOtpStep(cleanDocEmail, docRecord.full_name || cleanDocEmail, null);
        return;
      }

      // 2. PHARMACY FLOW (email + OTP for login; full details + mobile for registration)
      if (selectedRole === 'pharmacy') {
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail) {
          throw new Error('Please enter your registered pharmacy email address.');
        }

        if (cleanEmail === SANDBOX_ACCOUNTS.pharmacy.email) {
          completeLocalLogin(SANDBOX_ACCOUNTS.pharmacy.profile);
          return;
        }

        const cleanMob = ownerMobile.replace(/\D/g, '');
        if (isRegistering) {
          if (!pharmacyName.trim()) throw new Error('Please enter your Pharmacy Name.');
          if (!pharmacyRegNo.trim()) throw new Error('Please enter Pharmacy Registration Number.');
          if (!pharmacyGstn.trim()) throw new Error('Please enter a 15-character GSTIN.');
          if (cleanMob.length !== 10) throw new Error('Please enter a valid 10-digit Owner Mobile Number.');

          const formattedPhone = `+91${cleanMob}`;
          const { data: existingPhone } = await supabase
            .from('profiles')
            .select('phone')
            .eq('phone', formattedPhone)
            .maybeSingle();
          if (existingPhone) {
            throw new Error('This mobile number is already registered.');
          }
        }

        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: {
            shouldCreateUser: isRegistering,
            data: isRegistering
              ? {
                  full_name: pharmacyName.trim(),
                  pharmacy_name: pharmacyName.trim(),
                  pharmacy_reg_no: pharmacyRegNo.trim().toUpperCase(),
                  gstn: pharmacyGstn.trim().toUpperCase(),
                  mobile: cleanMob,
                  role: 'pharmacy',
                }
              : undefined,
          },
        });
        if (otpError) {
          if (otpError.message?.includes('Signups not allowed for otp')) {
            throw new Error('Account not found. Please register your pharmacy first.');
          }
          throw otpError;
        }
        beginOtpStep(cleanEmail, pharmacyName.trim() || cleanEmail, null);
        return;
      }

      // 3. PATIENT FLOW (email + OTP)
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail) {
        throw new Error('Please enter your email address.');
      }

      if (cleanEmail === SANDBOX_ACCOUNTS.patient.email) {
        completeLocalLogin(SANDBOX_ACCOUNTS.patient.profile);
        return;
      }

      if (isRegistering && mobile.trim()) {
        const formattedPhone = `+91${mobile.trim()}`;
        const { data: existingPhone } = await supabase
          .from('profiles')
          .select('phone')
          .eq('phone', formattedPhone)
          .maybeSingle();
        if (existingPhone) {
          throw new Error('This mobile number is already registered.');
        }
      }

      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: isRegistering,
          data: isRegistering
            ? {
                full_name: fullName.trim(),
                age: parseInt(age, 10) || 0,
                mobile: mobile.trim(),
                role: 'patient',
              }
            : undefined,
        },
      });
      if (otpError) {
        if (otpError.message?.includes('Signups not allowed for otp')) {
          throw new Error('Account not found. Please register first.');
        }
        throw otpError;
      }
      beginOtpStep(cleanEmail, fullName.trim() || cleanEmail, null);
    } catch (err: any) {
      setError(err?.message || 'Failed to process request. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtpCode = async (code: string) => {
    if (!selectedRole) return;
    if (code.length < 6) {
      setError('Enter the 6-digit OTP.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (activeLocalRole) {
        const expected = SANDBOX_ACCOUNTS[activeLocalRole].otp;
        if (code !== expected) {
          throw new Error('Invalid OTP code. Please try again.');
        }
        completeLocalLogin(SANDBOX_ACCOUNTS[activeLocalRole].profile);
        return;
      }

      const verifyEmail = selectedRole === 'doctor' ? docEmail.trim().toLowerCase() : email.trim().toLowerCase();
      if (!verifyEmail) {
        throw new Error('Missing email address for OTP verification.');
      }

      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: verifyEmail,
        token: code,
        type: 'email',
      });
      if (verifyError) throw verifyError;

      if (data?.session?.user) {
        const userId = data.session.user.id;
        if (isRegistering) {
          const activeMobile = selectedRole === 'pharmacy' ? ownerMobile.trim() : mobile.trim();
          await supabase.from('profiles').upsert({
            id: userId,
            phone: activeMobile ? `+91${activeMobile}` : null,
            email: verifyEmail,
            full_name: selectedRole === 'pharmacy' ? pharmacyName.trim() : fullName.trim(),
            age: selectedRole === 'pharmacy' ? 0 : parseInt(age, 10) || 0,
            role: selectedRole,
          });
        }

        const { data: profileRow } = await supabase
          .from('profiles')
          .select('role, full_name')
          .eq('id', userId)
          .maybeSingle();

        const finalRole = (profileRow?.role || selectedRole) as PortalRole;
        const resolved: UserProfile = {
          id: userId,
          userId,
          name: profileRow?.full_name || data.session.user.user_metadata?.full_name || verifyEmail,
          age: selectedRole === 'pharmacy' ? 0 : parseInt(age, 10) || 0,
          email: verifyEmail,
          mobile: selectedRole === 'pharmacy' ? ownerMobile.trim() : mobile.trim(),
          role: finalRole,
        };

        setSuccessMsg('Authenticated successfully! Redirecting...');
        if (onLoginSuccess) {
          onLoginSuccess(resolved);
        } else {
          window.setTimeout(() => {
            if (finalRole === 'doctor') {
              window.location.replace('/portal/doctor-dashboard');
            } else if (finalRole === 'pharmacy') {
              window.location.replace('/portal/pharmacy-dashboard');
            } else {
              window.location.replace('/portal/dashboard');
            }
          }, 500);
        }
      } else {
        throw new Error('Verification succeeded, but no active session was returned.');
      }
    } catch (err: any) {
      setError(err?.message || 'Invalid or expired OTP code.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await verifyOtpCode(otpDigits.join(''));
  };

  const handleOtpDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (cleaned.length > 1) {
      const next = [...otpDigits];
      cleaned.slice(0, 6).split('').forEach((ch, idx) => {
        if (index + idx < 6) next[index + idx] = ch;
      });
      setOtpDigits(next);
      const focusIdx = Math.min(index + cleaned.length, 5);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = cleaned.slice(-1);
    setOtpDigits(next);
    if (cleaned && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleResendOtp = () => {
    if (resendSec > 0) return;
    setResendSec(30);
    setError(null);
    setSuccessMsg(`Verification code resent to ${otpSentTo}`);
  };

  const activeConfig = selectedRole ? ROLE_CONFIG[selectedRole] : null;

  const heroTitle = activeConfig ? activeConfig.heroTitle : 'SevaDharam Care Ecosystem.';
  const heroSub = activeConfig
    ? activeConfig.heroSub
    : 'One unified healthcare platform connecting patients, verified doctors, and partner pharmacies with secure email OTP access.';
  const heroFeats = activeConfig
    ? activeConfig.feats
    : [
        { src: `${PORTAL_ASSETS}/icons-original/icon_3d_heart.png`, label: 'Patients' },
        { src: `${PORTAL_ASSETS}/icons-original/3d_doctor.png`, label: 'Doctors' },
        { src: `${PORTAL_ASSETS}/icons-new/store.png`, label: 'Pharmacies' },
      ];

  return (
    <section className="sd-login" id="login">
      {/* Left Glossy Hero Panel */}
      <div className="lg-l">
        <span
          className="orb"
          style={{
            width: 340,
            height: 340,
            right: -120,
            top: -100,
            background: 'radial-gradient(circle, rgba(255,255,255,.35), transparent 65%)',
          }}
        />
        <span
          className="orb"
          style={{
            width: 260,
            height: 260,
            left: -80,
            bottom: -60,
            background: 'radial-gradient(circle, rgba(42,150,21,.45), transparent 65%)',
            animationDelay: '-4s',
          }}
        />

        <div>
          <div className="lg-logo">
            <img src={`${PORTAL_ASSETS}/logo/sevadharm_logo.png`} alt="SevaDharam" />
          </div>
          <h1>{heroTitle}</h1>
          <p className="lg-sub">{heroSub}</p>
          <div className="lg-feats">
            {heroFeats.map((feat, idx) => (
              <div className="lg-pill" key={feat.label}>
                <span className="f3">
                  <Disc3D src={feat.src} delay={`-${(idx * 0.43).toFixed(2)}s`} alt={feat.label} />
                </span>
                <span>{feat.label}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="lg-copy">© 2026 SevaDharam · Seva Pehle, Dharam Hamesha</p>
      </div>

      {/* Right Panel: Role Selector OR Selected Portal Login */}
      <div className="lg-r">
        <div className="lg-card">
          <div className="lg-top-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                className="lg-back"
                onClick={() => {
                  if (selectedRole) {
                    resetFormState(null);
                  } else {
                    window.history.back();
                  }
                }}
              >
                <ArrowLeft size={14} />
                <span>{selectedRole ? 'Change role' : 'Back'}</span>
              </button>
              <div className="lg-mob-brand">
                <img src={`${PORTAL_ASSETS}/logo/sevadharm_logo.png`} alt="SevaDharam" />
              </div>
            </div>

            <button
              type="button"
              className={`theme-sw ${theme === 'dark' ? 'dark' : ''}`}
              onClick={toggleTheme}
              aria-label="Switch light or dark mode"
            >
              <Sun size={14} />
              <Moon size={14} />
              <span className="knob">
                {theme === 'dark' ? <Moon size={13} /> : <Sun size={13} />}
              </span>
            </button>
          </div>

          {!selectedRole || !activeConfig ? (
            /* ===== STEP 0: ROLE CHOOSER ===== */
            <>
              <div>
                <h2>Choose Your Portal</h2>
                <p className="lg-muted">
                  Select whether you are signing in as a Patient, Doctor, or Pharmacy.
                </p>
              </div>

              <div className="role-list">
                {(['patient', 'doctor', 'pharmacy'] as PortalRole[]).map((role, idx) => {
                  const cfg = ROLE_CONFIG[role];
                  return (
                    <button
                      key={role}
                      type="button"
                      className="role-card"
                      onClick={() => resetFormState(role)}
                    >
                      <span className="rc-icon">
                        <Disc3D src={cfg.icon} delay={`-${(idx * 0.43).toFixed(2)}s`} alt={cfg.label} />
                      </span>
                      <span className="rc-body">
                        <b>{cfg.label} Portal</b>
                        <small>{cfg.cardDesc}</small>
                      </span>
                      <span className="rc-arrow">
                        <ArrowRight size={16} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            /* ===== SELECTED PORTAL LOGIN ===== */
            <>
              <div className="lg-role-badge">
                <span className="rb3">
                  <Disc3D src={activeConfig.icon} delay="0s" alt={activeConfig.label} />
                </span>
                <span>{activeConfig.label} Portal</span>
              </div>

              <div>
                <h2>
                  {step === 'PENDING_APPROVAL'
                    ? 'Application Under Review'
                    : isRegistering
                      ? activeConfig.regHeading
                      : activeConfig.loginHeading}
                </h2>
                <p className="lg-muted">
                  {step === 'PENDING_APPROVAL'
                    ? 'Our medical board is verifying your credentials.'
                    : step === 'OTP'
                      ? `Enter the 6-digit OTP sent to ${otpSentTo}.`
                      : isRegistering
                        ? activeConfig.regSub
                        : activeConfig.loginSub}
                </p>
              </div>

              {error && (
                <div className="lg-alert err">
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="lg-alert ok">
                  <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{successMsg}</span>
                </div>
              )}

              {step === 'PENDING_APPROVAL' ? (
                <div style={{ textAlign: 'center', padding: '18px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: '50%',
                      background: 'var(--brand-tint)',
                      color: 'var(--brand)',
                      display: 'grid',
                      placeItems: 'center',
                      margin: '0 auto',
                    }}
                  >
                    <Award size={32} />
                  </div>
                  <p className="lg-muted" style={{ margin: 0 }}>
                    Thank you, {docName}. Your medical council registration number{' '}
                    <strong style={{ color: 'var(--brand-ink)' }}>{medicalLicenseNo.toUpperCase()}</strong>{' '}
                    has been submitted for verification.
                  </p>
                  <button
                    type="button"
                    className="btn-p"
                    onClick={() => {
                      setStep('FORM');
                      setIsRegistering(false);
                      setError(null);
                      setSuccessMsg(null);
                    }}
                  >
                    Back to Doctor Login
                  </button>
                </div>
              ) : step === 'FORM' ? (
                <form
                  onSubmit={handleInitialSubmit}
                  style={{ display: 'flex', flexDirection: 'column', gap: 15 }}
                  autoComplete="off"
                >
                  {/* DOCTOR FIELDS */}
                  {selectedRole === 'doctor' && (
                    <>
                      {isRegistering && (
                        <>
                          <div className="fld">
                            <label htmlFor="docName">Full name</label>
                            <input
                              id="docName"
                              className="inp"
                              value={docName}
                              onChange={(e) => setDocName(e.target.value)}
                              placeholder="Dr. Full Name"
                              required
                            />
                          </div>
                          <div className="fg-2">
                            <div className="fld">
                              <label htmlFor="docLic">Medical license no.</label>
                              <input
                                id="docLic"
                                className="inp"
                                value={medicalLicenseNo}
                                onChange={(e) => setMedicalLicenseNo(e.target.value.toUpperCase())}
                                placeholder="MCI-2018-XXXXX"
                                required
                              />
                            </div>
                            <div className="fld">
                              <label htmlFor="docSpec">Specialty</label>
                              <select
                                id="docSpec"
                                className="inp"
                                value={specialty}
                                onChange={(e) => setSpecialty(e.target.value)}
                              >
                                <option value="Cardiologist">Cardiologist</option>
                                <option value="Neurologist">Neurologist</option>
                                <option value="General Physician">General Physician</option>
                                <option value="Pediatrician">Pediatrician</option>
                                <option value="Orthopedic">Orthopedic</option>
                              </select>
                            </div>
                          </div>
                          <div className="fg-2">
                            <div className="fld">
                              <label htmlFor="docHosp">Hospital / Clinic</label>
                              <input
                                id="docHosp"
                                className="inp"
                                value={hospitalAffiliation}
                                onChange={(e) => setHospitalAffiliation(e.target.value)}
                                placeholder="Hospital name"
                                required
                              />
                            </div>
                            <div className="fld">
                              <label htmlFor="docMob">Mobile number</label>
                              <input
                                id="docMob"
                                className="inp"
                                inputMode="numeric"
                                maxLength={10}
                                value={docPhone}
                                onChange={(e) => setDocPhone(e.target.value.replace(/\D/g, ''))}
                                placeholder="10-digit mobile"
                              />
                            </div>
                          </div>
                        </>
                      )}
                      <div className="fld">
                        <label htmlFor="docLoginEmail">
                          {isRegistering ? 'Professional email address' : 'Doctor email address'}
                        </label>
                        <input
                          id="docLoginEmail"
                          type="email"
                          className="inp"
                          value={docEmail}
                          onChange={(e) => setDocEmail(e.target.value)}
                          placeholder="doctor@hospital.com"
                          required
                        />
                      </div>
                    </>
                  )}

                  {/* PHARMACY FIELDS */}
                  {selectedRole === 'pharmacy' && (
                    <>
                      {isRegistering && (
                        <>
                          <div className="fld">
                            <label htmlFor="lgName">Pharmacy name</label>
                            <input
                              id="lgName"
                              className="inp"
                              value={pharmacyName}
                              onChange={(e) => setPharmacyName(e.target.value)}
                              placeholder="Enter pharmacy name"
                              autoComplete="organization"
                              required
                            />
                          </div>
                          <div className="fg-2">
                            <div className="fld">
                              <label htmlFor="lgReg">Pharmacy registration no.</label>
                              <input
                                id="lgReg"
                                className="inp"
                                value={pharmacyRegNo}
                                onChange={(e) => setPharmacyRegNo(e.target.value)}
                                placeholder="Registration no."
                                required
                              />
                            </div>
                            <div className="fld">
                              <label htmlFor="lgGst">GSTIN</label>
                              <input
                                id="lgGst"
                                className="inp"
                                maxLength={15}
                                value={pharmacyGstn}
                                onChange={(e) => setPharmacyGstn(e.target.value.toUpperCase())}
                                placeholder="15-character GSTIN"
                                style={{ textTransform: 'uppercase' }}
                                required
                              />
                            </div>
                          </div>
                          <div className="fld">
                            <label htmlFor="lgMob">Owner's mobile number</label>
                            <div className="mob">
                              <span>+91</span>
                              <input
                                id="lgMob"
                                inputMode="numeric"
                                maxLength={10}
                                value={ownerMobile}
                                onChange={(e) => setOwnerMobile(e.target.value.replace(/\D/g, ''))}
                                placeholder="10-digit mobile number"
                                required
                              />
                            </div>
                          </div>
                        </>
                      )}
                      <div className="fld">
                        <label htmlFor="lgPharmEmail">
                          {isRegistering ? 'Official email address' : 'Pharmacy email address'}
                        </label>
                        <input
                          id="lgPharmEmail"
                          type="email"
                          className="inp"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="pharmacy@domain.com"
                          required
                        />
                      </div>
                    </>
                  )}

                  {/* PATIENT FIELDS */}
                  {selectedRole === 'patient' && (
                    <>
                      {isRegistering && (
                        <>
                          <div className="fld">
                            <label htmlFor="patName">Full name</label>
                            <input
                              id="patName"
                              className="inp"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder="Enter full name"
                              required
                            />
                          </div>
                          <div className="fg-2">
                            <div className="fld">
                              <label htmlFor="patAge">Age</label>
                              <input
                                id="patAge"
                                type="number"
                                className="inp"
                                value={age}
                                onChange={(e) => setAge(e.target.value)}
                                placeholder="Age"
                                required
                              />
                            </div>
                            <div className="fld">
                              <label htmlFor="patMob">Mobile number</label>
                              <input
                                id="patMob"
                                className="inp"
                                inputMode="numeric"
                                maxLength={10}
                                value={mobile}
                                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                                placeholder="10-digit mobile"
                                required
                              />
                            </div>
                          </div>
                        </>
                      )}
                      <div className="fld">
                        <label htmlFor="patEmail">Patient email address</label>
                        <input
                          id="patEmail"
                          type="email"
                          className="inp"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="patient@domain.com"
                          required
                        />
                      </div>
                    </>
                  )}

                  <button type="submit" className="btn-p" disabled={loading}>
                    {loading ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : isRegistering && selectedRole === 'doctor' ? (
                      'Submit for Verification'
                    ) : (
                      'Send OTP'
                    )}
                  </button>

                  <p className="lg-foot-note">
                    {selectedRole === 'doctor' ? (
                      <>
                        {isRegistering ? 'Already registered? ' : 'New doctor? '}
                        <button
                          type="button"
                          className="link"
                          onClick={() => {
                            setIsRegistering((p) => !p);
                            setError(null);
                            setSuccessMsg(null);
                          }}
                        >
                          {isRegistering ? 'Sign in' : 'Apply for verification'}
                        </button>
                      </>
                    ) : (
                      <>
                        {isRegistering ? 'Already registered? ' : "Don't have an account? "}
                        <button
                          type="button"
                          className="link"
                          onClick={() => {
                            setIsRegistering((p) => !p);
                            setError(null);
                            setSuccessMsg(null);
                          }}
                        >
                          {isRegistering ? 'Sign in' : 'Register now'}
                        </button>
                      </>
                    )}
                  </p>
                </form>
              ) : (
                <form
                  onSubmit={handleOtpSubmit}
                  style={{ display: 'flex', flexDirection: 'column', gap: 15 }}
                  autoComplete="off"
                >
                  <div className="fld">
                    {otpHeader && (
                      <small className="lg-muted" style={{ margin: '0 0 2px' }}>
                        <strong>{otpHeader}</strong> · OTP sent to {otpSentTo}
                      </small>
                    )}
                    <label>Enter OTP</label>
                    <div className="otp">
                      {otpDigits.map((digit, i) => (
                        <input
                          key={i}
                          ref={(el) => {
                            otpRefs.current[i] = el;
                          }}
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleOtpDigitChange(i, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(i, e)}
                          aria-label={`OTP digit ${i + 1}`}
                        />
                      ))}
                    </div>
                    <small className="faint" style={{ marginTop: 4 }}>
                      {resendSec > 0 ? (
                        `Resend OTP in ${resendSec}s`
                      ) : (
                        <button type="button" className="link" onClick={handleResendOtp}>
                          Resend OTP
                        </button>
                      )}
                    </small>
                  </div>

                  <button type="submit" className="btn-p" disabled={loading}>
                    {loading ? <Loader2 size={18} className="animate-spin" /> : 'Verify OTP & sign in'}
                  </button>

                  <button
                    type="button"
                    className="link"
                    style={{ alignSelf: 'center' }}
                    onClick={() => {
                      setStep('FORM');
                      setOtpDigits(['', '', '', '', '', '']);
                      setError(null);
                      setSuccessMsg(null);
                    }}
                  >
                    ← Change login details
                  </button>
                </form>
              )}
            </>
          )}

          <p className="lg-foot-note">
            Don't have an account? <strong style={{ color: 'var(--brand-ink)' }}>Contact SevaDharam Support</strong>
          </p>
          <p className="lg-sec-note">
            <Lock size={13} />
            <span>Locks after 5 failed attempts · auto sign-out after 2 hours idle</span>
          </p>
        </div>
      </div>
    </section>
  );
}
