// MIRRORFALL — gemeinsame peppigminze-Leiste (pm-kit.js, als klassisches Script vor den Modulen geladen):
// Rück-Link zum Hub, Ton, Anleitung und Einstellungen – im selben Look wie alle Spiele auf peppigminze.com.
// Sichtbar auf dem Titel und in der Pause; im Level selbst bleibt sie aus.

import { saveSettings } from './settings.js';

const LAST_MASTER = 'mirrorfall.pmkit.lastMaster';

export function mountBar(app) {
  if (typeof window === 'undefined' || !window.PMKit || !app) return null;
  const top = () => (app.menus && app.menus.active ? app.menus.active.title : '');
  const applyVolume = () => {
    saveSettings(app.settings);
    app.audio.setVolumes(app.settings);
  };
  return window.PMKit.mount({
    id: 'mirrorfall',
    name: 'MIRRORFALL',
    theme: {
      bg: '#05060c',
      surface: '#0b0f1e',
      text: '#e9eefc',
      muted: '#8d97b8',
      accent: '#2ee6ff',
      onAccent: '#05060c',
      line: 'rgba(120, 150, 255, 0.22)',
      lineStrong: 'rgba(255, 61, 240, 0.5)',
      font: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      mono: 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace',
      radius: 10,
    },
    mode: () => {
      if (app.editor && app.editor.active) return 'off';
      const t = top();
      if (t === 'MIRRORFALL') return 'home';
      if (t === 'Pause') return 'menu';
      return 'off';
    },
    sound: {
      get: () => app.settings.master > 0,
      set: (on) => {
        if (on) {
          const last = parseFloat(localStorage.getItem(LAST_MASTER));
          app.settings.master = last > 0 ? last : 0.8;
        } else {
          try {
            localStorage.setItem(LAST_MASTER, String(app.settings.master));
          } catch (e) {
            // privater Modus: ohne Merken
          }
          app.settings.master = 0;
        }
        app.audio.unlock();
        applyVolume();
      },
    },
    settings: () => app.showSettings(),
    info: {
      title: 'So spielst du MIRRORFALL',
      intro: 'Ein Zeitschleifen-Heist: Jede Schleife dauert 30 Sekunden. Danach spult die Zeit zurück und dein Durchlauf läuft als Geist weiter.',
      sections: [
        {
          h: 'Tastatur',
          keys: [
            ['WASD / Pfeile', 'Bewegen'],
            ['Leertaste / J', 'Aktion: Schalter, Terminal halten, Münze werfen'],
            ['Q', 'Jetzt zurückspulen (Rest der Schleife: stehen bleiben)'],
            ['⌫ / Z', 'Schleife rückgängig'],
            ['Shift halten', 'Zeitraffer (umschalten: F)'],
            ['R · Esc / P', 'Neustart · Pause'],
          ],
        },
        {
          h: 'Gamepad & Touch',
          keys: [
            ['Gamepad', 'Stick bewegen · A Aktion · X zurückspulen · Y rückgängig · RB Zeitraffer · Start Pause'],
            ['Touch', 'Stick auf der linken Hälfte, rechts ● Aktion und die Befehls-Knöpfe'],
          ],
        },
        {
          h: 'Gut zu wissen',
          list: [
            'Platten und Schalter steuern Türen, Laser und Plattformen mit derselben Form.',
            'Ändert ein späterer Durchlauf, was ein Geist erlebt hat (blockiert, entdeckt, Münze weg …), entsteht ein Zeitparadox und die Zeitlinie bricht ab diesem Geist.',
          ],
        },
      ],
      more: { label: 'Steuerung & Legende', run: () => app.showHelp() },
    },
  });
}
