import { getAllExhibits } from "@/sanity/lib/exhibits";
import { getAllEvents } from "@/sanity/lib/events";

const BASE_URL = "https://www.tryonhistorymuseum.org";

export default async function sitemap() {
  // Static routes
  const staticRoutes = [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${BASE_URL}/events`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/events/tales-of-tryon-jamie-laval`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/exhibits`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/board`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/contact`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/donate`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/volunteer/docent-schedule`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/gift-shop`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  // Dynamic exhibit routes
  let exhibitRoutes = [];
  try {
    const exhibits = await getAllExhibits();
    exhibitRoutes = (exhibits || [])
      .filter((e) => e.slug?.current)
      .map((exhibit) => ({
        url: `${BASE_URL}/exhibits/${exhibit.slug.current}`,
        lastModified: exhibit._updatedAt ? new Date(exhibit._updatedAt) : new Date(),
        changeFrequency: "monthly",
        priority: 0.7,
      }));
  } catch (e) {
    // Silently skip if Sanity is unavailable
  }

  // Dynamic event routes
  let eventRoutes = [];
  try {
    const events = await getAllEvents();
    eventRoutes = (events || [])
      .filter((e) => e.slug?.current)
      .map((event) => ({
        url: `${BASE_URL}/events/${event.slug.current}`,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.6,
      }));
  } catch (e) {
    // Silently skip if Sanity is unavailable
  }

  return [...staticRoutes, ...exhibitRoutes, ...eventRoutes];
}
