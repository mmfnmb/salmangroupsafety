// When the game runs as the Android app (Capacitor), a few things work differently from claude.ai:
// the phone's Back button, saving photos to the phone, and the parts that need claude.ai (online rooms, shared maps).
// Nothing here runs in a browser: APP is false there and every function does nothing.
const C = window.Capacitor;
export const APP = !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform());
const plugs = {};
const plug = (n) => { if (!APP) return null; if (!(n in plugs)) { try { plugs[n] = C.registerPlugin(n); } catch { plugs[n] = null; } } return plugs[n]; };
if (APP) document.documentElement.classList.add('inapp');

// the Back button: fn() returns true when it handled it; when it didn't (the main menu), a second press within 2 seconds leaves
export function onBack(fn, almostOut) {
  const A = plug('App'); if (!A?.addListener) return;
  let last = 0;
  A.addListener('backButton', () => {
    if (fn()) return;
    const now = Date.now(); if (now - last < 2000) { A.exitApp?.(); return; }
    last = now; almostOut?.();
  });
}

// a photo: into the phone's pictures (the app's own Gallery plugin), or else into Documents/Bolt Dash
export async function savePhoto(dataUrl, name) {
  const data = String(dataUrl).split(',')[1] || '';
  const g = plug('BoltGallery');
  if (g?.save) { try { await g.save({ data, name }); return 'gallery'; } catch { /* the plugin is missing: Documents below */ } }
  const fs = plug('Filesystem'); if (!fs?.writeFile) throw new Error('no-fs');
  await fs.writeFile({ path: `Bolt Dash/${name}`, data, directory: 'DOCUMENTS', recursive: true });
  return 'documents';
}
