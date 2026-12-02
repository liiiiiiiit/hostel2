# VPS readiness — owner verification required

No authorized SSH session in this task. **Current host verification BLOCKED**. Do not load-test either deployment. User-provided Nov 30/Dec 1 evidence (historical, not a current probe): Node v24.22.3, production and staging `d43f9e4`, production port 3001, staging port 3002, both health OK, three units active, 3.8 GiB physical RAM/approximately 3 GiB available and no swap, production DB schemaReady true, 90 indexes, integrity ok/FK 0. Nginx syntax ok and staging HTTPS 200. `flock --shared --nonblock /opt/hostel2/config/writers.lock` observed in production ExecStart. Do not assume production port 3000. Exact DB/media/backup configuration, backup freshness, cert expiry, firewall, restrictive permissions, logs, actual worker/TLS monitoring remain BLOCKED.

| Area | Source review | Actual VPS status |
|---|---|---|
| Node/npm/build | Node 24 CI, lockfile, Vite build | Historical Node 24; current versions BLOCKED |
| services | managed flock web/worker; staging dedicated service/net guard | Historical active; current config BLOCKED |
| storage | managed paths outside releases; explicit SQLite target; private encrypted backups | Current canonical paths/permissions/verified recoverability BLOCKED |
| Nginx / TLS / listening | staging Basic Auth/noindex, 3002, dedicated UID | Historical port 3001 & 3002, staging 200; cert/firewall current BLOCKED |
| operations | backup timers, staging logrotate, health | Current next/last triggers, retention, disk space and monitoring BLOCKED |

## Safe read-only owner commands (no secrets)

Run via SSH as an authorized owner. Commands inspect; no deploy, restart, change permissions, generate test data, open firewall, or create external requests except ordinary health/HTTPS checks. Redact customer information, domains not relevant to this application, and private paths before sharing. Avoid `cat` of env, `systemctl show -p Environment`, printing tokens, `.env`, full Nginx configs or raw logs.

```bash
sudo systemctl show hostel2 hostel2-worker hostel2-staging \
  -p User -p Group -p WorkingDirectory -p EnvironmentFiles \
  -p ActiveState -p SubState -p NRestarts -p MainPID --no-pager
sudo systemctl list-units --all 'hostel2*' --no-pager
sudo systemctl list-timers --all 'hostel2*' --no-pager
sudo -u hostel2 -H git --no-pager -C /opt/hostel2/app log -1 --oneline
sudo -u hostel2-staging -H git --no-pager -C /opt/hostel2-staging/app log -1 --oneline
/opt/hostel2/node/bin/node -v
sudo -u hostel2 -H env PATH=/opt/hostel2/node/bin:/usr/bin:/bin npm -v
/opt/hostel2-staging/node/bin/node -v
sudo -u hostel2-staging -H env PATH=/opt/hostel2-staging/node/bin:/usr/bin:/bin npm -v
free -h
df -h /opt /var/lib
df -i /opt /var/lib
sudo ss -ltnp
sudo nginx -t
sudo nginx -T 2>/dev/null | grep -E '^[[:space:]]*server_name[[:space:]]+((www\.)?yerevanhub\.ir|test\.yerevanhub\.ir)([[:space:];]|$)|^[[:space:]]*proxy_pass[[:space:]]+http://127\.0\.0\.1:300[12][[:space:]]*;'
if command -v ufw >/dev/null; then sudo ufw status; fi
sudo systemctl is-active hostel2-staging-egress.service
curl -fsS --max-time 5 http://127.0.0.1:3001/api/health
curl -fsS --max-time 5 http://127.0.0.1:3002/api/health
curl -fsSI --max-time 10 https://yerevanhub.ir/fa/
curl -u staging -I --max-time 10 https://test.yerevanhub.ir/fa/
openssl s_client -connect yerevanhub.ir:443 -servername yerevanhub.ir </dev/null 2>/dev/null | openssl x509 -noout -dates -issuer
openssl s_client -connect test.yerevanhub.ir:443 -servername test.yerevanhub.ir </dev/null 2>/dev/null | openssl x509 -noout -dates -issuer
sudo ls -ld /opt/hostel2/app /opt/hostel2-staging/app /opt/hostel2/config/production.env /etc/hostel2-staging/staging.env
sudo ls -l /etc/logrotate.d/hostel2* 2>/dev/null
```

Safe selected config using dotenv parsing: print only named non-secret options; local database path only, remote URLs redacted; keys only configured yes/no. Execute the block separately for staging with correct path/user if desired.

```bash
sudo -u hostel2 -H bash <<'SH'
set -eu
export PATH=/opt/hostel2/node/bin:/usr/bin:/bin
cd /opt/hostel2/app
node --input-type=module -e '
import {parse} from "dotenv"; import {readFileSync,statSync} from "node:fs";
const e=parse(readFileSync("/opt/hostel2/config/production.env"));
for(const k of ["APP_ENV","NODE_ENV","PORT","HOST","TRUST_PROXY","MEDIA_STORAGE","DEMO_MODE","DEMO_TOOLS_ENABLED","NOTIFICATION_DELIVERY","REQUIRE_MIGRATION_BACKUP","PERSISTENT_STORAGE_MODE","BACKUP_RETENTION_DAYS"]) console.log(k+"="+(e[k]??"(unset)"));
const d=e.DATABASE_URL??"", local=d.startsWith("file:/")&&!/[?#%]/.test(d); const paths=[local?d.slice(5):"",e.MEDIA_DIRECTORY,e.BACKUP_DIRECTORY];
console.log("DATABASE_URL="+(local?d:"(nonlocal or unset; redacted)"));
for(const p of paths.filter(Boolean)){try{const s=statSync(p);console.log(p,"mode="+(s.mode&0o777).toString(8),"uid="+s.uid,"bytes="+s.size);}catch{console.log(p,"missing or inaccessible");}}
for(const k of ["BACKUP_ENCRYPTION_KEY","ADMIN_PASSWORD","RESEND_API_KEY","TELEGRAM_BOT_TOKEN","GEMINI_API_KEY"]) console.log(k+" configured="+Boolean(e[k]));
'
export DOTENV_CONFIG_PATH=/opt/hostel2/config/production.env
export DOTENV_CONFIG_QUIET=true
npm run db:check
npm run release:check
SH
```

`release:check` has manual gates; `automatedChecksPassed` is not owner approval. A historical receipt does not prove the target is still recoverable. Perform fresh verified backup + separate restore only inside approved maintenance/recovery plan; not part of read-only review. No public sharing of customer data in command output.
