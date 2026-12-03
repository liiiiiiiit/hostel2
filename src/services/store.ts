import {OFFLINE_PHRASES} from '../content/phrasebook';
import { calculateNights } from '../utils/pricing';
import type { Store as DomainStore } from '../../server/domain';
import type { ActionResult, ClientState, Hostel } from '../types';

const emptyState: ClientState = { users: [], currentUser: null, hostels: [], rentals: [], coupons: [], bookings: [], rentalInquiries: [], reviews: [], articles: [], phrases: OFFLINE_PHRASES, auditLogs: [], capacities: [], availability: [], demoMode: false, settings: { emergencyHotline: '', telegramSupport: '', supportWorkingHoursFa: '', immediateTimeoutMinutes: 30 } };
export class ApiStore {
  private state = structuredClone(emptyState);
  private listeners = new Set<() => void>();
  private bookingToken = '';
  private inquiryToken = '';
  private revision = 0;
  private trackingRevision = 0;
  private pendingActions = 0;
  private adminMode:'shell'|'legacy'=typeof location!=='undefined'&&location.hash.startsWith('#/admin')?'shell':'legacy';
  getAdminMode=()=>this.adminMode;
  async setAdminMode(mode:'shell'|'legacy'){if(this.adminMode===mode)return;const previous=this.adminMode;this.adminMode=mode;try{await this.refresh();}catch(e){if(this.adminMode===mode)this.adminMode=previous;throw e;}}
  private actionQueue: Promise<unknown> = Promise.resolve();
  private headers() { return { 'Content-Type': 'application/json', 'X-Requested-With': 'YerevanHub', 'X-Admin-Workspace':this.adminMode, 'X-App-Language': document.documentElement.lang || 'fa', 'X-Booking-Token': this.bookingToken, 'X-Inquiry-Token': this.inquiryToken }; }
  private apply(state: ClientState) { this.state = state; for (const listener of this.listeners) listener(); }
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  getState = () => this.state;
  getCurrentUser = () => this.state.currentUser;
  getHostels = () => this.state.hostels.filter(h => h.isPublished);
  getAllHostelsForAdmin = () => this.state.hostels;
  getHostelByIdOrSlug = (id: string) => this.state.hostels.find(h => h.id === id || h.slug === id);
  getRentals = (drafts = false) => this.state.rentals.filter(r => drafts || r.status === 'published');
  getRentalByIdOrSlug = (id: string) => this.state.rentals.find(r => r.id === id || r.slug === id);
  getArticles = (drafts = false) => this.state.articles.filter(a => drafts || a.status === 'published');
  getArticleBySlug = (id: string) => this.state.articles.find(a => a.id === id || a.slug === id);
  getPhrases = (category?: string) => this.state.phrases.filter(p => !category || category === 'all' || p.category === category);
  getBookingByToken = (token: string) => this.state.bookings.find(b => b.privateToken === token);
  getRentalInquiryByToken = (token: string) => this.state.rentalInquiries.find(i => i.privateToken === token);
  getHostelAverageRating = (id: string) => { const reviews = this.state.reviews.filter(r => r.hostelId === id && r.status === 'approved'); return { avg: reviews.length ? Math.round(reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length * 10) / 10 : 0, count: reviews.length }; };
  async refresh() {
    // A refresh sent before a session or write finishes can contain older state.
    // Wait for queued writes; enqueueing another write invalidates in-flight reads.
    while (this.pendingActions) await this.actionQueue;
    const revision = ++this.revision;
    const response = await fetch('/api/app', { headers: this.headers(), credentials: 'same-origin', signal:AbortSignal.timeout(15000) });
    const data = await response.json();
    if (!response.ok || !data.state) throw new Error(data.error || 'ارتباط با سرور برقرار نشد.');
    if (revision === this.revision) this.apply(data.state);
  }
  async track(bookingToken = '', inquiryToken = '') {
    if (bookingToken !== this.bookingToken || inquiryToken !== this.inquiryToken) this.trackingRevision++;
    this.bookingToken = bookingToken; this.inquiryToken = inquiryToken;
    await this.refresh();
  }
  action(action: string, args: unknown[]): Promise<ActionResult> {
    ++this.revision;
    this.pendingActions++;
    const trackingRevision = this.trackingRevision;
    const adminMode=action==='login'?'shell':this.adminMode;
    const run = async (): Promise<ActionResult> => {
      try {
        const response = await fetch('/api/app', { method: 'POST', credentials: 'same-origin', signal:AbortSignal.timeout(15000), headers: {...this.headers(),'X-Admin-Workspace':adminMode}, body: JSON.stringify({ action, args }) });
        const data = await response.json();
        if(action==='login'&&data.success&&data.state?.currentUser?.role==='admin')this.adminMode='shell';
        if (data.state && trackingRevision === this.trackingRevision) this.apply(data.state);
        if (!response.ok) return { success: false, error: data.error || 'درخواست انجام نشد.' };
        return data;
      } catch { return { success: false, error: 'ارتباط با سرور برقرار نشد. دوباره تلاش کنید.' }; }
      finally { this.pendingActions--; }
    };
    const task = this.actionQueue.then(run, run);
    this.actionQueue = task.catch(() => {});
    return task;
  }
  remainingCapacity(hostel: Hostel, roomId: string, checkIn: string, checkOut: string) {
    if (hostel.publicPreview) return 0;
    const days = this.state.availability.filter(day => day.hostelId === hostel.id && day.roomTypeId === roomId && day.date >= checkIn && day.date < checkOut);
    return days.length && days.length === calculateNights(checkIn, checkOut) ? Math.min(...days.map(day => day.available)) : 0;
  }
  login = (...args: Parameters<DomainStore['login']>) => this.action('login', args);
  logout = (...args: Parameters<DomainStore['logout']>) => this.action('logout', args);
  registerTraveler = (...args: Parameters<DomainStore['registerTraveler']>) => this.action('registerTraveler', args);
  createBooking = (...args: Parameters<DomainStore['createBooking']>) => this.action('createBooking', args);
  updateBookingStatus = (...args: Parameters<DomainStore['updateBookingStatus']>) => this.action('updateBookingStatus', args);
  cancelBookingByGuest = (...args: Parameters<DomainStore['cancelBookingByGuest']>) => this.action('cancelBookingByGuest', args);
  reportEntranceIssue = (...args: Parameters<DomainStore['reportEntranceIssue']>) => this.action('reportEntranceIssue', args);
  submitReview = (...args: Parameters<DomainStore['submitReview']>) => this.action('submitReview', args);
  createRentalInquiry = (...args: Parameters<DomainStore['createRentalInquiry']>) => this.action('createRentalInquiry', args);
  setCapacity = (...args: Parameters<DomainStore['setCapacity']>) => this.action('setCapacity', args);
  setVerification = (...args: Parameters<DomainStore['setVerification']>) => this.action('setVerification', args);
  saveHostel = (input: Parameters<DomainStore['saveHostel']>[0], expectedUpdatedAt?: string) => this.action('saveHostel', expectedUpdatedAt === undefined ? [input] : [input, expectedUpdatedAt]);
  saveRental = (input: Parameters<DomainStore['saveRental']>[0], expectedUpdatedAt?: string) => this.action('saveRental', expectedUpdatedAt === undefined ? [input] : [input, expectedUpdatedAt]);
  setHostelStatus = (...args: Parameters<DomainStore['setHostelStatus']>) => this.action('setHostelStatus', args);
  setRentalStatus = (...args: Parameters<DomainStore['setRentalStatus']>) => this.action('setRentalStatus', args);
  toggleHostelPublished = (...args: Parameters<DomainStore['toggleHostelPublished']>) => this.action('toggleHostelPublished', args);
  toggleRentalAvailability = (...args: Parameters<DomainStore['toggleRentalAvailability']>) => this.action('toggleRentalAvailability', args);
  createHostelManager = (...args: Parameters<DomainStore['createHostelManager']>) => this.action('createHostelManager', args);
  toggleManagerActive = (...args: Parameters<DomainStore['toggleManagerActive']>) => this.action('toggleManagerActive', args);
  addCoupon = (...args: Parameters<DomainStore['addCoupon']>) => this.action('addCoupon', args);
  editCoupon = (...args: Parameters<DomainStore['editCoupon']>) => this.action('editCoupon',args);
  toggleCoupon = (...args: Parameters<DomainStore['toggleCoupon']>) => this.action('toggleCoupon', args);
  deleteCoupon = (...args: Parameters<DomainStore['deleteCoupon']>) => this.action('deleteCoupon', args);
  moderateReview = (...args: Parameters<DomainStore['moderateReview']>) => this.action('moderateReview', args);
  updateRentalInquiryStatus = (...args: Parameters<DomainStore['updateRentalInquiryStatus']>) => this.action('updateRentalInquiryStatus', args);
  saveArticle = (...args: Parameters<DomainStore['saveArticle']>) => this.action('saveArticle', args);
  deleteArticle = (...args: Parameters<DomainStore['deleteArticle']>) => this.action('deleteArticle', args);
  checkCoupon = (code: string, amount: number, context?:{hostelId:string;roomTypeId:string;checkIn:string;checkOut:string;quantity:number}) => this.action('checkCoupon', context?[code, amount,context]:[code,amount]);
}
export const appStore = new ApiStore();
