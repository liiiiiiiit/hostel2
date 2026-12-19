import { mountResidency } from './residency-routes.js';
import {releaseHeaders} from './release-http.js';
import {marketingInput,saveMarketingCampaign,adminCampaigns,adminCampaignQuery,publicCampaigns,publicCampaignQuery,couponContext,enforceCampaignCoupon,campaignQuoteBase,enforceCampaignAmendment} from './marketing.js';
import {administrationClientState} from './repository.js';
import {centralAdminSchemas,centralAdminAction} from './central-admin.js';
import {mountCentralAdmin} from './central-admin-routes.js';
import {serviceProviderSchemas,serviceProviderAction} from './service-providers.js';
import {mountServiceProviderRoutes} from './service-provider-routes.js';
import {ownerActionSchemas,rentalOwnerAction,ownerQuery,rentalOwnerState,rentalOwnerAdminState} from './rental-owners.js';
import {assertRentalAccepting,grantRentalInquiryAccess} from './rental-owner-storage.js';
import {mountRentalOwnerMedia} from './rental-owner-routes.js';
import {moderationHistoryQuery,moderationHistory,moderationQuery,moderationPage,moderationInput,moderateContent} from './moderation.js';
import {assertModerationVisible} from './moderation-storage.js';
import {recruitmentActions,recruitmentAction,recruitmentQuery,recruitmentState} from './recruitment.js';
import {seekerActionSchemas,seekerAction} from './job-seekers.js';
import {mountJobSeekerRoutes} from './job-seeker-routes.js';
import {authorizeAction,actionPolicies} from './action-authorization.js';
import {accessInput,setAccountAccess,authorizationAccounts,authorizationUser,auditAuthorization,revokeAuthorizationSessions} from './authorization.js';
import {requirePermission} from '../src/utils/authorization.js';
import {queueMediaDeletion,drainMediaDeletions} from './media-cleanup.js';
import {mountDemoRoutes} from './demo/routes.js';
import {assertRuntimeEnvironment,applicationEnvironment} from './environment.js';
import { mountServiceRoutes } from './service-routes.js';
import { ServiceError, serviceActionSchemas, serviceAction } from './services.js';
import { rentalContactIsValid, rentalScheduleIsValid } from '../src/utils/rental-inquiries.js';
import {sessionCookiePolicy} from './session-config.js';
import {scheduledWork} from './jobs.js';
import {accountSchemas,accountAction} from './accounts.js';
import {operationSchemas,operate} from './operations.js';
import express from 'express';
import { translateOnServer } from './translator.js';
import { localizeError } from './locale.js';
import { optimizeImage, storeImage, deleteStoredImage, readStoredImage, MAX_IMAGE_BYTES } from './media.js';
import { hostelSchema, rentalSchema, imageUrl } from './property-schemas.js';
import { accountEmailSchema as email, accountPasswordSchema as password } from './auth-schema.js';
import { articleSchema } from './article-schema.js';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { Database } from './database.js';
import { Store } from './domain.js';
import { verifyPassword } from './passwords.js';
import { bookingInput, bookTour, trackTour, changeTourBooking, tourBookingStatus } from './tour-bookings.js';
import { saveTour, deleteTour, tourInput } from './tours.js';
import { applyForJob, applicationInput, applicationProgress, applicationStatus, reviewApplication } from './job-applications.js';
import { saveProvider, providerInput, providerUser } from './provider-accounts.js';
import { deleteJob, saveJob, jobInput } from './job-postings.js';
import { visibleState, sessionUser, imageIsReferenced } from './repository.js';
import { enqueueBookingNotification, deliverNotifications } from './notifications.js';
import type { ActionResult, User } from '../src/types/index.js';
import { addCalendarDays, yerevanToday } from '../src/utils/dates.js';
import { calculateNights } from '../src/utils/pricing.js';

const text = z.string().trim().min(1).max(500);
const optionalText = z.string().max(5000).optional();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value);
const positive = z.number().int().min(1).max(100);
const status = z.enum(['pending','confirmed','rejected','cancelled','expired','completed','no_show']);
const scores = z.object({ cleanliness: z.number().int().min(1).max(5), safety: z.number().int().min(1).max(5), staff: z.number().int().min(1).max(5), location: z.number().int().min(1).max(5) });
const coordinates = z.object({ lat: z.number().finite().min(-90).max(90), lng: z.number().finite().min(-180).max(180) });

export const schemas = {
  saveMarketingCampaign:z.tuple([marketingInput]),
  setAccountAccess:z.tuple([accessInput]),
  ...serviceActionSchemas,
  ...seekerActionSchemas,
  ...recruitmentActions,
  bookTour: z.tuple([bookingInput]),
  trackTour: z.tuple([z.uuid()]),
  changeTourBooking: z.tuple([z.uuid(),tourBookingStatus,tourBookingStatus]),
  saveTour: z.tuple([tourInput]),
  deleteTour: z.tuple([z.uuid(), z.number().int().positive()]),
  applyForJob: z.tuple([applicationInput]),
  trackApplication: z.tuple([z.uuid()]),
  ...ownerActionSchemas,
  ...serviceProviderSchemas,
  ...centralAdminSchemas,
  moderateContent:z.tuple([moderationInput]),
  reviewApplication: z.tuple([z.uuid(),applicationStatus,applicationStatus]),
  saveProvider: z.tuple([providerInput]),
  deleteJob: z.tuple([z.uuid(),z.number().int().positive()]),
  saveJob: z.tuple([jobInput]),
  ...operationSchemas,...accountSchemas,
  translateText:z.tuple([z.string().trim().min(1).max(2000),z.enum(['auto','fa','en','ru','hy']),z.enum(['fa','en','ru','hy'])]),
  login: z.tuple([email, password]), logout: z.tuple([]),
  registerTraveler: z.tuple([text, email, optionalText.nullable(), password]),
  createBooking: z.tuple([z.object({ acceptedTerms:z.literal(true), expectedHostelUpdatedAt:z.string().min(1).max(100), idempotencyKey:z.uuid(), language:z.enum(['fa','en','ru','hy']).optional(),searchContext:z.object({city:text.optional(),district:text.optional(),type:z.string().max(50).optional(),budget:z.number().min(0).max(100000000000).optional(),amenities:z.array(z.enum(['kitchen','metro','monthly','24h','elevator','coworking','tonight'])).max(10).optional()}).optional(),actualArrivalDate:date.optional(),arrivalMode:z.enum(['previous_night','standard','early_check_in']).optional(),selectedServiceIds:z.array(text).max(30).optional(), hostelId: text, roomTypeId: text, guestName: text, contactType: z.enum(['phone','email']), guestContact: text, checkIn: date, checkOut: date, guestsCount: positive, quantity: positive, estimatedArrivalTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(), specialRequests: optionalText, isLowerBunkRequested: z.boolean().optional(), isImmediateArrival: z.boolean().optional(), couponCode: optionalText, expectedFinalAmountAMD:z.number().int().nonnegative().optional() }).refine(value => calculateNights(value.checkIn, value.checkOut) >= 1 && calculateNights(value.checkIn, value.checkOut) <= 90 && value.checkIn >= (value.arrivalMode==='previous_night'&&value.actualArrivalDate===yerevanToday()?addCalendarDays(yerevanToday(),-1):yerevanToday()) && value.checkOut <= addCalendarDays(yerevanToday(),89), 'Invalid stay dates').refine(value => value.contactType !== 'email' || z.email().safeParse(value.guestContact).success, 'Invalid contact')]),
  updateBookingStatus: z.tuple([text, status, optionalText]),
  cancelBookingByGuest: z.tuple([text, z.string().trim().min(1).max(1000)]), reportEntranceIssue: z.tuple([text, z.string().max(2000)]),
  submitReview: z.tuple([text, z.number().int().min(1).max(5), z.string().trim().min(1).max(3000), scores.optional()]),
  createRentalInquiry: z.tuple([z.object({ requestId:z.uuid().optional(),shareWithOwner:z.boolean().optional(), propertyId: text, guestName: text, contact: text.refine(rentalContactIsValid,'Invalid contact'), requestType: z.enum(['rent','visit']), desiredStartDate: date.optional(), desiredDurationText: optionalText, proposedVisitDate: optionalText, residentsCount: positive, notes: optionalText })]),
  setCapacity: z.tuple([text, text, date, z.number().int().min(0).max(100)]),
  setVerification: z.tuple([z.enum(['hostel','rental']), text, z.boolean(), z.string().max(1000)]),
  checkCoupon: z.tuple([text, z.number().min(0),couponContext.optional()]),
  saveHostel: z.tuple([hostelSchema, z.string().min(1).max(100).optional()]), saveRental: z.tuple([rentalSchema, z.string().min(1).max(100).optional()]), setHostelStatus: z.tuple([text, z.enum(['draft','published','hidden','archived'])]), setRentalStatus: z.tuple([text, z.enum(['draft','published','hidden','archived'])]), toggleHostelPublished: z.tuple([text]), toggleRentalAvailability: z.tuple([text]),
  createHostelManager: z.tuple([z.object({ name: text, email, initialPassword: password, phone: optionalText, assignedHostelIds: z.array(text).min(1) })]),
  toggleManagerActive: z.tuple([text]),
  addCoupon: z.tuple([z.object({ code: text, percent: z.number().min(0).max(100), minAmountAMD: z.number().min(0), maxUses: z.number().int().min(0), usedCount: z.literal(0), active: z.boolean(), startsAt: text, expiresAt: text, description: z.string().max(1000) })]),
  editCoupon:z.tuple([z.object({code:text,percent:z.number().min(0).max(100),minAmountAMD:z.number().min(0),maxUses:z.number().int().min(0),usedCount:z.number().int().min(0),active:z.boolean(),startsAt:text,expiresAt:text,description:z.string().max(1000)}),z.object({percent:z.number().min(0).max(100),minAmountAMD:z.number().min(0),maxUses:z.number().int().min(0),startsAt:text,expiresAt:text,description:z.string().max(1000)})]),
  toggleCoupon: z.tuple([text]), deleteCoupon: z.tuple([text]),
  moderateReview: z.tuple([text, z.enum(['approved','rejected']), optionalText]),
  updateRentalInquiryStatus: z.tuple([text, z.enum(['pending_review','coordinating','proposed_terms','agreed','rejected','cancelled','completed']), optionalText]),
  saveArticle: z.tuple([articleSchema]),
  deleteArticle: z.tuple([text]), notificationStatus: z.tuple([]), sendNotifications: z.tuple([]),
  updateHostelLocation: z.tuple([text, coordinates.extend({ verified: z.boolean(), note: z.string().trim().max(1000).optional() })]),
  updateArrivalGuide: z.tuple([text, z.object({ addressArmenianForTaxi: z.string().max(1000), directionsFa: z.string().max(5000), directionsHy: z.string().max(5000), directionsEn:z.string().max(5000).optional(),directionsRu:z.string().max(5000).optional(), entrancePhoto: z.union([z.literal(''),imageUrl]), floorAndDoorCode: z.string().max(500), phone: z.string().max(100) })]),
};
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const parseCookies = (value = '') => Object.fromEntries(value.split(';').filter(part => part.includes('=')).map(part => { const split = part.indexOf('='); return [part.slice(0, split).trim(), part.slice(split + 1)]; }));

export function createApi(database: Database) {
  assertRuntimeEnvironment();
  for(const action of Object.keys(schemas))if(!actionPolicies[action])throw Error('Missing authorization policy: '+action);
  const app = express();
  app.disable('x-powered-by');
  app.use((req,res,next)=>{releaseHeaders(req,res);next();});
  app.get('/api/environment',(_req,res)=>res.set('Cache-Control','no-store').json({environment:applicationEnvironment(),demoTools:applicationEnvironment()==='staging'&&process.env.DEMO_TOOLS_ENABLED==='true'}));
  app.get('/api/health',async(_req,res)=>{try{await database.sqlTransaction(tx=>tx.execute('SELECT 1'),'read');res.set('Cache-Control','no-store').json({status:'ok'});}catch{res.set('Cache-Control','no-store').status(503).json({status:'unavailable'});}});
  if (process.env.VERCEL) app.set('trust proxy', 1);
  else if (process.env.TRUST_PROXY === 'loopback') app.set('trust proxy', 'loopback');
  app.use(express.json({ limit: '1mb' }));
  const {secure: secureCookie, name: cookieName} = sessionCookiePolicy();
  app.use(['/api','/api/app'], (_req, res, next) => { res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' }); next(); });
  const paths = ['/api', '/api/app'];
  const session = async (req: express.Request, tx: import('@libsql/client').Transaction): Promise<User | null> => {
    const token = parseCookies(req.headers.cookie)[cookieName];
    if (!token) return null;
    return sessionUser(tx,digest(token));
  };
  app.get('/api/admin/account-access',async(req,res,next)=>{try{res.json(await database.sqlTransaction(async tx=>{const accounts=await authorizationAccounts(tx,await session(req,tx));const events=(await tx.execute('SELECT id,target_id,reason,created_at FROM authorization_events ORDER BY created_at DESC,id LIMIT 100')).rows;return {accounts,events};},'read'));}catch(e){next(e);}});
  app.get('/api/admin/moderation/history',async(req,res,next)=>{try{const query=moderationHistoryQuery.parse(req.query);res.json(await database.sqlTransaction(async tx=>moderationHistory(tx,await session(req,tx),query),'read'));}catch(e){next(e);}});
  app.get('/api/admin/moderation',async(req,res,next)=>{try{const query=moderationQuery.parse(req.query);res.json(await database.sqlTransaction(async tx=>moderationPage(tx,await session(req,tx),query),'read'));}catch(e){next(e);}});
  app.get('/api/rental-owner',async(req,res,next)=>{try{const q=ownerQuery.parse(req.query);res.json(await database.sqlTransaction(async tx=>rentalOwnerState(tx,await session(req,tx),q),'read'));}catch(e){next(e);}});
  app.get('/api/admin/rental-owners',async(req,res,next)=>{try{res.json(await database.sqlTransaction(async tx=>rentalOwnerAdminState(tx,await session(req,tx)),'read'));}catch(e){next(e);}});
  app.get('/api/recruitment',async(req,res,next)=>{try{const query=recruitmentQuery.parse(req.query);res.json(await database.sqlTransaction(async tx=>recruitmentState(tx,await session(req,tx),query),'read'));}catch(e){next(e);}});
  mountRentalOwnerMedia(app,database,session);
  mountJobSeekerRoutes(app,database,session);
  mountCentralAdmin(app,database,session);
  mountResidency(app,database,session);
  app.get('/api/marketing',async(req,res,next)=>{try{const q=publicCampaignQuery.parse(req.query);res.set('Cache-Control','no-store').json(await database.sqlTransaction(tx=>publicCampaigns(tx,q),'read'));}catch(e){next(e);}});
  app.get('/api/admin/marketing',async(req,res,next)=>{try{const q=adminCampaignQuery.parse(req.query);res.set('Cache-Control','no-store').json(await database.sqlTransaction(async tx=>adminCampaigns(tx,await session(req,tx),q),'read'));}catch(e){next(e);}});
  mountServiceProviderRoutes(app,database,session);
  mountServiceRoutes(app,database,session);
  mountDemoRoutes(app,database,session);
  app.get(paths, async (req, res, next) => {
    if (!req.query.media) { next(); return; }
    if (typeof req.query.media !== 'string' || !/^[a-f0-9-]{36}$/.test(req.query.media)) { res.sendStatus(404); return; }
    try {
      const asset = await database.sqlTransaction(async tx => (await tx.execute({ sql:'SELECT * FROM media_assets WHERE id=?', args:[String(req.query.media)] })).rows[0],'read');
      if (!asset || asset.backend !== 'local') { res.sendStatus(404); return; }
      res.type('webp').set('Cache-Control','public, max-age=86400').send(await readStoredImage(String(asset.storage_key)));
    } catch { res.sendStatus(404); }
  });
  app.post(paths, express.raw({ type:['image/jpeg','image/png','image/webp'], limit:MAX_IMAGE_BYTES }), async (req, res, next) => {
    if (!req.query.upload && !req.query.deleteMedia) { next(); return; }
    try {
      if (req.headers['x-requested-with'] !== 'YerevanHub' || req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) { res.sendStatus(403); return; }
      const actor = await database.sqlTransaction(async tx => {
        const user = await session(req,tx);
        requirePermission(user,'media.manage');
        const bucket = `media:${user.id}:${Math.floor(Date.now()/60000)}`;
        await tx.execute({sql:'INSERT INTO rate_limits(key,count,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1',args:[bucket,Date.now()+60000]});
        const rate = await tx.execute({sql:'SELECT count FROM rate_limits WHERE key=?',args:[bucket]});
        if (Number(rate.rows[0].count) > 30) throw new Error('تعداد درخواست زیاد است؛ یک دقیقه صبر کنید.');
        return user;
      });
      if (req.query.deleteMedia) {
        const id = z.uuid().parse(req.query.deleteMedia);
        await database.sqlTransaction(async tx => {
          requirePermission(await session(req,tx),'media.manage');
          const asset = (await tx.execute({sql:'SELECT * FROM media_assets WHERE id=?',args:[id]})).rows[0];
          if (asset) {
            if(await imageIsReferenced(tx,String(asset.url)))throw new Error('ابتدا تصویر را از ملک جدا و تغییرات را ذخیره کنید.');
            await queueMediaDeletion(tx,asset);
          }
        });
        const cleanup=await drainMediaDeletions(database,id);
        res.json({success:true,cleanupPending:cleanup.pending>0}); return;
      }
      if (!Buffer.isBuffer(req.body)) throw new Error('فایل تصویر معتبر ارسال کنید.');
      const bytes = await optimizeImage(req.body,String(req.headers['content-type']).split(';')[0]);
      const id = crypto.randomUUID();
      const stored = await storeImage(id,bytes);
      try {
        await database.sqlTransaction(async tx=> {
          requirePermission(await session(req,tx),'media.manage');
          await tx.execute({sql:'INSERT INTO media_assets VALUES(?,?,?,?,?,?,?)',args:[id,stored.url,stored.key,stored.backend,bytes.length,actor.id,new Date().toISOString()]});
        });
      } catch(error) { await deleteStoredImage({backend:stored.backend,storage_key:stored.key}); throw error; }
      res.json({success:true,image:{id,url:stored.url,alt:{fa:'',en:'',ru:'',hy:''}}});
    } catch(error) { next(error); }
  });
  app.get(paths, async (req, res, next) => {
    try {
      if (req.query.worker === 'notifications') {
        if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) { res.status(401).json({ error: 'Unauthorized' }); return; }
        res.json(await scheduledWork(database)); return;
      }
      const data = await database.sqlTransaction(async tx => {
        const actor = await session(req,tx);
        return administrationClientState(tx,actor,database.demo,String(req.headers['x-booking-token']??''),String(req.headers['x-inquiry-token']??''),String(req.headers['x-admin-workspace']??''));
      },'read');
      res.json({ state: data });
    } catch (error) { next(error); }
  });
  app.post(paths, async (req, res, next) => {
    try {
      const origin = req.headers.origin;
      if (req.headers['x-requested-with'] !== 'YerevanHub' || (origin && new URL(origin).host !== req.headers.host)) { res.status(403).json({ success: false, error: 'Origin not allowed' }); return; }
      const envelope = z.object({ action: z.enum(Object.keys(schemas) as [keyof typeof schemas, ...Array<keyof typeof schemas>]), args: z.array(z.unknown()) }).parse(req.body);
      // Commit the attempt independently: validation or business-operation
      // rollbacks must not reset password guessing and mutation limits.
      const limit = await database.sqlTransaction(async tx => {
        const now = Date.now();
        const bucket = digest(`${req.ip ?? req.socket.remoteAddress ?? 'unknown'}:${envelope.action}`);
        await tx.execute({ sql: 'DELETE FROM rate_limits WHERE expires_at<=?', args: [now] });
        await tx.execute({ sql: 'INSERT INTO rate_limits(key,count,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1', args: [bucket, now + 60_000] });
        const rate = (await tx.execute({ sql: 'SELECT count,expires_at FROM rate_limits WHERE key=?', args: [bucket] })).rows[0];
        return { count: Number(rate.count), retryAfter: Math.max(1, Math.ceil((Number(rate.expires_at) - now) / 1000)) };
      });
      const max = ['login','registerTraveler','translateText','requestPasswordRecovery','resetPassword','requestEmailVerification','verifyEmail','changePassword','checkCoupon'].includes(envelope.action) ? 10 : ['requestService','applyForJob','bookTour','createBooking','createRentalInquiry'].includes(envelope.action) ? 5 : 60;
      if (limit.count > max) {
        res.set('Retry-After', String(limit.retryAfter)).status(429).json({ success: false, error: localizeError('تعداد درخواست زیاد است؛ یک دقیقه صبر کنید.', req.headers['x-app-language']) });
        return;
      }
      const args = schemas[envelope.action].parse(envelope.args) as unknown[];
      const result = await database.transaction(async (state, tx) => {
        const now = Date.now();
        let actor = await session(req,tx);
        authorizeAction(actor,envelope.action);
        const accessBefore=envelope.action==='toggleManagerActive'?state.users.find(u=>u.id===args[0])?.isActive:undefined;
        const store = new Store(state, true); store.getState().currentUser = actor;
        const before = new Map(state.bookings.map(b => [b.id, b.status]));
        store.expirePendingBookings();
        if(envelope.action==='createBooking') {
          const input=args[0] as z.infer<typeof schemas.createBooking>[0];
          if(!(await tx.execute({sql:'SELECT id FROM bookings WHERE idempotency_key=?',args:[input.idempotencyKey]})).rows.length){await assertModerationVisible(tx,'hostel',input.hostelId);if(input.couponCode&&await enforceCampaignCoupon(tx,actor,input.couponCode,input)&&input.expectedFinalAmountAMD===undefined)throw new Error('اطلاعات یا قیمت تغییر کرده است؛ شرایط جدید را بررسی کنید.');}
        }
        if(envelope.action==='deleteCoupon'&&(await tx.execute({sql:'SELECT 1 FROM marketing_campaigns WHERE coupon_code=? COLLATE NOCASE',args:[String(args[0])]})).rows.length)throw new Error('اطلاعات واردشده معتبر نیست.');
        let rentalRetry: {keyHash:string;fingerprint:string}|undefined;
        if(envelope.action==='createRentalInquiry'){
          const input=args[0] as z.infer<typeof schemas.createRentalInquiry>[0];
          if(input.requestId){
            rentalRetry={keyHash:digest(input.requestId),fingerprint:digest(JSON.stringify([input.requestId,actor?.id??null,input.propertyId,input.guestName,input.contact,input.requestType,input.desiredStartDate??null,input.desiredDurationText??null,input.proposedVisitDate??null,input.residentsCount,input.notes??null,!!input.shareWithOwner]))};
            const retry=(await tx.execute({sql:'SELECT r.request_fingerprint,i.id,i.private_token,EXISTS(SELECT 1 FROM rental_owner_inquiry_access a WHERE a.inquiry_id=i.id) AS shared FROM rental_owner_inquiry_requests r JOIN rental_inquiries i ON i.id=r.inquiry_id WHERE r.key_hash=?',args:[rentalRetry.keyHash]})).rows[0];
            if(retry){
              if(retry.request_fingerprint!==rentalRetry.fingerprint)throw new Error('اطلاعات واردشده معتبر نیست.');
              const token=String(retry.private_token), receiptState=await visibleState(tx,actor,database.demo,'',token);
              const receipt=receiptState.rentalInquiries.find(i=>i.id===retry.id);
              if(!receipt)throw new Error('اطلاعات واردشده معتبر نیست.');
              const {adminNotes:_notes,...inquiry}=receipt;
              const responseState=await administrationClientState(tx,actor,database.demo,'',token,String(req.headers['x-admin-workspace']??''));
              return {success:true,inquiry:{...inquiry,shareWithOwner:!!retry.shared},dispatch:false,state:responseState};
            }
          }
          if(!rentalScheduleIsValid(input))throw new Error('تاریخ یا مدت درخواست اجاره و بازدید معتبر نیست.');
          await assertModerationVisible(tx,'rental',input.propertyId);await assertRentalAccepting(tx,input.propertyId);
        }
        let actionResult: ActionResult = { success: true };
        if(envelope.action==='setAccountAccess'){
          await setAccountAccess(tx,actor,args[0] as z.infer<typeof accessInput>);
          actor=await session(req,tx);store.getState().currentUser=actor;
          if(!actor)res.cookie(cookieName,'',{httpOnly:true,secure:secureCookie,sameSite:'lax',path:'/',maxAge:0});
        } else if (envelope.action === 'login') {
          const [address, passwordValue] = args as [string, string];
          const user = state.users.find(user => user.email.toLowerCase() === address && user.isActive);
          // A dummy hash derivation makes nonexistent accounts take the same path.
          const credential = user && state.credentials[user.id];
          const valid = await verifyPassword(passwordValue, credential || { salt: 'unregistered-account', hash: '0'.repeat(64) });
          if (!user || !valid) actionResult = { success: false, error: 'ایمیل یا رمز عبور نادرست است.' };
          else { actor = await providerUser(tx,user); store.getState().currentUser = actor; actionResult = { success: true, user:actor! }; }
        } else if (envelope.action === 'logout') {
          actor = null; store.getState().currentUser = null;
          const token = parseCookies(req.headers.cookie)[cookieName];
          if (token) await tx.execute({ sql: 'DELETE FROM sessions WHERE token_hash=?', args: [digest(token)] });
          res.cookie(cookieName, '', { httpOnly: true, secure: secureCookie, sameSite: 'lax', path: '/', maxAge: 0 });
        } else if(envelope.action==='saveMarketingCampaign'){
          actionResult=await saveMarketingCampaign(tx,actor,args[0] as z.infer<typeof marketingInput>);
        } else if(envelope.action in centralAdminSchemas){
          actionResult=await centralAdminAction(tx,actor,envelope.action as keyof typeof centralAdminSchemas,args);
        } else if(envelope.action in serviceProviderSchemas){
          actionResult=await serviceProviderAction(tx,actor,envelope.action as keyof typeof serviceProviderSchemas,args);
        } else if(envelope.action in ownerActionSchemas){
          actionResult=await rentalOwnerAction(tx,actor,envelope.action as keyof typeof ownerActionSchemas,args);
        } else if(envelope.action==='moderateContent'){
          actionResult=await moderateContent(tx,actor,args[0]);
        } else if (envelope.action in recruitmentActions) {
          actionResult=await recruitmentAction(tx,actor,envelope.action as keyof typeof recruitmentActions,args);
        } else if (envelope.action in seekerActionSchemas) {
          actionResult = await seekerAction(tx,actor,envelope.action as keyof typeof seekerActionSchemas,args);
        } else if (envelope.action in serviceActionSchemas) {
          actionResult = await serviceAction(tx,actor,envelope.action as keyof typeof serviceActionSchemas,args);
        } else if (envelope.action === 'bookTour') {
          actionResult.tourReference = await bookTour(tx, args[0] as z.infer<typeof bookingInput>);
        } else if (envelope.action === 'trackTour') {
          actionResult.tourStatus = await trackTour(tx, String(args[0]));
        } else if (envelope.action === 'changeTourBooking') {
          await changeTourBooking(tx, actor, String(args[0]), tourBookingStatus.parse(args[1]), tourBookingStatus.parse(args[2]));
        } else if (envelope.action === 'saveTour') {
          await saveTour(tx, actor, args[0] as z.infer<typeof tourInput>);
        } else if (envelope.action === 'deleteTour') {
          await deleteTour(tx, actor, args[0] as string, args[1] as number);
        } else if (envelope.action === 'applyForJob') {
          actionResult.applicationReference = await applyForJob(tx, args[0] as z.infer<typeof applicationInput>,actor);
        } else if (envelope.action === 'trackApplication') {
          actionResult.applicationStatus = await applicationProgress(tx, String(args[0]));
        } else if (envelope.action === 'reviewApplication') {
          await reviewApplication(tx, actor, String(args[0]), applicationStatus.parse(args[1]), applicationStatus.parse(args[2]));
        } else if (envelope.action === 'saveProvider') {
          await saveProvider(tx,actor,args[0] as z.infer<typeof providerInput>);
        } else if (envelope.action === 'deleteJob') {
          await deleteJob(tx,actor,String(args[0]),Number(args[1]));
        } else if (envelope.action === 'saveJob') {
          await saveJob(tx, actor, args[0] as z.infer<typeof jobInput>);
        } else if(envelope.action in accountSchemas){
          actionResult=await accountAction(store.getState(),tx,envelope.action as keyof typeof accountSchemas,args);actor=await providerUser(tx,store.getState().currentUser);
          if(!actor)res.cookie(cookieName,'',{httpOnly:true,secure:secureCookie,sameSite:'lax',path:'/',maxAge:0});
        } else if(envelope.action in operationSchemas){
          actionResult=await operate(store,envelope.action as keyof typeof operationSchemas,args);
          if(actionResult.success&&envelope.action==='requestBookingChange'&&actionResult.proposal){const p=actionResult.proposal,b=store.getState().bookings.find(b=>b.id===p.bookingId);if(b?.couponCode&&p.pricing.discountSource==='coupon')await enforceCampaignAmendment(tx,b.couponCode,b.hostelId,b.roomTypeId,p.checkIn,p.checkOut,p.pricing.breakdown.accommodationAMD);}
          if(actionResult.success&&envelope.action==='applyBookingChange'){const p=store.getState().bookingChanges?.find(p=>p.id===args[0]),b=store.getState().bookings.find(b=>b.id===p?.bookingId);if(b?.couponCode)await enforceCampaignAmendment(tx,b.couponCode,b.hostelId,b.roomTypeId,b.checkIn,b.checkOut,b.baseAmountAMD);}
        } else if(envelope.action==='translateText'){
          const [text,source,target]=args as [string,'auto'|'fa'|'en'|'ru'|'hy','fa'|'en'|'ru'|'hy'];
          return {success:true,translationInput:{text,source,target}};
        } else if (envelope.action === 'checkCoupon') {
          const { validateCoupon } = await import('../src/utils/pricing.js');
          const coupon = state.coupons.find(c => c.code.toUpperCase() === String(args[0]).trim().toUpperCase());
          const ctx=args[2] as z.infer<typeof couponContext>|undefined;
          const bound=await enforceCampaignCoupon(tx,actor,String(args[0]),ctx);
          const checked = validateCoupon(String(args[0]),bound&&ctx?await campaignQuoteBase(tx,ctx):Number(args[1]), coupon);
          actionResult = { success: checked.valid, error: checked.valid ? undefined : checked.message, coupon: checked.valid ? coupon : undefined };
        } else if (envelope.action === 'sendNotifications') {
          if (actor?.role !== 'admin') { res.status(403); return { success: false, error: 'دسترسی مجاز نیست.' }; }
          return { success: true, runWorker: true };
        } else if (envelope.action === 'notificationStatus') {
          if (actor?.role !== 'admin') { res.status(403); return { success: false, error: 'دسترسی مجاز نیست.' }; }
          const rows = await tx.execute('SELECT status, COUNT(*) AS count FROM outbox GROUP BY status');
          return { success: true, notifications: rows.rows, configured: { email: Boolean(process.env.RESEND_API_KEY && process.env.NOTIFICATION_FROM), telegram: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) } };
        } else {
          if(envelope.action==='updateBookingStatus'){const b=store.getState().bookings.find(b=>b.id===args[0]);if(b&&args[1]==='completed'&&(!b.checkedInAt||!b.checkedOutAt))throw new Error('ورود و خروج واقعی را از بخش پذیرش ثبت کنید.');if(b&&args[1]==='no_show'&&(b.checkedInAt||b.checkIn>yerevanToday()))throw new Error('وضعیت عدم حضور معتبر نیست.');if(['rejected','cancelled','no_show'].includes(String(args[1]))&&!String(args[2]??'').trim())throw new Error('دلیل تغییر وضعیت الزامی است.');}
          if (envelope.action === 'submitReview') {
            const booking = store.getBookingByToken(String(args[0]));
            if (!booking || booking.checkOut > new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Yerevan' })) return { success: false, error: 'پس از پایان اقامت می‌توانید نظر بدهید.' };
          }
          // The schema allowlist is the only surface exposed to callers; no arbitrary method/state mutation.
          const method = store[envelope.action as keyof Store];
          if (typeof method !== 'function') throw new Error('Unsupported action');
          const returned = await (method as (...values: unknown[]) => unknown).apply(store, args);
          if (returned && typeof returned === 'object') actionResult = returned as ActionResult;
          if (envelope.action === 'registerTraveler' && actionResult.success) actor = actionResult.user ?? null;
        }
        if (['login','registerTraveler'].includes(envelope.action) && actionResult.success && actor) {
          const token = randomBytes(32).toString('hex');
          const previous = parseCookies(req.headers.cookie)[cookieName];
          if (previous) await tx.execute({ sql: 'DELETE FROM sessions WHERE token_hash=?', args: [digest(previous)] });
          await tx.execute({ sql: 'DELETE FROM sessions WHERE expires_at<?', args: [now] });
          await tx.execute({ sql: 'INSERT INTO sessions VALUES(?,?,?)', args: [digest(token), actor.id, now + 7 * 86400000] });
          res.cookie(cookieName, token, { httpOnly: true, secure: secureCookie, sameSite: 'lax', path: '/', maxAge: 7 * 86400000 });
        }
        if(actionResult.error)actionResult.error=localizeError(actionResult.error,req.headers['x-app-language']);
        Object.assign(state, store.getState());
        if (envelope.action === 'toggleManagerActive') {
          const user = state.users.find(user => user.id === args[0]);
          if (user && accessBefore!==user.isActive) {await revokeAuthorizationSessions(tx,user.id);await auditAuthorization(tx,actor!.id,user.id,{isActive:accessBefore},{isActive:user.isActive},'manager_activation_changed');}
        }
        const additional=envelope.action==='reportEntranceIssue'?state.bookings.find(b=>b.privateToken===args[0]):['createSupportThread','replySupportThread','resolveSupportThread'].includes(envelope.action)&&actionResult.thread?state.bookings.find(b=>b.id===actionResult.thread!.bookingId):['requestBookingChange','applyBookingChange','rejectBookingChange'].includes(envelope.action)?state.bookings.find(b=>b.id===(actionResult.proposal?.bookingId??state.bookingChanges?.find(change=>change.id===args[0])?.bookingId)):undefined;
        if(additional)await enqueueBookingNotification(tx,state,additional,envelope.action.includes('Support')||envelope.action==='reportEntranceIssue'?'support':'change');
        const changed = state.bookings.filter(booking => before.get(booking.id) !== booking.status);
        for (const booking of changed) await enqueueBookingNotification(tx, state, booking);
        const bookingToken = actionResult.booking?.privateToken ?? String(req.headers['x-booking-token'] ?? '');
        const inquiryToken = actionResult.inquiry?.privateToken ?? String(req.headers['x-inquiry-token'] ?? '');
        await database.flush(state,tx);
        if(envelope.action==='createRentalInquiry'&&actionResult.success&&actionResult.inquiry){
          actionResult.inquiry.shareWithOwner=await grantRentalInquiryAccess(tx,actionResult.inquiry.id,!!(args[0] as {shareWithOwner?:boolean}).shareWithOwner);
          if(rentalRetry)await tx.execute({sql:'INSERT INTO rental_owner_inquiry_requests(key_hash,request_fingerprint,inquiry_id) VALUES(?,?,?)',args:[rentalRetry.keyHash,rentalRetry.fingerprint,actionResult.inquiry.id]});
          await database.flush(state,tx);
        }
        if(envelope.action==='createHostelManager'&&actionResult.success){const created=state.users.find(u=>u.email.toLowerCase()===String((args[0] as {email:string}).email).toLowerCase());if(created)await auditAuthorization(tx,actor!.id,created.id,null,{role:created.role,assignedHostelIds:created.assignedHostelIds,isActive:created.isActive},'manager_created');}
        actor=await authorizationUser(tx,actor);
        const responseState = await administrationClientState(tx, actor, database.demo, bookingToken, inquiryToken,String(req.headers['x-admin-workspace']??''));
        // Use the same redaction for action payloads and state, including retries
        // that return an existing booking with staff and finance history.
        if (actionResult.booking) actionResult = { ...actionResult, booking: responseState.bookings.find(booking => booking.id === actionResult.booking!.id) };
        return { ...actionResult, dispatch: (changed.length > 0||!!additional) && !database.demo, state: responseState };
      },{action:envelope.action,args,sessionHash:parseCookies(req.headers.cookie)[cookieName] ? digest(parseCookies(req.headers.cookie)[cookieName]) : undefined});
      if('translationInput' in result&&result.translationInput){res.json({success:true,translation:await translateOnServer(result.translationInput)});return;}
      if ('runWorker' in result) { res.json({ success: true, ...await deliverNotifications(database) }); return; }
      // The accepted operation and its outbox are committed. Respond before any
      // optional provider call so a 15-second outage cannot time out the client.
      res.json(result);
      if ('dispatch' in result && result.dispatch) {
        // Failure to deliver never rolls back an accepted booking; retries remain in the durable outbox.
        try { await deliverNotifications(database); } catch { /* Scheduler/admin can retry. */ }
      }
    } catch (error) { next(error); }
  });
  app.use((error: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (error && typeof error === 'object' && 'type' in error && error.type === 'entity.too.large') { res.status(413).json({success:false,error:localizeError('حجم فایل بیش از حد مجاز است.',req.headers['x-app-language'])}); return; }
    if(error&&typeof error==='object'&&'type' in error&&error.type==='entity.parse.failed'){res.status(400).json({success:false,error:localizeError('اطلاعات واردشده معتبر نیست.',req.headers['x-app-language'])});return;}
    if (error instanceof ServiceError) { res.status(error.status).json({success:false,error:error.localized(req.headers['x-app-language'])}); return; }
    if (error instanceof z.ZodError) { res.status(400).json({ success: false, error: localizeError('اطلاعات واردشده معتبر نیست.',req.headers['x-app-language']) }); return; }
    if (error instanceof Error && /[\u0600-\u06ff]/.test(error.message) && !error.message.includes('SQL')) { res.status(error.message === 'دسترسی مجاز نیست.' ? 403 : error.message.includes('ترجمه') ? 503 : 400).json({ success: false, error: localizeError(error.message,req.headers['x-app-language']) }); return; }
    const forbidden = error instanceof Error && error.message === 'دسترسی مجاز نیست.';
    res.status(forbidden ? 403 : 500).json({ success: false, error:localizeError(forbidden ? 'دسترسی مجاز نیست.' : 'سرویس در دسترس نیست. تنظیمات سرور را بررسی کنید.',req.headers['x-app-language']) });
  });
  return app;
}
