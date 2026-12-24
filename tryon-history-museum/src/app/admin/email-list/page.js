import AdminEmailListSection from "@/components/AdminEmailListSection";

export const metadata = {
  title: "Email List | Tryon History Museum Admin",
};

export default function AdminEmailListPage({ searchParams = {} }) {
  // Pass the initial URL filters from the server so the page shell can render
  // immediately instead of waiting for a client-side Suspense bailout.
  const initialFilters = Object.fromEntries(
    ["search", "source", "status", "topics"].map((key) => [
      key,
      typeof searchParams[key] === "string"
        ? searchParams[key]
        : Array.isArray(searchParams[key])
          ? searchParams[key][0] || ""
          : "",
    ]),
  );

  return <AdminEmailListSection initialFilters={initialFilters} />;
}
