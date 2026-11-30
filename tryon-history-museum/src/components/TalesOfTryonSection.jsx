"use client";

import React, { useState, useMemo, useEffect } from "react";
import { Play, X, ArrowUpRight, Film } from "lucide-react";

// ---------------------------------------------------------------------------
// Tales of Tryon — Lecture Archive
// ---------------------------------------------------------------------------
// Complete archive of 31 lectures from the THM YouTube playlist.
// Source: https://www.youtube.com/playlist?list=PLhHjNKkbzAzThUExsTjh9Bc1aSGTJgzux
//
// To add a new lecture:
//   1. Upload to the Tryon History Museum YouTube channel
//   2. Add it to the Tales of Tryon playlist
//   3. Add a new object to the `lectures` array below (newest first)
//   4. Commit + push; Vercel rebuilds automatically
// ---------------------------------------------------------------------------

const THEMES = {
  EASTSIDE: { label: "Eastside & African American History" },
  ARCHITECTURE: { label: "Architecture & Design" },
  EQUESTRIAN: { label: "Equestrian Heritage" },
  LITERARY: { label: "Literary & Arts" },
  VOICES: { label: "Tryon Voices" },
  FOUNDING: { label: "Founding & Early Tryon" },
};

const lectures = [
  {
    slug: "garden-club-visionaries-joy-soderquist",
    title: "Nearly 100 Years of Tryon Garden Club Visionaries",
    speaker: "Joy Soderquist, Tryon Garden Club Historian",
    date: "September 2026",
    year: 2026,
    themes: ["FOUNDING", "VOICES"],
    description:
      "Joy Soderquist, the Tryon Garden Club's historian, honors the people who created and sustained the club from its early-1920s founding through its 1928 incorporation — recorded at the club's 98th anniversary celebration at FENCE.",
    youtubeId: "OYUgZs15--E",
    featured: true,
  },
  {
    slug: "tryon-cemetery-oral-history",
    title: "Tryon Cemetery Oral History",
    subtitle: "Recorded at the Lanier Library",
    speaker: "Ambrose Mills, Francis McCain, Jerry Soderquist & Alan Peoples; moderated by Joe McConnell",
    date: "June 10, 2026",
    year: 2026,
    themes: ["VOICES"],
    description:
      "Four longtime residents, moderated by Joe McConnell, share the history and current status of the Tryon Cemetery on Markham Road — its stories, its keepers, and its place in the town's memory.",
    youtubeId: "HSSPmvGA3nA",
  },
  {
    slug: "vines-wines-history-sofia-lilly",
    title: "Vines, Wines, & History",
    speaker: "Sofia Lilly, Overmountain Vineyards",
    date: "April 23, 2026",
    year: 2026,
    themes: ["FOUNDING", "VOICES"],
    description:
      "Sofia Lilly of Overmountain Vineyards revives one of the quieter chapters of Tryon's past — the vineyards, the growers, and the grapes that shaped these foothills long before the horses arrived.",
    youtubeId: "6VREn1Cs9aM",
  },
  {
    slug: "dr-mc-palmer-country-doctor",
    title: "Dr. M.C. Palmer",
    subtitle: "A Country Doctor's Practice and Vision",
    speaker: "Strat and Ellen Douglas",
    date: "November 20, 2025",
    year: 2025,
    themes: ["VOICES"],
    description:
      "Strat and Ellen Douglas share their memories of Dr. M.C. Palmer — a country doctor whose practice, vision, and presence shaped Tryon across a long career of service.",
    youtubeId: "jesJ4vqNmDA",
  },
  {
    slug: "emma-payne-erskine-andy-haynes",
    title: "Emma Payne Erskine and Her Legacy",
    speaker: "Andy Haynes",
    date: "September 11, 2025",
    year: 2025,
    themes: ["LITERARY"],
    description:
      "Andy Haynes presents the life of Emma Payne Erskine — writer, painter, civic leader, and cultural force who helped shape Tryon's identity as a center of art, literature, and community life.",
    youtubeId: "9e4mGW2ne0g",
  },
  {
    slug: "riding-hunt-club-centennial",
    title: "The Tryon Riding & Hunt Club Centennial",
    speaker: "Joanne Gibbs and Gerald Pack",
    date: "June 26, 2025",
    year: 2025,
    themes: ["EQUESTRIAN"],
    description:
      "A look back at one hundred years of the Tryon Riding & Hunt Club — from Carter Brown's founding vision in 1925 through Morris the Horse, Harmon Field, the Block House Steeplechase, and the community life that has gathered around horses in this town for a century.",
    youtubeId: "lw1Ih5D9eno",
  },
  {
    slug: "flynn-brady-architectural-visionaries",
    title: "Flynn and Brady: Architectural Visionaries",
    speaker: "Tales of Tryon",
    date: "March 20, 2025",
    year: 2025,
    themes: ["ARCHITECTURE"],
    description:
      "The stories behind Ligon Flynn and Holland Brady, Jr. — the architects whose Mid-Century Modern work left an indelible mark on Tryon and on North Carolina's architectural record.",
    youtubeId: "SkuvvFsDj1U",
  },
  {
    slug: "jenny-purtill-lanier-library",
    title: "The History of the Lanier Library",
    speaker: "Jenny Purtill",
    date: "March 4, 2025",
    year: 2025,
    themes: ["LITERARY", "FOUNDING"],
    description:
      "Jenny Purtill traces the story of the Lanier Library — one of the South's oldest private subscription libraries, founded in Tryon by a circle of readers and named for the Georgia poet who loved these mountains.",
    youtubeId: "HhRxF4q0OTc",
  },
  {
    slug: "warren-carson-eastside-personalities",
    title: "Eastside Personalities",
    subtitle: "Entrepreneurs, Educators, and Everyday People",
    speaker: "Dr. Warren J. Carson",
    date: "June 13, 2024",
    year: 2024,
    themes: ["EASTSIDE", "VOICES"],
    description:
      "Dr. Warren J. Carson — Professor Emeritus of English and African American Studies at USC Upstate, lifelong Tryon resident, and President of the Roseland Community Center — turns his attention to the personalities who built and sustained life on Tryon's Eastside. Delivered at Roseland, the community center at the heart of the neighborhood he has spent his life serving.",
    youtubeId: "FNpZKIz6RNY",
  },
  {
    slug: "vining-family-tryon-daily-bulletin",
    title: "That Remarkable Couple: Gladys and Seth Vining",
    subtitle: "Founders of the World's Smallest Daily Newspaper",
    speaker:
      "Panel: John Vining, Jim Vining, Hub Arledge, Garland Goodwin · Moderated by Michael McCue",
    date: "February 29, 2024",
    year: 2024,
    themes: ["LITERARY", "VOICES"],
    description:
      "A conversation among grandsons, friends, and students of the Vining family on the founding of the Tryon Daily Bulletin — the tabloid-sized paper that has published every afternoon since 1928 and claims the title of the world's smallest daily.",
    youtubeId: "9OvgKq0cnZ0",
  },
  {
    slug: "bruce-johnson-toymakers-wood-carvers",
    title: "Tryon Toymakers & Wood Carvers",
    speaker: "Bruce Johnson",
    date: "October 26, 2023",
    year: 2023,
    themes: ["LITERARY"],
    description:
      "Bruce Johnson, author of Biltmore Industries and the Tryon Toy-Makers and Wood-Carvers, traces the lives and craft of Eleanor Vance and Charlotte Yale — the women whose Tryon workshop became a node in the broader Appalachian handicraft movement.",
    youtubeId: "Q7gVryrKvx0",
  },
  {
    slug: "dean-trakas-architects-act-3",
    title: "Tryon Architects & Architecture, Act 3",
    speaker: "Dean Trakas",
    date: "August 29, 2023",
    year: 2023,
    themes: ["ARCHITECTURE"],
    description:
      "The third installment of Dean Trakas's ongoing survey of the architects and buildings that gave Tryon its distinctive look and feel.",
    youtubeId: "_sXgPx4LPNw",
  },
  {
    slug: "dean-trakas-take-2",
    title: "Tryon Architects & Architecture, Part 3 (Take 2)",
    speaker: "Dean Trakas",
    date: "August 29, 2023",
    year: 2023,
    themes: ["ARCHITECTURE"],
    description:
      "A second recording of Dean Trakas's third-act lecture on Tryon architecture, captured in longer form with additional material and audience discussion.",
    youtubeId: "OK1O3AG3iDY",
  },
  {
    slug: "warren-carson-walk-on-the-eastside",
    title: "Walk on the East Side",
    speaker: "Dr. Warren J. Carson",
    date: "June 15, 2023",
    year: 2023,
    themes: ["EASTSIDE"],
    description:
      "A tour — in memory and in place — through the Eastside neighborhood that shaped Dr. Carson and generations of Tryon's African American community. Delivered at the Roseland Community Center.",
    youtubeId: "JDEkPS3Ilpk",
  },
  {
    slug: "reconstruction-ragged-edge",
    title: "Reconstruction's Ragged Edge",
    speaker: "Steven Nash · with Michael McCue",
    date: "February 22, 2023",
    year: 2023,
    themes: ["FOUNDING", "EASTSIDE"],
    description:
      "Historian Steven Nash examines the contested, uneven Reconstruction era in western North Carolina, followed by Michael McCue's commentary on its local legacy in Polk County.",
    youtubeId: "QYQiJYydeFk",
  },
  {
    slug: "dean-trakas-architects-part-2",
    title: "Tryon Architects & Architecture, Part Two",
    speaker: "Dean Trakas",
    date: "November 16, 2022",
    year: 2022,
    themes: ["ARCHITECTURE"],
    description:
      "Dean Trakas continues his survey of Tryon's defining buildings and the architects who drew them — the second in a three-part series that is itself an education in how a small town accumulated an outsized architectural record.",
    youtubeId: "cbTdAHKRtC8",
  },
  {
    slug: "milton-ready-william-tryon",
    title: "Governor William Tryon and the Town That Bears His Name",
    speaker: "Dr. Milton Ready",
    date: "August 25, 2022",
    year: 2022,
    themes: ["FOUNDING"],
    description:
      "Dr. Milton Ready, author and Emeritus Professor of History at UNC Asheville, traces the colonial governor's influence on the frontier settlement that would become Tryon — and the first settlers who arrived here.",
    youtubeId: "vpcDQjcpn4U",
  },
  {
    slug: "boyhood-memories-1950s-tryon",
    title: "Boyhood Memories of 1950s Tryon",
    speaker: "Hub Arledge and Bill McCall",
    date: "June 30, 2022",
    year: 2022,
    themes: ["VOICES"],
    description:
      "Two longtime Tryon residents recall the town as they knew it as boys — the shops, the streets, the characters, and the rhythms of a small town in mid-century.",
    youtubeId: "7W3xA3V6Zsk",
  },
  {
    slug: "tryons-equestrian-heritage",
    title: "Tryon's Equestrian Heritage",
    speaker: "Gerald Pack and Libbie Johnson",
    date: "March 31, 2022",
    year: 2022,
    themes: ["EQUESTRIAN"],
    description:
      "From the Tryon Riding and Hunt Club to the Block House Steeplechase, Gerald Pack and Libbie Johnson trace a century of horse culture in the Carolina foothills.",
    youtubeId: "GsCu5QONj9E",
  },
  {
    slug: "garland-goodwin-remembers",
    title: "Garland Goodwin Remembers",
    speaker: "Garland Goodwin",
    date: "November 18, 2021",
    year: 2021,
    themes: ["VOICES"],
    description:
      "Garland Goodwin, a Tryon native, shares personal memories of three towering local figures: Seth Vining Sr., founder of the Tryon Daily Bulletin and the Polk County Historical Association; Clement Stevens, Mayor of Tryon in the 1940s; and Muriel Mazzanovich, Nina Simone's piano teacher.",
    youtubeId: "oCQC7TvKv2U",
  },
  {
    slug: "white-oak-mountain",
    title: "White Oak Mountain",
    speaker: "Susan Story Speight",
    date: "October 21, 2021",
    year: 2021,
    themes: ["LITERARY", "FOUNDING"],
    description:
      "Local author and historian Susan Story Speight discusses her book White Oak Mountain and the landscape, people, and stories it gathers.",
    youtubeId: "NrG7BBqXmRA",
  },
  {
    slug: "dean-trakas-architects-part-1",
    title: "Tryon Architects & Architecture, Part 1",
    speaker: "Dean Trakas",
    date: "August 19, 2021",
    year: 2021,
    themes: ["ARCHITECTURE"],
    description:
      "The opening lecture of Dean Trakas's three-part survey of Tryon architecture — a study of the builders, designers, and patrons who gave the town its form.",
    youtubeId: "ORHvNb55EJk",
  },
  {
    slug: "ghost-walks-trinah-falgout",
    title: "Ghost Walks",
    speaker: "Trinah Falgout",
    date: "July 15, 2021",
    year: 2021,
    themes: ["VOICES"],
    description:
      "Trinah Falgout leads an evening of Tryon's lingering stories — the unsolved, the unexplained, and the remembered. Part local history, part oral tradition.",
    youtubeId: "bY356gbg7Ho",
  },
  {
    slug: "tryon-theater-murder-mystery",
    title: "The Tryon Theater Murder Mystery",
    speaker: "Alan Leonard",
    date: "September 18, 2019",
    year: 2019,
    themes: ["VOICES"],
    description:
      "Alan Leonard takes an audience through one of Tryon's strangest episodes — a murder mystery centered on the Tryon Theater.",
    youtubeId: "lu5UTIxY8l0",
  },
  {
    slug: "history-of-tryon-panel-part-1",
    title: "The History of Tryon — Part 1",
    subtitle: "Pre-History to the Civil War",
    speaker: "History of Tryon Panel",
    date: "August 30, 2019",
    year: 2019,
    themes: ["FOUNDING"],
    description:
      "The first of a two-part panel discussion covering Tryon's earliest history — from Cherokee habitation of the Xuala region through colonial settlement, the Revolutionary era, and the Civil War.",
    youtubeId: "e1WMoUydhE4",
  },
  {
    slug: "history-of-tryon-panel-part-2",
    title: "The History of Tryon — Part 2",
    subtitle: "Civil War to Nina Simone",
    speaker: "History of Tryon Panel",
    date: "August 30, 2019",
    year: 2019,
    themes: ["FOUNDING", "LITERARY"],
    description:
      "The second part of the panel — covering Reconstruction, the railroad era, Tryon's emergence as an artists' colony, and the early life of Nina Simone, who was born here in 1933.",
    youtubeId: "CkEXcycvf4Y",
  },
  {
    slug: "amber-keeran-lanier-library",
    title: "The Lanier Library",
    speaker: "Amber Keeran",
    date: "August 21, 2019",
    year: 2019,
    themes: ["LITERARY", "FOUNDING"],
    description:
      "Amber Keeran presents the history of the Lanier Library — the subscription library that has served Tryon readers since the late nineteenth century.",
    youtubeId: "pO3yzo7N4lc",
  },
  {
    slug: "fitzgerald-bruce-johnson-ambrose-mills",
    title: "F. Scott Fitzgerald in Tryon",
    speaker: "Bruce Johnson and Ambrose Mills",
    date: "June 19, 2019",
    year: 2019,
    themes: ["LITERARY"],
    description:
      "Bruce Johnson and Ambrose Mills on F. Scott Fitzgerald's time in Tryon — the years when the Great Gatsby author came to the Carolina foothills seeking quiet, recovery, and the air of a small town.",
    youtubeId: "0-zSHBkPR2Q",
  },
  {
    slug: "jamie-carpenter",
    title: "Tales of Tryon with Jamie Carpenter",
    speaker: "Jamie Carpenter",
    date: "May 15, 2019",
    year: 2019,
    themes: ["VOICES"],
    description:
      "Jamie Carpenter at the Tryon History Museum — an evening of Tryon stories from a voice deeply familiar with the town's people and places.",
    youtubeId: "gEeO7ccrJqc",
  },
  {
    slug: "robert-lange-beginnings-of-tryon",
    title: "The Beginnings of Tryon",
    speaker: "Robert Lange",
    date: "April 17, 2019",
    year: 2019,
    themes: ["FOUNDING"],
    description:
      "Robert Lange on the earliest years of Tryon — from the Cherokee presence and the arrival of settlers through the founding of the town in 1885 and the railroad's transformative arrival.",
    youtubeId: "KL9vc53fwW0",
  },
  {
    slug: "harthorne-wingo-honored",
    title: "Harthorne Wingo Honored at the Tryon History Museum",
    subtitle: "A Special Event",
    speaker: "Harthorne Wingo",
    date: "February 14, 2019",
    year: 2019,
    themes: ["EASTSIDE", "VOICES"],
    description:
      "A special event honoring Harthorne Wingo — Tryon native, Polk County High School standout, and former New York Knicks forward who won an NBA championship in 1973. Included in the Tales of Tryon archive as a community tribute.",
    youtubeId: "vuINqMaON3I",
  },
  {
    slug: "tank-waters-asst-fire-chief",
    title: "Reflections from the Firehouse",
    speaker: '"Tank" Waters, Assistant Fire Chief',
    date: "November 8, 2018",
    year: 2018,
    themes: ["VOICES"],
    description:
      "Assistant Fire Chief \"Tank\" Waters shares decades of service, story, and first-hand observation of the Tryon community from one of its most essential institutions.",
    youtubeId: "4Y5A4p5fd0c",
  },
  {
    slug: "cliff-marr-board-of-elections",
    title: "Reflections from the Board of Elections",
    speaker: "Cliff Marr",
    date: "October 11, 2018",
    year: 2018,
    themes: ["VOICES"],
    description:
      "Cliff Marr of the Polk County Board of Elections shares the view from one of the town's most essential civic offices.",
    youtubeId: "ZLEw6UJn9Vo",
  },
  {
    slug: "gerald-pack-tales-2018",
    title: "Tales of Tryon with Gerald Pack",
    speaker: "Gerald Pack",
    date: "September 13, 2018",
    year: 2018,
    themes: ["VOICES"],
    description:
      "Gerald Pack, whose name recurs across this archive, shares his own stories and reflections on Tryon — recorded in 2018 at the Tryon History Museum.",
    youtubeId: "yI2LEnWsJpA",
  },
];

// ---------------------------------------------------------------------------

function ThemeEyebrow({ themeKey }) {
  const theme = THEMES[themeKey];
  if (!theme) return null;
  return <>{theme.label}</>;
}

function LectureCard({ lecture, onOpen }) {
  const thumb = `https://img.youtube.com/vi/${lecture.youtubeId}/hqdefault.jpg`;
  return (
    <article
      className="group flex cursor-pointer flex-col"
      onClick={() => onOpen(lecture)}
    >
      <div className="relative aspect-[16/10] overflow-hidden border border-brand-ink/10 bg-brand-parchment">
        <img
          src={thumb}
          alt=""
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />
        <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-cream/95 shadow-xl">
            <Play
              className="h-6 w-6 text-brand-ink"
              fill="currentColor"
              strokeWidth={0}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col pb-6 pt-5">
        <p className="m-0 mb-2 font-brand-secondary text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-heritage">
          {lecture.date} &middot;{" "}
          {lecture.themes.map((t, i) => (
            <React.Fragment key={t}>
              {i > 0 && " · "}
              <ThemeEyebrow themeKey={t} />
            </React.Fragment>
          ))}
        </p>
        <h3 className="m-0 mb-1 font-brand-display text-2xl font-normal leading-[1.2] text-brand-ink transition-colors group-hover:text-brand-heritage">
          {lecture.title}
        </h3>
        {lecture.subtitle && (
          <p className="m-0 mb-2 font-display text-lg italic leading-snug text-brand-ink/70">
            {lecture.subtitle}
          </p>
        )}
        <p className="m-0 mb-3 font-brand-body text-[13px] uppercase tracking-[0.08em] text-brand-ink/55">
          {lecture.speaker}
        </p>
        <p className="m-0 line-clamp-3 flex-1 font-brand-body text-[15px] leading-[1.7] text-brand-ink/65">
          {lecture.description}
        </p>
      </div>
    </article>
  );
}

function LectureModal({ lecture, onClose }) {
  useEffect(() => {
    if (!lecture) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lecture, onClose]);

  if (!lecture) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={lecture.title}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-5xl overflow-y-auto bg-brand-cream shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow-md transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-heritage"
          aria-label="Close"
        >
          <X className="h-5 w-5 text-brand-ink" />
        </button>

        <div className="aspect-video bg-black">
          <iframe
            src={`https://www.youtube.com/embed/${lecture.youtubeId}`}
            title={lecture.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full"
          />
        </div>

        <div className="px-8 py-8 md:px-12 md:py-10">
          <p className="m-0 mb-3 font-brand-secondary text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-heritage">
            {lecture.date} &middot;{" "}
            {lecture.themes.map((t, i) => (
              <React.Fragment key={t}>
                {i > 0 && " · "}
                <ThemeEyebrow themeKey={t} />
              </React.Fragment>
            ))}
          </p>
          <h2 className="m-0 mb-2 font-brand-display text-3xl font-normal leading-tight text-brand-ink md:text-4xl">
            {lecture.title}
          </h2>
          {lecture.subtitle && (
            <p className="m-0 mb-4 font-display text-xl italic text-brand-ink/70">
              {lecture.subtitle}
            </p>
          )}
          <p className="m-0 mb-6 font-brand-body text-sm uppercase tracking-[0.08em] text-brand-ink/60">
            {lecture.speaker}
          </p>
          <div className="mb-6 h-px w-16 bg-tryon-gold/70" />
          <p className="m-0 font-brand-body text-base leading-[1.8] text-brand-ink/80">
            {lecture.description}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function TalesOfTryonSection() {
  const [activeTheme, setActiveTheme] = useState("ALL");
  const [selectedLecture, setSelectedLecture] = useState(null);

  const filtered = useMemo(() => {
    if (activeTheme === "ALL") return lectures;
    return lectures.filter((l) => l.themes.includes(activeTheme));
  }, [activeTheme]);

  const featured = lectures.find((l) => l.featured);
  const themeCounts = useMemo(() => {
    const counts = { ALL: lectures.length };
    Object.keys(THEMES).forEach((k) => {
      counts[k] = lectures.filter((l) => l.themes.includes(k)).length;
    });
    return counts;
  }, []);

  const earliestYear = Math.min(...lectures.map((l) => l.year));
  const latestYear = Math.max(...lectures.map((l) => l.year));

  return (
    <div className="min-h-screen bg-brand-cream">
      {/* Hero */}
      <section className="bg-brand-cream pt-36 pb-14 md:pt-44 md:pb-16">
        <div className="mx-auto w-full max-w-[1200px] px-5 md:px-8">
          <p className="m-0 mb-4 font-brand-secondary text-[11px] font-semibold uppercase tracking-[0.28em] text-brand-heritage">
            Tryon History Museum
          </p>
          <h1 className="m-0 font-brand-display text-[clamp(38px,5.5vw,60px)] font-normal leading-[1.1] text-brand-ink">
            Tales of Tryon
          </h1>
          <p className="m-0 mt-4 font-brand-display text-[clamp(19px,2.2vw,25px)] italic leading-[1.35] text-brand-heritage">
            An archive of the Museum&rsquo;s lecture series
          </p>
          <p className="m-0 mt-6 max-w-[620px] font-brand-body text-base leading-[1.75] text-brand-ink/75">
            A growing archive of conversations with historians, residents, and
            scholars — recorded in Tryon, drawn from memory and research, and
            preserved here for anyone who wants to listen.
          </p>
          <p className="m-0 mt-8 flex items-center gap-2 font-brand-body text-[13px] uppercase tracking-[0.12em] text-brand-ink/50">
            <Film className="h-4 w-4" />
            {lectures.length} lectures &middot; {earliestYear}&ndash;{latestYear}
          </p>
        </div>
      </section>

      {/* Featured */}
      {featured && (
        <section className="bg-brand-cream pb-16 md:pb-24">
          <div className="mx-auto w-full max-w-[1200px] px-5 md:px-8">
            <p className="m-0 mb-6 font-brand-secondary text-[11px] font-semibold uppercase tracking-[0.28em] text-brand-heritage">
              Most Recent
            </p>
            <div className="grid gap-8 md:grid-cols-5 md:gap-12">
              <div
                className="group relative aspect-[16/10] cursor-pointer overflow-hidden border border-brand-ink/10 bg-brand-parchment md:col-span-3"
                onClick={() => setSelectedLecture(featured)}
              >
                <img
                  src={`https://img.youtube.com/vi/${featured.youtubeId}/maxresdefault.jpg`}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                <div className="absolute inset-0 flex items-center justify-center opacity-80 transition-opacity group-hover:opacity-100">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-cream/95 shadow-2xl">
                    <Play
                      className="ml-1 h-7 w-7 text-brand-ink"
                      fill="currentColor"
                      strokeWidth={0}
                    />
                  </div>
                </div>
              </div>
              <div className="flex flex-col justify-center md:col-span-2">
                <p className="m-0 mb-3 font-brand-secondary text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-heritage">
                  {featured.date} &middot;{" "}
                  {featured.themes.map((t, i) => (
                    <React.Fragment key={t}>
                      {i > 0 && " · "}
                      <ThemeEyebrow themeKey={t} />
                    </React.Fragment>
                  ))}
                </p>
                <h2 className="m-0 mb-4 font-brand-display text-3xl font-normal leading-tight text-brand-ink md:text-4xl">
                  {featured.title}
                </h2>
                <p className="m-0 mb-5 font-brand-body text-[13px] uppercase tracking-[0.08em] text-brand-ink/55">
                  {featured.speaker}
                </p>
                <p className="m-0 mb-7 font-brand-body text-[15px] leading-[1.75] text-brand-ink/70">
                  {featured.description}
                </p>
                <button
                  onClick={() => setSelectedLecture(featured)}
                  className="inline-flex cursor-pointer items-center gap-2 self-start border-none border-b border-brand-heritage bg-transparent p-0 pb-1 font-brand-secondary text-[13px] font-semibold uppercase tracking-[0.12em] text-brand-heritage transition-colors hover:border-brand-ink hover:text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-heritage"
                >
                  Watch lecture <ArrowUpRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <section className="sticky top-0 z-30 border-y border-brand-ink/10 bg-brand-cream/95 backdrop-blur-sm">
        <div className="mx-auto w-full max-w-[1200px] overflow-x-auto px-5 py-4 md:px-8">
          <div className="flex min-w-max items-center gap-2 md:gap-4">
            <span className="mr-2 font-brand-body text-[12px] font-semibold uppercase tracking-[0.14em] text-brand-ink/45">
              Browse by
            </span>
            <FilterButton
              label="All"
              count={themeCounts.ALL}
              active={activeTheme === "ALL"}
              onClick={() => setActiveTheme("ALL")}
            />
            {Object.entries(THEMES).map(([key, theme]) => (
              <FilterButton
                key={key}
                label={theme.label}
                count={themeCounts[key]}
                active={activeTheme === key}
                onClick={() => setActiveTheme(key)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Grid */}
      <section className="bg-brand-cream py-16 md:py-24">
        <div className="mx-auto w-full max-w-[1200px] px-5 md:px-8">
          <div className="grid gap-10 md:grid-cols-2 md:gap-12 lg:grid-cols-3">
            {filtered.map((lecture) => (
              <LectureCard
                key={lecture.slug}
                lecture={lecture}
                onOpen={setSelectedLecture}
              />
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="py-20 text-center">
              <p className="m-0 font-brand-body text-[15px] text-brand-ink/50">
                No lectures in this category yet.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Sponsor */}
      <section className="bg-brand-parchment py-14 md:py-16">
        <div className="mx-auto w-full max-w-[1200px] px-5 text-center md:px-8">
          <p className="m-0 mb-4 font-brand-secondary text-[11px] font-semibold uppercase tracking-[0.28em] text-brand-heritage">
            Tales of Tryon is made possible by
          </p>
          <p className="m-0 font-brand-display text-2xl font-normal text-brand-ink md:text-3xl">
            The Polk County Community Foundation
          </p>
        </div>
      </section>

      <LectureModal
        lecture={selectedLecture}
        onClose={() => setSelectedLecture(null)}
      />
    </div>
  );
}

function FilterButton({ label, count, active, onClick }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`cursor-pointer whitespace-nowrap px-3 py-1.5 font-brand-body text-[12px] font-semibold uppercase tracking-[0.12em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-heritage ${
        active
          ? "border-b-2 border-brand-heritage text-brand-heritage"
          : "border-b-2 border-transparent text-brand-ink/45 hover:text-brand-ink"
      }`}
    >
      {label}
      <span className="ml-1.5 text-[10px] font-normal text-brand-ink/40">
        {count}
      </span>
    </button>
  );
}
