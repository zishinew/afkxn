# Graph Report - alexissite  (2026-11-29)

## Corpus Check
- 21 files · ~8,089 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 152 nodes · 242 edges · 10 communities (9 shown, 1 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 8 edges (avg confidence: 0.82)
- Token cost: 143,291 input · 0 output

## Graph Freshness
- Built from commit: `678f6149`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Docs & Design Concepts
- Package Dependencies
- Icons, Shader & Player Bar
- TypeScript Config
- react
- Next Config & Layout
- use-slide-motion.ts
- Avatar Component
- Avatar Artwork
- PostCSS Config

## God Nodes (most connected - your core abstractions)
1. `Stage()` - 18 edges
2. `compilerOptions` - 16 edges
3. `react` - 12 edges
4. `usePlayer()` - 8 edges
5. `afkxn Producer Portfolio` - 8 edges
6. `PlayerBar()` - 7 edges
7. `Site()` - 6 edges
8. `BeatsPanel()` - 6 edges
9. `beats Table (Supabase)` - 6 edges
10. `Site Music (another-slayr-beat.mp3 loop)` - 6 edges

## Surprising Connections (you probably didn't know these)
- `Site()` --calls--> `SketchFilters()`  [EXTRACTED]
  src/components/site.tsx → src/components/icons.tsx
- `Stage()` --calls--> `Avatar()`  [EXTRACTED]
  src/components/site.tsx → src/components/avatar.tsx
- `Stage()` --calls--> `BeatsPanel()`  [EXTRACTED]
  src/components/site.tsx → src/components/beats-panel.tsx
- `Stage()` --calls--> `Wordmark()`  [EXTRACTED]
  src/components/site.tsx → src/components/wordmark.tsx
- `Stage()` --calls--> `useSlideMotion()`  [EXTRACTED]
  src/components/site.tsx → src/lib/use-slide-motion.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Entry Wake Flow (click wakes avatar, starts music, ripples sky)** — readme_entry_screen, readme_avatar, readme_site_music, readme_liquid_sky_shader [EXTRACTED 1.00]
- **Supabase Migration Plan for Beats** — readme_supabase_storage_bucket, readme_beats_table, readme_row_level_security, readme_getbeats, readme_upload_page [EXTRACTED 1.00]
- **Audio-Reactive Visual Layer** — readme_avatar, readme_liquid_sky_shader, readme_site_music, readme_cors_audio_crossorigin [INFERRED 0.85]

## Communities (10 total, 1 thin omitted)

### Community 0 - "Docs & Design Concepts"
Cohesion: 0.11
Nodes (23): afkxn (producer), afkxn Producer Portfolio, Avatar Component (src/components/avatar.tsx), Beat Type, Beats Panel (right panel / phone bottom sheet), beats Table (Supabase), Bundled Beats Data (src/data/beats.ts), Entry Screen (click to wake) (+15 more)

### Community 1 - "Package Dependencies"
Cohesion: 0.10
Nodes (25): dependencies, react@^19.3.0, react-dom@^19.3.0, devDependencies, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5, @types/node@^22, @types/react@^19 (+17 more)

### Community 2 - "Icons, Shader & Player Bar"
Cohesion: 0.14
Nodes (17): ExternalIcon(), LinkIcon(), PlayIcon(), reducedMotion(), SketchFilters(), SkipIcon(), SoundIcon(), compile() (+9 more)

### Community 3 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 4 - "react"
Cohesion: 0.20
Nodes (9): react, Avatar(), Bit, GlowStar(), SPREAD, Spring, Wordmark(), kick() (+1 more)

### Community 5 - "Next Config & Layout"
Cohesion: 0.20
Nodes (6): nextConfig, next@16.3.8, next, geist, metadata, viewport

### Community 6 - "use-slide-motion.ts"
Cohesion: 0.29
Nodes (6): Lean, Spring, Streak, Target, useSlideMotion(), Whoosh

### Community 7 - "Avatar Component"
Cohesion: 0.20
Nodes (13): Home(), BeatsPanel(), Cover(), seed(), formatTime(), makeAudio(), Player, PlayerContext (+5 more)

### Community 8 - "Avatar Artwork"
Cohesion: 0.50
Nodes (4): Cartoon Character Avatar (pink beanie, blue tie-dye hoodie, raised fist), Flat Cartoon Illustration Style (bold black outlines, cel shading, transparent/white background), Profile Picture / Personal Avatar Asset, Streetwear Outfit (pink squiggle-pattern beanie, light blue tie-dye zip hoodie with wave logo, white tee, gold rope chain with cross pendant, silver ear hoop)

## Knowledge Gaps
- **12 isolated node(s):** `Geist Font`, `Next.js 16 (App Router)`, `Player Bar`, `React 19`, `Site Content Config (src/data/site.ts)` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 62 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `Package Dependencies`, `Icons, Shader & Player Bar`, `use-slide-motion.ts`, `Avatar Component`?**
  _High betweenness centrality (0.218) - this node is a cross-community bridge._
- **What connects `Geist Font`, `Next.js 16 (App Router)`, `Player Bar` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Docs & Design Concepts` be split into smaller, more focused modules?**
  _Cohesion score 0.11384615384615385 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Next Config & Layout` to `Package Dependencies`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **Should `Package Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.09846153846153846 - nodes in this community are weakly interconnected._
- **Why does `Stage()` connect `Icons, Shader & Player Bar` to `react`, `use-slide-motion.ts`, `Avatar Component`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Should `Icons, Shader & Player Bar` be split into smaller, more focused modules?**
  _Cohesion score 0.1402116402116402 - nodes in this community are weakly interconnected._