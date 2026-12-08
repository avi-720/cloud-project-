import { useEffect, useState } from 'react';
import { MapPin, Clock, Phone, Search, Star } from 'lucide-react';
import { LayoutShell } from '../components/LayoutShell.tsx';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import type { LocalRecommendation, PageRoute } from '../types/index.ts';

const CATEGORIES = [
  'All',
  'Restaurants',
  'Tourist Attractions',
  'Shopping Malls',
  'Transportation',
  'Entertainment',
  'Emergency Services',
];

export function RecommendationsPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const [items, setItems] = useState<LocalRecommendation[]>([]);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (category !== 'All') params.set('category', category);
    if (search.trim()) params.set('q', search.trim());

    fetch(`/api/recommendations?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setItems(Array.isArray(data) ? (data as LocalRecommendation[]) : []))
      .finally(() => setLoading(false));
  }, [category, search]);

  return (
    <LayoutShell
      mode="guest"
      currentRoute="guest-recommendations"
      onNavigate={onNavigate}
      breadcrumb="Guest Portal / Neighborhood Guide"
      title="Local Recommendations"
    >
      <div className="space-y-6">
        {/* Search & Filter Toolbar */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search restaurants, museums, malls, transit..."
              aria-label="Search local recommendations"
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  category === cat ? 'bg-white text-[#0B192C] shadow-sm' : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Recommendations Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-600">
            No local recommendations matched your search criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((rec) => (
              <article
                key={rec.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden">
                  <ImageWithFallback
                    src={rec.image_url}
                    alt={rec.name}
                    fallbackTitle={rec.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
                      <span>{rec.category}</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#0B192C] tabular-nums">
                        <Star className="w-3.5 h-3.5 text-[#B8860B] fill-[#B8860B]" aria-hidden="true" />
                        {rec.rating.toFixed(1)}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#0B192C]">{rec.name}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed mt-1.5">{rec.description}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-500">
                    <p className="inline-flex items-center gap-1.5 w-full">
                      <MapPin className="w-3.5 h-3.5 text-[#9A7014] shrink-0" aria-hidden="true" />
                      <span className="truncate">{rec.location} · {rec.distance_from_hotel}</span>
                    </p>
                    <p className="inline-flex items-center gap-1.5 w-full">
                      <Clock className="w-3.5 h-3.5 text-[#9A7014] shrink-0" aria-hidden="true" />
                      <span>{rec.opening_hours}</span>
                    </p>
                    <p className="inline-flex items-center gap-1.5 w-full tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-[#9A7014] shrink-0" aria-hidden="true" />
                      <span>{rec.contact_info}</span>
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </LayoutShell>
  );
}
