import type {Client,Transaction} from '@libsql/client';

export const marketingSQL=[
 `CREATE TABLE IF NOT EXISTS marketing_campaigns(id TEXT PRIMARY KEY,version INTEGER NOT NULL CHECK(version>0),publication TEXT NOT NULL CHECK(publication IN ('draft','published','paused','archived')),starts_at TEXT NOT NULL,ends_at TEXT NOT NULL,priority INTEGER NOT NULL,coupon_code TEXT COLLATE NOCASE UNIQUE REFERENCES coupons(code) ON DELETE RESTRICT,config_json TEXT NOT NULL CHECK(json_valid(config_json)),created_at TEXT NOT NULL,updated_at TEXT NOT NULL)`,
 'CREATE INDEX IF NOT EXISTS marketing_eligible ON marketing_campaigns(publication,starts_at,ends_at,priority,id)',
 'CREATE INDEX IF NOT EXISTS marketing_booking_coupon_customer ON bookings(coupon_code COLLATE NOCASE,traveler_user_id,status)'
];
export async function marketingReady(db:Client|Transaction){
 const tables=await db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('marketing_campaigns','module_migrations')");if(tables.rows.length!==2)return false;
 const cols=new Set((await db.execute('PRAGMA table_info(marketing_campaigns)')).rows.map(r=>String(r.name)));
 if('id version publication starts_at ends_at priority coupon_code config_json created_at updated_at'.split(' ').some(c=>!cols.has(c)))return false;
 return (await db.execute("SELECT name FROM sqlite_master WHERE type='index' AND name IN ('marketing_eligible','marketing_booking_coupon_customer')")).rows.length===2&&!!(await db.execute("SELECT name FROM module_migrations WHERE name='marketing-v1'")).rows.length;
}
export async function migrateMarketing(db:Client){const tx=await db.transaction('write');try{for(const sql of marketingSQL)await tx.execute(sql);await tx.execute("INSERT OR IGNORE INTO module_migrations VALUES('marketing-v1',strftime('%Y-%m-%dT%H:%M:%fZ','now'))");if(!await marketingReady(tx))throw Error('Incomplete marketing schema');await tx.commit();}catch(e){await tx.rollback();throw e;}finally{tx.close();}}
