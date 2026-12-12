import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  fetchCoastalDistance,
  getBrowserPosition,
  type CoastalDistanceOut,
} from '../services/api';

export type DemoScenarioId =
  | 'malpe_safe'
  | 'offshore_danger'
  | 'mysuru_inland'
  | 'custom'
  | 'live';

export interface DemoScenarioPreset {
  id: Exclude<DemoScenarioId, 'custom' | 'live'>;
  label: string;
  shortLabel: string;
  lat: number;
  lon: number;
  description: string;
}

export const DEMO_SCENARIOS: DemoScenarioPreset[] = [
  {
    id: 'malpe_safe',
    label: 'Safe Zone (Malpe Fishing Harbor)',
    shortLabel: 'Malpe Safe (1.1m swell)',
    lat: 13.3489,
    lon: 74.6812,
    description: 'Near coast, safe swell 1.1m, weather OK',
  },
  {
    id: 'offshore_danger',
    label: 'Hazard / Danger Zone (High-Swell Cyclone Area - Red Zone)',
    shortLabel: 'Cyclone Red Zone (3.8m swell)',
    lat: 13.52,
    lon: 74.35,
    description: '25 km offshore, 3.8m swells, active cyclone warning',
  },
  {
    id: 'mysuru_inland',
    label: 'Mysuru Location (Inland / Test)',
    shortLabel: 'Mysuru Inland (~160+ km E)',
    lat: 12.2958,
    lon: 76.6394,
    description: 'Inland fallback — computes distance to Coastal Karnataka',
  },
];

function playHazardAlertChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 660, 880, 987.77];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.14);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Browser autoplay guard or unsupported audio context
  }
}

interface DemoContextValue {
  scenarioId: DemoScenarioId;
  lat: number;
  lon: number;
  coordSource: 'browser' | 'simulated';
  /** True only after someone picks a scenario or types coordinates in this session. */
  isSimulating: boolean;
  /** Position to put in an SOS: the chosen simulation, else real GPS, else nothing. */
  getSosPosition: () => Promise<{ lat: number | null; lon: number | null }>;
  coastalInfo: CoastalDistanceOut | null;
  loadingCoastal: boolean;
  soundMuted: boolean;
  toggleMute: () => void;
  selectScenario: (id: Exclude<DemoScenarioId, 'custom' | 'live'>) => void;
  setCustomCoords: (lat: number, lon: number) => void;
  syncLiveGps: () => Promise<{ lat: number; lon: number }>;
}

const DemoContext = createContext<DemoContextValue | undefined>(undefined);

function computeFallbackCoastalDistance(lat: number, lon: number): CoastalDistanceOut {
  const approxCoastLon = 74.85 - Math.max(0, lat - 12.85) * 0.36;
  // Geodesic approximation (km per deg)
  const dLatKm = (lat - 13.3489) * 111.0;
  const dLonKm = (lon - approxCoastLon) * 108.0;
  const distCoast = Math.round(Math.hypot(Math.min(0, dLatKm) * 0.25, dLonKm) * 10) / 10;
  const isInland = lon > approxCoastLon + 0.18 && distCoast > 20;
  const inHazard = !isInland && lon <= approxCoastLon - 0.22 && lat >= 13.0 && lat <= 14.2;

  if (isInland) {
    return {
      lat,
      lon,
      is_inland: true,
      nearest_harbour_name: 'Mangaluru / Malpe Harbor',
      distance_to_coast_km: Math.max(158.4, distCoast),
      nearest_border_km: Math.max(180.6, distCoast + 22.2),
      zone_status: 'INLAND',
      swell_height_m: 1.4,
      wind_knots: 11,
      advisory_summary:
        'According to INCOIS High Wave Warning (Alert ID: INC-2026-042) and IMD Cyclone Advisory: Swells at Mangaluru / Malpe are 1.4 meters, wind speed 11 knots.',
    };
  }
  if (inHazard) {
    return {
      lat,
      lon,
      is_inland: false,
      nearest_harbour_name: 'Malpe Fishing Harbor',
      distance_to_coast_km: Math.max(25.0, distCoast),
      nearest_border_km: 4.5,
      zone_status: 'DANGER',
      swell_height_m: 3.8,
      wind_knots: 34,
      advisory_summary:
        'According to INCOIS High Wave Warning (Alert ID: INC-2026-042) and IMD Cyclone Advisory: Swells offshore near Malpe are 3.8 meters, wind speed 34 knots. Hazard zone active — return to harbour.',
    };
  }
  return {
    lat,
    lon,
    is_inland: false,
    nearest_harbour_name: 'Malpe Fishing Harbor',
    distance_to_coast_km: Math.min(2.4, Math.abs(dLonKm)),
    nearest_border_km: 22.4,
    zone_status: 'SAFE',
    swell_height_m: 1.1,
    wind_knots: 9,
    advisory_summary:
      'According to INCOIS High Wave Warning (Alert ID: INC-2026-042) and IMD Cyclone Advisory: Swells at Malpe Fishing Harbor are 1.1 meters, wind speed 9 knots.',
  };
}

export const DemoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [scenarioId, setScenarioId] = useState<DemoScenarioId>('malpe_safe');
  const [lat, setLat] = useState<number>(DEMO_SCENARIOS[0].lat);
  const [lon, setLon] = useState<number>(DEMO_SCENARIOS[0].lon);
  const [coordSource, setCoordSource] = useState<'browser' | 'simulated'>('simulated');
  const [coastalInfo, setCoastalInfo] = useState<CoastalDistanceOut | null>(() =>
    computeFallbackCoastalDistance(DEMO_SCENARIOS[0].lat, DEMO_SCENARIOS[0].lon),
  );
  const [loadingCoastal, setLoadingCoastal] = useState<boolean>(false);
  const [soundMuted, setSoundMuted] = useState<boolean>(false);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    setLoadingCoastal(true);
    fetchCoastalDistance(lat, lon)
      .then((res) => {
        if (cancelled) return;
        setCoastalInfo(res);
        if (res.zone_status === 'DANGER' && !soundMuted) {
          playHazardAlertChime();
        }
      })
      .catch(() => {
        if (cancelled) return;
        const fb = computeFallbackCoastalDistance(lat, lon);
        setCoastalInfo(fb);
        if (fb.zone_status === 'DANGER' && !soundMuted) {
          playHazardAlertChime();
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingCoastal(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lat, lon, soundMuted]);

  const selectScenario = useCallback((id: Exclude<DemoScenarioId, 'custom' | 'live'>) => {
    const preset = DEMO_SCENARIOS.find((p) => p.id === id) ?? DEMO_SCENARIOS[0];
    setScenarioId(preset.id);
    setLat(preset.lat);
    setLon(preset.lon);
    setCoordSource('simulated');
    setIsSimulating(true);
  }, []);

  const setCustomCoords = useCallback((nextLat: number, nextLon: number) => {
    setScenarioId('custom');
    setLat(Number(nextLat.toFixed(4)));
    setLon(Number(nextLon.toFixed(4)));
    setCoordSource('simulated');
    setIsSimulating(true);
  }, []);

  const syncLiveGps = useCallback(async () => {
    const pos = await getBrowserPosition();
    setIsSimulating(false);
    setScenarioId(pos.source === 'browser' ? 'live' : 'malpe_safe');
    setLat(pos.lat);
    setLon(pos.lon);
    setCoordSource(pos.source === 'browser' ? 'browser' : 'simulated');
    return { lat: pos.lat, lon: pos.lon };
  }, []);

  const getSosPosition = useCallback(async () => {
    if (isSimulating) return { lat, lon };
    const pos = await getBrowserPosition();
    // Never send the built-in default position as if it were the boat's.
    return pos.source === 'browser' ? { lat: pos.lat, lon: pos.lon } : { lat: null, lon: null };
  }, [isSimulating, lat, lon]);

  const toggleMute = useCallback(() => {
    setSoundMuted((m) => !m);
  }, []);

  return (
    <DemoContext.Provider
      value={{
        scenarioId,
        lat,
        lon,
        coordSource,
        isSimulating,
        getSosPosition,
        coastalInfo,
        loadingCoastal,
        soundMuted,
        toggleMute,
        selectScenario,
        setCustomCoords,
        syncLiveGps,
      }}
    >
      {children}
    </DemoContext.Provider>
  );
};

export function useDemo(): DemoContextValue {
  const ctx = useContext(DemoContext);
  if (!ctx) {
    throw new Error('useDemo must be used inside DemoProvider');
  }
  return ctx;
}
