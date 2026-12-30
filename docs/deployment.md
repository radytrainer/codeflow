# Deployment

This guide installs CodeFlow on one Linux server, for example an OVHcloud VPS, with Docker Compose and Caddy for HTTPS. For AWS there are ready commands: see [DEPLOY.md](../DEPLOY.md).

> The Docker files have been written but not yet built or started, because Docker was not running on the development computer. The same standalone build that the image contains was tested outside Docker. Do a trial on a test server first.

## What you need

- A VPS with Ubuntu or Debian, at least 2 GB of memory (4 GB is better, because the image is built on the server) and 20 GB of disk
- A domain name whose DNS `A` record points to the server
- Docker Engine with the Compose plugin

## 1. Prepare the server

Allow only SSH and web traffic:

```bash
sudo ufw allow OpenSSH && sudo ufw allow 80,443/tcp && sudo ufw enable
```

If you use the OVHcloud network firewall, open the same ports there. PostgreSQL is not published to the internet, and the app listens only on `127.0.0.1:3000`.

## 2. Configure

Copy the project to the server and create a new `.env` next to `docker-compose.yml`. Do not reuse your development file.

```bash
POSTGRES_PASSWORD=...     # openssl rand -hex 24 (letters and digits only)
SESSION_SECRET=...        # openssl rand -hex 32
APP_URL=https://learn.example.com
```

```bash
chmod 600 .env
```

| Variable | Needed | Meaning |
| --- | --- | --- |
| `POSTGRES_PASSWORD` | yes | Database password. Set it before the first start; changing it later also needs `ALTER USER` in PostgreSQL. |
| `SESSION_SECRET` | yes | Signs session cookies, at least 32 characters. Changing it signs everyone out. |
| `APP_URL` | yes | Public address. It must start with `https://` for secure cookies. |
| `AUTH_PROVIDER` | no | `local` (default) or `firebase`. Rebuild after changing it. |
| `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_APP_ID` | with Firebase | Values of the Firebase web app |
| `ADMIN_EMAIL` | with Firebase | A verified account with this address becomes administrator |
| `AI_API_KEY` | no | Anthropic API key. Without it the built-in tutor answers. |
| `AI_MODEL`, `AI_DAILY_LIMIT` | no | Model, and AI answers per student per day (30) |

## 3. Start

```bash
docker compose up -d --build
docker compose ps
curl http://127.0.0.1:3000/api/health
```

The `migrate` service creates the tables and course content, then stops. The app starts after it succeeds. Demo accounts are never created here.

## 4. HTTPS

Install Caddy and put this in `/etc/caddy/Caddyfile`:

```
learn.example.com {
    encode zstd gzip
    reverse_proxy 127.0.0.1:3000
}
```

```bash
sudo systemctl reload caddy
```

Caddy obtains and renews the certificate.

## 5. First administrator

**Local accounts:** register at `/register`, then run:

```bash
docker compose run --rm migrate npm run user:admin -- you@example.com
```

**Firebase:** set `ADMIN_EMAIL`, sign in with that address, and make sure it is verified.

After that, the administrator gives other people the Teacher role under **Users and roles**. Registration can be closed under **System settings**.

## Firebase Authentication

1. Create a Firebase project, add a web app and enable **Email/Password**.
2. Add your domain under **Authentication > Settings > Authorized domains**.
3. Fill in the `FIREBASE_*` variables, set `AUTH_PROVIDER=firebase` and run `docker compose up -d --build`.

No service account is needed. The Firebase web API key is public by design.

## Password resets with local accounts

There is no mail service for local accounts. When someone uses "Forgot password", the link is written to the server log. It works once, for one hour. Check who is asking before you pass it on.

```bash
docker compose logs app | grep "Password reset link"
```

Anyone who can read the log can use an unused link, so limit access to the server. With Firebase, Google sends the email.

## AI tutor and privacy

With `AI_API_KEY` set, the exercise text, the student's program and the question are sent to Anthropic. Names, email addresses and progress are not added. A student can still type personal details into a question, so tell students not to. The default model, Claude Opus 5.6, requires 30-day data retention at Anthropic. Check that this fits your school's rules. An administrator can switch the AI tutor off under **System settings**.

## Backups

```bash
docker compose exec -T postgres pg_dump -U codeflow -Fc codeflow > codeflow-$(date +%F).dump
```

Run this daily with cron and copy the files to another machine, for example OVHcloud Object Storage. To restore into an empty database:

```bash
docker compose stop app
docker compose exec -T postgres pg_restore -U codeflow -d codeflow --clean --if-exists < codeflow-2026-12-29.dump
docker compose start app
```

Practise a restore before you depend on it.

## Updates

```bash
# make a backup first
docker compose up -d --build
docker image prune
```

New migrations run before the new app starts. To go back, deploy the older code and restore the backup if the update changed the database.

## Growing

One server is enough for a school. The rate limiter keeps its counts in memory, so if you run several app instances, add a shared limit in the proxy.
