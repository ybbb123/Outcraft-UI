/**
 * Sections catalogue: one entry per section, read by the registry build (which also writes each
 * section's README from it) and the MCP server. Plain data, no React.
 *
 * The test for every section: the effect proves the headline. If the headline still works with the
 * effect taken away, the idea is wrong.
 */
export interface Picture {
  /** File name under apps/web/public/outcraft/<slug>, and under public/outcraft/<slug> once installed. */
  file: string;
  /** "2560 × 1600", "4 s loop" and so on. Yours can be bigger or smaller; the shape has to match. */
  size: string;
  shows: string;
}

export interface SectionMeta {
  /** Folder name under packages/sections/src and the install name: `npx outcraft add <slug>`. */
  slug: string;
  name: string;
  /** What index.tsx exports. */
  component: string;
  /** The Original it is built around; installed with it. */
  effect: string;
  headline: string;
  /** What the person choosing it has to say, in their own voice. The site's way in: people pick by message, not by effect. */
  say: string;
  /** What happens, and why it proves the headline. */
  idea: string;
  use: string[];
  avoid: string[];
  /** What the visitor does with a mouse or finger, and the control that does the same job. */
  gesture: string;
  button: string;
  /** Without WebGL, and with reduced motion. */
  without: string;
  /** Where the words live. */
  words: string;
  pictures: Picture[];
  /** Exact steps for replacing the pictures (or sound), in order. */
  make: string[];
  /** Folder under assets-src with the scripts that made ours. */
  source?: string;
  keywords: string[];
}

export const sections: SectionMeta[] = [
  {
    slug: "watch", name: "Watch", component: "WatchSection", effect: "liquid-cursor-reveal",
    headline: "It’s been running the whole time.",
    say: "The best part is on the inside.",
    idea: "Wipe the dial and the movement is running underneath, set to the visitor’s own time. The page only shows colour where the visitor has wiped, so the thing being sold is the thing they uncover.",
    use: ["A product whose best part is hidden inside it: a watch, an engine, a speaker, a shoe", "A maker who wants to be trusted for the work nobody sees"],
    avoid: ["The inside is not worth looking at, or you can’t show the real one", "You have only one picture: this needs an outside and an inside that line up exactly"],
    gesture: "Wipe the dial", button: "Open the case",
    without: "The button still opens the case, with a photograph of the movement.",
    words: "index.tsx, at the bottom",
    pictures: [
      { file: "top.webp", size: "1804 × 3840", shows: "The closed watch from straight above, on a see-through background" },
      { file: "movement.mp4", size: "1080 × 1080, a 4 second loop, no sound", shows: "What is inside, running" },
      { file: "movement.webp", size: "1080 × 1080", shows: "The first frame of the film, for reduced motion and no WebGL" },
      { file: "hour.webp", size: "202 × 1260", shows: "The hour hand pointing at 12, its pivot in the exact middle" },
      { file: "minute.webp", size: "202 × 1260", shows: "The minute hand, the same way" },
      { file: "second.webp", size: "202 × 1260", shows: "The second hand, the same way" },
    ],
    make: [
      "Fix the camera straight above the product and don’t move it until every picture is taken.",
      "Shoot it closed and cut out the background. The opening must sit in the exact middle, and its radius must be the picture’s height divided by 6.4. That gives top.webp.",
      "Open it and film the inside from the same place, as a loop that joins up. Crop to a square 2.08 times the radius of the opening, centred on it. That gives movement.mp4; save its first frame as movement.webp.",
      "If your proportions differ, change FRAME at the top of index.tsx: height is the picture’s height in opening radii, aspect is its width over its height, film is the width of the film in radii.",
      "No hands on yours? Delete the .watch-hands images and useTime, but keep the .watch-hands box: the effect measures it to find the product.",
    ],
    source: "watch",
    keywords: ["watch", "watchmaker", "jewellery", "luxury", "inside", "mechanism", "engineering", "craft", "reveal", "hero"],
  },
  {
    slug: "house", name: "House", component: "HouseSection", effect: "thermal-lens",
    headline: "Your house is heating the street.",
    say: "You can’t see the problem, but it’s costing you.",
    idea: "A heat camera follows the cursor over a cold blue house, and the only warm colour on the page is the heat escaping. The visitor finds four leaks by looking for them.",
    use: ["Home insulation, heat pumps, windows, energy surveys", "Any problem you can photograph but not see: damp, noise, wear, wasted power"],
    avoid: ["You can’t make a second picture that lines up with the first", "There is only one thing to find; the hunt needs three or more"],
    gesture: "Move the camera over the house", button: "See it all in heat",
    without: "The button and the list still show the heat picture, coloured by the browser.",
    words: "index.tsx: the headline at the bottom, the four leaks in LEAKS at the top",
    pictures: [
      { file: "wide.webp", size: "2560 × 1600", shows: "The house, for landscape screens" },
      { file: "wide-heat.webp", size: "2560 × 1600", shows: "The same frame as temperature, in greys: black is −20 °C, white is 40 °C" },
      { file: "tall.webp", size: "1200 × 2400", shows: "The house, for upright screens" },
      { file: "tall-heat.webp", size: "1200 × 2400", shows: "The same frame as temperature" },
    ],
    make: [
      "Take the picture twice from one fixed camera, once for each shape: 16:10 for landscape and 1:2 for upright.",
      "For the heat picture, export your thermal camera’s frame in greyscale with a fixed range, or paint over a copy in greys: the darker, the colder. It must line up with the photograph.",
      "Set coldest and hottest in SCALE (top of index.tsx) to what black and white stand for. rangeFrom and rangeTo choose where the colours start and end.",
      "Update LEAKS: wide and tall give each spot as [from the left, from the top], from 0 to 1, in each picture. reach is how close the camera must come, as a share of the picture’s height.",
      "Keep the left third quiet in the landscape picture and the top quiet in the upright one: that is where the words go.",
    ],
    source: "house",
    keywords: ["house", "home", "insulation", "energy", "heating", "heat", "thermal", "winter", "climate", "survey", "leak", "inspection", "hero"],
  },
  {
    slug: "live-build", name: "Live build", component: "LiveBuildSection", effect: "agentic-build",
    headline: "This page wasn’t here when you arrived.",
    say: "Our product does the work in front of you.",
    idea: "Agents build the section in front of the visitor on the real page, then build it again in four other designs when asked. The times on the page are the visitor’s own.",
    use: ["AI products that make or change things: site builders, coding agents, design tools", "A launch page that has to show the product working instead of describing it"],
    avoid: ["Your product doesn’t build anything; then it is only a trick", "The visitor needs the words at once: building takes several seconds"],
    gesture: "Watch it being built, then ask for another design", button: "Louder, Calmer, A newspaper, After dark",
    without: "The finished pieces appear one at a time and nothing moves. The other designs still work.",
    words: "index.tsx, in the page itself",
    pictures: [],
    make: [
      "There are no pictures. Each design is one block of CSS in live-build.css, and every design uses the same words.",
      "To add one: copy a block, rename its data-style, and add its name to STYLES at the top of index.tsx.",
      "To add something to the page, give its element data-oc-part, and data-oc-build=\"type\" for text or \"block\" for a box. data-piece says which line of the log it belongs to.",
    ],
    keywords: ["ai", "agent", "agents", "agentic", "generate", "generated", "coding", "builder", "startup", "launch", "hero"],
  },
  {
    slug: "bass", name: "Bass", component: "BassSection", effect: "ferrofluid",
    headline: "This is what bass looks like.",
    say: "You have to feel this one.",
    idea: "Magnetic liquid rises into spikes with the low notes that are really in the music, measured as it plays. Take the bass out and the liquid falls flat.",
    use: ["Speakers, headphones, a record, a club, a sound engineer", "Anything you hear or feel but can’t see"],
    avoid: ["You have no music you may use", "The music has no real low notes, or they never stop: the liquid needs silence to fall flat"],
    gesture: "Press the liquid and slide, to play it yourself", button: "Play, then Take the bass out",
    without: "A drawn crown of spikes follows the same measurement.",
    words: "index.tsx, at the bottom",
    pictures: [{ file: "loop.mp3", size: "31.6 seconds, 76 beats a minute", shows: "Eight bars of slow dub in F minor, with one spare bar at each end" }],
    make: [
      "Cut a loop of whole bars from music you own. Notes under 110 Hz move the liquid, so leave gaps between them.",
      "Copy the last bar to the front and the first bar to the end. MP3 adds a little silence that differs between browsers, and the spare bars hide it.",
      "Set BAR at the top of index.tsx to the length of one bar in seconds: 60 / beats a minute × beats in a bar.",
      "The section plays from BAR to BAR * 9, which is eight bars. Change the 9 in createSound if yours is longer or shorter.",
      "Put the notes of your key in NOTES, in hertz, so pressing the liquid fits the music.",
    ],
    source: "bass",
    keywords: ["speaker", "speakers", "audio", "music", "sound", "bass", "headphones", "record", "album", "band", "club", "studio", "hero"],
  },
  {
    slug: "optician", name: "Optician", component: "OpticianSection", effect: "optical-glass",
    headline: "Better with, or without?",
    say: "We make things clear.",
    idea: "The page is an eye chart, and it slips out of focus. Move the glasses over it, or put them on, and you can read it.",
    use: ["Opticians, glasses, contact lenses, eye tests", "Anything that makes the unclear clear: editing, research, analysis"],
    avoid: ["The words must be readable at once without touching anything", "You need photographs in the section: the page is drawn from words only"],
    gesture: "Move the glasses over the page", button: "Put them on",
    without: "The browser blurs the page and a sharp copy shows through the frames.",
    words: "chart.ts, in WORDS at the top. The chart sets itself again to fit. Capitals, figures and . , : ? ’ - £ € $ only",
    pictures: [],
    make: [
      "There are no pictures: the chart is drawn from your words, at the size of the window.",
      "COLOURS in chart.ts holds the paper, the ink and the two panels.",
      "PAIRS at the top of index.tsx holds the frames: round, square or cat-eye, each with one or two colours. The icon is a small drawing for its button.",
    ],
    keywords: ["optician", "glasses", "eyewear", "eye", "lens", "vision", "focus", "blur", "clarity", "hero"],
  },
  {
    slug: "relaunch", name: "Relaunch", component: "RelaunchSection", effect: "shatter",
    headline: "The old one had to go.",
    say: "We’ve started again.",
    idea: "The visitor lands on the old website, throws a ball at it, and it breaks like glass where they hit it. The new one was behind it all along.",
    use: ["A redesign, a rebrand, a new version, a new name", "Before and after, when the after wins"],
    avoid: ["The old one was good, or customers still love it", "Visitors come to do something quickly: this puts one step in front of the page"],
    gesture: "Tap the old site anywhere", button: "Throw a ball at it",
    without: "The browser cuts the picture into pieces itself. With reduced motion the old site is simply replaced.",
    words: "index.tsx, inside .relaunch-new: that is your real page, so change anything in it",
    pictures: [
      { file: "old-wide.jpg", size: "2380 × 1488", shows: "A screenshot of the old site on a landscape screen" },
      { file: "old-tall.jpg", size: "1116 × 2412", shows: "A screenshot of the old site on a phone" },
      { file: "wide.webp", size: "2400 × 1500", shows: "The new page’s picture, for landscape screens" },
      { file: "tall.webp", size: "1200 × 2400", shows: "The new page’s picture, for upright screens" },
      { file: "ball.webp", size: "640 × 640", shows: "What the visitor throws, on a see-through background" },
    ],
    make: [
      "Take two screenshots of your old site: one at 1360 × 850 and one at 620 × 1340, both at double size or close to it. Save them as old-wide.jpg and old-tall.jpg. That is all you need.",
      "Put your own page inside .relaunch-new in index.tsx, with your own picture or none.",
      "Throw something that belongs to you: any object cut out on a see-through square, as ball.webp.",
      "Describe your old site in the alt text of its picture, so people who can’t see it get the joke too.",
    ],
    source: "relaunch",
    keywords: ["relaunch", "redesign", "rebrand", "launch", "before", "after", "version", "announcement", "break", "hero"],
  },
  {
    slug: "festival", name: "Festival", component: "FestivalSection", effect: "cloth-banner",
    headline: "Rain or shine. Wind too.",
    say: "We’re on, whatever the weather.",
    idea: "The line-up is printed on a real flag, so you need the wind to read it. One slider blows the flag, the clouds, the rain and somebody’s tent.",
    use: ["Festivals, outdoor events, sports days, races", "Anything sold as working in all weather: tents, coats, boats"],
    avoid: ["The words on the flag must always be readable: at force 0 they hang in folds", "The event is indoors"],
    gesture: "Push the flag", button: "Turn up the wind, a slider from calm to strong gale",
    without: "The flag is cut into strips that wave. With reduced motion each force is a still picture.",
    words: "index.tsx: the headline at the bottom, a line for every wind force in FORCES at the top. The line-up is in the flag pictures, and again as hidden text for screen readers: change both",
    pictures: [
      { file: "flag-wide.jpg", size: "2200 × 1440", shows: "What is printed on the flag, for landscape screens" },
      { file: "flag-tall.jpg", size: "1520 × 1400", shows: "What is printed on the flag, for upright screens" },
      { file: "calm-wide.webp", size: "2400 × 900", shows: "The hill on a fine day, with a see-through sky" },
      { file: "calm-tall.webp", size: "1100 × 940", shows: "The same, for upright screens" },
      { file: "gale-wide.webp", size: "2400 × 900", shows: "The same hill in a storm" },
      { file: "gale-tall.webp", size: "1100 × 940", shows: "The same, for upright screens" },
      { file: "cloud-1.webp", size: "1100 × 520", shows: "A fair-weather cloud, see-through round it" },
      { file: "cloud-2.webp", size: "1100 × 520", shows: "Another" },
      { file: "cloud-3.webp", size: "1100 × 520", shows: "Another" },
      { file: "storm.webp", size: "2400 × 900", shows: "Low grey cloud that repeats sideways without a join" },
      { file: "tent.webp", size: "640 × 560", shows: "The tent that blows away, see-through round it" },
    ],
    make: [
      "Design the flag as two flat pictures, 1100 × 720 and 760 × 700, exported at double size. Large type and strong colour: folds hide small print. Ours are web pages, photographed.",
      "If your shapes differ, change PRINT at the top of index.tsx to their width over height.",
      "For your own place, take the ground twice from one spot, calm and rough, and cut out the sky. The page fades from one to the other as the wind rises.",
      "The clouds, the storm and the tent work anywhere. Keep them, or replace them one by one.",
    ],
    source: "festival",
    keywords: ["festival", "event", "events", "outdoor", "outdoors", "music", "concert", "weather", "tickets", "race", "sport", "flag", "hero"],
  },
  {
    slug: "trail", name: "Trail", component: "TrailSection", effect: "page-flythrough",
    headline: "See the whole climb.",
    say: "It’s a long way, and worth it.",
    idea: "The page is the map, with the summit at the top and the car park at the bottom. Scroll the route, then tip the page back and the paper rises into the mountain it shows.",
    use: ["A walk, a ride, a race route, a national park", "Any journey with a real shape: a river, a ski run, a delivery"],
    avoid: ["The route is flat or has fewer than four stops", "You need a short section: this is a whole page, 2.4 screens wide on its side"],
    gesture: "Scroll the route", button: "Tip the map back",
    without: "The button shows a photograph of the mountain.",
    words: "index.tsx: the stops in STOPS at the top, the headline at the bottom. It uses an h1, because it is a whole page",
    pictures: [
      { file: "map-wide.webp", size: "2000 × 4800", shows: "The map the page is printed on, for landscape screens" },
      { file: "map-tall.webp", size: "1000 × 7000", shows: "The same, for upright screens" },
      { file: "land.webp", size: "3200 × 4160", shows: "The same map with the country round it, for the 3D view" },
      { file: "heights.webp", size: "300 × 390, lossless", shows: "How high the ground is: red is the coarse part, green the fine part" },
      { file: "light.webp", size: "900 × 1170", shows: "Where the sun falls and the shadows lie; mid grey changes nothing" },
      { file: "view-wide.jpg", size: "2000 × 1250", shows: "A screenshot of the tipped page, for browsers without WebGL" },
      { file: "view-tall.jpg", size: "780 × 1688", shows: "The same, on a phone" },
    ],
    make: [
      "All the map pictures and route.ts come from one script, map.py, so they line up. Run it with Python, numpy and Pillow; it takes about two minutes.",
      "Replace shape() in the script with your own height map: any greyscale picture of the ground, from a free elevation service.",
      "Move STOPS in the script to your own places. The script finds a path between them and writes route.ts.",
      "Give the stops in index.tsx the same ids, and write a name and a line for each.",
      "Open the page, tip the map back and take the two screenshots for browsers without WebGL.",
    ],
    source: "trail",
    keywords: ["trail", "hike", "hiking", "walk", "mountain", "route", "map", "travel", "outdoors", "race", "park", "journey", "tourism"],
  },
];
