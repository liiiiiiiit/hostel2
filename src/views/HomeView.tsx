import { residencyText } from '../i18n/residency';
import { servicesText } from '../i18n/services';
import { ServiceCard } from '../components/ServiceCard';
import { homeListings } from '../i18n/homeListings';
import { jobsText } from '../i18n/jobs';
import { toursText } from '../i18n/tours';
import { isPublicTour } from '../utils/tour-visibility';
import { isPublicService } from '../utils/service-workflow';
import { StayCarousel } from '../components/StayCarousel';
import { HeroCarousel } from '../components/HeroCarousel';
import type {PublicCampaign} from '../types/marketing';
import { stayExperience } from '../i18n/stayExperience';
import { StayPhoto } from '../components/StayPhoto';
import { showcaseJob, showcaseTour } from '../utils/staging-showcase';
import { stagingShowcase } from '../utils/staging-mode';
import { homeExperience } from '../i18n/homeExperience';
import { PublicPreviewNotice } from '../components/PublicPreviewNotice';
import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, BedDouble, Building2, Home, IdCard, MapPin, Search, Star, ArrowUpRight, Languages, BookOpen, BriefcaseBusiness, Compass, CalendarDays, Clock, CheckCircle2, Wallet } from 'lucide-react';
import type { AppLanguage, Hostel, RentalProperty, Article, TravelPhrase, JobPosting, Tour } from '../types';
import { getLocalized, getCityName, getAmenityLabel } from '../utils/i18n';
import { addCalendarDays, yerevanToday } from '../utils/dates';
import { calculateNights } from '../utils/pricing';
import { PlaceActions } from '../components/PlaceActions';
import { publicSiteText } from '../i18n/publicSite';
import { ContentLoading } from '../components/ContentLoading';
import { loadingText } from '../i18n/loading';

interface Props {
  campaigns?:PublicCampaign[];
  loading?: boolean;
  unavailable?: boolean;
  currentLang: AppLanguage;
  hostels: Hostel[];
  rentals: RentalProperty[];
  articles: Article[];
  jobs?: JobPosting[];
  tours?: Tour[];
  services?: import('../types').ServiceListing[];
  serviceCategories?: import('../types').ServiceCategory[];
  phrases?: TravelPhrase[];
  onNavigate: (view: string, params?: any) => void;
  getHostelRating: (hostelId: string) => { avg: number; count: number };
}

export const HomeView: React.FC<Props> = ({ currentLang, hostels, rentals, articles, jobs = [], tours = [], services = [], serviceCategories = [], onNavigate, getHostelRating, loading = false, unavailable = false,campaigns=[] }) => {
  const text = publicSiteText(currentLang);
  const ux = homeExperience(currentLang);
  const residency = residencyText(currentLang);
  const listings = homeListings[currentLang], jobCopy = jobsText[currentLang], tourCopy = toursText[currentLang];
  const staging = stagingShowcase();
  const featuredJobs = jobs.filter(job => job.status === 'open' && job.approved !== false && job.acceptingApplications !== false).slice(0,6)
    .map(job => staging ? showcaseJob(job, currentLang) : { ...job, coverImage: undefined });
  const featuredTours = tours.filter(isPublicTour).slice(0,6)
    .map(tour => staging ? showcaseTour(tour, currentLang) : { ...tour, coverImage: undefined });
  const serviceCopy=servicesText[currentLang];
  const featuredServices=services.filter(s=>isPublicService(s,serviceCategories)).sort((a,b)=>Number(b.isFeatured)-Number(a.isFeatured)||b.updatedAt.localeCompare(a.updatedAt)).slice(0,6);
  const design = stayExperience(currentLang);
  const Arrow = currentLang === 'fa' ? ArrowLeft : ArrowRight;
  const [tab, setTab] = useState<'hostels' | 'rentals'>('hostels');
  const [city, setCity] = useState('all');
  const [checkIn, setCheckIn] = useState(yerevanToday);
  const [checkOut, setCheckOut] = useState(() => addCalendarDays(yerevanToday(), 2));
  const [guests, setGuests] = useState(1);
  const [error, setError] = useState('');
  const cities = [...new Set((tab === 'hostels' ? hostels : rentals).map(stay => stay.city))];
  const featuredHostels = [...hostels].sort((a,b) => Number(Boolean(a.sampleContent))-Number(Boolean(b.sampleContent))).slice(0,6);
  const openHostel = (id: string) => onNavigate('hostel-detail',{id,city,checkIn,checkOut,guests});
  const shortcuts = [
    { view:'hostels', label:text.hostels, hint:ux.hostelHint, Icon:BedDouble },
    { view:'rentals', label:text.rentals, hint:ux.rentalHint, Icon:Home },
    { view:'jobs', label:jobCopy.jobs, hint:listings.jobHint, Icon:BriefcaseBusiness },
    { view:'tours', label:tourCopy.nav, hint:listings.tourHint, Icon:Compass },
    { view:'services', label:serviceCopy.nav, hint:serviceCopy.hint, Icon:Building2 },
    { view:'guide', label:text.guide, hint:ux.guideHint, Icon:BookOpen },
    { view:'translator', label:text.translator, hint:ux.translatorHint, Icon:Languages },
    { view:'residency', label:residency('nav'), hint:residency('title'), Icon:IdCard },
  ];
  const format = (amount: number) => amount.toLocaleString(currentLang === 'fa' ? 'fa-IR' : currentLang);
  const quickDate = (offset: number) => { const start = addCalendarDays(yerevanToday(), offset); setCheckIn(start); setCheckOut(addCalendarDays(start,2)); setError(''); };
  const search = (event: React.FormEvent) => {
    event.preventDefault();
    if (tab === 'hostels' && calculateNights(checkIn, checkOut) < 1) { setError(text.datesError); return; }
    setError(''); onNavigate(tab, tab === 'hostels' ? { city, checkIn, checkOut, guests } : { city });
  };
  const sectionHeading = (eyebrow: string, title: string, description: string, action: string, view: string, headingId?: string) => <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
    <div><p className="mb-2 text-xs font-semibold tracking-[0.13em] text-[#8e7044]">{eyebrow}</p><h2 id={headingId} className="text-2xl font-bold tracking-tight text-[#142f2a] sm:text-3xl">{title}</h2><p className="mt-2 max-w-xl text-sm leading-7 text-slate-500">{description}</p></div>
    <button type="button" onClick={() => onNavigate(view)} className="flex min-h-10 shrink-0 items-center gap-2 self-start text-sm font-semibold text-[#142f2a] hover:text-[#89703d] sm:self-auto">{action}<Arrow className="size-4" /></button>
  </div>;
  return <div className="home-experience pb-3">
    <section className="discovery-hero">
      <div className="discovery-hero-inner">
        <div className="discovery-visual"><HeroCarousel language={currentLang} onNavigate={onNavigate} campaigns={campaigns} /></div>

    <div className="discovery-search">
      <div className="search-panel bg-white p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex w-full min-w-0 rounded-xl bg-[#f1f4f0] p-1 sm:w-auto" role="group" aria-label={text.search}>
            {(['hostels','rentals'] as const).map(value => { const Icon = value === 'hostels' ? BedDouble : Home; return <button type="button" key={value} aria-pressed={tab === value} onClick={() => { setTab(value); setCity('all'); setError(''); }} className={`flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-2 sm:px-3 text-sm font-semibold transition-colors sm:px-5 ${tab === value ? 'bg-[#142f2a] text-white shadow-sm' : 'text-slate-500 hover:text-[#142f2a]'}`}><Icon className="hidden size-4 shrink-0 min-[380px]:block" /><span className="min-w-0 break-words">{text[value]}</span></button>; })}
          </div>
          {tab === 'hostels' && <div className="flex items-center gap-2 text-xs text-slate-500"><span className="hidden sm:inline">{text.quickDates}</span><button type="button" onClick={() => quickDate(0)} className="rounded-lg px-2 py-2 font-medium hover:bg-slate-50 hover:text-[#142f2a]">{text.tonight}</button><span className="text-slate-200">/</span><button type="button" onClick={() => quickDate(1)} className="rounded-lg px-2 py-2 font-medium hover:bg-slate-50 hover:text-[#142f2a]">{text.tomorrow}</button></div>}
        </div>
        <form aria-label={text.search} onSubmit={search} className="home-search-form" data-search-kind={tab}>
          <label htmlFor="home-destination" className="home-search-destination min-w-0 text-xs font-medium text-slate-500">{text.destination}<select id="home-destination" value={city} onChange={event => setCity(event.target.value)} className="search-input mt-2 min-h-12 w-full rounded-xl border border-[#142f2a]/12 bg-[#f8faf7] px-3 text-sm font-semibold text-[#142f2a]"><option value="all">{text.allCities}</option>{cities.map(value => <option key={value} value={value}>{getCityName(value,currentLang)}</option>)}</select></label>
          {tab === 'hostels' && <>
            <label htmlFor="home-checkin" className="date-field-label min-w-0 text-xs font-medium text-slate-500">{text.checkIn}<input id="home-checkin" type="date" required min={yerevanToday()} max={addCalendarDays(yerevanToday(),88)} value={checkIn} onChange={event => { setCheckIn(event.target.value); if (event.target.value && event.target.value >= checkOut) setCheckOut(addCalendarDays(event.target.value,1)); }} className="search-input mt-2 min-h-12 w-full min-w-0 rounded-xl border border-[#142f2a]/12 bg-[#f8faf7] px-3 text-sm font-semibold text-[#142f2a]" /></label>
            <label htmlFor="home-checkout" className="date-field-label min-w-0 text-xs font-medium text-slate-500">{text.checkOut}<input id="home-checkout" type="date" required min={addCalendarDays(checkIn || yerevanToday(),1)} max={addCalendarDays(yerevanToday(),89)} value={checkOut} onChange={event => setCheckOut(event.target.value)} className="search-input mt-2 min-h-12 w-full min-w-0 rounded-xl border border-[#142f2a]/12 bg-[#f8faf7] px-3 text-sm font-semibold text-[#142f2a]" /></label>
            <label htmlFor="home-guests" className="text-xs font-medium text-slate-500">{text.guests}<select id="home-guests" value={guests} onChange={event => setGuests(Number(event.target.value))} className="search-input mt-2 min-h-12 w-full rounded-xl border border-[#142f2a]/12 bg-[#f8faf7] px-3 text-sm font-semibold text-[#142f2a]">{[1,2,3,4,5,6].map(value => <option key={value} value={value}>{format(value)}</option>)}</select></label>
          </>}
          <button type="submit" className="button-primary search-submit col-span-1 min-w-0"><Search className="size-4" />{tab === 'hostels' ? ux.searchHostels : ux.searchRentals}</button>
          {error && <p role="alert" className="col-span-full text-sm text-rose-700">{error}</p>}
        </form>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <button type="button" className="min-h-11 text-start font-medium underline underline-offset-4" onClick={() => onNavigate(tab,{city})}>{ux.flexible}</button>
          {tab === 'hostels' && calculateNights(checkIn,checkOut)>0 && <span>{format(calculateNights(checkIn,checkOut))} {ux.nights} · {format(guests)} {text.guest}</span>}
        </div>
      </div>
    </div>
      </div>
    </section>

    <div className="mx-auto max-w-7xl space-y-12 px-4 pt-6 sm:space-y-20 sm:px-6 sm:pt-8 lg:px-8">
      <div className="stay-benefits">
        <span><Wallet size={18}/>{design.pay}</span><span><Languages size={18}/>{design.languages}</span><button type="button" onClick={() => onNavigate('saved')}><CheckCircle2 size={18}/>{design.compare}<Arrow size={15}/></button>
      </div>
      <section className="featured-stays">
        {sectionHeading(text.hostelEyebrow,text.hostelTitle,text.hostelDesc,text.allHostels,'hostels')}

        <div className="home-room-shortcuts" role="group" aria-label={design.rooms}>
          {([{ type: 'all', label: design.all }, { type: 'private', label: design.private }, { type: 'dorm_female', label: design.female }, { type: 'dorm_mixed', label: design.shared }]).map(({ type, label }) => <button key={type} type="button" className="stay-category" onClick={() => onNavigate('hostels', { type, city, checkIn, checkOut, guests })}><BedDouble size={16} aria-hidden="true" />{label}<Arrow size={14} aria-hidden="true" /></button>)}
        </div>
        {loading ? <ContentLoading lang={currentLang} listings /> : unavailable ? <p className="py-8 text-sm text-slate-500">{loadingText(currentLang).unavailable}</p> :
        <StayCarousel lang={currentLang} label={text.hostels}>
          {featuredHostels.map(hostel => { const rating = getHostelRating(hostel.id); return <article key={hostel.id} className="stay-card group min-w-0 snap-start overflow-hidden rounded-[1.4rem] border border-[#142f2a]/10 bg-white transition-shadow hover:shadow-[0_12px_40px_-20px_rgba(20,47,42,0.25)]">
            <button type="button" onClick={() => openHostel(hostel.id)} className="relative block w-full text-start" aria-label={getLocalized(hostel.name,currentLang)}><StayPhoto src={hostel.photos[0]} alt={getLocalized(hostel.name,currentLang)} className="aspect-[4/3]" /><span className="absolute bottom-4 start-4 rounded-lg bg-white/95 px-3 py-1.5 text-xs font-medium text-[#142f2a]">{hostel.district}</span>{rating.count > 0 && <span className="absolute end-4 top-4 flex items-center gap-1.5 rounded-lg bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-[#142f2a]"><Star className="size-3.5 fill-[#d6a65c] text-[#d6a65c]" />{rating.avg} <span className="font-normal text-slate-500">({rating.count})</span></span>}</button>
            <div className="stay-card-content p-5"><p className="mb-2 flex items-center gap-1.5 text-xs text-slate-500"><MapPin className="size-3.5" />{getCityName(hostel.city,currentLang)}</p><h3 className="text-lg font-semibold leading-7 text-[#142f2a]"><button type="button" onClick={() => openHostel(hostel.id)} className="text-start hover:underline">{getLocalized(hostel.name,currentLang)}</button></h3><ul className="stay-card-amenities">{(['wifi', 'lockers', 'kitchen'] as const).filter(key => hostel.amenities[key]).map(key => <li key={key}><CheckCircle2 size={13} aria-hidden="true" />{getAmenityLabel(key, currentLang)}</li>)}</ul>{hostel.publicPreview ? <PublicPreviewNotice lang={currentLang}/> : <div className="mt-4 flex items-end justify-between gap-2 border-t border-slate-100 pt-4"><div><p className="text-xs text-slate-500">{text.from}</p><p className="mt-1 text-lg font-bold text-[#142f2a]"><span className="ltr-isolate">{format(hostel.minPricePerNightAMD)} AMD</span><span className="ms-2 text-xs font-normal text-slate-500">{text.perNight}</span></p></div><ArrowUpRight className="mb-1 size-5 text-[#8c9f90]" /></div>}<PlaceActions kind="hostel" id={hostel.id} /><button type="button" onClick={() => openHostel(hostel.id)} className="button-primary stay-card-action mt-2 w-full">{hostel.publicPreview ? ux.information : text.details}</button></div>
          </article>; })}
        </StayCarousel>}
        {!loading && !unavailable && !hostels.length && <p className="py-10 text-sm text-slate-500">{text.noStays}</p>}
      </section>

      <section aria-labelledby="home-services-heading">
        {sectionHeading(serviceCopy.preview,serviceCopy.previewTitle,serviceCopy.intro,serviceCopy.all,'services','home-services-heading')}
        {loading ? <ContentLoading lang={currentLang} /> : unavailable ? <p role="status" className="surface p-5">{serviceCopy.offline}</p> : !featuredServices.length ? <p className="surface p-5">{serviceCopy.empty}</p> :
          <StayCarousel lang={currentLang} label={serviceCopy.nav}>{featuredServices.map(service=><ServiceCard key={service.id} service={service} category={serviceCategories.find(c=>c.id===service.categoryId)} language={currentLang} onNavigate={onNavigate}/>)}</StayCarousel>}
      </section>

      {rentals.length > 0 && <section>
        {sectionHeading(text.rentalEyebrow,text.rentalTitle,text.rentalDesc,text.allRentals,'rentals')}
        <StayCarousel lang={currentLang} label={text.rentals}>{rentals.map(rental => <article key={rental.id} className="group flex flex-col overflow-hidden rounded-[1.4rem] border border-[#142f2a]/10 bg-white">
          <button type="button" onClick={() => onNavigate('rental-detail',{id:rental.id})} aria-label={getLocalized(rental.title,currentLang)} className="block aspect-[4/3] overflow-hidden"><StayPhoto src={rental.photos[0]} alt={getLocalized(rental.title,currentLang)} className="h-full" /></button>
          <div className="flex flex-1 flex-col p-5"><p className="mb-2 flex items-center gap-1.5 text-xs text-slate-500"><MapPin className="size-3.5" />{rental.neighborhood}</p><h3 className="text-lg font-semibold leading-7 text-[#142f2a]">{getLocalized(rental.title,currentLang)}</h3><p className="mt-3 text-sm text-slate-500"><span className="ltr-isolate">{rental.areaSqm} m²</span></p><div className="mt-auto pt-4">{rental.publicPreview ? <PublicPreviewNotice lang={currentLang}/> : <p className="text-lg font-bold text-[#142f2a]"><span className="ltr-isolate">{format(rental.pricePerNightAMD ?? rental.pricePerMonthAMD ?? 0)} AMD</span><span className="ms-2 text-xs font-normal text-slate-500">{rental.pricePerNightAMD ? text.perNight : text.perMonth}</span></p>}<PlaceActions kind="rental" id={rental.id} /><button type="button" onClick={() => onNavigate('rental-detail',{id:rental.id})} className="mt-1 flex min-h-10 items-center gap-2 text-sm font-semibold text-[#142f2a] hover:underline">{text.propertyDetails}<Arrow className="size-4" /></button></div></div>
        </article>)}</StayCarousel>
      </section>}

      <section aria-labelledby="home-jobs-title">
        {sectionHeading(jobCopy.jobs,listings.jobTitle,listings.jobIntro,listings.allJobs,'jobs','home-jobs-title')}
        {loading ? <ContentLoading lang={currentLang} listings /> : unavailable ? <p className="py-5 text-sm text-slate-500">{loadingText(currentLang).unavailable}</p> :
          !featuredJobs.length ? <p className="surface p-5 text-sm text-slate-500">{jobCopy.empty}</p> :
          <StayCarousel lang={currentLang} label={jobCopy.jobs}>{featuredJobs.map(job => <article key={job.id} className="surface flex h-full min-w-0 flex-col gap-4 p-5 [overflow-wrap:anywhere]">
            {job.coverImage && <StayPhoto src={job.coverImage} alt="" className="aspect-[16/9] rounded-xl" />}
            <div className="flex items-start gap-3"><BriefcaseBusiness className="mt-1 size-6 shrink-0 text-[#567963]" aria-hidden="true"/><div className="min-w-0"><h3 className="text-lg font-semibold" dir="auto"><button type="button" className="text-start hover:underline" onClick={() => onNavigate('jobs',{jobId:job.id})}>{job.title}</button></h3><p className="mt-1 text-sm text-slate-500" dir="auto">{job.company}</p></div></div>
            <p className="flex gap-2 text-sm text-slate-500"><MapPin className="size-4 shrink-0" aria-hidden="true"/><bdi>{job.location}</bdi></p>
            <p className="text-sm" dir="auto">{job.schedule}</p>
            <div className="mt-auto border-t border-slate-100 pt-4"><p className="font-semibold">{job.salary === null ? jobCopy.negotiable : <><span className="ltr-isolate">{format(job.salary)} AMD</span> / {jobCopy[job.period]}</>}</p>
              <button type="button" className="mt-3 flex min-h-11 items-center gap-2 text-start text-sm font-semibold hover:underline" onClick={() => onNavigate('jobs',{jobId:job.id})}>{listings.jobDetails}<Arrow className="size-4 shrink-0" aria-hidden="true"/></button></div>
          </article>)}</StayCarousel>}
      </section>

      <section aria-labelledby="home-tours-title">
        {sectionHeading(tourCopy.nav,listings.tourTitle,listings.tourIntro,listings.allTours,'tours','home-tours-title')}
        {loading ? <ContentLoading lang={currentLang} listings /> : unavailable ? <p className="py-5 text-sm text-slate-500">{loadingText(currentLang).unavailable}</p> :
          !featuredTours.length ? <p className="surface p-5 text-sm text-slate-500">{tourCopy.empty}</p> :
          <StayCarousel lang={currentLang} label={tourCopy.nav}>{featuredTours.map(tour => <article key={tour.id} className="surface flex h-full min-w-0 flex-col gap-4 p-5 [overflow-wrap:anywhere]">
            {tour.coverImage && <StayPhoto src={tour.coverImage} alt="" className="aspect-[16/9] rounded-xl" />}
            <div className="flex items-start gap-3"><Compass className="mt-1 size-6 shrink-0 text-[#567963]" aria-hidden="true"/><div className="min-w-0"><h3 className="text-lg font-semibold" dir="auto"><button type="button" className="text-start hover:underline" onClick={() => onNavigate('tours',{tourId:tour.id})}>{tour.title}</button></h3><p className="mt-1 text-sm text-slate-500" dir="auto">{tour.organizer}</p></div></div>
            <p className="flex gap-2 text-sm text-slate-500"><MapPin className="size-4 shrink-0" aria-hidden="true"/><bdi>{tour.destination}</bdi></p>
            <p className="flex gap-2 text-sm"><CalendarDays className="size-4 shrink-0" aria-hidden="true"/><bdi>{tour.schedule}</bdi></p>
            <p className="flex gap-2 text-sm"><Clock className="size-4 shrink-0" aria-hidden="true"/><bdi>{tour.duration}</bdi></p>
            <div className="mt-auto border-t border-slate-100 pt-4"><p className="text-xs text-slate-500">{tourCopy.price}</p><p className="mt-1 font-semibold">{tour.price === null ? tourCopy.ask : <span className="ltr-isolate">{format(tour.price)} AMD</span>}</p>
              <button type="button" className="mt-3 flex min-h-11 items-center gap-2 text-start text-sm font-semibold hover:underline" onClick={() => onNavigate('tours',{tourId:tour.id})}>{listings.tourDetails}<Arrow className="size-4 shrink-0" aria-hidden="true"/></button></div>
          </article>)}</StayCarousel>}
      </section>

      {articles.length > 0 && <section>
        {sectionHeading(text.journalEyebrow,text.journalTitle,ux.guideIntro,text.allArticles,'guide')}
        <div className="grid gap-6 md:grid-cols-3">{articles.slice(0,3).map(article => <article key={article.id} className="group"><button type="button" className="block w-full overflow-hidden rounded-2xl text-start" onClick={() => onNavigate('article-detail',{slug:article.slug})} aria-label={article.title}><StayPhoto src={article.featuredImage} alt="" className="aspect-[4/2.5]" /></button><p className="mt-4 text-xs font-semibold text-[#8e7044]">{article.category}</p><h3 className="mt-2 text-base font-semibold leading-7 text-[#142f2a]"><button type="button" className="text-start hover:underline" onClick={() => onNavigate('article-detail',{slug:article.slug})}>{article.title}</button></h3><button type="button" onClick={() => onNavigate('article-detail',{slug:article.slug})} className="mt-3 flex min-h-9 items-center gap-2 text-sm text-slate-500 hover:text-[#142f2a]">{text.readArticle}<Arrow className="size-3.5" /></button></article>)}</div>
      </section>}

      <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-8">
        <h2 className="mb-6 text-xl font-bold text-[#142f2a]">{ux.howTitle}</h2>
        <ol className="grid gap-6 md:grid-cols-3">{ux.steps.map(([number,title,description]) => <li key={number} className="flex min-w-0 gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#edf3ee] font-bold text-[#315c43]">{number}</span><div><h3 className="font-semibold">{title}</h3><p className="mt-2 text-sm leading-7 text-slate-500">{description}</p></div></li>)}</ol>
        {hostels.some(stay=>stay.publicPreview) && <p className="mt-6 flex items-start gap-2 border-t border-slate-100 pt-5 text-sm leading-7 text-slate-600"><CheckCircle2 className="mt-1 size-5 shrink-0"/>{ux.preview}</p>}
      </section>
      <section className="flex flex-col items-start justify-between gap-6 rounded-[1.5rem] border border-[#142f2a]/10 bg-[#eaf0e7] p-6 sm:flex-row sm:items-center sm:p-9">
        <div className="flex min-w-0 flex-1 items-center gap-5"><span className="hidden size-14 shrink-0 items-center justify-center rounded-2xl bg-white text-[#467452] sm:flex"><Languages className="size-7" strokeWidth={1.4} /></span><div className="min-w-0"><h2 className="text-xl font-semibold text-[#142f2a]">{text.translatorTitle}</h2><p className="mt-2 text-sm leading-7 text-[#5f7566]">{text.translatorDesc}</p></div></div><button type="button" onClick={() => onNavigate('translator')} className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-[#142f2a]/20 px-5 text-sm font-semibold text-[#142f2a] transition-colors hover:bg-[#142f2a] hover:text-white">{text.translatorAction}<Arrow className="size-4" /></button>
      </section>

      <section aria-labelledby="home-shortcuts-title">
        <h2 id="home-shortcuts-title" className="mb-4 text-lg font-bold text-[#142f2a]">{ux.shortcuts}</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{shortcuts.map(({view,label,hint,Icon}) => <button key={view} type="button" onClick={() => onNavigate(view)} className="group flex min-w-0 flex-col items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-start transition-colors hover:border-[#72957b] hover:bg-[#edf3ee] sm:p-5"><Icon className="size-6 text-[#567963]"/><span className="min-w-0 max-w-full break-words [overflow-wrap:anywhere] font-semibold text-[#142f2a]">{label}</span><span className="min-w-0 max-w-full break-words [overflow-wrap:anywhere] text-xs leading-6 text-slate-500">{hint}</span></button>)}</div>
      </section>

      <section className="surface grid items-center gap-5 rounded-[1.5rem] border border-[#567963]/35 p-5 sm:p-8 md:grid-cols-[minmax(0,1fr)_auto]" aria-labelledby="home-residency-title">
        <div className="flex min-w-0 items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-[#567963]/35 text-[#567963] dark:text-[#a9c9b1]">
            <IdCard className="size-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="home-residency-title" className="text-xl font-bold">{residency('nav')}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600">{residency('overviewIntro')}</p>
          </div>
        </div>
        <button type="button" onClick={() => onNavigate('residency')} className="button-primary w-fit">
          {residency('explore')}<Arrow className="size-4 shrink-0" aria-hidden="true" />
        </button>
      </section>
    </div>
  </div>;
};
