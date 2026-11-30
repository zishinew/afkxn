# afkxn — producer portfolio

One-screen portfolio for afkxn. Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4.

- **Entry screen**: afkxn's avatar dozes in the middle; clicking anywhere wakes it, starts the site music and sends a ripple through the background.
- **Site music**: `public/media/another-slayr-beat.mp3` loops in the background (set in `src/data/site.ts`). It never shows in the player and isn't in the beats list; the speaker icon top-left turns it on and off.
- **Avatar** (`src/components/avatar.tsx`, art in `public/afkxn.webp`): no frame or backing. Its cut-off edges fade into the sky, it has the same soft glow as the background stars, nods to the kick, leans toward the pointer and throws glowing stars when tapped.
- **Background**: a WebGL shader in `src/components/liquid-sky.tsx` (liquid blue/cream swirl, halftone fringes, glowing stars, film grain). It reacts to the music's low end.
- **Beats**: hidden until the visitor hits the beats button. Then the panel slides in from the right while everything else glides left to make room (on phones the rest fades back and the panel takes the screen). Escape, the × or the button again closes it. It's empty until afkxn adds beats. Playing one pauses the site music and brings up the player bar; when a beat ends the next one starts.
- **UI**: kept clean, like yearofziova: Geist everywhere, plain icon links, frosted panels, a thin progress line. Only the background is cartoony; the name gets a slight hand-drawn wobble.

```sh
npm install
npm run dev
```

## Editing content

- Name, about text, links and which beat plays on enter: `src/data/site.ts`
- Beats bundled with the site: `src/data/beats.ts` (audio files go in `public/beats/`). Until Supabase is connected, this is where new beats go.

## Connecting Supabase later

Everything reads beats through one function, `getBeats()` in `src/lib/beats.ts`. To move uploads to Supabase:

1. Create a public Storage bucket (e.g. `beats`) for audio and covers.
2. Create a `beats` table with columns matching the `Beat` type in `src/data/beats.ts`:
   `id uuid primary key, title text, audio_url text, bpm int, key text, duration_seconds int, cover_url text, tags text[], published boolean, created_at timestamptz`.
   Enable RLS with a public `select` policy on published rows, and insert/update only for afkxn's account.
3. Replace the body of `getBeats()` with a query (newest first) and map the snake_case columns onto `Beat`.
4. Add an upload page behind Supabase Auth for afkxn.

Audio is played with `crossOrigin="anonymous"` so the background can read its levels. Supabase Storage public URLs send CORS headers, so that works; any other audio host must allow CORS too, or the beat will play silently.
# afkxn
