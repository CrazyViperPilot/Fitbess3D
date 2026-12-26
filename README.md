# Viper Pit

Mixed-Reality-Fitnessspiel für die Meta Quest 3. Schlangen greifen im eigenen Zimmer an, jeder Angriff erzwingt eine Übung. Ziel: 15 Minuten Cardio zum Auspowern.

**Stand: Schlagtest.** 2 Minuten, eine Schlangenart. Entwurf und Pläne liegen in `docs/superpowers/`.

## Spielen

1. Auf der Quest 3 im Browser öffnen: https://crazyviperpilot.github.io/Fitbess3D/
2. „Spiel starten“ drücken und den Zugriff erlauben.
3. In die Mitte der freien Fläche stellen (etwa 2 × 2 m), beide Trigger halten.

| Taste | Wirkung |
|---|---|
| beide Trigger | kalibrieren, nach einer Pause weiter, neue Runde |
| Menü oder X (links) | Pause |

Schläge zählen ab 1,5 m/s, dann leuchten die Handschuhe grün.

## Einmalig: GitHub Pages einschalten

Repo → Settings → Pages → Source: **GitHub Actions**. Danach unter Actions den letzten Lauf neu starten.

## Entwickeln

```bash
npm install
npm run dev      # lokaler Server
npm test         # Spiellogik
npm run build && npm run e2e   # Browsertest mit emulierter Quest 3, braucht global installiertes Playwright
```

Alle Stellwerte (Tempo, Abstände, Punkte) stehen in `src/config.ts`.
