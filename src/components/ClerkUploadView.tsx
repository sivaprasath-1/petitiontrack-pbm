import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileImage,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  AI_EXTRACTION_TEMPLATES,
  CATEGORIES,
  VILLAGES,
  VILLAGE_TALUK_MAP,
  getOfficialById,
} from '../data/constants';
import {
  getNextPetitionId,
  readImageAsDataUrl,
} from '../services/petitionService';
import { DocumentPreviewSheet } from './Emblem';
import type {
  CreatePetitionInput,
  Petition,
  PetitionCategory,
  Priority,
  Official,
} from '../types/petition';

interface ClerkUploadViewProps {
  petitions: Petition[];
  onCreatePetition: (input: CreatePetitionInput) => Promise<Petition>;
  onViewInDashboard: (petitionId: string) => void;
  onTrackAsPublic: (petitionId: string) => void;
  officials: Official[];
  language: 'en' | 'ta';
  staffLabel?: string;
}

export function ClerkUploadView({
  petitions,
  onCreatePetition,
  onViewInDashboard,
  onTrackAsPublic,
  officials,
  language,
  staffLabel = 'Office Clerk',
}: ClerkUploadViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [documentUrl, setDocumentUrl] = useState<string | undefined>(undefined);
  const [documentName, setDocumentName] = useState<string>('');
  const [usingSamplePreview, setUsingSamplePreview] = useState(false);
  const [templateIndex, setTemplateIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedNote, setExtractedNote] = useState<string | null>(null);

  const [petitionerName, setPetitionerName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState(VILLAGES[0]);
  const [category, setCategory] = useState<PetitionCategory>('Land Patta');
  const [subject, setSubject] = useState('');
  const [priority, setPriority] = useState<Priority>('Normal');
  const [assignedOfficialId, setAssignedOfficialId] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [createdPetition, setCreatedPetition] = useState<Petition | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const summary = useMemo(() => {
    const total = petitions.length;
    const disposed = petitions.filter((p) => p.status === 'Disposed').length;
    const pending = total - disposed;
    return { total, pending, disposed };
  }, [petitions]);

  const officialPendingCounts = useMemo(() => {
    const map: Record<string, number> = {};
    officials.forEach((o) => {
      map[o.id] = petitions.filter(
        (p) => p.assignedOfficialId === o.id && p.status !== 'Disposed'
      ).length;
    });
    return map;
  }, [petitions, officials]);

  useEffect(() => {
    if (!assignedOfficialId && officials.length > 0) setAssignedOfficialId(officials[0].id);
  }, [assignedOfficialId, officials]);

  const nextIdPreview = useMemo(() => getNextPetitionId(petitions), [petitions]);
  const currentTemplate = AI_EXTRACTION_TEMPLATES[templateIndex % AI_EXTRACTION_TEMPLATES.length];

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setExtractedNote(null);
    setUsingSamplePreview(false);
    setDocumentUrl(undefined);
    setDocumentName(file.name);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setDocumentUrl(dataUrl);
    } catch {
      setErrorMsg('Could not read the selected file. Please try a JPG or PNG image.');
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleFileSelected(file);
    }
  };

  const handleLoadSampleScan = () => {
    const nextIdx = (templateIndex + 1) % AI_EXTRACTION_TEMPLATES.length;
    const tpl = AI_EXTRACTION_TEMPLATES[nextIdx];
    setTemplateIndex(nextIdx);
    setDocumentUrl(undefined);
    setDocumentName(tpl.fileName);
    setUsingSamplePreview(true);
    setExtractedNote(null);
    setErrorMsg(null);
  };

  const handleAiAutoExtract = () => {
    if (isExtracting) return;
    setErrorMsg(null);
    setIsExtracting(true);
    setExtractedNote(null);

    const tpl = AI_EXTRACTION_TEMPLATES[templateIndex % AI_EXTRACTION_TEMPLATES.length];
    if (!documentUrl && !usingSamplePreview) {
      setUsingSamplePreview(true);
      setDocumentName(tpl.fileName);
    }

    setTimeout(() => {
      setPetitionerName(tpl.petitionerName);
      setPhone(tpl.phone);
      setVillage(tpl.village);
      setCategory(tpl.category);
      setSubject(tpl.subject);
      setPriority(tpl.priority);
      const suggestedName = getOfficialById(tpl.assignedOfficialId)?.name;
      setAssignedOfficialId(
        officials.find((official) => official.name === suggestedName)?.id || officials[0]?.id || ''
      );
      setIsExtracting(false);
      setExtractedNote(
        `Auto-extracted (demo): Petitioner Name, Village, Category, Subject, and Suggested Official filled from ${
          documentName || tpl.fileName
        }.`
      );
    }, 1050);
  };

  const handleClearForm = () => {
    setDocumentUrl(undefined);
    setDocumentName('');
    setUsingSamplePreview(false);
    setExtractedNote(null);
    setPetitionerName('');
    setPhone('');
    setVillage(VILLAGES[0]);
    setCategory('Land Patta');
    setSubject('');
    setPriority('Normal');
    setAssignedOfficialId(officials[0]?.id || '');
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    if (!assignedOfficialId) {
      setErrorMsg('No active handling officials are configured for assignment.');
      return;
    }
    if (!petitionerName.trim()) {
      setErrorMsg('Please enter the petitioner name.');
      return;
    }
    if (subject.trim().length < 8) {
      setErrorMsg('Please enter a brief petition subject (at least 8 characters).');
      return;
    }

    setIsSaving(true);
    try {
      const created = await onCreatePetition({
        petitionerName,
        phone,
        village,
        category,
        subject,
        priority,
        assignedOfficialId,
        documentUrl,
        documentName: documentName || undefined,
      });
      setCreatedPetition(created);
      setCopiedId(false);
      setErrorMsg(null);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to register petition.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      setCopiedId(false);
    }
  };

  const handleRegisterAnother = () => {
    setCreatedPetition(null);
    setTemplateIndex((i) => (i + 1) % AI_EXTRACTION_TEMPLATES.length);
    handleClearForm();
  };

  if (createdPetition) {
    const official = officials.find((candidate) => candidate.id === createdPetition.assignedOfficialId);
    return (
      <div className="max-w-2xl mx-auto py-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-4">
            {language === 'ta' ? 'மனு பதிவு செய்து ஒதுக்கப்பட்டது' : 'Petition Digitised & Allocated'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Inward receipt recorded, audit timeline initialized, and routed to the assigned official.
          </p>

          <div className="mt-6 bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-left">
              <p className="text-xs font-medium text-slate-500">Generated Tracking ID</p>
              <p className="text-2xl sm:text-3xl font-bold font-mono text-blue-700 tracking-tight mt-0.5 tabular-nums">
                {createdPetition.id}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopyId(createdPetition.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#0b1e36] text-white hover:bg-[#132c4c] transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedId ? (
                <>
                  <Check className="w-4 h-4 text-emerald-300" />
                  Copied ID
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copy Tracking ID
                </>
              )}
            </button>
          </div>

          <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-left border-t border-b border-slate-100 py-5 text-xs">
            <div>
              <dt className="text-slate-500">Petitioner</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">
                {createdPetition.petitionerName}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Village</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{createdPetition.village}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Category</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{createdPetition.category}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Assigned To</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">
                {official?.shortLabel || createdPetition.assignedOfficialId}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleRegisterAnother}
              className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              {language === 'ta' ? 'மற்றொரு மனுவைப் பதிவு செய்' : 'Register Another Petition'}
            </button>
            <button
              type="button"
              onClick={() => onViewInDashboard(createdPetition.id)}
              className="px-4 py-2.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Open Petition Details
            </button>
            <button
              type="button"
              onClick={() => onTrackAsPublic(createdPetition.id)}
              className="px-4 py-2.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-colors cursor-pointer"
            >
              Track as Citizen
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Sub-header Breadcrumb & Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="text-xs sm:text-sm text-slate-500 flex flex-wrap items-center gap-1.5">
          <span>Dashboard</span>
          <span>/</span>
          <span>{staffLabel}</span>
          <span>/</span>
          <h1 className="font-bold text-slate-900 text-sm sm:text-base inline">
            {language === 'ta' ? 'புதிய மனு பதிவு மற்றும் ஒதுக்கீடு' : 'New Petition Digitisation & Allocation'}
          </h1>
        </div>
        <div className="inline-flex items-center gap-3 self-start md:self-auto px-3.5 py-2 bg-slate-200/60 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 tabular-nums">
          <span>
            Received: <strong className="text-slate-900">{summary.total}</strong>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            Pending: <strong className="text-amber-700">{summary.pending}</strong>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            Disposed: <strong className="text-emerald-700">{summary.disposed}</strong>
          </span>
        </div>
      </div>

      {/* Main 2-Column Digitisation Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Scan & Digitise Petition Document */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 flex flex-col">
          <div>
            <h2 className="text-lg font-bold text-slate-900">1. Scan &amp; Digitise Petition Document</h2>
            <p className="text-xs text-slate-500 mt-1">
              Upload or capture a physical petition scan to preview and auto-extract fields.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => handleFileSelected(e.target.files?.[0])}
            className="hidden"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => {
              if (!documentUrl && !usingSamplePreview) {
                fileInputRef.current?.click();
              }
            }}
            className={`relative mt-5 flex-1 min-h-[290px] rounded-xl border-2 border-dashed transition-colors flex flex-col items-center justify-center p-4 overflow-hidden ${
              isDragging
                ? 'border-blue-500 bg-blue-50/60'
                : documentUrl || usingSamplePreview
                ? 'border-blue-300 bg-slate-50'
                : 'border-slate-300 bg-slate-50/80 hover:border-blue-400 hover:bg-blue-50/30 cursor-pointer'
            }`}
          >
            {isExtracting && (
              <div className="absolute inset-0 z-20 pointer-events-none bg-indigo-950/10 flex flex-col justify-start">
                <div className="w-full h-1 bg-indigo-500 shadow-[0_0_16px_rgba(99,102,241,0.8)] animate-scan-line" />
              </div>
            )}

            {documentUrl ? (
              <div className="w-full flex flex-col items-center gap-3">
                <img
                  src={documentUrl}
                  alt={documentName || 'Uploaded petition scan'}
                  referrerPolicy="no-referrer"
                  className="max-h-[260px] w-auto rounded-lg border border-slate-200 bg-white shadow-xs object-contain"
                />
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="font-mono truncate max-w-[200px]">{documentName}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDocumentUrl(undefined);
                      setDocumentName('');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="p-1 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
                    aria-label="Remove uploaded image"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : usingSamplePreview ? (
              <div className="w-full max-w-[320px] flex flex-col items-center gap-2.5">
                <DocumentPreviewSheet
                  compact
                  petition={{
                    id: nextIdPreview,
                    petitionerName: currentTemplate.petitionerName,
                    village: currentTemplate.village,
                    taluk: VILLAGE_TALUK_MAP[currentTemplate.village] || 'Kalkulam Taluk',
                    category: currentTemplate.category,
                    subject: currentTemplate.subject,
                    createdAt: new Date().toISOString(),
                    documentName: currentTemplate.fileName,
                  }}
                />
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="font-mono">{documentName}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setUsingSamplePreview(false);
                      setDocumentName('');
                    }}
                    className="p-1 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
                    aria-label="Clear sample preview"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center max-w-xs space-y-3">
                <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center mx-auto">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Drag &amp; drop petition scan or click to upload
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Supports JPG, PNG, or phone camera photos
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleLoadSampleScan();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors cursor-pointer"
                >
                  <FileImage className="w-3.5 h-3.5" />
                  Load Sample Petition Scan
                </button>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-col items-center gap-2.5">
            <div className="flex flex-wrap items-center justify-center gap-2 w-full">
              <button
                type="button"
                onClick={handleAiAutoExtract}
                disabled={isExtracting}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-70 transition-colors shadow-xs cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {isExtracting ? 'Scanning Document...' : 'AI Auto-Extract (Demo)'}
              </button>
              {(documentUrl || usingSamplePreview) && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Replace Image
                </button>
              )}
            </div>

            {extractedNote ? (
              <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-center w-full">
                {extractedNote}
              </p>
            ) : (
              <p className="text-[11px] text-slate-500 text-center">
                Simulates OCR extraction to pre-fill petitioner, village, category, subject, and official.
              </p>
            )}
          </div>
        </div>

        {/* Right: Petition Details & Allocation Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">2. Petition Details &amp; Allocation</h2>
              <p className="text-xs text-slate-500 mt-1">
                Review extracted fields and allocate to the responsible division official.
              </p>
            </div>

            {errorMsg && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Petitioner Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={petitionerName}
                  onChange={(e) => setPetitionerName(e.target.value)}
                  placeholder="e.g., K. Murugesan"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Contact Phone <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 94432 87610"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Village
                </label>
                <select
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  {VILLAGES.map((v) => (
                    <option key={v} value={v}>
                      {v} ({VILLAGE_TALUK_MAP[v]})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PetitionCategory)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Subject <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Concise summary of grievance, survey number, ward, or location..."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Priority
              </label>
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg gap-1">
                {(['Normal', 'Urgent'] as Priority[]).map((level) => {
                  const active = priority === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setPriority(level)}
                      className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        active
                          ? level === 'Urgent'
                            ? 'bg-white text-red-700 shadow-xs border border-red-200'
                            : 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Assigned Official
              </label>
              <select
                value={assignedOfficialId}
                onChange={(e) => setAssignedOfficialId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                {officials.map((off) => (
                  <option key={off.id} value={off.id}>
                    {off.name}, {off.designation} ({off.jurisdiction}) — {officialPendingCounts[off.id] || 0} pending
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#0b1e36] text-white hover:bg-[#132c4c] transition-colors cursor-pointer whitespace-nowrap"
              >
                {isSaving
                  ? (language === 'ta' ? 'சேமிக்கப்படுகிறது…' : 'Saving…')
                  : (language === 'ta' ? 'எண் உருவாக்கி ஒதுக்கு' : 'Generate ID & Allocate')}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleClearForm}
                className="px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {language === 'ta' ? 'படிவத்தை அழி' : 'Clear Form'}
              </button>
            </div>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              Next ID: {nextIdPreview}
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
