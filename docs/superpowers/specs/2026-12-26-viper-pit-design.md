# Viper Pit – Entwurf

Stand: 2026-12-26. Punkte mit **(Vorschlag)** hat Claude festgelegt; sie sind nicht ausdrücklich abgesprochen.

## Worum es geht

Ein Mixed-Reality-Fitnessspiel für die Meta Quest 3, gebaut mit three.js. Schlangen greifen im eigenen Zimmer an, jeder Angriff erzwingt eine Übung.

**Warum:** 15 Minuten Cardio zuhause, nach denen man ausgepowert ist, und zwar auch dann noch, wenn man fitter wird.

### Ziele
- Eine Session dauert genau 15:00 (Pausen über das Menü zählen nicht mit).
- Die Belastung passt sich während der Session der Form des Spielers an.
- Start über einen Link im Quest-Browser, ohne Installation.
- Erfolgsmaß **(Vorschlag)**: Nach der Session tippt man seine Anstrengung von 1 bis 10 an. Ziel ist 8 oder mehr.

### Nicht-Ziele
Mehrspieler, Bestenliste im Netz, Konten, andere Headsets, Raumscan als Voraussetzung, Pulsmessung (im Browser nicht verfügbar), Kalorienangaben (wären nur geraten).

### Was es zum Fehlschlag machen würde
- Die Session endet vorzeitig, weil man „verliert“.
- Man steht länger herum, als man sich bewegt (außer in den Pausen).
- Treffer fühlen sich ungenau an oder das Bild ruckelt.
- Man läuft gegen Möbel.

## Ablauf einer Session

| Abschnitt | Dauer | Inhalt |
|---|---|---|
| Aufwärmen | 1:30 | einzelne langsame Schlangen, alle Bewegungen einmal |
| Runde 1 | 2:00 + 0:30 Pause | Schläge |
| Runde 2 | 2:00 + 0:30 Pause | + Kniebeugen |
| Runde 3 | 2:00 + 0:30 Pause | + Ausweichen |
| Runde 4 | 2:00 + 0:30 Pause | alles gemischt |
| Runde 5 | 2:00 + 0:30 Pause | Riesenviper |
| Cooldown | 1:00 | ruhige Atemanleitung, Auswertung |

Vor dem Start liegt eine Kalibrierung, die nicht mitzählt: aufrecht stehen, beide Trigger halten. Sie setzt Standhöhe, Arenamitte und Blickrichtung.

Absetzen der Brille oder die Menütaste am linken Controller hält Uhr und Gegner an. Weiter geht es nach einem Countdown von 3 Sekunden.

## Angriffe und Übungen

| Angriff | Übung | Erfolg, wenn |
|---|---|---|
| Stoßviper (von vorn, Brust- bis Kopfhöhe) | gerader Schlag | Controller trifft den Kopf mit mindestens 1,5 m/s |
| Hakenviper (von der Seite) | Haken | Treffer mit überwiegend seitlicher Bewegung |
| Schwarm (4–12 kleine Schlangen) | schnelle Schlagserie | jede zählt einzeln, Mindesttempo 1,0 m/s |
| Fegender Leib (waagerecht auf Kopfhöhe) | Kniebeuge | Kopf mindestens 25 % der Standhöhe tiefer |
| Sturzbiss (gerade auf den Körper) | Ausfallschritt zur Seite | Kopf mindestens 0,4 m neben der Bisslinie |

- Jeder Angriff kündigt sich an: Leuchtspur, räumliches Zischen und eine für die Übung feste Farbe.
- Sturzbisse wechseln die Seite, damit man in der Mitte bleibt.
- Es gibt nie zwei Angriffe, die sich widersprechen (etwa Schlag oben, während man unten sein muss).
- Ein Biss kostet Punkte und die Combo. **Man kann nicht sterben, und Bisse kosten nie Trainingszeit.**
- Bekannte Grenze: Beine werden nicht erfasst. Wer sich nur vorbeugt statt in die Knie zu gehen, wird trotzdem gewertet.

Alle Zahlen sind Startwerte, stehen gesammelt in einer Konfigurationsdatei und werden nach Tests im Headset nachgestellt.

### Riesenviper
Drei Phasen aus bekannten Angriffen, dazwischen kurze Fenster, in denen der Kopf offen liegt und eine Schlagserie Schaden macht. Ihre Lebenspunkte richten sich nach der aktuellen Intensität, sodass sie normalerweise in den letzten 15 Sekunden fällt. Fällt sie früher, füllt ein Schwarm die Restzeit; fällt sie nicht, zieht sie sich zurück und kommt beim nächsten Mal wieder.

## Anpassung an die Form

Eine Intensität von 0 bis 1 steuert Abstand der Angriffe, Anfluggeschwindigkeit, Schwarmgröße, Länge der Kombinationen und Anteil der Beinübungen.

- Alle 10 Sekunden werden die letzten 20 Sekunden ausgewertet: Trefferquote, Reaktionszeit und Kniebeugentiefe.
- Trefferquote über 85 % und Reaktionszeit nicht schlechter als der Sessionschnitt: Intensität +0,05.
- Trefferquote unter 65 % oder Kniebeugen, die zunehmend zu flach werden: Intensität −0,08.
- Dazwischen bleibt sie gleich.
- Eine Untergrenze pro Runde sorgt dafür, dass immer gearbeitet wird. Nachlassen heißt mehr Abstand zwischen Angriffen, nicht flachere Kniebeugen.
- Die erste Session startet bei 0,3. Danach: Durchschnitt der letzten Session, +0,05 bei Anstrengung unter 7, −0,05 bei 10. **(Vorschlag)**

## Raum und Sicherheit

- Freie Fläche von etwa 2 × 2 m. Ein leuchtender Ring am Boden zeigt die Arena.
- Der Ring ist wichtig, weil die Quest in Mixed Reality ihre eigene Schutzgrenze womöglich nicht anzeigt.
- Entfernt sich der Kopf mehr als 0,8 m von der Mitte, kommen keine neuen Angriffe, und ein Pfeil weist zurück. Die Uhr läuft weiter.
- Angriffe kommen nur von vorn und von den Seiten (bis 80° neben der Blickrichtung).
- Hat die Quest den Raum bereits gescannt, brechen Schlangen aus der nächstgelegenen Wand. Sonst öffnen sich Löcher frei im Raum in 2,5 m Entfernung. Beides spielt sich gleich.

## Aussehen, Ton und Rückmeldung (Vorschlag)

- Zimmer bleibt sichtbar, leicht abgedunkelt. Schlangen kantig-stilisiert, giftgrün und violett leuchtend, alles im Code erzeugt.
- Treffer: Schlange zerplatzt in Funken, Controller vibriert je nach Schlagtempo.
- Ton im Browser erzeugt: räumliche Effekte und ein treibender Beat, dessen Tempo der Intensität folgt. Keine lizenzierte Musik.
- Anzeige schwebt oberhalb des Sichtzentrums: Restzeit, Runde, Combo, Punkte. Sprache: Deutsch.

## Auswertung

Am Ende: Punkte, Treffer, Trefferquote, Kniebeugen, Ausweichschritte, längste Combo, Durchschnittsintensität, Vergleich mit dem Bestwert, Frage nach der Anstrengung. Die letzten 100 Sessions bleiben im Browser der Brille gespeichert; werden dessen Daten gelöscht, sind sie weg.

## Ansätze

- **A) Festes Programm** mit drei Stufen: einfach und vergleichbar, aber bald auswendig gelernt und zu leicht.
- **B) Fester Rahmen, Gegner nach Form: gewählt.** Jede Session fordert an der eigenen Grenze, und die 15 Minuten bleiben sicher. Preis: Feintuning im Headset.
- **C) Endlos-Arcade:** hoher Reiz, aber an schlechten Tagen nach wenigen Minuten vorbei. Widerspricht dem Ziel.

## Technik

- Von Daniel vorgegeben: three.js, Meta Quest 3. Bestätigt: Controller statt Handtracking, etwa 2 × 2 m Platz, Link über GitHub Pages.
- Festgelegt von Claude: TypeScript und Vite, WebXR-Sitzung `immersive-ar`, keine Spiel-Engine.
- Spiellogik (Uhr, Anpassung, Angriffsplan, Trefferprüfung, Punkte) ist von three.js getrennt und ohne Headset testbar.
- Ein Quest-Emulator (iwer) dient nur der Entwicklung und automatischen Tests. Er ersetzt keinen Test auf der Brille.
- Leistung: 90 Hz angestrebt, nie unter 72 Hz.
- Auf Geräten ohne Mixed Reality zeigt die Seite nur einen Hinweis, sie auf der Quest 3 zu öffnen.
- Veröffentlichung per GitHub Action. Pages muss einmalig in den Repo-Einstellungen aktiviert werden (Quelle: GitHub Actions).

## Reihenfolge

1. **Erster Schlagtest:** Kalibrierung, Ring, Stoßviper, Vibration, 2 Minuten. Früh auf die Brille, denn wenn sich der Schlag nicht gut anfühlt, trägt der Rest nicht.
2. **Volles Training:** alle Angriffe, 15-Minuten-Ablauf, Pause, Auswertung.
3. **Anpassung und Riesenviper.**
4. **Feinschliff:** Wanddurchbrüche, Musik, Effekte, Bestwerte.

Nach jedem Schritt spielt Daniel auf der Brille, danach werden die Werte nachgestellt.

## Dem Umsetzenden überlassen

Dateistruktur, Aufbau der Schlangenmodelle, genaue Bewegungsmuster, Punkteformel, Klanggestaltung.
