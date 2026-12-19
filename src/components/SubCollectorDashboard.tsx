import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Printer,
  Search,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CATEGORIES,
  STATUS_BADGE_STYLES,
  STATUS_ORDER,
} from '../data/constants';
import { statusLabel } from '../data/i18n';
import {
  computeDaysPending,
  exportPetitionsCsv,
  isOverdue,
} from '../services/petitionService';
import type { Official, Petition, PetitionCategory, PetitionStatus } from '../types/petition';

interface SubCollectorDashboardProps {
  petitions: Petition[];
  onOpenPetition: (petitionId: string) => void;
  onSeedData: () => void;
  canSeed: boolean;
  overdueFilterSignal: number;
  language: 'en' | 'ta';
  officials: Official[];
}

export function SubCollectorDashboard({
  petitions,
  onOpenPetition,
  onSeedData,
  canSeed,
  overdueFilterSignal,
  language,
  officials,
}: SubCollectorDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PetitionStatus>('ALL');
  const [officialFilter, setOfficialFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | PetitionCategory>('ALL');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [lastSignal, setLastSignal] = useState(overdueFilterSignal);
  const tableRef = useRef<HTMLDivElement>(null);

  // React to top-bar "Open Overdue Registry" click
  if (overdueFilterSignal !== lastSignal) {
    setLastSignal(overdueFilterSignal);
    setOverdueOnly(true);
    setStatusFilter('ALL');
    setTimeout(() => {
      tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  const stats = useMemo(() => {
    const total = petitions.length;
    const disposed = petitions.filter((p) => p.status === 'Disposed').length;
    const pending = total - disposed;
    const overdueList = petitions
      .filter((p) => isOverdue(p))
      .sort((a, b) => computeDaysPending(b) - computeDaysPending(a));
    const resolutionRate = total > 0 ? Math.round((disposed / total) * 1000) / 10 : 0;
    return { total, pending, disposed, overdueList, resolutionRate };
  }, [petitions]);

  const statusChartData = useMemo(() => {
    const total = petitions.length || 1;
    return STATUS_ORDER.map((status) => {
      const count = petitions.filter((p) => p.status === status).length;
      return {
        name: statusLabel(status, language),
        value: count,
        pct: Math.round((count / total) * 100),
        color: STATUS_BADGE_STYLES[status].chartColor,
      };
    }).filter((item) => item.value > 0);
  }, [petitions, language]);

  const officialChartData = useMemo(() => {
    return officials.map((off) => ({
      name: off.shortLabel,
      fullName: `${off.name} (${off.designation})`,
      pending: petitions.filter(
        (p) => p.assignedOfficialId === off.id && p.status !== 'Disposed'
      ).length,
    })).sort((a, b) => b.pending - a.pending);
  }, [petitions, officials]);

  const categoryChartData = useMemo(() => {
    return CATEGORIES.map((cat) => ({
      name: cat,
      count: petitions.filter((p) => p.category === cat).length,
    })).sort((a, b) => b.count - a.count);
  }, [petitions]);

  const filteredPetitions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return petitions
      .filter((p) => {
        if (overdueOnly && !isOverdue(p)) return false;
        if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
        if (officialFilter !== 'ALL' && p.assignedOfficialId !== officialFilter) return false;
        if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
        if (q) {
          const official = officials.find((candidate) => candidate.id === p.assignedOfficialId);
          const haystack = [
            p.id,
            p.petitionerName,
            p.village,
            p.taluk,
            p.subject,
            p.category,
            official?.name ?? '',
            official?.shortLabel ?? '',
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [petitions, searchQuery, statusFilter, officialFilter, categoryFilter, overdueOnly, officials]);

  const handleJumpOverdue = () => {
    setOverdueOnly(true);
    setStatusFilter('ALL');
    setOfficialFilter('ALL');
    setCategoryFilter('ALL');
    tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setOfficialFilter('ALL');
    setCategoryFilter('ALL');
    setOverdueOnly(false);
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'ALL' ||
    officialFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    overdueOnly;

  return (
    <div className="space-y-6 print-dashboard">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {language === 'ta' ? 'பிரிவு கண்காணிப்பு மற்றும் பகுப்பாய்வு' : 'Division Oversight & Analytics'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {language === 'ta' ? `பத்மநாபபுரம் பிரிவின் 12 கிராமங்களில் ${stats.total} மனுக்கள் கண்காணிக்கப்படுகின்றன.` : `Monitoring ${stats.total} petitions across 12 Padmanabhapuram division villages.`}
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          {canSeed && (
            <button type="button" onClick={onSeedData} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800">
              {language === 'ta' ? 'மாதிரி தரவைச் சேர்க்க' : 'Seed Sample Data'}
            </button>
          )}
          <button type="button" onClick={() => exportPetitionsCsv(filteredPetitions)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Download className="h-3.5 w-3.5" />
            {language === 'ta' ? 'CSV ஏற்றுமதி' : 'Export CSV'}
          </button>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Printer className="h-3.5 w-3.5" />
            {language === 'ta' ? 'அச்சிடு' : 'Print'}
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-start gap-4">
          <div className="w-11 h-11 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Petitions (This Month)</p>
            <p className="text-3xl font-bold text-slate-900 tabular-nums leading-tight mt-1">
              {stats.total}
            </p>
            <p className="text-xs text-blue-700 font-medium mt-1">Active division register</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-start gap-4">
          <div className="w-11 h-11 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Pending Action</p>
            <p className="text-3xl font-bold text-slate-900 tabular-nums leading-tight mt-1">
              {stats.pending}
            </p>
            <p className="text-xs text-slate-500 mt-1">Awaiting enquiry / disposal</p>
          </div>
        </div>

        <div className="bg-[#fffaf0] rounded-xl border border-amber-200 p-5 flex items-start gap-4">
          <div className="w-11 h-11 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-red-700">Overdue (&gt;7 Days)</p>
            <p className="text-3xl font-bold text-red-600 tabular-nums leading-tight mt-1">
              {stats.overdueList.length}
            </p>
            <p className="text-xs text-slate-600 mt-1">Immediate review required</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-start gap-4">
          <div className="w-11 h-11 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Disposed</p>
            <p className="text-3xl font-bold text-slate-900 tabular-nums leading-tight mt-1">
              {stats.disposed}
            </p>
            <p className="text-xs text-emerald-700 font-medium mt-1 tabular-nums">
              {stats.resolutionRate}% resolution rate
            </p>
          </div>
        </div>
      </div>

      {/* Overdue Alert Banner */}
      {stats.overdueList.length > 0 && (
        <div className="bg-[#fffbeb] border border-amber-200 rounded-xl px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <p className="text-sm font-semibold">
                {stats.overdueList.length} Petitions are Overdue (&gt;7 Days) — Oldest pending cases:
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-amber-900/90 pl-6">
              {stats.overdueList.slice(0, 3).map((p) => (
                <span key={p.id} className="inline-flex items-center gap-1.5">
                  <span className="font-mono font-semibold text-slate-900">{p.id}</span>
                  <span>
                    ({p.category}, {p.village} · {computeDaysPending(p)}d)
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenPetition(p.id)}
                    className="font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-2 cursor-pointer"
                  >
                    View
                  </button>
                </span>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={handleJumpOverdue}
            className="self-start lg:self-center text-xs font-semibold text-amber-900 hover:text-amber-950 bg-amber-100 hover:bg-amber-200/80 border border-amber-300 rounded-lg px-3.5 py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            View Overdue List →
          </button>
        </div>
      )}

      {/* Charts Row 1: Status Donut + Official Load Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-slate-900">Petitions by Status</h2>
            <p className="text-xs text-slate-500">Current distribution across workflow stages</p>
          </div>
          <div className="flex-1 flex flex-col sm:flex-row items-center gap-4 min-h-[220px]">
            <div className="w-48 h-48 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={2}
                  >
                    {statusChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      `${String(value)} petitions`,
                      String(name),
                    ]}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 w-full space-y-2.5">
              {statusChartData.map((item) => (
                <div key={item.name} className="flex items-center justify-between text-xs gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-slate-700 font-medium truncate">{item.name}</span>
                  </div>
                  <span className="tabular-nums font-semibold text-slate-900 shrink-0">
                    {item.value}{' '}
                    <span className="text-slate-400 font-normal">({item.pct}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-slate-900">Pending Load by Official</h2>
            <p className="text-xs text-slate-500">Active un-disposed petitions currently assigned</p>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={officialChartData}
                margin={{ top: 20, right: 12, left: -16, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: unknown) => [`${String(value)} pending`, 'Load']}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.fullName || ''
                  }
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="pending" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={54}>
                  <LabelList
                    dataKey="pending"
                    position="top"
                    style={{ fontSize: 12, fontWeight: 600, fill: '#0f172a' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Petitions by Category */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Petitions by Category</h2>
            <p className="text-xs text-slate-500">Breakdown across civic and revenue grievance categories</p>
          </div>
        </div>
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={categoryChartData}
              margin={{ top: 18, right: 16, left: -16, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={{ stroke: '#e2e8f0' }}
                tickLine={false}
                interval={0}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(value: unknown) => [`${String(value)} petitions`, 'Count']}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="count" fill="#0f294a" radius={[6, 6, 0, 0]} maxBarSize={48}>
                <LabelList
                  dataKey="count"
                  position="top"
                  style={{ fontSize: 11, fontWeight: 600, fill: '#334155' }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Master Petition Registry Table */}
      <div
        ref={tableRef}
        className="bg-white rounded-xl border border-slate-200 overflow-hidden scroll-mt-24"
      >
        <div className="p-5 border-b border-slate-100 space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Master Petition Registry</h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Showing {filteredPetitions.length} of {petitions.length} petitions
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:flex-none sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ID, name, village, subject..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | PetitionStatus)}
                aria-label="Filter by status"
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                <option value="ALL">All Statuses</option>
                {STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {statusLabel(st, language)}
                  </option>
                ))}
              </select>

              <select
                value={officialFilter}
                onChange={(e) => setOfficialFilter(e.target.value)}
                aria-label="Filter by official"
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                <option value="ALL">All Officials</option>
                {officials.map((off) => (
                  <option key={off.id} value={off.id}>
                    {off.shortLabel}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | PetitionCategory)}
                aria-label="Filter by category"
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                <option value="ALL">All Categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <button
                type="button"
                role="switch"
                aria-checked={overdueOnly}
                onClick={() => setOverdueOnly((v) => !v)}
                className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  overdueOnly
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    overdueOnly ? 'bg-red-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                      overdueOnly ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
                Overdue Only
              </button>

            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Filters applied</span>
              <button
                type="button"
                onClick={clearFilters}
                className="font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-5">Petition ID</th>
                <th className="py-3 px-4">Petitioner</th>
                <th className="py-3 px-4">Village</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Assigned Official</th>
                <th className="py-3 px-4">Days Pending</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredPetitions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-5 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      No petitions match your current search or filters.
                    </p>
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-3 px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </td>
                </tr>
              ) : (
                filteredPetitions.map((petition) => {
                  const official = officials.find((candidate) => candidate.id === petition.assignedOfficialId);
                  const days = computeDaysPending(petition);
                  const overdue = isOverdue(petition);
                  const badge = STATUS_BADGE_STYLES[petition.status];

                  return (
                    <tr
                      key={petition.id}
                      onClick={() => onOpenPetition(petition.id)}
                      className={`hover:bg-slate-50/90 transition-colors cursor-pointer ${
                        overdue ? 'bg-red-50/20' : ''
                      }`}
                    >
                      <td className="py-3.5 px-5 font-mono text-xs font-semibold text-blue-700 whitespace-nowrap">
                        {petition.id}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900 text-xs">{petition.petitionerName}</p>
                        <p className="text-[11px] text-slate-500 truncate max-w-[210px]">
                          {petition.subject}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {petition.village}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {petition.category}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {official?.shortLabel || petition.assignedOfficialId}
                      </td>
                      <td className="py-3.5 px-4 text-xs tabular-nums whitespace-nowrap">
                        {petition.status === 'Disposed' ? (
                          <span className="text-slate-500">Closed in {days}d</span>
                        ) : overdue ? (
                          <span className="font-semibold text-red-600">
                            {days} Days (Overdue)
                          </span>
                        ) : (
                          <span className="text-slate-700">{days} Days</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${badge.bg} ${badge.text} ${badge.border}`}
                        >
                          {statusLabel(petition.status, language)}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenPetition(petition.id);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          View Detail
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
