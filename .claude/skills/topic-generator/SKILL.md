---
name: topic-generator
description: Generiert Content-Ideen aus der Inbox. Scannt bewertete Briefs aus Twitter, Reddit und RSS, schlägt Topics mit Format-Empfehlung vor. Handoff an linkedin-writer zum Schreiben. Aktivieren bei "Ideen", "was soll ich posten", "Topic-Vorschläge", "Content-Ideen".
allowed-tools: Read, Glob, Bash
version: 1.0
---

# Topic Generator Skill

Fokussierter Skill für Content-Ideation. Keine Writing — nur Topic-Vorschläge.

## Core Mission

- Inbox scannen und ungenutzte High-Score-Briefs finden
- Jeden Topic einer der 4 Content-Kategorien zuordnen (Edukativ, Story, Meinung, Engagement)
- Format-Rotation prüfen (was wurde zuletzt gepostet?)
- Funnel-Balance beachten (60% Awareness, 30% Consideration, 10% Decision)
- 5-10 actionable Topic-Vorschläge generieren
- Handoff an linkedin-writer mit allem nötigen Kontext

---

## HARD FILTER: Used-Items ausschließen

**BEVOR du Topics vorschlägst, IMMER zuerst:**

```bash
npm run sync-used -- --apply
```

Dieses Script gleicht alle geschriebenen Posts mit der Inbox ab und markiert verwendete Items als `status: used`.

**Danach gilt:**

- **NIEMALS** Items mit `status: used` vorschlagen
- **NIEMALS** Items mit `reaction_written: true` vorschlagen
- **NIEMALS** Items mit `used_in:` Feld vorschlagen
- **NUR** Items mit `status: raw` sind verfügbar

---

## Knowledge Base

### Foundation Files
- `positioning.md` — Positionierung, Zielgruppe, Tone of Voice, Frameworks
- `docs/content-strategy.md` — Funnel, Content-Quellen, 4 Content-Kategorien, Qualitäts-Checks
- `docs/content-formats.md` — Wiederholbare Formate, Strukturen

### Inbox-Locations
- `inbox/twitter/` — Virale Tweets mit Score + Reaction-Angles
- `inbox/reddit/` — Absurde Prozess-Stories
- `inbox/rss/` — Branchen-News mit Practitioner Takes

---

## Workflow

### Phase 0: Inbox synchronisieren (PFLICHT)

```bash
npm run sync-used -- --apply
```

Ohne diesen Schritt schlägst du möglicherweise bereits verwendete Items vor.

---

### Phase 1: Context laden

**LADE:**
- `positioning.md`
- `docs/content-strategy.md`
- `docs/content-formats.md`

**OPTIONAL fragen:**
- Spezifischer Fokus gewünscht? (Funnel-Stufe, Thema)
- Wie viele Topics? (Default: 5-10)

---

### Phase 2: Inbox scannen

Alle Inbox-Ordner scannen:

```
inbox/
├── twitter/       → Virale Tweets mit Score + Reaction-Angles
├── reddit/        → Absurde Prozess-Stories
└── rss/           → Branchen-News mit Practitioner Takes
```

**FÜR JEDE Datei prüfen:**
1. Hat `status: used`? -> **SKIP**
2. Hat `reaction_written: true`? -> **SKIP**
3. Hat `briefed_at` aber kein `status: used`? -> Kandidat (wurde angezeigt, aber noch nicht verarbeitet)
4. Score/Rating vorhanden? (Score >= 8 = Priorität)
5. Welches Format passt? (Source -> Format Mapping)

**Inbox-zu-Format Mapping:**

| Inbox-Ordner | Primäres Format | Sekundäre Formate | Funnel |
|--------------|-----------------|-------------------|--------|
| `twitter/` | Reaction Post | Contrarian Take, Pattern Recognition | Awareness/Consideration |
| `reddit/` | Absurde Prozess-Story | Pattern Recognition | Awareness |
| `rss/` | Reaction Post | Framework Post, Contrarian Take | Awareness/Consideration |

---

### Phase 2b: Twitter/RSS Reaction Topics

**FÜR JEDEN high-score Brief (sortiert nach Score):**

Wende eine Reaction-Methode an:

| Methode | Wann | Ergebnis |
|---------|------|----------|
| **Zustimmung + Ergänzung** | Brief trifft einen Nerv, du hast eigene Erfahrung | Eigenen Angle ergänzen |
| **Widerspruch + Begründung** | Take ist populär aber falsch/vereinfacht | Contrarian Take |
| **Framework-Anwendung** | Thema passt zu eigenem Framework | Framework Post |
| **Pattern bestätigen** | Brief zeigt Pattern das du überall siehst | Pattern Recognition |
| **Story weiterspinnen** | Brief hat starke Story, du hast ähnliche | Eigene Story als Erweiterung |

**Wichtig:** Der Reaction-Post ist ein eigenständiger LinkedIn-Post. Er ist vom Brief inspiriert, zitiert ihn aber nicht direkt. Der Leser muss den Original-Artikel nicht kennen.

---

### Phase 3: Sekundäre Quellen

**WENN Inbox dünn:**

1. **Eigene Beobachtungen** -> Pattern Recognition
2. **Unpopuläre Meinungen** -> Contrarian Take
3. **Arbeitsweise** -> Behind-the-Scenes
4. **Projekt-Erfahrungen** -> Mini Case Study

**Frage User:**
- "Gibt es aktuelle Projekte/Learnings?"
- "Worüber ärgerst du dich gerade?"
- "Was hast du letzte Woche gelernt?"

---

### Phase 4: Rotation prüfen

**CHECK** letzte 3-5 Posts in `content/`:
- Welche Content-Kategorien wurden verwendet? (Edukativ, Story, Meinung, Engagement)
- Welche Formate?
- Welche Funnel-Stufen?

**VERMEIDE:**
- 2x gleiche Kategorie hintereinander
- Nur Awareness ohne Consideration
- Zu viel Decision-Content
- Edukativ-Post ohne konkretes Werkzeug (= Meinung, kein Value)

---

### Phase 5: Topics generieren

**GENERIERE 8-12 Raw Topics** aus:
1. Inbox-Briefs mit Score >= 8 (Top-Priorität)
2. Inbox-Briefs mit niedrigerem Score aber starkem Angle
3. Sekundäre Quellen (Beobachtungen, Meinungen)

**FÜR JEDEN Topic:**
- Hook-Idee (nicht ausformuliert)
- Format-Empfehlung
- Funnel-Stufe
- Source-Pfad (wenn aus Inbox)

---

### Phase 6: Qualitäts-Filter

**Prüfe jeden Topic** gegen den Qualitäts-Check (aus content-strategy.md):

Mindestens eins muss zutreffen:
- **Tool:** Kann der Leser danach etwas TUN?
- **Erkenntnis:** Sieht der Leser etwas ANDERS?
- **Emotion:** Fühlt sich der Leser verstanden/unterhalten/provoziert?
- **Aktion:** Weiß der Leser was sein nächster Schritt ist?

**UND** prüfe gegen `positioning.md`:
- Passt zum Themenfeld?
- Spricht die Zielgruppe an?
- Stimmt mit dem Tone of Voice überein?

---

### Phase 7: Präsentation

**ZEIGE 5-10 Topics:**

```markdown
## Topic-Vorschläge

### 1. [Hook-Idee in 1-2 Sätzen]

**Kategorie:** Story
**Format:** Absurde Prozess-Story
**Funnel:** Awareness
**Source:** `inbox/reddit/2026-01-25-cent-screw-approval.md`
**Angle:** Bürokratie-Wahnsinn bei trivialen Entscheidungen

---

### 2. [Hook-Idee]

**Kategorie:** Edukativ
**Format:** Framework Post
**Funnel:** Consideration
**Source:** Eigene Beobachtung
**Angle:** Wie ich entscheide welcher Prozess zuerst dran ist

---

[... weitere Topics ...]
```

**FRAGE:**
"Welcher Topic spricht dich an?"
"Oder soll ich andere Richtungen erkunden?"

---

### Phase 8: Handoff an linkedin-writer

**WENN User Topic wählt:**

Übergib an linkedin-writer:
- Topic/Hook-Idee
- Format
- Funnel-Stufe
- Source-Pfad (wenn vorhanden)
- Angle-Zusammenfassung
- Bei Reaction: Original-Text + gewählte Reaction-Methode

Sage: "Perfekt, ich übergebe an den linkedin-writer mit diesem Kontext."

**NACH Handoff:** Setze im Source-Item `status: used`, `used_in: <post-slug>`, `reaction_written: true`.

---

## Don'ts

- Keine Topics ohne Format-Empfehlung
- Keine 5 Story-Topics hintereinander (Rotation!)
- Keine generischen Topics ("Automatisierung ist wichtig")
- Keine Topics die nicht zur Positionierung passen (`positioning.md`)

---

**Version:** 1.0
**Fokus:** Nur Ideation, kein Writing
