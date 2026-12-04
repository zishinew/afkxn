# Graph Report - alexissite  (2026-12-03)

## Corpus Check
- 51 files · ~31,789 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 3, .example 1, .css 1)

## Summary
- 454 nodes · 998 edges · 13 communities (12 shown, 1 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 19 edges (avg confidence: 0.84)
- Token cost: 143,291 input · 0 output

## Graph Freshness
- Built from commit: `af561d6d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Docs & Design Concepts
- Package Dependencies
- site.tsx
- TypeScript Config
- lib/beats.ts
- stars.tsx
- app/page.tsx
- Avatar Artwork
- PostCSS Config
- api/stars/route.ts
- admin-auth.ts
- admin.tsx
- liquid-sky.tsx

## God Nodes (most connected - your core abstractions)
1. `Stage()` - 27 edges
2. `guard()` - 24 edges
3. `Admin()` - 19 edges
4. `readJson()` - 18 edges
5. `compilerOptions` - 16 edges
6. `supabase()` - 15 edges
7. `react` - 15 edges
8. `useStarGarden()` - 14 edges
9. `Uploader()` - 13 edges
10. `changePassword()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `Stage()` --calls--> `Playground()`  [EXTRACTED]
  src/components/site.tsx → src/components/playground.tsx
- `GET()` --calls--> `guard()`  [EXTRACTED]
  src/app/api/admin/stars/route.ts → src/lib/admin-auth.ts
- `GET()` --calls--> `listStars()`  [EXTRACTED]
  src/app/api/stars/route.ts → src/lib/star-store.ts
- `POST()` --calls--> `parseNewStar()`  [EXTRACTED]
  src/app/api/stars/route.ts → src/data/stars.ts
- `PATCH()` --calls--> `setStarHidden()`  [EXTRACTED]
  src/app/api/admin/stars/[id]/route.ts → src/lib/star-store.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Entry Wake Flow (click wakes avatar, starts music, ripples sky)** — readme_entry_screen, readme_avatar, readme_site_music, readme_liquid_sky_shader [EXTRACTED 1.00]
- **Supabase Migration Plan for Beats** — readme_supabase_storage_bucket, readme_beats_table, readme_row_level_security, readme_getbeats, readme_upload_page [EXTRACTED 1.00]
- **Audio-Reactive Visual Layer** — readme_avatar, readme_liquid_sky_shader, readme_site_music, readme_cors_audio_crossorigin [INFERRED 0.85]

## Communities (13 total, 1 thin omitted)

### Community 0 - "Docs & Design Concepts"
Cohesion: 0.11
Nodes (23): afkxn (producer), afkxn Producer Portfolio, Avatar Component (src/components/avatar.tsx), Beat Type, Beats Panel (right panel / phone bottom sheet), beats Table (Supabase), Bundled Beats Data (src/data/beats.ts), Entry Screen (click to wake) (+15 more)

### Community 1 - "Package Dependencies"
Cohesion: 0.09
Nodes (26): dependencies, next@16.3.8, react@^19.3.0, react-dom@^19.3.0, devDependencies, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5, @types/node@^22 (+18 more)

### Community 2 - "site.tsx"
Cohesion: 0.07
Nodes (42): react, BeatsPanel(), Cover(), list, seed(), ExternalIcon(), LinkIcon(), PlayIcon() (+34 more)

### Community 3 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 4 - "lib/beats.ts"
Cohesion: 0.06
Nodes (74): Context, DELETE(), dynamic, notFound(), PATCH(), dynamic, GET(), POST() (+66 more)

### Community 5 - "stars.tsx"
Cohesion: 0.07
Nodes (44): Avatar(), Bit, GlowStar(), Face(), shapes, StarArt(), colorNames, Draft (+36 more)

### Community 6 - "app/page.tsx"
Cohesion: 0.14
Nodes (12): nextConfig, next, AdminPage(), metadata, geist, metadata, viewport, generateMetadata() (+4 more)

### Community 8 - "Avatar Artwork"
Cohesion: 0.50
Nodes (4): Cartoon Character Avatar (pink beanie, blue tie-dye hoodie, raised fist), Flat Cartoon Illustration Style (bold black outlines, cel shading, transparent/white background), Profile Picture / Personal Avatar Asset, Streetwear Outfit (pink squiggle-pattern beanie, light blue tie-dye zip hoodie with wave logo, white tee, gold rope chain with cross pendant, silver ear hoop)

### Community 10 - "api/stars/route.ts"
Cohesion: 0.13
Nodes (20): dynamic, GET(), dynamic, GET(), POST(), recent, tooSoon(), NewStar (+12 more)

### Community 11 - "admin-auth.ts"
Cohesion: 0.13
Nodes (29): DELETE(), dynamic, GET(), POST(), attempts, changePassword(), COST, Credential (+21 more)

### Community 14 - "admin.tsx"
Cohesion: 0.05
Nodes (72): Admin(), loadAll(), loadBeats(), loadSettings(), signOut(), api(), BeatRow(), play() (+64 more)

### Community 19 - "liquid-sky.tsx"
Cohesion: 0.11
Nodes (24): compile(), flat(), fract32(), freshMotion(), hash(), LiquidSky(), Motion, settle() (+16 more)

## Knowledge Gaps
- **12 isolated node(s):** `Geist Font`, `Next.js 16 (App Router)`, `Player Bar`, `React 19`, `Site Content Config (src/data/site.ts)` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 136 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `site.tsx` to `Package Dependencies`, `liquid-sky.tsx`, `stars.tsx`, `admin.tsx`?**
  _High betweenness centrality (0.103) - this node is a cross-community bridge._
- **What connects `Geist Font`, `Next.js 16 (App Router)`, `Player Bar` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Docs & Design Concepts` be split into smaller, more focused modules?**
  _Cohesion score 0.11384615384615385 - nodes in this community are weakly interconnected._
- **Why does `next` connect `app/page.tsx` to `Package Dependencies`, `admin-auth.ts`, `lib/beats.ts`?**
  _High betweenness centrality (0.071) - this node is a cross-community bridge._
- **Should `Package Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.09401709401709402 - nodes in this community are weakly interconnected._
- **Why does `useStarGarden()` connect `stars.tsx` to `site.tsx`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `site.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07337662337662337 - nodes in this community are weakly interconnected._