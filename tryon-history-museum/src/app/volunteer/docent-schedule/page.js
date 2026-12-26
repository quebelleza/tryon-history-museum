import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { BreadcrumbJsonLd } from "@/components/JsonLd";

const BOOKING_URL =
  "https://calendar.google.com/calendar/appointments/schedules/AcZssZ1aFExOuK25M7c2TmpEsV8dDugjnni-qLClYv8zgSbNjKH42UK9BU2QtWHSOJPxXztCGvVZ81VU";

export const metadata = {
  title: "Schedule a Docent Shift | Tryon History Museum",
  description: "Choose and book an available docent shift at the Tryon History Museum.",
};

export default function DocentSchedulePage() {
  return (
    <main id="main-content" className="min-h-screen" style={{ background: "#FAF7F4" }}>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://www.tryonhistorymuseum.org" },
          { name: "Volunteer", url: "https://www.tryonhistorymuseum.org/volunteer" },
          { name: "Docent shifts", url: "https://www.tryonhistorymuseum.org/volunteer/docent-schedule" },
        ]}
      />
      <Nav />
      <section
        className="pt-40 pb-12 md:pt-48 md:pb-16"
        style={{ background: "linear-gradient(160deg, #1A1311 0%, #8B1A1A 55%, #7B2D26 100%)" }}
      >
        <div className="max-w-[1100px] mx-auto px-5 md:px-8">
          <p className="font-body text-[11px] uppercase mb-4" style={{ letterSpacing: "0.3em", color: "#C4A35A" }}>
            Volunteer with us
          </p>
          <h1 className="font-display text-4xl md:text-6xl font-light leading-[1.1] mb-6" style={{ color: "#FAF8F5" }}>
            Schedule a docent shift
          </h1>
          <p className="font-body text-base md:text-lg leading-relaxed max-w-[650px] m-0" style={{ color: "rgba(250,248,245,0.82)" }}>
            Pick a date that works for you and reserve your place at the museum. We look forward to seeing you on Maple Street.
          </p>
        </div>
      </section>

      <section className="py-12 md:py-20">
        <div className="max-w-[1100px] mx-auto px-5 md:px-8">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-7">
            <div>
              <h2 className="font-display text-3xl md:text-4xl font-light mb-3" style={{ color: "#1A1311" }}>
                Choose your shift
              </h2>
              <p className="font-body text-[15px] leading-relaxed m-0 max-w-[680px]" style={{ color: "rgba(26,19,17,0.7)" }}>
                Select an available date and time below, then finish the booking in Google Calendar. You&apos;ll receive a confirmation by email.
              </p>
            </div>
            <a
              href={BOOKING_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-body text-[14px] font-semibold no-underline hover:underline shrink-0"
              style={{ color: "#7B2D26" }}
            >
              Open booking calendar ↗
            </a>
          </div>
          <div className="p-2 md:p-4" style={{ background: "#FFFDF9", border: "1px solid rgba(123,45,38,0.12)" }}>
            <iframe
              title="THM Docent Shift booking calendar"
              src={`${BOOKING_URL}?gv=true`}
              className="block w-full h-[720px] md:h-[800px]"
              style={{ border: 0 }}
              loading="lazy"
            />
          </div>
          <p className="font-body text-[14px] leading-relaxed mt-6" style={{ color: "rgba(26,19,17,0.68)" }}>
            New to volunteering? <a href="/volunteer#volunteer-interest-form" className="font-semibold underline" style={{ color: "#7B2D26" }}>Tell us about yourself first.</a>
          </p>
        </div>
      </section>
      <Footer />
    </main>
  );
}
