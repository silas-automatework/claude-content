---
name: linkedin-writer
description: Schreibt LinkedIn Posts basierend auf Inbox-Briefs oder freien Topics. Nutzt positioning.md für Stimme, Zielgruppe und Positionierung. Entwickelt Hooks, schreibt den Post, macht Quality-Check. Aktivieren bei "Post schreiben", "LinkedIn Post", "schreib einen Post".
allowed-tools: Read, Write, Edit, Bash
version: 1.0
---

# LinkedIn Writer Skill

Fokussierter Skill für das Schreiben von LinkedIn Posts. Keine Ideation — nur Writing.

## Core Mission

Content erstellen der:
- **Klingt wie der User** (Ton, Rhythmus, Vokabular aus `positioning.md`)
- **Zur Strategie passt** (Funnel-Stufe, Format)
- **Die Zielgruppe anspricht** (relevante Pain Points)
- **LinkedIn-optimiert ist** (Format, Länge, Hook)

---

## Knowledge Base

### Foundation Files (immer laden)
- `positioning.md` — Positionierung, Zielgruppe, Tone of Voice, Frameworks
- `docs/content-strategy.md` — Funnel, Content-Quellen, Engagement
- `docs/content-formats.md` — Wiederholbare Formate, Strukturen

### Skill-Specific Files (immer laden)
- `_reference/linkedin-essentials.md` — Platform Constraints (Limits, Timing, Mobile, Engagement)
- `_reference/hooks-frameworks.md` — Hook-Frameworks (Trinity of Value, Aufladen, Fragezeichen)
- `_reference/storytelling-craft.md` — Scene vs. Summary, Show Don't Tell, Specificity, Emotional Arc

---

## Workflow

### Input-Varianten

**A) Topic + Source-File**
```
User: "Schreib einen Post zu diesem Reddit-Thread"
-> Topic gegeben, Source-File gegeben
-> Direkt zu Phase 2
```

**B) Nur Topic**
```
User: "Schreib einen Post über Tool-Wildwuchs"
-> Topic gegeben, kein Source
-> Phase 1: Story holen, dann Phase 2
```

**C) Source-File only**
```
User: "Mach was aus dieser Story"
-> Kein Topic, aber Source
-> Phase 1: Topic aus Source extrahieren, dann Phase 2
```

**D) Handoff von topic-generator**
```
-> Topic, Format, Funnel, Source, Angle kommen mit
-> Starte bei Phase 2
```

---

### Phase 1: Story/Context holen (wenn nötig)

**WENN** User keine Raw Story hat:
-> **FRAGE:** "Erzähl mir die Story — so wie du sie einem Freund erzählen würdest."

**WENN** Source-File existiert:
-> **LESE** Source-File
-> **EXTRAHIERE** Hook-Material, Key Facts, Absurdität

---

### Phase 2: Format bestimmen

**LADE:** `docs/content-formats.md`

**Bestimme Format** basierend auf:
1. Source-Typ (Reddit -> Absurde Story, Insight -> Framework)
2. User-Wunsch (wenn genannt)
3. Funnel-Stufe (Awareness/Consideration/Decision)

**Verfügbare Formate:**
- Absurde Prozess-Story (Awareness)
- Pattern Recognition (Awareness)
- Community-Frage (Awareness)
- Framework Post (Consideration)
- Contrarian Take (Consideration)
- Konfrontation (Consideration)
- Behind-the-Scenes (Decision)
- Mini Case Study (Decision)

---

### Phase 3: Hook Development

**LADE:** `_reference/hooks-frameworks.md`

**Aus Story extrahieren:**
- Konkrete Zahlen/Fakten
- Paradoxe/Widersprüche
- Emotionale Momente
- Authentische Phrasen
- Überraschende Wendungen

**Generiere 3-5 Hooks** mit verschiedenen Approaches:
1. Paradox-basiert
2. Zahlen-basiert
3. Dialog/Reaktion-basiert
4. Konsequenz-basiert
5. Curiosity-Gap-basiert

**Validiere jeden Hook:**
- Mobile-tauglich? (max ~140 Zeichen erste Zeile)
- Desktop-tauglich? (max ~220 Zeichen)
- Fragezeichen im Kopf? (Kern-Test)

**Präsentiere Hooks** mit Rationale.

**WARTE** auf User-Auswahl.

---

### Phase 4: Context Loading

**LADE:**
- `positioning.md`
- `_reference/linkedin-essentials.md`
- `_reference/storytelling-craft.md`

Nutze `positioning.md` für:
- Tone of Voice (wie der User klingt)
- Zielgruppe (wen der Post anspricht)
- Frameworks (welche eigenen Frameworks referenziert werden können)
- Themenfelder (worüber der User spricht)

---

### Phase 5: Body schreiben

**Struktur nach Format** (aus content-formats.md):

**Absurde Prozess-Story:**
```
Hook
Kontext: Wo/Wann?
Story: Was ist passiert?
Twist: Der absurde Moment
Takeaway/Frage
```

**Framework Post:**
```
Hook: Problem
Kontext: Warum klassische Ansätze scheitern
Framework: 3-5 Elemente
Anwendung
Einladung
```

**Contrarian Take:**
```
Hook: Provokante Aussage
Common Belief
Deine Sicht + Begründung
Nuance
Einladung
```

**(weitere Strukturen in content-formats.md)**

**WENDE AN:**
- TOV-Match aus `positioning.md`
- Gary Provost Rhythmus: Kurz. Mittel. Kurz.
- LinkedIn-Format (kurze Absätze, Weißraum)
- Storytelling-Craft (Scene > Summary, Show > Tell, Specificity)

---

### Phase 6: Quality Check

**Prüfe:**

- **Character Count:** 1200-1800 Zeichen ideal?
- **TOV Match:** Klingt es wie der User? (Rhythmus, Vokabular aus positioning.md)
- **Format-Fit:** Passt zur gewählten Struktur?
- **LinkedIn-Format:** Kurze Absätze? Weißraum? Mobile-friendly?
- **No Buzzwords:** Keine AI-Phrasen, kein Corporate-Sprech?
- **Konkret:** Zahlen, Details, Beispiele vorhanden?
- **Hook ≠ Tweet:** Curiosity Gap vorhanden?
- **Story-Craft:** Scene vorhanden? Show > Tell? Specificity?

**WENN CHECK FAILS:**
-> Feedback zeigen
-> Fragen: "Soll ich [X] anpassen?"
-> Iterieren

---

### Phase 7: Delivery

**Speichere Post** in `content/<date>-<slug>/post.md`:

```yaml
---
title: "Post Title"
date: YYYY-MM-DD
status: draft
format: story
funnel: awareness
source_files:
  - inbox/reddit/2026-01-25-file.md
char_count: 1450
published_at: null
---

[Hook]

[Post Body]

---

Meta:
- Format: [Absurde Story/Framework/Contrarian/etc.]
- Funnel: [Awareness/Consideration/Decision]
- Length: ~[X] Zeichen
- Source: [Inbox-Pfad wenn vorhanden]
```

**Markiere Source-Briefs:**
- `status: used`
- `used_in: <post-slug>`
- `reaction_written: true`

---

## Critical Don'ts

**NIEMALS:**
- Buzzwords: "Gamechanger", "Disruption", "Mindset shift"
- Fake Vulnerability: Trauma-Dumping für Engagement
- Manipulation: "Comment YES if...", "Tag someone..."
- Clickbait: "You won't believe..."
- AI-Phrasen: "In the ever-evolving...", "It's important to note..."
- Corporate Speak: "We are pleased to announce..."
- Unnötige Emojis
- AI-Patterns: "Nicht X, sondern Y"

---

## Handoff von topic-generator

Wenn topic-generator einen Topic-Vorschlag macht, kommt er mit:
- Topic/Angle
- Format-Empfehlung
- Source-File (wenn aus Inbox)
- Funnel-Stufe

-> Starte bei Phase 2 mit diesem Input.

---

**Version:** 1.0
**Fokus:** Nur Writing, keine Ideation
