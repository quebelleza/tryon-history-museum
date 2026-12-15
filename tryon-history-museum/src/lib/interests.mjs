export const interests = {
  news: "Museum News & Updates",
  events: "Events & Programs",
  history: "Stories from Tryon’s Past",
  volunteer: "Volunteer Opportunities",
  giving: "Membership & Giving",
  shop: "Museum Gift Shop",
};
export const keys = Object.keys(interests);
export function validTopics(list) {
  return (
    Array.isArray(list) &&
    list.length > 0 &&
    list.length <= keys.length &&
    new Set(list).size === list.length &&
    list.every((k) => keys.includes(k))
  );
}
