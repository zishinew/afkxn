# Graph Report - alexissite  (2026-12-01)

## Corpus Check
- 49 files · ~26,617 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 3, .example 1, .css 1)

## Summary
- 426 nodes · 948 edges · 19 communities (18 shown, 1 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.84)
- Token cost: 143,291 input · 0 output

## Graph Freshness
- Built from commit: `7d9540dc`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Docs & Design Concepts
- Package Dependencies
- site.tsx
- TypeScript Config
- Admin
- stars.tsx
- lib/beats.ts
- lib/beats.ts
- Avatar Artwork
- PostCSS Config
- star-store.ts
- admin-auth.ts
- layout.tsx
- admin.tsx
- Uploader
- data/beats.ts
- newPasswordProblem
- SiteEditor
- shrink-wav.ts

## God Nodes (most connected - your core abstractions)
1. `Stage()` - 26 edges
2. `guard()` - 24 edges
3. `Admin()` - 19 edges
4. `readJson()` - 18 edges
5. `compilerOptions` - 16 edges
6. `supabase()` - 15 edges
7. `useStarGarden()` - 14 edges
8. `react` - 14 edges
9. `Uploader()` - 12 edges
10. `changePassword()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `fitAudio()` --calls--> `shrinkWav()`  [EXTRACTED]
  src/components/admin.tsx → src/lib/shrink-wav.ts
- `AdminPage()` --calls--> `Admin()`  [EXTRACTED]
  src/app/admin/page.tsx → src/components/admin.tsx
- `Admin()` --calls--> `ExternalIcon()`  [EXTRACTED]
  src/components/admin.tsx → src/components/icons.tsx
- `Admin()` --calls--> `SketchFilters()`  [EXTRACTED]
  src/components/admin.tsx → src/components/icons.tsx
- `Admin()` --calls--> `LiquidSky()`  [EXTRACTED]
  src/components/admin.tsx → src/components/liquid-sky.tsx

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Entry Wake Flow (click wakes avatar, starts music, ripples sky)** — readme_entry_screen, readme_avatar, readme_site_music, readme_liquid_sky_shader [EXTRACTED 1.00]
- **Supabase Migration Plan for Beats** — readme_supabase_storage_bucket, readme_beats_table, readme_row_level_security, readme_getbeats, readme_upload_page [EXTRACTED 1.00]
- **Audio-Reactive Visual Layer** — readme_avatar, readme_liquid_sky_shader, readme_site_music, readme_cors_audio_crossorigin [INFERRED 0.85]

## Communities (19 total, 1 thin omitted)

### Community 0 - "Docs & Design Concepts"
Cohesion: 0.11
Nodes (23): afkxn (producer), afkxn Producer Portfolio, Avatar Component (src/components/avatar.tsx), Beat Type, Beats Panel (right panel / phone bottom sheet), beats Table (Supabase), Bundled Beats Data (src/data/beats.ts), Entry Screen (click to wake) (+15 more)

### Community 1 - "Package Dependencies"
Cohesion: 0.09
Nodes (26): dependencies, next@16.3.8, react@^19.3.0, react-dom@^19.3.0, devDependencies, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5, @types/node@^22 (+18 more)

### Community 2 - "site.tsx"
Cohesion: 0.07
Nodes (45): react, Avatar(), Bit, GlowStar(), BeatsPanel(), Cover(), seed(), ExternalIcon() (+37 more)

### Community 3 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 4 - "Admin"
Cohesion: 0.13
Nodes (17): Admin(), loadAll(), loadBeats(), loadSettings(), signOut(), api(), BeatRow(), play() (+9 more)

### Community 5 - "stars.tsx"
Cohesion: 0.07
Nodes (42): Face(), shapes, StarArt(), colorNames, Draft, faceNames, isOpenSky(), Mode (+34 more)

### Community 6 - "lib/beats.ts"
Cohesion: 0.12
Nodes (30): Context, DELETE(), dynamic, notFound(), PATCH(), dynamic, GET(), POST() (+22 more)

### Community 7 - "lib/beats.ts"
Cohesion: 0.11
Nodes (36): nextConfig, next, AdminPage(), metadata, generateMetadata(), Home(), revalidate, uploadPath (+28 more)

### Community 8 - "Avatar Artwork"
Cohesion: 0.50
Nodes (4): Cartoon Character Avatar (pink beanie, blue tie-dye hoodie, raised fist), Flat Cartoon Illustration Style (bold black outlines, cel shading, transparent/white background), Profile Picture / Personal Avatar Asset, Streetwear Outfit (pink squiggle-pattern beanie, light blue tie-dye zip hoodie with wave logo, white tee, gold rope chain with cross pendant, silver ear hoop)

### Community 10 - "star-store.ts"
Cohesion: 0.12
Nodes (21): dynamic, GET(), dynamic, GET(), POST(), recent, tooSoon(), AdminStar (+13 more)

### Community 11 - "admin-auth.ts"
Cohesion: 0.15
Nodes (26): DELETE(), dynamic, GET(), POST(), attempts, changePassword(), COST, Credential (+18 more)

### Community 12 - "layout.tsx"
Cohesion: 0.33
Nodes (3): geist, metadata, viewport

### Community 13 - "admin.tsx"
Cohesion: 0.13
Nodes (20): Draft, EntryMusic, extensionTypes, LinkDraft, linkHints, Settings, Tab, tabs (+12 more)

### Community 14 - "Uploader"
Cohesion: 0.20
Nodes (19): EntryMusicCard(), upload(), fitAudio(), megabytes(), needsShrinking(), readDuration(), titleFrom(), typeOf() (+11 more)

### Community 15 - "data/beats.ts"
Cohesion: 0.14
Nodes (13): AdminBeat, AUDIO_MAX_BYTES, audioTypes, BeatDetails, COVER_MAX_BYTES, coverTypes, KEY_MAX, localBeats (+5 more)

### Community 16 - "newPasswordProblem"
Cohesion: 0.33
Nodes (6): Field(), PasswordCard(), submit(), newPasswordProblem(), PASSWORD_MAX, PASSWORD_MIN

### Community 17 - "SiteEditor"
Cohesion: 0.53
Nodes (6): fromDraft(), SiteEditor(), addLink(), edit(), save(), toDraft()

### Community 18 - "shrink-wav.ts"
Cohesion: 0.47
Nodes (5): encode(), Format, readFormat(), shrinkWav(), ShrunkWav

## Knowledge Gaps
- **12 isolated node(s):** `Geist Font`, `Next.js 16 (App Router)`, `Player Bar`, `React 19`, `Site Content Config (src/data/site.ts)` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 126 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `site.tsx` to `Package Dependencies`, `stars.tsx`, `admin.tsx`?**
  _High betweenness centrality (0.095) - this node is a cross-community bridge._
- **What connects `Geist Font`, `Next.js 16 (App Router)`, `Player Bar` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Docs & Design Concepts` be split into smaller, more focused modules?**
  _Cohesion score 0.11384615384615385 - nodes in this community are weakly interconnected._
- **Why does `next` connect `lib/beats.ts` to `Package Dependencies`, `admin-auth.ts`, `layout.tsx`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **Should `Package Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.09401709401709402 - nodes in this community are weakly interconnected._
- **Why does `useStarGarden()` connect `stars.tsx` to `site.tsx`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `site.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06663141195134849 - nodes in this community are weakly interconnected._