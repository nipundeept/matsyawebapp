import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Compass,
  MapPin,
  Radio,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DEMO_SCENARIOS, useDemo } from '../context/DemoContext';
import { useDemoPanelVisible } from '../context/demoMode';

export const DemoSimulationPanel: React.FC = () => {
  const panelVisible = useDemoPanelVisible();
  const {
    scenarioId,
    lat,
    lon,
    coastalInfo,
    loadingCoastal,
    soundMuted,
    toggleMute,
    selectScenario,
    setCustomCoords,
    syncLiveGps,
  } = useDemo();
  const [expanded, setExpanded] = useState(false);

  const status = coastalInfo?.zone_status ?? 'SAFE';

  const statusPill =
    status === 'DANGER'
      ? {
          bg: 'bg-red-600 text-white animate-pulse',
          label: 'DANGER · RED ZONE',
          icon: ShieldAlert,
        }
      : status === 'CAUTION'
        ? {
            bg: 'bg-amber-500 text-white',
            label: 'CAUTION · BORDER NEAR',
            icon: AlertTriangle,
          }
        : status === 'INLAND'
          ? {
              bg: 'bg-sky-700 text-white',
              label: 'INLAND LOCATION',
              icon: MapPin,
            }
          : {
              bg: 'bg-emerald-600 text-white',
              label: 'SAFE HARBOR ZONE',
              icon: ShieldCheck,
            };

  const StatusIcon = statusPill.icon;

  // Hidden only if someone opted out with `?demo=0` (see context/demoMode.ts).
  if (!panelVisible) return null;

  // Collapsed: a small chip so it no longer covers page content on phones.
  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        aria-label="Open Demo Simulation Panel"
        className={`fixed top-[76px] md:top-[134px] right-2 z-[450] inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold shadow-lg border border-white/60 ${statusPill.bg}`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
        <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Demo Sim</span>
      </button>
    );
  }

  return (
    <aside
      aria-label="Demo Simulation Panel"
      className="fixed top-20 md:top-[134px] right-3 z-[450] w-[320px] max-w-[calc(100vw-1.5rem)] rounded-xl border-2 border-slate-300 bg-white/95 backdrop-blur shadow-2xl text-slate-900 overflow-hidden max-h-[calc(100dvh-10rem)] overflow-y-auto"
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 bg-slate-900 text-white px-3 py-2.5">
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="flex items-center gap-2 text-left flex-1 min-w-0 font-bold text-xs tracking-wide"
        >
          <SlidersHorizontal className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="truncate">Demo Simulation Panel</span>
          {expanded ? <ChevronUp className="w-4 h-4 ml-auto" /> : <ChevronDown className="w-4 h-4 ml-auto" />}
        </button>
        <button
          type="button"
          onClick={toggleMute}
          title={soundMuted ? 'Unmute hazard chime' : 'Mute hazard chime'}
          className="p-1 rounded hover:bg-white/15"
        >
          {soundMuted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-sky-300" />}
        </button>
      </div>

      {/* Live Status Strip (Always Visible) */}
      <div className={`px-3 py-1.5 flex items-center justify-between text-xs font-extrabold ${statusPill.bg}`}>
        <span className="inline-flex items-center gap-1.5">
          <StatusIcon className="w-4 h-4" />
          {statusPill.label}
        </span>
        <span className="tabular-nums">
          {coastalInfo ? `${coastalInfo.swell_height_m.toFixed(1)}m · ${coastalInfo.wind_knots.toFixed(0)}kt` : '...'}
        </span>
      </div>

      {expanded && (
        <div className="p-3 space-y-3 text-xs">
          {/* Scenario Selector Dropdown */}
          <div>
            <label
              htmlFor="demo-scenario-select"
              className="block font-bold text-slate-700 uppercase tracking-wider text-[11px] mb-1"
            >
              Current Location Scenario
            </label>
            <select
              id="demo-scenario-select"
              value={scenarioId === 'custom' || scenarioId === 'live' ? '' : scenarioId}
              onChange={(e) => {
                if (e.target.value) {
                  selectScenario(e.target.value as 'malpe_safe' | 'offshore_danger' | 'mysuru_inland');
                }
              }}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-slate-50 font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              {DEMO_SCENARIOS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
              {(scenarioId === 'custom' || scenarioId === 'live') && (
                <option value="">
                  {scenarioId === 'live' ? 'Live Device GPS' : 'Custom Coordinates'}
                </option>
              )}
            </select>
          </div>

          {/* One-click Preset Buttons */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => selectScenario('malpe_safe')}
              className={`px-2 py-1.5 rounded-md font-bold border text-[11px] transition ${
                scenarioId === 'malpe_safe'
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              Safe (Malpe)
            </button>
            <button
              type="button"
              onClick={() => selectScenario('offshore_danger')}
              className={`px-2 py-1.5 rounded-md font-bold border text-[11px] transition ${
                scenarioId === 'offshore_danger'
                  ? 'bg-red-600 text-white border-red-700'
                  : 'bg-red-50 text-red-800 border-red-200 hover:bg-red-100'
              }`}
            >
              Danger Zone
            </button>
            <button
              type="button"
              onClick={() => selectScenario('mysuru_inland')}
              className={`px-2 py-1.5 rounded-md font-bold border text-[11px] transition ${
                scenarioId === 'mysuru_inland'
                  ? 'bg-sky-700 text-white border-sky-800'
                  : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
              }`}
            >
              Mysuru Test
            </button>
          </div>

          {/* Custom Coordinate Sliders */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-2">
            <div className="flex items-center justify-between font-bold text-slate-700">
              <span>Custom Coordinates</span>
              <button
                type="button"
                onClick={() => syncLiveGps()}
                className="text-sky-700 hover:underline inline-flex items-center gap-1"
              >
                <Radio className="w-3 h-3" /> Live GPS
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] font-bold text-slate-500">Lat ({lat.toFixed(4)})</span>
                <input
                  type="number"
                  step="0.01"
                  value={lat}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) setCustomCoords(v, lon);
                  }}
                  className="w-full mt-0.5 px-2 py-1 rounded border border-slate-300 bg-white font-mono text-xs"
                />
                <input
                  type="range"
                  min={11.5}
                  max={15.5}
                  step={0.01}
                  value={Math.min(15.5, Math.max(11.5, lat))}
                  onChange={(e) => setCustomCoords(parseFloat(e.target.value), lon)}
                  className="w-full mt-1 accent-sky-700"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-bold text-slate-500">Lon ({lon.toFixed(4)})</span>
                <input
                  type="number"
                  step="0.01"
                  value={lon}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) setCustomCoords(lat, v);
                  }}
                  className="w-full mt-0.5 px-2 py-1 rounded border border-slate-300 bg-white font-mono text-xs"
                />
                <input
                  type="range"
                  min={73.5}
                  max={77.5}
                  step={0.01}
                  value={Math.min(77.5, Math.max(73.5, lon))}
                  onChange={(e) => setCustomCoords(lat, parseFloat(e.target.value))}
                  className="w-full mt-1 accent-sky-700"
                />
              </label>
            </div>
          </div>

          {coastalInfo && (
            <p className="rounded-lg border border-slate-200 p-2 font-bold text-slate-700">
              Simulated conditions:{' '}
              {status === 'DANGER'
                ? `active cyclone warning · maritime boundary ${coastalInfo.nearest_border_km.toFixed(1)} km`
                : status === 'CAUTION'
                  ? 'maritime boundary near'
                  : status === 'INLAND'
                    ? 'on land, no sea hazard at this position'
                    : 'weather clear'}
            </p>
          )}

          {/* PostGIS Distance Metrics */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-1">
            <div className="flex items-center justify-between font-bold text-slate-700">
              <span className="inline-flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 text-sky-700" />
                Coast Distance (PostGIS)
              </span>
              <span className="tabular-nums text-slate-900">
                {loadingCoastal ? '...' : `${coastalInfo?.distance_to_coast_km.toFixed(1) ?? '—'} km`}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600 font-semibold">
              <span>{coastalInfo?.is_inland ? 'Marine Boundary Dist' : 'Border Proximity'}</span>
              <span className="tabular-nums">
                {loadingCoastal ? '...' : `${coastalInfo?.nearest_border_km.toFixed(1) ?? '—'} km`}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 pt-0.5">
              Nearest Harbour: <strong className="text-slate-900">{coastalInfo?.nearest_harbour_name ?? 'Malpe'}</strong>
            </p>
          </div>
        </div>
      )}
    </aside>
  );
};
