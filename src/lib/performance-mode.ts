export type PerformanceProfile = {
  batterySaver: boolean;
  coarsePointer: boolean;
  reducedMotion: boolean;
  dprCap: number;
  fps: number;
  mapSamples: number;
};

type BatteryManager = {
  charging: boolean;
  level: number;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
};

type NavigatorWithBattery = Navigator & {
  getBattery?: () => Promise<BatteryManager>;
  connection?: { saveData?: boolean };
};

export function getPerformanceProfile(): PerformanceProfile {
  if (typeof window === 'undefined') {
    return { batterySaver: false, coarsePointer: false, reducedMotion: false, dprCap: 1.5, fps: 60, mapSamples: 16000 };
  }

  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nav = navigator as NavigatorWithBattery;
  const attr = document.documentElement.dataset.performance;
  const batterySaver = attr === 'battery-saver';

  return {
    batterySaver,
    coarsePointer,
    reducedMotion,
    dprCap: batterySaver || coarsePointer ? 1 : 1.5,
    fps: coarsePointer ? 30 : batterySaver ? 45 : 60,
    mapSamples: batterySaver ? 8000 : coarsePointer ? 8000 : 16000,
  };
}

export function subscribePerformanceMode(onChange: (profile: PerformanceProfile) => void) {
  if (typeof window === 'undefined') return () => {};

  const nav = navigator as NavigatorWithBattery;
  let battery: BatteryManager | null = null;
  let active = true;

  const update = () => {
    if (!active) return;

    const navConnection = nav.connection?.saveData;
    // Any unplugged laptop enters the low-energy profile immediately. This
    // avoids a sudden discontinuity at 35% and also applies before the battery
    // is critically low. Data-saver is included as an additional signal.
    const unplugged = battery !== null && !battery.charging;
    const batterySaver = Boolean(navConnection) || unplugged;
    document.documentElement.dataset.performance = batterySaver ? 'battery-saver' : 'balanced';
    onChange(getPerformanceProfile());
  };

  void nav.getBattery?.().then((manager) => {
    if (!active) return;
    battery = manager;
    manager.addEventListener('chargingchange', update);
    manager.addEventListener('levelchange', update);
    update();
  }).catch(() => {
    update();
  });

  update();

  return () => {
    active = false;
    battery?.removeEventListener('chargingchange', update);
    battery?.removeEventListener('levelchange', update);
  };
}
