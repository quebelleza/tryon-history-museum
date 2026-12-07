/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.squarespace-cdn.com",
      },
    ],
  },
  async redirects() {
    return [
      // ─── Former site URLs (pre-Next.js site) → current pages ───
      // Exact matches for people who have dedicated pages
      {
        source: "/notablepeople/carter-brown",
        destination: "/history-bits/carter-brown",
        permanent: true,
      },
      {
        source: "/notablepeople/braun",
        destination: "/history-bits/lilian-jackson-braun",
        permanent: true,
      },
      // Indexable category pages → their modern equivalents
      { source: "/historybits", destination: "/history-bits", permanent: true },
      { source: "/upcoming-events", destination: "/events", permanent: true },
      { source: "/exhibits-overview", destination: "/exhibits", permanent: true },
      { source: "/exhibit", destination: "/exhibits", permanent: true },
      { source: "/board-of-directors", destination: "/board", permanent: true },
      { source: "/contact-us", destination: "/contact", permanent: true },
      { source: "/home", destination: "/", permanent: true },
      { source: "/news", destination: "/history-bits", permanent: true },
      { source: "/blog", destination: "/history-bits", permanent: true },
      // Visit-related pages
      { source: "/plan-your-visit", destination: "/visit", permanent: true },
      { source: "/plan-your-visit-1", destination: "/visit", permanent: true },
      { source: "/hoursandadmission", destination: "/visit", permanent: true },
      { source: "/visit-us", destination: "/visit", permanent: true },
      { source: "/visitor-center", destination: "/visit", permanent: true },
      // About pages
      { source: "/about-1", destination: "/about/our-story", permanent: true },
      { source: "/about-us", destination: "/about/our-story", permanent: true },
      { source: "/our-story", destination: "/about/our-story", permanent: true },
      { source: "/museum", destination: "/about/our-story", permanent: true },
      // Support / shop
      { source: "/support-us", destination: "/donate", permanent: true },
      { source: "/sponsors", destination: "/donate", permanent: true },
      { source: "/shop", destination: "/gift-shop", permanent: true },
      { source: "/store", destination: "/gift-shop", permanent: true },
      { source: "/partners-1", destination: "/contact", permanent: true },
      { source: "/newsletter", destination: "/#newsletter", permanent: true },
      { source: "/golf-tournament-2022", destination: "/events", permanent: true },
      // Legacy content collections → exhibits (those subjects live there now)
      { source: "/nina-simone", destination: "/exhibits", permanent: true },
      { source: "/william-gillette", destination: "/exhibits", permanent: true },
      { source: "/important-people", destination: "/exhibits", permanent: true },
      { source: "/important-places", destination: "/exhibits", permanent: true },
      { source: "/photo-gallery", destination: "/exhibits", permanent: true },
      { source: "/notablepeople", destination: "/exhibits", permanent: true },
      { source: "/notablepeople/:slug", destination: "/exhibits", permanent: true },
      { source: "/historic-places", destination: "/exhibits", permanent: true },
      { source: "/historic-places/:slug", destination: "/exhibits", permanent: true },
      {
        source: "/cultural-history/the-tryon-daily-bulletin",
        destination: "/history-bits",
        permanent: true,
      },
      { source: "/cultural-history", destination: "/exhibits", permanent: true },
      { source: "/cultural-history/:slug", destination: "/exhibits", permanent: true },
    ];
  },
};

module.exports = nextConfig;
