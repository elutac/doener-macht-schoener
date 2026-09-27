# 🥙 Döner macht schöner

Eine private Döner-Bewertungs-App für **Elias & Johanna**. Döner-Läden landen auf einer
Karte und werden in **5 Kategorien** bewertet — **Ambiente, Freundlichkeit, Lage,
Preis-Leistung, Geschmack** — jeweils getaggt als **normal 🥩** oder **veggie 🥬**.
Mit Foto-Uploads, Karte und coolen Dashboards.

## Features

- 🔐 **Login** für zwei Nutzer (Elias & Johanna), Session per httpOnly-Cookie
- ⭐ **Bewerten** in 5 Kategorien mit halben Sternen (1–5), Gesamt = Mittelwert
- 🥩🥬 **Normal/Veggie-Tag** pro Bewertung — beide dürfen alles bewerten
- 📍 **Karte** (OpenStreetMap/Leaflet), Adresssuche via Nominatim, Marker nach Score gefärbt
- 📊 **Dashboards** (Recharts): Radar, Rangliste, Preis-vs-Bewertung, Zeitverlauf, Leaderboards
- 📷 **Foto-Uploads** pro Bewertung/Laden
- 🐳 **Docker**-ready für Self-Hosting auf einem VPS

## Tech-Stack

Next.js 15 (App Router, TypeScript) · Prisma + SQLite · Tailwind CSS · react-leaflet · Recharts · JWT-Auth (`jose` + `bcryptjs`)

---

## Lokale Entwicklung

```bash
# 1. Abhängigkeiten
npm install

# 2. Env anlegen
cp .env.example .env
#   AUTH_SECRET setzen (optional lokal, PFLICHT in prod):
#   openssl rand -base64 32

# 3. Datenbank migrieren + Nutzer seeden
npx prisma migrate dev
npm run seed

# 4. Dev-Server
npm run dev
```

App läuft auf **http://localhost:3000**. Login mit den Seed-Credentials aus `.env`:

| Nutzer  | E-Mail                | Passwort (Default) |
|---------|-----------------------|--------------------|
| Elias   | `elias@doener.local`  | `doener123`        |
| Johanna | `johanna@doener.local`| `veggie123`        |

> Ändere die Passwörter in `.env` vor jedem echten Deployment.

---

## Deployment mit Docker (VPS)

Die App läuft als ein einziger Container. **Zwei benannte Volumes** halten die Daten
persistent — auch über `down`/`up`/Rebuilds hinweg:

- `doener-db` → SQLite-Datei unter `/data/doener.db`
- `doener-uploads` → Foto-Uploads unter `/app/public/uploads`

### 1. `.env` auf dem Server anlegen

```bash
cp .env.example .env
```

Trage sichere Werte ein — **`AUTH_SECRET` ist Pflicht**:

```dotenv
AUTH_SECRET="<openssl rand -base64 32>"
ELIAS_PASSWORD="<sicheres-passwort>"
JOHANNA_PASSWORD="<sicheres-passwort>"
```

`DATABASE_URL` musst du **nicht** setzen — Compose überschreibt es fest auf
`file:/data/doener.db`.

### 2. Starten

```bash
docker compose up --build -d
```

Beim ersten Boot läuft automatisch `prisma migrate deploy` und das Seeding der zwei
Nutzer (idempotent). Danach ist die App unter **http://SERVER-IP:3000** erreichbar.

### 3. Betrieb

```bash
docker compose logs -f        # Logs
docker compose down           # stoppen (Daten bleiben in den Volumes)
docker compose up --build -d  # neu bauen & starten — Daten bleiben erhalten
```

### Persistenz prüfen

```bash
docker compose down
docker compose up -d
# → Läden, Bewertungen und Fotos sind noch da.
```

Backup ist ein Kopieren der Volumes (`docker run --rm -v doener-db:/data …`) oder
einfach der `/var/lib/docker/volumes/…`-Verzeichnisse.

### Reverse Proxy (optional, empfohlen)

Für HTTPS einen Reverse Proxy (Caddy / nginx / Traefik) vor Port `3000` setzen und
auf deine Domain zeigen lassen.

---

## Projektstruktur

```
src/
  app/
    (auth)/login/        Login-Seite (ohne Nav)
    (app)/               geschützte App: Shop-Liste, /map, /dashboard, /shops/[id], /shops/new
    api/                 shops · ratings · photos · geocode · auth
  components/            StarRating, MapView/MiniMap, RatingForm, charts/…
  lib/                   db · auth · geocode · scoring · shops · chartTheme
  middleware.ts          Auth-Guard für Seiten + API
prisma/                  schema.prisma · migrations · seed.ts
public/uploads/          Foto-Uploads (Volume)
Dockerfile               Multi-Stage, Next.js standalone
docker-compose.yml       app + 2 Volumes
```

## Nützliche Scripts

```bash
npm run dev        # Dev-Server
npm run build      # prisma generate && next build
npm run seed       # Nutzer seeden (idempotent)
npx prisma studio  # DB im Browser inspizieren
npx tsc --noEmit   # Typecheck
```
