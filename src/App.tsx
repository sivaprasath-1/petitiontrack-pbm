import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { CheckCircle2 } from 'lucide-react';
import { ClerkUploadView } from './components/ClerkUploadView';
import { LoginModal } from './components/LoginModal';
import { OfficialMobileView } from './components/OfficialMobileView';
import { PetitionDetailDrawer } from './components/PetitionDetailDrawer';
import { PublicTrackerView } from './components/PublicTrackerView';
import { SubCollectorDashboard } from './components/SubCollectorDashboard';
import { TopBar } from './components/TopBar';
import { auth, db } from './lib/firebase';
import {
  createPetition,
  isOverdue,
  reallocatePetition,
  seedSampleData,
  subscribePetitions,
  subscribeOfficials,
  updatePetitionStatus,
  computeDaysPending,
} from './services/petitionService';
import type {
  CreatePetitionInput,
  Official,
  Petition,
  PetitionStatus,
  RoleView,
  StaffRole,
  StaffUser,
} from './types/petition';

function roleView(role: StaffRole): RoleView {
  if (role === 'sub_collector') return 'sub-collector';
  return role;
}

export default function App() {
  const [petitions, setPetitions] = useState<Petition[]>([]);
  const [officials, setOfficials] = useState<Official[]>([]);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [activeRole, setActiveRole] = useState<RoleView>('public');
  const [subCollectorPage, setSubCollectorPage] = useState<'register' | 'new-petition'>('register');
  const [selectedOfficialId, setSelectedOfficialId] = useState('');
  const [drawerPetitionId, setDrawerPetitionId] = useState<string | null>(null);
  const [publicSearchId, setPublicSearchId] = useState('');
  const [overdueFilterSignal, setOverdueFilterSignal] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useState<'en' | 'ta'>('en');

  const showToast = (message: string) => {
    setToast(message);
    window.clearTimeout((window as unknown as { __pbmToast?: number }).__pbmToast);
    (window as unknown as { __pbmToast?: number }).__pbmToast = window.setTimeout(
      () => setToast(null),
      3500
    );
  };

  useEffect(() => onAuthStateChanged(auth, (firebaseUser) => {
    if (!firebaseUser) {
      setStaff(null);
      setPetitions([]);
      setActiveRole('public');
      setSubCollectorPage('register');
      return;
    }
    void getDoc(doc(db, 'users', firebaseUser.uid)).then(async (profileDoc) => {
      if (!profileDoc.exists()) throw new Error('This account is not registered as internal staff.');
      const profile = profileDoc.data();
      if (profile.active !== true || !['sub_collector', 'clerk', 'official'].includes(profile.role)) {
        throw new Error('This staff account is inactive or has no valid role.');
      }
      const user: StaffUser = {
        uid: firebaseUser.uid,
        name: String(profile.name || firebaseUser.displayName || firebaseUser.email || 'Staff'),
        email: String(profile.email || firebaseUser.email || ''),
        role: profile.role as StaffRole,
        designation: String(profile.designation || ''),
        active: true,
      };
      if (user.role === 'official') setSelectedOfficialId(user.uid);
      setStaff(user);
      setActiveRole(roleView(user.role));
      setError(null);
    }).catch(async (reason: unknown) => {
      setError(reason instanceof Error ? reason.message : 'Unable to load staff profile.');
      await signOut(auth).catch(() => {
        setError('Sign-in was rejected, but the session could not be cleared. Please reload and try again.');
      });
    });
  }), []);

  useEffect(() => {
    if (!staff) return;
    return subscribePetitions(staff, (records) => {
      setPetitions(records);
    }, (reason) => setError(`Petitions: ${reason.message}`));
  }, [staff]);

  useEffect(() => {
    if (!staff) {
      setOfficials([]);
      return;
    }
    return subscribeOfficials(setOfficials, (reason) => setError(`Staff directory: ${reason.message}`));
  }, [staff]);

  const overduePetitions = useMemo(
    () => petitions.filter(isOverdue).sort((a, b) => computeDaysPending(b) - computeDaysPending(a)),
    [petitions]
  );
  const drawerPetition = useMemo(
    () => petitions.find((petition) => petition.id === drawerPetitionId) ?? null,
    [petitions, drawerPetitionId]
  );

  const handleCreatePetition = async (input: CreatePetitionInput): Promise<Petition> => {
    if (!staff) throw new Error('Sign in before registering petitions.');
    const petitionId = await createPetition({
      ...input,
      actorUid: staff.uid,
      actorName: staff.name,
      actorRole: staff.role,
    });
    const now = new Date().toISOString();
    showToast(`Petition ${petitionId} registered and allocated.`);
    return {
      id: petitionId,
      petitionNumber: petitionId,
      petitionerName: input.petitionerName.trim(),
      phone: input.phone,
      village: input.village,
      taluk: 'Kalkulam Taluk',
      category: input.category,
      subject: input.subject.trim(),
      priority: input.priority,
      status: 'Allocated',
      assignedOfficialId: input.assignedOfficialId,
      documentUrl: undefined,
      documentName: input.documentName,
      createdAt: now,
      updatedAt: now,
      auditTrail: [],
    };
  };

  const handleUpdateStatus = async (
    petitionId: string,
    newStatus: PetitionStatus,
    actor: string,
    actorRole: string,
    remarks: string,
    proofPhotoUrl?: string
  ) => {
    if (!staff) return;
    try {
      await updatePetitionStatus({
        petitionId, newStatus, actor, actorRole, remarks, proofPhotoUrl, actorUid: staff.uid,
      });
      showToast(`${petitionId} updated to "${newStatus}".`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update petition status.');
    }
  };

  const handleReallocate = async (petitionId: string, newOfficialId: string, remarks?: string) => {
    if (!staff) return;
    try {
      await reallocatePetition({
        petitionId, newOfficialId, actor: staff.name, remarks, actorUid: staff.uid,
      });
      showToast(`${petitionId} re-allocated.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to re-allocate petition.');
    }
  };

  const handleSeedData = async () => {
    if (!staff) return;
    try {
      await seedSampleData(staff.uid, staff.name);
      showToast('18 sample petitions seeded to Firebase.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to seed sample petitions.');
    }
  };

  const handleViewAllOverdue = () => {
    setActiveRole('sub-collector');
    setOverdueFilterSignal((value) => value + 1);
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
        onOpenPetition={setDrawerPetitionId}
        onViewAllOverdue={handleViewAllOverdue}
        staff={staff}
        onLogin={() => setLoginOpen(true)}
        onLogout={() => {
          void signOut(auth).catch((reason: unknown) => {
            setError(reason instanceof Error ? reason.message : 'Unable to sign out.');
          });
        }}
        language={language}
        onLanguageChange={setLanguage}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {error && (
          <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
            <button type="button" onClick={() => setError(null)} className="ml-3 font-semibold underline">Dismiss</button>
          </div>
        )}
        {activeRole === 'sub-collector' && staff?.role === 'sub_collector' && (
          <>
            <nav aria-label="Sub-Collector views" className="mb-5 flex gap-2 border-b border-slate-200">
              <button
                type="button"
                aria-current={subCollectorPage === 'register' ? 'page' : undefined}
                onClick={() => setSubCollectorPage('register')}
                className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${
                  subCollectorPage === 'register'
                    ? 'border-blue-700 text-blue-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {language === 'ta' ? 'மனுக்கள் பதிவேடு' : 'Petitions Register'}
              </button>
              <button
                type="button"
                aria-current={subCollectorPage === 'new-petition' ? 'page' : undefined}
                onClick={() => setSubCollectorPage('new-petition')}
                className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${
                  subCollectorPage === 'new-petition'
                    ? 'border-blue-700 text-blue-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {language === 'ta' ? 'புதிய மனு' : 'New Petition'}
              </button>
            </nav>
            {subCollectorPage === 'register' ? (
              <SubCollectorDashboard
                petitions={petitions}
                onOpenPetition={setDrawerPetitionId}
                onSeedData={handleSeedData}
                canSeed={petitions.length === 0}
                overdueFilterSignal={overdueFilterSignal}
                language={language}
                officials={officials}
              />
            ) : (
              <ClerkUploadView
                petitions={petitions}
                onCreatePetition={handleCreatePetition}
                onViewInDashboard={setDrawerPetitionId}
                onTrackAsPublic={handleTrackAsPublic}
                officials={officials}
                language={language}
                staffLabel="Sub-Collector"
              />
            )}
          </>
        )}
        {activeRole === 'clerk' && staff?.role === 'clerk' && (
          <ClerkUploadView
            petitions={petitions}
            onCreatePetition={handleCreatePetition}
            onViewInDashboard={setDrawerPetitionId}
            onTrackAsPublic={handleTrackAsPublic}
            officials={officials}
            language={language}
            staffLabel="Office Clerk"
          />
        )}
        {activeRole === 'official' && staff?.role === 'official' && (
          <OfficialMobileView
            petitions={petitions}
            selectedOfficialId={selectedOfficialId}
            onUpdateStatus={handleUpdateStatus}
            onOpenPetition={setDrawerPetitionId}
            officials={officials}
            language={language}
          />
        )}
        {activeRole === 'public' && (
          <PublicTrackerView
            key={publicSearchId}
            initialSearchId={publicSearchId}
            language={language}
          />
        )}
      </main>

      <footer className="no-print border-t border-slate-200 bg-white py-4 px-4 sm:px-6 lg:px-8 text-xs text-slate-500">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p>PetitionTrack PBM · Office of the Sub-Collector, Padmanabhapuram (Kanniyakumari District)</p>
          <p className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Connected to Firebase · Live
          </p>
        </div>
      </footer>

      <PetitionDetailDrawer
        petition={drawerPetition}
        onClose={() => setDrawerPetitionId(null)}
        onReallocate={handleReallocate}
        onUpdateStatus={handleUpdateStatus}
        officials={officials}
        language={language}
        canManage={staff?.role === 'sub_collector'}
      />
      {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} onError={setError} />}
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0b1e36] text-white text-xs font-semibold shadow-lg border border-white/10">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
