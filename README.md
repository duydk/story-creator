# Story Creator

Relationship-aware story bible for authors. Write books, scripts, and game narratives with directional relationship arcs, story timeline, and contextual side notes.

## Product editions

- **Demo** — 1 project, book format, core bible + context panel
- **Full** — unlimited projects, all formats, export (unlock via in-app purchase at launch)

See [plan/PLAN.md](./plan/PLAN.md) for the full product and store distribution plan.

## Development

```bash
npm install
npm run dev        # Electron app
npm test           # Unit tests (StoryTimeResolver, ContextEngine)
npm run typecheck
npm run build
```

## Architecture

```
src/
  shared/     # Types, story-time resolver, context engine, feature gate (tested)
  main/       # Electron main: SQLite, IPC, license
  preload/    # Typed context bridge
  renderer/   # React UI
```

Projects are saved as `.storycreator/` folders containing `project.sqlite` (SQLite + WAL).

## Tutorial

New projects include the Alice/Bob tutorial: bond transitions at Day 8, side notes that change between Scene 5 and Scene 12.

## License

Proprietary — Stash
