import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, jsonBody, type Device } from '../lib/api';
import DeviceSync from './DeviceSync';
export default function Devices() {
  const [devices, setDevices] = useState<Device[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  const [pair, setPair] = useState<{ code: string; expiresAt: number; name?: string } | null>(null),
    [now, setNow] = useState(Date.now()),
    [busy, setBusy] = useState(false),
    [remove, setRemove] = useState<string | null>(null);
  async function load() {
    try {
      setDevices((await apiFetch<{ devices: Device[] }>('/devices')).devices);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
    const refresh = setInterval(() => void load(), 30000),
      tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(refresh);
      clearInterval(tick);
    };
  }, []);
  async function generate(device?: Device) {
    setBusy(true);
    setError('');
    try {
      const path = device
        ? `/devices/pair-code/${encodeURIComponent(device.id)}`
        : '/devices/pair-code';
      const result = await apiFetch<{ code: string; expiresAt: number }>(path, {
        method: 'POST',
        body: jsonBody({}),
      });
      setPair({ ...result, name: device?.name });
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function deleteDevice(id: string) {
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/devices/${id}`, { method: 'DELETE' });
      setRemove(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const seconds = pair ? Math.max(0, Math.ceil((pair.expiresAt - now) / 1000)) : 0;
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR FAMILY’S SPACE</p>
          <h1>Devices</h1>
          <p>A clear view of the day, one device at a time.</p>
        </div>
        <button className="primary" onClick={() => void generate()} disabled={busy}>
          Pair a device
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {pair && (
        <section className="pair-card card" aria-live="polite">
          <div>
            <p className="eyebrow">CONNECT A CHROMEBOOK</p>
            <h2>
              {seconds
                ? pair.name
                  ? `Re-pair ${pair.name}`
                  : 'Ready to pair'
                : 'This code has expired'}
            </h2>
            <p>Open Parent settings in the extension, unlock with your PIN, and enter this code.</p>
          </div>
          <div>
            <strong className="pair-code">{pair.code}</strong>
            <p>
              {seconds
                ? `Expires in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
                : 'Generate a new code to try again.'}
            </p>
          </div>
        </section>
      )}
      {loading ? (
        <p role="status">Loading devices…</p>
      ) : devices.length === 0 ? (
        <section className="empty-state card">
          <span aria-hidden="true">↗</span>
          <h2>Your first device starts here</h2>
          <p>
            Install the extension on your child’s browser, then pair it to set their daily limits.
          </p>
        </section>
      ) : (
        <div className="device-grid">
          {devices.map((device) => (
            <article className="card device-card" key={device.id}>
              <span className={`badge ${device.uninstalledAt ? 'danger' : ''}`}>
                {device.uninstalledAt
                  ? 'Extension removed'
                  : device.pairedAt
                    ? 'Paired'
                    : 'Awaiting pairing'}
              </span>
              <h2>
                <Link to={`/dashboard/${device.id}`}>
                  {device.name} <span aria-hidden="true">↗</span>
                </Link>
              </h2>
              <p>
                {device.uninstalledAt
                  ? 'The extension was removed from this browser. Check in with your child.'
                  : device.pairedAt
                    ? 'View activity and manage daily limits.'
                    : 'Enter the pairing code in the extension to connect.'}
              </p>
              <DeviceSync device={device} />
              {device.pairedAt && (
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => void generate(device)}
                >
                  Re-pair device
                </button>
              )}
              {remove === device.id ? (
                <div className="inline-confirm">
                  <p>Delete this device and all its activity?</p>
                  <button
                    className="destructive"
                    disabled={busy}
                    onClick={() => void deleteDevice(device.id)}
                  >
                    Delete permanently
                  </button>
                  <button className="text-button" onClick={() => setRemove(null)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button className="text-button" onClick={() => setRemove(device.id)}>
                  Remove device
                </button>
              )}
            </article>
          ))}
        </div>
      )}
      <p className="fine">
        Activity syncs about every five minutes while the browser is running. Uninstall alerts
        appear here when Chrome opens the removal link online.
      </p>
    </>
  );
}
