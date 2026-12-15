import {can} from '../utils/authorization';
import { providerWords } from '../components/ProviderAccounts';
import { ReferenceTracker } from '../components/ReferenceTracker';
import { AdminTourBookings, TourBookingForm } from '../components/TourBookings';
import React, { useState, useSyncExternalStore, useEffect } from 'react';
import { CalendarDays, Clock, Compass, MapPin } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { toursText } from '../i18n/tours';
import { appStore } from '../services/store';
import type { Tour } from '../types';
import { createRequestId } from '../utils/request-id';
import { tourStatusLabel } from '../utils/tour-status';
import { isPublicTour } from '../utils/tour-visibility';
import { StayPhoto } from '../components/StayPhoto';
import { showcaseTour } from '../utils/staging-showcase';
import { stagingShowcase } from '../utils/staging-mode';

type Draft = Omit<Tour, 'owned'>;
const limits = { title: 140, organizer: 140, destination: 200, departure: 200, schedule: 200, duration: 100, contact: 250 } as const;
const fields = Object.keys(limits) as (keyof typeof limits)[];
const newTour = (): Draft => ({
  id: createRequestId(), version: 0, title: '', organizer: '', destination: '', departure: '', schedule: '',
  duration: '', description: '', contact: '', price: null, published: true, hidden: false,
});

export function ToursView({ mode, tourId }: {
  tourId?: string;
  mode: 'public' | 'organizer' | 'admin';
}) {
  const { currentLang } = useLanguage();
  const t = toursText[currentLang], p = providerWords[currentLang];
  const state = useSyncExternalStore(appStore.subscribe, appStore.getState);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const admin = mode === 'admin' && state.currentUser?.role === 'admin';
  const managing = mode !== 'public';
  const showPhotos = !managing && stagingShowcase();
  const tours = (state.tours ?? []).filter(tour => admin || (managing ? tour.owned : isPublicTour(tour)))
    .map(tour => showPhotos ? showcaseTour(tour, currentLang) : { ...tour, coverImage: undefined });
  function edit(tour?: Tour) {
    setMessage('');
    setDraft(tour ? { ...tour } : newTour());
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft || busy) return;
    setBusy(true);
    try {
      const result = await appStore.action('saveTour', [draft]);
      setMessage(result.success ? t.saved : result.error ?? '');
      if (result.success) setDraft(null);
    } finally { setBusy(false); }
  }
  async function remove(tour: Tour) {
    if (busy || !window.confirm(t.confirm + '\n' + tour.title)) return;
    setBusy(true);
    try {
      const result = await appStore.action('deleteTour', [tour.id, tour.version]);
      setMessage(result.success ? t.deleted : result.error ?? '');
    } finally { setBusy(false); }
  }
  const selectedListingAvailable = tours.some(item => item.id === tourId);
  useEffect(() => {
    if (mode !== 'public' || !selectedListingAvailable || !tourId) return;
    document.getElementById('tour-' + tourId)?.scrollIntoView({block:'start'});
  }, [mode, tourId, selectedListingAvailable]);
  const authorized = can(state.currentUser,'tours.manage');
  if(managing&&!authorized)return <section className="page-shell py-8"><p role="status">{p.menuLogin}</p></section>;
  const Heading = admin ? 'h2' : 'h1';
  return <section className={admin ? 'space-y-5' : 'page-shell py-8 space-y-5'}>
    <header className="flex flex-wrap items-center justify-between gap-3">
      <Heading className="text-2xl font-bold">{admin ? t.manage : managing ? t.panel : t.tours}</Heading>
      {managing && state.currentUser && !draft && <button className="button-primary" disabled={busy} onClick={() => edit()}>{t.add}</button>}
    </header>
    {!managing && <ReferenceTracker kind="tour" />}
    {managing && !draft && <AdminTourBookings bookings={state.tourBookings ?? []} />}
    {message && <p role="status">{message}</p>}
    {managing && draft ? <form className="surface space-y-5 p-5" onSubmit={save}>
        <h3 className="text-xl font-semibold">{draft.version ? t.edit : t.add}</h3>
        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
          {fields.map(key => <label key={key}>{t[key]}
            <input className="field mt-1 w-full" required maxLength={limits[key]} value={draft[key]} onChange={e => setDraft({...draft,[key]:e.target.value})}/>
          </label>)}
          <label>{t.price}<input className="field mt-1 w-full" type="number" min="0" max="1000000000" step="1" value={draft.price ?? ''} onChange={e => setDraft({...draft,price:e.target.value ? Number(e.target.value) : null})}/><small>{t.optional}</small></label>
          <label className="sm:col-span-2">{t.description}
            <textarea className="field mt-1 w-full" required rows={5} maxLength={4000} value={draft.description} onChange={e => setDraft({...draft,description:e.target.value})}/>
          </label>
          <label>{p.capacity}<input type="number" required min={1} max={100000} className="field w-full" value={draft.capacity??100000} onChange={e=>setDraft({...draft,capacity:Number(e.target.value)})}/></label>
          {admin&&<label><input type="checkbox" checked={draft.approved!==false} onChange={e=>setDraft({...draft,approved:e.target.checked})}/> {p.approved}</label>}
          <label><input type="checkbox" checked={draft.published} onChange={e => setDraft({...draft,published:e.target.checked})}/> {t.publish}</label>
          {admin && <label><input type="checkbox" checked={draft.hidden} onChange={e => setDraft({...draft,hidden:e.target.checked})}/> {t.hide}</label>}
        </fieldset>
        <div className="flex flex-wrap gap-3"><button disabled={busy} className="button-primary">{t.save}</button><button type="button" disabled={busy} className="button-secondary" onClick={() => setDraft(null)}>{t.cancel}</button></div>
      </form> : <div className="grid gap-4 md:grid-cols-2">
        {!tours.length && <p className="surface p-5">{managing ? t.none : t.empty}</p>}
        {tours.map(tour => <article key={tour.id} id={"tour-" + tour.id} className="scroll-mt-28 surface min-w-0 space-y-4 p-5 [overflow-wrap:anywhere]">
          {tour.coverImage && <StayPhoto src={tour.coverImage} alt="" className="aspect-[16/9] rounded-xl" />}
          <header className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl font-bold" dir="auto">{tour.title}</h3>{managing&&tour.moderationFeedback&&<p dir="auto">{tour.moderationFeedback}</p>}
            {managing && <span className="status-pill">{tourStatusLabel(tour, currentLang)}</span>}
          </header>
          <p dir="auto">{tour.organizer}</p>
          <dl className="grid gap-3 sm:grid-cols-2">
            {([{key:'destination',Icon:Compass},{key:'departure',Icon:MapPin},{key:'schedule',Icon:CalendarDays},{key:'duration',Icon:Clock}] as const).map(({key,Icon}) =>
              <div key={key}><dt className="flex items-center gap-2 text-sm"><Icon size={15}/>{t[key]}</dt><dd dir="auto">{tour[key]}</dd></div>)}
          </dl>
          <p dir="auto" className="whitespace-pre-line">{tour.description}</p>
          <p>{t.price} · <strong>{tour.price === null ? t.ask : tour.price.toLocaleString(currentLang)}</strong></p>
          {tour.contact && <p>{t.contact} · <bdi>{tour.contact}</bdi></p>}
          {!managing && <TourBookingForm tour={tour} />}
          {managing && tour.hidden && tour.moderationStatus && <p>{t.hidden}</p>}
          {managing && <div className="flex flex-wrap gap-3"><button disabled={busy} className="button-secondary" onClick={() => edit(tour)}>{t.edit}</button>
            {<button disabled={busy} className="button-secondary" onClick={() => void remove(tour)}>{t.remove}</button>}</div>}
        </article>)}
      </div>}
  </section>;
}
