# Graph Report - alexissite  (2026-12-01)

## Corpus Check
- 47 files · ~24,723 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 3, .example 1, .css 1)

## Summary
- 412 nodes · 907 edges · 11 communities (10 shown, 1 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.84)
- Token cost: 143,291 input · 0 output

## Graph Freshness
- Built from commit: `678f6149`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Docs & Design Concepts
- Package Dependencies
- site.tsx
- TypeScript Config
- admin.tsx
- stars.tsx
- lib/beats.ts
- lib/beats.ts
- Avatar Artwork
- PostCSS Config
- admin-auth.ts

## God Nodes (most connected - your core abstractions)
1. `Stage()` - 25 edges
2. `guard()` - 24 edges
3. `readJson()` - 18 edges
4. `Admin()` - 16 edges
5. `compilerOptions` - 16 edges
6. `supabase()` - 15 edges
7. `useStarGarden()` - 14 edges
8. `react` - 13 edges
9. `changePassword()` - 12 edges
10. `Uploader()` - 11 edges

## Surprising Connections (you probably didn't know these)
- `GET()` --calls--> `listStars()`  [EXTRACTED]
  src/app/api/stars/route.ts → src/lib/star-store.ts
- `PUT()` --calls--> `changePassword()`  [EXTRACTED]
  src/app/api/admin/password/route.ts → src/lib/admin-auth.ts
- `GET()` --calls--> `sessionState()`  [EXTRACTED]
  src/app/api/admin/session/route.ts → src/lib/admin-auth.ts
- `POST()` --calls--> `readJson()`  [EXTRACTED]
  src/app/api/admin/session/route.ts → src/lib/read-json.ts
- `PATCH()` --calls--> `setStarHidden()`  [EXTRACTED]
  src/app/api/admin/stars/[id]/route.ts → src/lib/star-store.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Entry Wake Flow (click wakes avatar, starts music, ripples sky)** — readme_entry_screen, readme_avatar, readme_site_music, readme_liquid_sky_shader [EXTRACTED 1.00]
- **Supabase Migration Plan for Beats** — readme_supabase_storage_bucket, readme_beats_table, readme_row_level_security, readme_getbeats, readme_upload_page [EXTRACTED 1.00]
- **Audio-Reactive Visual Layer** — readme_avatar, readme_liquid_sky_shader, readme_site_music, readme_cors_audio_crossorigin [INFERRED 0.85]

## Communities (11 total, 1 thin omitted)

### Community 0 - "Docs & Design Concepts"
Cohesion: 0.11
Nodes (23): afkxn (producer), afkxn Producer Portfolio, Avatar Component (src/components/avatar.tsx), Beat Type, Beats Panel (right panel / phone bottom sheet), beats Table (Supabase), Bundled Beats Data (src/data/beats.ts), Entry Screen (click to wake) (+15 more)

### Community 1 - "Package Dependencies"
Cohesion: 0.07
Nodes (31): nextConfig, dependencies, next@16.3.8, react@^19.3.0, react-dom@^19.3.0, devDependencies, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5 (+23 more)

### Community 2 - "site.tsx"
Cohesion: 0.07
Nodes (43): react, Avatar(), Bit, GlowStar(), BeatsPanel(), Cover(), seed(), ExternalIcon() (+35 more)

### Community 3 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 4 - "admin.tsx"
Cohesion: 0.05
Nodes (65): AdminPage(), metadata, Admin(), loadAll(), loadBeats(), loadSettings(), signOut(), api() (+57 more)

### Community 5 - "stars.tsx"
Cohesion: 0.06
Nodes (48): dynamic, GET(), POST(), recent, tooSoon(), Face(), shapes, StarArt() (+40 more)

### Community 6 - "lib/beats.ts"
Cohesion: 0.07
Nodes (45): Context, DELETE(), dynamic, notFound(), PATCH(), dynamic, GET(), POST() (+37 more)

### Community 7 - "lib/beats.ts"
Cohesion: 0.08
Nodes (46): dynamic, GET(), generateMetadata(), Home(), revalidate, Site(), uploadPath, withDefaults() (+38 more)

### Community 8 - "Avatar Artwork"
Cohesion: 0.50
Nodes (4): Cartoon Character Avatar (pink beanie, blue tie-dye hoodie, raised fist), Flat Cartoon Illustration Style (bold black outlines, cel shading, transparent/white background), Profile Picture / Personal Avatar Asset, Streetwear Outfit (pink squiggle-pattern beanie, light blue tie-dye zip hoodie with wave logo, white tee, gold rope chain with cross pendant, silver ear hoop)

### Community 11 - "admin-auth.ts"
Cohesion: 0.15
Nodes (26): DELETE(), dynamic, GET(), POST(), attempts, changePassword(), COST, Credential (+18 more)

## Knowledge Gaps
- **12 isolated node(s):** `Geist Font`, `Next.js 16 (App Router)`, `Player Bar`, `React 19`, `Site Content Config (src/data/site.ts)` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 122 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `site.tsx` to `Package Dependencies`, `admin.tsx`, `stars.tsx`?**
  _High betweenness centrality (0.098) - this node is a cross-community bridge._
- **What connects `Geist Font`, `Next.js 16 (App Router)`, `Player Bar` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Docs & Design Concepts` be split into smaller, more focused modules?**
  _Cohesion score 0.11384615384615385 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Package Dependencies` to `admin-auth.ts`, `admin.tsx`, `lib/beats.ts`?**
  _High betweenness centrality (0.083) - this node is a cross-community bridge._
- **Should `Package Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.06825396825396825 - nodes in this community are weakly interconnected._
- **Why does `useStarGarden()` connect `stars.tsx` to `site.tsx`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `site.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06954997077732321 - nodes in this community are weakly interconnected._