import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CloudSun,
  Compass,
  Fish,
  Languages,
  Map as MapIcon,
  Mic,
  Navigation,
  Radio,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { useDemo } from '../context/DemoContext';
import { useLanguage } from '../context/LanguageContext';
import { DemoSimulationPanel } from '../components/DemoSimulationPanel';
import { StatusHero } from '../components/StatusHero';
import {
  extractApiError,
  fetchFishingZones,
  fetchLandingSites,
  fetchSiteStatus,
  fetchSiteSummary,
  type CompactSiteSummaryOut,
  type FishZoneOut,
  type LandingSiteOut,
  type SiteStatusResponse,
} from '../services/api';
import {
  formatCachedTimestamp,
  loadOfflineCache,
  saveOfflineCache,
  useOnlineStatus,
} from '../utils/offlineCache';

export const HomePage: React.FC = () => {
  const { lang, bilingual, toggleBilingual, t } = useLanguage();
  const { lat, lon, coastalInfo } = useDemo();
  const isOnline = useOnlineStatus();
  const [sites, setSites] = useState<LandingSiteOut[]>(() => loadOfflineCache<LandingSiteOut[]>('sites')?.data ?? []);
  const [siteStatus, setSiteStatus] = useState<SiteStatusResponse | null>(null);
  const [siteSummary, setSiteSummary] = useState<CompactSiteSummaryOut | null>(null);
  const [fishingZones, setFishingZones] = useState<FishZoneOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingCached, setUsingCached] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setErrorMsg(null);

      const cachedSites = loadOfflineCache<LandingSiteOut[]>('sites');
      if (!isOnline && cachedSites?.data?.length) {
        const siteId = cachedSites.data[0].id;
        const cachedStatus = loadOfflineCache<SiteStatusResponse>(`site_status_${siteId}_${lang}`);
        const cachedSum = loadOfflineCache<CompactSiteSummaryOut>(`site_summary_${siteId}_${lang}`);
        if (!cancelled) {
          setSites(cachedSites.data);
          setSiteStatus(cachedStatus?.data ?? null);
          setSiteSummary(cachedSum?.data ?? null);
          setUsingCached(true);
          setCachedAt(cachedStatus?.cachedAt ?? cachedSum?.cachedAt ?? cachedSites.cachedAt);
          setLoading(false);
        }
        return;
      }

      try {
        const [loadedSites, loadedZones] = await Promise.all([
          fetchLandingSites({ lat, lon }),
          fetchFishingZones().catch(() => [] as FishZoneOut[]),
        ]);
        if (cancelled) return;
        setSites(loadedSites);
        setFishingZones(loadedZones);
        saveOfflineCache('sites', loadedSites);

        if (loadedSites.length > 0) {
          const siteId = loadedSites[0].id;
          const prevSum = loadOfflineCache<CompactSiteSummaryOut>(`site_summary_${siteId}_${lang}`);
          const [status, sumRes] = await Promise.all([
            fetchSiteStatus(siteId, lang),
            fetchSiteSummary(siteId, lang, prevSum?.etag).catch(() => null),
          ]);
          if (!cancelled) {
            setSiteStatus(status);
            saveOfflineCache(`site_status_${siteId}_${lang}`, status);
            if (sumRes?.summary) {
              setSiteSummary(sumRes.summary);
              saveOfflineCache(`site_summary_${siteId}_${lang}`, sumRes.summary, sumRes.etag);
            } else if (sumRes?.notModified && prevSum?.data) {
              setSiteSummary(prevSum.data);
            }
            setUsingCached(false);
            setCachedAt(status.last_updated);
          }
        }
      } catch (err) {
        if (!cancelled) {
          const fallbackSites = loadOfflineCache<LandingSiteOut[]>('sites');
          if (fallbackSites?.data?.length) {
            const siteId = fallbackSites.data[0].id;
            const fallbackStatus = loadOfflineCache<SiteStatusResponse>(`site_status_${siteId}_${lang}`);
            const fallbackSum = loadOfflineCache<CompactSiteSummaryOut>(`site_summary_${siteId}_${lang}`);
            setSites(fallbackSites.data);
            setSiteStatus(fallbackStatus?.data ?? null);
            setSiteSummary(fallbackSum?.data ?? null);
            setUsingCached(true);
            setCachedAt(fallbackStatus?.cachedAt ?? fallbackSum?.cachedAt ?? fallbackSites.cachedAt);
          }
          setErrorMsg(extractApiError(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [lang, lat, lon, isOnline]);

  const primarySite = sites[0];
  const zoneStatus = coastalInfo?.zone_status;
  const currentRisk =
    zoneStatus === 'DANGER'
      ? 'NO_GO'
      : zoneStatus === 'CAUTION'
        ? 'CAUTION'
        : siteStatus?.current_status?.risk_level ?? siteSummary?.risk_level;

  // Reasons are backend-localized text; the zone advisory (also from the backend) leads when a hazard is active.
  const heroReasons = [
    ...(zoneStatus === 'DANGER' || zoneStatus === 'CAUTION'
      ? [coastalInfo?.advisory_summary ?? '']
      : []),
    ...(siteStatus?.current_status?.reasons_localized ?? []),
  ].filter((reason) => reason.trim().length > 0);

  const vesselRiskBadge = (() => {
    if (currentRisk === 'NO_GO' || zoneStatus === 'DANGER') {
      return {
        label: 'DANGER · CYCLONE RED ZONE',
        classes: 'bg-red-600 text-white border-red-700 animate-pulse',
        dot: 'bg-white',
      };
    }
    if (zoneStatus === 'INLAND') {
      return {
        label: `INLAND (${coastalInfo?.distance_to_coast_km.toFixed(0)} km from coast)`,
        classes: 'bg-sky-100 text-sky-900 border-sky-400',
        dot: 'bg-sky-600',
      };
    }
    if (currentRisk === 'CAUTION') {
      return {
        label: 'CAUTION',
        classes: 'bg-caution-container text-on-caution-container border-amber-caution',
        dot: 'bg-amber-caution',
      };
    }
    return {
      label: t.vesselBadge,
      classes: 'bg-safe-container text-on-safe-container border-safe/30',
      dot: 'bg-emerald-safe',
    };
  })();

  const formattedCoords = `${lat.toFixed(4)}° N, ${lon.toFixed(4)}° E · ${
    coastalInfo?.nearest_harbour_name ?? primarySite?.name ?? 'Malpe Harbor'
  }`;

  const cards = [
    {
      to: '/live-tracking',
      title: t.cardLiveTitle,
      desc: t.cardLiveDesc,
      sub: t.cardLiveSub,
      badge: t.cardLiveBadge,
      icon: MapIcon,
      containerClass:
        'bg-surface-container-lowest border-2 border-outline-variant hover:border-primary',
      iconWrapClass: 'bg-safe-container text-safe',
      badgeClass: 'bg-safe-container text-on-safe-container',
      subClass: 'text-secondary',
      titleClass: 'text-on-surface',
      descClass: 'text-on-surface-variant',
    },
    {
      to: '/sea-weather',
      title: t.cardWeatherTitle,
      desc: t.cardWeatherDesc,
      sub: t.cardWeatherSub,
      badge: currentRisk ? `${currentRisk} Advisory` : t.cardWeatherBadge,
      icon: CloudSun,
      containerClass:
        'bg-surface-container-lowest border-2 border-outline-variant hover:border-amber-caution',
      iconWrapClass: 'bg-caution-container text-caution',
      badgeClass: 'bg-caution-container text-on-caution-container',
      subClass: 'text-secondary',
      titleClass: 'text-on-surface',
      descClass: 'text-on-surface-variant',
    },
    {
      to: '/safe-route',
      title: t.cardRouteTitle,
      desc: t.cardRouteDesc,
      sub: t.cardRouteSub,
      badge: primarySite ? `${primarySite.name}` : t.cardRouteBadge,
      icon: Compass,
      containerClass:
        'bg-surface-container-lowest border-2 border-outline-variant hover:border-primary',
      iconWrapClass: 'bg-primary-container text-primary',
      badgeClass: 'bg-secondary-container text-on-secondary-container',
      subClass: 'text-secondary',
      titleClass: 'text-on-surface',
      descClass: 'text-on-surface-variant',
    },
    {
      to: '/voice-guide',
      title: t.cardVoiceTitle,
      desc: t.cardVoiceDesc,
      sub: t.cardVoiceSub,
      badge: t.cardVoiceBadge,
      icon: Mic,
      containerClass:
        'bg-surface-container-lowest border-2 border-outline-variant hover:border-primary',
      iconWrapClass: 'bg-primary text-on-primary',
      badgeClass: 'bg-primary-container text-on-primary-container',
      subClass: 'text-secondary',
      titleClass: 'text-on-surface',
      descClass: 'text-on-surface-variant',
    },
    {
      to: '/emergency-sos',
      title: t.cardSosTitle,
      desc: t.cardSosDesc,
      sub: t.cardSosSub,
      badge: t.cardSosBadge,
      icon: ShieldAlert,
      containerClass: 'bg-error-container border-2 border-error hover:bg-red-100',
      iconWrapClass: 'bg-error text-on-error',
      badgeClass: 'bg-error text-on-error',
      subClass: 'text-on-error-container',
      titleClass: 'text-on-error-container',
      descClass: 'text-on-error-container/90',
    },
    {
      to: '/shore-monitor',
      title: t.cardShoreTitle,
      desc: t.cardShoreDesc,
      sub: t.cardShoreSub,
      badge: sites.length > 0 ? `${sites.length} Coastal Sites` : t.cardShoreBadge,
      icon: Radio,
      containerClass:
        'bg-surface-container-lowest border-2 border-outline-variant hover:border-primary',
      iconWrapClass: 'bg-secondary-container text-primary',
      badgeClass: 'bg-surface-container-low text-on-surface',
      subClass: 'text-secondary',
      titleClass: 'text-on-surface',
      descClass: 'text-on-surface-variant',
    },
    {
      to: '/fishing-zones',
      title: t.cardFishTitle,
      desc: t.cardFishDesc,
      sub: t.cardFishSub,
      badge: fishingZones.length > 0 ? `${fishingZones.length} ${t.cardFishBadge}` : t.cardFishBadge,
      icon: Fish,
      containerClass:
        'bg-surface-container-lowest border-2 border-outline-variant hover:border-emerald-safe',
      iconWrapClass: 'bg-safe-container text-emerald-safe',
      badgeClass: 'bg-safe-container text-on-safe-container',
      subClass: 'text-secondary',
      titleClass: 'text-on-surface',
      descClass: 'text-on-surface-variant',
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-gutter-md pt-gutter-lg space-y-gutter-lg">
      <DemoSimulationPanel />

      {zoneStatus === 'DANGER' && (
        <div
          role="alert"
          className="rounded-xl border-2 border-red-700 bg-red-600 text-white p-4 shadow-lg animate-pulse flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-7 h-7 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-extrabold text-sm uppercase tracking-wider">
                HIGH-SWELL CYCLONE HAZARD ACTIVE
              </p>
              <p className="text-sm font-semibold">{coastalInfo?.advisory_summary}</p>
            </div>
          </div>
          <Link
            to="/safe-route"
            className="px-4 py-2 rounded-lg bg-white text-red-700 font-extrabold text-xs shadow hover:bg-red-50"
          >
            Route to Safe Harbour →
          </Link>
        </div>
      )}

      {zoneStatus === 'INLAND' && coastalInfo && (
        <div className="rounded-xl border border-sky-300 bg-sky-50 text-sky-950 p-4 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
          <span>
            📍 Inland Position ({coastalInfo.distance_to_coast_km.toFixed(1)} km from{' '}
            {coastalInfo.nearest_harbour_name} · Marine boundary:{' '}
            {coastalInfo.nearest_border_km.toFixed(1)} km).
          </span>
          <span className="text-xs font-bold text-sky-800">{coastalInfo.advisory_summary}</span>
        </div>
      )}

      {/* Hero Banner & Bilingual Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg font-extrabold text-primary">
            {t.heroTitle}
          </h1>
          <p className="text-body-lg text-on-surface-variant mt-1">{t.heroSub}</p>
        </div>

        <button
          type="button"
          onClick={toggleBilingual}
          aria-pressed={bilingual}
          className={`flex items-center gap-2 border rounded-md px-4 py-2.5 shadow-sm text-label-md font-bold min-h-[48px] transition ${
            bilingual
              ? 'bg-primary text-on-primary border-primary'
              : 'bg-surface-container-lowest text-on-surface border-outline-variant hover:bg-surface-container-low'
          }`}
        >
          <Languages className="w-5 h-5" aria-hidden="true" />
          <span>{t.toggleSubtitles}</span>
        </button>
      </div>

      <StatusHero
        risk={currentRisk}
        loading={loading}
        siteName={primarySite?.name}
        reasons={heroReasons}
        isOfficial={siteStatus?.current_status?.is_official}
        source={siteStatus?.current_status?.source}
        lastUpdated={siteStatus?.current_status?.last_updated ?? siteStatus?.last_updated}
        disclaimer={siteStatus?.current_status?.disclaimer ?? siteStatus?.disclaimer}
        slots={siteStatus?.slots_3day}
      />

      {errorMsg && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-lg bg-caution-container text-on-caution-container border border-amber-caution text-body-md font-semibold"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>
              {usingCached
                ? `Last updated: ${formatCachedTimestamp(siteStatus?.last_updated ?? siteSummary?.last_updated ?? cachedAt)}`
                : errorMsg}
              {siteStatus?.current_status?.source || siteSummary?.source
                ? ` · Source: ${siteStatus?.current_status?.source ?? siteSummary?.source}`
                : ''}
            </span>
          </div>
          <span className="text-xs font-bold">
            {siteStatus?.disclaimer ?? siteSummary?.disclaimer ?? 'Follow official warnings.'}
          </span>
        </div>
      )}

      {/* Vessel Readiness Strip */}
      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-safe-container text-safe flex items-center justify-center shrink-0">
            <Navigation className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-label-md uppercase tracking-wider text-outline font-bold">
              {t.vesselStatusLabel}
            </p>
            <p className="text-title-lg font-bold text-on-surface">
              {primarySite
                ? `${primarySite.name} (${primarySite.district})`
                : t.vesselName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-label-md font-bold border ${vesselRiskBadge.classes}`}
          >
            <span className={`w-2.5 h-2.5 rounded-full ${vesselRiskBadge.dot}`} />
            {loading ? t.loadingLabel : vesselRiskBadge.label}
          </span>
          <span className="text-body-md font-semibold tabular-nums text-on-surface-variant flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-safe" aria-hidden="true" />
            {formattedCoords}
          </span>
        </div>
      </div>

      {/* 6 Large High-Contrast Launcher Cards */}
      <section aria-label="Main Safety Modules" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
        {cards.map((card) => {
          const IconComponent = card.icon;
          return (
            <Link
              key={card.to}
              to={card.to}
              className={`group rounded-xl p-6 shadow-sm transition-all flex flex-col justify-between min-h-[192px] active:scale-[0.99] ${card.containerClass}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`w-14 h-14 rounded-lg flex items-center justify-center shrink-0 ${card.iconWrapClass}`}
                >
                  <IconComponent className="w-8 h-8" aria-hidden="true" />
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-label-sm font-bold ${card.badgeClass}`}
                >
                  {card.badge}
                </span>
              </div>

              <div className="mt-5">
                <h2 className={`font-headline text-headline-md font-bold ${card.titleClass}`}>
                  {card.title}
                </h2>
                {bilingual && (
                  <p className={`text-sm font-semibold mt-0.5 ${card.subClass}`}>{card.sub}</p>
                )}
                <p className={`text-body-md mt-1.5 ${card.descClass}`}>{card.desc}</p>
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
};
