import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react';
import {
  DIAGNOSTIC_PACKAGES,
  DIAGNOSTIC_SECTIONS,
  DISCOUNT_CODES,
  INITIAL_ALERTS,
  INITIAL_BASKET,
  MEDICINES,
  NAGPUR_PROVIDERS,
  PATIENT_PROFILE,
} from './data/catalog';
import {
  AppTab,
  AuthenticatedPatient,
  BasketItem,
  CashlessPassRecord,
  CoverageMode,
  DiagnosticPackage,
  DiscountCodeRule,
  DrugFormType,
  EntryPhase,
  FulfillmentQuote,
  LabQuote,
  Medicine,
  PriceAlert,
  PriceSortOrder,
  RadiusKm,
  Scene3DMode,
} from './types/swiftcare';
import {
  calculateLedger,
  optimizePickupRoute,
  round2,
  validateAndApplyDiscountCode,
} from './utils/pricing';
import {
  buildPatientFromSession,
  fetchCashlessPasses,
  fetchOrCreatePatientProfile,
  getInitialSession,
  saveCashlessPass,
  signOutPatient,
  subscribeAuthChanges,
} from './services/supabaseClient';
import { SplashLanding } from './components/SplashLanding';
import { LoginGateway } from './components/LoginGateway';
import { TopAppBar } from './components/TopAppBar';
import { BottomNavBar } from './components/BottomNavBar';
import { CompareScreen } from './components/CompareScreen';
import { EstimatorScreen } from './components/EstimatorScreen';
import { CheckoutScreen, CompletedPassPayload } from './components/CheckoutScreen';
import { DirectoryScreen } from './components/DirectoryScreen';
import { SavedAlertsScreen } from './components/SavedAlertsScreen';
import { CheckoutHistoryScreen } from './components/CheckoutHistoryScreen';
import { CouponModal, LocationModal, ProfileModal, RxModal } from './components/Modals';
import { Clinical3DCanvas } from './components/Clinical3DCanvas';
import { ChapterNavigation } from './components/ChapterNavigation';
import { useMotionPreferences } from './components/MotionPreferences';
import { useThemePreferences } from './components/ThemePreferences';
import { getBrowserLocation, type BrowserLocation } from './services/browserLocation';
import {
  searchNearbyCarePlaces,
  type NearbyCarePlace,
  type NearbyPlacesSource,
} from './services/tomtomPlaces';

const FALLBACK_PATIENT: AuthenticatedPatient = {
  id: 'local-default',
  fullName: PATIENT_PROFILE.name,
  email: 'priya.sharma@swiftcare.in',
  phone: '+91 98230 44120',
  abhaId: PATIENT_PROFILE.abhaId,
  abhaAddress: PATIENT_PROFILE.abhaAddress,
  abhaVerified: true,
  authProvider: 'abha',
  city: PATIENT_PROFILE.city,
  neighborhood: PATIENT_PROFILE.neighborhood,
  insurer: PATIENT_PROFILE.insurer,
  policyId: PATIENT_PROFILE.policyId,
  deductibleMet: PATIENT_PROFILE.deductibleMet,
  deductibleAnnualTarget: PATIENT_PROFILE.deductibleAnnualTarget,
  rxId: PATIENT_PROFILE.rxId,
  prescriber: PATIENT_PROFILE.prescriber,
  clinic: PATIENT_PROFILE.clinic,
  rxDate: PATIENT_PROFILE.rxDate,
};

function isPasswordRecoveryRedirect() {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery';
}

export default function App() {
  const { enabled: motionEnabled } = useMotionPreferences();
  const { theme } = useThemePreferences();
  const prefersReducedMotion = useReducedMotion();
  const motionActive = motionEnabled && !prefersReducedMotion;
  const passwordRecoveryRef = useRef(isPasswordRecoveryRedirect());
  const [entryPhase, setEntryPhase] = useState<EntryPhase>(() => passwordRecoveryRef.current ? 'auth' : 'splash');
  const [isSessionCheckComplete, setIsSessionCheckComplete] = useState(false);
  const [splashFinished, setSplashFinished] = useState(false);
  const [authenticatedPatient, setAuthenticatedPatient] =
    useState<AuthenticatedPatient | null>(null);
  const [passHistory, setPassHistory] = useState<CashlessPassRecord[]>([]);
  const [supabaseSchemaMissing, setSupabaseSchemaMissing] = useState(false);
  const [supabaseSessionActive, setSupabaseSessionActive] = useState(false);
  const [supabaseSyncNote, setSupabaseSyncNote] = useState<string | null>(null);
  const sessionResolvedPatientRef = useRef<AuthenticatedPatient | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('compare');
  const [inCheckout, setInCheckout] = useState(false);
  const [activeChapter, setActiveChapter] = useState('01');
  const [pageProgress, setPageProgress] = useState(1);
  const { scrollYProgress } = useScroll();

  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    setPageProgress(Math.max(1, Math.min(100, Math.round(value * 100))));
  });

  const [radiusKm, setRadiusKm] = useState<RadiusKm>(5);
  const [browserLocation, setBrowserLocation] = useState<BrowserLocation | null>(null);
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyCarePlace[]>([]);
  const [nearbyPlacesSource, setNearbyPlacesSource] = useState<NearbyPlacesSource | null>(null);
  const [nearbyPlacesStatus, setNearbyPlacesStatus] = useState<
    'idle' | 'locating' | 'searching' | 'ready' | 'empty' | 'error'
  >('idle');
  const [nearbyPlacesMessage, setNearbyPlacesMessage] = useState<string | null>(null);
  const [availableMedicines, setAvailableMedicines] = useState<Medicine[]>(MEDICINES);
  const [selectedMedicineId, setSelectedMedicineId] = useState<string>(MEDICINES[0].id);
  const [selectedStrength, setSelectedStrength] = useState<string>('10mg');
  const [selectedDiagnosticId, setSelectedDiagnosticId] = useState<string>(
    DIAGNOSTIC_PACKAGES[0].id,
  );
  const [formType, setFormType] = useState<DrugFormType>('generic');
  const [sortOrder, setSortOrder] = useState<PriceSortOrder>('asc');

  const [basket, setBasket] = useState<BasketItem[]>(INITIAL_BASKET);
  const [coverageMode, setCoverageMode] = useState<CoverageMode>('cash_pass');
  const [consolidatedRouteApplied, setConsolidatedRouteApplied] = useState(false);
  const [priceDropMonitorEnabled, setPriceDropMonitorEnabled] = useState(true);
  const [alerts, setAlerts] = useState<PriceAlert[]>(INITIAL_ALERTS);
  const [appliedDiscountRule, setAppliedDiscountRule] = useState<DiscountCodeRule | null>(null);

  // Full-bleed 3D spatial inspector state
  const [fullBleed3D, setFullBleed3D] = useState(false);
  const [scene3DMode, setScene3DMode] = useState<Scene3DMode>('rx-inspector');

  // Modals
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [rxModalOpen, setRxModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [couponContext, setCouponContext] = useState<{
    quote: FulfillmentQuote;
    medicine: Medicine;
    strength: string;
  } | null>(null);

  const handleRequestNearbyPlaces = useCallback(async () => {
    setNearbyPlacesStatus('locating');
    setNearbyPlaces([]);
    setNearbyPlacesSource(null);
    setNearbyPlacesMessage('Your browser will ask permission to use your location for this search.');
    try {
      const location = await getBrowserLocation();
      setNearbyPlacesMessage(null);
      setBrowserLocation(location);
    } catch (error) {
      setNearbyPlaces([]);
      setNearbyPlacesSource(null);
      setNearbyPlacesStatus('error');
      setNearbyPlacesMessage(
        error instanceof Error ? error.message : 'Your location could not be read. Please try again.',
      );
    }
  }, []);

  useEffect(() => {
    if (!browserLocation) return;
    let active = true;
    setNearbyPlacesStatus('searching');
    setNearbyPlacesMessage(null);
    searchNearbyCarePlaces(browserLocation, radiusKm)
      .then(({ places, source }) => {
        if (!active) return;
        setNearbyPlaces(places);
        setNearbyPlacesSource(source);
        setNearbyPlacesStatus(places.length > 0 ? 'ready' : 'empty');
      })
      .catch(() => {
        if (!active) return;
        setNearbyPlaces([]);
        setNearbyPlacesSource(null);
        setNearbyPlacesStatus('error');
        setNearbyPlacesMessage('Nearby places could not be loaded. Check your connection and try again.');
      });
    return () => {
      active = false;
    };
  }, [browserLocation, radiusKm]);

  useEffect(() => {
    let observer: IntersectionObserver | null = null;
    const timer = window.setTimeout(() => {
      const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-app-chapter]'));
      if (!targets.length) return;
      const allowedChapters = inCheckout
        ? new Set(['05'])
        : activeTab === 'compare'
          ? new Set(['01', '02', '03'])
          : activeTab === 'directory'
            ? new Set(['03'])
            : activeTab === 'orders'
              ? new Set(['05'])
            : new Set(['04']);
      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting && allowedChapters.has(entry.target.getAttribute('data-app-chapter') ?? ''))
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
          if (visible) setActiveChapter(visible.target.getAttribute('data-app-chapter') ?? '01');
        },
        { rootMargin: '-16% 0px -62% 0px', threshold: [0, 0.15, 0.35, 0.6] },
      );
      targets.forEach((target) => observer?.observe(target));
    }, 340);
    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [activeTab, inCheckout]);

  // Hydrate existing Supabase session (e.g., returning from Google/Apple OAuth redirect)
  useEffect(() => {
    let mounted = true;

    const hydrateFromSession = async () => {
      const session = await getInitialSession();
      if (!mounted) return;
      if (passwordRecoveryRef.current) {
        setIsSessionCheckComplete(true);
        return;
      }
      if (!session) {
        setIsSessionCheckComplete(true);
        return;
      }

      const base = buildPatientFromSession(session);
      const { patient, schemaMissing } = await fetchOrCreatePatientProfile(base, session.user.id);
      const passesRes = await fetchCashlessPasses(patient.id);
      if (!mounted) return;

      sessionResolvedPatientRef.current = patient;
      setAuthenticatedPatient(patient);
      setPassHistory(passesRes.passes);
      setSupabaseSchemaMissing(schemaMissing || passesRes.schemaMissing);
      setSupabaseSessionActive(true);
      setEntryPhase('ready');
      setIsSessionCheckComplete(true);
    };

    hydrateFromSession();

    const unsubscribe = subscribeAuthChanges(async (session, event) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        passwordRecoveryRef.current = true;
        setEntryPhase('auth');
        return;
      }
      if (passwordRecoveryRef.current) return;
      if (!session) {
        sessionResolvedPatientRef.current = null;
        return;
      }
      const base = buildPatientFromSession(session);
      const { patient, schemaMissing } = await fetchOrCreatePatientProfile(base, session.user.id);
      const passesRes = await fetchCashlessPasses(patient.id);
      if (!mounted) return;

      sessionResolvedPatientRef.current = patient;
      setAuthenticatedPatient(patient);
      setPassHistory(passesRes.passes);
      setSupabaseSchemaMissing(schemaMissing || passesRes.schemaMissing);
      setSupabaseSessionActive(true);
      setEntryPhase('ready');
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (entryPhase === 'splash' && splashFinished && isSessionCheckComplete && !sessionResolvedPatientRef.current) {
      setEntryPhase('auth');
    }
  }, [entryPhase, splashFinished, isSessionCheckComplete]);

  const handleSplashComplete = useCallback(() => {
    setSplashFinished(true);
    if (sessionResolvedPatientRef.current) setEntryPhase('ready');
  }, []);

  const activePatient = authenticatedPatient ?? FALLBACK_PATIENT;

  const activeMedicine = useMemo(
    () => availableMedicines.find((m) => m.id === selectedMedicineId) ?? availableMedicines[0],
    [availableMedicines, selectedMedicineId],
  );

  const ledger = useMemo(
    () =>
      calculateLedger(
        basket,
        coverageMode,
        activePatient.deductibleMet,
        activePatient.deductibleAnnualTarget,
        appliedDiscountRule,
      ),
    [basket, coverageMode, activePatient, appliedDiscountRule],
  );

  const routeOptimization = useMemo(() => optimizePickupRoute(basket), [basket]);

  const totalBasketItems = useMemo(
    () => basket.reduce((sum, item) => sum + item.quantity, 0),
    [basket],
  );

  const handleSelectTab = (tab: AppTab) => {
    setInCheckout(false);
    setActiveTab(tab);
    setActiveChapter(tab === 'compare' ? '01' : tab === 'estimator' ? '04' : tab === 'directory' ? '03' : tab === 'orders' ? '05' : '04');
    setScene3DMode('rx-inspector');
  };

  const handleSelectChapter = (chapter: string) => {
    setActiveChapter(chapter);
    const scrollTo = (targetId: string) => {
      window.setTimeout(() => {
        document.getElementById(targetId)?.scrollIntoView({
          behavior: motionActive ? 'smooth' : 'auto',
          block: 'start',
        });
      }, 350);
    };

    if (chapter === '01' || chapter === '02' || chapter === '03') {
      setInCheckout(false);
      setActiveTab('compare');
      scrollTo(chapter === '01' ? 'drug-search-input' : chapter === '02' ? 'medicines-column' : 'diagnostics-column');
      return;
    }
    if (chapter === '04') {
      setInCheckout(false);
      setActiveTab('estimator');
      scrollTo('care-estimator-chapter');
      return;
    }

    if (basket.length > 0) {
      setInCheckout(true);
      scrollTo('care-payment-chapter');
    } else {
      setInCheckout(false);
      setActiveTab('compare');
      setActiveChapter('01');
      scrollTo('drug-search-input');
    }
  };

  const handleSelectMedicine = (id: string) => {
    const found = availableMedicines.find((m) => m.id === id);
    setSelectedMedicineId(id);
    if (found && !found.strengths.includes(selectedStrength)) {
      setSelectedStrength(found.strengths[0]);
    }
  };

  const handleImportLiveMedicine = (med: Medicine) => {
    setAvailableMedicines((prev) => {
      if (prev.some((m) => m.id === med.id)) {
        return prev.map((m) => (m.id === med.id ? med : m));
      }
      return [med, ...prev];
    });
    setSelectedMedicineId(med.id);
    setSelectedStrength(med.strengths[0] ?? '10mg');
  };

  const handleAddToEstimator = (
    quote: FulfillmentQuote,
    medicine: Medicine,
    strength: string,
    selectedForm: DrugFormType,
  ) => {
    const title = `${medicine.genericName} ${strength}`;
    setBasket((prev) => {
      const idx = prev.findIndex(
        (item) => item.providerId === quote.provider.id && item.title === title,
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      const newItem: BasketItem = {
        id: `item-${medicine.id}-${strength}-${quote.provider.id}-${Date.now()}`,
        kind: 'medicine',
        title,
        subtitle: `${selectedForm === 'generic' ? 'AB-Rated Generic' : medicine.brandName} · ${medicine.dosageForm}`,
        providerId: quote.provider.id,
        providerName: quote.provider.name,
        neighborhood: quote.provider.neighborhood,
        distanceKm: quote.provider.distanceKm,
        unitLockedPrice: quote.lockedPrice,
        unitRetailMrp: quote.retailMrp,
        voucherDiscountPerUnit: round2(Math.max(0.8, quote.savingsAmount * 0.12)),
        quantity: 1,
        packageTag: selectedForm === 'generic' ? 'AB-Rated Generic' : 'Brand Retail',
        voucherCode: quote.provider.voucherCode,
      };
      return [newItem, ...prev];
    });
  };

  const handleAddLabToEstimator = (labQuote: LabQuote) => {
    const { diagnosticPackage: pkg, provider } = labQuote;
    setBasket((prev) => {
      const idx = prev.findIndex(
        (item) => item.providerId === provider.id && item.title === pkg.name,
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      const newItem: BasketItem = {
        id: `item-${pkg.id}-${provider.id}-${Date.now()}`,
        kind: 'lab',
        title: pkg.name,
        subtitle: `${pkg.parametersCount} Biomarkers · ${provider.shortName} (NABL)`,
        providerId: provider.id,
        providerName: provider.name,
        neighborhood: provider.neighborhood,
        distanceKm: provider.distanceKm,
        unitLockedPrice: labQuote.lockedPrice,
        unitRetailMrp: labQuote.retailMrp,
        voucherDiscountPerUnit: round2(Math.max(4.0, labQuote.savingsAmount * 0.04)),
        quantity: 1,
        packageTag: 'Bundle Discount · Free Phlebotomy',
        voucherCode: provider.voucherCode,
        fastingInstructions: pkg.fastingInstructions,
      };
      return [...prev, newItem];
    });
  };

  const handleAddDiagnosticPackage = (pkg: DiagnosticPackage) => {
    const labProvider =
      NAGPUR_PROVIDERS.find((p) => p.id === pkg.defaultLabId) ??
      NAGPUR_PROVIDERS.find((p) => p.type === 'lab')!;

    setBasket((prev) => {
      if (prev.some((i) => i.title === pkg.name)) return prev;
      return [
        ...prev,
        {
          id: `item-${pkg.id}-${Date.now()}`,
          kind: 'lab',
          title: pkg.name,
          subtitle: `${pkg.parametersCount} Biomarkers · ${labProvider.shortName} (NABL)`,
          providerId: labProvider.id,
          providerName: labProvider.name,
          neighborhood: labProvider.neighborhood,
          distanceKm: labProvider.distanceKm,
          unitLockedPrice: pkg.lockedPrice,
          unitRetailMrp: pkg.retailMrp,
          voucherDiscountPerUnit: 6.0,
          quantity: 1,
          packageTag: 'Bundle Discount · Free Phlebotomy',
          voucherCode: labProvider.voucherCode,
          fastingInstructions: pkg.fastingInstructions,
        },
      ];
    });
  };

  const handleUpdateQuantity = (itemId: string, delta: number) => {
    setBasket((prev) =>
      prev
        .map((item) =>
          item.id === itemId ? { ...item, quantity: item.quantity + delta } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (itemId: string) => {
    setBasket((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleToggleConsolidatedRoute = () => {
    setConsolidatedRouteApplied((prev) => !prev);
  };

  const handleApplyDiscountCode = (code: string) => {
    const lockedSubtotal = round2(
      basket.reduce((sum, item) => sum + item.unitLockedPrice * item.quantity, 0),
    );
    const result = validateAndApplyDiscountCode(code, lockedSubtotal, DISCOUNT_CODES);
    if (result.valid && result.rule) {
      setAppliedDiscountRule(result.rule);
      return { valid: true };
    }
    return { valid: false, error: result.error };
  };

  const handleRemoveDiscountCode = () => {
    setAppliedDiscountRule(null);
  };

  const handleToggleAlert = (id: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)),
    );
  };

  const handleDeleteAlert = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  const handleAddAlert = (medicineId: string, strength: string, targetPrice: number) => {
    const med = MEDICINES.find((m) => m.id === medicineId) ?? MEDICINES[0];
    setAlerts((prev) => [
      {
        id: `alert-${Date.now()}`,
        medicineId: med.id,
        medicineName: med.genericName,
        strength,
        targetPrice,
        currentLowestPrice: med.baseGenericPrice10mg,
        enabled: true,
        lastChecked: 'Just now',
      },
      ...prev,
    ]);
  };

  const handleCompleteOrder = async (payload: CompletedPassPayload) => {
    const res = await saveCashlessPass({
      patientId: activePatient.id,
      ...payload,
    });
    setPassHistory((prev) => [res.record, ...prev]);
    if (res.schemaMissing) {
      setSupabaseSchemaMissing(true);
    }
    if (res.persistedInDb && !res.invoicePersisted) {
      setSupabaseSyncNote('Checkout saved. Run the latest Supabase setup SQL from Patient Profile to sync itemized invoice details across devices.');
    } else if (!res.persistedInDb && res.errorMessage) {
      setSupabaseSyncNote(
        res.rlsBlocked
          ? 'Pass generated locally. Confirm email or enable ABHA policy in Supabase SQL to persist rows.'
          : res.errorMessage,
      );
    }
  };

  const handleSignOut = async () => {
    await signOutPatient();
    sessionResolvedPatientRef.current = null;
    setProfileModalOpen(false);
    setAuthenticatedPatient(null);
    setPassHistory([]);
    setSupabaseSessionActive(false);
    setSupabaseSyncNote(null);
    setInCheckout(false);
    setEntryPhase('auth');
  };

  if (entryPhase === 'splash') {
    return (
      <SplashLanding
        onComplete={handleSplashComplete}
        medicineName={activeMedicine.genericName}
        brandName={activeMedicine.brandName}
        strength={selectedStrength}
        formType={formType}
        radiusKm={radiusKm}
        providers={NAGPUR_PROVIDERS}
        selectedProviderId="prov-apollo"
        onChangeFormType={setFormType}
      />
    );
  }

  if (entryPhase === 'auth' || !authenticatedPatient) {
    return (
      <LoginGateway
        onAuthenticated={({
          patient,
          passes,
          schemaMissing,
          supabaseSessionActive: active,
          syncNote,
        }) => {
          passwordRecoveryRef.current = false;
          sessionResolvedPatientRef.current = patient;
          setAuthenticatedPatient(patient);
          setPassHistory(passes);
          setSupabaseSchemaMissing(schemaMissing);
          setSupabaseSessionActive(active);
          setSupabaseSyncNote(syncNote ?? null);
          setEntryPhase('ready');
        }}
      />
    );
  }

  return (
    <div data-theme={theme} className="sc-grain app-theme min-h-dvh bg-canvas text-copy flex flex-col">
      <a href="#app-content" className="app-skip-link">Skip to content</a>
      <TopAppBar
        activeTab={activeTab}
        inCheckout={inCheckout}
        radiusKm={radiusKm}
        basketCount={totalBasketItems}
        patient={activePatient}
        hasLiveLocation={browserLocation !== null}
        onSelectTab={handleSelectTab}
        onOpenLocationModal={() => setLocationModalOpen(true)}
        onOpenProfileModal={() => setProfileModalOpen(true)}
      />

      <main id="app-content" className="app-content flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={inCheckout ? 'checkout' : activeTab}
            className="app-page-transition"
            initial={motionActive && !inCheckout ? { opacity: 0, scale: 0.986, clipPath: 'inset(0% 7% 0% 7% round 24px)' } : false}
            animate={{ opacity: 1, scale: 1, clipPath: 'inset(0% 0% 0% 0% round 0px)' }}
            exit={motionActive && !inCheckout ? { opacity: 0, scale: 0.99, clipPath: 'inset(0% 46% 0% 46% round 24px)' } : undefined}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          >
        {inCheckout ? (
          <CheckoutScreen
            basket={basket}
            ledger={ledger}
            patient={activePatient}
            discountCodes={DISCOUNT_CODES}
            appliedDiscountRule={appliedDiscountRule}
            onApplyDiscountCode={handleApplyDiscountCode}
            onRemoveDiscountCode={handleRemoveDiscountCode}
            onBackToEstimator={() => {
              setInCheckout(false);
              setActiveTab('estimator');
              setActiveChapter('04');
            }}
            onOpenRxModal={() => setRxModalOpen(true)}
            onCompleteOrder={handleCompleteOrder}
          />
        ) : activeTab === 'compare' ? (
          <CompareScreen
            medicines={availableMedicines}
            diagnosticPackages={DIAGNOSTIC_PACKAGES}
            diagnosticSections={DIAGNOSTIC_SECTIONS}
            providers={NAGPUR_PROVIDERS}
            selectedMedicineId={selectedMedicineId}
            selectedStrength={selectedStrength}
            selectedDiagnosticId={selectedDiagnosticId}
            formType={formType}
            sortOrder={sortOrder}
            radiusKm={radiusKm}
            basket={basket}
            basketTotal={ledger.outOfPocketTotal}
            fullBleed3D={false}
            onToggleFullBleed3D={(open) => {
              setScene3DMode('rx-inspector');
              setFullBleed3D(open);
            }}
            onSelectMedicine={handleSelectMedicine}
            onImportLiveMedicine={handleImportLiveMedicine}
            onSelectStrength={setSelectedStrength}
            onSelectDiagnostic={setSelectedDiagnosticId}
            onChangeFormType={setFormType}
            onToggleSortOrder={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
            onAddToEstimator={handleAddToEstimator}
            onAddLabToEstimator={handleAddLabToEstimator}
            onOpenCoupon={(quote, medicine, strength) =>
              setCouponContext({ quote, medicine, strength })
            }
            onOpenEstimator={() => handleSelectTab('estimator')}
            onOpenLocationModal={() => setLocationModalOpen(true)}
          />
        ) : activeTab === 'estimator' ? (
          <EstimatorScreen
            basket={basket}
            coverageMode={coverageMode}
            ledger={ledger}
            routeOptimization={routeOptimization}
            consolidatedRouteApplied={consolidatedRouteApplied}
            priceDropMonitorEnabled={priceDropMonitorEnabled}
            diagnosticPackages={DIAGNOSTIC_PACKAGES}
            onChangeCoverageMode={setCoverageMode}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveItem}
            onToggleConsolidatedRoute={handleToggleConsolidatedRoute}
            onTogglePriceDropMonitor={() => setPriceDropMonitorEnabled((v) => !v)}
            onAddDiagnosticPackage={handleAddDiagnosticPackage}
            onProceedToCheckout={() => {
              setInCheckout(true);
              setActiveChapter('05');
            }}
            onGoToCompare={() => handleSelectTab('compare')}
          />
        ) : activeTab === 'directory' ? (
          <DirectoryScreen
            radiusKm={radiusKm}
            nearbyPlaces={nearbyPlaces}
            nearbyPlacesSource={nearbyPlacesSource}
            nearbyPlacesStatus={nearbyPlacesStatus}
            nearbyPlacesMessage={nearbyPlacesMessage}
            hasLiveLocation={browserLocation !== null}
            onRequestNearbyPlaces={handleRequestNearbyPlaces}
          />
        ) : activeTab === 'alerts' ? (
          <SavedAlertsScreen
            alerts={alerts}
            medicines={availableMedicines}
            onToggleAlert={handleToggleAlert}
            onDeleteAlert={handleDeleteAlert}
            onAddAlert={handleAddAlert}
            onCompareMedicine={(medId, str) => {
              setSelectedMedicineId(medId);
              setSelectedStrength(str);
              handleSelectTab('compare');
            }}
          />
        ) : (
          <CheckoutHistoryScreen
            records={passHistory}
            patient={activePatient}
            onBrowse={() => handleSelectTab('compare')}
          />
        )}
          </motion.div>
        </AnimatePresence>
      </main>

      <ChapterNavigation
        activeChapter={activeChapter}
        pageProgress={pageProgress}
        onSelectChapter={handleSelectChapter}
      />

      <BottomNavBar
        activeTab={activeTab}
        inCheckout={inCheckout}
        basketCount={totalBasketItems}
        alertsCount={alerts.filter((a) => a.enabled).length}
        onSelectTab={handleSelectTab}
      />

      {fullBleed3D && (
        <Clinical3DCanvas
          mode={scene3DMode}
          medicineName={activeMedicine.genericName}
          brandName={activeMedicine.brandName}
          strength={selectedStrength}
          formType={formType}
          radiusKm={radiusKm}
          providers={NAGPUR_PROVIDERS}
          selectedProviderId="prov-apollo"
          fullBleed={true}
          onToggleFullBleed={setFullBleed3D}
          onChangeMode={setScene3DMode}
          onChangeFormType={setFormType}
        />
      )}

      <LocationModal
        open={locationModalOpen}
        radiusKm={radiusKm}
        onSelectRadius={setRadiusKm}
        locationStatus={nearbyPlacesStatus}
        locationMessage={nearbyPlacesMessage}
        hasLiveLocation={browserLocation !== null}
        onRequestLocation={handleRequestNearbyPlaces}
        onClose={() => setLocationModalOpen(false)}
      />

      <RxModal
        open={rxModalOpen}
        patient={activePatient}
        onClose={() => setRxModalOpen(false)}
      />

      <ProfileModal
        open={profileModalOpen}
        patient={activePatient}
        passHistory={passHistory}
        schemaMissing={supabaseSchemaMissing}
        supabaseSessionActive={supabaseSessionActive}
        syncNote={supabaseSyncNote}
        onClose={() => setProfileModalOpen(false)}
        onSignOut={handleSignOut}
      />

      <CouponModal
        quote={couponContext?.quote ?? null}
        medicine={couponContext?.medicine ?? null}
        strength={couponContext?.strength ?? selectedStrength}
        onClose={() => setCouponContext(null)}
      />
    </div>
  );
}
