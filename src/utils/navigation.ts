export interface Route { view: string; params: Record<string, string | number> }
const pages: Record<string, string> = { residency:'residency', 'residency-applicant':'residency-account', 'residency-specialist':'residency-specialist', 'service-provider':'service-provider', 'rental-owner':'rental-owner', 'job-seeker':'job-seeker', services:'services', tours:'tours', 'tour-organizer':'tour-organizer', jobs:'jobs', employer:'employer', recommendations:'recommendations',home: '', hostels: 'hostels', rentals: 'rentals', guide: 'guide', translator: 'translator', admin: 'admin', manager: 'manager', account: 'account', saved: 'saved', about: 'about', contact: 'contact', rules: 'rules', privacy: 'privacy' };
const records: Record<string, { segment: string; parameter: string }> = { 'residency-detail':{segment:'residency-service',parameter:'slug'}, 'service-track':{segment:'service-request',parameter:'reference'}, 'service-detail': {segment:'service',parameter:'slug'}, 'hostel-detail': { segment: 'hostel', parameter: 'id' }, 'rental-detail': { segment: 'rental', parameter: 'id' }, 'article-detail': { segment: 'article', parameter: 'slug' }, 'booking-track': { segment: 'booking', parameter: 'token' }, 'rental-track': { segment: 'rental-request', parameter: 'token' } };
const searchKeys = ['serviceSlug','category','search','language_spoken','verified','featured','jobId','tourId','city','district','type','checkIn','checkOut','guests', 'roomTypeId','budget','amenities','arrivalTime','arrivalMode','actualArrivalDate'];
export function routeHash(view: string, params: Record<string, unknown> = {}): string {
  const record = records[view];
  const path = record ? `${record.segment}/${encodeURIComponent(String(params[record.parameter] ?? ''))}` : pages[view];
  if (path === undefined) return '#/not-found';
  const query = new URLSearchParams();
  for (const key of searchKeys) if (params[key] !== undefined && params[key] !== '') query.set(key, String(params[key]));
  return `#/${path}${query.size ? `?${query}` : ''}`;
}
export function parseRoute(hash: string): Route {
  try {
    const raw = hash.replace(/^#\/?/, '');
    const [path, query = ''] = raw.split('?');
    const params: Route['params'] = {};
    const search = new URLSearchParams(query);
    for (const key of searchKeys) { const value = search.get(key); if (value) params[key] = value; }
    if(params.budget!==undefined){const amount=Number(params.budget);if(Number.isFinite(amount)&&amount>=0&&amount<=100000000000)params.budget=amount;else delete params.budget;}
    if (params.guests) { const value = Number(params.guests); params.guests = Number.isInteger(value) && value >= 1 && value <= 100 ? value : 1; }
    for (const key of ['checkIn','checkOut','actualArrivalDate']) if (params[key] && (!/^\d{4}-\d{2}-\d{2}$/.test(String(params[key])) || !Number.isFinite(Date.parse(String(params[key]))) || new Date(String(params[key])).toISOString().slice(0,10) !== params[key])) delete params[key];
    if(params.arrivalTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(params.arrivalTime)))delete params.arrivalTime;
    if(params.arrivalMode&&!['standard','previous_night','early_check_in'].includes(String(params.arrivalMode)))delete params.arrivalMode;
    if(params.arrivalMode==='previous_night'&&!params.actualArrivalDate)delete params.arrivalMode;
    const page = Object.entries(pages).find(([, segment]) => segment === path);
    if (page) return { view: page[0], params };
    const parts = path.split('/');
    if(parts[0]==='account-action'&&parts.length===3&&['password','email'].includes(parts[1])&&/^[a-f0-9]{64}$/.test(parts[2]))return{view:'account-action',params:{purpose:parts[1],token:parts[2]}};
    const record = Object.entries(records).find(([, config]) => config.segment === parts[0]);
    if (record && parts.length === 2 && parts[1]) return { view: record[0], params: { ...params, [record[1].parameter]: decodeURIComponent(parts[1]) } };
    return { view: 'not-found', params: {} };
  } catch { return { view: 'not-found', params: {} }; }
}
