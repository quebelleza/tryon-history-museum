import {
  Cormorant_Garamond,
  DM_Sans,
  Inter,
  Montserrat,
  Playfair_Display,
  Source_Sans_3,
  Source_Serif_4,
} from "next/font/google";

// Host the brand and legacy typefaces with Next.js. This removes the
// render-blocking Google Fonts CSS imports from every page.
//
// Typography system:
//   Playfair Display — primary headings / display typography
//   Syntax           — secondary sans (labels, nav, identity text)
//   Montserrat       — body text / reading content
//
// Syntax is a commercial family and no licensed webfont files exist in
// this project yet (verified: no .woff/.woff2/.otf/.ttf outside
// node_modules and build output). Once licensed files are supplied,
// add a next/font/local definition here with `variable: "--font-syntax"`
// and the `font-brand-secondary` Tailwind family will pick it up
// automatically — no token changes needed.

export const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-brand-display",
  display: "swap",
});

export const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-brand-body",
  display: "swap",
});

// Legacy public pages and the footer still use these families. Keep their
// original weights and styles, but avoid preloading them on every route.
export const cormorantGaramond = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-legacy-display",
  display: "swap",
  preload: false,
});

export const sourceSans3 = Source_Sans_3({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-legacy-body",
  display: "swap",
  preload: false,
});

// These families appear only on individual event pages.
export const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
  preload: false,
});

export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  preload: false,
});

export const sourceSerif4 = Source_Serif_4({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-source-serif",
  display: "swap",
  preload: false,
});
