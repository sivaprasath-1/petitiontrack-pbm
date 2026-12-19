import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardList,
  Eye,
  Search,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  NEXT_STATUS_MAP,
  OFFICIALS,
  STATUS_ACTION_LABEL,
  getOfficialById,
} from '../data/constants';
import {
  computeDaysPending,
  formatShortDate,
  isOverdue,
  readImageAsDataUrl,
} from '../services/petitionService';
import { StatusStepper } from './StatusStepper';
import type { Petition, PetitionStatus } from '../types/petition';

interface OfficialMobileViewProps {
  petitions: Petition[];
  selectedOfficialId: string;
  onOfficialChange: (officialId: string) => void;
  onUpdateStatus: (
    petitionId: string,
    newStatus: PetitionStatus,
    actor: string,
    actorRole: string,
    remarks: string,
    proofPhotoUrl?: string
  ) => void;
  onOpenPetition: (petitionId: string) => void;
  onSwitchToClerk: () => void;
}

type OfficialTab = 'pending' | 'completed' | 'urgent' | 'all';

export function OfficialMobileView({
  petitions,
  selectedOfficialId,
  onOfficialChange,
  onUpdateStatus,
  onOpenPetition,
  onSwitchToClerk,
}: OfficialMobileViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<OfficialTab>('pending');
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [proofMap, setProofMap] = useState<Record<string, { url: string; name: string }>>({});
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const currentOfficial = getOfficialById(selectedOfficialId) ?? OFFICIALS[0];

  const assignedPetitions = useMemo(
    () => petitions.filter((p) => p.assignedOfficialId === selectedOfficialId),
    [petitions, selectedOfficialId]
  );

  const counts = useMemo(() => {
    const pending = assignedPetitions.filter((p) => p.status !== 'Disposed').length;
    const completed = assignedPetitions.filter((p) => p.status === 'Disposed').length;
    const urgent = assignedPetitions.filter(
      (p) => p.priority === 'Urgent' && p.status !== 'Disposed'
    ).length;
    const overdue = assignedPetitions.filter((p) => isOverdue(p)).length;
    return { pending, completed, urgent, overdue, all: assignedPetitions.length };
  }, [assignedPetitions]);

  const visiblePetitions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assignedPetitions
      .filter((p) => {
        if (filterTab === 'pending' && p.status === 'Disposed') return false;
        if (filterTab === 'completed' && p.status !== 'Disposed') return false;
        if (filterTab === 'urgent' && (p.priority !== 'Urgent' || p.status === 'Disposed')) {
          return false;
        }
        if (q) {
          const hay = `${p.id} ${p.petitionerName} ${p.village} ${p.category} ${p.subject}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Put overdue & urgent pending first
        const ao = isOverdue(a) ? 1 : 0;
        const bo = isOverdue(b) ? 1 : 0;
        if (ao !== bo) return bo - ao;
        return computeDaysPending(b) - computeDaysPending(a);
      });
  }, [assignedPetitions, filterTab, searchQuery]);

  const handleAttachProof = async (petitionId: string, file: File | undefined) => {
    if (!file) return;
    try {
      const url = await readImageAsDataUrl(file, 720);
      setProofMap((prev) => ({
        ...prev,
        [petitionId]: { url, name: file.name },
      }));
    } catch {
      // Ignore unreadable file
    }
  };

  const handleAdvanceStatus = (petition: Petition) => {
    const nextStatus = NEXT_STATUS_MAP[petition.status];
    if (!nextStatus) return;

    const remarks = (remarksMap[petition.id] || '').trim();
    const proof = proofMap[petition.id];

    onUpdateStatus(
      petition.id,
      nextStatus,
      currentOfficial.name,
      currentOfficial.designation,
      remarks || `Progressed from ${petition.status} to ${nextStatus} during field update.`,
      proof?.url
    );

    setRemarksMap((prev) => ({ ...prev, [petition.id]: '' }));
    setProofMap((prev) => {
      const copy = { ...prev };
      delete copy[petition.id];
      return copy;
    });
  };

  return (
    <div className="space-y-5 pb-20 lg:pb-6">
      {/* Header & Official Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Field Official Work Queue
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            One-tap status updates with inspection remarks and proof photos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedOfficialId}
            onChange={(e) => onOfficialChange(e.target.value)}
            aria-label="Select handling official"
            className="flex-1 sm:flex-none min-w-[260px] px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            {OFFICIALS.map((off) => {
              const pCount = petitions.filter(
                (p) => p.assignedOfficialId === off.id && p.status !== 'Disposed'
              ).length;
              return (
                <option key={off.id} value={off.id}>
                  {off.name} ({off.designation}, {off.jurisdiction}) · {pCount} pending
                </option>
              );
            })}
          </select>
          <span className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 tabular-nums whitespace-nowrap">
            {counts.pending} Pending
          </span>
        </div>
      </div>

      {/* Search & Filter Segmented Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search assigned petitions..."
            className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-xl gap-1 overflow-x-auto">
          {(
            [
              { id: 'pending', label: `Assigned (${counts.pending})` },
              { id: 'urgent', label: `Urgent (${counts.urgent})` },
              { id: 'completed', label: `Completed (${counts.completed})` },
              { id: 'all', label: `All (${counts.all})` },
            ] as { id: OfficialTab; label: string }[]
          ).map((tab) => {
            const active = filterTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Petition Cards Grid (1 col mobile, 2 col desktop) */}
      {visiblePetitions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <p className="text-base font-semibold text-slate-900 mt-3">
            No petitions in this view
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Switch the filter tab or select another official to inspect assigned petitions.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {visiblePetitions.map((petition) => {
            const days = computeDaysPending(petition);
            const overdue = isOverdue(petition);
            const nextStatus = NEXT_STATUS_MAP[petition.status];
            const proof = proofMap[petition.id];
            const remarksValue = remarksMap[petition.id] || '';

            const nextBtnColor =
              nextStatus === 'Under Enquiry'
                ? 'bg-sky-700 hover:bg-sky-800'
                : nextStatus === 'Action Taken'
                ? 'bg-indigo-600 hover:bg-indigo-700'
                : nextStatus === 'Disposed'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-[#0b1e36] hover:bg-[#132c4c]';

            return (
              <div
                key={petition.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 shadow-xs"
              >
                <div className="space-y-3.5">
                  {/* Top Metadata Line */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-[#0b1e36] text-white font-mono text-xs font-semibold">
                        {petition.id}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium">
                        {petition.village}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-lg border tabular-nums ${
                          petition.status === 'Disposed'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : overdue
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {petition.status === 'Disposed'
                          ? `Disposed ${petition.disposedAt ? formatShortDate(petition.disposedAt) : ''}`
                          : overdue
                          ? `Overdue · ${days}d`
                          : `Pending ${days}d`}
                      </span>
                      {petition.priority === 'Urgent' && petition.status !== 'Disposed' && (
                        <span className="text-xs font-semibold px-2 py-1 rounded-lg bg-red-50 text-red-700 border border-red-200">
                          Urgent
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Petitioner & Category */}
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h2 className="text-base font-bold text-slate-900">
                        {petition.petitionerName}
                      </h2>
                      <span className="text-xs text-slate-500">· {petition.category}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenPetition(petition.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      History ({petition.auditTrail.length})
                    </button>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">{petition.subject}</p>

                  {/* Workflow Stepper */}
                  <div className="pt-1">
                    <StatusStepper currentStatus={petition.status} compact />
                  </div>
                </div>

                {/* Action Zone */}
                {nextStatus ? (
                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    <input
                      type="text"
                      value={remarksValue}
                      onChange={(e) =>
                        setRemarksMap((prev) => ({ ...prev, [petition.id]: e.target.value }))
                      }
                      placeholder="Add inspection remarks / action note..."
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />

                    {proof && (
                      <div className="flex items-center justify-between gap-3 p-2 bg-slate-50 border border-slate-200 rounded-lg">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={proof.url}
                            alt="Proof attachment preview"
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded object-cover border border-slate-200 shrink-0"
                          />
                          <span className="text-xs text-slate-700 truncate">{proof.name}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setProofMap((prev) => {
                              const copy = { ...prev };
                              delete copy[petition.id];
                              return copy;
                            })
                          }
                          className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                          aria-label="Remove proof photo"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <input
                      ref={(el) => {
                        fileInputRefs.current[petition.id] = el;
                      }}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        handleAttachProof(petition.id, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => fileInputRefs.current[petition.id]?.click()}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Camera className="w-4 h-4" />
                        Upload Proof Photo
                      </button>

                      <button
                        type="button"
                        onClick={() => handleAdvanceStatus(petition)}
                        className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap ${nextBtnColor}`}
                      >
                        {STATUS_ACTION_LABEL[petition.status]}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-emerald-700">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 className="w-4 h-4" />
                      Case disposed and closed
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenPetition(petition.id)}
                      className="font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      View Audit Log
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile Bottom Navigation Bar (only on mobile/small tablet) */}
      <nav
        aria-label="Official Quick Actions"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 h-16"
      >
        <button
          type="button"
          onClick={() => setFilterTab('pending')}
          className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer ${
            filterTab === 'pending' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <ClipboardList className="w-5 h-5" />
          Assigned ({counts.pending})
        </button>
        <button
          type="button"
          onClick={() => setFilterTab('completed')}
          className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer ${
            filterTab === 'completed' ? 'text-emerald-700' : 'text-slate-500'
          }`}
        >
          <CheckCircle2 className="w-5 h-5" />
          Completed
        </button>
        <button
          type="button"
          onClick={onSwitchToClerk}
          className="flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-slate-500 cursor-pointer"
        >
          <UploadCloud className="w-5 h-5" />
          Upload Scan
        </button>
        <button
          type="button"
          onClick={() => setFilterTab('urgent')}
          className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer ${
            filterTab === 'urgent' ? 'text-red-600' : 'text-slate-500'
          }`}
        >
          <AlertTriangle className="w-5 h-5" />
          Urgent ({counts.urgent})
        </button>
      </nav>
    </div>
  );
}
