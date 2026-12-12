import React from 'react';
import { CheckCircle2, Radio } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { ChannelStatus, SosEventOut } from '../services/api';

const PILL: Record<ChannelStatus, { label: string; classes: string }> = {
  sent: { label: 'handed to Twilio', classes: 'bg-safe-container text-on-safe-container' },
  failed: { label: 'failed', classes: 'bg-error-container text-on-error-container' },
  dry_run: { label: 'not sent (Twilio not set up)', classes: 'bg-caution-container text-on-caution-container' },
  invalid_number: { label: 'invalid number', classes: 'bg-error-container text-on-error-container' },
};

const ChannelPill: React.FC<{ channel: string; status: ChannelStatus; error?: string | null }> = ({
  channel,
  status,
  error,
}) => (
  <span
    title={error ?? undefined}
    className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${PILL[status].classes}`}
  >
    {channel}: {PILL[status].label}
  </span>
);

/** What actually happened for one active SOS. Delivery is never claimed beyond the API result. */
export const SosConfirmation: React.FC<{ sos: SosEventOut; onCancel: () => void }> = ({
  sos,
  onCancel,
}) => {
  const { t } = useLanguage();
  const deliveries = sos.contact_deliveries ?? [];
  const reached = sos.notified_contacts_count > 0;
  const problems = deliveries.flatMap((d) => [d.sms_error, d.whatsapp_error]).filter(Boolean);

  return (
    <div
      role="alert"
      className="mt-4 p-4 rounded-xl border-2 border-safe bg-white text-left text-on-surface space-y-3"
    >
      <p className="flex items-center gap-2 font-extrabold text-safe">
        <Radio className="w-5 h-5 shrink-0" aria-hidden="true" />
        SOS beacon ACTIVE on Shore Command
      </p>
      <p className="text-xs font-semibold tabular-nums break-all">
        Incident ID: {sos.id}
        <br />
        Logged: {new Date(sos.triggered_at).toLocaleString()}
        {sos.nearest_harbour ? ` · Nearest harbour: ${sos.nearest_harbour}` : ''}
      </p>

      <p className={`font-bold ${reached ? 'text-safe' : 'text-error'}`}>
        {reached ? `${t.sosSentOk} (${sos.notified_contacts_count})` : t.sosNoneReached}
      </p>

      {deliveries.length > 0 && (
        <ul className="space-y-2">
          {deliveries.map((d) => (
            <li key={`${d.source}-${d.phone}`} className="rounded-lg border border-outline-variant p-2.5">
              <p className="font-bold text-sm">
                {d.name ?? 'Emergency contact'} · <span className="tabular-nums">{d.phone}</span>
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <ChannelPill channel="SMS" status={d.sms_status} error={d.sms_error} />
                <ChannelPill channel="WhatsApp" status={d.whatsapp_status} error={d.whatsapp_error} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {problems.length > 0 && (
        <p className="text-xs font-medium text-on-surface-variant">
          Twilio: {Array.from(new Set(problems)).join(' · ')}
        </p>
      )}

      {sos.incident_logged && (
        <p className="flex items-center gap-2 text-sm font-bold">
          <CheckCircle2 className="w-4 h-4 text-safe shrink-0" aria-hidden="true" />
          Incident saved · +{sos.safety_points_awarded} safety points (total {sos.safety_points_total})
        </p>
      )}
      {sos.lat == null && <p className="text-sm">{t.sosNoLocationSent}</p>}
      <p className="text-sm font-medium">{sos.disclaimer}</p>
      <button
        type="button"
        onClick={onCancel}
        className="min-h-[44px] px-4 py-2 rounded-md bg-white text-primary font-label font-bold border border-outline-variant"
      >
        {t.sosCancelBtn}
      </button>
    </div>
  );
};
