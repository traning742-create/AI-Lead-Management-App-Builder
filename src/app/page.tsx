import React, { Suspense } from "react";
import Link from "next/link";
import Script from "next/script";
import {
  PhoneCall,
  Bot,
  GitBranch,
  BellRing,
  Zap,
  BarChart3,
  ArrowUpRight,
  Check,
  Users,
} from "lucide-react";
import { LeadCaptureForm } from "@/components/LeadCaptureForm";
import { getEffectiveSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const settings = await getEffectiveSettings();
  const primaryTagId = settings.google_ads_id || settings.ga4_measurement_id;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-50">
      {/* Dynamic Google Ads / GA4 Tag Injection */}
      {primaryTagId && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(primaryTagId)}`}
            strategy="afterInteractive"
          />
          <Script id="google-ads-gtag" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              ${settings.google_ads_id ? `gtag('config', '${settings.google_ads_id}');` : ""}
              ${settings.ga4_measurement_id ? `gtag('config', '${settings.ga4_measurement_id}');` : ""}
            `}
          </Script>
        </>
      )}

      {/* Top Navigation */}
      <header className="border-b border-white/10 bg-slate-950/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-lg shadow-brand-600/30">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-white">
                {settings.brand_name}
              </span>
              <span className="ml-2 hidden rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300 sm:inline-block">
                +91 SIP Ready
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/?utm_source=google&utm_medium=cpc&utm_campaign=india_b2b_voice_ai&gclid=test_gclid_demo_123"
              className="hidden text-xs font-medium text-slate-300 hover:text-white transition md:inline-block"
            >
              Simulate Ad Click UTM
            </Link>
            <Link
              href="/rep/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-200 hover:bg-white/15 transition border border-white/10"
            >
              <Users className="h-4 w-4" />
              Sales Rep Login
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-white/20 transition border border-white/15"
            >
              Admin Dashboard
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="mx-auto max-w-7xl px-4 pt-12 pb-20 sm:px-6 lg:px-8 lg:pt-16">
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
          {/* Left Marketing Column */}
          <div className="lg:col-span-7 text-white pt-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3.5 py-1.5 text-xs font-semibold text-brand-200">
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              Sub-15 Second Outbound AI Qualification for High-Intent Ads
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:leading-[1.1]">
              {settings.hero_title}
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              {settings.hero_subtitle}
            </p>

            {/* Key Value Props */}
            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                {
                  icon: PhoneCall,
                  title: "Instant +91 AI Dialing",
                  desc: "Retell / Vapi outbound call triggered in <15s via Indian SIP trunks.",
                },
                {
                  icon: Bot,
                  title: "GPT-4o-mini Scoring",
                  desc: "Strict budget, <3 month timeline & commercial intent filtering.",
                },
                {
                  icon: GitBranch,
                  title: "Round-Robin Auto-Routing",
                  desc: "Fair distribution across active reps using oldest assignment timestamp.",
                },
                {
                  icon: BellRing,
                  title: "WhatsApp & Slack Alerts",
                  desc: "Instant rep notification with 2-sentence AI summary & recording link.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600/30 text-brand-200">
                      <item.icon className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>

            {/* Trust Stats */}
            <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-white/10 pt-6 text-sm text-slate-300">
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-400" />
                <span>GCLID &amp; UTM Attribution Captured</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-400" />
                <span>HMAC Webhook Verification</span>
              </div>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-sky-400" />
                <span>Full Recording &amp; Transcript Drawer</span>
              </div>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="lg:col-span-5">
            <Suspense
              fallback={
                <div className="h-[540px] animate-pulse rounded-2xl bg-white/90 p-8" />
              }
            >
              <LeadCaptureForm
                ctaText={settings.cta_text}
                serviceInterests={settings.service_interests}
                formConfig={settings.lead_form_config}
                googleAdsId={settings.google_ads_id}
                googleAdsConversionLabel={settings.google_ads_conversion_label}
              />
            </Suspense>
          </div>
        </div>
      </main>
    </div>
  );
}
