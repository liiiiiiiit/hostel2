import type { Client, Transaction } from '@libsql/client';
import { residencyWorkflow } from '../src/types/residency.js';

const statuses = Object.keys(residencyWorkflow).map(status => "'" + status + "'").join(',');
export const residencyAuditTriggers = {
  residency_audit_immutable_update: `CREATE TRIGGER residency_audit_immutable_update BEFORE UPDATE ON residency_audit
    BEGIN SELECT RAISE(ABORT, 'Residency audit is immutable'); END`,
  residency_audit_immutable_delete: `CREATE TRIGGER residency_audit_immutable_delete BEFORE DELETE ON residency_audit
    BEGIN SELECT RAISE(ABORT, 'Residency audit is immutable'); END`,
};

const statements = [
  `CREATE TABLE IF NOT EXISTS residency_settings (
    id INTEGER PRIMARY KEY CHECK(id=1), flags TEXT NOT NULL CHECK(json_valid(flags)), version INTEGER NOT NULL DEFAULT 1)`,
  "INSERT OR IGNORE INTO residency_settings(id,flags) VALUES(1,'{}')",
  `CREATE TABLE IF NOT EXISTS residency_assessment (
    id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL CHECK(json_valid(payload)), version INTEGER NOT NULL DEFAULT 1)`,
  `INSERT OR IGNORE INTO residency_assessment(id,payload) VALUES(1,'{"fields":[],"suggestions":[]}')`,
  `CREATE TABLE IF NOT EXISTS residency_services (
    id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, status TEXT NOT NULL CHECK(status IN ('draft','published','hidden','archived')),
    version INTEGER NOT NULL CHECK(version>0), priority INTEGER NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS residency_service_revisions (
    service_id TEXT NOT NULL REFERENCES residency_services(id), version INTEGER NOT NULL CHECK(version>0),
    payload TEXT NOT NULL CHECK(json_valid(payload)), author_id TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL, PRIMARY KEY(service_id,version))`,
  `CREATE TABLE IF NOT EXISTS residency_specialists (
    user_id TEXT PRIMARY KEY REFERENCES users(id), active INTEGER NOT NULL CHECK(active IN (0,1)),
    languages TEXT NOT NULL CHECK(json_valid(languages)), specialization TEXT NOT NULL, qualifications TEXT NOT NULL,
    workload_limit INTEGER NOT NULL CHECK(workload_limit BETWEEN 1 AND 200), updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS residency_cases (
    id TEXT PRIMARY KEY, reference TEXT NOT NULL UNIQUE, owner_id TEXT NOT NULL REFERENCES users(id),
    specialist_id TEXT REFERENCES residency_specialists(user_id), service_id TEXT NOT NULL, service_version INTEGER NOT NULL,
    status TEXT NOT NULL CHECK(status IN (${statuses})), external_status TEXT NOT NULL DEFAULT 'unrecorded'
      CHECK(external_status IN ('unrecorded','submitted','additional','approved','refused','withdrawn')),
    financial_status TEXT NOT NULL DEFAULT 'unquoted' CHECK(financial_status IN ('unquoted','quoted','accepted','partial','paid','refunded')),
    priority INTEGER NOT NULL DEFAULT 0 CHECK(priority BETWEEN 0 AND 3), due_at TEXT,
    circumstances TEXT NOT NULL, language TEXT NOT NULL CHECK(language IN ('fa','en','ru','hy')),
    consultation TEXT NOT NULL CHECK(consultation IN ('online','phone','in_person')),
    terms_version TEXT, submitted_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1 CHECK(version>0), request_id TEXT NOT NULL,
    UNIQUE(owner_id,request_id), FOREIGN KEY(service_id,service_version) REFERENCES residency_service_revisions(service_id,version))`,
  `CREATE TABLE IF NOT EXISTS residency_application_intake (
    case_id TEXT PRIMARY KEY NOT NULL REFERENCES residency_cases(id) ON DELETE CASCADE,
    payload TEXT NOT NULL CHECK(json_valid(payload)))`,
  `CREATE TABLE IF NOT EXISTS residency_case_requirements (
    id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES residency_cases(id), item_key TEXT NOT NULL,
    payload TEXT NOT NULL CHECK(json_valid(payload)), UNIQUE(case_id,item_key))`,
  `CREATE TABLE IF NOT EXISTS residency_audit (
    sequence INTEGER PRIMARY KEY AUTOINCREMENT, case_id TEXT REFERENCES residency_cases(id),
    actor_id TEXT REFERENCES users(id), kind TEXT NOT NULL, target TEXT NOT NULL, detail TEXT NOT NULL,
    created_at TEXT NOT NULL)`,
  ...Object.values(residencyAuditTriggers).map(sql=>sql.replace('CREATE TRIGGER','CREATE TRIGGER IF NOT EXISTS')),
  `CREATE TABLE IF NOT EXISTS residency_messages (
    id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES residency_cases(id), sender_id TEXT NOT NULL REFERENCES users(id),
    audience TEXT NOT NULL CHECK(audience IN ('applicant','staff')), body TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS residency_message_reads (
    message_id TEXT NOT NULL REFERENCES residency_messages(id),
    user_id TEXT NOT NULL REFERENCES users(id), read_at TEXT NOT NULL, PRIMARY KEY(message_id,user_id))`,
  `CREATE TABLE IF NOT EXISTS residency_notifications (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), event TEXT NOT NULL,
    created_at TEXT NOT NULL, read_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS residency_availability (
    id TEXT PRIMARY KEY, specialist_id TEXT NOT NULL REFERENCES residency_specialists(user_id),
    starts_at TEXT NOT NULL, ends_at TEXT NOT NULL CHECK(ends_at>starts_at), UNIQUE(specialist_id,starts_at))`,
  `CREATE TABLE IF NOT EXISTS residency_appointments (
    id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES residency_cases(id),
    specialist_id TEXT NOT NULL REFERENCES residency_specialists(user_id), starts_at TEXT NOT NULL,
    ends_at TEXT NOT NULL CHECK(ends_at>starts_at), method TEXT NOT NULL CHECK(method IN ('online','phone','in_person')),
    instructions TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('scheduled','cancelled','completed','no_show')),
    version INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS residency_quotations (
    id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES residency_cases(id), items TEXT NOT NULL CHECK(json_valid(items)),
    amount INTEGER NOT NULL CHECK(amount>=0), government_estimate INTEGER NOT NULL CHECK(government_estimate>=0),
    valid_until TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('offered','accepted','rejected','superseded')), created_at TEXT NOT NULL)`,
  "CREATE UNIQUE INDEX IF NOT EXISTS residency_one_quote ON residency_quotations(case_id) WHERE status IN ('offered','accepted')",
  `CREATE TABLE IF NOT EXISTS residency_payments (
    id TEXT PRIMARY KEY, quote_id TEXT NOT NULL REFERENCES residency_quotations(id), reference TEXT NOT NULL UNIQUE,
    kind TEXT NOT NULL CHECK(kind IN ('payment','refund')), amount INTEGER NOT NULL CHECK(amount>0),
    recorded_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS residency_reminders (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_on TEXT NOT NULL,
    notify_on TEXT NOT NULL, processed_at TEXT, UNIQUE(user_id,expires_on,notify_on))`,
  `CREATE TABLE IF NOT EXISTS residency_privacy_requests (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
    kind TEXT NOT NULL CHECK(kind IN ('access','correction','deletion')), created_at TEXT NOT NULL, resolved_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS residency_documents (
    id TEXT PRIMARY KEY, requirement_id TEXT NOT NULL REFERENCES residency_case_requirements(id),
    revision INTEGER NOT NULL CHECK(revision>0), storage_key TEXT NOT NULL UNIQUE, mime TEXT NOT NULL,
    bytes INTEGER NOT NULL CHECK(bytes>0), status TEXT NOT NULL CHECK(status IN ('pending','accepted','correction','rejected','superseded','deleted')),
    uploaded_by TEXT NOT NULL REFERENCES users(id), reviewed_by TEXT REFERENCES users(id), feedback TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL, UNIQUE(requirement_id,revision))`,
  `CREATE TABLE IF NOT EXISTS residency_tasks (
    id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES residency_cases(id), body TEXT NOT NULL,
    due_at TEXT NOT NULL, created_at TEXT NOT NULL, completed_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS residency_external_events (
    id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES residency_cases(id), document_id TEXT NOT NULL REFERENCES residency_documents(id),
    actor_id TEXT NOT NULL REFERENCES users(id), status TEXT NOT NULL, occurred_at TEXT NOT NULL, created_at TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS residency_cases_owner ON residency_cases(owner_id,updated_at DESC,id)',
  'CREATE INDEX IF NOT EXISTS residency_cases_specialist ON residency_cases(specialist_id,updated_at DESC,id)',
  'CREATE INDEX IF NOT EXISTS residency_cases_updated ON residency_cases(updated_at DESC,id)',
  'CREATE INDEX IF NOT EXISTS residency_services_visible ON residency_services(status,priority,slug)',
  'CREATE INDEX IF NOT EXISTS residency_audit_case ON residency_audit(case_id,sequence DESC)',
  'CREATE INDEX IF NOT EXISTS residency_messages_case ON residency_messages(case_id,created_at DESC,id)',
  'CREATE INDEX IF NOT EXISTS residency_availability_slot ON residency_availability(specialist_id,starts_at,ends_at)',
  'CREATE INDEX IF NOT EXISTS residency_appointments_slot ON residency_appointments(specialist_id,status,starts_at,ends_at)',
  'CREATE INDEX IF NOT EXISTS residency_notifications_user ON residency_notifications(user_id,created_at DESC,id)',
  'CREATE INDEX IF NOT EXISTS residency_payments_quote ON residency_payments(quote_id)',
  'CREATE INDEX IF NOT EXISTS residency_reminders_due ON residency_reminders(processed_at,notify_on)',
];

export async function migrateResidency(db: Client) {
  await db.batch([
    ...statements,
    "INSERT OR IGNORE INTO module_migrations VALUES('residency-v1',strftime('%Y-%m-%dT%H:%M:%fZ','now'))",
  ], 'write');
}


const residencyTableNames=statements.filter(sql=>sql.startsWith('CREATE TABLE')).map(sql=>sql.split(' ')[5]);

export async function removeEmptyResidencySchema(tx: Transaction) {
  const rows=await tx.execute("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'residency_%'");
  const existing=new Set(rows.rows.map(row=>String(row.name)));
  for(const table of residencyTableNames) {
    if(!existing.has(table)||['residency_settings','residency_assessment'].includes(table))continue;
    if((await tx.execute('SELECT 1 FROM '+table+' LIMIT 1')).rows.length)
      throw new Error('Residency records exist. Use a compatible application rollback and keep the relational schema.');
  }
  for(const table of [...residencyTableNames].reverse()) {
    if(existing.has(table)) await tx.execute('DROP TABLE '+table);
  }
  if(existing.size)await tx.execute("DELETE FROM module_migrations WHERE name='residency-v1'");
}

export async function residencyReady(db: Client | Transaction) {
  const tables=(await db.execute("SELECT name FROM sqlite_master WHERE type='table'")).rows.map(row=>String(row.name));
  if(!tables.includes('module_migrations')) return false;
  return residencyTableNames.every(table=>tables.includes(table)) &&
    (await db.execute("SELECT name FROM module_migrations WHERE name='residency-v1'")).rows.length===1;
}
