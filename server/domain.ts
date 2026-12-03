import {managesHostel,requirePermission} from '../src/utils/authorization.js';
import {inventoryBookings} from '../src/utils/pricing.js';
import { rentalContactIsValid, rentalScheduleIsValid } from '../src/utils/rental-inquiries.js';
import { rentalInquiryTransitions } from '../src/utils/rental-owner.js';
import { createHash } from 'node:crypto';
import { occupancyIsValid, guestsPerUnit } from '../src/utils/occupancy.js';
import { publicationIssues } from '../src/utils/properties.js';
import { hostelSchema, rentalSchema } from './property-schemas.js';
import { isValidCoordinates } from '../src/utils/maps.js';
import { addCalendarDays, yerevanToday } from '../src/utils/dates.js';
import { createPasswordCredential, verifyPassword, type PasswordCredential } from './passwords.js';
import {
  Hostel,
  RentalProperty,
  Coupon,
  Review,
  Article,
  TravelPhrase,
  User,
  Booking,
  RentalInquiry,
  AuditLog,
  BookingStatus,
  RentalInquiryStatus,
} from '../src/types/index.js';
import {
  INITIAL_HOSTELS,
  INITIAL_RENTALS,
  INITIAL_COUPONS,
  INITIAL_BOOKINGS,
  INITIAL_REVIEWS,
  INITIAL_RENTAL_INQUIRIES,
  INITIAL_ARTICLES,
  INITIAL_PHRASES,
  INITIAL_USERS,
  INITIAL_AUDIT_LOGS,
} from './seed.js';
import {
  calculateNights,
  calculateBookingPrice,
  validateCoupon,
  areDatesOverlapping,
  peakBookedQuantity,
  analyzeArrivalHour,
} from '../src/utils/pricing.js';

const STORAGE_KEY = 'yerevanhub_store_v1';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Validate fields used by the UI before accepting an older or damaged snapshot.
function validStoredItem(collection: string, value: unknown): boolean {
  if (!isRecord(value)) return false;
  const strings: Record<string, string[]> = {
    users: ['id', 'email', 'name', 'role'], hostels: ['id', 'slug', 'city', 'district'],
    rentals: ['id', 'slug', 'status', 'city', 'neighborhood'], coupons: ['code', 'startsAt', 'expiresAt'],
    bookings: ['id', 'privateToken', 'trackingCode', 'hostelId', 'roomTypeId', 'guestName', 'guestContact', 'checkIn', 'checkOut', 'status', 'expiresAt'],
    reviews: ['id', 'hostelId', 'status', 'comment'], rentalInquiries: ['id', 'privateToken', 'propertyId', 'status'],
    articles: ['id', 'slug', 'title', 'category', 'content', 'status'], phrases: ['id', 'category', 'fa', 'en', 'ru', 'hy'],
    auditLogs: ['id', 'timestamp', 'actorName', 'action', 'details'],
  };
  if (!strings[collection]?.every(key => typeof value[key] === 'string')) return false;
  if (collection === 'hostels') {
    return isRecord(value.name) && isRecord(value.address) && isRecord(value.amenities) && isRecord(value.rules) &&
      Array.isArray(value.photos) && Array.isArray(value.languagesSpoken) && Array.isArray(value.roomTypes) &&
      value.roomTypes.every(room => isRecord(room) && typeof room.id === 'string' && isRecord(room.name) &&
        Number.isSafeInteger(room.totalBedsOrRooms) && Number.isFinite(room.pricePerNightAMD));
  }
  if (collection === 'rentals') return isRecord(value.title) && isRecord(value.amenities) && isRecord(value.utilitiesBreakdown) && Array.isArray(value.photos);
  if (collection === 'articles') return Array.isArray(value.tags) && Array.isArray(value.sources);
  if (collection === 'users') return typeof value.isActive === 'boolean' && ['admin', 'hostel_manager', 'traveler'].includes(value.role as string);
  if (collection === 'bookings') return calculateNights(value.checkIn as string, value.checkOut as string) > 0 && Number.isSafeInteger(value.quantity) && (value.quantity as number) > 0;
  return true;
}

export interface AppStoreState {
  unitBlocks?:import('../src/types/operations.js').UnitBlock[];bookingChanges?:import('../src/types/operations.js').BookingChange[];supportThreads?:import('../src/types/operations.js').SupportThread[];financeEntries?:import('../src/types/operations.js').FinanceEntry[];savedPlaces?:Record<string,string[]>;
  users: User[];
  capacities: import('../src/types/index.js').CapacityOverride[];
  credentials: Record<string, PasswordCredential>;
  currentUser: User | null;
  hostels: Hostel[];
  rentals: RentalProperty[];
  coupons: Coupon[];
  bookings: Booking[];
  reviews: Review[];
  rentalInquiries: RentalInquiry[];
  articles: Article[];
  phrases: TravelPhrase[];
  auditLogs: AuditLog[];
  settings: {
    emergencyHotline: string;
    telegramSupport: string;
    supportHours?:Record<import('../src/types/index.js').AppLanguage,string>;supportWorkingHoursFa: string;
    immediateTimeoutMinutes: number;
  };
}

export class Store {
  private state: AppStoreState;
  private listeners: (() => void)[] = [];

  constructor(state?: AppStoreState, private detached = false, private readonly runtime?: {now?:()=>Date; id?:()=>string; preserveAuditHistory?:boolean}) {
    this.state = state ? structuredClone(state) : this.loadState();
    this.state.capacities ??= [];
    this.state.unitBlocks??=[];this.state.bookingChanges??=[];this.state.supportThreads??=[];this.state.financeEntries??=[];this.state.savedPlaces??={};
  }

  public now():Date { return this.runtime?.now?.() ?? new Date(); }
  public uuid():string { return this.runtime?.id?.() ?? crypto.randomUUID(); }
  private identity(prefix:string,value=this.uuid()):string { return this.runtime?.id ? value : prefix+value; }

  private loadState(): AppStoreState {
    const defaults: AppStoreState = structuredClone({
      capacities: [],
      credentials: {},
      users: INITIAL_USERS,
      currentUser: null,
      hostels: INITIAL_HOSTELS,
      rentals: INITIAL_RENTALS,
      coupons: INITIAL_COUPONS,
      bookings: INITIAL_BOOKINGS,
      reviews: INITIAL_REVIEWS,
      rentalInquiries: INITIAL_RENTAL_INQUIRIES,
      articles: INITIAL_ARTICLES,
      phrases: INITIAL_PHRASES,
      auditLogs: INITIAL_AUDIT_LOGS,
      settings: {
        emergencyHotline: '',
        telegramSupport: '',
        supportWorkingHoursFa: '',
        immediateTimeoutMinutes: 30,
      },
    });
    try {
      const stored = typeof localStorage !== 'undefined' && !this.detached ? localStorage.getItem(STORAGE_KEY) : null;
      if (!stored) return defaults;
      const parsed = JSON.parse(stored);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaults;
      for (const key of ['users', 'hostels', 'rentals', 'coupons', 'bookings', 'reviews', 'rentalInquiries', 'articles', 'phrases', 'auditLogs'] as const) {
        if (Array.isArray(parsed[key]) && parsed[key].every((item: unknown) => validStoredItem(key, item))) {
          (defaults[key] as unknown[]) = parsed[key];
        }
      }
      if (parsed.settings && typeof parsed.settings === 'object') {
        for (const key of Object.keys(defaults.settings) as (keyof AppStoreState['settings'])[]) {
          const value = parsed.settings[key];
          if (typeof value === typeof defaults.settings[key] &&
              (typeof value !== 'number' || (Number.isFinite(value) && value > 0))) {
            Object.assign(defaults.settings, { [key]: value });
          }
        }
      }
      if (parsed.credentials && typeof parsed.credentials === 'object' && !Array.isArray(parsed.credentials)) {
        for (const [id, credential] of Object.entries(parsed.credentials)) {
          const value = credential as PasswordCredential;
          if (value && typeof value.salt === 'string' && value.salt.length > 0 && typeof value.hash === 'string' && /^[a-f0-9]{64}$/.test(value.hash)) defaults.credentials[id] = value;
        }
      }
      defaults.currentUser = defaults.users.find(user => user.id === parsed.currentUser?.id && user.isActive) ?? null;
      return defaults;
    } catch (error) {
      console.warn('Could not read local store, using default seed:', error);
      return defaults;
    }
  }

  private persist() {
    try {
      if (!this.detached && typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.error('Failed to save to localStorage:', e);
    }
    this.notify();
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter(l => l !== fn);
    };
  }

  private notify() {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch (err) {
        console.error('Store listener error:', err);
      }
    }
  }

  // State Getters
  public getState(): AppStoreState {
    return this.state;
  }

  public getCurrentUser(): User | null {
    return this.state.currentUser;
  }

  public getHostels(): Hostel[] {
    return this.state.hostels.filter(h => h.isPublished);
  }

  public getAllHostelsForAdmin(): Hostel[] {
    return this.state.hostels;
  }

  public getHostelByIdOrSlug(idOrSlug: string): Hostel | undefined {
    return this.state.hostels.find(h => h.id === idOrSlug || h.slug === idOrSlug);
  }

  public getHostelAverageRating(hostelId: string): { avg: number; count: number } {
    const revs = this.state.reviews.filter(r => r.hostelId === hostelId && r.status === 'approved');
    if (revs.length === 0) return { avg: 4.8, count: 0 };
    const sum = revs.reduce((a, b) => a + b.rating, 0);
    return { avg: Number((sum / revs.length).toFixed(1)), count: revs.length };
  }

  public getRentals(includeDrafts = false): RentalProperty[] {
    if (includeDrafts) return this.state.rentals;
    return this.state.rentals.filter(r => r.status === 'published');
  }

  public getRentalByIdOrSlug(idOrSlug: string): RentalProperty | undefined {
    return this.state.rentals.find(r => r.id === idOrSlug || r.slug === idOrSlug);
  }

  public getArticles(includeDrafts = false): Article[] {
    if (includeDrafts) return this.state.articles;
    return this.state.articles.filter(a => a.status === 'published');
  }

  public getArticleBySlug(slug: string): Article | undefined {
    return this.state.articles.find(a => a.slug === slug || a.id === slug);
  }

  public getPhrases(category?: string): TravelPhrase[] {
    if (category && category !== 'all') {
      return this.state.phrases.filter(p => p.category === category);
    }
    return this.state.phrases;
  }

  public getBookingByToken(token: string): Booking | undefined {
    return this.state.bookings.find(b => b.privateToken === token);
  }

  public getRentalInquiryByToken(token: string): RentalInquiry | undefined {
    return this.state.rentalInquiries.find(r => r.privateToken === token);
  }

  // --- ACTIONS & MUTATIONS ---

  public logAudit(action: string, targetType: string, targetId: string, details: string) {
    const actor = this.state.currentUser || { id: 'guest', name: 'کاربر مهمان', role: 'traveler' };
    const log: AuditLog = {
      id: this.identity('log-'),
      timestamp: this.now().toISOString(),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      targetType,
      targetId,
      details,
    };
    this.state.auditLogs.unshift(log);
    if (!this.runtime?.preserveAuditHistory && this.state.auditLogs.length > 500) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 500);
    }
  }

  // Auth
  public async login(email: string, password = ''): Promise<{ success: boolean; user?: User; error?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    const user = this.state.users.find(u => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      return { success: false, error: 'کاربری با این مشخصات یافت نشد.' };
    }
    if (!user.isActive) {
      return { success: false, error: 'این حساب کاربری غیرفعال شده است.' };
    }

    const credential = this.state.credentials[user.id];
    // Only the shipped demo identities may use their documented demo password.
    const seed = INITIAL_USERS.find(seed => seed.id === user.id && seed.email === user.email && seed.role === user.role);
    const demoPassword = seed?.role === 'admin' ? 'Admin@2026' : seed?.role === 'hostel_manager' ? 'Hostel@2026' : seed ? 'Traveler@2026' : undefined;
    const valid = credential ? await verifyPassword(password, credential) : Boolean(demoPassword && password === demoPassword);
    if (!valid || !user.isActive) return { success: false, error: 'ایمیل یا رمز عبور نادرست است.' };
    this.state.currentUser = user;
    this.logAudit('LOGIN', 'USER', user.id, `ورود موفق کاربر با نقش ${user.role}`);
    this.persist();
    return { success: true, user };
  }

  public logout() {
    if (this.state.currentUser) {
      this.logAudit('LOGOUT', 'USER', this.state.currentUser.id, 'خروج کاربر');
    }
    this.state.currentUser = null;
    this.persist();
  }

  public async registerTraveler(name: string, email: string, phone: string | undefined, password: string): Promise<{ success: boolean; user?: User; error?: string }> {
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || password.length < 8) {
      return { success: false, error: 'نام، ایمیل و رمز عبور (حداقل ۸ کاراکتر) الزامی است.' };
    }
    const credential = await createPasswordCredential(password);
    const cleanEmail = email.trim().toLowerCase();
    if (this.state.users.some(u => u.email.toLowerCase() === cleanEmail)) {
      return { success: false, error: 'این ایمیل قبلاً ثبت‌نام شده است.' };
    }

    const newUser: User = {
      id: this.identity('user-traveler-'),
      email: cleanEmail,
      name: name.trim(),
      role: 'traveler',
      phone: phone ? phone.trim() : undefined,
      createdAt: this.now().toISOString(),
      isActive: true,
    };

    this.state.credentials[newUser.id] = credential;
    this.state.users.push(newUser);
    this.state.currentUser = newUser;
    this.logAudit('REGISTER_TRAVELER', 'USER', newUser.id, `ثبت‌نام مسافر جدید: ${newUser.name}`);
    this.persist();
    return { success: true, user: newUser };
  }

  // Bookings
  public createBooking(data: {
    searchContext?:Booking['searchContext'];
    acceptedTerms?: boolean;
    source?:'website'|'walk_in'|'telephone'|'external';
    actualArrivalDate?:string;arrivalMode?:'previous_night'|'standard'|'early_check_in';selectedServiceIds?:string[];
    expectedHostelUpdatedAt?: string;
    idempotencyKey?: string;
    language?: import('../src/types/index.js').AppLanguage;
    hostelId: string;
    roomTypeId: string;
    guestName: string;
    contactType: 'phone' | 'email';
    guestContact: string;
    checkIn: string;
    checkOut: string;
    guestsCount: number;
    quantity: number;
    estimatedArrivalTime?: string;
    specialRequests?: string;
    isLowerBunkRequested?: boolean;
    isImmediateArrival?: boolean;
    couponCode?: string;
    expectedFinalAmountAMD?:number;
  }): { success: boolean; booking?: Booking; error?: string } {
    if (data.acceptedTerms !== true) return { success:false, error:'پذیرش شرایط رزرو الزامی است.' };
    const requestFingerprint=createHash('sha256').update(JSON.stringify([this.state.currentUser?.id??null,data.hostelId,data.roomTypeId,data.guestName.trim(),data.contactType,data.guestContact.trim(),data.checkIn,data.checkOut,data.guestsCount,data.quantity,data.estimatedArrivalTime??null,data.specialRequests??null,!!data.isLowerBunkRequested,!!data.isImmediateArrival,data.couponCode?.trim().toUpperCase()??null,data.language??'fa',data.actualArrivalDate??null,data.arrivalMode??null,data.selectedServiceIds??[],data.source??'website',data.searchContext??null])).digest('hex');
    if (data.idempotencyKey) {
      const previous=this.state.bookings.find(booking=>booking.idempotencyKey===data.idempotencyKey);
      if(previous) return previous.requestFingerprint===requestFingerprint?{success:true,booking:previous}:{success:false,error:'این درخواست تغییر کرده است؛ دوباره ثبت کنید.'};
    }
    const hostel = this.state.hostels.find(h => h.id === data.hostelId);
    if (!hostel || (!hostel.isPublished&&!(data.source&&data.source!=='website'&&this.canManageHostel(hostel.id)))) return { success: false, error: 'هاستل یافت نشد.' };
    if (hostel.publicPreview) return { success: false, error: 'این اقامتگاه آزمایشی است و رزرو نمی‌پذیرد.' };
    if(data.expectedHostelUpdatedAt!==undefined&&data.expectedHostelUpdatedAt!==hostel.updatedAt)return {success:false,error:'اطلاعات یا قیمت تغییر کرده است؛ شرایط جدید را بررسی کنید.'};

    const roomType = hostel.roomTypes.find(rt => rt.id === data.roomTypeId);
    if (!roomType) return { success: false, error: 'نوع اتاق معتبر نیست.' };
    if (!occupancyIsValid(roomType,data.guestsCount,data.quantity)) return {success:false,error:'تعداد مهمان با ظرفیت تخت یا اتاق سازگار نیست.'};

    const nights = calculateNights(data.checkIn, data.checkOut);
    if (nights <= 0) return { success: false, error: 'تاریخ خروج باید حداقل یک روز بعد از تاریخ ورود باشد.' };

    if (!Number.isInteger(data.quantity) || data.quantity < 1 ||
        !Number.isInteger(data.guestsCount) || data.guestsCount < 1 ||
        !data.guestName.trim() || !data.guestContact.trim()) {
      return { success: false, error: 'نام، اطلاعات تماس و تعداد مهمانان باید معتبر باشد.' };
    }
    if(data.arrivalMode==='early_check_in'&&!hostel.earlyCheckInAvailable)return{success:false,error:'ورود زودهنگام ارائه نمی‌شود.'};
    const qty = data.quantity;
    if(data.actualArrivalDate&&data.arrivalMode==='previous_night'&&(data.checkIn!==addCalendarDays(data.actualArrivalDate,-1)||!data.estimatedArrivalTime||data.estimatedArrivalTime>='06:00'))return{success:false,error:'شب ورود بامداد با تاریخ اقامت سازگار نیست.'};
    const selectedServices=(data.selectedServiceIds??[]).map(id=>hostel.optionalServices?.find(service=>service.id===id&&service.active));
    if(new Set(data.selectedServiceIds??[]).size!==selectedServices.length||selectedServices.some(service=>!service))return{success:false,error:'خدمات انتخاب‌شده معتبر نیست.'};
    const serviceSnapshot=selectedServices.map(service=>({id:service!.id,unit:service!.unit,unitPriceAMD:service!.priceAMD,name:structuredClone(service!.name),amountAMD:service!.priceAMD*(service!.unit==='stay'?1:service!.unit==='night'?nights:nights*data.guestsCount)}));
    const serviceFee=serviceSnapshot.reduce((sum,service)=>sum+service.amountAMD,0);

    // Check peak capacity in this local store. Production requires a server transaction.
    const activeConfirmed = this.state.bookings.filter(
      b =>
        b.hostelId === data.hostelId &&
        b.roomTypeId === data.roomTypeId &&
        b.status === 'confirmed'
    );
    const currentlyBooked = peakBookedQuantity(data.checkIn, data.checkOut, activeConfirmed);
    const remaining = this.remainingCapacity(hostel.id, roomType.id, data.checkIn, data.checkOut, activeConfirmed);
    if (qty > remaining) {
      return {
        success: false,
        error: `ظرفیت این نوع اتاق برای تاریخ‌های انتخابی تکمیل شده است. (جای خالی: ${remaining})`,
      };
    }

    // Arrival fees & overnight logic
    let earlyArrivalFee = 0;
    let lateArrivalFee = 0;
    let isOvernight = false;

    if (data.estimatedArrivalTime) {
      const match = data.estimatedArrivalTime.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
      if (!match) return { success: false, error: 'ساعت ورود معتبر نیست.' };
      const arrival = analyzeArrivalHour(Number(match[1]));
      isOvernight = arrival.isOvernightArrival;
      if (arrival.isEarlyMorning && hostel.earlyCheckInAvailable && (data.arrivalMode===undefined||data.arrivalMode==='early_check_in')) earlyArrivalFee = hostel.earlyCheckInFeeAMD;
      if (isOvernight && hostel.lateArrivalAvailable && data.arrivalMode!=='standard'&&data.arrivalMode!=='early_check_in') lateArrivalFee = hostel.lateArrivalFeeAMD;
    }

    // Validate the coupon before reserving its usage.
    let discountPercent = 0;
    let appliedCoupon: Coupon | null = null;
    if (data.couponCode && data.couponCode.trim()) {
      const c = this.state.coupons.find(cp => cp.code.toUpperCase() === data.couponCode!.trim().toUpperCase());
      const baseStay = calculateBookingPrice({pricePerNight:roomType.pricePerNightAMD,checkIn:data.checkIn,checkOut:data.checkOut,quantity:qty,rules:roomType.pricingRules}).baseAmount;
      const vResult = validateCoupon(data.couponCode, baseStay, c);
      if (vResult.valid && c) {
        discountPercent = vResult.discountPercent;
        appliedCoupon = c;
      } else {
        return { success: false, error: vResult.message };
      }
    }

    const pricing = calculateBookingPrice({
      pricePerNight: roomType.pricePerNightAMD,rules:roomType.pricingRules,
      checkIn: data.checkIn,
      checkOut: data.checkOut,
      quantity: qty,
      discountPercent,
      extraServicesFee:serviceFee,earlyCheckInFee: earlyArrivalFee,
      lateCheckInFee: lateArrivalFee,
    });

    if (!pricing.isValidDates) return { success: false, error: pricing.errorMessage };
    if(data.expectedFinalAmountAMD!==undefined&&data.expectedFinalAmountAMD!==pricing.finalAmountToPayOnArrival)return {success:false,error:'اطلاعات یا قیمت تغییر کرده است؛ شرایط جدید را بررسی کنید.'};
    if(pricing.discountSource!=='coupon')appliedCoupon=null;
    if (appliedCoupon) appliedCoupon.usedCount += 1;
    const bookingId = this.uuid();
    const trackingCode = `YVN-${bookingId}`;
    const privateToken = `yvn-trk-${crypto.randomUUID()}`;

    const timeoutMin = data.isImmediateArrival ? this.state.settings.immediateTimeoutMinutes : (hostel.responseMinutes??180);
    const expiresAt = new Date(this.now().getTime() + timeoutMin * 60 * 1000).toISOString();

    const booking: Booking = {
      id: this.identity('book-',bookingId),
      searchContext:structuredClone(data.searchContext),source:data.source??'website',actualArrivalDate:data.actualArrivalDate,arrivalMode:data.arrivalMode,selectedServiceIds:data.selectedServiceIds,commissionRule:structuredClone(hostel.commissionRule??{type:'none',value:0,appliesOn:'completed'}),history:[{id:this.uuid(),at:this.now().toISOString(),actorId:this.state.currentUser?.id??'guest',action:'created',reason:data.source??'website'}],
      idempotencyKey:data.idempotencyKey, requestFingerprint, language:data.language??'fa',
      agreement:{discountPercent:pricing.discountPercent,checkInTime:hostel.checkInStandardTime,checkOutTime:hostel.checkOutStandardTime,cancellationRule:structuredClone(hostel.cancellationRule),optionalServices:serviceSnapshot,currency:'AMD',bookingUnit:roomType.type==='private'?'room':'bed',guestsPerUnit:guestsPerUnit(roomType)!,nightlyPriceAMD:roomType.pricePerNightAMD,nightlyLines:pricing.nightlyLines,discountSource:pricing.discountSource,cancellationPolicy:hostel.rules.cancellationPolicy,cancellationPolicyLocalized:structuredClone(hostel.rules.cancellationPolicyLocalized),paymentMethodsOnArrival:[...hostel.rules.acceptedPaymentMethodsOnArrival],acceptedAt:this.now().toISOString(),breakdown:{accommodationAMD:pricing.baseAmount,discountAMD:pricing.discountAmount,earlyArrivalAMD:earlyArrivalFee,lateArrivalAMD:lateArrivalFee,optionalServicesAMD:serviceFee,totalAMD:pricing.finalAmountToPayOnArrival}},
      trackingCode,
      privateToken,
      hostelId: hostel.id,
      hostelName: hostel.name.fa,
      roomTypeId: roomType.id,
      roomTypeName: roomType.name.fa,
      guestName: data.guestName.trim(),
      contactType: data.contactType,
      guestContact: data.guestContact.trim(),
      checkIn: data.checkIn,
      checkOut: data.checkOut,
      nights,
      guestsCount: Number(data.guestsCount) || qty,
      quantity: qty,
      estimatedArrivalTime: data.estimatedArrivalTime || '14:00',
      specialRequests: data.specialRequests ? data.specialRequests.trim() : undefined,
      isLowerBunkRequested: Boolean(data.isLowerBunkRequested),
      isImmediateArrival: Boolean(data.isImmediateArrival),
      isOvernightArrival: isOvernight,
      earlyCheckInFeeAMD: earlyArrivalFee,
      lateCheckInFeeAMD: lateArrivalFee,
      extraServicesFeeAMD: serviceFee,
      baseAmountAMD: pricing.baseAmount,
      discountPercent: pricing.discountPercent,
      discountAmountAMD: pricing.discountAmount,
      finalAmountAMD: pricing.finalAmountToPayOnArrival,
      couponCode: appliedCoupon ? appliedCoupon.code : undefined,
      status: 'pending',
      travelerUserId: this.state.currentUser?.role === 'traveler' ? this.state.currentUser.id : undefined,
      createdAt: this.now().toISOString(),
      updatedAt: this.now().toISOString(),
      expiresAt,
    };

    this.state.bookings.unshift(booking);
    this.logAudit('CREATE_BOOKING', 'BOOKING', booking.id, `درخواست رزرو جدید با کد ${trackingCode} در ${hostel.name.fa}`);
    this.persist();

    return { success: true, booking };
  }

  public remainingCapacity(hostelId: string, roomTypeId: string, checkIn: string, checkOut: string, bookings = this.state.bookings.filter(b => b.hostelId === hostelId && b.roomTypeId === roomTypeId && b.status === 'confirmed')) {
    const room = this.state.hostels.find(h => h.id === hostelId)?.roomTypes.find(r => r.id === roomTypeId);
    if (!room || calculateNights(checkIn, checkOut) < 1 || calculateNights(checkIn, checkOut) > 366) return 0;
    let available = Number.MAX_SAFE_INTEGER;
    for (let date = checkIn; date < checkOut; date = addCalendarDays(date, 1)) {
      const capacity = this.state.capacities.find(item => item.hostelId === hostelId && item.roomTypeId === roomTypeId && item.date === date)?.capacity ?? room.totalBedsOrRooms;
      const blocked=(this.state.unitBlocks??[]).filter(block=>!block.releasedAt&&block.hostelId===hostelId&&block.roomTypeId===roomTypeId&&date>=block.from&&date<block.to).reduce((count,block)=>count+block.unitIds.length,0);
      available = Math.min(available, capacity - blocked - peakBookedQuantity(date, addCalendarDays(date, 1), inventoryBookings(bookings,yerevanToday(this.now()))));
    }
    return Math.max(0, available);
  }

  public setCapacity(hostelId: string, roomTypeId: string, date: string, capacity: number) {
    if (!this.canManageHostel(hostelId)) throw new Error('دسترسی مجاز نیست.');
    const room = this.state.hostels.find(h => h.id === hostelId)?.roomTypes.find(r => r.id === roomTypeId);
    if (!room || !Number.isSafeInteger(capacity) || capacity < 0 || capacity > room.totalBedsOrRooms || calculateNights(date, addCalendarDays(date, 1)) !== 1) throw new Error('ظرفیت یا تاریخ معتبر نیست.');
    const booked = peakBookedQuantity(date, addCalendarDays(date, 1), inventoryBookings(this.state.bookings.filter(b => b.hostelId === hostelId && b.roomTypeId === roomTypeId && b.status === 'confirmed'),yerevanToday(this.now())));
    const blocked=(this.state.unitBlocks??[]).filter(block=>!block.releasedAt&&block.hostelId===hostelId&&block.roomTypeId===roomTypeId&&date>=block.from&&date<block.to).reduce((sum,block)=>sum+block.unitIds.length,0);
    if (capacity < booked+blocked) throw new Error('ظرفیت نمی‌تواند کمتر از رزروهای تأییدشده باشد.');
    this.state.capacities = this.state.capacities.filter(item => !(item.hostelId === hostelId && item.roomTypeId === roomTypeId && item.date === date));
    this.state.capacities.push({ hostelId, roomTypeId, date, capacity });
    this.logAudit('SET_CAPACITY', 'HOSTEL', hostelId, `${date}: ${capacity}`);
    this.persist();
  }

  public updateHostelLocation(hostelId: string, data: { lat: number; lng: number; verified: boolean; note?: string }) {
    if (!this.canManageHostel(hostelId)) throw new Error('دسترسی مجاز نیست.');
    const hostel = this.state.hostels.find(item => item.id === hostelId);
    if (!hostel) throw new Error('اقامتگاه یافت نشد.');
    if (!isValidCoordinates(data)) throw new Error('مختصات جغرافیایی معتبر نیست.');
    if (data.verified && this.state.currentUser?.role !== 'admin') throw new Error('دسترسی مجاز نیست.');
    if (data.verified && !data.note?.trim()) throw new Error('برای تأیید موقعیت، مرجع بررسی را ثبت کنید.');
    hostel.coordinates = { lat: data.lat, lng: data.lng };
    hostel.coordinatesProvided = true;
    hostel.locationVerification = {
      status: data.verified ? 'verified' : 'unverified',
      checkedAt: data.verified ? this.now().toISOString() : undefined,
      checkedBy: data.verified ? this.state.currentUser!.name : undefined,
      note: data.verified ? data.note!.trim() : undefined,
    };
    hostel.updatedAt = this.now().toISOString();
    this.logAudit('UPDATE_HOSTEL_LOCATION', 'HOSTEL', hostelId, data.verified ? 'Location reviewed and confirmed' : 'Location edited; confirmation required');
    this.persist();
  }

  public updateArrivalGuide(hostelId: string, data: Pick<Hostel, 'addressArmenianForTaxi' | 'directionsFa' | 'directionsHy' | 'directionsEn' | 'directionsRu' | 'entrancePhoto' | 'floorAndDoorCode' | 'phone'>) {
    if (!this.canManageHostel(hostelId)) throw new Error('دسترسی مجاز نیست.');
    const hostel = this.state.hostels.find(h => h.id === hostelId);
    if (!hostel) throw new Error('اقامتگاه یافت نشد.');
    Object.assign(hostel, data, { updatedAt: this.now().toISOString() });
    this.logAudit('UPDATE_ARRIVAL_GUIDE', 'HOSTEL', hostelId, 'Arrival guide updated'); this.persist();
  }

  public setVerification(kind: 'hostel' | 'rental', id: string, verified: boolean, note: string) {
    this.requireAdmin();
    const now = this.now().toISOString();
    if (kind === 'hostel') {
      const hostel = this.state.hostels.find(item => item.id === id);
      if (!hostel) throw new Error('اقامتگاه یافت نشد.');
      hostel.verification = { status: verified ? 'verified' : 'unverified', checkedAt: verified ? now : undefined, checkedBy: this.state.currentUser!.name, note };
    } else {
      const rental = this.state.rentals.find(item => item.id === id);
      if (!rental) throw new Error('ملک یافت نشد.');
      rental.verifiedBadge = verified; rental.verifiedExplanation = note; rental.lastCheckedAt = verified ? now : '';
    }
    this.logAudit('VERIFY_PROPERTY', kind, id, verified ? 'verified' : 'unverified'); this.persist();
  }

  public updateBookingStatus(bookingId: string, status: BookingStatus, reason?: string): { success: boolean; error?: string } {
    const booking = this.state.bookings.find(item => item.id === bookingId);
    if (!booking || !this.canManageHostel(booking.hostelId)) return { success: false, error: 'دسترسی مجاز نیست.' };
    return this.transitionBookingStatus(bookingId, status, reason);
  }

  private canManageHostel(hostelId: string): boolean {
    const user = this.state.currentUser;
    return managesHostel(user,hostelId);
  }

  private requireAdmin() {
    requirePermission(this.state.currentUser,'platform.admin');
  }

  private transitionBookingStatus(
    bookingId: string,
    status: BookingStatus,
    reason?: string
  ): { success: boolean; error?: string } {
    const booking = this.state.bookings.find(b => b.id === bookingId);
    if (!booking) return { success: false, error: 'رزرو یافت نشد.' };

    if (booking.status === status) return { success: true };
    if (booking.checkedInAt && !booking.checkedOutAt && ['cancelled', 'no_show'].includes(status)) {
      return { success: false, error: 'ابتدا خروج مهمان را از بخش پذیرش ثبت کنید.' };
    }
    const transitions: Record<BookingStatus, BookingStatus[]> = {
      pending: ['confirmed', 'rejected', 'cancelled', 'expired'],
      confirmed: ['cancelled', 'completed', 'no_show'],
      rejected: [], cancelled: [], expired: [], completed: [], no_show: [],
    };
    if (!transitions[booking.status]?.includes(status)) return { success: false, error: 'تغییر وضعیت رزرو مجاز نیست.' };
    if (booking.status === 'pending' && status !== 'expired' && Date.parse(booking.expiresAt) <= this.now().getTime()) {
      this.transitionBookingStatus(booking.id, 'expired');
      return { success: false, error: 'مهلت این درخواست رزرو به پایان رسیده است.' };
    }
    const hostel = this.state.hostels.find(h => h.id === booking.hostelId);
    const roomType = hostel?.roomTypes.find(rt => rt.id === booking.roomTypeId);

    if (status === 'confirmed' && !roomType) return { success: false, error: 'نوع اتاق معتبر نیست.' };
    if (status === 'confirmed' && roomType) {
      if (!occupancyIsValid(roomType, booking.guestsCount, booking.quantity) || (booking.agreement && (booking.agreement.bookingUnit !== (roomType.type === 'private' ? 'room' : 'bed') || booking.agreement.guestsPerUnit > (guestsPerUnit(roomType) ?? 0)))) return { success: false, error: 'تعداد مهمان با ظرفیت تخت یا اتاق سازگار نیست.' };
      // Re-verify peak capacity before confirming
      const activeConfirmed = this.state.bookings.filter(
        b =>
          b.id !== booking.id &&
          b.hostelId === booking.hostelId &&
          b.roomTypeId === booking.roomTypeId &&
          b.status === 'confirmed'
      );
      const booked = peakBookedQuantity(booking.checkIn, booking.checkOut, activeConfirmed);
      if (booking.quantity > this.remainingCapacity(booking.hostelId, roomType.id, booking.checkIn, booking.checkOut, activeConfirmed)) {
        return {
          success: false,
          error: 'ظرفیت این نوع اتاق برای تاریخ‌های انتخابی تکمیل است و امکان تأیید وجود ندارد.',
        };
      }
      booking.confirmedAt = this.now().toISOString();
    }

    // Release coupon slot on reject/cancel
    if (status === 'rejected' || status === 'cancelled' || status === 'expired') {
      if (status === 'rejected') booking.rejectionReason = reason;
      if (status === 'cancelled') booking.cancellationReason = reason;

      if (booking.couponCode) {
        const coupon = this.state.coupons.find(c => c.code.toUpperCase() === booking.couponCode!.toUpperCase());
        if (coupon && coupon.usedCount > 0) {
          coupon.usedCount = Math.max(0, coupon.usedCount - 1);
        }
      }
    }

    booking.history??=[];booking.history.push({id:this.uuid(),at:this.now().toISOString(),actorId:this.state.currentUser?.id??'guest',action:status,reason:reason??status});
    booking.versionToken=this.uuid();
    booking.status = status;
    booking.updatedAt = this.now().toISOString();
    this.logAudit('UPDATE_BOOKING_STATUS', 'BOOKING', booking.id, `تغییر وضعیت رزرو ${booking.trackingCode} به ${status}`);
    this.persist();

    return { success: true };
  }

  public expirePendingBookings(now=this.now().getTime()) {
    for (const booking of this.state.bookings) {
      if (booking.status === 'pending' && Date.parse(booking.expiresAt) <= now) {
        this.transitionBookingStatus(booking.id, 'expired');
      }
    }
  }

  public cancelBookingByGuest(token: string, reason: string): { success: boolean; error?: string } {
    const booking = this.getBookingByToken(token);
    if (!booking) return { success: false, error: 'رزرو یافت نشد.' };
    if(booking.status==='cancelled')return{success:true};
    if(!['pending','confirmed'].includes(booking.status))return{success:false,error:'رزرو فعال نیست.'};
    if(booking.checkedInAt)return{success:false,error:'برای لغو پس از ورود با پذیرش هماهنگ کنید.'};
    const rule=booking.agreement?.cancellationRule;
    if(booking.status==='confirmed'&&!rule)return{success:false,error:'برای بررسی شرایط لغو این رزرو با پذیرش هماهنگ کنید.'};
    if(rule){const hostel=this.state.hostels.find(h=>h.id===booking.hostelId);const deadline=Date.parse(booking.checkIn+'T'+(booking.agreement?.checkInTime||hostel?.checkInStandardTime||'00:00')+':00+04:00')-rule.freeBeforeHours*3600000;booking.cancellationChargeAMD=this.now().getTime()>deadline?Math.round(booking.finalAmountAMD*rule.penaltyPercent/100):0;}
    return this.transitionBookingStatus(booking.id, 'cancelled', reason);
  }

  public reportEntranceIssue(token: string, note: string): { success: boolean; error?: string } {
    const booking = this.getBookingByToken(token);
    if (!booking) return { success: false, error: 'رزرو یافت نشد.' };

    if (booking.status !== 'confirmed') return { success: false, error: 'رزرو باید تأیید شده باشد.' };
    this.state.supportThreads??=[];const existing=this.state.supportThreads.find(thread=>thread.bookingId===booking.id&&thread.category==='arrival'&&thread.status==='open');const now=this.now().toISOString();const message={id:this.uuid(),at:now,actorId:this.state.currentUser?.id??'guest',role:this.state.currentUser?.role??'guest',text:note||'Arrival problem'};if(existing){existing.messages.push(message);existing.updatedAt=now;}else this.state.supportThreads.push({id:this.uuid(),bookingId:booking.id,category:'arrival',status:'open',messages:[message],createdAt:now,updatedAt:now});
    booking.entranceIssueReported = true;
    booking.entranceIssueNote = note || 'مسافر اعلام کرد: در محل هستم اما هاستل پاسخگو نیست یا مشکلی در ورود وجود دارد.';
    booking.updatedAt = this.now().toISOString();
    this.logAudit('REPORT_ENTRANCE_ISSUE', 'BOOKING', booking.id, `گزارش مشکل ورود برای رزرو ${booking.trackingCode}`);
    this.persist();

    return { success: true };
  }

  public submitReview(token: string, rating: number, comment: string, scores?: import('../src/types/index.js').Review['scores']): { success: boolean; error?: string } {
    const booking = this.getBookingByToken(token);
    if (!booking) return { success: false, error: 'رزرو یافت نشد.' };
    if (booking.status !== 'completed') {
      return { success: false, error: 'تنها پس از پایان اقامت و تکمیل سفر می‌توانید نظر خود را ثبت نمایید.' };
    }
    if (booking.reviewId) {
      return { success: false, error: 'شما قبلاً برای این رزرو یک نظر ثبت کرده‌اید.' };
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !comment.trim()) {
      return { success: false, error: 'امتیاز و متن نظر معتبر نیست.' };
    }

    if (scores && Object.values(scores).some(score => !Number.isInteger(score) || score < 1 || score > 5)) return { success: false, error: 'امتیاز معتبر نیست.' };
    const review: Review = {
      id: this.identity('rev-'),
      bookingId: booking.id,
      hostelId: booking.hostelId,
      hostelName: booking.hostelName,
      guestName: booking.guestName,
      scores,
      rating: scores ? Math.round(Object.values(scores).reduce((sum, score) => sum + score, 0) / 4 * 10) / 10 : rating,
      comment: comment.trim(),
      status: 'pending',
      createdAt: this.now().toISOString(),
    };

    this.state.reviews.unshift(review);
    booking.reviewId = review.id;
    this.logAudit('SUBMIT_REVIEW', 'REVIEW', review.id, `ثبت نظر جدید توسط مسافر ${booking.guestName}`);
    this.persist();

    return { success: true };
  }

  // Reviews Moderation (Admin)
  public moderateReview(reviewId: string, status: 'approved' | 'rejected', adminReply?: string) {
    this.requireAdmin();
    const rev = this.state.reviews.find(r => r.id === reviewId);
    if (!rev) return;
    rev.status = status;
    if (adminReply !== undefined) rev.adminReply = adminReply;
    this.logAudit('MODERATE_REVIEW', 'REVIEW', rev.id, `بررسی نظر کاربر: ${status}`);
    this.persist();
  }

  // Immediate Stay Toggle (Hostel Manager)
  public toggleImmediateStay(hostelId: string, enabled: boolean, hours = 6) {
    if (!this.canManageHostel(hostelId)) throw new Error('دسترسی مجاز نیست.');
    const hostel = this.state.hostels.find(h => h.id === hostelId);
    if (!hostel) return;
    hostel.immediateStayEnabled = enabled;
    if (enabled) {
      hostel.immediateStayExpiresAt = new Date(this.now().getTime() + hours * 3600000).toISOString();
    } else {
      hostel.immediateStayExpiresAt = undefined;
    }
    hostel.updatedAt = this.now().toISOString();
    this.logAudit('TOGGLE_IMMEDIATE_STAY', 'HOSTEL', hostel.id, `تغییر وضعیت ورود فوری به ${enabled ? 'فعال' : 'غیرفعال'}`);
    this.persist();
  }

  // Rentals
  public createRentalInquiry(data: {
    requestId?: string;
    propertyId: string;
    guestName: string;
    contact: string;
    requestType: 'rent' | 'visit';
    desiredStartDate?: string;
    desiredDurationText?: string;
    proposedVisitDate?: string;
    residentsCount?: number;
    notes?: string;shareWithOwner?:boolean;
  }): { success: boolean; inquiry?: RentalInquiry; error?: string } {
    const rental = this.state.rentals.find(r => r.id === data.propertyId);
    if (!rental || rental.status !== 'published') return { success: false, error: 'ملک یافت نشد.' };
    if (rental.publicPreview) return { success: false, error: 'این ملک آزمایشی است و درخواست اجاره یا بازدید نمی‌پذیرد.' };
    if (!rentalScheduleIsValid(data)) return { success:false, error:'تاریخ یا مدت درخواست اجاره و بازدید معتبر نیست.' };
    if (!data.guestName.trim() || !rentalContactIsValid(data.contact) ||
        (data.residentsCount !== undefined && (!Number.isInteger(data.residentsCount) || data.residentsCount < 1 || data.residentsCount > rental.maxResidents))) {
      return { success: false, error: 'اطلاعات متقاضی یا تعداد ساکنین معتبر نیست.' };
    }

    const trackingCode = `YVN-RNT-${this.uuid()}`;
    const privateToken = `rnt-trk-${crypto.randomUUID()}`;

    const inquiry: RentalInquiry = {
      id: this.identity('rinq-'),
      trackingCode,
      privateToken,
      propertyId: rental.id,
      propertyTitle: rental.title.fa,
      guestName: data.guestName.trim(),
      contact: data.contact.trim(),
      requestType: data.requestType,
      desiredStartDate: data.desiredStartDate,
      desiredDurationText: data.desiredDurationText,
      proposedVisitDate: data.proposedVisitDate,
      residentsCount: data.residentsCount || 1,
      notes: data.notes ? data.notes.trim() : undefined,
      status: 'pending_review',
      createdAt: this.now().toISOString(),
      updatedAt: this.now().toISOString(),
    };

    this.state.rentalInquiries.unshift(inquiry);
    this.logAudit('CREATE_RENTAL_INQUIRY', 'RENTAL_INQUIRY', inquiry.id, `ثبت درخواست ${data.requestType === 'visit' ? 'بازدید' : 'اجاره'} ملک ${trackingCode}`);
    this.persist();

    return { success: true, inquiry };
  }

  public updateRentalInquiryStatus(inquiryId: string, status: RentalInquiryStatus, adminNotes?: string) {
    this.requireAdmin();
    const inq = this.state.rentalInquiries.find(i => i.id === inquiryId);
    if (!inq) throw new Error('اطلاعات واردشده معتبر نیست.');
    if (status !== inq.status && !rentalInquiryTransitions[inq.status].includes(status))
      throw new Error('تغییر وضعیت مجاز نیست.');
    inq.status = status;
    if (adminNotes !== undefined) inq.adminNotes = adminNotes;
    inq.updatedAt = new Date(Math.max(this.now().getTime(), (Date.parse(inq.updatedAt) || 0) + 1)).toISOString();
    this.logAudit('UPDATE_RENTAL_INQUIRY', 'RENTAL_INQUIRY', inq.id, `تغییر وضعیت درخواست اجاره به ${status}`);
    this.persist();
  }

  // Admin Rentals Management
  public saveRental(input: RentalProperty, expectedUpdatedAt?: string) {
    const user=this.state.currentUser;
    if(!user||!(user.role==='admin'||user.rentalOwnerAuthorized&&user.isActive&&(user.assignedRentalIds?.includes(input.id)||!this.state.rentals.some(r=>r.id===input.id))))throw new Error('دسترسی مجاز نیست.');
    const property = rentalSchema.parse(input) as RentalProperty;
    const previous = this.state.rentals.find(item => item.id === property.id);
    if(expectedUpdatedAt!==undefined&&(!previous||previous.updatedAt!==expectedUpdatedAt))throw new Error('اطلاعات یا قیمت تغییر کرده است؛ شرایط جدید را بررسی کنید.');
    if (property.slug && this.state.rentals.some(item => item.id !== property.id && item.slug === property.slug)) throw new Error('نشانی صفحه تکراری است.');
    if (property.media) property.photos = property.media.map(image => image.url);
    if (property.status === 'published' && (!property.slug || publicationIssues(property).length)) throw new Error('اطلاعات انتشار ملک کامل نیست.');
    const now = new Date(Math.max(this.now().getTime(), (Date.parse(previous?.updatedAt ?? '') || 0) + 1)).toISOString();
    const saved = { ...property, verifiedBadge: false, verifiedExplanation: '', lastCheckedAt: '', createdAt: previous?.createdAt ?? now, updatedAt: now };
    const index = this.state.rentals.findIndex(item => item.id === saved.id);
    if (index >= 0) this.state.rentals[index] = saved;
    else this.state.rentals.unshift(saved);
    this.logAudit('SAVE_RENTAL', 'RENTAL', saved.id, `ذخیره ملک ${saved.title.fa}`);
    this.persist();
  }

  public saveHostel(input: Hostel, expectedUpdatedAt?: string) {
    this.requireAdmin();
    let hostel = hostelSchema.parse(input) as Hostel;
    const previous = this.state.hostels.find(item => item.id === hostel.id);
    if(expectedUpdatedAt!==undefined&&(!previous||previous.updatedAt!==expectedUpdatedAt))throw new Error('اطلاعات یا قیمت تغییر کرده است؛ شرایط جدید را بررسی کنید.');
    if (hostel.slug && this.state.hostels.some(item => item.id !== hostel.id && item.slug === hostel.slug)) throw new Error('نشانی صفحه تکراری است.');
    if (new Set(hostel.roomTypes.map(room => room.id)).size !== hostel.roomTypes.length) throw new Error('شناسه نوع اتاق تکراری است.');
    for (const room of hostel.roomTypes) {
      if (room.bookingUnit && room.bookingUnit !== (room.type === 'private' ? 'room' : 'bed')) throw new Error('واحد رزرو با نوع اتاق سازگار نیست.');
      if (room.type !== 'private' && room.maxGuestsPerUnit && room.maxGuestsPerUnit !== 1) throw new Error('هر تخت فقط برای یک مهمان است.');
      if (room.physicalUnits && new Set(room.physicalUnits.map(unit => unit.id)).size !== room.physicalUnits.length) throw new Error('شناسه واحد فیزیکی تکراری است.');
    }
    if (hostel.media?.some(image => image.roomTypeId && !hostel.roomTypes.some(room => room.id === image.roomTypeId))) throw new Error('اتاق مربوط به تصویر موجود نیست.');
    const commitments = this.state.bookings.filter(booking => booking.hostelId === hostel.id && (booking.checkOut > yerevanToday(this.now()) || booking.checkedInAt && !booking.checkedOutAt) && (booking.status === 'confirmed' || booking.status === 'pending' && Date.parse(booking.expiresAt) > this.now().getTime()));
    for (const oldRoom of previous?.roomTypes ?? []) {
      const room = hostel.roomTypes.find(item => item.id === oldRoom.id);
      if (!room && (this.state.bookings.some(booking => booking.hostelId === hostel.id && booking.roomTypeId === oldRoom.id)
        || this.state.unitBlocks?.some(block => block.hostelId === hostel.id && block.roomTypeId === oldRoom.id))) {
        throw new Error('این نوع اتاق دارای سابقهٔ رزرو یا مسدودی است و قابل حذف نیست.');
      }
      const protectedBookings = commitments.filter(booking => booking.roomTypeId === oldRoom.id);
      if (protectedBookings.some(booking => !room || room.type !== oldRoom.type || !occupancyIsValid(room, booking.guestsCount, booking.quantity) || booking.agreement && (booking.agreement.bookingUnit !== (room.type === 'private' ? 'room' : 'bed') || booking.agreement.guestsPerUnit > (guestsPerUnit(room) ?? 0)))) throw new Error('نوع یا ظرفیت مهمان اتاق با درخواست‌های فعال سازگار نیست.');
      const active = protectedBookings.filter(booking => booking.status === 'confirmed');
      if (active.length && (!room || room.type !== oldRoom.type || (room.bookingUnit??(room.type==='private'?'room':'bed')) !== (oldRoom.bookingUnit??(oldRoom.type==='private'?'room':'bed')) || active.some(booking=>!occupancyIsValid(room,booking.guestsCount,booking.quantity)) || peakBookedQuantity('0000-01-01','9999-12-31',active) > room.totalBedsOrRooms)) throw new Error('ظرفیت یا نوع اتاق با رزروهای تأییدشده سازگار نیست.');
      const blocked = (this.state.unitBlocks ?? [])
        .filter(block => block.hostelId === hostel.id && block.roomTypeId === oldRoom.id && !block.releasedAt && block.to > yerevanToday(this.now()))
        .map(block => ({ checkIn: block.from, checkOut: block.to, quantity: block.unitIds.length }));
      if (room && peakBookedQuantity(yerevanToday(this.now()), '9999-12-31', [...active, ...blocked]) > room.totalBedsOrRooms) {
        throw new Error('ظرفیت اتاق از مجموع رزروها و واحدهای مسدود کمتر است.');
      }
    }
    if(hostel.roomTypes.some(room=>this.state.capacities.some(day=>day.hostelId===hostel.id&&day.roomTypeId===room.id&&day.date>=this.now().toLocaleDateString('en-CA',{timeZone:'Asia/Yerevan'})&&day.capacity>room.totalBedsOrRooms)))throw new Error('ابتدا ظرفیت‌های روزانه را با تعداد واحدهای جدید هماهنگ کنید.');
    for (const oldRoom of previous?.roomTypes ?? []) {
      const room = hostel.roomTypes.find(r => r.id === oldRoom.id);
      const required = new Set([
        ...(this.state.unitBlocks ?? []).filter(block => block.hostelId === hostel.id && block.roomTypeId === oldRoom.id).flatMap(block => block.unitIds),
        ...this.state.bookings.filter(b => b.hostelId === hostel.id && b.roomTypeId === oldRoom.id).flatMap(b => b.assignedUnitIds ?? []),
      ]);
      if ([...required].some(id => !room?.physicalUnits?.some(unit => unit.id === id))) throw new Error('واحدهای تخصیص‌یافته یا مسدود را نمی‌توان حذف کرد.');
    }
    const physicalIds=hostel.roomTypes.flatMap(room=>room.physicalUnits?.map(unit=>unit.id)??[]);if(new Set(physicalIds).size!==physicalIds.length)throw new Error('شناسه واحد فیزیکی تکراری است.');
    if (hostel.media) hostel.photos = hostel.media.map(image => image.url);
    hostel.listingStatus ??= hostel.isPublished ? 'published' : 'draft';
    hostel.isPublished = hostel.listingStatus === 'published';
    if (hostel.isPublished && (!hostel.slug || publicationIssues(hostel).length)) throw new Error('اطلاعات انتشار هاستل کامل نیست.');
    const sameLocation = previous && previous.coordinates.lat === hostel.coordinates.lat && previous.coordinates.lng === hostel.coordinates.lng && previous.city === hostel.city && JSON.stringify(previous.address) === JSON.stringify(hostel.address) && hostel.coordinatesProvided !== false;
    const now = new Date(Math.max(this.now().getTime(), (Date.parse(previous?.updatedAt ?? '') || 0) + 1)).toISOString();
    hostel = { ...hostel, minPricePerNightAMD: hostel.roomTypes.length ? Math.min(...hostel.roomTypes.map(room => room.pricePerNightAMD)) : 0, verification: { status: 'unverified' }, locationVerification: sameLocation ? previous.locationVerification : { status: 'unverified' }, createdAt: previous?.createdAt ?? now, updatedAt: now };
    const index = this.state.hostels.findIndex(item => item.id === hostel.id);
    if (index >= 0) this.state.hostels[index] = hostel;
    else this.state.hostels.push(hostel);
    this.logAudit('SAVE_HOSTEL', 'HOSTEL', hostel.id, `ذخیره هاستل ${hostel.name.fa}`);
    this.persist();
  }

  public setHostelStatus(id: string, status: import('../src/types/index.js').ListingStatus) {
    this.requireAdmin();
    const hostel = this.state.hostels.find(item => item.id === id);
    if (!hostel) throw new Error('هاستل یافت نشد.');
    this.saveHostel({ ...hostel, listingStatus: status, isPublished: status === 'published' });
  }
  public setRentalStatus(id: string, status: import('../src/types/index.js').ListingStatus) {
    this.requireAdmin();
    const rental = this.state.rentals.find(item => item.id === id);
    if (!rental) throw new Error('ملک یافت نشد.');
    this.saveRental({ ...rental, status });
  }
  public toggleHostelPublished(id: string) {
    this.requireAdmin();
    const hostel = this.state.hostels.find(item => item.id === id);
    if (hostel) this.setHostelStatus(id, hostel.isPublished ? 'hidden' : 'published');
  }
  public toggleRentalAvailability(id: string) {
    this.requireAdmin();
    const rental = this.state.rentals.find(item => item.id === id);
    if (rental) this.setRentalStatus(id, rental.status === 'published' ? 'hidden' : 'published');
  }

  // Coupons
  public addCoupon(coupon: Coupon): { success: boolean; error?: string } {
    this.requireAdmin();
    const clean = coupon.code.trim().toUpperCase();
    if (!clean || !Number.isFinite(coupon.percent) || coupon.percent < 0 || coupon.percent > 100 ||
        !Number.isFinite(coupon.minAmountAMD) || coupon.minAmountAMD < 0 ||
        !Number.isInteger(coupon.maxUses) || coupon.maxUses < 0 ||
        !Number.isFinite(Date.parse(coupon.startsAt)) || !Number.isFinite(Date.parse(coupon.expiresAt)) ||
        Date.parse(coupon.expiresAt) <= Date.parse(coupon.startsAt)) {
      return { success: false, error: 'اطلاعات کد تخفیف معتبر نیست.' };
    }
    if (this.state.coupons.some(c => c.code.toUpperCase() === clean)) {
      return { success: false, error: 'این کد تخفیف قبلاً تعریف شده است.' };
    }
    this.state.coupons.unshift({ ...coupon, code: clean });
    this.logAudit('CREATE_COUPON', 'COUPON', clean, `ایجاد کد تخفیف ${clean} با ${coupon.percent}٪`);
    this.persist();
    return { success: true };
  }

  public toggleCoupon(code: string) {
    this.requireAdmin();
    const c = this.state.coupons.find(cp => cp.code.toUpperCase() === code.toUpperCase());
    if (!c) return;
    c.active = !c.active;
    this.logAudit('TOGGLE_COUPON', 'COUPON', code, `تغییر وضعیت کد ${code} به ${c.active ? 'فعال' : 'غیرفعال'}`);
    this.persist();
  }

  public editCoupon(expected:Coupon,change:Pick<Coupon,'percent'|'minAmountAMD'|'maxUses'|'startsAt'|'expiresAt'|'description'>):{success:boolean;error?:string}{
    this.requireAdmin();const coupon=this.state.coupons.find(c=>c.code.toUpperCase()===expected.code.toUpperCase());
    const fields=['percent','minAmountAMD','maxUses','usedCount','active','startsAt','expiresAt','description'] as const;
    if(!coupon||fields.some(k=>coupon[k]!==expected[k]))return {success:false,error:'اطلاعات یا قیمت تغییر کرده است؛ شرایط جدید را بررسی کنید.'};
    if(!Number.isFinite(change.percent)||change.percent<0||change.percent>100||!Number.isFinite(change.minAmountAMD)||change.minAmountAMD<0||!Number.isInteger(change.maxUses)||change.maxUses<0||change.maxUses>0&&change.maxUses<coupon.usedCount||!Number.isFinite(Date.parse(change.startsAt))||!Number.isFinite(Date.parse(change.expiresAt))||Date.parse(change.expiresAt)<=Date.parse(change.startsAt))return {success:false,error:'اطلاعات کد تخفیف معتبر نیست.'};
    // Only future eligibility changes. Historical agreements and consumed slots
    // are not touched; the existing code and usage counter remain immutable.
    Object.assign(coupon,change);this.logAudit('EDIT_COUPON','COUPON',coupon.code,`ویرایش شرایط کد تخفیف ${coupon.code}`);this.persist();return {success:true};
  }

  public deleteCoupon(code: string) {
    this.requireAdmin();
    const coupon = this.state.coupons.find(c => c.code.toUpperCase() === code.toUpperCase());
    // Bookings refer to coupons by code. Reusing a consumed code would let an
    // old cancellation decrement the new coupon's counter.
    if (coupon && coupon.usedCount > 0) throw new Error('این کد تخفیف استفاده شده است؛ به‌جای حذف، آن را غیرفعال کنید.');
    this.state.coupons = this.state.coupons.filter(c => c.code.toUpperCase() !== code.toUpperCase());
    this.logAudit('DELETE_COUPON', 'COUPON', code, `حذف کد تخفیف ${code}`);
    this.persist();
  }

  // Articles (Manual one-by-one by Admin)
  public saveArticle(article: Article) {
    this.requireAdmin();
    if (this.state.articles.some(item => item.id !== article.id && item.slug === article.slug)) throw new Error('نشانی صفحه تکراری است.');
    const idx = this.state.articles.findIndex(a => a.id === article.id);
    if (idx >= 0) {
      this.state.articles[idx] = { ...article, updatedAt: this.now().toISOString() };
    } else {
      article.id ||= this.identity('art-');
      article.createdAt = this.now().toISOString();
      article.updatedAt = this.now().toISOString();
      this.state.articles.unshift(article);
    }
    this.logAudit('SAVE_ARTICLE', 'ARTICLE', article.id, `ذخیره دستی مطلب ${article.title} با وضعیت ${article.status}`);
    this.persist();
  }

  public deleteArticle(id: string) {
    this.requireAdmin();
    this.state.articles = this.state.articles.filter(a => a.id !== id);
    this.logAudit('DELETE_ARTICLE', 'ARTICLE', id, 'حذف مقاله');
    this.persist();
  }

  // Managers
  public async createHostelManager(data: { name: string; email: string; initialPassword?: string; phone?: string; assignedHostelIds: string[] }): Promise<{ success: boolean; error?: string }> {
    this.requireAdmin();
    if (!data.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim()) || !data.initialPassword || data.initialPassword.length < 8 ||
        !data.assignedHostelIds.length || data.assignedHostelIds.some(id => !this.state.hostels.some(hostel => hostel.id === id))) {
      return { success: false, error: 'اطلاعات مدیر، هاستل یا رمز عبور معتبر نیست.' };
    }
    const credential = await createPasswordCredential(data.initialPassword);
    const clean = data.email.trim().toLowerCase();
    if (this.state.users.some(u => u.email.toLowerCase() === clean)) {
      return { success: false, error: 'کاربری با این ایمیل وجود دارد.' };
    }

    const newMgr: User = {
      id: this.identity('user-manager-'),
      email: clean,
      name: data.name.trim(),
      role: 'hostel_manager',
      phone: data.phone?.trim(),
      assignedHostelIds: data.assignedHostelIds,
      createdAt: this.now().toISOString(),
      mustChangePassword: false,
      isActive: true,
    };
    this.requireAdmin();
    this.state.credentials[newMgr.id] = credential;
    this.state.users.push(newMgr);
    this.logAudit('CREATE_MANAGER', 'USER', newMgr.id, `ایجاد حساب هاستلدار برای ${newMgr.name}`);
    this.persist();
    return { success: true };
  }

  public toggleManagerActive(userId: string) {
    this.requireAdmin();
    const u = this.state.users.find(usr => usr.id === userId);
    if (!u) return;
    if (u.role !== 'hostel_manager') return;
    u.isActive = !u.isActive;
    this.logAudit('TOGGLE_MANAGER_ACTIVE', 'USER', u.id, `تغییر وضعیت حساب ${u.name} به ${u.isActive ? 'فعال' : 'غیرفعال'}`);
    this.persist();
  }

  // Phrases
  public addPhrase(phrase: TravelPhrase) {
    this.requireAdmin();
    phrase.id = `phr-${this.uuid()}`;
    this.state.phrases.push(phrase);
    this.persist();
  }
}


