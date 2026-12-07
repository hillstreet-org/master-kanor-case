import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabaseClient";
import { useAuthorization } from "@/hooks/useAuthorization";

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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      <span className="mt-1 block">{children}</span>
    </label>
  );
}

export function LandingPageManager() {
  const [config, setConfig] = useState<LandingConfig>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { profile } = useAuthorization();

  useEffect(() => {
    void supabase
      .from("landing_page_config")
      .select("*")
      .eq("id", true)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setConfig({
            hero_badge: data.hero_badge ?? DEFAULTS.hero_badge,
            hero_title: data.hero_title ?? DEFAULTS.hero_title,
            hero_subtitle: data.hero_subtitle ?? DEFAULTS.hero_subtitle,
            primary_cta_label: data.primary_cta_label ?? DEFAULTS.primary_cta_label,
            primary_cta_href: data.primary_cta_href ?? DEFAULTS.primary_cta_href,
            secondary_cta_label: data.secondary_cta_label ?? "",
            secondary_cta_href: data.secondary_cta_href ?? "",
            feature_cards: Array.isArray(data.feature_cards)
              ? (data.feature_cards as FeatureCard[])
              : [],
            footer_text: data.footer_text ?? "",
          });
        }
        setLoading(false);
      });
  }, []);

  const set = <K extends keyof LandingConfig>(key: K, value: LandingConfig[K]) =>
    setConfig(current => ({ ...current, [key]: value }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const { error } = await supabase.from("landing_page_config").upsert({
      id: true,
      ...config,
      feature_cards: config.feature_cards.filter(c => c.title.trim() || c.description.trim()),
      updated_at: new Date().toISOString(),
      updated_by: profile?.user_id ?? null,
    });
    setSaving(false);
    if (error) toast.error("Landing page could not be saved", { description: error.message });
    else toast.success("Landing page updated — public portal renders the new content.");
  };

  if (loading) {
    return <div className="flex justify-center p-12"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  }

  return (
    <form onSubmit={save} className="max-w-4xl space-y-5">
      <div className="border border-[#e4e4e7] bg-white p-6">
        <h2 className="text-lg font-semibold">Public landing page</h2>
        <p className="mt-1 text-sm leading-6 text-[#71717a]">
          Edit the hero, calls to action, feature cards, and footer shown on https://masterkanorcase.online/
        </p>
        <div className="mt-6 space-y-4">
          <Field label="Hero badge">
            <Input value={config.hero_badge} onChange={e => set("hero_badge", e.target.value)} maxLength={80} />
          </Field>
          <Field label="Hero title">
            <Input value={config.hero_title} onChange={e => set("hero_title", e.target.value)} maxLength={200} required />
          </Field>
          <Field label="Hero subtitle">
            <textarea
              className="min-h-28 w-full border border-[#e4e4e7] bg-white p-3 text-sm outline-none focus:border-[#4338ca]"
              value={config.hero_subtitle}
              onChange={e => set("hero_subtitle", e.target.value)}
              maxLength={1000}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Primary CTA label">
              <Input value={config.primary_cta_label} onChange={e => set("primary_cta_label", e.target.value)} maxLength={60} />
            </Field>
            <Field label="Primary CTA link">
              <Input value={config.primary_cta_href} onChange={e => set("primary_cta_href", e.target.value)} maxLength={300} />
            </Field>
            <Field label="Secondary CTA label (optional)">
              <Input value={config.secondary_cta_label} onChange={e => set("secondary_cta_label", e.target.value)} maxLength={60} />
            </Field>
            <Field label="Secondary CTA link (optional)">
              <Input value={config.secondary_cta_href} onChange={e => set("secondary_cta_href", e.target.value)} maxLength={300} />
            </Field>
          </div>
          <Field label="Footer text">
            <Input value={config.footer_text} onChange={e => set("footer_text", e.target.value)} maxLength={300} />
          </Field>
        </div>
      </div>

      <div className="border border-[#e4e4e7] bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Feature cards</h2>
          <Button
            type="button"
            variant="outline"
            onClick={() => set("feature_cards", [...config.feature_cards, { title: "", description: "" }])}
            disabled={config.feature_cards.length >= 6}
          >
            Add card
          </Button>
        </div>
        <div className="mt-4 space-y-3">
          {config.feature_cards.length === 0 && (
            <p className="text-sm text-[#71717a]">No cards. Add up to 6.</p>
          )}
          {config.feature_cards.map((card, index) => (
            <div key={index} className="grid gap-3 border border-[#e4e4e7] p-4 sm:grid-cols-[1fr_2fr_auto]">
              <Input
                placeholder="Title"
                value={card.title}
                maxLength={80}
                onChange={e =>
                  set("feature_cards", config.feature_cards.map((c, i) => (i === index ? { ...c, title: e.target.value } : c)))
                }
              />
              <Input
                placeholder="Description"
                value={card.description}
                maxLength={300}
                onChange={e =>
                  set("feature_cards", config.feature_cards.map((c, i) => (i === index ? { ...c, description: e.target.value } : c)))
                }
              />
              <Button type="button" variant="outline" onClick={() => set("feature_cards", config.feature_cards.filter((_, i) => i !== index))}>
                Remove
              </Button>
            </div>
          ))}
        </div>
      </div>

      <Button type="submit" disabled={saving} className="gap-2 bg-[#09090b]">
        {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save landing page
      </Button>
    </form>
  );
}