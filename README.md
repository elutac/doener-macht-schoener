# 🥙 Döner macht schöner

Eine Döner-Bewertungs-App für dich und deine Leute — neue Mitglieder kommen per
Einladungslink dazu. Döner-Läden landen auf einer Karte und werden in **5 Kategorien** bewertet — **Ambiente, Freundlichkeit, Lage,
Preis-Leistung, Geschmack** — jeweils getaggt als **normal 🥩** oder **veggie 🥬**.
Mit Foto-Uploads, Karte und coolen Dashboards.

## Features

- 🌍 **Öffentliche Ansicht** — Rankings, Läden, Städte, Karte und Statistik sind ohne Login lesbar
- 🔐 **Login** zum Anlegen, Bewerten, Fotografieren und Verwalten (Session per httpOnly-Cookie, Login-Bremse gegen Passwort-Raten)
- ✉️ **Einladungslinks** statt offener Registrierung: Unter `/account` erstellt man einen einmaligen Link (7 Tage gültig), dort lässt sich auch das eigene Passwort ändern
- 👥 **Gruppen** (optional): unter `/groups` anlegen und per Link einladen (7 Tage gültig, mehrfach nutzbar, erneuerbar; auch zum Registrieren). Der Filter grenzt Rankings, Scores und Statistik auf eine Gruppe oder einzelne Mitglieder ein. Ohne Filter zählen alle Bewertungen
- 🙂 **Profile** — jede Person hat eine öffentliche Seite mit Schnitt und Bewertungen (`/users/<id>`)
- ⭐ **Bewerten** in 5 Kategorien mit halben Sternen (1–5), Gesamt = gewichteter Mittelwert
- 🗳️ **Eine Stimme pro Person**: Hat jemand einen Laden mehrfach bewertet (z. B. Fleisch und Veggie), zählt für den Laden nur der eigene Durchschnitt, einmal
- 🥩🥬 **Fleisch/Veggie** pro Bewertung — jede Person kann pro Laden je eine Fleisch- und eine Veggie-Bewertung abgeben, bearbeiten und löschen
- 🏙️ **Städte & Stadtteile** — eigene Seiten mit Ranking, Kategorien, Karte; Städte/Stadtteile anlegen, umbenennen, löschen (nur Admins)
- 🏆 **Rankings** auf drei Ebenen: **insgesamt**, **pro Stadt** und **pro Stadtteil** — filterbar nach Fleisch/Veggie und Kategorie
- 🔎 **Läden finden** (nur Admins): Dönerläden automatisch aus OpenStreetMap (Overpass-API, kostenlos) – rund um den eigenen Standort oder eine Stadt, im Umkreis 500 m–5 km; Auswahl per Tipp, Import mit Adresse, Stadt/Stadtteil, Öffnungszeiten, Telefon & Website, Duplikat-Erkennung
- 🔗 **Google-Maps-Link einfügen** beim Anlegen: Name, Adresse, Position und Stadt werden ausgefüllt (ohne API-Key; Telefon, Website und Öffnungszeiten nur, wenn OpenStreetMap den Laden kennt)
- 📍 **Laden anlegen** mit Live-Adresssuche, „Mein Standort“, verschiebbarem Pin; Stadt & Stadtteil werden automatisch erkannt
- 🗺️ **Karte** mit MapLibre GL + OpenFreeMap-Vektorkacheln (kostenlos, ohne API-Key), eigener dunkler Stil, Filter nach Stadt, Art und Mindestscore
- 📊 **Statistik**: Radar Fleisch vs. Veggie, Bewerter-Vergleich (beliebig viele Personen), Städte-Vergleich, Preis vs. Bewertung, Döner pro Monat, Einigkeit & größte Meinungsverschiedenheiten, Bestenlisten
- 🎲 **„Wohin heute?“** — Zufallsauswahl, gewichtet nach Score
- 📷 **Fotos** (mehrere pro Upload), Galerie mit Vollbild, Bildunterschriften bearbeiten & Löschen; beim Löschen bleiben die Bilddateien erhalten
- 🖼️ **Bild von Google Maps** auf der Ladenseite (optional, nur mit `GOOGLE_MAPS_BROWSER_KEY`): lädt erst nach einem Klick direkt von Google, gespeichert wird nichts
- 🗑️ **Papierkorb** (`/trash`, Link unter `/account`): Gelöschte Läden, Bewertungen und Fotos bleiben in der Datenbank (`deletedAt`) und lassen sich wiederherstellen; endgültig gelöscht wird nichts
- 📱 **Mobile-first**: Tab-Leiste unten, „In der Nähe“-Sortierung, Standort-Button auf Karten, Laden direkt per GPS anlegen, Wischgesten in der Fotogalerie, als App installierbar (Homescreen)
- 🐳 **Docker**-ready für Self-Hosting auf einem VPS

---

## Lokale Entwicklung

```bash
# 1. Abhängigkeiten
npm install

# 2. Env anlegen
cp .env.example .env
#   AUTH_SECRET setzen (optional lokal, PFLICHT in prod):
#   openssl rand -base64 32

# 3. Datenbank migrieren + ersten Nutzer anlegen (fragt nach dem Passwort)
npx prisma migrate dev
npm run users -- create --name Alex --email alex@example.com

# optional: Demo-Daten (3 Städte, 14 fiktive Läden) – nur in leerer DB
npm run seed:demo

# 4. Dev-Server
npm run dev
```

App läuft auf **http://localhost:3000** (öffentlich lesbar). Zum Bearbeiten unter `/login` anmelden.
Weitere Leute lädst du unter `/account` per Einladungslink ein.

### Konten

Konten stehen nur in der Datenbank, nie in Env-Variablen. Es gibt keine offene Registrierung:

- **Erster Nutzer** auf leerer DB: `npm run users -- create --name … --email …` (Docker: `./users.sh create …`)
- **Alle weiteren**: eingeloggt unter `/account` einen Einladungslink erstellen. Der Link funktioniert einmal,
  läuft nach 7 Tagen ab und es wird nur sein SHA-256-Hash gespeichert.
- **Passwort ändern**: unter `/account` (meldet alle anderen Geräte ab)
- **Passwort vergessen**: `./users.sh set-password --email …` im Container (z. B. Coolify-Terminal)
- **Admins**: Nur Admins löschen Läden, Städte und Stadtteile und nutzen „Läden finden“. Das erste Konto ist
  automatisch Admin, weitere per `./users.sh set-admin --email …` (`--remove` nimmt das Recht wieder weg)
- **Übersicht**: `./users.sh list`

---

## Deployment mit Docker (VPS)

Die App läuft als ein einziger Container. Das benannte Volume `doener-db` hält alle
Daten persistent — auch über `down`/`up`/Rebuilds hinweg:

- SQLite-Datei unter `/data/doener.db`
- Foto-Uploads unter `/data/uploads` (ausgeliefert über `/api/photos/file/…`, nie aus `public/`)

Ältere Installationen hatten Fotos im Volume `doener-uploads`. Es ist jetzt unter
`/legacy-uploads` eingehängt; beim Start verschiebt der Container vorhandene Fotos
automatisch nach `/data/uploads`. Sobald das Volume leer ist, kannst du es aus
`docker-compose.yml` entfernen (`docker volume rm <projekt>_doener-uploads`).

### 1. `.env` auf dem Server anlegen

```bash
cp .env.example .env
```

Trage sichere Werte ein — **`AUTH_SECRET` ist Pflicht**:

```dotenv
AUTH_SECRET="<openssl rand -base64 32>"
```

`DATABASE_URL` musst du **nicht** setzen — Compose überschreibt es fest auf
`file:/data/doener.db`.

#### Optional: Bilder von Google Maps

1. In der [Google Cloud Console](https://console.cloud.google.com/) ein Projekt mit Rechnungskonto anlegen
2. **Maps JavaScript API** und **Places UI Kit** aktivieren
3. API-Schlüssel erstellen und einschränken: Websites → `https://<domain>/*`, APIs → nur die beiden oben
4. Kontingent (Quota) der beiden APIs begrenzen, damit keine Kosten entstehen können
5. Als `GOOGLE_MAPS_BROWSER_KEY` in `.env` (Coolify: Environment Variables) eintragen und neu starten

Der Schlüssel ist im Browser sichtbar, die Einschränkung auf die Domain ist also wichtig.

### 2. Starten

```bash
docker compose up --build -d
```

Beim Start läuft automatisch `prisma migrate deploy`. Danach ist die App unter
**http://SERVER-IP:3000** erreichbar. Bei einer neuen, leeren DB legst du den ersten Nutzer an mit:

```bash
docker compose exec app ./users.sh create --name Alex --email alex@example.com
```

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

### Healthcheck

`GET /api/health` (ohne Login) prüft, ob die App läuft und die SQLite-DB antwortet:

- `200` → `{"status":"ok","checks":{"database":"ok"},…}`
- `503` → `{"status":"error","checks":{"database":"error"},…}`

Die Antwort enthält nur diese Statuswerte, Uptime und Zeitstempel, keine Fehlertexte
oder Daten. Das Image hat einen Docker-`HEALTHCHECK` darauf (`docker ps` zeigt
`healthy`/`unhealthy`).

In Coolify unter *Healthcheck*: Pfad `/api/health`, Host `127.0.0.1` (nicht
`localhost`, das kann im Container auf IPv6 `::1` zeigen, Next lauscht aber nur auf
IPv4), Port `3000`, erwarteter Status `200`. Für Alarme von außen kannst du
`https://<domain>/api/health` in einem Uptime-Monitor (z. B. Uptime Kuma) eintragen.

### Reverse Proxy (optional, empfohlen)

Für HTTPS einen Reverse Proxy (Caddy / nginx / Traefik) vor Port `3000` setzen und
auf deine Domain zeigen lassen.

---

## Projektstruktur

```
src/
  app/
    (auth)/login/        Login-Seite (ohne Nav)
    (auth)/invite/       Einladungslink einlösen
    (auth)/join/         Gruppe per Link beitreten
    (app)/               geschützte App: Übersicht, /shops, /cities, /rankings, /map, /dashboard
    api/                 shops · cities · districts · ratings · photos · geocode · auth
  components/            StarRating, MapView/MiniMap, RatingForm, charts/…
  lib/                   db · auth · geocode · scoring · shops · stats · places · chartTheme
  middleware.ts          Zugriff: Seiten & GET-APIs öffentlich, Anlegen/Bearbeiten/Löschen nur mit Login (Admin-Rechte prüfen die Routen selbst)
prisma/                  schema.prisma · migrations · users.ts (Konto-CLI) · demo.ts
uploads/                 Foto-Uploads im Dev-Modus (Docker: /data/uploads, per UPLOAD_DIR)
Dockerfile               Multi-Stage, Next.js standalone
docker-compose.yml       app + Daten-Volume
```

## Nützliche Scripts

```bash
npm run dev        # Dev-Server
npm run build      # prisma generate && next build
npm run users      # Konto-CLI: list · create · set-password · set-admin
npm run seed:demo  # Demo-Daten (nur wenn noch keine Läden existieren)
npx prisma studio  # DB im Browser inspizieren
npm run typecheck  # Typecheck
npm run lint       # ESLint
npm test           # Vitest (Scoring & API-Validierung)
```

GitHub Actions (`.github/workflows/ci.yml`) führt bei jedem Push auf `main` und bei Pull Requests Typecheck, Lint, Tests und Build aus.

## Hinweise zum Update (Städte & Stadtteile)

Die Migration `cities_districts` übernimmt bestehende Daten automatisch: Jeder bisherige
Freitext-Stadtname wird zu einer Stadt, Läden ohne Stadt landen in „Unbekannt“ (umbenennbar).
Fotos werden über `/api/photos/file/…` ausgeliefert, damit nachträglich hochgeladene Bilder
auch im Standalone-Docker-Build funktionieren.
