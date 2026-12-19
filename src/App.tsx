import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ClerkUploadView } from './components/ClerkUploadView';
import { OfficialMobileView } from './components/OfficialMobileView';
import { PetitionDetailDrawer } from './components/PetitionDetailDrawer';
import { PublicTrackerView } from './components/PublicTrackerView';
import { SubCollectorDashboard } from './components/SubCollectorDashboard';
import { TopBar } from './components/TopBar';
import { OFFICIALS, getOfficialById } from './data/constants';
import {
  computeDaysPending,
  isOverdue,
  petitionService,
} from './services/petitionService';
import type {
  CreatePetitionInput,
  Petition,
  PetitionStatus,
  RoleView,
} from './types/petition';

export default function App() {
  const [petitions, setPetitions] = useState<Petition[]>(() =>
    petitionService.getAll()
  );
  const [activeRole, setActiveRole] = useState<RoleView>('sub-collector');
  const [selectedOfficialId, setSelectedOfficialId] = useState<string>(OFFICIALS[1].id); // S. Murugesan (RI Thuckalay)
  const [drawerPetitionId, setDrawerPetitionId] = useState<string | null>(null);
  const [publicSearchId, setPublicSearchId] = useState<string>('');
  const [overdueFilterSignal, setOverdueFilterSignal] = useState<number>(0);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    window.clearTimeout((window as unknown as { __pbmToast?: number }).__pbmToast);
    (window as unknown as { __pbmToast?: number }).__pbmToast = window.setTimeout(
      () => setToast(null),
      3000
    );
  };

  const overduePetitions = useMemo(
    () =>
      petitions
        .filter((p) => isOverdue(p))
        .sort((a, b) => computeDaysPending(b) - computeDaysPending(a)),
    [petitions]
  );

  const drawerPetition = useMemo(
    () => petitions.find((p) => p.id === drawerPetitionId) ?? null,
    [petitions, drawerPetitionId]
  );

  const handleCreatePetition = (input: CreatePetitionInput): Petition => {
    const created = petitionService.create(input);
    setPetitions(petitionService.getAll());
    showToast(`Petition ${created.id} registered and allocated.`);
    return created;
  };

  const handleUpdateStatus = (
    petitionId: string,
    newStatus: PetitionStatus,
    actor: string,
    actorRole: string,
    remarks: string,
    proofPhotoUrl?: string
  ) => {
    petitionService.updateStatus({
      petitionId,
      newStatus,
      actor,
      actorRole,
      remarks,
      proofPhotoUrl,
    });
    setPetitions(petitionService.getAll());
    showToast(`${petitionId} updated to "${newStatus}".`);
  };

  const handleReallocate = (
    petitionId: string,
    newOfficialId: string,
    remarks?: string
  ) => {
    petitionService.reallocate({
      petitionId,
      newOfficialId,
      actor: 'Sub-Collector',
      remarks,
    });
    setPetitions(petitionService.getAll());
    const off = getOfficialById(newOfficialId);
    showToast(`${petitionId} re-allocated to ${off?.shortLabel || newOfficialId}.`);
  };

  const handleResetDemo = () => {
    const fresh = petitionService.resetSeed();
    setPetitions(fresh);
    setDrawerPetitionId(null);
    showToast('Demonstration dataset restored (18 seeded petitions).');
  };

  const handleViewAllOverdue = () => {
    setActiveRole('sub-collector');
    setOverdueFilterSignal((n) => n + 1);
  };

  const handleTrackAsPublic = (petitionId: string) => {
    setPublicSearchId(petitionId);
    setActiveRole('public');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6f9] text-slate-900">
      <TopBar
        activeRole={activeRole}
        onRoleChange={setActiveRole}
        overduePetitions={overduePetitions}
        onOpenPetition={(id) => setDrawerPetitionId(id)}
        onViewAllOverdue={handleViewAllOverdue}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeRole === 'sub-collector' && (
          <SubCollectorDashboard
            petitions={petitions}
            onOpenPetition={(id) => setDrawerPetitionId(id)}
            onResetDemo={handleResetDemo}
            overdueFilterSignal={overdueFilterSignal}
          />
        )}

        {activeRole === 'clerk' && (
          <ClerkUploadView
            petitions={petitions}
            onCreatePetition={handleCreatePetition}
            onViewInDashboard={(id) => {
              setActiveRole('sub-collector');
              setDrawerPetitionId(id);
            }}
            onTrackAsPublic={handleTrackAsPublic}
          />
        )}

        {activeRole === 'official' && (
          <OfficialMobileView
            petitions={petitions}
            selectedOfficialId={selectedOfficialId}
            onOfficialChange={setSelectedOfficialId}
            onUpdateStatus={handleUpdateStatus}
            onOpenPetition={(id) => setDrawerPetitionId(id)}
            onSwitchToClerk={() => setActiveRole('clerk')}
          />
        )}

        {activeRole === 'public' && (
          <PublicTrackerView
            key={publicSearchId}
            petitions={petitions}
            initialSearchId={publicSearchId}
          />
        )}
      </main>

      <footer className="no-print border-t border-slate-200 bg-white py-4 px-4 sm:px-6 lg:px-8 text-xs text-slate-500">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p>
            PetitionTrack PBM · Office of the Sub-Collector, Padmanabhapuram (Kanniyakumari District)
          </p>
          <p>Demonstration mode · Data persists locally in your browser</p>
        </div>
      </footer>

      <PetitionDetailDrawer
        petition={drawerPetition}
        onClose={() => setDrawerPetitionId(null)}
        onReallocate={handleReallocate}
        onUpdateStatus={handleUpdateStatus}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0b1e36] text-white text-xs font-semibold shadow-lg border border-white/10"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
