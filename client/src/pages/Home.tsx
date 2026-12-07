import { ArrowRight, FileCheck2, FolderOpen, KeyRound, LockKeyhole, Scale, ShieldCheck, UserCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabaseClient";

type FeatureCard = { title: string; description: string };
type LandingConfig = {
  hero_badge: string;
  hero_title: string;
  hero_subtitle: string;
  primary_cta_label: string;
  primary_cta_href: string;
  secondary_cta_label: string;
  secondary_cta_href: string;
  feature_cards: FeatureCard[];
  footer_text: string;
};

const DEFAULTS: LandingConfig = {
  hero_badge: "Restricted access",
  hero_title: "A private portal for controlled case review.",
  hero_subtitle:
    "Private case materials are not displayed on the public gateway. Authorized reviewers receive only the cases, documents, and actions assigned to their account.",
  primary_cta_label: "Sign in securely",
  primary_cta_href: "/auth",
  secondary_cta_label: "",
  secondary_cta_href: "",
  feature_cards: [],
  footer_text: "",
};

function goTo(setLocation: (path: string) => void, href: string, user: boolean, authPath: string) {
  if (!href) return;
  if (href.startsWith("http")) { window.location.href = href; return; }
  if (href === "/auth" || href === "/client/login" || href === "/login") { setLocation(user ? "/dashboard" : authPath); return; }
  if (href === "/dashboard") { setLocation(user ? "/dashboard" : authPath); return; }
  setLocation(href);
}

export default function Home() {
  const [, setLocation] = useLocation();
  const { user, isLoading } = useAuth();
  const [config, setConfig] = useState<LandingConfig>(DEFAULTS);

  useEffect(() => {
    let mounted = true;
    void supabase
      .from("landing_page_config")
      .select("*")
      .eq("id", true)
      .maybeSingle()
      .then(({ data }) => {
        if (!mounted || !data) return;
        setConfig({
          hero_badge: data.hero_badge ?? DEFAULTS.hero_badge,
          hero_title: data.hero_title ?? DEFAULTS.hero_title,
          hero_subtitle: data.hero_subtitle ?? DEFAULTS.hero_subtitle,
          primary_cta_label: data.primary_cta_label ?? DEFAULTS.primary_cta_label,
          primary_cta_href: data.primary_cta_href ?? DEFAULTS.primary_cta_href,
          secondary_cta_label: data.secondary_cta_label ?? "",
          secondary_cta_href: data.secondary_cta_href ?? "",
          feature_cards: Array.isArray(data.feature_cards) ? (data.feature_cards as FeatureCard[]) : [],
          footer_text: data.footer_text ?? "",
        });
      });
    return () => { mounted = false; };
  }, []);

  const featureCards = config.feature_cards.filter(c => c.title.trim() || c.description.trim());
  const primaryLabel = user
    ? (config.primary_cta_href === "/auth" || config.primary_cta_href === "/" ? "Continue to workspace" : config.primary_cta_label)
    : config.primary_cta_label;
  const primaryTarget = config.primary_cta_href || (user ? "/dashboard" : "/auth");

  return (
    <div className="min-h-screen bg-white text-zinc-900 antialiased">
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-zinc-900 text-white">
              <Scale className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="text-sm font-semibold tracking-tight text-zinc-900">Master Kanor Case</div>
              <div className="text-xs text-zinc-500">Secure case documentation portal</div>
            </div>
          </div>
          <button
            className="inline-flex items-center gap-2 rounded-md bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60"
            onClick={() => setLocation(user ? "/dashboard" : "/auth")}
            disabled={isLoading}
          >
            {user ? "Open workspace" : "Sign in"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main id="main-content">
        <section className="border-b border-zinc-200/70 bg-white px-6 py-24 md:py-32">
          <div className="mx-auto grid max-w-6xl gap-16 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div className="animate-in fade-in slide-in-from-bottom-3 duration-500 motion-reduce:animate-none">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-600">
                <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" /> {config.hero_badge}
              </div>
              <h1 className="max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight text-zinc-900 md:text-6xl">
                {config.hero_title}
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-zinc-500">{config.hero_subtitle}</p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  className="inline-flex items-center gap-2 rounded-md bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800"
                  onClick={() => goTo(setLocation, primaryTarget, Boolean(user), "/auth")}
                >
                  {primaryLabel}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                {config.secondary_cta_label && config.secondary_cta_href && (
                  <button
                    className="inline-flex items-center rounded-md border border-zinc-200 bg-white px-5 py-2.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
                    onClick={() => goTo(setLocation, config.secondary_cta_href, Boolean(user), "/auth")}
                  >
                    {config.secondary_cta_label}
                  </button>
                )}
                {!config.secondary_cta_label && (
                  <span className="inline-flex items-center rounded-md border border-zinc-200 bg-white px-5 py-2.5 text-sm font-medium text-zinc-500">
                    No public registration
                  </span>
                )}
              </div>
            </div>

            <aside className="animate-in fade-in slide-in-from-bottom-3 duration-500 [animation-delay:120ms] motion-reduce:animate-none rounded-xl border border-zinc-200 bg-white p-6 shadow-sm" aria-label="Security controls">
              <div className="flex items-center gap-3 border-b border-zinc-200 pb-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-indigo-50 text-indigo-600">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <div className="text-base font-semibold text-zinc-900">Controlled disclosure</div>
                  <div className="mt-0.5 text-xs text-zinc-500">Least-privilege access</div>
                </div>
              </div>
              <ul className="mt-5 space-y-4 text-sm leading-6 text-zinc-600">
                <li className="flex gap-3"><FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />Original evidence remains in private storage with provenance and verification metadata.</li>
                <li className="flex gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />Owner, administrator, and reviewer permissions are enforced independently.</li>
                <li className="flex gap-3"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />Public links never grant access to private case files.</li>
              </ul>
            </aside>
          </div>
        </section>

        {featureCards.length > 0 ? (
          <section className="bg-zinc-50 px-6 py-20">
            <div className="mx-auto max-w-6xl">
              <div className={`grid gap-4 ${featureCards.length >= 3 ? "md:grid-cols-3" : featureCards.length === 2 ? "md:grid-cols-2" : ""}`}>
                {featureCards.map((card, index) => (
                  <article key={index} className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
                    <h3 className="text-base font-semibold text-zinc-900">{card.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-zinc-500">{card.description}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        ) : (
          <section className="bg-zinc-50 px-6 py-20" aria-labelledby="how-access-works">
            <div className="mx-auto max-w-6xl animate-in fade-in duration-700 [animation-delay:200ms] motion-reduce:animate-none">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">How access works</p>
              <h2 id="how-access-works" className="mt-3 max-w-xl font-serif text-3xl font-semibold tracking-tight text-zinc-900">
                Sign in once. See only what is assigned to you.
              </h2>
              <div className="mt-10 grid gap-4 md:grid-cols-3">
                {[
                  { icon: KeyRound, step: "01", title: "Sign in", text: "Use the account issued for your review. There is no public sign-up." },
                  { icon: UserCheck, step: "02", title: "Access is scoped", text: "Your workspace opens with only the cases, documents, and actions granted to your account." },
                  { icon: FolderOpen, step: "03", title: "Review privately", text: "Case materials stay behind sign-in. Nothing private is shown on this public page." },
                ].map(({ icon: Icon, step, title, text }) => (
                  <article key={step} className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow motion-reduce:transition-none motion-reduce:hover:translate-y-0">
                    <div className="flex items-center justify-between">
                      <span className="flex h-9 w-9 items-center justify-center rounded-md bg-indigo-50 text-indigo-600"><Icon className="h-4 w-4" aria-hidden="true" /></span>
                      <span className="font-serif text-sm text-zinc-400">{step}</span>
                    </div>
                    <h3 className="mt-5 text-base font-semibold text-zinc-900">{title}</h3>
                    <p className="mt-2 text-sm leading-6 text-zinc-500">{text}</p>
                  </article>
                ))}
              </div>
              <div className="mt-10">
                <button className="inline-flex items-center gap-2 rounded-md bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60" onClick={() => setLocation(user ? "/dashboard" : "/auth")} disabled={isLoading}>
                  {user ? "Continue to workspace" : "Sign in securely"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-zinc-200/70 px-6 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 text-xs text-zinc-500 sm:flex-row">
          <span>{config.footer_text || `© ${new Date().getFullYear()} Master Kanor Case`}</span>
          <span>masterkanorcase.online</span>
        </div>
      </footer>
    </div>
  );
}