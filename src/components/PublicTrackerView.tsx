import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Printer,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  PUBLIC_STAGE_DESCRIPTIONS,
  STATUS_BADGE_STYLES,
} from '../data/constants';
import { formatShortDate } from '../services/petitionService';
import { DivisionEmblem } from './Emblem';
import { StatusStepper } from './StatusStepper';
import type { Petition, PetitionStatus } from '../types/petition';

interface PublicTrackerViewProps {
  petitions: Petition[];
  initialSearchId?: string;
}

export function PublicTrackerView({
  petitions,
  initialSearchId = '',
}: PublicTrackerViewProps) {
  const [queryId, setQueryId] = useState(initialSearchId);
  const [activeId, setActiveId] = useState(initialSearchId);
  const [copied, setCopied] = useState(false);

  // Pick diverse clickable sample IDs dynamically from live state
  const samplePetitions = useMemo(() => {
    const picked: Petition[] = [];
    const wantedStatuses: PetitionStatus[] = [
      'Allocated',
      'Under Enquiry',
      'Action Taken',
      'Disposed',
    ];
    wantedStatuses.forEach((st) => {
      const match = petitions.find(
        (p) => p.status === st && !picked.some((x) => x.id === p.id)
      );
      if (match) picked.push(match);
    });
    // Include latest created petition if not already listed
    if (petitions[0] && !picked.some((x) => x.id === petitions[0].id)) {
      picked.unshift(petitions[0]);
    }
    return picked.slice(0, 5);
  }, [petitions]);

  const foundPetition = useMemo(() => {
    const normalized = activeId.trim().toUpperCase();
    if (!normalized) return null;
    return petitions.find((p) => p.id.toUpperCase() === normalized) || null;
  }, [petitions, activeId]);

  const stageDates = useMemo(() => {
    if (!foundPetition) return {};
    const map: Partial<Record<PetitionStatus, string>> = {};
    foundPetition.auditTrail.forEach((entry) => {
      if (!map[entry.status]) {
        map[entry.status] = formatShortDate(entry.timestamp);
      }
    });
    return map;
  }, [foundPetition]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveId(queryId.trim().toUpperCase());
  };

  const handlePickSample = (id: string) => {
    setQueryId(id);
    setActiveId(id);
  };

  const handleCopy = async () => {
    if (!foundPetition) return;
    try {
      await navigator.clipboard.writeText(
        `${foundPetition.id} — Status: ${foundPetition.status} (Last Updated: ${formatShortDate(
          foundPetition.updatedAt
        )})`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-3 sm:py-6 space-y-6">
      {/* Citizen Lookup Hero Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 text-center">
        <div className="flex justify-center mb-3">
          <DivisionEmblem size={48} />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Public Petition Status Tracker
        </h1>
        <p className="text-sm text-slate-500 mt-2 max-w-xl mx-auto">
          Office of the Sub-Collector, Padmanabhapuram · Enter your petition tracking number
          to view live progress across revenue and field stages.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-6 max-w-xl mx-auto flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={queryId}
              onChange={(e) => setQueryId(e.target.value)}
              placeholder="Enter Petition ID (e.g., PBM-2026-0401)"
              className="w-full pl-10 pr-4 py-3 text-sm font-mono bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 uppercase"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-3 rounded-xl text-sm font-semibold bg-[#0b1e36] text-white hover:bg-[#132c4c] transition-colors cursor-pointer whitespace-nowrap"
          >
            Track Status
          </button>
        </form>

        {/* Sample Clickable IDs */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="text-slate-500 mr-1">Try sample ID:</span>
          {samplePetitions.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handlePickSample(sample.id)}
              className={`px-2.5 py-1 rounded-md font-mono font-semibold border transition-colors cursor-pointer ${
                activeId.toUpperCase() === sample.id.toUpperCase()
                  ? 'bg-blue-50 text-blue-700 border-blue-300'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {sample.id}
            </button>
          ))}
        </div>
      </div>

      {/* Not Found State */}
      {activeId && !foundPetition && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-900">
              No petition found for &ldquo;{activeId}&rdquo;
            </p>
            <p className="text-xs text-red-700 mt-1">
              Please verify the ID printed on your inward acknowledgement slip (format: PBM-2026-XXXX), or choose one of the sample IDs above.
            </p>
          </div>
        </div>
      )}

      {/* Found Status Receipt */}
      {foundPetition && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {/* Header Strip */}
          <div className="px-6 py-5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500 font-medium">Petition Tracking Number</p>
              <div className="flex flex-wrap items-center gap-3 mt-1">
                <h2 className="text-2xl font-bold font-mono text-slate-900">
                  {foundPetition.id}
                </h2>
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-md border text-xs font-semibold ${
                    STATUS_BADGE_STYLES[foundPetition.status].bg
                  } ${STATUS_BADGE_STYLES[foundPetition.status].text} ${
                    STATUS_BADGE_STYLES[foundPetition.status].border
                  }`}
                >
                  {foundPetition.status}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Summary'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-7">
            {/* Horizontal Progress Stepper */}
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-4">
                Progress Timeline
              </p>
              <StatusStepper
                currentStatus={foundPetition.status}
                stageDates={stageDates}
              />
            </div>

            {/* Public Status Message */}
            <div className="rounded-xl bg-blue-50/70 border border-blue-200 px-4 py-3.5 text-sm text-blue-950">
              <p className="font-semibold text-blue-900">
                Current Stage: {foundPetition.status}
              </p>
              <p className="text-xs sm:text-sm text-blue-900/85 mt-1 leading-relaxed">
                {PUBLIC_STAGE_DESCRIPTIONS[foundPetition.status]}
              </p>
            </div>

            {/* Privacy-safe Metadata Grid (no internal official remarks or phone numbers) */}
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-5 pt-2 border-t border-slate-100 text-xs sm:text-sm">
              <div>
                <dt className="text-xs text-slate-500">Village / Taluk</dt>
                <dd className="font-semibold text-slate-900 mt-1">
                  {foundPetition.village}
                </dd>
                <dd className="text-xs text-slate-500">{foundPetition.taluk}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Category</dt>
                <dd className="font-semibold text-slate-900 mt-1">
                  {foundPetition.category}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Date Received</dt>
                <dd className="font-semibold text-slate-900 mt-1 tabular-nums">
                  {formatShortDate(foundPetition.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Last Updated</dt>
                <dd className="font-semibold text-slate-900 mt-1 tabular-nums">
                  {formatShortDate(foundPetition.updatedAt)}
                </dd>
              </div>
            </dl>

            {/* Privacy Assurance Notice */}
            <div className="pt-4 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                For citizen privacy and administrative integrity, internal officer notes, phone numbers, and field enquiries are withheld from public lookup.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
