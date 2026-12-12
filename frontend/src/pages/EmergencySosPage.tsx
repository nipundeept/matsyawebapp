import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CloudLightning,
  LifeBuoy,
  PhoneCall,
  ShieldAlert,
  Waves,
  Wrench,
} from 'lucide-react';
import { useDemo } from '../context/DemoContext';
import { useLanguage } from '../context/LanguageContext';
import {
  cancelSos,
  extractApiError,
  fetchHelplines,
  getAuthToken,
  getBrowserPosition,
  triggerSos,
  type GeoPositionState,
  type HelplineOut,
  type SosEventOut,
} from '../services/api';
import { openExternalUrl } from '../utils/externalLinks';
import { useOnlineStatus } from '../utils/offlineCache';

// Use lucide-react valid exports (Wrench / HeartPulse / Waves / CloudLightning) cleanly
export const EmergencySosPage: React.FC = () => {
  const { lang, t, speakText } = useLanguage();
  const { lat: demoLat, lon: demoLon, coordSource } = useDemo();
  const isOnline = useOnlineStatus();
  const [coords, setCoords] = useState<GeoPositionState>({
    lat: demoLat,
    lon: demoLon,
    source: coordSource === 'browser' ? 'browser' : 'fallback',
  });
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [customNote, setCustomNote] = useState<string>('');
  const [confirmingSos, setConfirmingSos] = useState(false);
  const [activeSos, setActiveSos] = useState<SosEventOut | null>(null);
  const [helplines, setHelplines] = useState<HelplineOut[]>([]);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setCoords({
      lat: demoLat,
      lon: demoLon,
      source: coordSource === 'browser' ? 'browser' : 'fallback',
    });
  }, [demoLat, demoLon, coordSource]);

  useEffect(() => {
    let cancelled = false;
    fetchHelplines(lang)
      .then((list) => {
        if (!cancelled) setHelplines(list);
      })
      .catch(() => {
        // Helplines fall back to 1554 Coast Guard notice
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  const handleDispatchSos = async () => {
    setConfirmingSos(false);
    setSending(true);
    setErrorMsg(null);
    const fullNote = [selectedTemplate, customNote.trim()].filter(Boolean).join(' — ') || undefined;

    try {
      const livePos = await getBrowserPosition().catch(() => null);
      const live =
        livePos && livePos.source === 'browser'
          ? livePos
          : { lat: demoLat, lon: demoLon, source: 'fallback' as const };
      setCoords(live);
      const sos = await triggerSos({
        lat: live.lat,
        lon: live.lon,
        note: fullNote,
      });
      setActiveSos(sos);
      speakText(sos.notified_contacts_count > 0 ? t.sosSentOk : t.sosNoneReached);
    } catch (err) {
      const msg = extractApiError(err);
      setActiveSos(null);
      const detail =
        !getAuthToken() || msg.includes('401')
          ? 'Sign in to alert your emergency contacts, or tap Call 1554 immediately.'
          : `${msg} — Tap Call 1554 immediately if cellular voice is available.`;
      setErrorMsg(`${t.sosFailed} ${detail}`);
      speakText(t.sosFailed);
    } finally {
      setSending(false);
    }
  };

  const handleCancelSos = async () => {
    if (!activeSos) return;
    setSending(true);
    try {
      const updated = await cancelSos(activeSos.id);
      setActiveSos(updated);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setSending(false);
    }
  };

  const handleTemplateSelect = (templateTitle: string) => {
    setSelectedTemplate(templateTitle);
    setCustomNote(templateTitle);
  };

  const templates = [
    {
      title: t.tplEngineTitle,
      sub: t.tplEngineSub,
      icon: Wrench,
      tone: 'border-amber-caution bg-caution-container/40 hover:bg-caution-container',
      iconClass: 'text-caution',
    },
    {
      title: t.tplMedicalTitle,
      sub: t.tplMedicalSub,
      icon: LifeBuoy,
      tone: 'border-error bg-error-container/40 hover:bg-error-container',
      iconClass: 'text-error',
    },
    {
      title: t.tplFloodTitle,
      sub: t.tplFloodSub,
      icon: Waves,
      tone: 'border-error bg-error-container/40 hover:bg-error-container',
      iconClass: 'text-error',
    },
    {
      title: t.tplStormTitle,
      sub: t.tplStormSub,
      icon: CloudLightning,
      tone: 'border-outline-variant bg-surface-container-low hover:bg-secondary-container',
      iconClass: 'text-primary',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-gutter-md pt-gutter-lg space-y-gutter-lg">
      {/* Urgent Distress Header Card */}
      <div className="bg-error-container border-2 border-error rounded-xl p-6 text-center shadow-sm">
        <div className="w-16 h-16 rounded-full bg-error text-on-error mx-auto flex items-center justify-center shadow">
          <ShieldAlert className="w-9 h-9" aria-hidden="true" />
        </div>
        <h1 className="font-display text-headline-lg font-extrabold text-on-error-container mt-3">
          {t.sosTitle}
        </h1>
        <p className="text-body-lg text-on-error-container/90 font-semibold mt-1">
          {t.sosSubtitle}
        </p>

        <p className="mt-2 inline-block px-3 py-1 rounded-full bg-white text-on-error-container text-label-md font-bold tabular-nums">
          {t.gpsLabel}: {coords.lat.toFixed(4)}° N, {coords.lon.toFixed(4)}° E (
          {coords.source === 'browser' ? 'Live GPS' : 'Active Vessel Location'})
        </p>

        <div className="mt-4 max-w-xl mx-auto">
          <input
            type="text"
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder={t.sosNotePlaceholder}
            className="w-full min-h-[48px] px-4 py-2 rounded-lg border border-error/40 bg-white text-body-md font-medium text-on-surface focus:outline-none focus:ring-2 focus:ring-error"
          />
        </div>

        {!isOnline && (
          <div
            role="alert"
            className="mt-3 p-3 rounded-lg bg-amber-100 border border-amber-400 text-amber-950 text-sm font-bold"
          >
            No mobile internet detected. If SOS fails, tap Call 1554 (Coast Guard) or use VHF Channel 16 / EPIRB.
          </div>
        )}

        {!confirmingSos ? (
          <button
            type="button"
            onClick={() => setConfirmingSos(true)}
            disabled={sending}
            className="mt-5 w-full max-w-md mx-auto bg-crimson-danger text-on-error font-display text-headline-md font-extrabold py-5 px-6 rounded-xl shadow-lg hover:bg-red-700 active:scale-95 transition flex items-center justify-center gap-3 min-h-[72px] disabled:opacity-70"
          >
            <ShieldAlert className="w-7 h-7" aria-hidden="true" />
            <span>{sending ? t.sosSendingBtn : t.sosSendBtn}</span>
          </button>
        ) : (
          <div
            role="dialog"
            aria-label="Confirm Emergency SOS"
            className="mt-5 max-w-md mx-auto bg-white border-2 border-error rounded-xl p-4 shadow-xl space-y-3"
          >
            <p className="font-display text-title-lg font-extrabold text-error">
              Confirm Emergency SOS?
            </p>
            <p className="text-body-md text-on-surface font-semibold">
              This immediately alerts your emergency contacts with GPS ({coords.lat.toFixed(4)}° N,{' '}
              {coords.lon.toFixed(4)}° E)
              {selectedTemplate || customNote.trim()
                ? ` — "${[selectedTemplate, customNote.trim()].filter(Boolean).join(' — ')}"`
                : '.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleDispatchSos}
                disabled={sending}
                className="min-h-[52px] px-4 py-3 rounded-lg bg-crimson-danger text-on-error font-label font-extrabold shadow hover:bg-red-700"
              >
                {sending ? t.sosSendingBtn : 'YES, SEND SOS NOW'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingSos(false)}
                disabled={sending}
                className="min-h-[52px] px-4 py-3 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface font-label font-bold"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {activeSos && activeSos.status === 'ACTIVE' && (
          <div
            role="alert"
            className={`mt-4 p-4 rounded-xl border-2 font-bold space-y-2 ${
              activeSos.notified_contacts_count > 0
                ? 'bg-safe-container border-safe text-on-safe-container'
                : 'bg-white border-error text-error'
            }`}
          >
            <p>
              {activeSos.notified_contacts_count > 0
                ? `${t.sosSentOk} (${activeSos.notified_contacts_count})`
                : t.sosNoneReached}
            </p>
            {activeSos.nearest_harbour && (
              <p className="text-body-md font-bold">
                Nearest Harbor: {activeSos.nearest_harbour}
              </p>
            )}
            {activeSos.alert_message && (
              <p className="text-xs font-mono bg-white/80 p-2.5 rounded-lg border border-black/10 text-left break-words">
                {activeSos.alert_message}
              </p>
            )}
            {activeSos.lat == null && <p className="text-body-md">{t.sosNoLocationSent}</p>}
            <p className="text-body-md font-medium">{activeSos.disclaimer}</p>
            <button
              type="button"
              onClick={handleCancelSos}
              className="mt-1 min-h-[44px] px-4 py-2 rounded-md bg-white text-primary font-label font-bold border border-outline-variant"
            >
              {t.sosCancelBtn}
            </button>
          </div>
        )}

        {activeSos && activeSos.status === 'CANCELLED' && (
          <div className="mt-4 p-3 rounded-lg bg-white border border-outline-variant text-primary font-bold">
            SOS Cancelled at {new Date(activeSos.cancelled_at || activeSos.triggered_at).toLocaleTimeString()}
            {(activeSos.cancel_notified_contacts_count ?? 0) < activeSos.notified_contacts_count && (
              <p className="text-error mt-1">{t.sosCancelNotifyFailed}</p>
            )}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 p-3.5 rounded-lg bg-white border border-error text-error font-bold text-body-md flex items-center justify-center gap-2"
          >
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => void openExternalUrl('tel:1554')}
            className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2 rounded-lg bg-primary text-on-primary font-label font-bold"
          >
            <PhoneCall className="w-4 h-4" aria-hidden="true" />
            <span>Call 1554 (Coast Guard)</span>
          </button>
          <p className="text-label-md text-on-error-container font-bold">{t.sosCoastGuard}</p>
        </div>
      </div>

      {/* 4 One-Tap Distress Template Buttons */}
      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 shadow-sm">
        <h2 className="font-headline text-title-lg font-bold text-primary mb-4">
          {t.templatesHeading}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          {templates.map((tpl) => {
            const IconComponent = tpl.icon;
            const isSelected = selectedTemplate === tpl.title;
            return (
              <button
                key={tpl.title}
                type="button"
                onClick={() => handleTemplateSelect(tpl.title)}
                className={`border-2 rounded-xl p-5 text-left flex items-center gap-3 transition min-h-[84px] ${
                  isSelected ? 'ring-2 ring-error ' : ''
                }${tpl.tone}`}
              >
                <IconComponent className={`w-8 h-8 shrink-0 ${tpl.iconClass}`} aria-hidden="true" />
                <div>
                  <p className="text-title-md font-bold text-on-surface">{tpl.title}</p>
                  <p className="text-body-md text-on-surface-variant">{tpl.sub}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Verified Helplines from Backend */}
      {helplines.length > 0 && (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 shadow-sm">
          <h2 className="font-headline text-title-lg font-bold text-primary mb-3">
            {t.helplinesHeading}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {helplines.map((line) => (
              <button
                key={line.id}
                type="button"
                onClick={() => void openExternalUrl(`tel:${line.phone_number}`)}
                className="w-full text-left flex items-center justify-between p-4 rounded-lg border border-outline-variant hover:border-primary bg-surface-container-low min-h-[56px]"
              >
                <div>
                  <p className="font-bold text-on-surface">{line.name}</p>
                  <p className="text-label-sm text-secondary">{line.category.replace('_', ' ')}</p>
                </div>
                <span className="font-label font-extrabold text-primary tabular-nums flex items-center gap-1.5">
                  <PhoneCall className="w-4 h-4" aria-hidden="true" />
                  {line.phone_number}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
