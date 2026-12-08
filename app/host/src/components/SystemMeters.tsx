import { useEffect } from 'react';
import { api } from '../lib/client';
import { tr } from '../lib/i18n';
import { useNative } from '../lib/native';
import { useStore } from '../lib/store';
import { hasReading } from '../lib/monitor-hardware';

const POLL_MS = 3000;
const BYTES_PER_GB = 1024 ** 3;
const gb = (bytes: unknown) => (typeof bytes === 'number' && Number.isFinite(bytes) && bytes >= 0 ? bytes / BYTES_PER_GB : null);
const barTone = (pct: number) => (pct > 90 ? 'danger' : pct > 75 ? 'warn' : 'ok');

function Meter({ label, title, used, total }: { label: string; title: string; used: number; total: number }) {
  const pct = Math.min(100, Math.round((used / total) * 100));
  const text = `${title}: ${used.toFixed(1)} / ${total.toFixed(1)}${tr(' GB')}`;
  return (
    <div className="sysmeter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={text} title={text}>
      <span className="sysmeter__pct">{pct}%</span>
      <div className="sysmeter__track">
        <div className="sysmeter__fill" data-tone={barTone(pct)} style={{ height: `${pct}%` }} />
      </div>
      <span className="sysmeter__label">{label}</span>
    </div>
  );
}

/** Always-visible RAM and VRAM bars. The host reads the card on every /api/monitor ask, so this polls it while the window is visible. */
export function SystemMeters() {
  const native = useNative();
  const nativeHardware = native?.instances.find(instance => instance.metrics?.hardware)?.metrics?.hardware;
  const hostHardware = useStore(state => state.monitor?.hardware);

  useEffect(() => {
    const ask = () => {
      if (document.visibilityState !== 'hidden') void api.get('/api/monitor').catch(() => undefined);
    };
    ask();
    const timer = setInterval(ask, POLL_MS);
    return () => clearInterval(timer);
  }, []);

  const ramUsed = gb(nativeHardware?.ram_used) ?? hostHardware?.ramUsedGb ?? null;
  const ramTotal = gb(nativeHardware?.ram_total) ?? hostHardware?.ramTotalGb ?? null;
  const vramUsed = gb(nativeHardware?.gpu_mem_used) ?? hostHardware?.vramUsedGb ?? null;
  const vramTotal = gb(nativeHardware?.gpu_mem_total) ?? hostHardware?.vramTotalGb ?? null;
  const showRam = hasReading(ramUsed) && hasReading(ramTotal) && ramTotal > 0;
  const showVram = hasReading(vramUsed) && hasReading(vramTotal) && vramTotal > 0;
  if (!showRam && !showVram) return null;

  return (
    <div className="sysmeters">
      {showRam ? <Meter label="RAM" title={tr('System RAM')} used={ramUsed} total={ramTotal} /> : null}
      {showVram ? <Meter label={tr('VRAM')} title={tr('VRAM')} used={vramUsed} total={vramTotal} /> : null}
    </div>
  );
}
