import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Maximize2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  NEXT_STATUS_MAP,
  STATUS_BADGE_STYLES,
} from '../data/constants';
import { statusActionLabel, statusLabel } from '../data/i18n';
import {
  computeDaysPending,
  formatDateTime,
  formatShortDate,
  isOverdue,
} from '../services/petitionService';
import { DocumentPreviewSheet } from './Emblem';
import { StatusStepper } from './StatusStepper';
import type { Official, Petition, PetitionStatus } from '../types/petition';

interface PetitionDetailDrawerProps {
  petition: Petition | null;
  onClose: () => void;
  onReallocate: (petitionId: string, newOfficialId: string, remarks?: string) => void;
  onUpdateStatus: (
    petitionId: string,
    newStatus: PetitionStatus,
    actor: string,
    actorRole: string,
    remarks: string
  ) => void;
  officials: Official[];
  language: 'en' | 'ta';
  canManage: boolean;
}

export function PetitionDetailDrawer({
  petition,
  onClose,
  onReallocate,
  onUpdateStatus,
  officials,
  language,
  canManage,
}: PetitionDetailDrawerProps) {
  const [selectedOfficial, setSelectedOfficial] = useState('');
  const [reallocateNote, setReallocateNote] = useState('');
  const [statusRemark, setStatusRemark] = useState('');
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    if (petition) {
      setSelectedOfficial(petition.assignedOfficialId);
      setReallocateNote('');
      setStatusRemark('');
      setZoomOpen(false);
    }
  }, [petition]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomOpen) setZoomOpen(false);
        else onClose();
      }
    };
    if (petition) {
      document.addEventListener('keydown', onKeyDown);
    }
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [petition, zoomOpen, onClose]);

  if (!petition) return null;

  const currentOfficial = officials.find((official) => official.id === petition.assignedOfficialId);
  const days = computeDaysPending(petition);
  const overdue = isOverdue(petition);
  const badge = STATUS_BADGE_STYLES[petition.status];
  const nextStatus = NEXT_STATUS_MAP[petition.status];
  const chronologicalTrail = [...petition.auditTrail].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const handleReallocateSubmit = () => {
    if (!selectedOfficial || selectedOfficial === petition.assignedOfficialId) return;
    onReallocate(petition.id, selectedOfficial, reallocateNote.trim() || undefined);
    setReallocateNote('');
  };

  const handleAdvanceStatus = () => {
    if (!nextStatus) return;
    onUpdateStatus(
      petition.id,
      nextStatus,
      'Sub-Collector',
      'Sub-Collector',
      statusRemark.trim() || `Status updated to ${nextStatus} by Sub-Collector office.`
    );
    setStatusRemark('');
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex justify-end">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px] transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Slide-over Panel */}
        <aside
          role="dialog"
          aria-modal="true"
          aria-label={`Petition Details for ${petition.id}`}
          className="relative z-10 w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
        >
          {/* Drawer Header */}
          <div className="px-6 py-4 bg-[#0b1e36] text-white flex items-start justify-between gap-4 shrink-0">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg font-bold font-mono tracking-tight">
                  {petition.id}
                </h2>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${badge.bg} ${badge.text} ${badge.border}`}
                >
                  {statusLabel(petition.status, language)}
                </span>
                {petition.priority === 'Urgent' && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-red-600 text-white">
                    Urgent
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-1">
                {petition.category} · {petition.village} ({petition.taluk})
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close detail drawer"
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Overdue Indicator Banner */}
            {overdue && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2.5 text-red-800 text-xs font-medium">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                <span>
                  Overdue by <strong className="tabular-nums">{days - 7}</strong> days past the 7-day SLA ({days} days pending since {formatShortDate(petition.createdAt)}).
                </span>
              </div>
            )}

            {/* Key Summary Grid */}
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-100 text-xs">
              <div>
                <dt className="text-slate-500">Petitioner</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">
                  {petition.petitionerName}
                </dd>
                {petition.phone && (
                  <dd className="text-slate-500 font-mono text-[11px] mt-0.5">
                    {petition.phone}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-slate-500">Current Custodian</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">
                  {currentOfficial?.name || petition.assignedOfficialId}
                </dd>
                <dd className="text-slate-500 text-[11px]">
                  {currentOfficial?.shortLabel}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Days Pending</dt>
                <dd
                  className={`font-bold mt-0.5 tabular-nums flex items-center gap-1 ${
                    petition.status === 'Disposed'
                      ? 'text-emerald-700'
                      : overdue
                      ? 'text-red-600'
                      : 'text-slate-900'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {petition.status === 'Disposed' ? `Closed in ${days}d` : `${days} Days`}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Submitted Date</dt>
                <dd className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {formatShortDate(petition.createdAt)}
                </dd>
              </div>
            </dl>

            {/* Subject */}
            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-1.5">
                Petition Subject
              </h3>
              <p className="text-sm text-slate-800 leading-relaxed">{petition.subject}</p>
            </div>

            {/* Workflow Stepper */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <StatusStepper currentStatus={petition.status} compact language={language} />
            </div>

            {/* Re-allocate Official Control */}
            {canManage && (
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <UserCheck className="w-4 h-4 text-blue-700" />
                  Re-allocate Handling Official
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <select
                    value={selectedOfficial}
                    onChange={(e) => setSelectedOfficial(e.target.value)}
                    aria-label="Re-allocate official"
                    className="flex-1 px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  >
                    {officials.map((off) => (
                      <option key={off.id} value={off.id}>
                        {off.name} — {off.designation} ({off.jurisdiction})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={selectedOfficial === petition.assignedOfficialId}
                    onClick={handleReallocateSubmit}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0b1e36] text-white hover:bg-[#132c4c] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Re-allocate
                  </button>
                </div>
                {selectedOfficial !== petition.assignedOfficialId && (
                  <input
                    type="text"
                    value={reallocateNote}
                    onChange={(e) => setReallocateNote(e.target.value)}
                    placeholder="Optional reason for re-allocation (logged in audit timeline)..."
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-500"
                  />
                )}
              </div>
            )}

            {/* Sub-Collector Quick Status Oversight */}
            {canManage && nextStatus && (
              <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/50">
                <p className="text-xs font-semibold text-slate-800">
                  Update Status (Oversight Action)
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={statusRemark}
                    onChange={(e) => setStatusRemark(e.target.value)}
                    placeholder={`Remark for "${nextStatus}" update...`}
                    className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={handleAdvanceStatus}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {statusActionLabel(petition.status, language)}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Uploaded Document Preview */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-slate-700">
                  Digitised Petition Document
                </h3>
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  Enlarge
                </button>
              </div>
              <DocumentPreviewSheet petition={petition} compact />
            </div>

            {/* Chronological Audit Timeline */}
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-4">
                Chronological Audit Timeline ({chronologicalTrail.length})
              </h3>
              <ol className="relative border-l border-slate-200 ml-2.5 space-y-5">
                {chronologicalTrail.map((entry) => {
                  const st = STATUS_BADGE_STYLES[entry.status];
                  return (
                    <li key={entry.id} className="ml-5">
                      <span
                        className="absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-white"
                        style={{ backgroundColor: st.chartColor }}
                      />
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              {entry.action}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${st.bg} ${st.text} ${st.border}`}
                            >
                              {statusLabel(entry.status, language)}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {formatDateTime(entry.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {entry.remarks}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          By <strong className="text-slate-700">{entry.actor}</strong> · {entry.actorRole}
                        </p>
                        {entry.proofPhotoUrl && (
                          <div className="pt-2">
                            <img
                              src={entry.proofPhotoUrl}
                              alt="Attached field action proof"
                              referrerPolicy="no-referrer"
                              className="max-h-40 rounded-lg border border-slate-200 object-cover bg-white"
                            />
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </aside>
      </div>

      {/* Document Enlarge Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/75 flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="max-w-3xl w-full bg-white rounded-2xl p-4 sm:p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-bold text-slate-900 font-mono">
                {petition.id} · {petition.documentName || 'Petition Document'}
              </p>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close enlarged document"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <DocumentPreviewSheet petition={petition} />
          </div>
        </div>
      )}
    </>
  );
}
