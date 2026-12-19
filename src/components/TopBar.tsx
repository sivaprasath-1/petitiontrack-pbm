import { useEffect, useRef, useState } from 'react';
import { Bell, AlertTriangle, ChevronRight } from 'lucide-react';
import { DivisionEmblem } from './Emblem';
import { computeDaysPending } from '../services/petitionService';
import type { Petition, RoleView, StaffUser } from '../types/petition';

interface TopBarProps {
  activeRole: RoleView;
  onRoleChange: (role: RoleView) => void;
  overduePetitions: Petition[];
  onOpenPetition: (petitionId: string) => void;
  onViewAllOverdue: () => void;
  staff: StaffUser | null;
  onLogin: () => void;
  onLogout: () => void;
  language: 'en' | 'ta';
  onLanguageChange: (language: 'en' | 'ta') => void;
}

const roleForStaff = (role: StaffUser['role']): RoleView =>
  role === 'sub_collector' ? 'sub-collector' : role;

export function TopBar({
  activeRole,
  onRoleChange,
  overduePetitions,
  onOpenPetition,
  onViewAllOverdue,
  staff,
  onLogin,
  onLogout,
  language,
  onLanguageChange,
}: TopBarProps) {
  const [alertsOpen, setAlertsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    if (alertsOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [alertsOpen]);

  const visibleRoles: { id: RoleView; label: string; shortLabel: string }[] = [
    ...(staff ? [{
      id: roleForStaff(staff.role),
      label: staff.role === 'sub_collector' ? 'Sub-Collector' : staff.role === 'clerk' ? 'Office Clerk' : 'Handling Official',
      shortLabel: staff.role === 'sub_collector' ? 'Sub-Collector' : staff.role === 'clerk' ? 'Clerk' : 'Official',
    }] : []),
    { id: 'public', label: language === 'ta' ? 'பொது கண்காணிப்பு' : 'Public Tracker', shortLabel: language === 'ta' ? 'பொது' : 'Public' },
  ];
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <header className="sticky top-0 z-40 bg-[#0b1e36] text-white shadow-sm border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 h-16">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onRoleChange(staff ? roleForStaff(staff.role) : 'public')}
            className="flex items-center gap-3 text-left shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-lg py-1"
          >
            <DivisionEmblem size={38} />
            <div className="min-w-0">
              <p className="hidden sm:block text-[10px] font-medium tracking-wider uppercase text-slate-300 leading-none mb-1 whitespace-nowrap">
                Office of the Sub-Collector, Padmanabhapuram
              </p>
              <p className="text-base font-bold tracking-tight text-white leading-none whitespace-nowrap">
                PetitionTrack PBM
              </p>
              <p className="hidden md:block text-[10px] text-slate-400 leading-none mt-1 whitespace-nowrap">
                Revenue &amp; Disaster Management Dept · Kanniyakumari District
              </p>
            </div>
          </button>

          <nav
            aria-label="Application sections"
            className="hidden lg:flex items-center bg-white/10 rounded-lg p-1 gap-0.5 shrink-0"
          >
            {visibleRoles.map((role) => {
              const active = role.id === activeRole;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => onRoleChange(role.id)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                    active
                      ? 'bg-white text-[#0b1e36] shadow-xs'
                      : 'text-slate-200 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {language === 'ta' && role.id !== 'public' ? (role.id === 'sub-collector' ? 'துணை ஆட்சியர்' : role.id === 'clerk' ? 'அலுவலக எழுத்தர்' : 'கள அலுவலர்') : role.label}
                </button>
              );
            })}
          </nav>

          {/* Right Utilities: Wired Overdue Alerts + Current Role Label */}
          <div className="flex items-center gap-3 shrink-0">
            <label className="sr-only" htmlFor="language-select">Language</label>
            <select
              id="language-select"
              value={language}
              onChange={(event) => onLanguageChange(event.target.value as 'en' | 'ta')}
              className="rounded-md border border-white/20 bg-white/10 px-2 py-1.5 text-xs text-white"
            >
              <option className="text-slate-900" value="en">English</option>
              <option className="text-slate-900" value="ta">தமிழ்</option>
            </select>
            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setAlertsOpen((v) => !v)}
                aria-label={`View ${overduePetitions.length} overdue petition alerts`}
                className="relative flex items-center justify-center w-9 h-9 rounded-lg text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <Bell className="w-[18px] h-[18px]" />
                {overduePetitions.length > 0 && staff?.role === 'sub_collector' && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-[10px] font-bold text-white flex items-center justify-center tabular-nums">
                    {overduePetitions.length}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white text-slate-900 rounded-xl shadow-lg border border-slate-200 overflow-hidden z-50">
                  <div className="px-4 py-3 bg-amber-50 border-b border-amber-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span className="text-xs font-semibold text-amber-900">
                        Overdue Alerts (&gt;7 Days)
                      </span>
                    </div>
                    <span className="text-xs font-bold text-red-600 tabular-nums">
                      {overduePetitions.length}
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {overduePetitions.length === 0 ? (
                      <p className="px-4 py-6 text-xs text-slate-500 text-center">
                        All pending petitions are within the 7-day SLA.
                      </p>
                    ) : (
                      overduePetitions.slice(0, 5).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setAlertsOpen(false);
                            onOpenPetition(p.id);
                          }}
                          className="w-full px-4 py-3 text-left hover:bg-slate-50 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-blue-700 font-mono">
                              {p.id}
                            </p>
                            <p className="text-xs text-slate-700 truncate">
                              {p.category} · {p.village}
                            </p>
                            <p className="text-[11px] font-medium text-red-600 mt-0.5 tabular-nums">
                              Pending {computeDaysPending(p)} days
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        </button>
                      ))
                    )}
                  </div>
                  {overduePetitions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setAlertsOpen(false);
                        onViewAllOverdue();
                      }}
                      className="w-full px-4 py-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 border-t border-slate-100 transition-colors cursor-pointer"
                    >
                      Open Overdue Registry →
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-white/15">
              <div className="w-8 h-8 rounded-full bg-blue-500/25 border border-blue-300/30 flex items-center justify-center text-xs font-bold text-blue-100 shrink-0">
                {staff ? staff.name.slice(0, 2).toUpperCase() : 'PT'}
              </div>
              <div className="text-left leading-tight">
                <p className="text-xs font-semibold text-white whitespace-nowrap">
                {staff ? staff.name : (language === 'ta' ? 'பொது கண்காணிப்பு' : 'Public Tracker')}
                </p>
                <p className="text-[10px] text-slate-300 tabular-nums whitespace-nowrap">
                  {todayLabel}
                </p>
              </div>
            </div>
            {staff ? (
              <button type="button" onClick={onLogout} className="rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10">
                {language === 'ta' ? 'வெளியேறு' : 'Logout'}
              </button>
            ) : (
              <button type="button" onClick={onLogin} className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#0b1e36] hover:bg-slate-100">
                {language === 'ta' ? 'பணியாளர் உள்நுழைவு' : 'Staff Login'}
              </button>
            )}
          </div>
        </div>

        <nav
          aria-label="Application sections"
          className="flex lg:hidden items-center gap-1 pb-2.5 overflow-x-auto no-scrollbar"
        >
          {visibleRoles.map((role) => {
            const active = role.id === activeRole;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => onRoleChange(role.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#0b1e36]'
                    : 'bg-white/10 text-slate-200 hover:bg-white/15'
                }`}
              >
                {language === 'ta' && role.id !== 'public' ? (role.id === 'sub-collector' ? 'துணை ஆட்சியர்' : role.id === 'clerk' ? 'எழுத்தர்' : 'கள அலுவலர்') : role.shortLabel}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
