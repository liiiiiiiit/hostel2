import { residencyText } from '../i18n/residency';
import { ResidencyAdmin } from '../components/admin/residency/ResidencyAdmin';
import {CentralAdminOverview} from '../components/admin/CentralAdminOverview';
import {MarketingAdmin} from '../components/admin/MarketingAdmin';
import {marketingText,type MarketingKey} from '../i18n/marketing';
import {fromYerevanInput,toYerevanInput} from '../utils/marketing-dates';
import {CentralAdminRecords} from '../components/admin/CentralAdminRecords';
import {CentralAdminHealth} from '../components/admin/CentralAdminHealth';
import {CentralAdminCases} from '../components/admin/CentralAdminCases';
import {AdminWorkspaceLayout} from '../components/admin/AdminWorkspaceLayout';
import {useAdminData} from '../components/admin/CentralAdminShared';
import {centralText,centralModules} from '../i18n/centralAdmin';
import type {AdminModule,AdminSummary} from '../types/centralAdmin';
import {ServiceProvidersAdmin} from '../components/ServiceProvidersAdmin';
import {serviceProviderText} from '../i18n/serviceProvider';
import {RentalOwnersAdmin} from '../components/RentalOwnersAdmin';
import {rentalOwnerText} from '../i18n/rentalOwner';
import {rentalInquiryTransitions} from '../utils/rental-owner';
import {ModerationCenter} from '../components/ModerationCenter';
import {moderationText} from '../i18n/moderation';
import {AccountAccessManager} from '../components/AccountAccessManager';
import {authorizationText} from '../i18n/authorization';
import {DemoDataManager} from '../components/DemoDataManager';
import {demoText} from '../i18n/demo';
import { ServicesAdmin } from '../components/ServicesAdmin';
import { servicesText } from '../i18n/services';
import { ProviderAccounts, providerWords } from '../components/ProviderAccounts';
import { toursText } from "../i18n/tours";
import { ToursView } from "./ToursView";
import { JobsView } from "./JobsView";
import { jobsText } from "../i18n/jobs";
import { AdminArticles } from "../components/admin/AdminArticles";
import { AdminField as Field } from "../components/admin/AdminField";
import { AdminBookingCard } from "../components/admin/AdminBookingCard";
import { AdminPagination } from "../components/admin/AdminPagination";
import { adminText } from "../i18n/admin";
import { selectAdminBookings, bookingReport } from "../utils/admin";
import { AccountSettings } from "../components/AccountSettings";
import { PlatformSettings } from "../components/PlatformSettings";
import { ReceptionPanel } from "../components/ReceptionPanel";
import { FinancePanel } from "../components/FinancePanel";
import { workflowText } from "../i18n/workflows";
import React, { useState, useRef, useSyncExternalStore, useEffect } from "react";
import { PropertyManagementPanel } from "../components/PropertyManagementPanel";
import {
  Compass,
  BriefcaseBusiness,
  LayoutDashboard,
  CalendarDays,
  Building2,
  Users,
  Tag,
  Star,
  BookOpen,
  Activity,
  Settings2,
  House,
  Search,
  Download,
  ChevronDown,
  Wallet,
  Plus,
  ArrowUpRight,
  Check,
  X,
  Trash2,
  ShieldCheck, BedDouble, ClipboardList, UserRound, ImageIcon, Languages, MessageSquare, Inbox, ListChecks,
} from "lucide-react";
import { appStore } from "../services/store";
import { useLanguage } from "../context/LanguageContext";
import { dashboardText, bookingStatusText } from "../i18n/dashboard";
import { DashboardEmpty } from "../components/DashboardLayout";
import { PropertyOperationsPanel } from "../components/PropertyOperationsPanel";
import { toCsv } from "../utils/csv";
import { yerevanToday } from "../utils/dates";
import type {
  ActionResult,
  AppLanguage,
  Booking,
  BookingStatus,
  Coupon,
  RentalInquiryStatus,
} from "../types";

interface Props {
  currentLang?: AppLanguage;
  onNavigate: (view: string, params?: Record<string, string>) => void;
  onLogout: () => void;
}
type Section =
  | "marketing" | "marketing-campaigns" | "marketing-banners" | "marketing-popups" | "marketing-announcements" | "marketing-analytics" | "marketing-archive"
  | "residency" | "records" | "health" | "cases" | "settings"
  | "service-providers"
  | "rental-owners"
  | "moderation"
  | "demo"
  | "overview"
  | "bookings"
  | "properties"
  | "managers"
  | "coupons"
  | "reviews"
  | "rentals"
  | "services"
  | "tours"
  | "access"
  | "providers"
  | "jobs"
  | "articles"
  | "audit"
  | "operations"
  | "reception"
  | "finance"
  | "profile";

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const AdminPanelView: React.FC<Props> = ({ onNavigate,onLogout }) => {
  const { currentLang, tAdmin, getLocalized } = useLanguage();
  const mt=marketingText(currentLang);
  const [marketingDirty,setMarketingDirty]=useState(false);
  const t = dashboardText(currentLang);
  const ct=centralText[currentLang],cm=centralModules[currentLang];
  const [registryModule,setRegistryModule]=useState<AdminModule>('users');
  const [caseTarget,setCaseTarget]=useState<{module:AdminModule;id:string}>();
  const moduleNav:Record<string,AdminModule>={'records-users':'users','records-rooms':'rooms','records-rentals':'rentals','records-inquiries':'rentalInquiries','records-employers':'employers','records-seekers':'seekers','records-applications':'applications','records-tour-providers':'tourProviders','records-tour-bookings':'tourBookings','records-service-requests':'serviceRequests','records-categories':'categories','records-translations':'translations','records-activity':'activity',media:'media'};
  const admin = adminText(currentLang);
  const state = useSyncExternalStore(appStore.subscribe, appStore.getState);
  const [section, setSection] = useState<Section>("overview");
  const [demoAvailable,setDemoAvailable]=useState(false);
  const [environment,setEnvironment]=useState<string|null>(null);
  const [summaryRevision,setSummaryRevision]=useState(0);
  const summary=useAdminData<AdminSummary>('/api/admin/central/summary',summaryRevision);
  useEffect(()=>{void appStore.setAdminMode('shell').catch(()=>{});return()=>{void appStore.setAdminMode('legacy').catch(()=>{});};},[]);
  useEffect(()=>{const controller=new AbortController();void fetch('/api/environment',{signal:controller.signal}).then(r=>r.ok?r.json():null).then(v=>{if(!controller.signal.aborted){setEnvironment(typeof v?.environment==='string'?v.environment:null);setDemoAvailable(v?.environment==='staging'&&v?.demoTools===true);}}).catch(()=>{});return()=>controller.abort();},[]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<BookingStatus | "all">("all");
  const actionLock = useRef(false);
  const [page, setPage] = useState(1);
  const [issuesOnly, setIssuesOnly] = useState(false);
  const [arrivalsOn, setArrivalsOn] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [managerForm, setManagerForm] = useState({
    name: "",
    email: "",
    password: "",
    hostels: [] as string[],
  });
  const [couponForm, setCouponForm] = useState({
    code: "",
    percent: "15",
    minimum: "0",
    maximum: "50",
    description: "",
    starts:toYerevanInput(new Date().toISOString()),
    expires:toYerevanInput(new Date(Date.now()+365*86400000).toISOString()),
  });
  const [editingCoupon,setEditingCoupon]=useState<Coupon|null>(null);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const today = yerevanToday();
  const pending = state.bookings.filter((b) => b.status === "pending");
  const pendingReviews = state.reviews.filter((r) => r.status === "pending");
  const inquiries = state.rentalInquiries.filter(
    (i) => i.status === "pending_review",
  );
  const isCentral=(id:string)=>id.startsWith('marketing')||['overview','records','health','cases','residency'].includes(id)||!!moduleNav[id];
  const go = (id: string, target?:{module:AdminModule;id:string}) => {
    if(actionLock.current)return;
    if(marketingDirty&&id!==section&&!window.confirm(mt.leave))return;
    if(id!==section)setMarketingDirty(false);
    const show=()=>{if(moduleNav[id]){setRegistryModule(moduleNav[id]);setSection('records');}else setSection(id as Section);if(id==='cases')setCaseTarget(target);if(id==='overview')setSummaryRevision(v=>v+1);setShowForm(false);setFeedback(null);};
    const mode=isCentral(id)?'shell':'legacy';
    if(appStore.getAdminMode()===mode){show();return;}
    actionLock.current=true;setBusy(true);
    void appStore.setAdminMode(mode).then(show).catch(e=>setFeedback({ok:false,text:e instanceof Error?e.message:ct.error})).finally(()=>{actionLock.current=false;setBusy(false);});
  };
  const run = async (task: () => Promise<ActionResult>, done?: () => void) => {
    if (actionLock.current) return;
    actionLock.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const result = await task();
      setFeedback({
        ok: result.success,
        text: result.success ? t.saved : result.error || t.noResults,
      });
      if (result.success) {done?.();setSummaryRevision(v=>v+1);}
    } catch (error) {
      setFeedback({
        ok: false,
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  };
  const filtered = selectAdminBookings(state.bookings, {
    status,
    query,
    issuesOnly,
    arrivalsOn,
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / 10));
  const currentPage = Math.min(page, pageCount);
  const visibleBookings = filtered.slice(
    (currentPage - 1) * 10,
    currentPage * 10,
  );
  const moduleIcons:Partial<Record<AdminModule,React.ReactNode>>={users:<Users size={18}/>,rooms:<BedDouble size={18}/>,rentals:<House size={18}/>,rentalInquiries:<MessageSquare size={18}/>,employers:<BriefcaseBusiness size={18}/>,seekers:<UserRound size={18}/>,applications:<ClipboardList size={18}/>,tourProviders:<Compass size={18}/>,tourBookings:<CalendarDays size={18}/>,serviceRequests:<Inbox size={18}/>,categories:<ListChecks size={18}/>,translations:<Languages size={18}/>,media:<ImageIcon size={18}/>,activity:<Activity size={18}/>};
  const nav = [
    ...Object.entries({marketing:'overview','marketing-campaigns':'campaigns','marketing-banners':'banners','marketing-popups':'popups','marketing-announcements':'announcements','marketing-analytics':'analytics','marketing-archive':'archived'}).map(([id,label])=>({id,label:mt[label as MarketingKey],icon:<Tag size={17}/>})),
    {id:"residency",label:residencyText(currentLang)("admin"),icon:<ClipboardList size={17}/>},
    {id:"records",label:ct.records,icon:<Search size={17}/>},
    {id:"health",label:ct.health,icon:<Activity size={17}/>},
    {id:"cases",label:ct.cases,icon:<Activity size={17}/>},
    {id:"settings",label:ct.settings,icon:<Settings2 size={17}/>},
    ...Object.entries(moduleNav).map(([id,module])=>({id,label:cm[module],icon:moduleIcons[module]??<Activity size={18}/>,count:module==='activity'?summary.data?.unreadActivity:undefined})),
    { id: "overview", label: t.overview, icon: <LayoutDashboard size={17} /> },
    {
      id: "bookings",
      label: t.bookings,
      icon: <CalendarDays size={17} />,
      count: appStore.getAdminMode()==='legacy'?pending.length:summary.data?.pendingBookings,
    },
    { id: "properties", label: t.properties, icon: <Building2 size={17} /> },
    { id: "operations", label: t.operations, icon: <Settings2 size={17} /> },
    { id: "managers", label: t.managers, icon: <Users size={17} /> },
    { id: "coupons", label: t.coupons, icon: <Tag size={17} /> },
    {
      id: "reviews",
      label: t.reviews,
      icon: <Star size={17} />,
      count: appStore.getAdminMode()==='legacy'?pendingReviews.length:undefined,
    },
    {
      id: "rentals",
      label: t.rentals,
      icon: <House size={17} />,
      count: appStore.getAdminMode()==='legacy'?inquiries.length:undefined,
    },
    ...(demoAvailable?[{id:"demo" as const,label:demoText[currentLang].nav,icon:<Activity size={17}/>}]:[]),
    {id:"service-providers",label:serviceProviderText[currentLang].admin,icon:<House size={17}/>},
    { id: "rental-owners", label:rentalOwnerText[currentLang].admin,icon:<House size={17}/> },
    { id: "moderation", label:moderationText[currentLang].nav,icon:<ShieldCheck size={18}/>,count:summary.data?.pendingModeration },
    { id: "services", label: servicesText[currentLang].nav, icon: <Compass size={17}/> },
    { id: "tours", label: toursText[currentLang].nav, icon: <Compass size={17} /> },
    { id: "access", label: authorizationText[currentLang].nav, icon: <Users size={17}/> },
    { id: "providers", label: providerWords[currentLang].title, icon: <Users size={17} /> },
    { id: "jobs", label: jobsText[currentLang].jobs, icon: <BriefcaseBusiness size={17} /> },
    { id: "articles", label: t.articles, icon: <BookOpen size={17} /> },
    { id: "audit", label: t.audit, icon: <Activity size={17} /> },
    {
      id: "reception",
      label: workflowText(currentLang)("operations"),
      icon: <CalendarDays size={17} />,
    },
    {
      id: "finance",
      label: workflowText(currentLang)("finance"),
      icon: <Wallet size={17} />,
    },
    {
      id: "profile",
      label: workflowText(currentLang)("profile"),
      icon: <Users size={17} />,
    },
  ];
  const openBookings = (
    options: {
      status?: BookingStatus | "all";
      arrivalsOn?: string;
      issuesOnly?: boolean;
    } = {},
  ) => {
    if (actionLock.current) return;
    go("bookings");
    setStatus(options.status ?? "all");
    setArrivalsOn(options.arrivalsOn ?? "");
    setIssuesOnly(options.issuesOnly ?? false);
    setQuery("");
    setPage(1);
  };
  const exportCsv = () =>
    download(
      `bookings-${today}.csv`,
      "\uFEFF" +
        toCsv([
          [
            "TrackingCode",
            "Guest",
            "Contact",
            "Hostel",
            "Room",
            "CheckIn",
            "CheckOut",
            "Quantity",
            "AmountAMD",
            "Status",
          ],
          ...selectAdminBookings(appStore.getState().bookings,{status,query,issuesOnly,arrivalsOn}).map((b) => [
            b.trackingCode,
            b.guestName,
            b.guestContact,
            b.hostelName,
            b.roomTypeName,
            b.checkIn,
            b.checkOut,
            b.quantity,
            b.finalAmountAMD,
            b.status,
          ]),
        ]),
      "text/csv;charset=utf-8",
    );
  const changeStatus = (b: Booking, next: BookingStatus) => {
    const reason = ["rejected", "cancelled", "no_show"].includes(next)
      ? window.prompt(workflowText(currentLang)("reason"))
      : undefined;
    if (reason === null || (reason !== undefined && !reason.trim())) return;
    void run(() => appStore.updateBookingStatus(b.id, next, reason));
  };
  const bookingCard = (b: Booking) => (
    <AdminBookingCard
      key={b.id}
      booking={b}
      busy={busy}
      onNavigate={onNavigate}
      onStatus={changeStatus}
    />
  );
  const createManager = (event: React.FormEvent) => {
    event.preventDefault();
    void run(
      () =>
        appStore.createHostelManager({
          name: managerForm.name,
          email: managerForm.email,
          initialPassword: managerForm.password,
          assignedHostelIds: managerForm.hostels,
        }),
      () => {
        setShowForm(false);
        setManagerForm({ name: "", email: "", password: "", hostels: [] });
      },
    );
  };
  const createCoupon = (event: React.FormEvent) => {
    event.preventDefault();
    const change={percent:Number(couponForm.percent),minAmountAMD:Number(couponForm.minimum),maxUses:Number(couponForm.maximum),startsAt:fromYerevanInput(couponForm.starts),expiresAt:fromYerevanInput(couponForm.expires),description:couponForm.description};
    void run(
      () => editingCoupon?appStore.editCoupon(editingCoupon,change):
        appStore.addCoupon({
          code: couponForm.code,
          ...change,
          usedCount: 0,
          active: true,
        }),
      () => {
        setShowForm(false);
        setEditingCoupon(null);
        setCouponForm({ ...couponForm, code: "", description: "" });
      },
    );
  };
  const formActions = (
    <div className="flex gap-2 pt-2">
      <button className="button-primary" disabled={busy}>
        {busy ? t.saving : t.save}
      </button>
      <button
        type="button"
        className="button-secondary"
        onClick={() => setShowForm(false)}
      >
        {t.cancel}
      </button>
    </div>
  );
  const sectionHeader = (label: string, add?: () => void) => (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-semibold text-lg text-slate-950">{label}</h2>
      {add && (
        <button className="button-primary" disabled={busy} onClick={add}>
          <Plus size={16} />
          {t.add}
        </button>
      )}
    </div>
  );
  const allowPrivateReport=async(format:'csv'|'json')=>{if(!window.confirm(ct.privateReportHint))return false;const reason=window.prompt(ct.reason);if(!reason?.trim())return false;const r=await appStore.action('adminRecordPrivateReport',[{format,confirmed:true,reason:reason.trim()}]);if(!r.success){setFeedback({ok:false,text:r.error||ct.error});return false;}await appStore.setAdminMode('legacy');return true;};
  const actions = (
    <details
      className="admin-report-menu"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary className="button-secondary">
        <Download size={16} />
        {admin.report}
        <ChevronDown size={14} />
      </summary>
      <div className="admin-report-options">
        <button
          type="button"
          onClick={async(event) => {
            const menu=event.currentTarget.closest("details");
            if(!await allowPrivateReport('csv'))return;
            exportCsv();
            menu?.removeAttribute("open");
            if(isCentral(section))void appStore.setAdminMode('shell').catch(()=>{});
          }}
        >
          {t.download} · CSV
        </button>
        <button
          type="button"
          onClick={async(event) => {
            const menu=event.currentTarget.closest("details");
            if(!await allowPrivateReport('json'))return;
            download(
              `bookings-${today}.json`,
              JSON.stringify(
                {
                  exportedAt: new Date().toISOString(),
                  currency: "AMD",
                  bookings: bookingReport(selectAdminBookings(appStore.getState().bookings,{status,query,issuesOnly,arrivalsOn})),
                },
                null,
                2,
              ),
              "application/json",
            );
            menu?.removeAttribute("open");
            if(isCentral(section))void appStore.setAdminMode('shell').catch(()=>{});
          }}
        >
          {admin.report} · JSON
        </button>
      </div>
    </details>
  );
  return (
    <div data-testid="admin-dashboard" className="admin-workspace">
      <AdminWorkspaceLayout
        title={t.admin}
        nav={nav}
        identity={state.currentUser?.name??''}
        environment={environment}
        onLogout={onLogout}
        active={section==='records'?(Object.entries(moduleNav).find(([,m])=>m===registryModule)?.[0]??'records'):section}
        onChange={go}
        actions={section==='residency'?undefined:actions}
        disabled={busy}
      >
        {feedback && (
          <div
            role={feedback.ok ? "status" : "alert"}
            className={`rounded-xl border p-4 text-sm flex items-center gap-2 ${feedback.ok ? "bg-emerald-50 border-emerald-100 text-emerald-800" : "bg-rose-50 border-rose-100 text-rose-800"}`}
          >
            {feedback.ok ? <Check size={16} /> : <X size={16} />}
            <span>{feedback.text}</span>
          </div>
        )}
        {section === "overview" && <CentralAdminOverview summary={summary} onRefresh={()=>setSummaryRevision(v=>v+1)} onRecords={module=>{setRegistryModule(module);go('records');}} onSection={id=>id==='bookings'?openBookings({status:'pending'}):go(id)}/>}
        {section === "records" && <CentralAdminRecords key={registryModule} initialModule={registryModule} onModuleChange={setRegistryModule} onWorkspace={go} onCase={(module,id)=>go('cases',{module,id})}/>}
        {section === "residency" && <ResidencyAdmin/>}
        {section === "health" && <CentralAdminHealth/>}
        {section === "cases" && <CentralAdminCases key={caseTarget?caseTarget.module+':'+caseTarget.id:'all-cases'} target={caseTarget}/>}
        {section === "settings" && <PlatformSettings/>}
        {section.startsWith('marketing')&&<MarketingAdmin section={section} onDirtyChange={setMarketingDirty} onCoupons={()=>go('coupons')}/>}
        {section === "bookings" && (
          <>
            {sectionHeader(t.bookings)}
            <div className="surface admin-booking-filters p-4">
              <label className="relative min-w-0 admin-booking-search">
                <Search
                  size={17}
                  className="absolute start-3 top-3.5 text-slate-400"
                />
                <input
                  className="field ps-10 w-full"
                  aria-label={t.search}
                  placeholder={t.search}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <select
                className="field sm:max-w-52"
                aria-label={tAdmin.tableColStatus}
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as typeof status);
                  setPage(1);
                }}
              >
                <option value="all">{t.all}</option>
                {(
                  [
                    "pending",
                    "confirmed",
                    "completed",
                    "cancelled",
                    "rejected",
                    "expired",
                    "no_show",
                  ] as const
                ).map((s) => (
                  <option key={s} value={s}>
                    {bookingStatusText(s, currentLang)}
                  </option>
                ))}
              </select>
              <Field label={t.todayArrivals}>
                <input
                  type="date"
                  className="field"
                  value={arrivalsOn}
                  onChange={(e) => {
                    setArrivalsOn(e.target.value);
                    setPage(1);
                  }}
                />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={issuesOnly}
                  onChange={(e) => {
                    setIssuesOnly(e.target.checked);
                    setPage(1);
                  }}
                />
                {t.unresolved}
              </label>
            </div>
            <p role="status" className="text-sm text-slate-500">
              {admin.results}: {filtered.length.toLocaleString(currentLang)}
            </p>
            {visibleBookings.map(bookingCard)}
            <AdminPagination
              page={currentPage}
              pages={pageCount}
              onChange={setPage}
            />
            {!filtered.length && (
              <DashboardEmpty title={t.noResults}>
                <p className="text-sm text-slate-500">{t.tryFilter}</p>
              </DashboardEmpty>
            )}
          </>
        )}
        {section === "profile" && (
          <>
            <AccountSettings />
            <PlatformSettings />
          </>
        )}
        {section === "reception" && <ReceptionPanel />}
        {section === "finance" && <FinancePanel />}
        {section === "operations" && <PropertyOperationsPanel />}
        {section === "properties" && <PropertyManagementPanel />}
        {section === "managers" && (
          <>
            {sectionHeader(t.managers, () => setShowForm(!showForm))}
            {showForm && (
              <form className="surface p-5 space-y-5" onSubmit={createManager}>
                <fieldset disabled={busy} className="space-y-5 min-w-0">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label={tAdmin.managerNameLabel}>
                      <input
                        required
                        className="field w-full"
                        value={managerForm.name}
                        onChange={(e) =>
                          setManagerForm({
                            ...managerForm,
                            name: e.target.value,
                          })
                        }
                      />
                    </Field>
                    <Field label={tAdmin.managerEmailLabel}>
                      <input
                        required
                        type="email"
                        className="field w-full"
                        value={managerForm.email}
                        onChange={(e) =>
                          setManagerForm({
                            ...managerForm,
                            email: e.target.value,
                          })
                        }
                      />
                    </Field>
                    <Field label={tAdmin.initialPasswordLabel}>
                      <input
                        required
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        maxLength={128}
                        className="field w-full"
                        value={managerForm.password}
                        onChange={(e) =>
                          setManagerForm({
                            ...managerForm,
                            password: e.target.value,
                          })
                        }
                      />
                    </Field>
                  </div>
                  <fieldset>
                    <legend className="text-sm font-medium mb-3">
                      {tAdmin.assignedHostelLabel}
                    </legend>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {state.hostels.map((h) => (
                        <label
                          className="flex items-center gap-2 text-sm"
                          key={h.id}
                        >
                          <input
                            type="checkbox"
                            checked={managerForm.hostels.includes(h.id)}
                            onChange={(e) =>
                              setManagerForm({
                                ...managerForm,
                                hostels: e.target.checked
                                  ? [...managerForm.hostels, h.id]
                                  : managerForm.hostels.filter(
                                      (id) => id !== h.id,
                                    ),
                              })
                            }
                          />
                          {getLocalized(h.name)}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="button-primary"
                      disabled={busy || !managerForm.hostels.length}
                    >
                      {busy ? t.saving : t.save}
                    </button>
                    <button
                      type="button"
                      className="button-secondary"
                      onClick={() => setShowForm(false)}
                    >
                      {t.cancel}
                    </button>
                  </div>
                </fieldset>
              </form>
            )}
            {!state.users.some((user) => user.role === "hostel_manager") && (
              <DashboardEmpty title={t.noResults} />
            )}
            <div className="space-y-3">
              {state.users
                .filter((u) => u.role === "hostel_manager")
                .map((user) => (
                  <article
                    className="surface p-5 flex flex-wrap justify-between gap-4 items-center"
                    key={user.id}
                  >
                    <div>
                      <h3 className="font-semibold">{user.name}</h3>
                      <p className="text-sm text-slate-500 mt-1 ltr-isolate">
                        {user.email}
                      </p>
                      <p className="text-xs text-slate-400 mt-2">
                        {user.assignedHostelIds
                          ?.map((id) =>
                            getLocalized(
                              state.hostels.find((h) => h.id === id)?.name,
                            ),
                          )
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </p>
                    </div>
                    <button
                      disabled={busy}
                      className="button-secondary"
                      onClick={() =>
                        void run(() => appStore.toggleManagerActive(user.id))
                      }
                    >
                      {user.isActive ? t.disable : t.enable}
                    </button>
                  </article>
                ))}
            </div>
          </>
        )}
        {section === "coupons" && (
          <>
            {sectionHeader(t.coupons, () => {setEditingCoupon(null);setCouponForm({code:'',percent:'15',minimum:'0',maximum:'50',description:'',starts:toYerevanInput(new Date().toISOString()),expires:toYerevanInput(new Date(Date.now()+365*86400000).toISOString())});setShowForm(!showForm);})}
            {showForm && (
              <form className="surface p-5 space-y-4" onSubmit={createCoupon}>
                <fieldset disabled={busy} className="space-y-4 min-w-0">
                  <div className="grid sm:grid-cols-2 gap-4">
                    {(
                      [
                        ["code", tAdmin.couponCodeLabel],
                        ["percent", tAdmin.couponPercentLabel],
                        ["minimum", tAdmin.couponMinAmountLabel],
                        ["maximum", tAdmin.couponMaxUsesLabel],
                        ["description", tAdmin.couponDescLabel],
                      ] as const
                    ).map(([key, label]) => (
                      <Field label={label} key={key}>
                        <input
                          className="field w-full"
                          required={key !== "description"}
                          disabled={key==='code'&&!!editingCoupon}
                          type={
                            ["percent", "minimum", "maximum"].includes(key)
                              ? "number"
                              : "text"
                          }
                          step={key === "maximum" ? 1 : "any"}
                          min={0}
                          max={key === "percent" ? 100 : undefined}
                          value={couponForm[key]}
                          onChange={(e) =>
                            setCouponForm({
                              ...couponForm,
                              [key]: e.target.value,
                            })
                          }
                        />
                      </Field>
                    ))}
                    <Field label={mt.start}><input type="datetime-local" className="field w-full" required value={couponForm.starts} onChange={e=>setCouponForm({...couponForm,starts:e.target.value})}/></Field>
                    <Field label={mt.end}><input type="datetime-local" className="field w-full" required value={couponForm.expires} onChange={e=>setCouponForm({...couponForm,expires:e.target.value})}/></Field>
                  </div>
                  {formActions}
                </fieldset>
              </form>
            )}
            {!state.coupons.length && <DashboardEmpty title={t.noResults} />}
            <div className="grid xl:grid-cols-2 gap-4">
              {state.coupons.map((c) => (
                <article className="surface p-5" key={c.code}>
                  <div className="flex justify-between gap-3">
                    <h3 className="font-mono font-semibold">{c.code}</h3>
                    <strong className="text-emerald-800">{c.percent}%</strong>
                  </div>
                  <p className="text-sm text-slate-500 mt-3">{c.description}</p>
                  <p className="text-xs text-slate-400 mt-2">
                    {tAdmin.colUsage}: {c.usedCount} / {c.maxUses || "∞"} ·{" "}
                    {tAdmin.colExpires}:{" "}
                    {new Date(c.expiresAt).toLocaleDateString(currentLang, {
                      timeZone: "Asia/Yerevan",
                    })}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-5">
                    <button className="button-secondary" disabled={busy} onClick={()=>{setEditingCoupon(c);setCouponForm({code:c.code,percent:String(c.percent),minimum:String(c.minAmountAMD),maximum:String(c.maxUses),description:c.description,starts:toYerevanInput(c.startsAt),expires:toYerevanInput(c.expiresAt)});setShowForm(true);}}>{mt.edit}</button>
                    <button
                      className="button-secondary"
                      disabled={busy}
                      onClick={() =>
                        void run(() => appStore.toggleCoupon(c.code))
                      }
                    >
                      {c.active ? t.disable : t.enable}
                    </button>
                    <button
                      className="button-secondary text-rose-700"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(t.removeConfirm))
                          void run(() => appStore.deleteCoupon(c.code));
                      }}
                    >
                      <Trash2 size={15} />
                      {t.remove}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
        {section === "reviews" && (
          <>
            {sectionHeader(t.reviews)}
            {!state.reviews.length && <DashboardEmpty title={t.noResults} />}
            <div className="space-y-4">
              {state.reviews.map((review) => (
                <article className="surface p-5 space-y-4" key={review.id}>
                  <div className="flex justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{review.guestName}</h3>
                      <p className="text-sm text-slate-500 mt-1">
                        {review.hostelName}
                      </p>
                    </div>
                    <span className="text-sm text-amber-700">
                      ★ {review.rating} / 5
                    </span>
                  </div>
                  <p className="text-sm leading-7 text-slate-600">
                    {review.comment}
                  </p>
                  <Field label={t.reply}>
                    <textarea
                      className="field w-full"
                      rows={2}
                      value={replies[review.id] ?? review.adminReply ?? ""}
                      onChange={(e) =>
                        setReplies({ ...replies, [review.id]: e.target.value })
                      }
                    />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <span className="status-pill">
                      {review.status === "approved"
                        ? t.enabled
                        : review.status === "pending"
                          ? t.pending
                          : t.rejected}
                    </span>
                    <button
                      className="button-primary"
                      disabled={busy}
                      onClick={() =>
                        void run(() =>
                          appStore.moderateReview(
                            review.id,
                            "approved",
                            replies[review.id] ?? review.adminReply,
                          ),
                        )
                      }
                    >
                      {t.approve}
                    </button>
                    <button
                      className="button-secondary"
                      disabled={busy}
                      onClick={() =>
                        void run(() =>
                          appStore.moderateReview(
                            review.id,
                            "rejected",
                            replies[review.id] ?? review.adminReply,
                          ),
                        )
                      }
                    >
                      {t.reject}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
        {section === "rentals" && (
          <>
            {sectionHeader(t.rentals)}
            {!state.rentalInquiries.length && (
              <DashboardEmpty title={t.noResults} />
            )}
            <div className="space-y-4">
              {state.rentalInquiries.map((inquiry) => (
                <article className="surface p-5 space-y-4" key={inquiry.id}>
                  <div className="flex justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{inquiry.guestName}</h3>
                      <p className="text-sm text-slate-500 mt-1">
                        {inquiry.propertyTitle}
                      </p>
                    </div>
                    <span className="status-pill">
                      {inquiry.requestType === "visit" ? t.visit : t.rent}
                    </span>
                  </div>
                  <p className="text-sm ltr-isolate">{inquiry.contact}</p>
                  {inquiry.notes && (
                    <p className="text-sm text-slate-600">{inquiry.notes}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label={tAdmin.tableColStatus}
                      className="field"
                      disabled={busy || !rentalInquiryTransitions[inquiry.status].length}
                      value={inquiry.status}
                      onChange={(e) =>
                        void run(() =>
                          appStore.updateRentalInquiryStatus(
                            inquiry.id,
                            e.target.value as RentalInquiryStatus,
                          ),
                        )
                      }
                    >
                      {(
                        [inquiry.status, ...rentalInquiryTransitions[inquiry.status]]
                      ).map((key) => (
                        <option key={key} value={key}>
                          {t[key]}
                        </option>
                      ))}
                    </select>
                    <button
                      className="button-secondary"
                      onClick={() =>
                        onNavigate("rental-track", {
                          token: inquiry.privateToken,
                        })
                      }
                    >
                      {t.open}
                      <ArrowUpRight size={15} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
        {section === "demo" && demoAvailable && <DemoDataManager language={currentLang}/> }
        {section === "service-providers" && <ServiceProvidersAdmin />}
        {section === "rental-owners" && <RentalOwnersAdmin />}
        {section === "moderation" && <ModerationCenter />}
        {section === "services" && <ServicesAdmin />}
        {section === "tours" && <ToursView mode="admin" />}
        {section === "providers" && <ProviderAccounts />}
        {section === "access" && <AccountAccessManager />}
        {section === "jobs" && <JobsView mode="admin" />}
        {section === "articles" && (
          <AdminArticles onNavigate={onNavigate} initiallyOpen={showForm} />
        )}
        {section === "audit" && (
          <>
            {sectionHeader(t.audit)}
            <div className="surface overflow-hidden divide-y divide-slate-100">
              {state.auditLogs.slice(0, 100).map((log) => (
                <article
                  className="p-4 grid sm:grid-cols-[160px_1fr] gap-3 text-sm"
                  key={log.id}
                >
                  <time
                    className="text-slate-400 text-xs"
                    dateTime={log.timestamp}
                  >
                    {new Date(log.timestamp).toLocaleString(currentLang, {
                      timeZone: "Asia/Yerevan",
                    })}
                  </time>
                  <div>
                    <p className="font-medium">{log.actorName}</p>
                    <p className="text-slate-500 mt-1 break-words">
                      {log.details}
                    </p>
                  </div>
                </article>
              ))}
            </div>
            {!state.auditLogs.length && <DashboardEmpty title={t.noResults} />}
          </>
        )}
      </AdminWorkspaceLayout>
    </div>
  );
};
