import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Circle,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import { Crosshair, Fish, MapPin, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import { useDemo } from '../context/DemoContext';
import { useLanguage } from '../context/LanguageContext';
import { fishUi, translateFishData } from '../context/fishingStrings';
import { DemoSimulationPanel } from '../components/DemoSimulationPanel';
import {
  extractApiError,
  fetchFishingZoneRoute,
  fetchFishingZones,
  fetchNearbyFishingZones,
  searchFishAggregation,
  type FishAggregationSearchOut,
  type FishZoneOut,
  type FishZoneRouteOut,
  type FishZoneType,
  type GeoPositionState,
} from '../services/api';
import { createBoatDivIcon, createFishingZoneDivIcon } from '../components/CoastalIcons';
import { FishZoneDetailDrawer } from '../components/FishZoneDetailDrawer';

const ZONE_COLOR: Record<FishZoneOut['safety_clearance'], string> = {
  SAFE_TO_FISH: '#059669',
  CAUTION_REQUIRED: '#D97706',
  RESTRICTED_NO_GO: '#DC2626',
};

const MapFocus: React.FC<{ center: [number, number] }> = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, map.getZoom(), { duration: 1.2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, center[0], center[1]]);
  return null;
};

const SPECIES_CHIPS = ['Mackerel', 'Sardine', 'Pomfret', 'Tuna', 'Kingfish'] as const;

export const FishingZonesPage: React.FC = () => {
  const { t, lang } = useLanguage();
  const tr = (value: string) => translateFishData(value, lang);
  const { lat: demoLat, lon: demoLon, syncLiveGps } = useDemo();
  const [coords, setCoords] = useState<GeoPositionState>({
    lat: demoLat,
    lon: demoLon,
    source: 'fallback',
  });
  const [zones, setZones] = useState<FishZoneOut[]>([]);
  const [typeFilter, setTypeFilter] = useState<'ALL' | FishZoneType>('ALL');
  const [speciesQuery, setSpeciesQuery] = useState('');
  const [inlandNotice, setInlandNotice] = useState<string | null>(null);
  const [selectedZone, setSelectedZone] = useState<FishZoneOut | null>(null);
  const [activeRoute, setActiveRoute] = useState<FishZoneRouteOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [routingLoading, setRoutingLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadZones = useCallback(
    async (
      lat: number,
      lon: number,
      speciesArg?: string,
      kindArg?: 'ALL' | FishZoneType,
    ) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const sp = (speciesArg ?? '').trim() || null;
        const zt = kindArg && kindArg !== 'ALL' ? kindArg : null;
        const agg: FishAggregationSearchOut = await searchFishAggregation({
          lat,
          lon,
          species: sp,
          radius_km: 120,
          zone_type: zt,
        });
        setInlandNotice(agg.is_inland ? agg.inland_notice ?? null : null);
        const mapped: FishZoneOut[] = agg.zones.map((gz, idx) => ({
          id: gz.zone_id || `curated-${idx}-${gz.name.slice(0, 8)}`,
          name: gz.name,
          zone_type: gz.zone_type,
          site_id: '',
          nearest_harbour: gz.nearest_harbour,
          harbour_risk: gz.harbour_risk,
          latitude: gz.latitude,
          longitude: gz.longitude,
          radius_km: 8.0,
          target_species: gz.target_species,
          confidence:
            gz.confidence_label === 'High'
              ? 'HIGH'
              : gz.confidence_label === 'Medium'
                ? 'MEDIUM'
                : 'LOW',
          confidence_label: gz.confidence_label,
          confidence_score: gz.catch_probability,
          depth_meters: gz.depth_meters,
          advisory_note: gz.advisory_note,
          valid_date: new Date().toISOString().slice(0, 10),
          distance_km: gz.distance_km,
          bearing_deg: gz.bearing_deg,
          safety_clearance: gz.safety_clearance,
          safety_warning: gz.safety_warning,
          in_restricted_zone: gz.safety_clearance === 'RESTRICTED_NO_GO',
          is_official: false,
          disclaimer: agg.disclaimer,
        }));
        setZones(mapped);
      } catch (err) {
        try {
          let data = await fetchNearbyFishingZones(lat, lon, 120);
          if (data.length === 0) {
            data = await fetchFishingZones();
          }
          setZones(data);
        } catch {
          setErrorMsg(extractApiError(err));
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    setCoords({ lat: demoLat, lon: demoLon, source: 'fallback' });
    setSelectedZone(null);
    setActiveRoute(null);
    loadZones(demoLat, demoLon, speciesQuery, typeFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoLat, demoLon, typeFilter]);

  const filteredZones = useMemo(() => {
    const q = speciesQuery.trim().toLowerCase();
    return zones.filter((z) => {
      if (typeFilter !== 'ALL' && z.zone_type !== typeFilter) return false;
      if (!q) return true;
      return (
        z.name.toLowerCase().includes(q) ||
        z.target_species.some((sp) => sp.toLowerCase().includes(q))
      );
    });
  }, [zones, typeFilter, speciesQuery]);

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    loadZones(coords.lat, coords.lon, speciesQuery, typeFilter);
  };

  const handleNavigate = async (zone: FishZoneOut) => {
    if (zone.id.startsWith('curated-')) {
      setSelectedZone(zone);
      return;
    }
    setRoutingLoading(true);
    setErrorMsg(null);
    try {
      const route = await fetchFishingZoneRoute(zone.id, coords.lat, coords.lon);
      setActiveRoute(route);
      setSelectedZone(route.zone);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setRoutingLoading(false);
    }
  };

  const handleRecenter = async () => {
    const pos = await syncLiveGps();
    setCoords({ lat: pos.lat, lon: pos.lon, source: 'browser' });
    setActiveRoute(null);
    await loadZones(pos.lat, pos.lon, speciesQuery, typeFilter);
  };

  return (
    <div className="max-w-5xl mx-auto px-gutter-md pt-gutter-md space-y-gutter-md">
      <DemoSimulationPanel />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-headline-lg font-extrabold text-primary flex items-center gap-2">
            <Fish className="w-7 h-7 text-emerald-safe" aria-hidden="true" />
            <span>{t.fishPageTitle}</span>
          </h1>
          <p className="text-body-md text-on-surface-variant">{t.fishPageSub}</p>
        </div>

        <button
          type="button"
          onClick={handleRecenter}
          className="inline-flex items-center gap-2 bg-primary text-on-primary px-4 py-2.5 rounded-md text-label-md font-bold shadow min-h-[44px] hover:bg-slate-800"
        >
          <Crosshair className="w-4 h-4" aria-hidden="true" />
          <span>
            {coords.lat.toFixed(3)}° N, {coords.lon.toFixed(3)}° E
          </span>
        </button>
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-container-low p-3 rounded-xl border border-outline-variant">
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'PFZ', 'FAD', 'REEF'] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setTypeFilter(kind)}
              className={`px-3.5 py-2 rounded-md text-label-md font-extrabold transition ${
                typeFilter === kind
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container'
              }`}
            >
              {kind === 'ALL' ? t.fishFilterAll : lang === 'en' ? kind : tr(kind)}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
          <input
            type="search"
            value={speciesQuery}
            onChange={(e) => setSpeciesQuery(e.target.value)}
            placeholder={fishUi('searchPlaceholder', lang)}
            aria-label="Filter by species or zone"
            className="w-full px-3 py-2 rounded-md bg-white border border-outline-variant text-body-md focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-primary text-on-primary text-label-md font-bold hover:bg-slate-800 shrink-0"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>{fishUi('findCatch', lang)}</span>
          </button>
          <button
            type="button"
            onClick={() => loadZones(coords.lat, coords.lon, speciesQuery, typeFilter)}
            aria-label="Refresh fishing zones"
            className="p-2.5 rounded-md bg-surface-container-lowest border border-outline-variant hover:bg-surface-container"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </form>
      </div>

      {/* Quick Species Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
          {fishUi('popularCatch', lang)}:
        </span>
        <button
          type="button"
          onClick={() => {
            setSpeciesQuery('');
            loadZones(coords.lat, coords.lon, '', typeFilter);
          }}
          className={`px-3 py-1 rounded-full text-xs font-bold border ${
            speciesQuery === ''
              ? 'bg-sky-700 text-white border-sky-800'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
          }`}
        >
          {fishUi('allSpecies', lang)}
        </button>
        {SPECIES_CHIPS.map((sp) => (
          <button
            key={sp}
            type="button"
            onClick={() => {
              setSpeciesQuery(sp);
              loadZones(coords.lat, coords.lon, sp, typeFilter);
            }}
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              speciesQuery.toLowerCase() === sp.toLowerCase()
                ? 'bg-emerald-700 text-white border-emerald-800'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            {tr(sp)}
          </button>
        ))}
      </div>

      {inlandNotice && (
        <div
          role="status"
          className="p-4 rounded-xl bg-sky-50 border-2 border-sky-400 text-sky-950 flex items-start gap-3 text-sm font-semibold shadow-sm"
        >
          <MapPin className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{inlandNotice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-lg bg-error-container text-on-error-container border border-error flex items-center gap-2 text-body-md font-semibold">
          <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Map */}
      <div className="bg-white border-2 border-outline-variant rounded-xl overflow-hidden shadow-md h-[400px] sm:h-[460px]">
        <MapContainer
          center={[coords.lat, coords.lon]}
          zoom={9}
          className="w-full h-full"
        >
          <MapFocus center={selectedZone ? [selectedZone.latitude, selectedZone.longitude] : [coords.lat, coords.lon]} />
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <Marker position={[coords.lat, coords.lon]} icon={createBoatDivIcon('#0F2942', t.boatHeadingLabel)}>
            <Popup>Boat GPS: {coords.lat.toFixed(4)}° N, {coords.lon.toFixed(4)}° E</Popup>
          </Marker>

          {filteredZones.map((zone) => {
            const color = ZONE_COLOR[zone.safety_clearance];
            const isSelected = selectedZone?.id === zone.id;
            return (
              <React.Fragment key={zone.id}>
                <Circle
                  center={[zone.latitude, zone.longitude]}
                  radius={zone.radius_km * 1000}
                  pathOptions={{
                    color,
                    fillColor: color,
                    fillOpacity: isSelected ? 0.28 : 0.16,
                    weight: isSelected ? 3 : 1.5,
                    dashArray: zone.zone_type === 'FAD' ? '4 4' : undefined,
                  }}
                  eventHandlers={{
                    click: () => setSelectedZone(zone),
                  }}
                />
                <Marker
                  position={[zone.latitude, zone.longitude]}
                  icon={createFishingZoneDivIcon(zone.zone_type, zone.safety_clearance, isSelected)}
                  eventHandlers={{
                    click: () => setSelectedZone(zone),
                  }}
                />
              </React.Fragment>
            );
          })}

          {activeRoute && activeRoute.waypoints.length >= 2 && (
            <Polyline
              positions={activeRoute.waypoints}
              pathOptions={{
                color: activeRoute.safety_clearance === 'RESTRICTED_NO_GO' ? '#DC2626' : '#0EA5E9',
                weight: 4,
                dashArray: '8 6',
              }}
            />
          )}
        </MapContainer>
      </div>

      {/* Selected Zone Bottom Sheet / Drawer */}
      {selectedZone && (
        <FishZoneDetailDrawer
          zone={selectedZone}
          activeRoute={activeRoute}
          routingLoading={routingLoading}
          onClose={() => setSelectedZone(null)}
          onNavigate={handleNavigate}
        />
      )}

      {/* Ranked Zone Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-4">
        {filteredZones.map((zone) => {
          const color = ZONE_COLOR[zone.safety_clearance];
          return (
            <button
              key={zone.id}
              type="button"
              onClick={() => setSelectedZone(zone)}
              className="text-left bg-surface-container-lowest border-2 border-outline-variant hover:border-primary rounded-xl p-4 shadow-sm transition space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-label-sm font-extrabold uppercase tracking-wider text-secondary">
                    {lang === 'en' ? zone.zone_type : tr(zone.zone_type)} · {tr(zone.nearest_harbour)}
                  </span>
                  <h2 className="font-headline text-title-lg font-extrabold text-primary">
                    {tr(zone.name)}
                  </h2>
                </div>
                <span
                  style={{ backgroundColor: color }}
                  className="text-white text-xs font-extrabold px-2.5 py-1 rounded-full shrink-0"
                >
                  {zone.distance_km.toFixed(1)} {fishUi('km', lang)} · {Math.round(zone.bearing_deg)}°
                </span>
              </div>
              <p className="text-xs font-extrabold" style={{ color }}>
                {zone.safety_clearance === 'SAFE_TO_FISH'
                  ? t.fishSafeBadge
                  : zone.safety_clearance === 'CAUTION_REQUIRED'
                    ? t.fishCautionBadge
                    : t.fishHoldBadge}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {zone.target_species.slice(0, 3).map((sp) => (
                    <span
                      key={sp}
                      className="px-2 py-0.5 rounded bg-surface-container text-on-surface text-xs font-semibold"
                    >
                      {tr(sp)}
                    </span>
                  ))}
                </div>
                <span className="text-xs font-bold text-sky-800">
                  {zone.depth_meters ? `${Math.round(zone.depth_meters)}m ${fishUi('depth', lang)} · ` : ''}
                  {Math.round(zone.confidence_score * 100)}% {fishUi('catchProb', lang)}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
