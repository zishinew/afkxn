# afkxn — producer portfolio

One-screen portfolio for afkxn. Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4.

- **Entry screen**: afkxn's avatar dozes in the middle; clicking anywhere wakes it, starts the site music and sends a ripple through the background.
- **Site music**: `public/media/another-slayr-beat.mp3` loops in the background, unless another track is picked in `/admin`. It never shows in the player and isn't in the beats list; the speaker icon top-left turns it on and off.
- **Avatar** (`src/components/avatar.tsx`, art in `public/afkxn.webp`): no frame or backing. Its cut-off edges fade into the sky, it has the same soft glow as the background stars, nods to the kick, leans toward the pointer and throws glowing stars when tapped.
- **Background**: a WebGL shader in `src/components/liquid-sky.tsx` (liquid blue/cream swirl, halftone fringes, glowing stars, film grain). It moves gently with whatever is playing: each kick thumps the sky (it lunges toward you and settles back, and the stars bump with it), the bass stirs the swirl, it flows a little faster when the track is loud, and each of the four stars swells softly with its own part of the sound. Nothing flashes. It never leaves the page blank: a still of the sky sits under the canvas (`public/sky-portrait.webp` and `sky-landscape.webp` until the live sky draws, then a copy of the live one), and shows whenever the canvas can't, like when a phone takes the GPU away. A new canvas takes over if the GPU doesn't come back. If you change the shader, re-render those two pictures from it at rest.
- **Beats**: hidden until the visitor hits the beats button. Then the panel slides in from the right while everything else glides left to make room (on phones the rest fades back and the panel takes the screen). Escape, the × or the button again closes it. It's empty until afkxn adds beats. Each row shows who afkxn made the beat with. Playing one opens its credits and notes under it, pauses the site music and brings up the player bar; when a beat ends the next one starts. While a beat plays, the name's letters, the link icons and the buttons nudge along with it, each following its own slice of the sound, from the 808 up to the hats (`src/lib/use-visualizer.ts`; off for visitors who ask for reduced motion).
- **Playground** (`src/components/playground.tsx`, afkxn's jointed pieces in `public/afkxn-rig/`): once visitors are in, the page scrolls and snaps to a second screen below it (an arrow at the bottom of the page points there; scrolling is locked while the beats or a star are open). When it fills the screen, the sky's four stars come loose from right where they were and drift around bouncing off the edges, lurching on every kick and speeding up when the track is loud; they turn and swell with their part of the sound. The stars visitors left come along too, each starting from its spot on the page above and keeping its faded, twinkling page look under the sky's stars, so they stay part of the background. Visitors can grab any star and throw it. afkxn stays put in the middle: his drawing is cut into a body, head, two hands and two feet, each turning on its joint (pivots in `RIG`), so he drifts like he's falling, wider when it's loud, and pops with his hands and feet flicking out on every kick. Scrolling back up puts the stars back in the sky. The first page's parts are laid out against the screen, so `.page-one` has a transform that makes them scroll with it.
- **Stars** (`src/components/stars.tsx`, art in `star-art.tsx`): visitors hit "leave a star" (top right), pick a colour, shape (star, sparkle, burst, moon) and face, write a short note, then click anywhere in the sky to place it (or let it pick a spot). Everyone's stars sit in the sky drawn as designed (colour, outline, face) but softened and hazy so they read as part of the background, twinkling at different depths (they drift a little with the pointer). Pointing at one (or tabbing to it) brings it forward and shows its note; clicking it makes it spin, ring and sparkle, and ripples the sky. On touch screens a tap does both, and the note stays until tapped away. Stars that land behind the text on a differently shaped screen all but disappear so it stays readable. The newest 80 are shown.
- **UI**: kept clean, like yearofziova: Geist everywhere, plain icon links, frosted panels, a thin progress line. Only the background is cartoony; the name gets a slight hand-drawn wobble.

```sh
npm install
npm run dev
```

## Editing content

Everything is changed at `/admin` (see below): beats, the track that plays on entry, the name, about text, links and button labels, visitors' stars, and the admin password. `src/data/site.ts` holds the original text and links, which the site uses for anything never saved in `/admin`.

## Visitors' stars

Stars go through `/api/stars` (`src/app/api/stars/route.ts`), which checks every star (length, no links, only the real colours/shapes/faces), ignores bots that fill in a hidden field, and allows each visitor 3 stars per 10 minutes.

Stars are stored in the `stars` table of the Supabase project in the "alexis" org, which is linked with the Supabase CLI. The table comes from `supabase/migrations/`; after changing or adding a migration, run `supabase db push --remote`. The site reads `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `.env.local` (not committed; `.env.example` shows the shape). **Set the same two variables on your host when you deploy**, or visitors there get "the sky is closed right now". The key stays on the server.

Without those variables, stars fall back to `.data/stars.json`, which only works on your own machine.

To take a star down, use the stars tab in `/admin` (hide it, or delete it for good). The `hidden` column in the `stars` table does the same thing.

## Admin (/admin)

Go to `/admin` on the site and sign in with the admin password. It has four tabs:

- **beats:** upload a beat (audio plus an optional square cover, with title, bpm, key, tags, who it was made with and notes, like detune amounts, up to 500 characters), play it back, hide or show it, edit its details, or delete it.
- **site:** the entry music (keep the original, pick one of the beats, or upload a track just for this), the name, role (browser tab), about text, search description, links (Instagram, TikTok, YouTube, SoundCloud, Spotify, Discord, email or any other site; reorder or remove them), the other-site button and the button labels. Nothing changes until "save changes".
- **stars:** every star visitors have left, newest first. Hide one (it leaves the sky but stays in the list), show it again, or delete it for good.
- **password:** change the admin password. Every other signed-in device is signed out.

Changes show on the site on the next visit.

- **Password:** starts out as `ADMIN_PASSWORD`, at least 12 characters. Locally it's in `.env.local`; on Vercel it's a separate environment variable (`vercel env add ADMIN_PASSWORD production --sensitive`, then redeploy). Without it, `/admin` stays locked. Once the password is changed in `/admin`, a scrypt hash of the new one is kept in the `admin_auth` table and `ADMIN_PASSWORD` is ignored. **Forgot it?** Delete the row in `admin_auth` (Supabase table editor) and `ADMIN_PASSWORD` works again. Any password change signs everyone else out.
- **Where things go:** the text, links and entry music are one row in the `site_settings` table. Audio and covers go straight from the browser to the public `beats` bucket in Supabase Storage (up to 50 MB of mp3, wav, m4a or ogg; covers up to 5 MB of jpg, png or webp). A wav over 50 MB is shrunk in the browser before it's sent: rewritten at 24-bit (48 kHz at most), or 16-bit if it still doesn't fit (`src/lib/shrink-wav.ts`). It stays a wav; only a very long track that won't fit even then has to be exported as an mp3. The details go in the `beats` table. Both come from `supabase/migrations/`.
- **How the site loads them:** `getBeats()` (`src/lib/beats.ts`) and `getSiteSettings()` (`src/lib/site-settings.ts`) read once and keep the result; every change in `/admin` tells the page to rebuild.
- Beats can also be bundled in `src/data/beats.ts` (files in `public/beats/`); they show after the uploaded ones.

Audio is played with `crossOrigin="anonymous"` so the background can read its levels. Supabase Storage public URLs send CORS headers, so that works; any other audio host must allow CORS too, or the beat will play silently.
# afkxn
