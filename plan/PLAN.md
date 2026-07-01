---
name: Electron App Store Plan
overview: Yes — you can sell an Electron writing app on both stores. Story Creator uses a local SQLite database per project (with file export for backup/publish), plus directional relationship arcs, timeline, character lifecycle, background/motives, and Events. Local-first, sandbox-friendly.
todos:
  - id: scaffold-electron
    content: Scaffold Electron + Vite app; schema for story timeline, narrative blocks, and directional bond arcs
    status: pending
  - id: story-timeline
    content: Story clock (absolute date or Day 0); time anchors on chapter/scene/paragraph; inherit + resolve story time
    status: pending
  - id: story-bible
    content: Story Bible — character lifecycle + background/motives; Events; Places; directional arcs
    status: pending
  - id: context-engine
    content: Bonds + lifecycle + background/motive hints + events at story time T
    status: pending
  - id: core-editor
    content: Editor with time anchors, character lifecycle panel, timeline ruler, bond editor, side-notes
    status: pending
  - id: file-io
    content: ProjectService — SQLite (better-sqlite3), migrations, WAL auto-save; export archive zip + publish formats
    status: pending
  - id: mac-mas-config
    content: Add MAS entitlements, mas/mas-dev targets, and verify file picker + export flows under App Sandbox
    status: pending
  - id: win-appx-config
    content: Add Windows appx/MSIX target and test sideload on Windows
    status: pending
  - id: license-editions
    content: LicenseService — Demo vs Full feature gates; Store IAP unlock; upgrade UI at paywall moments
    status: pending
  - id: store-accounts
    content: Register Apple + Microsoft accounts; Demo (free) + Full (IAP) listings and screenshots
    status: pending
  - id: ci-release
    content: Set up macOS + Windows CI to build, sign, and publish store packages on release tags
    status: pending
isProject: false
---

# Electron App on Mac and Microsoft Stores

## Short answer

**Yes, it is possible** to ship and sell an Electron app on both stores. Many production apps do this (e.g. Slack, VS Code historically, Notion, etc.). Electron is officially documented for [Mac App Store (MAS)](https://www.electronjs.org/docs/latest/tutorial/mac-app-store-submission-guide) and [Microsoft Store (AppX/MSIX)](https://www.electron.build/appx) distribution.

**Not possible:** iOS App Store. Electron targets desktop only (macOS, Windows, Linux). Mobile would require a different stack (native Swift, React Native, Capacitor, etc.).

---

## Product: Story Creator

A desktop writing app for authors working across **three story formats**, with a **relationship-aware Story Bible** that helps authors write logically consistent narratives.

### Core selling point: directional, multi-attribute living relationships

Authors define **Characters**, **Events**, and **Places**, then model **directional relationship arcs** — how A feels toward B can differ completely from how B feels toward A, and each direction can carry **multiple attributes at once**.

Relationships are **not** a single label like "loves" or "hates". They are **living attribute sets** that develop, evolve, and layer over the story.

**Turning-point example (asymmetric + layered):**

| Direction | Scene 5 (before) | After Scene 8 (*Bob kisses Carol*) |
|-----------|------------------|--------------------------------------|
| **Alice → Bob** | `love` | `love_turned_hate`, `still_cares` |
| **Bob → Alice** | `love` | `love`, `regret` |

1. Scene 5 — both in scene → side notes show mutual love from each character's perspective
2. Scene 8 — turning point; author adds transitions per direction (not one shared flip)
3. Scene 12 — both in scene → **two directional notes**:

> **Alice → Bob:** *Alice's love for Bob has turned to hate, but she still cares — bitterness mixed with lingering attachment (since Scene 8).*

> **Bob → Alice:** *Bob still loves Alice and regrets what he did — guilt may show in how he speaks or acts toward her.*

Side notes are **story-time-aware**, **direction-aware**, and **position-aware**: the engine resolves each bond's effective attributes **as of the current block's place in the story timeline** (chapter, scene, or paragraph), not a single global state.

### Story timeline: when things happen

Every project has a **story clock** anchored at the beginning:

| Mode | Anchor | Example |
|------|--------|---------|
| **Relative** (default) | Day 0 | "Day 12, Hour 3" — no real-world calendar needed |
| **Absolute** | Exact start date/time | "15 March 1847" — historical or precise fiction |

**Any narrative block can point to a story time:**

- **Chapter** — e.g. "Day 30 – Day 45" (span) or "1 June 1847"
- **Scene** — inherits chapter time unless overridden
- **Paragraph** — pin a moment inside a scene (flashback, parallel thread, precise beat)
- **Game node** — story time or in-game day counter

```mermaid
flowchart TD
  Clock[Story clock: Day 0 or 1847-03-15] --> Chapter[Chapter: Day 30-45]
  Chapter --> Scene[Scene: Day 32 evening]
  Scene --> ParaA[Paragraph: Day 32 8pm]
  Scene --> ParaB[Paragraph: Day 28 flashback]
  ParaB --> Resolver[StoryTime Resolver]
  ParaA --> Resolver
  Resolver --> BondState[Effective bonds at that moment]
  BondState --> SideNotes[Side notes + consistency hints]
```

**Example — flashback paragraph:**

- Chapter anchored at **Day 32**
- A paragraph inside is tagged **Day 5** (flashback to when Alice and Bob were still in love)
- Context Engine uses **Day 5** for that paragraph → side notes show `love`, not post-betrayal `love_turned_hate`
- Optional hint: *"This paragraph is set before the betrayal (Day 8) — relationship state reflects earlier story time."*

**Events** in the Story Bible are **first-class timeline forces** — not just timestamps for personal beats, but story-shaping occurrences like **wars**, **disasters**, **revolutions**, and **plagues** that span time, affect places, and cascade into relationship and character changes.

### Events: wars, disasters, and story-shaping forces

Events sit alongside Characters and Places as pillars of the Story Bible. They anchor the timeline and drive consistency reminders across the whole narrative.

| Event kind | Time shape | Example | Story impact |
|------------|------------|---------|--------------|
| **Personal** | Point in time | Bob kisses Carol; Alice's wedding | Triggers relationship transitions |
| **War** | **Span** (start → end) | The Northern War, Day 100–500 | Ongoing tone; factions; character danger |
| **Disaster** | Point or span | Earthquake Day 80; plague Year 2–3 | Affects places; casualties; displacement |
| **Political** | Point or span | Revolution, treaty signed | Shifts alliances (game: ally/enemy) |
| **Custom** | Either | Author-defined | Flexible |

```mermaid
flowchart TD
  War[Event: Northern War Day 100-500]
  Disaster[Event: Great Earthquake Day 80]
  Personal[Event: Bob kisses Carol Day 8]

  War --> Places[Place: Capital under siege]
  War --> Bonds[Bond transitions: ally to enemy]
  War --> Scenes[Scenes Day 150: ambient war context]

  Disaster --> Places2[Place: Harbor destroyed]
  Disaster --> Lifecycle[Character deaths linked]

  Personal --> Transitions[Alice→Bob: love_turned_hate]
```

**Point events** occur at a single story moment. **Span events** (wars, long disasters) have `startTime` + `endTime` — any scene whose story time falls inside the span gets **ambient context**:

> *The Northern War is ongoing (Day 100–500) — consider danger, scarcity, and wartime relationships.*

**Event schema (extends bible entity):**

```typescript
type EventKind = 'personal' | 'war' | 'disaster' | 'political' | 'social' | 'custom';

interface StoryEvent extends StoryEntity {
  type: 'event';
  kind: EventKind;
  startTime: StoryTime;
  endTime?: StoryTime;           // span events: war, plague, occupation
  placeIds?: string[];             // affected locations
  participantIds?: string[];       // key characters involved
  description?: string;
  impacts?: EventImpact[];         // authored links to consequences
}

interface EventImpact {
  kind: 'relationship_transition' | 'character_death' | 'place_note' | 'disposition_shift';
  targetId: string;                // arc id, character id, or place id
  note?: string;                   // "City walls breached"
}
```

**How events connect to the rest of the bible:**

- **Relationship transitions** — `triggerEventId` points to personal or large-scale events (*war declaration* shifts factions)
- **Character lifecycle** — `deathEventId` links a death to a disaster or battle
- **Places** — events tag affected `placeIds`; scenes at that place during the event get place-specific hints
- **Narrative blocks** — tag `eventIds` when a scene **depicts** an event; story time also **auto-detects** overlapping span events
- **Game mode** — war/disaster events can batch-shift dispositions (e.g. kingdom A → enemy after war declaration)

**Event-aware Context Engine (in addition to bonds + lifecycle):**

1. **Overlap detection** — scene at Day 150 overlaps Northern War (Day 100–500) → ambient event note
2. **Explicit tag** — scene tags `eventIds` → detailed note about that event's nature and impacts
3. **Participant focus** — tagged character in `participantIds` → *"Marcus is a key figure in the Northern War."*
4. **Place + event** — scene at Harbor + Earthquake event → *"Harbor was devastated on Day 80 — describe damage or recovery."*
5. **Timeline hint** — scene time before event start but tags the event → *"This event hasn't occurred yet at this story time."*

**Author UX:**

- **Event editor** in Story Bible: kind, start/end, places, participants, linked impacts
- **Timeline panel** shows span events as colored bands (wars as long bars, disasters as markers)
- Creating a relationship transition or death offers *"Link to Event?"* — ties consequences to causes
- Quick-create event from scene: *"Add war/disaster/personal event at this story time"*

Personal events (betrayal, kiss) and epic events (war, disaster) share the same engine — scale differs, mechanics don't.

### Character lifecycle: when characters exist in the story

Characters have **time-bound status** tied to the same story clock — so the app knows whether someone can plausibly appear in a scene and how old they are.

| Lifecycle field | Purpose | Example |
|-----------------|---------|---------|
| **Born** | When the character was born | Day −7300 (32 years before Day 0) or 15 March 1815 |
| **Story entrance** | When they first enter the narrative | Day 0 (present from the start) or Day 20 (arrives mid-story) |
| **Age at story start** | Required if they **pre-exist** at Day 0 | "32 years old on Day 0" |
| **Deceased** | When they die (optional) | Day 200 — absent scenes after this unless flashback |

**Three common character profiles:**

```mermaid
flowchart LR
  subgraph preExisting [Pre-exists at Day 0]
    A[ageAtStoryStart: 32]
    B[storyEntrance: Day 0]
  end
  subgraph bornInStory [Born during story]
    C[born: Day 45]
    D[storyEntrance: Day 45]
  end
  subgraph lateEntrance [Exists off-screen first]
    E[ageAtStoryStart: 40]
    F[storyEntrance: Day 20]
  end
```

1. **Pre-existing at Day 0** — set `ageAtStoryStart` (e.g. 32); `storyEntrance` defaults to Day 0; `born` optional (derivable from age + epoch)
2. **Born during the story** — set `born` at story time; entrance usually matches birth or first on-page appearance
3. **Late entrance** — existed before Day 0 (`ageAtStoryStart`) but narratively enters at Day 20 (`storyEntrance` > Day 0)

**Age at current block** (computed):

```
If character.born is set:
  age = difference(born, blockStoryTime)
Else if character.ageAtStoryStart is set:
  age = ageAtStoryStart + elapsed(blockStoryTime, Day 0)
```

Side note when tagging a character: *"Marcus is 34 years old at Day 730 (two years after story start)."*

**Lifecycle consistency hints (MVP, soft):**

| Condition | Hint |
|-----------|------|
| Scene at Day 5, character `storyEntrance` = Day 20 | *"Marcus hasn't entered the story yet (entrance: Day 20)."* |
| Scene at Day 50, character `deceased` = Day 30 | *"Alice died on Day 30 — present scene unless flashback."* |
| Scene at Day 10, character `born` = Day 45 | *"Elena is not born yet (born Day 45)."* |
| Flashback paragraph before death | Hint suppressed or marked *"Flashback — character alive at this time."* |

Deceased characters can link to an **Event** (*"Alice's death"*) with `startTime` matching `deceased`.

### Character background and motives

Every character has a **background** that explains *why* they act the way they do — feeding motive-aware side notes when they appear in scenes, especially alongside relationship and event context.

Background is **author-defined** (not AI-inferred): structured tags + freeform narrative + optional links to formative bible Events.

| Background facet | Tags / fields | Motive it supports |
|------------------|---------------|-------------------|
| **Family / attachment** | `orphan`, `no_parental_love`, `abandoned` | Craves connection; fear of loss; distrust of family |
| **Social trauma** | `bullied`, `abused`, `outcast` | Defensiveness; anger; desire for belonging or revenge |
| **Privilege / shelter** | `wealthy`, `noble_born`, `sheltered`, `naive_to_hardship` | Underestimates danger; entitlement; shock when life gets hard |
| **Custom** | Author-defined tag + note | Any motive the author specifies |

**Example — background meets relationship + event:**

| Character | Background | Scene context | Motive-aware side note |
|-----------|------------|---------------|------------------------|
| **Alice** | `orphan`, `no_parental_love` | Bob → Alice: `love` | *"Alice grew up without parental love — this bond may feel precious, overwhelming, or terrifying to her."* |
| **Marcus** | `wealthy`, `sheltered`, `naive_to_hardship` | Scene during Northern War | *"Marcus has never faced real hardship — consider denial, panic, or clumsy bravery in wartime."* |
| **Elena** | `bullied` | Confrontation with rival | *"Elena's history of being bullied may surface as fight, freeze, or overcompensation."* |

**Background schema:**

```typescript
interface CharacterBackground {
  tags: BackgroundTag[];           // structured facets
  narrative?: string;              // freeform backstory prose
  formativeEventIds?: string[];    // bible Events that shaped them (pre-story or on-page)
  motives?: MotiveNote[];          // explicit author-stated drives
}

type BackgroundTag =
  | 'orphan' | 'no_parental_love' | 'abandoned'
  | 'bullied' | 'abused' | 'outcast'
  | 'wealthy' | 'noble_born' | 'sheltered' | 'naive_to_hardship'
  | 'custom';

interface MotiveNote {
  id: string;
  summary: string;                 // e.g. "Prove she deserves love"
  linkedTagIds?: BackgroundTag[]; // which background tags inform this motive
}

interface Character extends StoryEntity {
  type: 'character';
  lifecycle: CharacterLifecycle;
  background: CharacterBackground;
}
```

**Background-aware Context Engine rules:**

When a tagged character is `available` at story time T:

1. Emit **motive note** from `motives[]` if any (author's explicit drives)
2. Match **background tags** against scene context:
   - `orphan` / `no_parental_love` + bond with `love` / `still_cares` → attachment motive hint
   - `sheltered` / `naive_to_hardship` + overlapping **war/disaster** event → hardship-naivety hint
   - `bullied` + bond with `hate` / `rivalry` → trauma-resonance hint
3. Link **formative events** from backstory when scene time is after that event → *"The fire (Day −365) still shapes how she reacts."*
4. Background notes are **additive** with bond and event notes — never replace them

**Author UX — Character editor (Bible panel):**

- **Background tags** as toggle chips (orphan, bullied, wealthy, …) + custom tag
- **Backstory** freeform field
- **Motives** list — short statements the author wants reminded (*"Wants to prove she's worthy of love"*)
- **Formative events** picker — link pre-story or on-page bible Events
- Tag library is extensible; built-in tags ship with default motive templates

Background is static backstory (does not change over time in MVP). Post-MVP: **background evolution** via events (*bullied → survivor*) as optional attribute-like tags.

| Competitor | What they do | Story Creator advantage |
|------------|--------------|-------------------------|
| Scrivener | Static character sheets | **Background + motives** wired into scene reminders |
| Final Draft | Character names only | Paragraph-level time for flashbacks and parallel threads |
| Twine / Ink | Branching logic for readers | **Events** (wars, disasters) + timeline + disposition logic for authors |

### Three story formats

| Format | Typical structure | Reference apps / standards |
|--------|-------------------|---------------------------|
| **Book** | Parts, chapters, scenes; prose-focused | Scrivener, Ulysses |
| **Script** | Acts, scenes, sluglines, dialogue, action | Final Draft, Highland (Fountain) |
| **Game script** | Branches, dialogue nodes, choices, variables | Twine, Ink, Yarn Spinner — **Ally / Enemy / Neutral** dispositions |

Scenes (or **nodes**, in game scripts) are the unit where entity tagging and side notes attach. The same directional arc engine runs across formats; each format uses a **different attribute vocabulary** tuned to that medium.

### Why this app type fits App Store distribution well

Writing tools are among the **best-suited Electron apps** for Mac App Store sandboxing:

- Documents are **user-owned files** opened via system file dialogs — no broad filesystem access needed
- **Local-first** by default; cloud sync (if added later) only needs `network.client`
- No kernel drivers, no background daemons, no auto-update module conflicts
- Comparable apps (Ulysses, iA Writer) already sell successfully on the Mac App Store
- **Story Bible + context engine runs entirely locally** — no server, no AI API keys, no privacy concerns for store review

### Recommended data model

```mermaid
flowchart TD
  Project[Project .storycreator] --> Bible[Story Bible]
  Project --> Content[Narrative content tree]
  Project --> Clock[Story clock settings]

  Clock --> Relative[Day 0 relative]
  Clock --> Absolute[Absolute start date]

  Content --> Chapter[Chapter time anchor]
  Chapter --> Scene[Scene time anchor]
  Scene --> Paragraph[Paragraph time anchor]

  Bible --> Characters[Characters with lifecycle]
  Bible --> Arcs[DirectionalBondArcs]
  Bible --> Events[Events: point and span]
  Bible --> Places[Places]

  Events --> WarSpan[war / disaster spans]
  Events --> Impacts[impacts on bonds places characters]

  Characters --> Lifecycle[born / entrance / deceased / ageAtStart]
  Characters --> Background[tags / motives / formative events]

  Arcs --> Transitions[transitions by story time or scene]

  Paragraph --> StoryTimeResolver[StoryTime Resolver]
  Transitions --> StoryTimeResolver
  Events --> StoryTimeResolver
  Lifecycle --> StoryTimeResolver
  Background --> ContextEngine
  StoryTimeResolver --> EffectiveAttrs[effective attrs + availability + context]
  EffectiveAttrs --> ContextEngine[Context Engine]
  ContextEngine --> SideNotes[Side notes + timeline hints]
```

**Story Bible schema (TypeScript types in `src/shared/`; persisted in SQLite — see Data persistence):**

```typescript
// Illustrative — not final code
type EntityType = 'character' | 'event' | 'place';

interface StoryTimelineSettings {
  mode: 'relative' | 'absolute';
  epoch?: string;              // ISO date if absolute, e.g. "1847-03-15"
  epochLabel?: string;         // "Day 0" or "Story begins"
}

// A moment in story time (relative to epoch)
interface StoryTime {
  kind: 'relative' | 'absolute';
  day?: number;                // relative: 0 = story start
  hour?: number;
  minute?: number;
  iso?: string;                // absolute: full datetime
}

interface TimeAnchor {
  storyTime?: StoryTime;       // when this block occurs
  duration?: { days?: number; hours?: number };  // optional span (chapters)
  linkedEventId?: string;    // inherit time from bible Event
  inheritFromParent?: boolean; // default true for paragraphs
}

interface NarrativeBlock {
  id: string;
  type: 'part' | 'chapter' | 'scene' | 'paragraph' | 'game_node';
  parentId?: string;
  timeAnchor?: TimeAnchor;
  entityRefs?: SceneEntityRefs;
  content: string;             // prose / dialogue / etc.
}

interface StoryEntity {
  id: string;
  type: EntityType;
  name: string;
  description?: string;
}

// See "Events: wars, disasters..." section for full StoryEvent interface
interface Place extends StoryEntity {
  type: 'place';
  // optional place status notes per event (post-MVP)
}

// Characters extend with lifecycle + background (see sections above)
interface Character extends StoryEntity {
  type: 'character';
  lifecycle: CharacterLifecycle;
  background: CharacterBackground;
}

interface CharacterLifecycle {
  born?: StoryTime;            // birth moment (may be before Day 0)
  deceased?: StoryTime;        // death moment; omit if alive through story
  storyEntrance?: StoryTime;   // first narrative appearance (default: Day 0)
  ageAtStoryStart?: {          // required when character pre-exists at Day 0
    years: number;
    months?: number;
  };
  deathEventId?: string;       // optional link to bible Event
}

// Attributes are format-scoped tags — many can coexist (book/script) or one per group (game)
type BookScriptAttribute =
  | 'love' | 'love_turned_hate' | 'hate' | 'still_cares' | 'regret'
  | 'trust' | 'distrust' | 'admiration' | 'pity' | 'jealousy'
  | 'parental' | 'sibling' | 'rivalry' | 'custom';

type GameDispositionAttribute = 'ally' | 'enemy' | 'neutral';

type RelationAttribute = BookScriptAttribute | GameDispositionAttribute;

// One directed bond: how FROM feels toward TO
interface DirectionalBondArc {
  id: string;
  fromId: string;                  // e.g. Alice
  toId: string;                    // e.g. Bob — distinct from Bob→Alice arc
  initialAttributes: RelationAttribute[];
  transitions: AttributeTransition[];
  noteTemplate?: string;           // author hint for side-note wording
}

// Transitions add/remove attributes (not swap one label for another)
interface AttributeTransition {
  id: string;
  effectiveAfterStoryTime?: StoryTime;  // primary: when in story time
  effectiveAfterBlockId?: string;       // fallback: narrative block id
  add?: RelationAttribute[];
  remove?: RelationAttribute[];
  triggerEventId?: string;
  authorNote?: string;
}

interface SceneEntityRefs {
  characterIds: string[];
  placeId?: string;
  eventIds?: string[];
}
```

**Design rules:**

- **Always two arcs for a pair** (A→B and B→A), unless author explicitly marks one direction as absent
- **Book / Script:** multiple emotional attributes coexist (`love_turned_hate` + `still_cares`)
- **Game script:** **disposition group** (`ally` | `enemy` | `neutral`) — **mutually exclusive** per direction; adding one removes the others in that group
- **Transitions mutate sets** via `add` / `remove` in all formats
- Authors can define **custom attributes** in book/script mode; game mode uses the fixed disposition trio (+ custom optional later)
- **Places** link to events via `placeIds`; scenes at affected places get event-aware hints
- **Events** are point (`startTime` only) or span (`startTime` + `endTime`); wars and disasters are typically spans
- **Time inheritance:** paragraph → scene → chapter unless overridden
- **Relationship transitions** prefer `effectiveAfterStoryTime`; fall back to block id when time is unspecified
- **Characters** must define either `ageAtStoryStart` (pre-exists at Day 0) or `born` (born during story); `storyEntrance` when they enter the narrative; `deceased` when they leave it

### Story time resolution

**StoryTime Resolver** — given any narrative block, compute its effective story moment:

```
1. If block.timeAnchor.storyTime → use it
2. Else if block.timeAnchor.linkedEventId → use Event.startTime (or span if block time falls within)
3. Else if inheritFromParent → walk up tree (paragraph → scene → chapter)
4. Else → undefined (fall back to narrative order index for transitions only)
```

**Bond state at a story moment** — for directional arc at resolved time `T`:

```
attrs = Set(arc.initialAttributes)
for each transition ordered by story time (or block order if time missing):
  if transition.effectiveTime <= T:
    attrs.remove(transition.remove)
    attrs.add(transition.add)
return attrs
```

**Character availability at story moment `T`:**

```
alive     = (born is unset OR born <= T) AND (deceased is unset OR deceased > T)
inStory   = (storyEntrance is unset OR storyEntrance <= T)
available = alive AND inStory
age       = computeAge(character, T)   // see lifecycle section
```

**Timeline consistency hints (MVP, soft):**

- Paragraph time **before** a transition but placed **after** it in the outline → *"Flashback — relationships reflect Day 5, not present-day."*
- Character tagged but `available` is false → lifecycle hint (not yet born, not yet entered, already deceased)
- Character tagged and available → optional age side note
- Two scenes at same story time in different chapters → *"Parallel thread — check character location."*
- Scene time overlaps a **span event** (war, disaster) → ambient event context note
- Scene time **before** event `startTime` but event is tagged → *"This event hasn't happened yet at this story time."*
- Scene at affected **Place** during disaster/war → place + event combined hint

### Format-specific attribute profiles

`AttributeRegistry` loads a vocabulary per project format:

| Format | Attribute family | Layering | Primary use |
|--------|-----------------|----------|-------------|
| **Book** | Emotional (`love`, `hate`, `still_cares`, …) | Multiple per direction | Inner life, subtext, arc nuance |
| **Script** | Emotional (same as book) | Multiple per direction | Dialogue motivation, scene tension |
| **Game script** | Disposition (`ally`, `enemy`, `neutral`) | **One per direction** | Faction standing, dialogue gates, quest state |

**Game mode example:**

| Direction | Node 1 (intro) | After choice *"Betray the guild"* |
|-----------|----------------|-----------------------------------|
| **Player → NPC Marcus** | `neutral` | `enemy` |
| **Marcus → Player** | `ally` | `enemy` |

Side notes at the betrayal node:

> **Marcus → Player (enemy):** *Marcus is now hostile — use confrontational dialogue; may block quests or trigger combat.*

> **Player → Marcus (enemy):** *Player has turned against Marcus — choices here should reflect open opposition.*

Disposition transitions are the game equivalent of emotional turning points — a choice node or story event triggers `remove: ['ally'], add: ['enemy']`.

**Game disposition templates:**

| Attribute | Default reminder tone |
|-----------|----------------------|
| `ally` | Cooperative — helpful dialogue, shared goals, may unlock assistance |
| `enemy` | Hostile — conflict dialogue, opposition, may block paths or trigger combat |
| `neutral` | No allegiance — cautious, transactional, or undecided dialogue |

**Export (game mode):** JSON export includes per-direction `disposition` field per node/scene for engine integration (Ink variables, Yarn, custom pipelines).

**Timeline Resolver (relationship state)** — see **Story time resolution** above. Replaces naive narrative-index-only ordering.

**Context Engine rules (MVP):**

When characters are tagged in the current block:

1. **Resolve story time** for the active block
2. For each tagged **character**: lifecycle availability + age at T; **background/motive notes** if available
3. **Detect overlapping events** at T + explicitly tagged `eventIds`
4. For each co-occurring pair: directional bond side notes at T (cross-reference background where relevant)
5. Turning-point banner if block triggers a linked transition
6. Flashback handling for lifecycle, event, and formative-event hints

**Example side notes at Scene 12:**

| Bond | Attributes | Generated note |
|------|------------|----------------|
| Alice → Bob | `love_turned_hate`, `still_cares` | Resentment with lingering care |
| Bob → Alice | `love`, `regret` | Love persists; guilt over Scene 8 |

**Built-in attribute templates — book / script:**

| Attribute | Default reminder tone |
|-----------|----------------------|
| `love` | Warmth, intimacy, protectiveness |
| `love_turned_hate` | Betrayed affection; bitter history |
| `still_cares` | Conflicted — hostility but not indifference |
| `regret` | Wants to undo or make amends |
| `hate` | Open hostility or avoidance |
| `distrust` | Suspicion, guarded dialogue |

(See **Game disposition templates** above for `ally` / `enemy` / `neutral`.)

- Side notes are **non-blocking**; authors can **dismiss** per scene
- **Optional UX:** tagging a turning-point Event or **game choice node** prompts *"Update directional bonds?"* with format-appropriate controls (emotional chips vs disposition picker)

**Game script — branching (post-MVP):** disposition state may differ per branch path; MVP uses linear node order; branch-aware resolver added when game editor ships.

- Store each project as a **`.storycreator` package** containing `project.sqlite` (+ optional `assets/`)
- Use a **format discriminator** at project creation so the editor UI adapts
- Share a common **rich-text or block editor** core; format-specific blocks plug in via schema

### Data persistence: embedded database + file export

> **Decision:** Primary storage is an **embedded SQLite database** per project — not loose JSON files. **File export** provides portable backups and publish-ready output.

All story data stays **local on the user's machine** (no cloud in v1). The user picks where the project lives via system open/save dialogs (App Store sandbox-safe).

#### Project package (`.storycreator`)

A project is a **folder** (macOS package bundle) named `Title.storycreator`:

```
MyNovel.storycreator/
├── project.sqlite             # single source of truth — bible + content + meta
├── meta.json                  # title, schemaVersion, format (quick preview / Finder)
└── assets/                    # optional: images, maps (future)
```

**Why SQLite as primary store:**

| Benefit | Detail |
|---------|--------|
| **Transactions** | Auto-save commits atomically — no half-written multi-file state |
| **Queries** | Context engine loads bonds/events for a character with SQL, not scanning JSON folders |
| **Scale** | Large projects (many blocks, transitions) stay fast |
| **Single file** | Easy to copy, backup, sync via iCloud/Dropbox |

**Library:** `better-sqlite3` in the **main process** only (synchronous, fast; rebuild for Electron targets).

#### Database schema (tables)

```mermaid
erDiagram
  projects ||--o{ characters : has
  projects ||--o{ events : has
  projects ||--o{ places : has
  projects ||--o{ bond_arcs : has
  bond_arcs ||--o{ bond_transitions : has
  projects ||--o{ narrative_blocks : has
  narrative_blocks ||--o{ narrative_blocks : parent
  projects ||--o{ dismissals : has

  projects {
    int schema_version
    string title
    string format
    json timeline_settings
  }
  characters {
    string id PK
    json lifecycle
    json background
  }
  bond_arcs {
    string id PK
    string from_id
    string to_id
    json initial_attributes
  }
  bond_transitions {
    string id PK
    string arc_id FK
    json effective_story_time
    json add_attrs
    json remove_attrs
  }
  narrative_blocks {
    string id PK
    string parent_id
    string type
    json time_anchor
    json entity_refs
    text content
    int sort_order
  }
```

- Complex nested objects (`lifecycle`, `background`, `time_anchor`) stored as **JSON columns** in SQLite (flexible schema evolution without dozens of tables).
- Indexed columns: `bond_arcs.from_id`, `bond_arcs.to_id`, `narrative_blocks.parent_id`, `narrative_blocks.sort_order`.
- **Migrations:** numbered SQL files (`migrations/001_initial.sql`); `schema_version` in `projects` table; run on open.

#### Save / open flow

```mermaid
sequenceDiagram
  participant UI as Renderer
  participant IPC as Preload
  participant Main as Main process
  participant DB as project.sqlite

  UI->>IPC: applyMutation(patch)
  IPC->>Main: ipc invoke
  Main->>DB: BEGIN TRANSACTION
  Main->>DB: UPDATE / INSERT rows
  Main->>DB: COMMIT

  UI->>IPC: openProject()
  Main->>Main: showOpenDialog pick .storycreator
  Main->>DB: open sqlite path
  Main->>DB: run migrations if needed
  Main->>IPC: project snapshot or lazy queries
```

| Operation | How |
|-----------|-----|
| **New project** | Save dialog → create folder + init `project.sqlite` via migrations |
| **Open** | Open dialog → open SQLite; Mac **security-scoped bookmark** for re-open |
| **Save / auto-save** | Debounced **transactions** to SQLite (already persisted — no separate "flush") |
| **Save As** | Copy `project.sqlite` + `meta.json` to new `.storycreator` path |

Renderer sends **mutations** (e.g. `updateCharacter`, `updateBlock`); main process writes to DB. Renderer can hold a cached project state synced via IPC.

#### Auto-save

SQLite + debounced transactions means auto-save is natural: each edit batch runs `BEGIN … COMMIT` ~1–2s after typing stops. WAL mode (`PRAGMA journal_mode=WAL`) allows concurrent read while writing.

#### App data vs project data

| Location | Stores |
|----------|--------|
| **`project.sqlite`** | All bible, narrative, bonds, dismissals |
| **App `userData`** | Recent project paths, bookmarks, preferences, license cache |

#### File export (portable files — not the live database)

**Export** produces **files authors can share, publish, or archive** — separate from the working SQLite project:

| Export type | Output | Purpose |
|-------------|--------|---------|
| **Project archive** | `MyNovel.storycreator-archive.zip` | JSON dump of all tables — backup, interchange, git-diff friendly |
| **Markdown** | `.md` | Publish / share prose |
| **Fountain** | `.fountain` | Screenplay tools |
| **PDF** | `.pdf` | Print / submit |
| **Game JSON** | `.json` | Ink / Yarn / custom engines |

**Project archive** contains `manifest.json` + `data/*.json` (characters, events, bonds, blocks) — can be **imported** into a new SQLite project (File → Import archive). This is the human-readable interchange format; day-to-day work stays in SQLite.

```mermaid
flowchart LR
  SQLite[project.sqlite live DB] -->|File Export archive| Zip[.zip JSON archive]
  SQLite -->|File Export publish| MD[Markdown / Fountain / PDF]
  Zip -->|Import| SQLite2[new project.sqlite]
```

#### Integrity and versioning

- **`schema_version`** in DB + migration runner on every open
- **WAL mode** + transactions — crash mid-save rolls back incomplete transaction
- **Backup tip in UI:** "Export project archive" for Time Machine / manual backup

#### iCloud / Dropbox

Sync the whole `.storycreator` folder. SQLite WAL is generally safe for sync if only one machine writes at a time; show a warning if project was modified externally.

#### What is NOT in the database

- Built-in note templates (shipped in app)
- Undo stack (in-memory; optional snapshot export post-MVP)
- UI layout (app `userData`)

### Store listing positioning

- **Apple category:** `public.app-category.productivity` or `public.app-category.books`
- **Microsoft category:** Productivity / Books & Reference
- **Headline differentiator:** *"A story bible that knows when things happen — anchor chapters and paragraphs to your timeline, and watch relationships evolve with the clock."*
- **Screenshots (priority):**
  1. **Timeline panel** with war span band + disaster marker
  2. Scene side notes during ongoing war + directional bond reminders
  3. Event editor linking war to place and relationship impacts

### Demo vs Full editions

> **Decision:** One app binary on each store — **Demo** is the free download; **Full** unlocks via one-time IAP (same app, no separate "Demo app" listing).

Authors experience the core magic in Demo; Full removes limits and opens professional export + all formats.

#### Edition comparison

| Capability | Demo (free) | Full (paid) |
|------------|-------------|-------------|
| **Projects** | 1 active project | Unlimited |
| **Formats** | Book only | Book + Script + Game |
| **Characters** | Up to 10 | Unlimited |
| **Events** | Up to 5 (personal point events only) | Unlimited + war/disaster **span** events |
| **Places** | Up to 5 | Unlimited |
| **Directional bonds** | Up to 5 pairs | Unlimited |
| **Relationship attributes** | 6 built-in emotional tags | All tags + **custom** attributes |
| **Game dispositions** | — (game format Full only) | Ally / Enemy / Neutral |
| **Story timeline** | Relative Day 0 only | Day 0 + **absolute dates** |
| **Time anchors** | Chapter + scene level | + **paragraph** flashbacks |
| **Character background** | 6 built-in tags + 2 motives/character | Unlimited tags + motives + formative events |
| **Context panel** | Max 3 notes/block | Max 5 notes/block |
| **Timeline panel** | Read-only mini ruler | Full interactive ruler + span bands |
| **Export** | — | Archive zip + Markdown + Fountain + PDF + Game JSON |
| **Import archive** | — | Yes |
| **Sample project** | Included (Alice/Bob tutorial) | Included + can duplicate |

Demo users **keep their project** after upgrading — limits lift instantly; no re-import.

#### What Demo must still prove (the "wow" moment)

Even in Demo, authors get the **full core loop** on one book project:

- Create characters with background tags
- Define Alice→Bob / Bob→Alice bonds with transitions
- Tag a scene → see **directional side notes**
- Set story time on a chapter → see bond state change after a turning point

Demo is not a crippled viewer — it is a **single-project taste** of the relationship-aware bible.

#### License architecture

```mermaid
flowchart TD
  App[App launch] --> License[LicenseService]
  License --> Check{edition?}
  Check -->|demo| Gates[FeatureGate demo limits]
  Check -->|full| Unlock[All features]
  Store[IAP purchase] --> Receipt[Validate receipt]
  Receipt --> License
  Direct[License key optional] --> License
```

| Component | Role |
|-----------|------|
| `LicenseService` | Reads `edition: 'demo' \| 'full'` from app storage; validates store receipts |
| `FeatureGate` | `canCreateProject()`, `canExport()`, `maxCharacters()`, etc. — single source of truth |
| `EntitlementStore` | Cached IAP state in app `userData` (not in project.sqlite) |

**Store builds:** use Apple StoreKit 2 + Microsoft Store IAP for **one non-consumable** product: `storycreator.full` (~$29–49 one-time).

**Direct builds (dmg/nsis):** optional license-key file or Gumroad/Lemon Squeezy validation — separate from store receipt path; same `LicenseService` interface.

#### Upgrade UX (paywall moments)

Show a clear **Upgrade to Full** sheet when user hits a limit — never a surprise:

| Trigger | Message tone |
|---------|----------------|
| Create 2nd project | *"Full unlocks unlimited projects."* |
| Add 11th character | *"You've reached the Demo character limit."* |
| Tap Export | *"Export to Markdown, PDF, and more with Full."* |
| Switch to Script/Game format | *"All three formats included in Full."* |
| Create war span event | *"Epic span events (wars, disasters) are a Full feature."* |

Demo UI shows a subtle **"Demo"** badge in title bar; Full shows nothing or a small checkmark in About.

#### Store listing strategy

| Store | Demo | Full |
|-------|------|------|
| **Price** | Free download | One-time IAP inside app |
| **Listing title** | Story Creator | (same app) |
| **Subtitle** | Relationship-aware writing bible | — |
| **Screenshots** | Side notes + bond editor (Demo-capable features) | + Timeline panel, export, 3 formats |
| **Description** | Lead with free Demo; list Full unlocks | IAP section in description |

Apple: single app, free with IAP. Microsoft: same pattern via add-on purchase.

#### Sample tutorial project (both editions)

Ship `Tutorial.storycreator` in app resources:

- Alice/Bob betrayal arc, Day 0–20, 2 chapters, 4 scenes
- Pre-built bonds, one personal event, background tags
- First-launch prompt: *"Open tutorial project to see how side notes work?"*

Demo users edit the tutorial in-place; **File → Duplicate** (Full) or upgrade to start a second project.

#### Development milestones vs product editions

| Milestone | Audience | Scope |
|-----------|----------|-------|
| **Internal tech demo** | You / testers | SQLite + resolver + context panel on sample data; no store |
| **Public beta (dmg)** | Early authors | Demo limits + feedback; optional free Full for beta testers |
| **Store Demo + Full IAP** | Public launch | Demo edition as free download; IAP unlocks Full |

Do not confuse **internal tech demo** with **product Demo edition** — the plan uses *Demo* for the free public tier unless stated otherwise.

### Monetization (resolved)

| Model | Choice |
|-------|--------|
| **Demo** | Free — 1 book project, core bible + side notes (see matrix above) |
| **Full** | One-time IAP ~$29–49 — unlimited + all formats + export |
| **Subscription** | Not v1 — reconsider only if cloud sync ships |

All Store unlocks via **Apple IAP / Microsoft Store billing** — no external payment links inside store builds.

Direct (dmg/nsis) channel may sell Full via license key in parallel.

### Features to defer (avoid early sandbox/review pain)

- Arbitrary folder watching (e.g. "open any folder as library") — use explicit file/folder pickers instead
- Shell extensions or Finder integration
- Downloading plugins or themes from the web post-install (review risk on Apple)
- `electron-updater` on store builds (stores handle updates)

### Open product decisions (resolved for Demo / Full)

| Decision | Demo | Full |
|----------|------|------|
| Export formats | None | Archive + Markdown + Fountain + PDF + Game JSON |
| Cloud sync | v2 | v2 |
| Warnings vs side notes | Soft notes only | Soft notes only |
| Custom relationship tags | No | Yes |
| Game format | No | Yes |

---

## How the two stores differ

```mermaid
flowchart LR
  subgraph shared [Shared Electron app]
    Main[main process]
    Renderer[renderer / UI]
    Preload[preload scripts]
  end

  subgraph mac [Mac App Store]
    MASBuild[MAS Electron build]
    Sandbox[App Sandbox + entitlements]
    PKG[Signed .pkg]
    ASC[App Store Connect]
  end

  subgraph win [Microsoft Store]
    AppX[MSIX / AppX package]
    FullTrust[runFullTrust capability]
    Partner[Partner Center]
  end

  shared --> MASBuild --> Sandbox --> PKG --> ASC
  shared --> AppX --> FullTrust --> Partner
```

| Aspect | Mac App Store | Microsoft Store |
|--------|---------------|-----------------|
| Package format | `.pkg` (MAS-signed) | `.msix` / `.appx` |
| Electron build | **MAS build** (required) | Standard Windows build repackaged |
| Sandboxing | **Mandatory** App Sandbox | Partial; `runFullTrust` for desktop Electron |
| Auto-updates | Apple handles (no `autoUpdater`) | Store handles (no `electron-updater`) |
| Your cut | ~70–85% (15% small business / 30% standard) | ~85% (15% fee on most tiers) |
| Dev account | Apple Developer Program — **$99/year** | Microsoft Partner Center — **$19 one-time** (individual) |
| Review | ~1–7 days typical | ~1–3 business days typical |
| Local testing | `mas-dev` target + dev provisioning profile | Sideload signed MSIX locally |

---

## Critical constraints to design around early

### Mac App Store (biggest impact on architecture)

1. **Must use the MAS build of Electron** — the standard macOS build will not launch under App Sandbox.
2. **App Sandbox is mandatory** — file system, networking, and hardware access are restricted unless you declare entitlements.
3. **Disabled/changed APIs in MAS build:**
   - `crashReporter` — disabled
   - `autoUpdater` — disabled (Store delivers updates)
4. **Common entitlements** for Story Creator in `build/entitlements.mas.plist`:
   - `com.apple.security.app-sandbox` — required
   - `com.apple.security.cs.allow-jit` — required for Chromium on Apple Silicon
   - `com.apple.security.network.client` — only if v1 includes sync, spell-check API, or license validation
   - **No broad file entitlements needed** — open/save via `dialog.showOpenDialog` / `showSaveDialog` and security-scoped bookmarks for re-opening recent projects
   - Avoid `temporary-exception` file paths; Apple often rejects writing apps that request them
5. **Signing:** Mac App Distribution certificate + Apple Distribution provisioning profile. Distribution-signed builds only run after download from the Store (use `mas-dev` for local sandbox testing).
6. **`hardenedRuntime` should be `false`** for MAS builds (Store uses its own sandbox model).

### Microsoft Store

1. **Must package as MSIX/AppX** — NSIS `.exe` installers cannot be submitted.
2. **`runFullTrust` capability** is required for Electron (electron-builder adds this by default).
3. **Build on Windows** — AppX/MSIX generation needs the Windows SDK (use a Windows machine or `windows-latest` CI).
4. **No `electron-updater`** for Store builds — updates go through Partner Center.
5. **Submission automation** uses [Microsoft Store CLI](https://learn.microsoft.com/en-us/windows/apps/publish/) on a Windows runner with Azure AD app credentials.

### Shared product decisions

- **Monetization:** Use In-App Purchases / subscriptions via each store’s billing APIs, or sell as a paid upfront app. You cannot embed Stripe for the app itself inside the Mac App Store (Apple requires IAP for digital goods). Microsoft has similar rules for Store-distributed apps.
- **Licensing / accounts:** If you need login, cloud sync, or paid features, plan server-side validation tied to store receipts.
- **Offline / local-first:** Sandbox-friendly and easier to pass review than apps that need broad filesystem or kernel access. Story Creator should default to this.

---

## Recommended project setup for `story-creator`

Since this workspace is empty, scaffold a single codebase with dual store targets:

### 1. Bootstrap Electron app

- Use **Electron + Vite** with TypeScript (good fit for a rich editor UI — React + TipTap/ProseMirror or similar block editor).
- Structure:
  - `src/main/` — window management, file I/O IPC, export jobs
  - `src/preload/` — typed bridge (`openProject`, `saveProject`, `exportDocument`)
  - `src/renderer/` — editor UI, story bible panels, side-notes panel, format switcher
  - `src/shared/` — project schema, bible types, context engine, export transformers
- Add **electron-builder** for packaging (best-documented path for both `mas` and `appx` targets).

### 1b. Core app modules (build before store packaging)

| Module | Responsibility |
|--------|----------------|
| `LicenseService` | Demo vs Full edition; IAP receipt validation |
| `FeatureGate` | `canExport()`, `maxProjects()`, `allowedFormats()` — used by UI + services |
| `ProjectService` | SQLite open/close, migrations, debounced transactions, mutations IPC |
| `StoryTimelineService` | Story clock settings; time anchor CRUD; resolve effective story time per block |
| `ExportService` | Project archive (JSON zip), Markdown, Fountain, PDF, game JSON |
| `BackgroundRegistry` | Built-in background tags + default motive templates; tag–context matching rules |
| `EventRegistry` | Event kinds, span overlap detection, impact links |
| `StoryBibleService` | Characters (lifecycle + **background**), Places, Events; directional arcs |
| `StoryTimeResolver` | Story time per block; bond state; character availability; active events at T |
| `ContextEngine` | Bonds + lifecycle + **background/motives** + events → directional side notes |
| `AttributeRegistry` | Format-scoped vocabularies: emotional (book/script) vs disposition (game) |
| `FormatRegistry` | Book / Script / GameScript schemas; game disposition mutual exclusivity |
| `EditorShell` | Block editor + time anchor picker + entity tagger + bond editor |
| `TimelinePanel` | Story clock with **span event bands** (wars), point markers (disasters), flashbacks |
| `BiblePanel` | **Character editor** (lifecycle + background + motives); Event editor; bond pairs |
| `RecentFiles` | Track recently opened projects (stored in app userData) |

### 1c. Editor layout (three-panel)

```
┌──────────────┬────────────────────────────┬───────────────────────────┐
│ Outline +    │   Paragraph Editor         │   Context Panel           │
│ Timeline     │   Time: Day 5 (flashback)  │   ⏱ Flashback — bonds    │
│ Day0──Day45  │   [Alice] [Bob]            │     reflect Day 5         │
│      ▲Day8   │                            │   Alice → Bob: love       │
│   Ch.3 Day32 │                            │   Bob → Alice: love       │
└──────────────┴────────────────────────────┴───────────────────────────┘
```

### 2. electron-builder config sketch

Key targets in [`electron-builder` config](https://www.electron.build/configuration):

```json
{
  "mac": {
    "category": "public.app-category.productivity",
    "hardenedRuntime": false,
    "extendInfo": {
      "CFBundleDocumentTypes": [
        { "CFBundleTypeName": "Story Creator Project", "CFBundleTypeRole": "Editor", "LSHandlerRank": "Owner", "LSItemContentTypes": ["com.yourcompany.storycreator.project"] }
      ]
    }
  },
  "mas": {
    "entitlements": "build/entitlements.mas.plist",
    "entitlementsInherit": "build/entitlements.mas.inherit.plist",
    "provisioningProfile": "embedded.provisionprofile"
  },
  "win": {
    "target": ["appx"]
  },
  "appx": {
    "applicationId": "YourCompany.StoryCreator",
    "publisher": "CN=...",
    "publisherDisplayName": "Your Company"
  }
}
```

Build commands:
- Mac Store: `electron-builder --mac mas`
- Mac local sandbox test: `electron-builder --mac mas-dev`
- Windows Store: `electron-builder --win appx` (on Windows)

### 3. Entitlements files (Mac)

Create two plist files:

- [`build/entitlements.mas.plist`](build/entitlements.mas.plist) — app bundle (sandbox, JIT, network as needed)
- [`build/entitlements.mas.inherit.plist`](build/entitlements.mas.inherit.plist) — helper processes (`com.apple.security.inherit`)

Start minimal; add entitlements only when Apple rejects or runtime errors point to missing capabilities.

### 4. Developer accounts and assets

**Apple (Mac App Store):**
- Enroll in [Apple Developer Program](https://developer.apple.com/programs/)
- Create App ID, Mac App Distribution cert, provisioning profiles
- Create app record in [App Store Connect](https://appstoreconnect.apple.com/) (name, screenshots, privacy policy URL, age rating)
- Upload via Transporter or `xcrun altool`

**Microsoft (Store):**
- Register at [Partner Center](https://partner.microsoft.com/)
- Reserve app name, create product listing
- Configure MSIX identity (`publisher`, `applicationId`) to match Partner Center
- Publish via Partner Center upload or `msstore publish` in CI

### 5. CI/CD pipeline

```mermaid
flowchart TD
  Tag[Git tag / release] --> MacJob[macOS runner: mas build]
  Tag --> WinJob[windows-latest: appx build]
  MacJob --> Transporter[Upload to App Store Connect]
  WinJob --> MSStoreCLI[msstore publish]
  Transporter --> ReviewApple[Apple review]
  MSStoreCLI --> ReviewMS[Microsoft certification]
```

- **Mac:** `macos-latest` runner with Xcode + signing secrets (`CSC_LINK`, `CSC_KEY_PASSWORD`, provisioning profile).
- **Windows:** `windows-latest` runner with Store CLI secrets (`TENANT_ID`, `SELLER_ID`, `CLIENT_ID`, `CLIENT_SECRET`, `PRODUCT_ID`).

### 6. Testing checklist before submission

- Mac: `mas-dev` build — verify open/save/export for all three formats under sandbox
- Mac: re-open a project from Recent Files (security-scoped bookmark persistence)
- Windows: sideload MSIX locally with `Add-AppxPackage`; same file I/O flows
- **Character lifecycle:** tag character before `storyEntrance` → entrance hint; after `deceased` → death hint; flashback suppresses death hint
- **Age at block:** ageAtStoryStart 32 → correct computed age at Day 730
- **Background + bond:** orphan + `love` bond → attachment motive hint
- **Background + event:** sheltered wealthy character during war → hardship-naivety hint
- **Born during story:** tag before `born` → not-born-yet hint
- **Span event overlap:** scene at Day 150 during war Day 100–500 → ambient war context note
- **Disaster + place:** scene at Harbor during Earthquake event → combined place/event hint
- **Personal event:** Bob kisses Carol at Day 8 → triggers Alice→Bob transition
- **Bond state by time:** flashback at Day 5 shows pre-betrayal bonds
- **Game disposition:** ally → enemy at story Day 50 / choice node
- **Dismiss flow:** author dismisses a note; persists per block after save/reopen
- Export round-trip: book → PDF, script → Fountain, game script → JSON
- Confirm no reliance on `autoUpdater` or `crashReporter` on store builds
- Privacy nutrition labels (Apple) — "Data Not Collected" if local-only v1 (no AI, no cloud)
- App icons, **hero screenshot** of side-notes panel, localized metadata

---

## Common rejection risks

- Requesting overly broad sandbox entitlements (e.g. `temporary-exception` file paths) — Apple often rejects these
- Using private APIs or downloading executable code post-install (varies by interpretation)
- Missing privacy policy when collecting any user data
- Broken functionality in sandboxed mode that worked in dev (un-sandboxed) builds
- Trying to bypass store billing for digital goods

---

## Alternative worth knowing

If store constraints are too limiting (sandbox, review, 15–30% fee, no direct updates), many Electron apps sell via **direct distribution**:

- **Mac:** signed `.dmg` + notarization + own website (Gumroad, Paddle, Lemon Squeezy)
- **Windows:** NSIS `.exe` installer + `electron-updater`

You can ship both store and direct channels from one codebase by using different electron-builder targets — but Mac would use MAS build for Store and standard build + Developer ID for direct.

---

## Suggested implementation order

1. Scaffold Electron + Vite app; schema for `StoryTimelineSettings`, `NarrativeBlock`, `DirectionalBondArc`
2. **Story clock + time anchors** — Day 0 / absolute date; chapter, scene, paragraph pinning; inheritance
3. **BackgroundRegistry** + **Story Bible** — character lifecycle, background/motives, Events, directional arcs
4. **StoryTimeResolver + Context Engine** — bond state at story moment T → side notes + flashback hints
5. Build editor: time anchor picker, Timeline panel, directional bond editor, block-level entity tagger
6. Add sandbox-safe file I/O and export (include timeline metadata in JSON)
7. Add script and game-script UIs; game nodes get time anchors + disposition picker
8. Add electron-builder with `dir` / `dmg` targets for fast local iteration
9. Add MAS entitlements; fix sandbox breakages with `mas-dev` testing
10. Add Windows `appx` target and test sideload
11. Set up developer accounts, store listings, and CI
12. Submit to both stores; iterate on review feedback

---

## Plan review and recommended improvements

*Review date: reflects full product vision accumulated through planning. Use this section to de-risk scope before implementation.*

### What's strong

- **Clear differentiator:** directional living bonds + story time + events + character lifecycle/background is cohesive and defensible vs Scrivener/Final Draft.
- **Store feasibility:** MAS sandbox, local-first, no AI — well aligned with Mac/Microsoft Store constraints.
- **Pure-function core:** `StoryTimeResolver` + `ContextEngine` can be tested without Electron UI — good architecture seed.
- **Author mental model:** bible entities (Characters, Events, Places) map to how writers already think.

### Critical risks

| Risk | Why it matters | Recommendation |
|------|----------------|----------------|
| **Scope too large for v1** | Book + script + game + full bible + dual store is 12+ months of work | **Phased MVP** (see below) |
| **Side-note overload** | One paragraph could trigger 8+ notes (2 bonds, age, background, war, flashback, motive…) | Cap at **3–5 notes/block**; priority queue; collapse by category |
| **Manual entity tagging fatigue** | Tagging characters per paragraph is tedious | MVP: tag at **scene level**; paragraph override optional; post-MVP: `@Alice` parsing in prose |
| **Game format without branching** | Game scripts need branches; linear-only feels incomplete | v1 ships **linear game nodes**; branching in v1.1; set store expectations clearly |
| **Store-first slows iteration** | MAS builds, signing, review before validating product | Run **parallel dmg/nsis beta** for dogfooding while store CI is built |
| **Schema drift** | Rich model will evolve | Add `manifest.schemaVersion` + migration from day one |

### Full v1 scope (selected)

> **Decision:** Ship book + script + game (linear) + both stores in v1. Use mitigations below to keep delivery tractable.

| Mitigation | Detail |
|------------|--------|
| Game branching | Linear nodes only; branching = v1.1 |
| Context panel | Max 5 notes/block; priority queue |
| Entity tagging | Scene/node default; paragraph override optional |
| Parallel beta | dmg/nsis builds for testing while MAS/appx CI matures |
| Schema | `schema_version` in SQLite + SQL migrations on open |
| Tests first | StoryTimeResolver + ContextEngine fully unit-tested before UI polish |

**Cut order if timeline slips:** game format → paragraph time → Microsoft Store → background auto-matching (keep bonds + timeline + book/script).

### Product improvements to add

1. **Places schema** — `Place` with optional `statusTimeline` (e.g. destroyed Day 80 by Earthquake event); `located_in` character link at scene time.
2. **Note priority model** — `severity: info | warning`; `category: lifecycle | bond | event | background`; sort and cap before render.
3. **Dismissal persistence** — `dismissedNotes: { blockId, noteKey }[]` in project state.
4. **StoryTime comparison** — single `compareStoryTime(a, b): -1 | 0 | 1` utility; relative negative days (pre–Day 0) explicit in UI.
5. **Age display** — use years + months for `ageAtStoryStart`; avoid `day/365` sloppiness in UI copy.
6. **Bond pair UX** — creating Alice↔Bob auto-creates **both** directional arcs (empty B→A if author fills later).
7. **Sample project** — ship tutorial novel bible on first launch (Alice/Bob example) so users grasp the model instantly.
8. **Import** (post-MVP) — Fountain, plain Markdown; lowers switching cost from other tools.

### Technical improvements

- **Context Engine runs on debounced selection change**, not every keystroke (performance).
- **Implement resolver in `src/shared/`** as pure TypeScript; 100% unit test coverage before UI.
- **Block editor:** TipTap with custom nodes for `scene`, `paragraph`; each carries `timeAnchor` + `entityRefs` in node attrs (not parallel doc tree).
- **Storage:** `project.sqlite` in `.storycreator` package; SQL migrations; `better-sqlite3` in main process only
- **File export:** JSON zip archive for backup/import; separate publish exports (Markdown, etc.)

### Go-to-market improvements

- **Unified headline:** lead with *"relationship-aware story bible"* — timeline is supporting, not headline alone.
- **Resolve monetization before Phase 3:** recommend **freemium** (1 project free; unlimited + export = Pro one-time IAP ~$29–49).
- **Mac App Store first** if choosing one store (author demographic); add Microsoft 4–6 weeks later.
- **Beta channel:** TestFlight-style direct dmg + email list before public store submission.

### Open decisions — recommended defaults (full v1)

| Decision | Recommendation |
|----------|----------------|
| Export formats v1 | Project archive (JSON zip) + Markdown + Fountain + PDF + game JSON |
| Cloud sync | v2; local-only for store privacy label |
| Hard warnings vs soft notes | Soft only in v1 |
| Relationship types v1 | ~8 emotional + 3 dispositions; custom in Pro |
| Paragraph vs scene tagging | Scene/node default; paragraph override supported |
| Game branching | v1.1 post-launch |
| Monetization | Demo free + Full one-time IAP; see Demo vs Full matrix |

### Suggested todo realignment (full v1)

1. `schema-resolver` — SQLite schema + migrations + StoryTimeResolver + ContextEngine unit tests
2. `story-bible-ui` — Characters (lifecycle + background), Events, Places, bond editor
3. `book-script-editor` — block editor, scene tagging, time anchors, context panel (capped notes)
4. `game-editor` — linear nodes, disposition picker, JSON export
5. `file-io-export` — SQLite ProjectService, archive zip import/export, publish formats
6. `license-editions` — LicenseService, FeatureGate, upgrade UI, tutorial project
7. `store-packaging` — MAS + appx, dmg/nsis beta, CI, Demo free + Full IAP listings

