import { Check } from 'lucide-react';
import { STATUS_ORDER } from '../data/constants';
import { statusLabel } from '../data/i18n';
import type { PetitionStatus } from '../types/petition';

interface StatusStepperProps {
  currentStatus: PetitionStatus;
  compact?: boolean;
  stageDates?: Partial<Record<PetitionStatus, string>>;
  language?: 'en' | 'ta';
}

export function StatusStepper({
  currentStatus,
  compact = false,
  stageDates,
  language = 'en',
}: StatusStepperProps) {
  const currentIndex = STATUS_ORDER.indexOf(currentStatus);

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className={`flex items-start justify-between ${compact ? 'min-w-[300px]' : 'min-w-[520px]'}`}>
        {STATUS_ORDER.map((step, index) => {
          const isCompleted =
            index < currentIndex || (currentStatus === 'Disposed' && index === currentIndex);
          const isCurrent = index === currentIndex && currentStatus !== 'Disposed';

          return (
            <div key={step} className="relative flex flex-1 flex-col items-center text-center">
              {/* Connecting line left */}
              {index > 0 && (
                <div
                  className={`absolute top-[13px] right-1/2 w-full h-[2px] -z-0 ${
                    index <= currentIndex ? 'bg-emerald-500' : 'bg-slate-200'
                  }`}
                />
              )}
              {/* Node */}
              <div
                className={`relative z-10 flex items-center justify-center rounded-full border-2 transition-colors ${
                  compact ? 'w-7 h-7' : 'w-7 h-7 sm:w-8 sm:h-8'
                } ${
                  isCompleted
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : isCurrent
                    ? 'bg-white border-amber-500 text-amber-600 ring-4 ring-amber-50'
                    : 'bg-white border-slate-300 text-slate-300'
                }`}
              >
                {isCompleted ? (
                  <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                ) : (
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      isCurrent ? 'bg-amber-500' : 'bg-transparent'
                    }`}
                  />
                )}
              </div>
              <span
                className={`mt-2 leading-tight px-1 ${
                  compact ? 'text-[10px]' : 'text-xs'
                } ${
                  isCompleted
                    ? 'font-medium text-slate-700'
                    : isCurrent
                    ? 'font-semibold text-slate-900'
                    : 'text-slate-400'
                }`}
              >
                {statusLabel(step, language)}
              </span>
              {stageDates?.[step] && !compact && (
                <span className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                  {stageDates[step]}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
