/** Everything on the page that afkxn might want to change, in one place. */
export const site = {
  name: "afkxn",
  role: "producer",
  /** The about text, one string per paragraph. */
  bio: [
    "Hi, world! I’m afkxn, a 22-year-old producer trying to make new stuff every day, inspired by artists like Slayr, Waera and Vax, and by my own creativity.",
    "If you like my stuff, hit me up on Instagram or ask for my Discord. I don’t bite, I promise.",
  ],
  /** Loops in the background from the moment a visitor clicks in. It isn't one of the listed beats. */
  music: "/media/another-slayr-beat.mp3",
  /** Leave `href` as "#" to show a link that goes nowhere yet; delete a line to hide it. */
  links: [
    { label: "instagram", href: "https://www.instagram.com/afkxn_pl/" },
    // TikTok link still to come.
    { label: "tiktok", href: "#" },
    { label: "email", href: "mailto:alexislaplace99@gmail.com" },
  ],
  /** The button beside "beats" that goes to another site. Address still to come. */
  elsewhere: { label: "prod.heal", href: "#" },
} as const;
