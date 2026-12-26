# Schlagtest Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Spielbarer 2-Minuten-Test auf der Quest 3: kalibrieren, Stoßvipern aus der Luft boxen, Treffer spüren, Ergebnis sehen.

**Architecture:** `src/logic/` enthält reine Spiellogik ohne three.js; `PunchGame.update(dt, input)` liefert Ereignisse. `src/view/` stellt den Zustand dar und reagiert auf Ereignisse. `src/main.ts` verbindet WebXR-Eingaben, Logik und Darstellung.

**Tech Stack:** TypeScript 7.1, Vite 8.4, three 0.188, Vitest 5.1; iwer 2.10 und das vorinstallierte Playwright nur für den Browsertest.

**Spec:** `docs/superpowers/specs/2026-12-26-viper-pit-design.md` (Reihenfolge, Schritt 1). Schritte 2 bis 4 bekommen eigene Pläne, nachdem Daniel den Schlag auf der Brille beurteilt hat.

## Global Constraints

- Sitzung `immersive-ar`, Referenzraum `local-floor`, Controller statt Handtracking.
- Treffer erst ab 1,5 m/s Controllertempo.
- Ring und Rückholgrenze 0,8 m um die Mitte; Löcher 2,5 m entfernt; Angriffe höchstens 80° seitlich.
- Bisse kosten Combo und Punkte, nie Zeit. Fortsetzen nach 3 Sekunden Countdown.
- 90 Hz angestrebt, nie unter 72 Hz. Keine externen Modelle, Klänge oder Bilder.
- Oberfläche Deutsch. `src/logic/` importiert nichts aus three.js. Alle Stellwerte in `src/config.ts`.

## Review Focus

- Tracking springt oder setzt aus: kein Phantomtreffer (Task 1).
- Schneller Schlag überspringt den Kopf zwischen zwei Bildern: zählt trotzdem (Task 1).
- Brille abgesetzt, langes Bild: Uhr und Vipern springen nicht (Task 2).
- Quest-Taste lange gedrückt (Neuzentrierung): Arena wird neu gesetzt, Restzeit bleibt (Task 2).
- Kalibrierung im Sitzen oder ohne Bodenhöhe: Hinweis statt falscher Arena (Task 1).

---

### Task 1: Projekt, Kalibrierung und Trefferprüfung

**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `src/config.ts`, `src/logic/vec.ts`, `src/logic/arena.ts`, `src/logic/punch.ts`; Test `tests/arena.test.ts`, `tests/punch.test.ts`

**Interfaces – Produces:**
- `V3 = {x,y,z}`; `HeadPose = {pos: V3; yaw: number}` (yaw 0 blickt nach −z, positiv nach links)
- `Arena = {x,z,yaw,standHeight}`; `toWorld(a, right, up, forward): V3`; `centerDistance(a, p): number`
- `class Calibrator { progress; tooLow; update(dt, head: HeadPose|null, holding: boolean): Arena|null }`
- `class HandTracker { pos; prev; speed; update(pos: V3|null, dt): void }` (speed = Spitze der letzten 0,1 s)
- `sweptHit(h0,h1,s0,s1,r): boolean` (kleinster Abstand zweier linear bewegter Punkte)

- [ ] Tests: Halten 1 s ergibt gemittelte Mitte, Blickrichtung und Höhe; Loslassen setzt zurück; Kopf unter 0,9 m ergibt `tooLow` und keine Arena; `toWorld` bei yaw 90° ergibt Punkt bei −x; 0,02 m je 10 ms ergibt 2 m/s; `null` oder Sprung über 15 m/s ergibt 0; Durchschuss zwischen zwei Bildern trifft; paralleler Vorbeiflug trifft nicht.
- [ ] `npx vitest run` schlägt fehl (Module fehlen).
- [ ] Implementieren, bis `npx vitest run` und `npx tsc --noEmit` sauber sind.
- [ ] Commit.

### Task 2: Spielablauf

**Files:** Create `src/logic/clock.ts`, `src/logic/viper.ts`, `src/logic/spawner.ts`, `src/logic/game.ts`; Test `tests/clock.test.ts`, `tests/viper.test.ts`, `tests/game.test.ts`

**Interfaces:**
- Consumes: alles aus Task 1.
- Produces:
  - `SessionClock(duration, countdown) { state: 'countdown'|'running'|'paused'|'done'; elapsed; remaining; countdownLeft; update(dt); pause(); resume() }`
  - `Viper { id; hole; target; pos; prevPos; phase: 'telegraph'|'strike'|'gone'; update(dt, aim: V3) }`
  - `Spawner(rng) { update(dt, elapsed): SpawnSpec[] }`, `SpawnSpec = {bearing; side; delay; flight}`
  - `PunchGame(rng?) { phase: 'calibrate'|'countdown'|'running'|'paused'|'result'; arena; vipers; stats; clock; outside; update(dt, input): GameEvent[]; pause(); restart() }`
  - `GameInput = {head: HeadPose|null; left: V3|null; right: V3|null; holding: boolean; pausePressed: boolean; recentered: boolean}`

Startwerte: Ankündigung 0,8 s; Flug 1,1 → 0,75 s; Abstand 1,8 → 0,9 s über 120 s; ab 60 s mit 25 % Wahrscheinlichkeit Doppel im Abstand 0,25 s; Seiten wechseln; Lochrichtung bis 35°. Ziel beim Losschnellen: ±0,15 m neben dem Kopf, 78–98 % der aktuellen Kopfhöhe. Punkte 100 × (1 + ⌊Combo/10⌋, höchstens 4), Biss −50, nie unter 0.

- [ ] Tests: Uhr endet bei genau 120 s; Pause friert ein; Fortsetzen erst nach 3 s; Treffer ab 1,5 m/s, darunter `weak` höchstens einmal je Viper; Biss setzt Combo zurück, nicht die Uhr; dt 5 s wird auf 0,1 s begrenzt; außerhalb 0,8 m keine neuen Vipern; `recentered` führt zur Kalibrierung mit erhaltener Restzeit; keine Viper überlebt das Ende; Punkte nie negativ; beide Controller über 2 s weg pausiert.
- [ ] Fehlschlag prüfen, implementieren, Tests und Typprüfung grün, Commit.

### Task 3: Darstellung, Ton und WebXR

**Files:** Create `index.html`, `src/main.ts`, `src/input.ts`, `src/audio.ts`, `src/view/{world,snakeView,sparks,hud,gloves}.ts`; Test `e2e/smoke.cjs`

**Interfaces:**
- Consumes: `PunchGame`, `GameEvent`.
- Produces: `window.__viper` (nur mit `?debug`) mit `{phase, remaining, stats, vipers}` für den Browsertest.

- [ ] Browsertest: iwer als Quest 3 einspielen, Seite öffnen, Mixed Reality starten, beide Trigger halten, Phase `running` erreichen, eine Viper mit schnellem Schlag treffen, `stats.hits >= 1`, keine Konsolenfehler, Zeichenaufrufe unter 100, Bildschirmfotos ablegen. Zusätzlich: ohne WebXR erscheint „Öffne diese Seite auf deiner Meta Quest 3“.
- [ ] Fehlschlag prüfen, implementieren: Anzeige über Sichthöhe, Ring (rot außerhalb), Pfeil zur Mitte, abgedunkelter Raum, kantige Vipern, Funken, Handschuhe, Vibration nach Tempo (1,5 → 0,4; 6 m/s → 1,0), räumliches Zischen. Pause über Menütaste, ersatzweise X.
- [ ] `npm run build && npm run e2e` grün, Bildschirmfotos ansehen, Commit.

### Task 4: Veröffentlichung

**Files:** Create `.github/workflows/deploy.yml`, `README.md`

- [ ] Action bei Push auf `main` und den Arbeitsbranch: `npm ci`, Tests, Build, Pages-Upload. README mit Start, Bedienung und dem einmaligen Pages-Schritt.
- [ ] Push; Lauf prüfen. Ohne aktiviertes Pages scheitert nur der Veröffentlichungsschritt.
