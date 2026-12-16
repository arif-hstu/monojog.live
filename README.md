# মনোযোগ · Monojog

A quiet online library for Bangladeshi job seekers (BCS, bank, primary, private jobs). People "sit" together in shared rooms with a synced Pomodoro timer, daily goals, attendance and streaks.

**Phase 1 (this code):** live presence only. No video, audio, chat, DMs, or user-chosen names.

## How it fits the brief

| Rule | Where |
|---|---|
| No contact between users | No message type except preset cheers (`src/lib/cheers.ts`); the server ignores anything else |
| Auto names and avatars only | `src/lib/names.ts`; never editable |
| No media | `Permissions-Policy: camera=(), microphone=()`; nothing is uploaded or stored |
| Minimal data | Anonymous cookie token (SHA-256 hash stored); no email, phone or IP stored (`prisma/schema.prisma`) |
| One-click report, fast bans | Tap an avatar → reason. 3 different reporters in 24 h → automatic ban + disconnect; `/admin` to review, ban or unban |
| PDPO 2025 | Explicit consent screen (with 18+ check), Bangla + English privacy policy (`/privacy`), data download and delete on `/me`, 12-month inactivity purge, 14-day backup retention |
| Mobile and data | No web fonts and no images. About 4 KB of HTML plus about 190 KB of JS on first visit (cached after that). The socket sends a few hundred bytes a minute. Dark mode follows the phone. |
| No hour leaderboards | Only your own streak and a 14-day attendance strip |
| Helplines | Footer on every page |
| Success metric | `/admin`: people returning on 5 of 7 days (goal 30), daily active users, average session length, reports |

## Stack

Next.js 16 + TypeScript, one Node process (`server.ts`) serving pages and a WebSocket at `/ws`, Postgres via Prisma 6. The shared timer is derived from wall-clock time (25/5 cycles starting on the hour and half-hour), so the server keeps no timer state. Clients correct for clock skew using the server time.

## Local development (Windows or anything)

```powershell
npm install
copy .env.example .env        # then set ADMIN_TOKEN (16+ chars)
npm run db:local              # terminal 1: throwaway Postgres on :5434
npx prisma migrate deploy     # once
npm run dev                   # terminal 2: http://127.0.0.1:3100 (PORT/HOST in .env)
```

Admin: open `/admin` and enter `ADMIN_TOKEN`.

## Deploy (VPS, Docker Compose)

```bash
git clone <repo> monojog && cd monojog/deploy
cp .env.example .env && nano .env                         # fill passwords; SITE_ADDRESS
docker compose up -d --build                              # app + db + backup
docker compose --profile caddy up -d                      # only if Monojog owns ports 80/443
```

- **No domain yet:** `SITE_ADDRESS=94-130-151-192.sslip.io` resolves to the server IP and gets a real Let's Encrypt certificate.
- **Domain later:** set `SITE_ADDRESS=monojog.live`, uncomment the monozog redirect in `Caddyfile`, point Cloudflare DNS at the server, and run `docker compose --profile caddy up -d`. Users' cookies belong to the old address, so they would start fresh; do this before real users join.
- **Sharing 80/443 with another proxy (e.g. Plane's Caddy):** skip the `caddy` profile, set `APP_BIND` in `.env` to an address that proxy can reach, and add a site block such as `example.sslip.io { reverse_proxy HOST:PORT }` to it. WebSockets (`/ws`) work through Caddy with no extra config.
- **Backups:** daily `pg_dump` into `deploy/backups/`, kept 14 days. To copy them off the server, add an rclone/rsync cron to a Hetzner Storage Box or similar.
- **Update:** `git pull && docker compose up -d --build` (migrations run on start).
- **Restore:** `gunzip -c backups/FILE.sql.gz | docker compose exec -T db psql -U monojog monojog`
