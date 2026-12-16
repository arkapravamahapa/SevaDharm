import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Microscope,
  FileText,
  UploadCloud,
  CheckCircle,
  Calendar,
  RefreshCw,
  BarChart3,
} from 'lucide-react';
import Tesseract from 'tesseract.js';
import * as pdfjsLib from 'pdfjs-dist';
import { UserProfile } from '../types';
import { API_BASE_URL } from '../config';

interface TestPackage {
  id: string;
  name: string;
  price: number;
  turnaround?: string;
  includes?: string;
  tests?: string;
  duration?: string;
}

interface DiagnosticCenterProps {
  onBackToDashboard: () => void;
  currentUser?: UserProfile | null;
}

interface BloodTestParameter {
  name: string;
  result: number;
  unit: string;
  minRef: number;
  maxRef: number;
  hasRange: boolean;
  status: 'Normal' | 'Low' | 'High';
  translation: string;
}

interface RagGuidanceEntry {
  id: string;
  keywords: string[];
  canonicalName: string;
  defaultUnit: string;
  normalSummary: string;
  lowSummary: string;
  highSummary: string;
}

// RAG knowledge base: retrieves plain-language guidance by matching test name & status
const RAG_GUIDANCE_BASE: RagGuidanceEntry[] = [
  {
    id: 'creatinine',
    keywords: ['creatinine', 'serum creatinine', 'creatinine, serum'],
    canonicalName: 'Creatinine',
    defaultUnit: 'mg/dL',
    normalSummary: 'Value is within the reference range printed on your report.',
    lowSummary: 'Value is below the reference range printed on your report; can occur with lower muscle mass or reduced dietary protein.',
    highSummary: 'Value is above the reference range printed on your report; discuss kidney function and hydration with a doctor.',
  },
  {
    id: 'blood-urea',
    keywords: ['blood urea', 'serum urea', 'urea'],
    canonicalName: 'Blood urea',
    defaultUnit: 'mg/dL',
    normalSummary: 'Value is within the reference range printed on your report.',
    lowSummary: 'Value is below the reference range printed on your report.',
    highSummary: 'Value is above the reference range printed on your report; can be associated with dehydration, high protein intake, or reduced clearance.',
  },
  {
    id: 'bun',
    keywords: ['blood urea nitrogen', 'bun', 'urea nitrogen'],
    canonicalName: 'BUN',
    defaultUnit: 'mg/dL',
    normalSummary: 'Value is within the reference range printed on your report.',
    lowSummary: 'Value is below the reference range printed on your report.',
    highSummary: 'Value is above the reference range printed on your report; review with a healthcare provider.',
  },
  {
    id: 'uric-acid',
    keywords: ['uric acid', 'serum uric acid'],
    canonicalName: 'Uric acid',
    defaultUnit: 'mg/dL',
    normalSummary: 'Value is within the reference range printed on your report.',
    lowSummary: 'Value is below the reference range printed on your report.',
    highSummary: 'Value is above the reference range printed on your report; diet, purines, or clearance may be relevant.',
  },
  {
    id: 'egfr',
    keywords: ['egfr', 'estimated gfr', 'glomerular filtration rate'],
    canonicalName: 'eGFR',
    defaultUnit: 'mL/min',
    normalSummary: 'Value meets or exceeds the reference threshold printed on your report.',
    lowSummary: 'Value is below the reference range printed on your report; discuss kidney filtration results with a doctor.',
    highSummary: 'Value is above the reference range printed on your report.',
  },
  {
    id: 'bun-creat-ratio',
    keywords: ['bun/creat ratio', 'bun/creatinine ratio', 'bun creat ratio'],
    canonicalName: 'BUN/Creat ratio',
    defaultUnit: '',
    normalSummary: 'Ratio is within the reference range printed on your report.',
    lowSummary: 'Ratio is below the reference range printed on your report.',
    highSummary: 'Ratio is above the reference range printed on your report.',
  },
  {
    id: 'sodium',
    keywords: ['sodium', 'serum sodium'],
    canonicalName: 'Sodium',
    defaultUnit: 'mmol/L',
    normalSummary: 'Electrolyte level is within the reference range printed on your report.',
    lowSummary: 'Value is below the reference range printed on your report.',
    highSummary: 'Value is above the reference range printed on your report.',
  },
  {
    id: 'potassium',
    keywords: ['potassium', 'serum potassium'],
    canonicalName: 'Potassium',
    defaultUnit: 'mmol/L',
    normalSummary: 'Electrolyte level is within the reference range printed on your report.',
    lowSummary: 'Value is below the reference range printed on your report.',
    highSummary: 'Value is above the reference range printed on your report.',
  },
  {
    id: 'chloride',
    keywords: ['chloride', 'serum chloride'],
    canonicalName: 'Chloride',
    defaultUnit: 'mmol/L',
    normalSummary: 'Electrolyte level is within the reference range printed on your report.',
    lowSummary: 'Value is below the reference range printed on your report.',
    highSummary: 'Value is above the reference range printed on your report.',
  },
  {
    id: 'hemoglobin',
    keywords: ['hemoglobin', 'hb', 'haemoglobin'],
    canonicalName: 'Hemoglobin',
    defaultUnit: 'g/dL',
    normalSummary: 'Value is within the reference range printed on your report.',
    lowSummary: 'Value is below the reference range printed on your report.',
    highSummary: 'Value is above the reference range printed on your report.',
  },
  {
    id: 'wbc',
    keywords: ['white blood cells', 'wbc', 'leukocytes', 'total wbc', 'tlc'],
    canonicalName: 'White Blood Cells (WBC)',
    defaultUnit: '',
    normalSummary: 'Value is within the reference range printed on your report.',
    lowSummary: 'Value is below the reference range printed on your report.',
    highSummary: 'Value is above the reference range printed on your report.',
  },
  {
    id: 'glucose',
    keywords: ['glucose', 'fasting glucose', 'blood sugar', 'glucose, serum'],
    canonicalName: 'Glucose',
    defaultUnit: 'mg/dL',
    normalSummary: 'Value is within the reference range printed on your report.',
    lowSummary: 'Value is below the reference range printed on your report.',
    highSummary: 'Value is above the reference range printed on your report.',
  },
];

const retrieveRagGuidance = (
  entry: RagGuidanceEntry | undefined,
  status: 'Normal' | 'Low' | 'High'
): string => {
  if (!entry) {
    if (status === 'High') return 'Original result is above the range shown on the report.';
    if (status === 'Low') return 'Original result is below the range shown on the report.';
    return 'Original result is within the range shown on the report.';
  }
  if (status === 'High') return entry.highSummary;
  if (status === 'Low') return entry.lowSummary;
  return entry.normalSummary;
};

const isImageFile = (file: File): boolean => {
  const lower = file.name.toLowerCase();
  return (
    file.type.startsWith('image/') ||
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp')
  );
};

const extractTextFromFile = async (file: File): Promise<string> => {
  const lowerName = file.name.toLowerCase();

  if (isImageFile(file)) {
    const { data } = await Tesseract.recognize(file, 'eng');
    return data.text || '';
  }

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const pagesText: string[] = [];
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const line = content.items
        .map((item: any) => ('str' in item ? item.str : ''))
        .join(' ');
      pagesText.push(line);
    }
    return pagesText.join('\n');
  }

  return await file.text();
};

const parseReportOriginalValues = (rawText: string): BloodTestParameter[] => {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: BloodTestParameter[] = [];
  const seenNames = new Set<string>();

  for (const line of lines) {
    const normalizedLine = line.toLowerCase();

    let matchedEntry: RagGuidanceEntry | undefined;
    let matchedAlias: string | undefined;
    let aliasIndex = -1;

    for (const entry of RAG_GUIDANCE_BASE) {
      const sortedKeywords = [...entry.keywords].sort((a, b) => b.length - a.length);
      const found = sortedKeywords.find((kw) => {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(
          normalizedLine
        );
      });
      if (found) {
        matchedEntry = entry;
        matchedAlias = found;
        aliasIndex = normalizedLine.indexOf(found);
        break;
      }
    }

    if (!matchedAlias || aliasIndex < 0) continue;

    const displayName = matchedEntry ? matchedEntry.canonicalName : matchedAlias;
    if (seenNames.has(displayName.toLowerCase())) continue;

    const afterLabel = line.slice(aliasIndex + matchedAlias.length);
    const resultMatch = afterLabel.match(/[-+]?\d+(?:\.\d+)?/);
    if (!resultMatch) continue;

    const originalValue = parseFloat(resultMatch[0]);
    if (Number.isNaN(originalValue)) continue;

    const afterResult = afterLabel.slice(
      (resultMatch.index ?? 0) + resultMatch[0].length
    );

    const rangeMatch = afterResult.match(
      /(\d+(?:\.\d+)?)\s*[-–—to]+\s*(\d+(?:\.\d+)?)/i
    );
    const minOnlyMatch = afterResult.match(/(\d+(?:\.\d+)?)\s*(?:\+|or\s+more)/i);
    const maxOnlyMatch = afterResult.match(/(?:up\s+to|less\s+than|<|<=)\s*(\d+(?:\.\d+)?)/i);

    let minRef = 0;
    let maxRef = 0;
    let hasRange = false;

    if (rangeMatch) {
      minRef = parseFloat(rangeMatch[1]);
      maxRef = parseFloat(rangeMatch[2]);
      hasRange = !Number.isNaN(minRef) && !Number.isNaN(maxRef) && maxRef > minRef;
    } else if (minOnlyMatch) {
      minRef = parseFloat(minOnlyMatch[1]);
      maxRef = minRef;
      hasRange = !Number.isNaN(minRef);
    } else if (maxOnlyMatch) {
      maxRef = parseFloat(maxOnlyMatch[1]);
      minRef = 0;
      hasRange = !Number.isNaN(maxRef) && maxRef > 0;
    }

    const flagMatch = afterResult.match(/\b([HL])\b/i);
    let status: 'Normal' | 'Low' | 'High' = 'Normal';

    if (flagMatch) {
      status = flagMatch[1].toUpperCase() === 'H' ? 'High' : 'Low';
    } else if (rangeMatch && hasRange) {
      if (originalValue < minRef) status = 'Low';
      else if (originalValue > maxRef) status = 'High';
    } else if (minOnlyMatch && !Number.isNaN(minRef)) {
      status = originalValue < minRef ? 'Low' : 'Normal';
    } else if (maxOnlyMatch && !Number.isNaN(maxRef)) {
      status = originalValue > maxRef ? 'High' : 'Normal';
    }

    const unitMatch = afterResult.match(
      /\b(mg\/dL|mmol\/L|g\/dL|mL\/min(?:\/1\.73m²)?|%|x10E3\/uL|IU\/L|U\/L)\b/i
    );
    const unit = unitMatch
      ? unitMatch[0]
      : matchedEntry?.defaultUnit || '';

    const translation = retrieveRagGuidance(matchedEntry, status);

    seenNames.add(displayName.toLowerCase());
    results.push({
      name: displayName,
      result: originalValue,
      unit,
      minRef,
      maxRef,
      hasRange,
      status,
      translation,
    });
  }

  return results;
};

export default function DiagnosticCenter({
  onBackToDashboard,
  currentUser,
}: DiagnosticCenterProps) {
  const [activeTab, setActiveTab] = useState<'packages' | 'report-parse'>('packages');
  const [isDragActive, setIsDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadState, setUploadState] = useState<
    'idle' | 'uploading' | 'parsing' | 'completed'
  >('idle');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [testPackages, setTestPackages] = useState<TestPackage[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);

  const [parsedParameters, setParsedParameters] = useState<BloodTestParameter[]>([]);

  const [selectedPackage, setSelectedPackage] = useState<string | null>(null);
  const [address, setAddress] = useState('');
  const [bookingConfirmed, setBookingConfirmed] = useState(false);
  const [submittingBooking, setSubmittingBooking] = useState(false);

  useEffect(() => {
    const fetchPackages = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/labs/packages`);
        if (!response.ok) {
          throw new Error('Failed to fetch diagnostic packages from server.');
        }
        const result = await response.json();
        setTestPackages(result.data || []);
      } catch (err: any) {
        console.error('API Error:', err);
        setError(err.message);
      } finally {
        setLoadingPackages(false);
      }
    };

    fetchPackages();
  }, []);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(e.type === 'dragenter' || e.type === 'dragover');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const resetReportUpload = () => {
    setSelectedFile(null);
    setParsedParameters([]);
    setReportError(null);
    setUploadState('idle');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const processFile = async (file: File) => {
    setSelectedFile(file);
    setParsedParameters([]);
    setReportError(null);
    setUploadState('uploading');

    try {
      const text = await extractTextFromFile(file);
      setUploadState('parsing');

      const extracted = parseReportOriginalValues(text);
      if (extracted.length === 0) {
        throw new Error(
          'No recognized test parameters with original values were found in this report.'
        );
      }

      setParsedParameters(extracted);
      setUploadState('completed');
    } catch (err: any) {
      console.error('Report translation error:', err);
      setReportError(err?.message || 'Unable to read report.');
      setUploadState('idle');
    }
  };

  const handleBookPackage = (packageName: string) => {
    setSelectedPackage(packageName);
    setBookingConfirmed(false);
  };

  const submitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!address.trim() || !selectedPackage) return;

    setSubmittingBooking(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/labs/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_email: currentUser?.email || 'user@sevadharam.com',
          package_name: selectedPackage,
          date: 'Tomorrow',
          slot: '07:00 AM - 10:00 AM',
          address,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to register lab booking with server.');
      }

      setBookingConfirmed(true);
    } catch (err: any) {
      setError(err.message || 'Booking submission error.');
    } finally {
      setSubmittingBooking(false);
    }
  };

  const normalCount = parsedParameters.filter((p) => p.status === 'Normal').length;
  const outOfRangeCount = parsedParameters.length - normalCount;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-3xl border border-neutral-100 p-4 shadow-md flex gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('packages')}
          className={`flex-1 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
            activeTab === 'packages'
              ? 'bg-brand text-white shadow-lg shadow-brand/15'
              : 'bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
          }`}
        >
          <Microscope className="w-4 h-4" />
          <span>Home Lab Test Kits</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('report-parse')}
          className={`flex-1 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
            activeTab === 'report-parse'
              ? 'bg-brand text-white shadow-lg shadow-brand/15'
              : 'bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Medical Report Translator &amp; Graphs</span>
        </button>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'packages' && (
          <motion.div
            key="packages"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            <div className="md:col-span-2 bg-white rounded-3xl border border-neutral-100 p-6 shadow-xl space-y-4">
              <div>
                <h3 className="text-xl font-extrabold text-neutral-900 tracking-tight">
                  Diagnostics &amp; Home Labs
                </h3>
                <p className="text-xs text-neutral-500">
                  Book certified phlebotomist sample collection. Reports processed by accredited clinical labs.
                </p>
              </div>

              {error && (
                <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-bold border border-red-100">
                  {error}
                </div>
              )}

              {loadingPackages ? (
                <div className="py-12 text-center text-neutral-400 text-xs font-bold animate-pulse">
                  Loading live test packages from database...
                </div>
              ) : (
                <div className="space-y-4">
                  {testPackages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className={`p-4 rounded-2xl border-2 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        selectedPackage === pkg.name
                          ? 'border-brand bg-brand-light/20'
                          : 'border-neutral-100 bg-neutral-50/50 hover:bg-neutral-50'
                      }`}
                    >
                      <div className="space-y-1">
                        <h4 className="font-bold text-sm text-neutral-800">{pkg.name}</h4>
                        <p className="text-xs text-neutral-500 font-medium leading-tight">
                          {pkg.includes || pkg.tests}
                        </p>
                        <p className="text-[10px] text-neutral-400 font-bold uppercase">
                          {pkg.turnaround || pkg.duration}
                        </p>
                      </div>

                      <div className="flex sm:flex-col items-baseline sm:items-end justify-between shrink-0">
                        <span className="text-base font-mono font-bold text-neutral-800">
                          ₹{pkg.price}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleBookPackage(pkg.name)}
                          className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
                        >
                          Select
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-neutral-100 p-6 shadow-xl flex flex-col justify-between min-h-[350px]">
              {selectedPackage ? (
                !bookingConfirmed ? (
                  <form onSubmit={submitBooking} className="space-y-4">
                    <div>
                      <span className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider block">
                        SELECTED SPECIMEN
                      </span>
                      <h4 className="font-extrabold text-sm text-neutral-800 leading-tight mt-0.5">
                        {selectedPackage}
                      </h4>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-neutral-600 block">
                        Home Collection Address
                      </label>
                      <textarea
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="House Number, Street Name, Landmark, PIN code"
                        className="w-full p-3 rounded-xl border border-neutral-200 outline-none focus:border-brand bg-neutral-50/50 text-xs h-24 resize-none font-medium"
                      />
                    </div>

                    <div className="p-3 bg-brand-light rounded-xl border border-brand-soft flex items-center gap-2 text-brand-dark text-[10px]">
                      <Calendar className="w-4 h-4 text-brand shrink-0" />
                      <span>
                        Certified health officer visits tomorrow 07:00 AM - 10:00 AM (Fasting required).
                      </span>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingBooking}
                      className="w-full py-3.5 bg-brand hover:bg-brand-hover text-white text-xs font-bold rounded-2xl shadow-lg shadow-brand/10 transition-all cursor-pointer"
                    >
                      {submittingBooking ? 'Scheduling...' : 'Confirm Test Appointment'}
                    </button>
                  </form>
                ) : (
                  <div className="text-center py-12 space-y-4">
                    <div className="mx-auto w-12 h-12 bg-brand-soft text-brand rounded-full flex items-center justify-center animate-bounce">
                      <CheckCircle className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="font-bold text-neutral-800 text-sm">Lab Sample Scheduled!</h4>
                      <p className="text-xs text-neutral-400 leading-normal mt-1">
                        Our executive will touch base tomorrow at your designated address.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPackage(null)}
                      className="px-4 py-2 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-600 hover:text-neutral-800"
                    >
                      Book Another Test
                    </button>
                  </div>
                )
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-neutral-400 space-y-2">
                  <Microscope className="w-8 h-8 opacity-40 animate-pulse" />
                  <p className="text-xs font-semibold px-4">
                    Choose a diagnostics package from the index to organize a home kit delivery.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={onBackToDashboard}
                className="w-full py-3.5 border border-neutral-200 text-neutral-600 hover:text-neutral-800 font-bold rounded-2xl text-xs transition-all cursor-pointer text-center bg-white shadow-sm mt-4"
              >
                Return to Dashboard
              </button>
            </div>
          </motion.div>
        )}

        {activeTab === 'report-parse' && (
          <motion.div
            key="report-parse"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="max-w-3xl mx-auto bg-white rounded-3xl border border-neutral-100 p-8 shadow-xl space-y-6"
          >
            <div>
              <h3 className="text-xl font-extrabold text-neutral-900 tracking-tight text-center">
                Visual Blood Test &amp; Report Translator
              </h3>
              <p className="text-xs text-neutral-400 text-center leading-normal mt-1 max-w-lg mx-auto">
                Upload a screenshot, image, PDF, or text report. Original values and min/max bounds written on the report are extracted and paired with RAG explanations.
              </p>
            </div>

            {reportError && (
              <div className="p-3.5 bg-red-50 text-red-700 rounded-2xl text-xs font-bold border border-red-100">
                {reportError}
              </div>
            )}

            <AnimatePresence mode="wait">
              {uploadState === 'idle' && (
                <motion.div
                  key="parse-idle"
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-3 border-dashed rounded-3xl p-10 text-center transition-all cursor-pointer flex flex-col items-center justify-center space-y-4 ${
                    isDragActive
                      ? 'border-brand bg-brand-light text-brand'
                      : 'border-neutral-200 bg-neutral-50 hover:bg-neutral-50/80 text-neutral-400 hover:border-brand/50'
                  }`}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.csv"
                    className="hidden"
                  />
                  <div className="p-3 bg-white text-neutral-400 shadow-sm rounded-full">
                    <UploadCloud className="w-8 h-8 text-neutral-400 animate-bounce" />
                  </div>
                  <div>
                    <h4 className="font-bold text-neutral-800 text-sm">
                      Drag your screenshot or report sheet here
                    </h4>
                    <p className="text-xs text-neutral-400 mt-1">
                      Supports PNG, JPG, JPEG, WEBP, PDF, TXT, CSV
                    </p>
                  </div>
                  <button
                    type="button"
                    className="px-4 py-2 bg-white text-neutral-700 hover:text-brand border border-neutral-200 rounded-xl text-xs font-bold shadow-sm transition-all"
                  >
                    Browse Diagnostic Sheets
                  </button>
                </motion.div>
              )}

              {(uploadState === 'uploading' || uploadState === 'parsing') && (
                <motion.div
                  key="parse-loader"
                  className="py-12 flex flex-col items-center justify-center space-y-4 text-center"
                >
                  <div className="relative flex items-center justify-center">
                    <div className="w-16 h-16 border-4 border-neutral-100 border-t-brand rounded-full animate-spin" />
                    <BarChart3 className="w-6 h-6 text-brand absolute" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-bold text-neutral-800 text-sm">
                      {uploadState === 'uploading'
                        ? 'Reading Screenshot / Document...'
                        : 'Extracting Original Values & RAG Guidance...'}
                    </h4>
                    <p className="text-xs text-neutral-400 max-w-xs mx-auto">
                      Reading original values and min/max bounds written on the report.
                    </p>
                  </div>
                </motion.div>
              )}

              {uploadState === 'completed' && (
                <motion.div key="parse-completed" className="space-y-6">
                  <div className="flex items-center justify-between p-4 bg-brand-light border border-success-soft rounded-2xl">
                    <div className="flex items-center gap-3 text-brand-dark">
                      <CheckCircle className="w-5 h-5 animate-pulse" />
                      <div>
                        <span className="text-[10px] font-bold block uppercase opacity-75">
                          Original Values &amp; Visuals Ready
                        </span>
                        <h5 className="font-bold text-xs text-neutral-800">
                          {selectedFile?.name || 'Lab_Report'}
                        </h5>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={resetReportUpload}
                      className="p-2 border border-neutral-200 rounded-xl bg-white text-neutral-600 cursor-pointer hover:bg-neutral-50 flex items-center gap-1.5 text-xs font-bold"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Upload Another</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-100 text-center">
                      <span className="text-[10px] text-neutral-400 font-bold uppercase block">
                        Total Parameters
                      </span>
                      <span className="text-lg font-black text-neutral-900 font-mono">
                        {parsedParameters.length} Tested
                      </span>
                    </div>
                    <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-100 text-center">
                      <span className="text-[10px] text-emerald-600 font-bold uppercase block">
                        Normal Range
                      </span>
                      <span className="text-lg font-black text-emerald-700 font-mono">
                        {normalCount} Parameters
                      </span>
                    </div>
                    <div className="p-3 bg-red-50 rounded-2xl border border-red-100 text-center">
                      <span className="text-[10px] text-red-600 font-bold uppercase block">
                        Out of Range
                      </span>
                      <span className="text-lg font-black text-red-700 font-mono">
                        {outOfRangeCount} Parameters
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-neutral-400 uppercase tracking-wider flex items-center gap-1.5">
                        <BarChart3 className="w-4 h-4 text-brand" />
                        <span>Original Report Values &amp; Range Bars</span>
                      </span>
                      <span className="text-[10px] font-mono font-bold text-brand bg-brand/10 px-2.5 py-0.5 rounded-full">
                        OCR + RAG
                      </span>
                    </div>

                    {parsedParameters.map((param, index) => {
                      const isNormal = param.status === 'Normal';
                      const isHigh = param.status === 'High';

                      const span = param.maxRef - param.minRef;
                      const ratio =
                        param.hasRange && span > 0
                          ? (param.result - param.minRef) / span
                          : 0;
                      const markerPos = Math.max(0, Math.min(100, ratio * 100));

                      return (
                        <div
                          key={`${param.name}-${index}`}
                          className="p-4 bg-neutral-50 rounded-2xl border border-neutral-100 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h5 className="font-bold text-sm text-neutral-800">{param.name}</h5>
                              <p className="text-[10px] text-neutral-400 font-mono">
                                {param.hasRange
                                  ? `Report Range: Min ${param.minRef} - Max ${param.maxRef} ${param.unit}`
                                  : 'Range not printed on row'}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono font-black text-neutral-900">
                                Original Value: {param.result} {param.unit}
                              </span>
                              <span
                                className={`text-[10px] font-extrabold px-2.5 py-1 rounded-lg uppercase ${
                                  isNormal
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : isHigh
                                      ? 'bg-red-100 text-red-700'
                                      : 'bg-amber-100 text-amber-700'
                                }`}
                              >
                                {param.status}{' '}
                                {isHigh ? '↑' : param.status === 'Low' ? '↓' : '✓'}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1 pt-1">
                            <div className="h-3 bg-neutral-200 rounded-full overflow-hidden relative">
                              <div className="inset-0 bg-emerald-200/80 absolute" />
                              <motion.div
                                initial={{ left: '0%' }}
                                animate={{ left: `${markerPos}%` }}
                                transition={{ duration: 0.6 }}
                                className={`top-0 -ml-1.5 w-3 h-3 rounded-full border-2 border-white shadow-md absolute ${
                                  isNormal ? 'bg-emerald-600' : 'bg-red-600'
                                }`}
                              />
                            </div>
                            <div className="flex justify-between text-[9px] text-neutral-400 font-mono">
                              <span>Min: {param.minRef}</span>
                              <span className="text-emerald-700 font-bold">
                                Value: {param.result}
                              </span>
                              <span>Max: {param.maxRef}</span>
                            </div>
                          </div>

                          <p
                            className={`text-xs p-2.5 rounded-xl leading-relaxed ${
                              isNormal
                                ? 'bg-emerald-50/60 text-emerald-900 border border-emerald-100'
                                : 'bg-amber-50 text-amber-900 border border-amber-100'
                            }`}
                          >
                            💡 <span className="font-bold">Seva Translation:</span>{' '}
                            {param.translation}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={resetReportUpload}
                      className="flex-1 py-3 border border-neutral-200 hover:border-neutral-300 text-neutral-600 font-bold rounded-2xl text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 bg-white"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>Translate Another Report</span>
                    </button>
                    <button
                      type="button"
                      onClick={onBackToDashboard}
                      className="flex-1 py-3 bg-neutral-900 hover:bg-neutral-800 text-white font-bold rounded-2xl text-xs transition-all cursor-pointer text-center shadow-lg"
                    >
                      Return to Dashboard
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
