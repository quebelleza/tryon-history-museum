"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  Users,
  UserPlus,
  Gem,
  HeartHandshake,
  CalendarDays,
  CalendarClock,
  Landmark,
  Mail,
  Send,
  LogOut,
  ArrowLeft,
  Menu,
  X, Lock, ChevronDown, PanelLeftClose, PanelLeftOpen, Receipt, CreditCard, FileUp,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const WARM_BLACK = "#1A1311";
const GOLD_ACCENT = "#C4A35A";
const IVORY = "#FAF7F4";
const CALENDAR_URL =
  "https://calendar.google.com/calendar/u/0?cid=aW5mb0B0cnlvbmhpc3RvcnltdXNldW0ub3Jn";

const navSections = [
  {
    label: "Dashboard",
    items: [
      { label: "Museum Overview", href: "/admin/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "People",
    items: [
      { primaryOnly:true, label: "People & Permissions", href: "/admin/people", icon: Users },
      { label: "All Members", href: "/admin/members", icon: Users },
      { label: "Add Member", href: "/admin/members/new", icon: UserPlus, adminOnly:true },
      { label: "Patron Management", href: "/admin/patrons", icon: Gem },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Volunteers", href: "/admin/volunteers", icon: HeartHandshake },
      { label: "Museum Calendar", href: CALENDAR_URL, icon: CalendarDays, external: true },
      { label: "Docent Schedule", href: "/admin/dashboard#docent-coverage", icon: CalendarClock },
    ],
  },
  {
    label: "Financial",
    items: [
      { label: "Financial Overview", href: "/admin/financial-overview", icon: Landmark },
      { label: "Treasurer’s Workspace", href: "/admin/treasurer", icon: CalendarClock, financial: true },
      { label: "Transactions", href: "/admin/finances", icon: Receipt, financial: true },
      { label: "Stripe Review", href: "/admin/stripe-review", icon: CreditCard, financial: true },
      { label: "Financial Reports", href: "/admin/report-import", icon: FileUp, financial: true },
    ],
  },
  {
    label: "Communications",
    items: [
      { label: "Email List", href: "/admin/email-list", icon: Mail },
      { label: "Email Campaigns", icon: Send, soon: true },
    ],
  },
];

export default function AdminSidebar({ role, canFinance, isPrimary }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const [hidden, setHidden] = useState(false);
  const [closed, setClosed] = useState({});
  useEffect(() => {
    try { setHidden(localStorage.getItem("thm:sidebar") === "hidden"); } catch {}
  }, []);
  function toggle() {
    setHidden(!hidden);
    try { localStorage.setItem("thm:sidebar", hidden ? "open" : "hidden"); } catch {}
  }
  useEffect(() => {
    const active = navSections.find(s => s.items.some(i => i.href === pathname));
    if (active) setClosed(prev => ({ ...prev, [active.label]: false }));
  }, [pathname]);

  // Close the mobile drawer on navigation.
  useEffect(() => setOpen(false), [pathname]);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const itemStyle = (isActive) => ({
    background: isActive ? "rgba(250,247,244,0.08)" : "transparent",
    color: isActive ? GOLD_ACCENT : "rgba(250,247,244,0.62)",
    borderLeft: `3px solid ${isActive ? GOLD_ACCENT : "transparent"}`,
  });

  const renderItem = (item) => {
    if (item.primaryOnly && !isPrimary) return null;
    const Icon = item.icon;
    const isActive =
      !item.external &&
      !item.soon &&
      !item.href.includes("#") &&
      (item.href === "/admin/members" || item.href === "/admin/dashboard"
        ? pathname === item.href
        : pathname.startsWith(item.href));

    if (item.soon) {
      return (
        <div
          key={item.label}
          className="flex items-center gap-3 px-3 py-3 rounded-md select-none"
          style={{ color: "rgba(250,247,244,0.3)", cursor: "not-allowed", borderLeft: "3px solid transparent" }}
          aria-disabled="true"
        >
          <Icon size={17} strokeWidth={1.8} />
          <span className="font-body text-[15px] font-medium flex-1">{item.label}</span>
          <span
            className="font-body text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded"
            style={{ letterSpacing: "0.06em", color: GOLD_ACCENT, background: "rgba(196,163,90,0.12)" }}
          >
            Soon
          </span>
        </div>
      );
    }

    const restricted = (item.financial && !canFinance) || (item.adminOnly && role !== "admin");
    const inner = (
      <>
        <Icon size={17} strokeWidth={1.8} />
        <span className="font-body text-[15px] font-medium flex-1">{item.label}</span>
        {(item.financial || item.adminOnly) && <Lock size={14} aria-label="Additional access required" />}
      </>
    );
    const cls =
      "flex items-center gap-3 no-underline px-3 py-3 rounded-md transition-colors duration-150 hover:bg-[rgba(250,247,244,0.06)] focus-visible:outline focus-visible:outline-2";

    if (restricted) return <div key={item.label} className={cls} style={itemStyle(false)}
      title="Additional access required" aria-disabled="true">{inner}</div>;
    return item.external ? (
      <a key={item.label} href={item.href} target="_blank" rel="noreferrer" className={cls} style={itemStyle(false)}>
        {inner}
      </a>
    ) : (
      <Link onClick={() => setOpen(false)} prefetch={item.financial ? false : undefined} key={item.label} href={item.href} className={cls} style={itemStyle(isActive)}>
        {inner}
      </Link>
    );
  };

  return (
    <>
      <div className={hidden ? "hidden lg:block w-14 shrink-0" : "hidden lg:block w-[256px] shrink-0"} />
      {hidden && <button onClick={toggle} aria-label="Show sidebar" aria-expanded={false}
        className="hidden lg:flex fixed left-0 top-0 bottom-0 w-14 pt-5 justify-center bg-[#1A1311] text-[#C4A35A]"><PanelLeftOpen /></button>}
      {/* Mobile menu toggle */}
      <button
        onClick={() => setOpen(!open)}
        className="fixed top-3 left-4 z-50 lg:hidden flex items-center justify-center w-10 h-10 rounded-md border-none cursor-pointer"
        style={{ background: WARM_BLACK, color: IVORY }}
        aria-label={open ? "Close admin menu" : "Open admin menu"}
        aria-expanded={open}
      >
        {open ? <X size={19} /> : <Menu size={19} />}
      </button>

      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          style={{ background: "rgba(26,19,17,0.45)" }}
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed top-0 left-0 h-full w-[256px] flex flex-col z-40 transition-transform duration-200 ${
          open ? "translate-x-0" : "-translate-x-full"
        } ${hidden ? "lg:hidden" : "lg:translate-x-0"}`}
        style={{ background: WARM_BLACK, borderRight: "1px solid rgba(196,163,90,0.12)" }}
      >
        {/* Back to Museum Website — always first */}
        <Link
          href="/"
          className="flex items-center gap-2.5 no-underline px-5 py-4 transition-opacity hover:opacity-80"
          style={{ background: "rgba(250,247,244,0.06)", borderBottom: "1px solid rgba(196,163,90,0.1)" }}
        >
          <ArrowLeft size={15} style={{ color: "rgba(250,247,244,0.7)" }} />
          <span className="font-body text-[13px] font-semibold" style={{ color: "rgba(250,247,244,0.7)", letterSpacing: "0.03em" }}>
            Back to Museum Website
          </span>
        </Link>

        {/* Logo area */}
        <div className="px-6 pt-5 pb-5 relative" style={{ borderBottom: "1px solid rgba(196,163,90,0.1)" }}>
          <div className="font-display text-[17px] font-semibold uppercase tracking-wider" style={{ color: GOLD_ACCENT }}>
            Museum Admin
            <button onClick={toggle} aria-label="Hide sidebar" aria-expanded="true" className="hidden lg:block absolute right-5 top-6"><PanelLeftClose size={20}/></button>
          </div>
          <div className="font-body text-[12px] mt-1" style={{ color: "rgba(250,247,244,0.4)" }}>
            Tryon History Museum
          </div>
        </div>

        {/* Navigation — independently scrollable */}
        <nav className="flex-1 py-4 px-3 space-y-3 overflow-y-auto">
          {navSections.map((section) => (
            <div key={section.label}>
              <button type="button" aria-expanded={!closed[section.label]}
                onClick={() => setClosed(prev => ({ ...prev, [section.label]: !prev[section.label] }))}
                className="w-full flex items-center justify-between font-body text-[12px] uppercase font-semibold px-3 py-2"
                style={{ letterSpacing: "0.16em", color: GOLD_ACCENT }}
              >
                {section.label}<ChevronDown size={15} className={closed[section.label] ? "-rotate-90" : ""}/>
              </button>
              <div hidden={closed[section.label]} className="space-y-0.5">
                {section.items.map(renderItem)}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom actions */}
        <div className="px-3 pb-5 space-y-1" style={{ borderTop: "1px solid rgba(196,163,90,0.1)", paddingTop: "12px" }}>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 w-full text-left bg-transparent border-none cursor-pointer px-3 py-3 rounded-md transition-colors duration-150 hover:bg-[rgba(250,247,244,0.06)]"
            style={{ color: "rgba(250,247,244,0.5)" }}
          >
            <LogOut size={17} strokeWidth={1.8} />
            <span className="font-body text-[15px]">Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}

