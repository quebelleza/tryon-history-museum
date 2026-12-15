import NewsletterAction from "@/components/NewsletterAction";
export const metadata = {
  title: "Email preferences | Tryon History Museum",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Page() {
  return <NewsletterAction action="preferences" />;
}
