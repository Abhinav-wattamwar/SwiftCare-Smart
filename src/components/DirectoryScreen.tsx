import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Building2,
  ExternalLink,
  FlaskConical,
  Globe,
  LoaderCircle,
  MapPin,
  Navigation,
  Phone,
  Search,
  X,
} from 'lucide-react';
import { RadiusKm } from '../types/swiftcare';
import type { NearbyCarePlace, NearbyPlacesSource } from '../services/tomtomPlaces';
import { useMotionPreferences } from './MotionPreferences';

type NearbyPlacesStatus = 'idle' | 'locating' | 'searching' | 'ready' | 'empty' | 'error';

interface DirectoryScreenProps {
  radiusKm: RadiusKm;
  nearbyPlaces: NearbyCarePlace[];
  nearbyPlacesSource: NearbyPlacesSource | null;
  nearbyPlacesStatus: NearbyPlacesStatus;
  nearbyPlacesMessage: string | null;
  hasLiveLocation: boolean;
  onRequestNearbyPlaces: () => void;
}

export function DirectoryScreen({
  radiusKm,
  nearbyPlaces,
  nearbyPlacesSource,
  nearbyPlacesStatus,
  nearbyPlacesMessage,
  hasLiveLocation,
  onRequestNearbyPlaces,
}: DirectoryScreenProps) {
  const { enabled } = useMotionPreferences();
  const prefersReducedMotion = useReducedMotion();
  const motionActive = enabled && !prefersReducedMotion;
  const [filterType, setFilterType] = useState<'all' | 'pharmacy' | 'lab'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const counts = useMemo(() => {
    let pharmacy = 0;
    let lab = 0;
    for (const place of nearbyPlaces) {
      if (place.kind === 'pharmacy') pharmacy += 1;
      else lab += 1;
    }
    return { all: nearbyPlaces.length, pharmacy, lab };
  }, [nearbyPlaces]);

  const filteredNearbyPlaces = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return nearbyPlaces.filter((place) => {
      if (filterType !== 'all' && place.kind !== filterType) return false;
      if (!query) return true;
      return (
        place.name.toLowerCase().includes(query) ||
        place.address.toLowerCase().includes(query)
      );
    });
  }, [nearbyPlaces, filterType, searchQuery]);

  const nearbyBusy = nearbyPlacesStatus === 'locating' || nearbyPlacesStatus === 'searching';

  return (
    <div data-app-chapter="03" className="space-y-5">
      <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">
              Care Network Directory
            </h1>
            <span className="rounded-full border border-[var(--color-hairline)] bg-[var(--color-raised)] px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[var(--color-electric)] uppercase">
              {radiusKm} km radius
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            {nearbyPlacesStatus === 'ready'
              ? `${filteredNearbyPlaces.length} live ${filteredNearbyPlaces.length === 1 ? 'listing' : 'listings'} found near your location`
              : `Live pharmacies & diagnostic labs within ${radiusKm} km`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {nearbyPlaces.length > 0 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by name or area…"
                aria-label="Filter nearby places by name or address"
                className="h-9 w-48 sm:w-56 rounded-lg border border-[var(--color-hairline)] pl-8 pr-8 text-xs focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--color-muted)] hover:text-[var(--color-copy)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          <div className="inline-flex items-center gap-1 p-1 bg-[#f0f4f3] rounded-lg border border-[var(--color-hairline)]">
            {(
              [
                { id: 'all', label: 'All Places', count: counts.all },
                { id: 'pharmacy', label: 'Pharmacies', count: counts.pharmacy },
                { id: 'lab', label: 'Diagnostic Labs', count: counts.lab },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterType(f.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  filterType === f.id
                    ? 'bg-[#029185] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{f.label}</span>
                {nearbyPlaces.length > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                      filterType === f.id
                        ? 'bg-black/15'
                        : 'bg-[var(--color-surface)] text-[var(--color-muted)]'
                    }`}
                  >
                    {f.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4" aria-labelledby="nearby-places-title">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-hairline)]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--color-raised)] border border-[var(--color-hairline)] text-[var(--color-electric)]">
                <MapPin className="h-3.5 w-3.5" />
              </span>
              <h2 id="nearby-places-title" className="text-sm font-bold text-slate-900">
                Live places near you
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline)] bg-[var(--color-raised)] px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[var(--color-electric)]">
                {nearbyPlacesStatus === 'ready' && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-electric)]" aria-hidden="true" />
                )}
                {nearbyPlacesSource === 'tomtom'
                  ? 'TOMTOM'
                  : nearbyPlacesSource === 'openstreetmap'
                    ? 'OPENSTREETMAP'
                    : 'LIVE PLACES'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-600">
              Verified geographic results within {radiusKm} km. Pricing and live inventory vary by branch.
            </p>
          </div>

          <button
            type="button"
            onClick={onRequestNearbyPlaces}
            disabled={nearbyBusy}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-hairline)] bg-[#f6faf9] px-3.5 py-2 text-xs font-semibold text-[var(--color-electric)] transition-colors hover:border-[var(--color-electric)] disabled:cursor-wait disabled:opacity-60"
          >
            {nearbyBusy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Navigation className="h-3.5 w-3.5" />}
            {nearbyBusy ? 'Searching…' : hasLiveLocation ? 'Refresh places' : 'Use my location'}
          </button>
        </div>

        <p className="text-xs text-slate-600" aria-live="polite">
          {nearbyBusy ? 'Asking for location or loading nearby listings…' : nearbyPlacesMessage ?? (
            nearbyPlacesStatus === 'ready' ? `Showing ${filteredNearbyPlaces.length} nearby listing${filteredNearbyPlaces.length === 1 ? '' : 's'} sorted by distance.` :
              nearbyPlacesStatus === 'empty' ? 'No places were returned within this radius. Try a wider radius.' :
                'Share your location to discover nearby pharmacies and diagnostic labs.'
          )}
        </p>

        {nearbyPlacesSource === 'openstreetmap' && (
          <p className="text-[11px] leading-relaxed text-[var(--color-muted)]">
            Map data © <a className="underline underline-offset-2" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>. Community listings may be incomplete or out of date; confirm details with the provider.
          </p>
        )}

        {nearbyPlacesStatus === 'idle' && (
          <div className="rounded-xl border border-dashed border-[var(--color-hairline)] bg-[var(--color-raised)]/60 px-6 py-10 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-electric)]">
              <Navigation className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--color-copy)]">Find care providers around you</p>
              <p className="mx-auto max-w-md text-xs text-[var(--color-muted)]">
                Allow a one-time browser location check to fetch real pharmacies and diagnostic labs within {radiusKm} km.
              </p>
            </div>
            <button
              type="button"
              onClick={onRequestNearbyPlaces}
              className="inline-flex items-center gap-2 rounded-lg bg-[#029185] px-4 py-2 text-xs font-semibold transition-colors"
            >
              <Navigation className="h-3.5 w-3.5" />
              Use my location
            </button>
          </div>
        )}

        {nearbyPlacesStatus === 'ready' && filteredNearbyPlaces.length === 0 && (
          <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-raised)] p-6 text-center space-y-2.5">
            <p className="text-xs font-semibold text-[var(--color-copy)]">
              No {filterType === 'pharmacy' ? 'pharmacies' : filterType === 'lab' ? 'diagnostic labs' : 'places'} matched your filter within {radiusKm} km.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterType('all');
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-[var(--color-electric)] hover:underline"
            >
              Reset filters
            </button>
          </div>
        )}

        {nearbyPlacesStatus === 'ready' && filteredNearbyPlaces.length > 0 && (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {filteredNearbyPlaces.map((place, index) => {
              const isLab = place.kind === 'lab';
              return (
                <motion.article
                  key={`${place.kind}-${place.id}`}
                  data-kind={place.kind}
                  initial={motionActive ? { opacity: 0, y: 10, scale: 0.99 } : false}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    duration: 0.28,
                    delay: motionActive ? Math.min(index * 0.02, 0.24) : 0,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="nearby-place-card flex flex-col justify-between p-4 pl-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] ${
                          isLab
                            ? 'bg-[rgb(117_196_255/12%)] text-[var(--color-tide)] border border-[rgb(117_196_255/25%)]'
                            : 'bg-[rgb(67_231_191/12%)] text-[var(--color-electric)] border border-[rgb(67_231_191/25%)]'
                        }`}
                      >
                        {isLab ? <FlaskConical className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
                        {isLab ? 'Diagnostic Lab' : 'Pharmacy'}
                      </span>

                      <span className="shrink-0 rounded-md border border-[var(--color-hairline)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[var(--color-copy)]">
                        {place.distanceKm.toFixed(1)} km
                      </span>
                    </div>

                    <h3 className="mt-3 text-[15px] font-bold leading-snug text-[var(--color-copy)] line-clamp-2">
                      {place.name}
                    </h3>

                    <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-[var(--color-muted)]">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-electric)] opacity-80" />
                      <span>{place.address}</span>
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--color-hairline)]">
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Directions to ${place.name}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[rgb(67_231_191/32%)] bg-[rgb(67_231_191/12%)] px-3 py-1.5 text-[11px] font-semibold text-[var(--color-electric)] transition-colors hover:bg-[var(--color-electric)] hover:text-[var(--color-canvas)]"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Directions
                    </a>

                    {place.phone && (
                      <a
                        href={`tel:${place.phone}`}
                        aria-label={`Call ${place.name} at ${place.phone}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--color-copy)] transition-colors hover:border-[var(--color-electric)] hover:text-[var(--color-electric)]"
                      >
                        <Phone className="h-3 w-3" />
                        Call
                      </a>
                    )}

                    {place.website && (
                      <a
                        href={place.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Website for ${place.name}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--color-copy)] transition-colors hover:border-[var(--color-electric)] hover:text-[var(--color-electric)]"
                      >
                        <Globe className="h-3 w-3" />
                        Website
                      </a>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
