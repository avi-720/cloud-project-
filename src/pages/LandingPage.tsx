import { useEffect, useState } from 'react';
import { ArrowRight, MapPin, Phone, Clock } from 'lucide-react';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import type { HotelInfo, LocalRecommendation, PageRoute } from '../types/index.ts';

interface LandingPageProps {
  onNavigate: (route: PageRoute) => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
}

export function LandingPage({ onNavigate, isAuthenticated, isAdmin }: LandingPageProps) {
  const [hotelInfo, setHotelInfo] = useState<HotelInfo | null>(null);
  const [recommendations, setRecommendations] = useState<LocalRecommendation[]>([]);

  useEffect(() => {
    fetch('/api/hotel-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setHotelInfo(data as HotelInfo);
      })
      .catch(() => {});

    fetch('/api/recommendations')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          setRecommendations((data as LocalRecommendation[]).slice(0, 4));
        }
      })
      .catch(() => {});
  }, []);

  const primaryDestination: PageRoute = isAuthenticated
    ? isAdmin
      ? 'admin-dashboard'
      : 'guest-dashboard'
    : 'login';

  return (
    <div className="min-h-screen bg-white text-[#0F172A]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-xl font-bold tracking-tight text-[#0B192C] whitespace-nowrap shrink-0"
          >
            The Aurelia Grand
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600" aria-label="Primary Navigation">
            <a href="#suites" className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0">
              Suites
            </a>
            <a href="#capabilities" className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0">
              Services
            </a>
            <a href="#concierge" className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0">
              Concierge
            </a>
            <a href="#explore" className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0">
              Local Guide
            </a>
            <button
              type="button"
              onClick={() => onNavigate(isAdmin ? 'admin-dashboard' : 'admin-login')}
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              Staff Portal
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(primaryDestination)}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] rounded-lg hover:bg-[#132945] transition-colors whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? 'Open Portal' : 'Guest Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative bg-[#07111E] text-white overflow-hidden">
        <div className="relative h-[540px] lg:h-[620px] w-full">
          <ImageWithFallback
            src="/src/assets/images/hero_aurelia_lobby_1796655151921.jpg"
            alt="The Aurelia Grand waterfront lobby and concierge desk at twilight"
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#07111E]/90 via-[#07111E]/65 to-[#07111E]/25"
            aria-hidden="true"
          />
          <div className="absolute inset-0 flex items-center">
            <div className="max-w-[1200px] mx-auto px-6 w-full">
              <div className="max-w-2xl">
                <p className="text-xs font-medium tracking-wide text-[#D4A634] mb-3">
                  {hotelInfo?.address || '100 Harbor Promenade, Bayfront District'}
                </p>
                <h1
                  className="font-display font-bold tracking-tight text-white leading-[1.08] mb-5"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', textWrap: 'balance' }}
                >
                  Every stay request, reservation, and city guide in one place
                </h1>
                <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl mb-8">
                  Order extra towels, schedule private airport transfers, reserve harbor-view dining, and ask our 24/7 AI concierge for tailored neighborhood recommendations.
                </p>
                <div className="flex flex-wrap items-center gap-5">
                  <button
                    type="button"
                    onClick={() => onNavigate(isAuthenticated ? primaryDestination : 'register')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#B8860B] hover:bg-[#9A7014] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{isAuthenticated ? 'Go to Guest Dashboard' : 'Check In & Register'}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('login')}
                    className="text-sm font-medium text-white underline underline-offset-4 hover:text-[#D4A634] transition-colors whitespace-nowrap shrink-0"
                  >
                    Existing Guest Sign In
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Property Facts Strip below hero */}
        <div className="bg-[#0B192C] border-t border-white/10">
          <div className="max-w-[1200px] mx-auto px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
            <div>
              <p className="text-xs text-slate-400">Check-In &amp; Check-Out</p>
              <p className="font-medium text-white mt-0.5 tabular-nums">
                {hotelInfo?.check_in_time || '15:00'} / {hotelInfo?.check_out_time || '11:00'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Conservatory Breakfast</p>
              <p className="font-medium text-white mt-0.5 tabular-nums">06:30 – 10:30 Daily</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Concierge Desk</p>
              <p className="font-medium text-white mt-0.5">{hotelInfo?.concierge_hours || '24 Hours Daily'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Direct Telephone</p>
              <p className="font-medium text-white mt-0.5 tabular-nums">
                {hotelInfo?.phone || '+1 (555) 890-4000'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Section */}
      <section id="capabilities" className="py-20 bg-[#F8F9FB] border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold text-[#9A7014] mb-2">Guest Services Architecture</p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold text-[#0B192C] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Seamless coordination from arrival to departure
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-2 items-stretch">
              <div className="p-8 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-2">01. Intelligent Concierge</p>
                  <h3 className="font-display text-2xl font-bold text-[#0B192C] mb-3">
                    Natural-language requests verified against live availability
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Ask for extra towels, schedule a wake-up call, or book Lumen Waterfront Bistro in plain conversation. Every reservation checks real slot capacity before confirming.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Average room dispatch: 12 min</span>
                  <button
                    type="button"
                    onClick={() => onNavigate(isAuthenticated ? 'guest-chat' : 'register')}
                    className="font-semibold text-[#0B192C] hover:text-[#9A7014] transition-colors"
                  >
                    Open Concierge →
                  </button>
                </div>
              </div>
              <div className="min-h-[240px]">
                <ImageWithFallback
                  src="/src/assets/images/dining_lumen_bistro_1796655152814.jpg"
                  alt="Lumen Waterfront Bistro dining room"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 mb-2">02. Thermal Spa &amp; Transfers</p>
                <h3 className="font-display text-2xl font-bold text-[#0B192C] mb-3">
                  Instant amenity &amp; chauffeur scheduling
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Reserve hydrotherapy circuits, deep renewal massages, executive airport sedans, poolside cabanas, and late checkout extensions with instant confirmation codes.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>10 bookable property services</span>
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? 'guest-bookings' : 'register')}
                  className="font-semibold text-[#0B192C] hover:text-[#9A7014] transition-colors"
                >
                  View Bookings →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Suites & Sanctuary Split */}
      <section id="suites" className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6 grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
          <div className="border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-[4/3] w-full overflow-hidden">
              <ImageWithFallback
                src="/src/assets/images/suite_harbor_penthouse_1796655152399.jpg"
                alt="Harbor View Suite bedroom with skyline glass"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-7 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                  <span>Suites &amp; Residences</span>
                  <span aria-hidden="true">·</span>
                  <span>Floors 3–8</span>
                </div>
                <h3 className="font-display text-2xl font-bold text-[#0B192C] mb-2">
                  Harbor View Suites &amp; Penthouses
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Soundproofed corner glass, Belgian linen bedding, and direct digital housekeeping links tailored to your room number.
                </p>
              </div>
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-[4/3] w-full overflow-hidden">
              <ImageWithFallback
                src="/src/assets/images/spa_thermal_sanctuary_1796655152512.jpg"
                alt="Aurelia Thermal Stone Spa indoor sanctuary pool"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-7 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                  <span>Wellness Sanctuary</span>
                  <span aria-hidden="true">·</span>
                  <span>08:00 – 21:00 Daily</span>
                </div>
                <h3 className="font-display text-2xl font-bold text-[#0B192C] mb-2">
                  Aurelia Thermal Stone Sanctuary
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Limestone hydrotherapy pools, cedar saunas, and restorative stone therapies bookable directly from your guest dashboard.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* AI Concierge Preview + Local Guide */}
      <section id="concierge" className="py-20 bg-[#0B192C] text-white">
        <div className="max-w-[1200px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold text-[#D4A634] mb-2">24/7 Conversational Assistance</p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight mb-4"
              style={{ textWrap: 'balance' }}
            >
              Ask naturally. Confirm instantly.
            </h2>
            <p className="text-slate-300 text-base leading-relaxed mb-6">
              Whether you need fresh towels at midnight, a waterfront table for two, or directions to the nearest express rail terminal, our concierge executes real requests against hotel operations.
            </p>
            <div className="space-y-3 text-sm text-slate-200">
              <div className="p-3.5 rounded-lg bg-white/5 border border-white/10">
                “I need extra towels and two sparkling waters in Room 408.”
              </div>
              <div className="p-3.5 rounded-lg bg-white/5 border border-white/10">
                “Can I book Lumen Waterfront Bistro tonight at 19:30 for 2 guests?”
              </div>
              <div className="p-3.5 rounded-lg bg-white/5 border border-white/10">
                “Where is the nearest shopping mall and airport rail station?”
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-xl overflow-hidden border border-white/15 bg-[#132945]">
              <div className="aspect-[4/3] w-full">
                <ImageWithFallback
                  src="/src/assets/images/local_waterfront_promenade_1796655153131.jpg"
                  alt="Waterfront cultural district and promenade near The Aurelia Grand"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6">
                <p className="text-xs text-[#D4A634] font-medium mb-1">Steps from the Harbor Promenade</p>
                <p className="text-sm text-slate-200">
                  Direct walking access to museums, waterfront dining, ferry piers, and luxury retail galleries.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Local Recommendations Preview */}
      <section id="explore" className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold text-[#9A7014] mb-2">Curated Neighborhood Directory</p>
              <h2 className="font-display text-3xl font-bold text-[#0B192C] tracking-tight">
                Nearby dining, culture, and transit
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? 'guest-recommendations' : 'register')}
              className="text-sm font-semibold text-[#0B192C] hover:text-[#9A7014] transition-colors whitespace-nowrap"
            >
              Explore Full Guide →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {recommendations.map((rec) => (
              <div key={rec.id} className="border border-slate-200 rounded-xl p-6 bg-[#F8F9FB]">
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                  <span>{rec.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{rec.distance_from_hotel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Rated {rec.rating.toFixed(1)}</span>
                </div>
                <h3 className="font-display text-xl font-bold text-[#0B192C] mb-2">{rec.name}</h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-4">{rec.description}</p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#9A7014]" aria-hidden="true" />
                    {rec.location}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#9A7014]" aria-hidden="true" />
                    {rec.opening_hours}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#9A7014]" aria-hidden="true" />
                    {rec.contact_info}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#F8F9FB] py-10">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-sm text-slate-600">
          <div>
            <p className="font-display font-bold text-[#0B192C] text-base">The Aurelia Grand</p>
            <p className="text-xs text-slate-500 mt-1">
              AI-Powered Hotel Concierge Platform · Developed by Niraj Kuwar
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
            <button type="button" onClick={() => onNavigate('login')} className="hover:text-[#0B192C]">
              Guest Login
            </button>
            <button type="button" onClick={() => onNavigate('register')} className="hover:text-[#0B192C]">
              Guest Registration
            </button>
            <button type="button" onClick={() => onNavigate('admin-login')} className="hover:text-[#0B192C]">
              Staff &amp; Admin Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
