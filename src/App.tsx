import { useResidencyData } from './services/residency';
import type { ResidencyService } from './types/residency';
import {seekerText} from './i18n/jobSeeker';
import {can} from './utils/authorization';
import { servicesText } from './i18n/services';
import {TranslatorView} from './views/TranslatorView';
import {articleInLanguage} from './utils/article-language';
import {publicPage,canonicalPublicPath} from './utils/public-seo';

import {parseBrowserRoute,browserPath} from './utils/public-routes';

import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import { AppLanguage, User } from './types';
import { appStore } from './services/store';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomeView } from './views/HomeView';
import {usePublicCampaigns,CampaignStrip,CampaignPopup} from './components/MarketingDisplays';

import { parseRoute, routeHash } from './utils/navigation';
import { useLanguage } from './context/LanguageContext';
import { ContentLoading } from './components/ContentLoading';
import { loadingText, utilityText, type StartupStatus } from './i18n/loading';
import { showcaseArticle, showcaseHostel, showcaseRental, showcaseReview } from './utils/staging-showcase';
import { stagingShowcase } from './utils/staging-mode';

const RecommendationsView=lazy(()=>import('./views/RecommendationsView').then(m=>({default:m.RecommendationsView})));
const AccountActionView=lazy(()=>import('./components/AccountSettings').then(m=>({default:m.AccountActionView})));
const AuthModal=lazy(()=>import('./views/AuthModal').then(m=>({default:m.AuthModal})));
const ResidencyView=lazy(()=>import('./views/ResidencyView').then(m=>({default:m.ResidencyView})));
const ResidencyAccountView=lazy(()=>import('./views/ResidencyAccountView').then(m=>({default:m.ResidencyAccountView})));
const ServicesView=lazy(()=>import('./views/ServicesView').then(m=>({default:m.ServicesView})));
const ServiceDetailView=lazy(()=>import('./views/ServiceDetailView').then(m=>({default:m.ServiceDetailView})));
const HostelsView = lazy(() => import('./views/HostelsView').then(module => ({ default: module.HostelsView })));
const HostelDetailView = lazy(() => import('./views/HostelDetailView').then(module => ({ default: module.HostelDetailView })));
const BookingTrackingView = lazy(() => import('./views/BookingTrackingView').then(module => ({ default: module.BookingTrackingView })));
const RentalsView = lazy(() => import('./views/RentalsView').then(module => ({ default: module.RentalsView })));
const RentalDetailView = lazy(() => import('./views/RentalDetailView').then(module => ({ default: module.RentalDetailView })));
const RentalTrackingView = lazy(() => import('./views/RentalTrackingView').then(module => ({ default: module.RentalTrackingView })));
const GuideView = lazy(() => import('./views/GuideView').then(module => ({ default: module.GuideView })));
const ArticleDetailView = lazy(() => import('./views/ArticleDetailView').then(module => ({ default: module.ArticleDetailView })));
const ToursView = lazy(() => import('./views/ToursView').then(m => ({ default: m.ToursView })));
const JobSeekerView=lazy(()=>import('./views/JobSeekerView').then(m=>({default:m.JobSeekerView})));
const ServiceTrackingView=lazy(()=>import('./views/ServiceTrackingView').then(m=>({default:m.ServiceTrackingView})));
const ServiceProviderView=lazy(()=>import('./views/ServiceProviderView').then(m=>({default:m.ServiceProviderView})));
const RentalOwnerView=lazy(()=>import('./views/RentalOwnerView').then(m=>({default:m.RentalOwnerView})));
const JobsView = lazy(() => import('./views/JobsView').then(m => ({ default: m.JobsView })));
const AdminPanelView = lazy(() => import('./views/AdminPanelView').then(module => ({ default: module.AdminPanelView })));
const ManagerPanelView = lazy(() => import('./views/ManagerPanelView').then(module => ({ default: module.ManagerPanelView })));
const TravelerAccountView = lazy(() => import('./views/TravelerAccountView').then(module => ({ default: module.TravelerAccountView })));
const StaticPages = lazy(() => import('./views/StaticPages').then(module => ({ default: module.StaticPages })));

const SavedPlacesView = lazy(() => import('./views/SavedPlacesView').then(module => ({ default: module.SavedPlacesView })));

export default function App({ startupStatus = 'ready', onStartupRetry }: { startupStatus?: StartupStatus; onStartupRetry?: () => void } = {}) {
  const [storeState, setStoreState] = useState(() => appStore.getState());
  const { currentLang, setLanguage } = useLanguage();
  const staging = stagingShowcase();
  const navigationVersion = useRef(0);
  const mainRef = useRef<HTMLElement>(null);
  const requestedTracking = useRef({ booking: '', inquiry: '' });

  const [activeView, setActiveView] = useState<string>(() => parseBrowserRoute(window.location.pathname+window.location.search,window.location.hash).view);
  const [viewParams, setViewParams] = useState<any>(() => parseBrowserRoute(window.location.pathname+window.location.search,window.location.hash).params);
  const [trackingLoading, setTrackingLoading] = useState(() => ['booking-track', 'rental-track'].includes(parseBrowserRoute(window.location.pathname + window.location.search, window.location.hash).view));
  const [trackingError, setTrackingError] = useState('');
  const residencyPublic = useResidencyData<{publicPages:boolean}>(startupStatus==='ready'&&!storeState.previewMode?'/api/residency/availability':null);
  const residencyEnabled = residencyPublic.data?.publicPages === true;
  const residencyCatalogEnabled = storeState.previewMode || residencyPublic.error ? false : residencyPublic.data?.publicPages;
  const [residencyCatalog,setResidencyCatalog]=useState<ResidencyService[]>();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const campaignListing=activeView==='hostel-detail'?(storeState.hostels.find(h=>h.id===viewParams.id||h.slug===viewParams.id)?.id??''):activeView==='rental-detail'?String(viewParams.id??''):activeView==='service-detail'||activeView==='article-detail'?String(viewParams.slug??''):activeView==='tours'?String(viewParams.tourId??''):activeView==='jobs'?String(viewParams.jobId??''):'';
  const campaigns=usePublicCampaigns(activeView,campaignListing,currentLang,startupStatus==='ready'&&!storeState.previewMode);

  // Subscribe to store updates
  useEffect(() => {
    const unsubscribe = appStore.subscribe(() => {
      setStoreState({ ...appStore.getState() });
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (startupStatus !== 'ready') return;
    const timer = window.setInterval(() => { void appStore.refresh().catch(() => {}); }, 15_000);
    return () => window.clearInterval(timer);
  }, [startupStatus]);

  // Every page has a stable URL; refresh and browser Back retain the selected view.
  useEffect(() => {
    let active = true;
    const handleHash = async () => {
      const version = ++navigationVersion.current;
      const route = parseBrowserRoute(window.location.pathname+window.location.search,window.location.hash);
      const language=window.location.pathname.split('/')[1];if(['fa','en','ru','hy'].includes(language))setLanguage(language as AppLanguage);
      setTrackingError(''); setActiveView(route.view); setViewParams(route.params);
      const tracking = route.view === 'booking-track' || route.view === 'rental-track';
      setTrackingLoading(tracking);
      // Bootstrap fetches the initial public state. Tracking pages still fetch
      // their private data, and leaving one clears its token. Other public
      // navigation reuses the state instead of repeating the initial GET.
      if (startupStatus !== 'ready') return;
      const tokens = { booking: route.view === 'booking-track' ? String(route.params.token) : '', inquiry: route.view === 'rental-track' ? String(route.params.token) : '' };
      try {
        if (tracking || tokens.booking !== requestedTracking.current.booking || tokens.inquiry !== requestedTracking.current.inquiry) {
          requestedTracking.current = tokens;
          await appStore.track(tokens.booking, tokens.inquiry);
        }
      } catch {
        if (active && version === navigationVersion.current && tracking) setTrackingError(({ fa: 'ارتباط برقرار نشد. دوباره تلاش کنید.', en: 'Unable to connect. Please try again.', ru: 'Нет соединения. Попробуйте ещё раз.', hy: 'Կապը չհաստատվեց։ Փորձեք կրկին։' })[currentLang]);
      }
      if (active && version === navigationVersion.current) { setTrackingLoading(false); mainRef.current?.focus({ preventScroll: true }); }
    };
    void handleHash();
    window.addEventListener('hashchange', handleHash);window.addEventListener('popstate',handleHash);
    return () => { active = false; window.removeEventListener('hashchange', handleHash);window.removeEventListener('popstate',handleHash); };
  }, [startupStatus, currentLang]);

  const handleNavigate = (view: string, params: any = {}) => {
    const path=browserPath(view,params,currentLang,appStore.getState());
    if(window.location.pathname+window.location.search+window.location.hash!==path){window.history.pushState({},'',path);window.dispatchEvent(new PopStateEvent('popstate'));}
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  const handleLogout = async () => {
    const result = await appStore.logout();
    if (!result.success) { window.alert(result.error); return; }
    if (activeView === 'admin' || activeView === 'manager' || activeView === 'account') {
      handleNavigate('home');
    }
  };

  useEffect(()=>{
    const isPrivate=!!window.location.hash||['admin','manager','account','account-action','booking-track','rental-track','saved','not-found'].includes(activeView);
    const pagePath=canonicalPublicPath(window.location.pathname,currentLang);const page=publicPage({...storeState,residencyCatalog:residencyEnabled?residencyCatalog:undefined},pagePath+window.location.search,window.location.origin,staging);
    document.title=isPrivate?'YEREVANHUB':page.title;
    const meta=(name:string,value:string,property=false)=>{const selector=property?`meta[property="${name}"]`:`meta[name="${name}"]`;let element=document.head.querySelector(selector);if(!element){element=document.createElement('meta');element.setAttribute(property?'property':'name',name);document.head.appendChild(element);}element.setAttribute('content',value);};
    meta('robots',staging||isPrivate?'noindex,nofollow':page.status===404||page.noindex?'noindex,nofollow':'index,follow');meta('description',isPrivate?'':page.description??'');meta('og:title',isPrivate?'YEREVANHUB':page.title,true);meta('og:description',isPrivate?'':page.description??'',true);if(!isPrivate&&page.image)meta('og:image',new URL(page.image,window.location.origin).href,true);else document.head.querySelector('meta[property="og:image"]')?.remove();
    meta('og:locale',({fa:'fa_IR',en:'en_US',ru:'ru_RU',hy:'hy_AM'})[currentLang],true);
    meta('og:url',window.location.origin+(isPrivate?'/':pagePath),true);
    document.head.querySelectorAll('script[type="application/ld+json"]').forEach(node=>node.remove());
    if(!isPrivate&&!staging){const json=page.head.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];if(json){const node=document.createElement('script');node.type='application/ld+json';node.textContent=json;document.head.appendChild(node);}}
    const canonical=document.head.querySelector('link[rel="canonical"]')??document.head.appendChild(document.createElement('link'));canonical.setAttribute('rel','canonical');canonical.setAttribute('href',window.location.origin+(isPrivate?'/':pagePath));
    for(const node of document.head.querySelectorAll('link[hreflang]'))node.remove();
    if(!isPrivate&&!staging&&!page.noindex&&page.status===200)for(const lang of ['fa','en','ru','hy']){if(activeView==='article-detail'){const original=storeState.articles.find(a=>a.slug===viewParams.slug||a.id===viewParams.slug);if(!original||!articleInLanguage(original,lang as AppLanguage))continue;}const link=document.createElement('link');link.rel='alternate';link.hreflang=lang;link.href=window.location.origin+pagePath.replace(/^\/(fa|en|ru|hy)/,'/'+lang);document.head.appendChild(link);}
    const fallback=document.head.querySelector('link[hreflang="fa"]');if(fallback){const node=document.createElement('link');node.rel='alternate';node.hreflang='x-default';node.href=(fallback as HTMLLinkElement).href;document.head.appendChild(node);}
  },[activeView,currentLang,storeState,viewParams,staging,residencyEnabled,residencyCatalog]);
  const currentUser = storeState.currentUser;

  const unavailable = () => (
    <div className="max-w-3xl mx-auto p-8 text-center" role="alert">
      <p>{({ fa: 'صفحه یافت نشد یا دسترسی مجاز نیست.', en: 'Page not found or access unavailable.', ru: 'Страница не найдена или доступ недоступен.', hy: 'Էջը չի գտնվել կամ հասանելի չէ։' })[currentLang]}</p>
      <button className="mt-4 underline" onClick={() => handleNavigate('home')}>YEREVANHUB</button>
    </div>
  );

  const displayArticle = (article: ReturnType<typeof appStore.getArticles>[number]) =>
    articleInLanguage(staging ? showcaseArticle(article) : article, currentLang);
  // Render current view
  const publicHostels = () => {
    const hostels = appStore.getHostels();
    return staging ? hostels.map(showcaseHostel) : hostels;
  };
  const publicRentals = () => {
    const rentals = appStore.getRentals();
    return staging ? rentals.map(showcaseRental) : rentals;
  };
  const renderHome = () => <HomeView
    campaigns={campaigns}
    loading={startupStatus === 'loading'} unavailable={startupStatus === 'error'}
    services={storeState.services ?? []} serviceCategories={storeState.serviceCategories ?? []}
    jobs={storeState.jobs ?? []} tours={storeState.tours ?? []}
    currentLang={currentLang} hostels={publicHostels()} rentals={publicRentals()}
    articles={appStore.getArticles().flatMap(article=>displayArticle(article)??[])}
    phrases={appStore.getPhrases()} onNavigate={handleNavigate}
    getHostelRating={id => appStore.getHostelAverageRating(id)} />;
  const renderView = () => {
    if (startupStatus !== 'ready' && !['home', 'translator'].includes(activeView))
      return startupStatus === 'error' ? <TranslatorView currentLang={currentLang} phrases={appStore.getPhrases()} /> : <ContentLoading lang={currentLang} />;
    if (trackingLoading) return <ContentLoading lang={currentLang} />;
    if (trackingError) return <div role="alert" className="p-8 text-center space-y-4"><p>{trackingError}</p><button type="button" className="button-secondary mx-auto" onClick={() => window.dispatchEvent(new PopStateEvent('popstate'))}>{loadingText(currentLang).retry}</button></div>;
    switch (activeView) {
      case 'residency':
      case 'residency-detail':
        return <ResidencyView key={String(viewParams.slug??'catalog')} slug={viewParams.slug} catalogEnabled={residencyCatalogEnabled} onNavigate={handleNavigate} onCatalog={setResidencyCatalog}/>;
      case 'residency-applicant':
      case 'residency-specialist':
        return <ResidencyAccountView key={activeView+':'+(currentUser?.id??'guest')+':'+(viewParams.serviceSlug??'')} user={currentUser}
          mode={activeView==='residency-specialist'?'specialist':'applicant'} initialSlug={String(viewParams.serviceSlug??'')}
          onNavigate={handleNavigate} onSignIn={()=>setShowAuthModal(true)}/>;
      case 'services':return <ServicesView key={JSON.stringify(viewParams)} onNavigate={handleNavigate} initial={viewParams}/>;
      case 'service-detail':return <ServiceDetailView key={String(viewParams.slug)} slug={String(viewParams.slug)} onNavigate={handleNavigate}/>;
      case 'tours': return <ToursView key="public-tours" mode="public" tourId={String(viewParams.tourId??'')} />;
      case 'tour-organizer': return <ToursView key={currentUser?.id ?? 'guest'} mode="organizer" />;
      case 'job-seeker': return can(currentUser,'account.self')?<JobSeekerView key={currentUser!.id}/>:<section className="page-shell py-8"><p>{seekerText[currentLang].signIn}</p></section>;
      case 'jobs': return <JobsView key="public-jobs" mode="public" jobId={String(viewParams.jobId??'')} />;
      case 'service-track':return <ServiceTrackingView reference={String(viewParams.reference??'')} key={String(viewParams.reference??'')}/>;
      case 'service-provider':return <ServiceProviderView key={currentUser?.id??'guest'}/>;
      case 'rental-owner':return <RentalOwnerView key={currentUser?.id??'guest'}/>;
      case 'employer': return <JobsView key={currentUser?.id ?? 'guest'} mode="employer" />;
      case 'account-action':return <AccountActionView purpose={String(viewParams.purpose)} token={String(viewParams.token)}/>;
      case 'recommendations':return <RecommendationsView onNavigate={handleNavigate} initial={{...viewParams,amenities:typeof viewParams.amenities==='string'?viewParams.amenities.split(',').filter(Boolean):viewParams.amenities}}/>;
      case 'saved': return <SavedPlacesView onNavigate={handleNavigate} />;
      case 'home':
        return renderHome();

      case 'hostels':
        return (
          <HostelsView
            key={JSON.stringify(viewParams)}
            currentLang={currentLang}
            hostels={publicHostels()}
            onNavigate={handleNavigate}
            getHostelRating={id => appStore.getHostelAverageRating(id)}
            initialFilter={viewParams}
          />
        );

      case 'hostel-detail': {
        const hostel = appStore.getHostelByIdOrSlug(viewParams?.id || '');
        if (!hostel?.isPublished) return unavailable();
        const reviews = storeState.reviews.filter(r => r.hostelId === hostel.id && r.status === 'approved');
        return (
          <HostelDetailView
            key={`${hostel.id}:${viewParams.checkIn ?? ''}:${viewParams.checkOut ?? ''}:${viewParams.guests ?? ''}`}
            initialBooking={viewParams}
            currentLang={currentLang}
            hostel={staging ? showcaseHostel(hostel) : hostel}
            reviews={staging ? reviews.map(review => showcaseReview(review, currentLang)) : reviews}
            onNavigate={handleNavigate}
            getHostelRating={id => appStore.getHostelAverageRating(id)}
          />
        );
      }

      case 'booking-track': {
        const booking = appStore.getBookingByToken(viewParams?.token || '');
        if (!booking) return unavailable();
        const hostel = storeState.hostels.find(h => h.id === booking?.hostelId);
        return (
          <BookingTrackingView
            key={booking.id}
            currentLang={currentLang}
            booking={booking}
            hostel={hostel}
            onNavigate={handleNavigate}
          />
        );
      }

      case 'rentals':
        return (
          <RentalsView
            currentLang={currentLang}
            key={JSON.stringify(viewParams)}
            rentals={publicRentals()}
            onNavigate={handleNavigate}
            initialFilter={viewParams}
          />
        );

      case 'rental-detail': {
        const rental = appStore.getRentalByIdOrSlug(viewParams?.id || '');
        if (!rental || rental.status !== 'published') return unavailable();
        return (
          <RentalDetailView
            key={rental.id}
            currentLang={currentLang}
            rental={staging ? showcaseRental(rental) : rental}
            onNavigate={handleNavigate}
          />
        );
      }

      case 'rental-track': {
        const inquiry = appStore.getRentalInquiryByToken(viewParams?.token || '');
        if (!inquiry) return unavailable();
        const property = storeState.rentals.find(r => r.id === inquiry?.propertyId);
        return (
          <RentalTrackingView
            currentLang={currentLang}
            inquiry={inquiry}
            property={property}
            supportPhone={storeState.settings.emergencyHotline}
            onNavigate={handleNavigate}
          />
        );
      }

      case 'guide':
        return (
          <GuideView
            currentLang={currentLang}
            articles={appStore.getArticles().flatMap(article=>displayArticle(article)??[])}
            onNavigate={handleNavigate}
          />
        );

      case 'article-detail': {
        const slug = viewParams?.slug || 'armenia-visa-and-residency-guide-for-iranians-2026';
        const originalArticle=appStore.getArticleBySlug(slug);const article=originalArticle?displayArticle(originalArticle):undefined;
        if (!article || article.status !== 'published') return unavailable();
        const related = storeState.articles
          .filter(a => a.id !== article.id && a.category === originalArticle?.category && a.status === 'published')
          .slice(0, 2)
          .flatMap(a => displayArticle(a) ?? []);
        return (
          <ArticleDetailView
            currentLang={currentLang}
            article={article}
            residencyEnabled={residencyEnabled}
            relatedArticles={related}
            onNavigate={handleNavigate}
          />
        );
      }

      case 'translator':
        return (
          <TranslatorView
            currentLang={currentLang}
            phrases={appStore.getPhrases()}
          />
        );

      case 'admin':
        if (!can(currentUser,'platform.admin')) return unavailable();
        return <AdminPanelView currentLang={currentLang} onNavigate={handleNavigate} onLogout={handleLogout} />;

      case 'manager':
        if (!can(currentUser,'hostels.manage')) return unavailable();
        return <ManagerPanelView currentLang={currentLang} onNavigate={handleNavigate} />;

      case 'account':
        return currentUser ? (
          <TravelerAccountView
            currentLang={currentLang}
            currentUser={currentUser}
            onNavigate={handleNavigate}
          />
        ) : renderHome();

      case 'about':
      case 'contact':
      case 'rules':
      case 'privacy':
        return <StaticPages currentLang={currentLang} pageType={activeView} />;

      default: return unavailable();
    }
  };

  return (
    <div className="app-shell min-h-screen flex flex-col text-slate-900">
      <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); mainRef.current?.focus(); mainRef.current?.scrollIntoView(); }}>{utilityText(currentLang).skip}</a>
      {/* Top Header */}
      <Header
        currentLang={currentLang}
        onLanguageChange={setLanguage}
        activeView={activeView}
        onNavigate={handleNavigate}
        currentUser={currentUser}
        residencyEnabled={residencyEnabled}
        onOpenAuth={() => setShowAuthModal(true)}
        onLogout={handleLogout}
      />
      <CampaignStrip campaigns={campaigns} placement="announcement" language={currentLang} onNavigate={handleNavigate}/>


      {storeState.previewMode && <div role="status" className="px-4 py-3 bg-amber-50 text-amber-950 text-center text-sm">{({ fa: 'پیش‌نمایش: مرور و مقایسه فعال است؛ ثبت رزرو و ورود هنوز فعال نشده‌اند.', en: 'Preview: browse and compare stays. Booking and sign-in are not enabled yet.', ru: 'Предпросмотр: просмотр и сравнение доступны. Бронирование и вход пока не включены.', hy: 'Նախադիտում․ դիտումն ու համեմատությունը հասանելի են։ Ամրագրումն ու մուտքը դեռ միացված չեն։' })[currentLang]}</div>}
      {/* Main Content Area */}
      <main id="main-content" ref={mainRef} tabIndex={-1} className="flex-1 outline-none">
        <CampaignStrip campaigns={campaigns} placement={activeView==='hostel-detail'?'booking':'banner'} language={currentLang} onNavigate={handleNavigate}/>
        {startupStatus === 'error' && <div role="alert" className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-sm text-rose-900 bg-rose-50"><p>{loadingText(currentLang).failed}</p><button type="button" onClick={onStartupRetry} className="button-secondary">{loadingText(currentLang).retry}</button></div>}
        <Suspense fallback={<ContentLoading lang={currentLang} />}>
          {renderView()}
        </Suspense>
        {startupStatus === 'error' && activeView === 'home' && <TranslatorView currentLang={currentLang} phrases={appStore.getPhrases()} />}
      </main>
      <CampaignPopup campaigns={campaigns} page={activeView} language={currentLang} enabled={!showAuthModal} onNavigate={handleNavigate}/>

      {/* Global Footer */}
      {!['admin','manager','account'].includes(activeView)&&<Footer currentLang={currentLang} onNavigate={handleNavigate} />}

      {/* Auth Modal */}
      {showAuthModal && (
        <Suspense fallback={<ContentLoading lang={currentLang}/>}><AuthModal
          currentLang={currentLang}
          onClose={() => setShowAuthModal(false)}
          onSuccess={user => {
            if(activeView==='residency-applicant'||activeView==='residency-specialist'){setShowAuthModal(false);return;}
            if (user.role === 'job_provider') { handleNavigate('employer'); return; }
            if (user.role === 'tour_provider') { handleNavigate('tour-organizer'); return; }
            if (user.role === 'admin') handleNavigate('admin');
            else if (user.role === 'hostel_manager') handleNavigate('manager');
            else handleNavigate(user.serviceProviderAuthorized?'service-provider':user.rentalOwnerAuthorized?'rental-owner':'account');
          }}
        /></Suspense>
      )}
    </div>
  );
}
