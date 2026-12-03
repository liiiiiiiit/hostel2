// Armenia uses UTC+04:00 for the supported campaign scheduling period. Store
// ISO UTC and present Asia/Yerevan wall time, independent of browser timezone.
export function fromYerevanInput(value:string){if(!value)return '';return new Date(value+':00+04:00').toISOString();}
export function toYerevanInput(value:string){if(!value||!Number.isFinite(Date.parse(value)))return '';const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Yerevan',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value));const p=Object.fromEntries(parts.map(v=>[v.type,v.value]));return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;}
