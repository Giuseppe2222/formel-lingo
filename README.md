# Formel-Lingo

Duolingo-artige Lernplattform für BM-Mathe: Kurse → Pfade → Übungen (Gesetze/Formeln), Konten mit gespeichertem Fortschritt (Leitner-Boxen, XP, Tagesziel, Streak) und ein Admin-Bereich zum Hinzufügen, Ändern, Sortieren und Löschen von Kursen, Pfaden und Übungen.

- **Cloudflare Worker** (`src/worker.js`) – API unter `/api/*`
- **Cloudflare D1** (SQLite) – Benutzer, Sitzungen, Inhalte, Fortschritt (`migrations/0001_init.sql`)
- **Statische Oberfläche** (`public/`) – Vanilla-JS, kein Build-Schritt; Formeln mit **KaTeX** (lokal eingebunden, keine externen Schriften/CDNs)

```
public/            index.html, app.js, style.css, vendor/katex, _headers (CSP)
src/worker.js      API: Login, Kurse, Fortschritt, Admin
migrations/        D1-Schema
content/           bm-mathe.json  (Beispielkurs: 9 Pfade, 66 Übungen)
scripts/           generate-bm-mathe.mjs (Quelle des Beispielkurses), check-content.mjs (LaTeX prüfen)
```

## Lokal ausprobieren

```bash
npm install
npm run db:migrate:local      # lokale D1-Datenbank anlegen
npm run dev                   # http://localhost:8787
```

Den ersten Account registrieren → er wird automatisch **Admin**. Danach im Admin-Bereich «Beispielkurs laden».

## Auf Cloudflare deployen

```bash
npm install
npx wrangler login
npx wrangler d1 create formel-lingo      # gibt eine database_id aus
vim wrangler.toml                        # /database_id  → ID einsetzen, :wq
npm run db:migrate                       # Schema in die echte D1 einspielen
npm run deploy
```

Direkt nach dem Deploy die URL öffnen und **sofort den Admin-Account registrieren** (der erste Account ist Admin).
Danach optional absichern:

```bash
npx wrangler secret put INVITE_CODE      # Registrierung nur mit Code (z. B. für die Klasse)
vim wrangler.toml                        # ALLOW_REGISTRATION = "false" → keine neuen Konten mehr
```

**Eigene Domain:** Cloudflare-Dashboard → Workers & Pages → formel-lingo → Settings → Domains & Routes → Custom Domain (z. B. `mathe.kp23b.org`, die Domain muss bei Cloudflare liegen).

**GitHub:** Repo pushen. Für automatische Deploys bei jedem Push: Dashboard → Worker → Settings → Builds → Repository verbinden. Schema-Änderungen (neue Dateien in `migrations/`) musst du weiterhin selbst mit `npm run db:migrate` einspielen.

## Admin-Bereich (`#/admin`)

- **Kurse:** anlegen, umbenennen, als Entwurf verstecken, sortieren, löschen, als JSON exportieren/importieren
- **Pfade** (Kapitel mit rundem Knopf + Symbol): anlegen, bearbeiten, sortieren, löschen
- **Übungen:** Name, linke Seite, Verbindung (=, ⇔, ⇒, ≠, ≈), richtige rechte Seite, 2–3 falsche Antworten, Merksatz – mit Live-Vorschau
- **Benutzer:** Rolle ändern, Passwort zurücksetzen, löschen

Formeln werden als **LaTeX** eingegeben (Hilfe im Dialog), z. B. `\dfrac{a^{m}}{a^{n}}`, `\sqrt[n]{x}`, `x_{1} \cdot x_{2}`, `\text{keine Lösung}`.
Aus jeder Übung erzeugt die App automatisch drei Aufgabentypen: Lücke füllen, «Stimmt das Gesetz?» und «Welche Formel ist …?».

Kurse lassen sich auch als JSON bearbeiten (Format `formel-lingo/1`, siehe `content/bm-mathe.json`) und mit «JSON importieren» einspielen. `npm run check:content -- datei.json` prüft vorher, ob alle Formeln gerendert werden können.

## Sicherheit & Grenzen

- Passwörter: PBKDF2-SHA256 mit Salt. Sitzungs-Cookie `HttpOnly`, `SameSite=Lax`, Token nur als SHA-256-Hash in der DB, 30 Tage gültig.
- Beschränkungen gegen CSRF: SameSite-Cookie + Origin-Prüfung bei schreibenden Anfragen; strenge CSP in `public/_headers`.
- Kein Schutz gegen Passwort-Raten ausser der Rechenzeit des Hashings → in Cloudflare unter *Security → WAF → Rate limiting rules* eine Regel für `/api/login` (z. B. 10 Anfragen/Minute/IP) anlegen.
- **Free-Plan:** Cloudflare begrenzt die CPU-Zeit pro Anfrage. Falls Login/Registrierung mit Fehler 1102 scheitern, `PBKDF2_ITERATIONS` in `wrangler.toml` senken (z. B. `"30000"`) oder auf Workers Paid wechseln. Bestehende Passwörter bleiben gültig (die Iterationszahl steht im Hash).
- Antworten der Übungen sind im Browser sichtbar (die Prüfung läuft im Client) – für Lernzwecke gedacht, nicht für Prüfungen.
- Fortschritts-XP/Streak werden vom Client gemeldet (auf max. 200 XP je Lektion begrenzt).
