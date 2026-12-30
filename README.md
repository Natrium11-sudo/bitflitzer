# Bitflitzer

Ein kleiner **Funke** aus Bauteil-Klötzchen rennt im Inneren eines Computers durch die Leiterbahnen. Endloser 3D-Jump-and-Run im Hochformat, gebaut mit three.js als installierbare PWA – ohne Konto, ohne Tracking, ohne Sounddateien. Alles läuft im Browser und speichert nur lokal auf dem Gerät.

## Spielen

**Im Browser (empfohlen):** Die Seite über GitHub Pages oder einen beliebigen statischen Server öffnen. Für GitHub Pages im Repo unter *Settings → Pages → Build and deployment → Deploy from a branch* den Branch `main` und den Ordner `/ (root)` wählen – danach ist das Spiel unter `https://natrium11-sudo.github.io/bitflitzer/` erreichbar.

**Lokal starten:**

```bash
npm install   # holt three.js nach vendor/ und erzeugt die Icons
npm start
# → http://localhost:3000
```

`vendor/` (three.js) und `icons/` werden bei `npm install` automatisch aus den Abhängigkeiten bzw. `icons/icon-source.jpg` erzeugt (`tools/copy-vendor.mjs`, `tools/make-icons.mjs`) und liegen im Repo bereit. Die App braucht zur Laufzeit kein npm und kein Netz.

**Auf dem Handy installieren:** Seite in Chrome (Android) oder Safari (iOS) öffnen und „Zum Startbildschirm hinzufügen“ wählen. Dann startet Bitflitzer im Vollbild, hochkant, und funktioniert nach dem ersten Laden offline.

## Steuerung

| Aktion | Touch | Tastatur |
| --- | --- | --- |
| Spur wechseln | Wischen ← → oder Tasten unten links | A / D oder ← / → |
| Springen | Wischen ↑ oder Sprung-Taste | W / ↑ / Leertaste |
| Doppelsprung | In der Luft noch einmal springen (Lüfter eingebaut oder Minipropeller) | wie Springen |
| Rutschen | Wischen ↓ oder Rutschen-Taste | S / ↓ |
| Schlag | SCHLAG-Taste | J / K / F / Eingabe |
| Pause | Pause-Knopf oben rechts | Esc / P |

## Was drin ist

- **Startmenü** mit 3D-Klötzchen-Titel, Bestwert, Lagerstand, Werkstatt, Computer, Missionen, Tages-Challenge und Einstellungen.
- **Werkstatt:** 6 Kategorien mit je 3 Varianten (18 Teile), zwei Farben, Zufallsauswahl. Fähigkeiten: Federbeine (höher springen), Greifarm (Magnet), Schild (ein Treffer), Minipropeller (Doppelsprung), Hammerarm (weiterer Schlag), Schienen (länger rutschen), Akku (längerer Boost), Blitzableiter (+Punkte).
- **Endloser Lauf** über 4 Etagen: Kaltstart, Datenhighway, Glutkern (Hitze-Meter) und Netzteil-Zone (Gewitter). Jede Etage ca. 50 s, nahtlos mit Banner.
- **Hindernisse:** Lüfterblätter mit Timing, Kabel, Sockellöcher, Staubwolken, Datenströme und Balken zum Drüberrutschen.
- **Viren-Käfer:** per Schlag oder Draufspringen besiegen. Wer einen Käfer vorbeiziehen lässt, verliert ein Herz (Start: 3 Herzen, max. 6). Alle zwei Minuten erscheint der **Pixelkäfer** mit LP-Leiste.
- **Bauteile:** RAM, CPU, GPU, SSD, Kühler, Lüfter. Im **Computer** werden daraus fünf immer größere PCs gebaut; verbaute Teile geben dauerhafte Upgrades (mehr Leben, schnellerer Start-Boost, stärkerer Magnet, langsamere Hitze, Doppelsprung, Punkte-Bonus).
- **Missionen:** 11 Ziele mit Bauteil- und Teil-Belohnungen. Freischaltbare Teile gibt es nur über Missionen.
- **Tages-Challenge:** Regel und Seed ergeben sich deterministisch aus dem lokalen Datum – alle bekommen am selben Tag dasselbe Layout. Sechs Tages-Regeln, Ziel 45 s.
- **PWA:** Manifest, Service Worker (offline), Vollbild, Hochformat, eigene Icons, WebAudio-Musik und -Geräusche ohne Dateien, Ton- und Vibrationsschalter.
- **Barrierefreie Wege:** alle Aktionen auch per Tastatur und über die Tasten im HUD.

## Projektaufbau

```
index.html            Ebenen, HUD, Importmap
css/style.css         komplettes Styling
src/config.js         zentrale Zahlen, Etagen, PCs, Tages-Regeln
src/texts.js          alle sichtbaren Texte und Namen
src/parts.js          Teile-Katalog und Freischaltungen
src/state.js          Spielstand, Missionen, Tages-Challenge, Upgrades
src/rng.js            Zufall, Hashing, Hilfsfunktionen
src/chunks.js         deterministischer Level-Generator + Bot-Prüfung
src/game.js           Lauf-Logik: Physik, Chunks, Käfer, Boss, Kamera
src/showcase.js       3D-Bühnen für Titel, Werkstatt, Computer
src/audio.js          WebAudio-Musik und Geräusche
src/ui.js             Oberfläche, HUD, Seiten, Modale, Toasts
src/main.js           Einstieg, Eingaben, Spielschleife, PWA-Anbindung
src/three/            Klötzchen-Bausteine, Funke, PC, Welt-Requisiten
vendor/               three.js (MIT) und zwei Examples-Module
tests/                Syntax- und Level-Prüfung (Node)
tools/                Statikserver, Vendor-Kopie und Icon-Erzeugung
icons/icon-source.jpg Motiv der Icons (512×512)
.github/workflows/    baut vendor/ und icons/ automatisch und committet sie zurück
```

Titel ändern: `GAME.titel` in `src/config.js` (zusätzlich `index.html`, `manifest.json`, `sw.js`-Cacheversion nachziehen). Texte ändern: `src/texts.js`.

## Prüfen

```bash
npm run check:syntax   # alle JS-Dateien + Pflichtdateien
npm run check:levels   # Bot prüft erzeugte Chunk-Ketten auf eine sichere Spur
```

Der Level-Bot spielt die Chunk-Kette im Kopf durch (Höchsttempo 35 m/s, 0,105 s pro Spurwechsel) und verlangt, dass jede Zeile eine erreichbare sichere Spur hat. Balken-Reihen sind nur durch Rutschen passierbar, Käferzeilen haben freie Nachbarspuren.

## Datenschutz

Kein Konto, keine Werbung, kein Tracking, keine externen Schriften oder Dienste. Spielstand und Einstellungen liegen im `localStorage` des Browsers. Über „Einstellungen → Spielstand löschen“ ist alles wieder weg.

## Technik & Lizenzen

- [three.js](https://threejs.org/) 0.170.0 (MIT) inkl. `RoundedBoxGeometry` und `RoomEnvironment` (MIT), lokal in `vendor/`.
- Icons mit `sharp` aus dem selbst erzeugten Motiv `icons/icon-source.jpg` gebaut (`tools/make-icons.mjs`).
- Der Code ist MIT-lizenziert, siehe [LICENSE](LICENSE).
