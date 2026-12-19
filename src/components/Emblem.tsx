import type { Petition } from '../types/petition';
import { formatShortDate } from '../services/petitionService';

export function DivisionEmblem({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-label="Office of the Sub-Collector, Padmanabhapuram Emblem"
      className="shrink-0"
    >
      <circle cx="32" cy="32" r="30" fill="#0f294a" stroke="#eab308" strokeWidth="2.5" />
      <circle cx="32" cy="32" r="24" fill="#13345c" stroke="#facc15" strokeWidth="1" strokeDasharray="2 2" />
      {/* Stylized temple gopuram silhouette echoing Tamil Nadu Revenue emblem */}
      <path d="M23 44H41V46H23V44Z" fill="#facc15" />
      <path d="M25 38H39L40 43H24L25 38Z" fill="#f8fafc" />
      <path d="M27 32H37L38 37H26L27 32Z" fill="#e2e8f0" />
      <path d="M29 26H35L36 31H28L29 26Z" fill="#f8fafc" />
      <path d="M30.5 21H33.5L34.5 25H29.5L30.5 21Z" fill="#facc15" />
      <rect x="30" y="39.5" width="4" height="4.5" rx="0.5" fill="#0f294a" />
      <rect x="29.5" y="18.5" width="5" height="2" rx="1" fill="#eab308" />
      {/* Subtle crest wreath arcs */}
      <path
        d="M17 42C13 36 13 26 19 20M47 42C51 36 51 26 45 20"
        stroke="#4ade80"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M22 49C28 52 36 52 42 49"
        stroke="#facc15"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface DocumentPreviewSheetProps {
  petition?: Pick<
    Petition,
    'id' | 'petitionerName' | 'village' | 'taluk' | 'category' | 'subject' | 'createdAt' | 'documentUrl' | 'documentName'
  >;
  compact?: boolean;
}

/**
 * Renders either the real uploaded petition scan or an authentic scanned
 * letter representation so every seeded petition has a crisp document preview.
 */
export function DocumentPreviewSheet({ petition, compact = false }: DocumentPreviewSheetProps) {
  if (!petition) return null;

  if (petition.documentUrl) {
    return (
      <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
        <img
          src={petition.documentUrl}
          alt={petition.documentName || `Uploaded scan for ${petition.id}`}
          referrerPolicy="no-referrer"
          className={`w-full object-contain bg-white ${compact ? 'max-h-56' : 'max-h-[420px]'}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`rounded-lg border border-slate-200 bg-white text-slate-800 shadow-xs ${
        compact ? 'p-4 text-[11px]' : 'p-6 text-xs sm:text-sm'
      }`}
    >
      <div className="flex flex-col items-center text-center border-b border-slate-200 pb-3 mb-3">
        <DivisionEmblem size={compact ? 28 : 36} />
        <p className="font-semibold text-slate-900 mt-1.5 tracking-tight">
          Office of the Sub-Collector, Padmanabhapuram
        </p>
        <p className="text-[10px] text-slate-500">
          Revenue &amp; Disaster Management Dept. · Kanniyakumari District
        </p>
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-600 mb-3 font-mono tabular-nums">
        <span>Ref: {petition.id}</span>
        <span>Date: {formatShortDate(petition.createdAt)}</span>
      </div>

      <div className="space-y-2 leading-relaxed">
        <p>
          <span className="font-semibold text-slate-900">From:</span> {petition.petitionerName},{' '}
          {petition.village} ({petition.taluk})
        </p>
        <p>
          <span className="font-semibold text-slate-900">Category:</span> {petition.category}
        </p>
        <p className="pt-1 text-slate-700">
          <span className="font-semibold text-slate-900">Subject:</span> {petition.subject}
        </p>
        {!compact && (
          <p className="text-slate-600 pt-1">
            Respected Sir/Madam, I humbly submit this grievance petition requesting necessary field
            enquiry and timely redressal through the concerned revenue officials of {petition.taluk}.
            Copies of supporting identity and land/residence records are enclosed at the inward counter.
          </p>
        )}
      </div>

      <div className="mt-5 pt-3 border-t border-dashed border-slate-200 flex items-end justify-between text-[10px] text-slate-500">
        <div>
          <p className="font-mono">{petition.documentName || `${petition.id}.jpg`}</p>
          <p>Inward Register Digitised Copy</p>
        </div>
        <div className="text-right">
          <div className="inline-block border border-indigo-300 text-indigo-700 bg-indigo-50/70 rounded px-2 py-0.5 font-mono text-[9px]">
            RECEIVED · PBM
          </div>
          <p className="mt-1 font-medium text-slate-700">Sd/- {petition.petitionerName}</p>
        </div>
      </div>
    </div>
  );
}
