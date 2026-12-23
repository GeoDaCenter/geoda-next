// Keep the existing profile key so upgrades preserve a collapsed library.
const key = 'geoda.hideSamples';

export function showSamplePanel(): boolean {
  try { return localStorage.getItem(key) !== '1'; }
  catch { return true; }
}

export function saveSamplePanel(show: boolean): void {
  try { localStorage.setItem(key, show ? '0' : '1'); }
  catch { throw Error('Could not save this preference.'); }
}
