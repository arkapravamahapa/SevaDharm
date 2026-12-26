import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from './supabase';
import {
  ShieldCheck, LogOut, ArrowRight, User, Edit, X, Home, ChevronRight, UserCheck, Sparkles
} from 'lucide-react';
import { Booking, UserProfile } from './types';
import LandingPage from './components/LandingPage';
import BlogsPage from './components/BlogsPage';
import LegalPage from './components/LegalPage';
import EmailLogin from './components/EmailLogin';
import AuthModal from './components/AuthModal';
import SevaAIBot from './components/SevaAIBot';
import DoctorsSection from './components/DoctorsSection';
import SymptomChecker from './components/SymptomChecker';
import PrescriptionAnalyzer from './components/PrescriptionAnalyzer';
import HospitalLocator from './components/HospitalLocator';
import MedicineStore from './components/MedicineStore';
import DiagnosticCenter from './components/DiagnosticCenter';
import MedicalHistoryView from './components/MedicalHistoryView';
import AdminPage from './components/AdminPage';
import UserProfileModal from './components/UserProfileModal';
import DoctorDashboard from './components/DoctorDashboard';
import PharmacyDashboard from './components/PharmacyDashboard';
import CompleteProfile from './components/CompleteProfile';
import AdminGuard from './components/AdminGuard';
import AdminVerificationDashboard from './components/AdminVerificationDashboard';
import MrCologistCorner from './components/MrCologistCorner';
import MaintenanceOverlay from './components/MaintenanceOverlay';

import iconTriage from '@/assets/icons/icon_triage.png';
import iconDoctor from '@/assets/icons/icon_doctor.png';
import iconPrescription from '@/assets/icons/icon_prescription.png';
import iconHospital from '@/assets/icons/icon_hospital.png';
import iconLab from '@/assets/icons/icon_lab.png';
import iconTranslator from '@/assets/icons/icon_translator.png';
import iconPassport from '@/assets/icons/icon_passport.png';
import iconProfile from '@/assets/icons/icon_profile.png';
import logoImg from '@/assets/logo.png';

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();

  const isPrivacyPage = location.pathname === '/privacy-policy' || location.pathname === '/privacy';
  const isTermsPage =
    location.pathname === '/terms-and-conditions' ||
    location.pathname === '/terms' ||
    location.pathname === '/terms-of-service';

  const activePage =
    location.pathname === '/blogs'
      ? 'blogs'
      : location.pathname === '/mrcologist'
        ? 'mrcologist'
        : location.pathname === '/login'
          ? 'login'
          : isPrivacyPage || isTermsPage
            ? 'legal'
            : location.pathname.startsWith('/portal')
              ? 'portal'
              : 'landing';

  const portalTab = location.pathname.startsWith('/portal/')
    ? location.pathname.split('/')[2] || 'dashboard'
    : 'dashboard';

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSevaAiOpen, setIsSevaAiOpen] = useState(false);
  const isUnderMaintenance = import.meta.env.VITE_MAINTENANCE_MODE === 'true';

  const [userBookings, setUserBookings] = useState<Booking[]>([]);
  const [specialtyFilter, setSpecialtyFilter] = useState('');

  const [isProfileViewOpen, setIsProfileViewOpen] = useState(false);
  const [isProfileEditOpen, setIsProfileEditOpen] = useState(false);
  const [activeModalSection, setActiveModalSection] = useState<'vitals' | 'habits' | 'lifestyle' | 'metrics'>('vitals');
  const [profileForm, setProfileForm] = useState({
    bloodGroup: '',
    allergies: '',
    chronicConditions: '',
    emergencyContact: '',
    smokingHabit: '' as 'Non-smoker' | 'Occasional' | 'Heavy' | '',
    drinkingHabit: '' as 'Non-drinker' | 'Social' | 'Regular' | '',
    stressLevel: '' as 'Low' | 'Medium' | 'High' | '',
    sleepHours: '' as number | '',
    activityLevel: '' as 'Sedentary' | 'Lightly Active' | 'Highly Active' | '',
    dietType: '' as 'Veg' | 'Non-Veg' | 'Vegan' | '',
    weight: '' as number | '',
    height: '' as number | '',
  });

  const normalizeUserProfile = (u: any): UserProfile | null => {
    if (!u) return null;
    return {
      ...u,
      id: u.id,
      userId: u.userId || u.id,
      name: u.name || u.full_name || u.email || 'User',
      email: u.email || '',
      mobile: u.mobile || '',
      role: u.role || 'patient',
    };
  };

  const handleUpdateCurrentUser = (updated: Partial<UserProfile>) => {
    setCurrentUser((prev) => (prev ? { ...prev, ...updated } : null));
  };

  useEffect(() => {
    const loadLocalSession = () => {
      try {
        const raw = localStorage.getItem('sd_auth_session');
        if (raw) return normalizeUserProfile(JSON.parse(raw));
      } catch {
        // Ignore invalid session data
      }
      return null;
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const u = normalizeUserProfile({
          id: session.user.id,
          name: session.user.user_metadata?.full_name || session.user.email || 'User',
          email: session.user.email || '',
          mobile: session.user.user_metadata?.mobile || '',
          role: session.user.user_metadata?.role || 'patient',
          avatar_url: session.user.user_metadata?.avatar_url,
        });
        setCurrentUser(u);
      } else {
        setCurrentUser(loadLocalSession());
      }
      setIsLoadingSession(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setCurrentUser((prev) =>
          normalizeUserProfile({
            ...prev,
            id: session.user.id,
            name: session.user.user_metadata?.full_name || session.user.email || prev?.name || 'User',
            email: session.user.email || '',
            mobile: session.user.user_metadata?.mobile || prev?.mobile || '',
            role: session.user.user_metadata?.role || prev?.role || 'patient',
          })
        );
      } else {
        setCurrentUser(loadLocalSession());
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (activePage === 'portal' && portalTab === 'dashboard') {
      if (currentUser?.role === 'doctor') {
        navigate('/portal/doctor-dashboard', { replace: true });
      } else if (currentUser?.role === 'pharmacy') {
        navigate('/portal/pharmacy-dashboard', { replace: true });
      }
    }
  }, [currentUser, activePage, portalTab, navigate]);

  useEffect(() => {
    if (currentUser && isProfileEditOpen) {
      setProfileForm({
        bloodGroup: currentUser.bloodGroup || '',
        allergies: currentUser.allergies || '',
        chronicConditions: currentUser.chronicConditions || '',
        emergencyContact: currentUser.emergencyContact || '',
        smokingHabit: currentUser.smokingHabit || '',
        drinkingHabit: currentUser.drinkingHabit || '',
        stressLevel: currentUser.stressLevel || '',
        sleepHours: currentUser.sleepHours || '',
        activityLevel: currentUser.activityLevel || '',
        dietType: currentUser.dietType || '',
        weight: currentUser.weight || '',
        height: currentUser.height || '',
      });
    }
  }, [isProfileEditOpen, currentUser]);

  const handleLoginSuccess = (profile: UserProfile) => {
    const normalized = normalizeUserProfile(profile);
    setCurrentUser(normalized);
    if (profile.role === 'doctor') {
      navigate('/portal/doctor-dashboard');
    } else if (profile.role === 'pharmacy') {
      navigate('/portal/pharmacy-dashboard');
    } else {
      navigate('/portal/dashboard');
    }
  };

  const handleLogOut = async () => {
    try {
      localStorage.removeItem('sd_auth_session');
    } catch {
      // Ignore storage errors
    }
    await supabase.auth.signOut();
    setCurrentUser(null);
    navigate('/');
  };

  const handleAddBooking = (booking: Booking) => {
    setUserBookings((prev) => [booking, ...prev]);
  };

  const handleBookSpecialty = (specialty: string) => {
    setSpecialtyFilter(specialty);
    navigate('/portal/doctors');
    setIsSevaAiOpen(false);
  };

  const handleEnterModule = (tab: string) => {
    navigate(`/portal/${tab}`);
  };

  const handleSaveProfileExtras = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const updatedFields: Partial<UserProfile> = {
      bloodGroup: profileForm.bloodGroup || undefined,
      allergies: profileForm.allergies || undefined,
      chronicConditions: profileForm.chronicConditions || undefined,
      emergencyContact: profileForm.emergencyContact || undefined,
      smokingHabit: profileForm.smokingHabit || undefined,
      drinkingHabit: profileForm.drinkingHabit || undefined,
      stressLevel: profileForm.stressLevel || undefined,
      sleepHours: profileForm.sleepHours !== '' ? Number(profileForm.sleepHours) : undefined,
      activityLevel: profileForm.activityLevel || undefined,
      dietType: profileForm.dietType || undefined,
      weight: profileForm.weight !== '' ? Number(profileForm.weight) : undefined,
      height: profileForm.height !== '' ? Number(profileForm.height) : undefined,
    };

    if (currentUser.id) {
      await supabase
        .from('profiles')
        .update({
          blood_group: updatedFields.bloodGroup ?? null,
          allergies: updatedFields.allergies ?? null,
          chronic_conditions: updatedFields.chronicConditions ?? null,
          emergency_contact: updatedFields.emergencyContact ?? null,
          smoking_habit: updatedFields.smokingHabit ?? null,
          drinking_habit: updatedFields.drinkingHabit ?? null,
          stress_level: updatedFields.stressLevel ?? null,
          sleep_hours: updatedFields.sleepHours ?? null,
          activity_level: updatedFields.activityLevel ?? null,
          diet_type: updatedFields.dietType ?? null,
          weight_kg: updatedFields.weight ?? null,
          height_cm: updatedFields.height ?? null,
        })
        .eq('id', currentUser.id);
    }

    setCurrentUser({
      ...currentUser,
      ...updatedFields,
    });
    setIsProfileEditOpen(false);
  };

  const calculateProfileCompletion = () => {
    if (!currentUser) return 0;
    const fields: (keyof UserProfile)[] = [
      'bloodGroup',
      'allergies',
      'chronicConditions',
      'emergencyContact',
      'smokingHabit',
      'drinkingHabit',
      'stressLevel',
      'sleepHours',
      'activityLevel',
      'dietType',
      'weight',
      'height',
    ];
    let completedCount = 0;
    fields.forEach((f) => {
      const val = currentUser[f];
      if (val !== undefined && val !== null && val !== '' && val !== 'None') {
        completedCount++;
      }
    });
    const baseFieldsCount = 4;
    const totalFieldsCount = fields.length + baseFieldsCount;
    return Math.round(((baseFieldsCount + completedCount) / totalFieldsCount) * 100);
  };

  const completionPercent = calculateProfileCompletion();

  if (isLoadingSession) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center justify-center space-y-4">
        <div className="w-8 h-8 border-4 border-[#f07b43] border-t-transparent rounded-full animate-spin" />
        <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest">
          Loading Secure Session...
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col font-sans antialiased relative">
      {isUnderMaintenance && <MaintenanceOverlay />}

      <AnimatePresence>
        {isAuthModalOpen && (
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={() => setIsAuthModalOpen(false)}
            onLoginSuccess={handleLoginSuccess}
          />
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {activePage === 'landing' ? (
          <motion.div
            key="landing-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <LandingPage
              onEnterApp={() => {
                if (!currentUser) {
                  navigate('/login');
                } else if (currentUser.role === 'doctor') {
                  navigate('/portal/doctor-dashboard');
                } else if (currentUser.role === 'pharmacy') {
                  navigate('/portal/pharmacy-dashboard');
                } else {
                  navigate('/portal/dashboard');
                }
              }}
              onEnterModule={(tab) => {
                if (!currentUser && tab !== 'symptoms' && tab !== 'hospitals') {
                  navigate('/login');
                } else {
                  handleEnterModule(tab);
                }
              }}
              onTriggerAuth={() => navigate('/login')}
              currentUser={currentUser}
              onLogOut={handleLogOut}
              onEnterBlogs={() => navigate('/blogs')}
              onEnterMrCologist={() => navigate('/mrcologist')}
              onEnterLegal={(tab) => {
                if (tab === 'privacy') {
                  navigate('/privacy-policy');
                } else {
                  navigate('/terms-and-conditions');
                }
              }}
            />
          </motion.div>
        ) : activePage === 'login' ? (
          <motion.div
            key="login-view"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex-1 flex flex-col min-h-screen"
          >
            <EmailLogin onLoginSuccess={handleLoginSuccess} />
          </motion.div>
        ) : activePage === 'blogs' ? (
          <motion.div
            key="blogs-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col min-h-screen"
          >
            <BlogsPage onBack={() => navigate('/')} onArticleClick={() => {}} />
          </motion.div>
        ) : activePage === 'mrcologist' ? (
          <motion.div
            key="mrcologist-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col min-h-screen"
          >
            <MrCologistCorner onBack={() => navigate('/')} />
          </motion.div>
        ) : activePage === 'legal' ? (
          <motion.div
            key="legal-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col min-h-screen"
          >
            <LegalPage
              initialTab={isTermsPage ? 'terms' : 'privacy'}
              onBack={() => navigate('/')}
              onNavigateTab={(tab) => {
                if (tab === 'privacy') {
                  navigate('/privacy-policy');
                } else {
                  navigate('/terms-and-conditions');
                }
              }}
            />
          </motion.div>
        ) : (
          <motion.div
            key="portal-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col min-h-screen"
          >
            {portalTab !== 'doctor-dashboard' && portalTab !== 'pharmacy-dashboard' && (
              <header className="glass-panel h-20 px-6 md:px-12 flex items-center justify-between sticky top-0 z-30">
                <div
                  onClick={() => navigate('/')}
                  className="flex items-center gap-3 cursor-pointer hover:opacity-85 transition-all"
                  title="Go to Home Page"
                >
                  <img src={logoImg} alt="SevaDharam Logo" className="h-8 w-auto object-contain" />
                  <div>
                    <h1 className="font-bold text-sm text-neutral-900 tracking-tight uppercase leading-none">
                      SevaDharam
                    </h1>
                    <p className="text-[8px] font-mono font-bold uppercase text-neutral-400 tracking-widest mt-0.5">
                      Clinical Care Portal
                    </p>
                  </div>
                </div>

                <div className="hidden lg:flex items-center gap-6">
                  {currentUser && (
                    <div className="flex items-center gap-3">
                      <div
                        onClick={() => setIsProfileViewOpen(true)}
                        className="w-9 h-9 rounded-2xl bg-[#fdfaf6] border border-[#f0dac5] flex items-center justify-center text-brand font-bold text-xs shrink-0 overflow-hidden cursor-pointer shadow-xs hover:border-brand transition-all"
                        title="Open Profile"
                      >
                        {currentUser.profilePic || currentUser.avatar_url ? (
                          <img
                            src={currentUser.profilePic || currentUser.avatar_url}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="w-4 h-4 text-neutral-400" />
                        )}
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-[9px] font-mono font-bold text-neutral-400 uppercase tracking-widest block">
                          {currentUser.userId || 'Clinical Registry'}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-neutral-700">
                            {currentUser.role === 'doctor'
                              ? 'Doctor: '
                              : currentUser.role === 'pharmacy'
                                ? 'Pharmacy: '
                                : 'Patient: '}
                            {currentUser.name}
                          </span>
                          <span className="w-1.5 h-1.5 rounded-full bg-brand animate-pulse" />
                        </div>
                      </div>
                    </div>
                  )}

                  {currentUser && (!currentUser.role || currentUser.role === 'patient') && (
                    <div
                      onClick={() => setIsProfileEditOpen(true)}
                      className="cursor-pointer p-2.5 bg-neutral-50 hover:bg-neutral-100 border border-neutral-100 rounded-2xl flex items-center gap-3 transition-all"
                      title="Complete Progressive Profile"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1">
                          <span className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider">
                            Profile Status:
                          </span>
                          <span className="text-[9px] font-bold text-brand">{completionPercent}%</span>
                        </div>
                        <div className="w-24 h-1 bg-neutral-200 rounded-2xl overflow-hidden">
                          <div
                            className="h-full bg-brand transition-all duration-500"
                            style={{ width: `${completionPercent}%` }}
                          />
                        </div>
                      </div>
                      <Edit className="w-3.5 h-3.5 text-neutral-400 hover:text-neutral-700" />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 md:gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="px-2.5 md:px-3.5 py-2 glass-btn-secondary text-neutral-800 rounded-2xl text-xs font-bold uppercase tracking-widest cursor-pointer flex items-center gap-1.5"
                    title="Return to Home Page"
                  >
                    <Home className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline text-[10px]">Home</span>
                  </button>

                  {currentUser ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsProfileViewOpen(true)}
                        className="px-2.5 md:px-3.5 py-2 glass-btn-secondary text-neutral-800 rounded-2xl text-xs font-bold uppercase tracking-widest cursor-pointer flex items-center gap-1.5"
                        title="View Profile"
                      >
                        {currentUser.profilePic || currentUser.avatar_url ? (
                          <img
                            src={currentUser.profilePic || currentUser.avatar_url}
                            alt=""
                            className="w-4 h-4 rounded-full object-cover"
                          />
                        ) : (
                          <User className="w-3.5 h-3.5" />
                        )}
                        <span className="hidden sm:inline text-[10px]">Profile</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleLogOut}
                        className="p-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-600 rounded-2xl transition-all cursor-pointer"
                        title="Logout"
                      >
                        <LogOut className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate('/login')}
                      className="px-4 py-2 bg-brand hover:bg-brand-hover text-white rounded-2xl text-xs font-bold uppercase tracking-widest transition-all cursor-pointer shadow-md shadow-brand/20"
                    >
                      Log In
                    </button>
                  )}
                </div>
              </header>
            )}

            <main
              className={
                portalTab === 'doctor-dashboard' || portalTab === 'pharmacy-dashboard'
                  ? 'w-full h-screen overflow-hidden p-0'
                  : 'flex-1 max-w-7xl w-full mx-auto p-6 md:p-10'
              }
            >
              <AnimatePresence mode="wait">
                {portalTab === 'dashboard' && (
                  <motion.div
                    key="portal-dashboard"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    className="space-y-8"
                  >
                    <div className="bg-white rounded-2xl border border-neutral-100 p-6 md:p-8 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden">
                      <div className="absolute right-0 top-0 w-64 h-64 bg-brand-soft rounded-full blur-3xl -z-10 opacity-40" />
                      <div className="space-y-2">
                        <h2 className="text-2xl md:text-3xl font-light tracking-tight text-neutral-900">
                          Namaste,{' '}
                          <span className="italic font-serif text-brand font-medium">
                            {currentUser?.name || 'Patient'}
                          </span>
                          !
                        </h2>
                        <p className="text-neutral-500 text-sm max-w-xl leading-normal">
                          Welcome back to SevaDharam. Use Seva AI to screen symptoms, consult panel doctors, analyze diagnostics, and access hospital bed tracking.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsSevaAiOpen(true)}
                        className="px-6 py-3.5 glass-btn-primary text-white text-xs font-bold uppercase tracking-widest rounded-2xl cursor-pointer flex items-center gap-2"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>Launch Seva AI Diagnostic</span>
                      </button>
                    </div>

                    {completionPercent < 100 && (
                      <div className="p-4 bg-brand-light border border-brand-soft rounded-2xl flex flex-col sm:flex-row justify-between sm:items-center gap-3 text-brand-dark">
                        <div className="flex items-center gap-2.5 text-xs">
                          <UserCheck className="w-5 h-5 shrink-0" />
                          <div>
                            <span className="font-bold uppercase tracking-wider text-[10px]">
                              Progressive Profile Completion
                            </span>
                            <p className="opacity-90 text-[11px] mt-0.5">
                              Adding allergies and blood group helps Seva AI compute hyper-specific dosage advice.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsProfileEditOpen(true)}
                          className="px-4 py-2 bg-brand hover:bg-brand-hover text-white text-[10px] font-bold uppercase tracking-widest transition-all cursor-pointer rounded-full"
                        >
                          Complete Profile
                        </button>
                      </div>
                    )}

                    <div className="space-y-4">
                      <span className="text-xs font-bold text-neutral-400 uppercase tracking-widest block">
                        Explore Healthcare Suites
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {[
                          {
                            title: 'Online Symptom Checker',
                            desc: 'Check your symptoms instantly with AI-powered analysis and get guidance on the next steps.',
                            icon: iconTriage,
                            action: () => navigate('/portal/symptoms'),
                          },
                          {
                            title: 'Doctor Consultations',
                            desc: 'Schedule certified practitioners across General or Advance tiers.',
                            icon: iconDoctor,
                            action: () => {
                              setSpecialtyFilter('');
                              navigate('/portal/doctors');
                            },
                          },
                          {
                            title: 'Online Prescription Reader',
                            desc: 'Upload your prescription online to read medicines, dosages, and instructions with AI-powered assistance.',
                            icon: iconPrescription,
                            action: () => navigate('/portal/prescription'),
                          },
                          {
                            title: 'Nearby Hospitals Locator',
                            desc: 'View distance metrics and real-time bed count tracking.',
                            icon: iconHospital,
                            action: () => navigate('/portal/hospitals'),
                          },
                          {
                            title: 'Diagnostic Labs Index',
                            desc: 'Book blood/fever kits for home sample collection.',
                            icon: iconLab,
                            action: () => navigate('/portal/diagnostics'),
                          },
                          {
                            title: 'Lab Report Analyzer',
                            desc: 'Upload your lab reports to understand test results, key health indicators, and what they may mean.',
                            icon: iconTranslator,
                            action: () => navigate('/portal/diagnostics'),
                          },
                          {
                            title: 'Medical History',
                            desc: 'Timeline storage for all clinical history, bills and prescriptions.',
                            icon: iconPassport,
                            action: () => navigate('/portal/history'),
                          },
                          {
                            title: 'Complete Patient Profile',
                            desc: 'Fulfill details to customize specialized dosage parameters.',
                            icon: iconProfile,
                            action: () => setIsProfileEditOpen(true),
                          },
                        ].map((suite, idx) => (
                          <div
                            key={idx}
                            onClick={suite.action}
                            className="p-6 rounded-2xl bg-white border border-neutral-100 shadow-sm hover:shadow-md hover:border-brand transition-all duration-300 cursor-pointer flex flex-col justify-between group"
                          >
                            <div className="space-y-4">
                              <div className="flex items-center justify-center mb-2">
                                <img
                                  src={suite.icon}
                                  alt={suite.title}
                                  className="w-16 h-16 object-contain group-hover:scale-110 transition-transform mix-blend-multiply contrast-[1.2] brightness-[1.1]"
                                />
                              </div>
                              <div>
                                <h4 className="font-bold text-sm text-neutral-800 uppercase tracking-wider leading-snug">
                                  {suite.title}
                                </h4>
                                <p className="text-[11px] text-neutral-400 mt-2 leading-relaxed">
                                  {suite.desc}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 text-[10px] font-bold text-brand mt-6 uppercase tracking-widest group-hover:underline">
                              <span>Access</span>
                              <ChevronRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}

                {portalTab === 'symptoms' && (
                  <motion.div key="portal-symptoms" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <SymptomChecker
                      onBookSpecialty={handleBookSpecialty}
                      onBackToDashboard={() => navigate('/portal/dashboard')}
                      currentUser={currentUser}
                    />
                  </motion.div>
                )}

                {portalTab === 'doctors' && (
                  <motion.div key="portal-doctors" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <DoctorsSection
                      currentUser={currentUser}
                      onTriggerAuth={() => navigate('/login')}
                      onAddBooking={handleAddBooking}
                      onBackToDashboard={() => navigate('/portal/dashboard')}
                      initialSpecialtyFilter={specialtyFilter}
                    />
                  </motion.div>
                )}

                {portalTab === 'prescription' && (
                  <motion.div key="portal-prescription" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <PrescriptionAnalyzer
                      onBackToDashboard={() => navigate('/portal/dashboard')}
                      currentUser={currentUser}
                    />
                  </motion.div>
                )}

                {portalTab === 'hospitals' && (
                  <motion.div key="portal-hospitals" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <HospitalLocator onBackToDashboard={() => navigate('/portal/dashboard')} />
                  </motion.div>
                )}

                {portalTab === 'medicine' && (
                  <motion.div key="portal-medicine" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <MedicineStore onBackToDashboard={() => navigate('/portal/dashboard')} />
                  </motion.div>
                )}

                {portalTab === 'diagnostics' && (
                  <motion.div key="portal-diagnostics" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <DiagnosticCenter onBackToDashboard={function (): void {
                                throw new Error('Function not implemented.');
                              } } />
                  </motion.div>
                )}

                {portalTab === 'history' && (
                  <motion.div key="portal-history" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <MedicalHistoryView
                      currentUser={currentUser}
                      onBackToDashboard={() => navigate('/portal/dashboard')}
                    />
                  </motion.div>
                )}

                {portalTab === 'admin' && (
                  <motion.div key="portal-admin" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <AdminPage onBackToDashboard={() => navigate('/portal/dashboard')} />
                  </motion.div>
                )}

                {portalTab === 'doctor-dashboard' && (
                  <motion.div
                    key="portal-doctor-dashboard"
                    className="w-full h-full"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <DoctorDashboard
                      currentUser={currentUser}
                      onLogout={handleLogOut}
                      onNavigateHome={() => navigate('/')}
                      onNavigatePatient={() => navigate('/portal/dashboard')}
                    />
                  </motion.div>
                )}

                {portalTab === 'pharmacy-dashboard' && (
                  <motion.div
                    key="portal-pharmacy-dashboard"
                    className="w-full h-full"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <PharmacyDashboard currentUser={currentUser} onLogout={handleLogOut} />
                  </motion.div>
                )}

                {portalTab === 'complete-profile' && (
                  <motion.div
                    key="portal-complete-profile"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <CompleteProfile />
                  </motion.div>
                )}

                {portalTab === 'admin-verification' && (
                  <motion.div
                    key="portal-admin-verification"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <AdminGuard>
                      <AdminVerificationDashboard />
                    </AdminGuard>
                  </motion.div>
                )}
              </AnimatePresence>
            </main>

            {portalTab !== 'doctor-dashboard' && portalTab !== 'pharmacy-dashboard' && (
              <footer className="bg-[var(--color-navy)] text-white py-6 px-6 text-center text-xs mt-auto">
                <div className="flex items-center justify-center gap-2 mb-1.5 font-bold uppercase tracking-wider text-[10px] text-white/80">
                  <ShieldCheck className="w-4 h-4 text-brand" />
                  <span>Protected by active clinical security registries</span>
                </div>
                <p className="text-white/60 mb-2">
                  © 2026 SevaDharam Patient Care Platform. Meets clinical data privacy regulations.
                </p>
                <div className="flex items-center justify-center gap-4 text-[11px] text-white/60">
                  <button
                    type="button"
                    onClick={() => navigate('/privacy-policy')}
                    className="hover:text-white hover:underline cursor-pointer transition-colors"
                  >
                    Privacy Policy
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => navigate('/terms-and-conditions')}
                    className="hover:text-white hover:underline cursor-pointer transition-colors"
                  >
                    Terms &amp; Conditions
                  </button>
                </div>
              </footer>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Progressive Profile Edit Modal */}
      <AnimatePresence>
        {isProfileEditOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsProfileEditOpen(false)}
              className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-neutral-100 rounded-3xl p-6 md:p-8 w-full max-w-lg shadow-2xl relative z-10 space-y-6 max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100 sticky top-0 bg-white z-10">
                <div className="flex items-center gap-2 text-brand">
                  <UserCheck className="w-5 h-5" />
                  <h4 className="font-extrabold text-lg text-neutral-900 uppercase tracking-tight">
                    Clinical &amp; Lifestyle Intake
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setIsProfileEditOpen(false)}
                  className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveProfileExtras} className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 border-b border-neutral-100 pb-2">
                  {[
                    { id: 'vitals', label: 'Vitals', step: '1' },
                    { id: 'habits', label: 'Habits', step: '2' },
                    { id: 'lifestyle', label: 'Lifestyle', step: '3' },
                    { id: 'metrics', label: 'Metrics', step: '4' },
                  ].map((tab) => {
                    const isActive = activeModalSection === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveModalSection(tab.id as any)}
                        className={`py-2 text-center border-b-2 transition-all cursor-pointer ${
                          isActive
                            ? 'border-brand text-brand font-bold'
                            : 'border-transparent text-neutral-400 hover:text-neutral-600 font-medium'
                        }`}
                      >
                        <p className="text-[10px] uppercase tracking-wider leading-none">{tab.label}</p>
                        <span className="text-[8px] font-mono opacity-60 block mt-1">
                          Part {tab.step}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait">
                  {activeModalSection === 'vitals' && (
                    <motion.div
                      key="vitals"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-4 pt-1"
                    >
                      <div className="border-b border-neutral-100 pb-1">
                        <span className="text-[10px] font-extrabold text-brand uppercase tracking-widest block">
                          Section 1: Clinical Vitals
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-[10px] font-bold text-neutral-500 uppercase block mb-1">
                            Blood Group
                          </label>
                          <select
                            value={profileForm.bloodGroup}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, bloodGroup: e.target.value })
                            }
                            className="w-full px-3 py-2.5 rounded-full border border-neutral-200 outline-none focus:border-brand bg-neutral-50 text-xs font-semibold"
                          >
                            <option value="">Select Group</option>
                            {['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'].map((bg) => (
                              <option key={bg} value={bg}>
                                {bg}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-neutral-500 uppercase block mb-1">
                            Emergency Contact
                          </label>
                          <input
                            type="tel"
                            value={profileForm.emergencyContact}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, emergencyContact: e.target.value })
                            }
                            placeholder="+91 XXXXX XXXXX"
                            className="w-full px-3 py-2.5 rounded-full border border-neutral-200 outline-none focus:border-brand bg-neutral-50 text-xs font-semibold"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-neutral-500 uppercase block mb-1">
                          Drug &amp; Food Allergies
                        </label>
                        <input
                          type="text"
                          value={profileForm.allergies}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, allergies: e.target.value })
                          }
                          placeholder="e.g., Penicillin, Peanuts, Sulfa, None"
                          className="w-full px-3 py-2.5 rounded-full border border-neutral-200 outline-none focus:border-brand bg-neutral-50 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-neutral-500 uppercase block mb-1">
                          Chronic Conditions
                        </label>
                        <input
                          type="text"
                          value={profileForm.chronicConditions}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, chronicConditions: e.target.value })
                          }
                          placeholder="e.g., Hypertension, Diabetes, Thyroid, None"
                          className="w-full px-3 py-2.5 rounded-full border border-neutral-200 outline-none focus:border-brand bg-neutral-50 text-xs font-semibold"
                        />
                      </div>
                      <div className="pt-4">
                        <button
                          type="button"
                          onClick={() => setActiveModalSection('habits')}
                          className="w-full py-3.5 bg-brand hover:bg-brand-hover text-white rounded-full text-xs font-bold uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <span>Continue to Habits &amp; Diet</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {activeModalSection === 'habits' && (
                    <motion.div
                      key="habits"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-4 pt-1"
                    >
                      <div className="border-b border-neutral-100 pb-1">
                        <span className="text-[10px] font-extrabold text-brand uppercase tracking-widest block">
                          Section 2: Habits &amp; Diet
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-[10px] font-bold text-neutral-500 uppercase block mb-1">
                            Smoking Habit
                          </label>
                          <select
                            value={profileForm.smokingHabit}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, smokingHabit: e.target.value as any })
                            }
                            className="w-full px-3 py-2.5 rounded-full border border-neutral-200 outline-none focus:border-brand bg-neutral-50 text-xs font-semibold"
                          >
                            <option value="">Select Status</option>
                            <option value="Non-smoker">Non-smoker</option>
                            <option value="Occasional">Occasional</option>
                            <option value="Heavy">Heavy</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-neutral-500 uppercase block mb-1">
                            Drinking Habit
                          </label>
                          <select
                            value={profileForm.drinkingHabit}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, drinkingHabit: e.target.value as any })
                            }
                            className="w-full px-3 py-2.5 rounded-full border border-neutral-200 outline-none focus:border-brand bg-neutral-50 text-xs font-semibold"
                          >
                            <option value="">Select Status</option>
                            <option value="Non-drinker">Non-drinker</option>
                            <option value="Social">Social</option>
                            <option value="Regular">Regular</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-neutral-500 uppercase block mb-1">
                          Diet Preference
                        </label>
                        <select
                          value={profileForm.dietType}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, dietType: e.target.value as any })
                          }
                          className="w-full px-3 py-2.5 rounded-full border border-neutral-200 outline-none focus:border-brand bg-neutral-50 text-xs font-semibold"
                        >
                          <option value="">Select Diet</option>
                          <option value="Veg">Vegetarian</option>
                          <option value="Non-Veg">Non-Vegetarian</option>
                          <option value="Vegan">Vegan</option>
                        </select>
                      </div>
                      <div className="pt-4 flex gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveModalSection('vitals')}
                          className="flex-1 py-3.5 border border-neutral-200 hover:border-neutral-300 text-neutral-700 rounded-full text-xs font-bold uppercase tracking-widest transition-all cursor-pointer"
                        >
                          Back
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveModalSection('lifestyle')}
                          className="flex-1 py-3.5 bg-brand hover:bg-brand-hover text-white rounded-full text-xs font-bold uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <span>Continue</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {activeModalSection === 'lifestyle' && (
                    <motion.div
                      key="lifestyle"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-4 pt-1"
                    >
                      <div className="border-b border-neutral-100 pb-1">
                        <span className="text-[10px] font-extrabold text-brand uppercase tracking-widest block">
                          Section 3: Lifestyle &amp; Stress
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-[10px] font-bold text-neutral-500 uppercase block mb-1">
                            Daily Sleep (hrs)
                          </label>
                          <input
                            type="number"
                            min="1"
                            max="24"
                            value={profileForm.sleepHours}
                            onChange={(e) =>
                              setProfileForm({
                                ...profileForm,
                                sleepHours: e.target.value !== '' ? Number(e.target.value) : '',
                              })
                            }
                            placeholder="e.g., 7"
                            className="w-full px-3 py-2.5 rounded-full border border-neutral-200 outline-none focus:border-brand bg-neutral-50 text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-neutral-500 uppercase block mb-1">
                            Stress Level
                          </label>
                          <select
                            value={profileForm.stressLevel}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, stressLevel: e.target.value as any })
                            }
                            className="w-full px-3 py-2.5 rounded-full border border-neutral-200 outline-none focus:border-brand bg-neutral-50 text-xs font-semibold"
                          >
                            <option value="">Select Level</option>
                            <option value="Low">Low</option>
                            <option value="Medium">Medium</option>
                            <option value="High">High</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-neutral-500 uppercase block mb-1">
                          Physical Activity Level
                        </label>
                        <select
                          value={profileForm.activityLevel}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, activityLevel: e.target.value as any })
                          }
                          className="w-full px-3 py-2.5 rounded-full border border-neutral-200 outline-none focus:border-brand bg-neutral-50 text-xs font-semibold"
                        >
                          <option value="">Select Level</option>
                          <option value="Sedentary">Sedentary (Minimal Movement)</option>
                          <option value="Lightly Active">Lightly Active (1-3 days/week)</option>
                          <option value="Highly Active">Highly Active (Daily Exercise)</option>
                        </select>
                      </div>
                      <div className="pt-4 flex gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveModalSection('habits')}
                          className="flex-1 py-3.5 border border-neutral-200 hover:border-neutral-300 text-neutral-700 rounded-full text-xs font-bold uppercase tracking-widest transition-all cursor-pointer"
                        >
                          Back
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveModalSection('metrics')}
                          className="flex-1 py-3.5 bg-brand hover:bg-brand-hover text-white rounded-full text-xs font-bold uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <span>Continue</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {activeModalSection === 'metrics' && (
                    <motion.div
                      key="metrics"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-4 pt-1"
                    >
                      <div className="border-b border-neutral-100 pb-1">
                        <span className="text-[10px] font-extrabold text-brand uppercase tracking-widest block">
                          Section 4: Body Metrics
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-[10px] font-bold text-neutral-500 uppercase block mb-1">
                            Weight (kg)
                          </label>
                          <input
                            type="number"
                            min="1"
                            max="300"
                            value={profileForm.weight}
                            onChange={(e) =>
                              setProfileForm({
                                ...profileForm,
                                weight: e.target.value !== '' ? Number(e.target.value) : '',
                              })
                            }
                            placeholder="e.g., 70"
                            className="w-full px-3 py-2.5 rounded-full border border-neutral-200 outline-none focus:border-brand bg-neutral-50 text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-neutral-500 uppercase block mb-1">
                            Height (cm)
                          </label>
                          <input
                            type="number"
                            min="30"
                            max="250"
                            value={profileForm.height}
                            onChange={(e) =>
                              setProfileForm({
                                ...profileForm,
                                height: e.target.value !== '' ? Number(e.target.value) : '',
                              })
                            }
                            placeholder="e.g., 175"
                            className="w-full px-3 py-2.5 rounded-full border border-neutral-200 outline-none focus:border-brand bg-neutral-50 text-xs font-semibold"
                          />
                        </div>
                      </div>
                      <div className="pt-4 flex gap-3 sticky bottom-0 bg-white z-10 pb-2">
                        <button
                          type="button"
                          onClick={() => setActiveModalSection('lifestyle')}
                          className="flex-1 py-4 border border-neutral-200 hover:border-neutral-300 text-neutral-700 rounded-full text-xs font-bold uppercase tracking-widest transition-all cursor-pointer"
                        >
                          Back
                        </button>
                        <button
                          type="submit"
                          className="flex-[2] py-4 bg-brand hover:bg-brand-hover text-white rounded-full text-xs font-bold uppercase tracking-widest transition-all cursor-pointer text-center"
                        >
                          Save Clinical &amp; Lifestyle Profile
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <SevaAIBot
        isOpen={isSevaAiOpen}
        onToggle={() => setIsSevaAiOpen(!isSevaAiOpen)}
        onBookSpecialty={handleBookSpecialty}
        currentUser={currentUser}
      />

      <AnimatePresence>
        {isProfileViewOpen && currentUser && (
          <UserProfileModal
            isOpen={isProfileViewOpen}
            onClose={() => setIsProfileViewOpen(false)}
            currentUser={currentUser}
            completionPercent={completionPercent}
            onEditClick={() => setIsProfileEditOpen(true)}
            onUpdateUser={handleUpdateCurrentUser}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

