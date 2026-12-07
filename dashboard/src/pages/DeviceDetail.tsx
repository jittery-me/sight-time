import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  apiFetch,
  jsonBody,
  localDate,
  type Site,
  type Usage,
  type Override,
  type Device,
} from '../lib/api';

function SiteIcon({ domain }: { domain: string }) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <span className="site-icon site-icon-fallback" aria-hidden="true">
        {domain.charAt(0).toUpperCase()}
      </span>
    );
  return (
    <img
      className="site-icon"
      src={`https://${domain}/favicon.ico`}
      alt=""
      width="20"
      height="20"
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

import DeviceSync from './DeviceSync';
export default function DeviceDetail() {
  const { id } = useParams();
  const [sites, setSites] = useState<Site[]>([]),
    [usage, setUsage] = useState<Usage[]>([]),
    [overrides, setOverrides] = useState<Override[]>([]);
  const [device, setDevice] = useState<Device>(),
    [domain, setDomain] = useState(''),
    [minutes, setMinutes] = useState(30),
    [extra, setExtra] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [status, setStatus] = useState(''),
    [dirty, setDirty] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setStatus('');
    setDirty(false);
    async function load(initial = false) {
      try {
        const [settings, records, devices] = await Promise.all([
          apiFetch<{ sites: Site[]; overrides: Override[] }>(`/settings/${id}?date=${localDate()}`),
          apiFetch<{ records: Usage[] }>(`/usage/${id}?date=${localDate()}`),
          apiFetch<{ devices: Device[] }>('/devices'),
        ]);
        if (cancelled) return;
        if (initial) setSites(settings.sites);
        setOverrides(settings.overrides);
        setUsage(records.records);
        setDevice(devices.devices.find((d) => d.id === id));
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load(true);
    const timer = setInterval(() => void load(), 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [id]);
  async function save() {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await apiFetch(`/settings/${id}`, { method: 'PUT', body: jsonBody({ sites }) });
      setDirty(false);
      setStatus('Limits saved. The device will receive them on its next sync.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function grant(site: Site) {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await apiFetch('/overrides', {
        method: 'POST',
        body: jsonBody({
          deviceId: id,
          domain: site.domain,
          extraMinutes: extra[site.domain] ?? 15,
          date: localDate(),
        }),
      });
      const result = await apiFetch<{ overrides: Override[] }>(
        `/overrides/${id}?date=${localDate()}`,
      );
      setOverrides(result.overrides);
      setStatus(`Extra time granted for ${site.domain}. It will arrive on the next device sync.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function add(event: FormEvent) {
    event.preventDefault();
    setError('');
    try {
      const url = new URL(domain.includes('://') ? domain : `https://${domain}`),
        host = url.hostname.toLowerCase().replace(/^www\./, '');
      if (
        !/^https?:$/.test(url.protocol) ||
        !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)
      )
        throw new Error('Enter a valid website domain.');
      if (sites.some((s) => s.domain === host)) throw new Error('This site is already configured.');
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440)
        throw new Error('Choose between 1 and 1440 minutes.');
      setSites([...sites, { domain: host, dailyMinutes: minutes }]);
      setDomain('');
      setDirty(true);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <Link className="back-link" to="/dashboard">
        ← All devices
      </Link>
      <div className="page-heading">
        <div>
          <p className="eyebrow">A BALANCED DAY</p>
          <h1>{device?.name ?? 'Device'}</h1>
          {device && <DeviceSync device={device} />}
          <p>Daily limits reset at midnight on your child’s device.</p>
        </div>
        <span className="badge">{localDate()}</span>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {status && (
        <p className="notice" role="status">
          {status}
        </p>
      )}
      {loading ? (
        <p role="status">Loading activity…</p>
      ) : (
        <>
          <section className="card">
            <div className="section-heading">
              <div>
                <h2>Site limits & today’s activity</h2>
                <p>
                  Time counts while browsing or playing media. Paused media gives the timer a break.
                </p>
              </div>
              <button className="primary" disabled={busy} onClick={() => void save()}>
                Save limits
              </button>
            </div>
            {dirty && <p className="unsaved">You have unsaved changes.</p>}
            {sites.length === 0 ? (
              <p className="empty-inline">No sites configured. Add one below to get started.</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Website</th>
                      <th>Daily minutes</th>
                      <th>Today’s usage</th>
                      <th>Extra time today</th>
                      <th>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sites.map((site, index) => {
                      const used = usage.find((u) => u.domain === site.domain)?.minutes ?? 0,
                        bonus = overrides
                          .filter((o) => o.domain === site.domain)
                          .reduce((sum, o) => sum + o.extraMinutes, 0),
                        total = site.dailyMinutes + bonus;
                      return (
                        <tr key={site.domain}>
                          <td>
                            <span className="site-name">
                              <SiteIcon domain={site.domain} />
                              <strong>{site.domain}</strong>
                            </span>
                            {bonus > 0 && <small>+{bonus} bonus minutes</small>}
                          </td>
                          <td>
                            <input
                              className="number"
                              aria-label={`Daily minutes for ${site.domain}`}
                              type="number"
                              min="1"
                              max="1440"
                              value={site.dailyMinutes}
                              onChange={(e) => {
                                setSites(
                                  sites.map((s, i) =>
                                    i === index
                                      ? { ...s, dailyMinutes: Number(e.target.value) }
                                      : s,
                                  ),
                                );
                                setDirty(true);
                              }}
                            />
                          </td>
                          <td>
                            <span>
                              {Math.floor(used)} / {total} min
                            </span>
                            <progress
                              aria-label={`Usage for ${site.domain}`}
                              max={total}
                              value={used}
                            />
                          </td>
                          <td>
                            <div className="extra-controls">
                              <input
                                className="number"
                                type="number"
                                min="1"
                                max="1440"
                                aria-label={`Extra minutes for ${site.domain}`}
                                value={extra[site.domain] ?? 15}
                                onChange={(e) =>
                                  setExtra({ ...extra, [site.domain]: Number(e.target.value) })
                                }
                              />
                              <button
                                disabled={busy || dirty}
                                className="secondary"
                                aria-label={`Grant extra time to ${site.domain}`}
                                onClick={() => void grant(site)}
                              >
                                Grant
                              </button>
                            </div>
                          </td>
                          <td>
                            <button
                              className="text-button"
                              aria-label={`Remove ${site.domain}`}
                              disabled={busy}
                              onClick={() => {
                                setSites(sites.filter((_, i) => i !== index));
                                setDirty(true);
                              }}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <form className="add-site" onSubmit={add}>
              <label>
                Website domain
                <input
                  placeholder="youtube.com"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  required
                />
              </label>
              <label>
                Daily minutes
                <input
                  type="number"
                  min="1"
                  max="1440"
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                  required
                />
              </label>
              <button className="secondary" disabled={busy}>
                Add site
              </button>
            </form>
          </section>
          <p className="fine">
            Activity refreshes every 30 seconds. Device settings and extra time sync about every
            five minutes. Keep both devices in the same time zone for matching daily totals.
          </p>
        </>
      )}
    </>
  );
}
