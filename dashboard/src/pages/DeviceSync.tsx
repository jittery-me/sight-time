import type { Device } from '../lib/api';

export default function DeviceSync({ device }: { device: Device }) {
  if (!device.pairedAt) return null;
  const timestamp = device.lastSyncedAt ?? device.settingsCheckedAt;
  if (!timestamp) return <p>Waiting for the first sync report.</p>;
  const date = new Date(timestamp);
  return (
    <p>
      {device.lastSyncedAt ? 'Last synced' : 'Last settings check'}:{' '}
      <time dateTime={date.toISOString()}>{date.toLocaleString()}</time>
    </p>
  );
}
