import React, { useEffect, useState } from 'react';
import { Siren } from 'lucide-react';
import { fetchActiveSos, type ActiveSosOut } from '../services/api';

const POLL_MS = 5000;

/** Real SOS incidents from the backend, newest first. Keeps the last list if a poll fails. */
export function useActiveSos(): ActiveSosOut[] {
  const [items, setItems] = useState<ActiveSosOut[]>([]);
  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetchActiveSos()
        .then((list) => {
          if (!cancelled) setItems(list);
        })
        .catch(() => {});
    load();
    const timer = window.setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);
  return items;
}

export const LiveSosBeacons: React.FC<{
  items: ActiveSosOut[];
  onFocus: (coords: [number, number]) => void;
}> = ({ items, onFocus }) => {
  if (items.length === 0) return null;
  return (
    <section aria-label="Live SOS beacons" className="rounded-xl border-2 border-error bg-error-container p-4 space-y-2">
      <h2 className="flex items-center gap-2 font-extrabold text-on-error-container">
        <Siren className="w-5 h-5 animate-pulse" aria-hidden="true" />
        LIVE SOS BEACONS ({items.length})
      </h2>
      {items.map((sos) => (
        <button
          key={sos.id}
          type="button"
          disabled={sos.lat == null}
          onClick={() => sos.lat != null && sos.lon != null && onFocus([sos.lat, sos.lon])}
          className="w-full text-left rounded-lg bg-white border border-error/40 p-3 text-sm font-semibold text-on-surface"
        >
          {sos.display_name ?? 'Unknown vessel'} {sos.vessel_id ? `(${sos.vessel_id})` : ''} ·{' '}
          {new Date(sos.triggered_at).toLocaleTimeString()} ·{' '}
          {sos.lat != null && sos.lon != null
            ? `${sos.lat.toFixed(4)}, ${sos.lon.toFixed(4)}`
            : 'no GPS fix'}
          {sos.note ? ` · ${sos.note}` : ''}
        </button>
      ))}
    </section>
  );
};
