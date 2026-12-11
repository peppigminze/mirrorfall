/*!
 * pm-kit.js – gemeinsame Bedienelemente für alle Spiele und Apps von peppigminze.com
 *
 * Liefert in jedem Spiel dieselbe kleine Leiste im Look der neuen Apps:
 *   links  : Rück-Link «peppigminze.com» (nur im Hauptmenü, damit niemand mitten im Lauf rausfliegt)
 *   rechts : runde Icon-Knöpfe in fester Reihenfolge – Pause · Ton · Anleitung · Einstellungen
 * und ein einheitliches Anleitungs-Fenster («Anleitung» → Ziel, Steuerung, Tipps).
 *
 * - Ein einziges Script, keine Abhängigkeiten, kein Build-Schritt.
 * - Alles steckt im Shadow DOM: Spiel-CSS und Kit beeinflussen sich nicht gegenseitig.
 * - Farben und Schriften kommen pro Spiel über `theme`, damit es ins jeweilige Design passt.
 * - Das Kit kennt die Spiele nicht: Ton, Pause, Einstellungen usw. werden als Funktionen übergeben.
 *
 * Minimalbeispiel:
 *   PMKit.mount({
 *     id: 'meinspiel',
 *     theme: { bg: '#0b0a12', accent: '#ffcf6b' },
 *     mode: () => (game.running ? 'play' : 'home'),      // 'home' | 'menu' | 'play' | 'off'
 *     sound: { get: () => !audio.muted, set: (on) => audio.setMuted(!on) },
 *     pause: () => game.togglePause(),
 *     settings: () => ui.open('settings'),
 *     info: { title: 'So spielst du …', sections: [{ h: 'Steuerung', keys: [['WASD', 'Bewegen']] }] },
 *     buttons: { home: ['sound', 'info', 'settings'], menu: ['sound', 'info'], play: ['pause', 'sound'] },
 *   });
 *
 * Weitere Optionen:
 *   container        Element, in das die Leiste als eigene Zeile kommt (statt schwebend oben)
 *   plain            ohne Glas-Hintergrund (für ruhige Seiten)
 *   compact          Media Query, ab der nur das Blatt ohne «peppigminze.com» erscheint
 *   hubModes         in welchen Modi der Hub-Link sichtbar ist (Standard: nur 'home')
 *   offset / play    Abstände bzw. Ecke und Abstand im Spielmodus, z. B. { offset: { top: 62 }, corner: 'tr' }
 *   lang             'de' (Standard) oder 'en'
 *   theme            bg, surface, text, muted, accent, onAccent, line, lineStrong, font, mono, head, radius
 *                    sowie barBg/barMuted/barLine/barAccent, falls die Leiste andere Farben braucht als das Fenster
 *   info.label/intro/sections[{ h, p, list, keys }]/more{ label, run }
 *   sound.persist    Ton-Zustand im localStorage merken (für Spiele ohne eigene Speicherung)
 *
 * Rückgabe: { refresh, setMode, setLang, setInfo, setContainer, openInfo, closeInfo, isInfoOpen, destroy }
 */
(function () {
  'use strict';
  if (window.PMKit) return;

  var HUB_URL = 'https://peppigminze.com';
  var VERSION = '1.0.0';

  // ---------------------------------------------------------------- Icons
  // Dieselben Glyphen wie in funkstille, fingerfertig und anpfiff (24er-Raster, Strich 1.8).
  var ICONS = {
    pause: '<rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    sound: '<path d="M4 10v4h4l5 4V6L8 10H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    mute: '<path d="M4 10v4h4l5 4V6L8 10H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    help: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9.6 9.3a2.5 2.5 0 014.8.9c0 1.7-2.4 2.1-2.4 3.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="17" r="1.1" fill="currentColor"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="7" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="17" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    back: '<path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    fullscreen: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  };
  // Das Blatt aus dem Hub-Logo; die Blattader wird in der Hintergrundfarbe «ausgespart».
  var LEAF =
    '<svg class="leaf" viewBox="0 0 14 14" aria-hidden="true" focusable="false">' +
    '<path d="M12 2C7 2 3.6 4.6 3.2 9.6L2 11.5l1 .7 1.1-1.6C9.4 10.4 12 7 12 2z" fill="currentColor"/>' +
    '<path class="cut" d="M4.6 9.6L9.5 4.7" stroke-width=".9" stroke-linecap="round"/></svg>';

  // Beschriftungen: Deutsch als Standard, Englisch für englischsprachige Spiele (z. B. LUMEN)
  var STR = {
    de: { pause: 'Pause', soundOff: 'Ton aus', soundOn: 'Ton an', info: 'Anleitung', settings: 'Einstellungen', fullscreen: 'Vollbild', close: 'Schliessen', ok: 'Verstanden', hub: 'Zurück zu peppigminze.com' },
    en: { pause: 'Pause', soundOff: 'Mute', soundOn: 'Unmute', info: 'How to play', settings: 'Settings', fullscreen: 'Fullscreen', close: 'Close', ok: 'Got it', hub: 'Back to peppigminze.com' },
  };

  function icon(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>';
  }

  // ---------------------------------------------------------------- Styles
  var CSS = [
    // Der Host selbst ist per Inline-Style «all:initial; display:contents» neutralisiert (siehe makeHost).
    '.bar,.ov{font-family:var(--pmk-font);color:var(--pmk-text);line-height:normal;text-transform:none;letter-spacing:normal;-webkit-tap-highlight-color:transparent;-webkit-font-smoothing:antialiased}',
    '*,*::before,*::after{box-sizing:border-box}',
    // Leiste und Fenster können unterschiedliche Farben brauchen (z. B. dunkle Bühne, helles Panel)
    '.bar{--c-muted:var(--pmk-bar-muted);--c-line:var(--pmk-bar-line);--c-accent:var(--pmk-bar-accent);--pmk-cut:var(--pmk-bar-bg)}',
    '.ov{--c-muted:var(--pmk-muted);--c-line:var(--pmk-line);--c-accent:var(--pmk-accent);--pmk-cut:var(--pmk-surface)}',
    '[hidden]{display:none!important}',
    // Leiste: liegt über dem Spiel, lässt Klicks daneben aber durch
    '.bar{position:fixed;z-index:var(--pmk-z);display:flex;align-items:center;justify-content:space-between;gap:12px;pointer-events:none;',
    '  top:calc(max(10px, env(safe-area-inset-top)) + var(--pmk-top));',
    '  left:calc(max(12px, env(safe-area-inset-left)) + var(--pmk-left));',
    '  right:calc(max(12px, env(safe-area-inset-right)) + var(--pmk-right));',
    '  transition:opacity .3s ease}',
    '.bar.inline{position:static;display:flex;width:100%}',
    // «plain»: ohne Glas-Hintergrund, für ruhige Seiten wie in den neuen Apps
    '.bar.plain .hub{background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none;padding-left:2px}',
    '.bar.plain .ib{background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none}',
    '.bar[data-v="b"]{top:auto;bottom:calc(max(10px, env(safe-area-inset-bottom)) + var(--pmk-bottom))}',
    '.bar>*{pointer-events:auto}',
    '.bar[data-mode="off"]{opacity:0;visibility:hidden}',
    '.bar[data-mode="off"]>*{pointer-events:none}',
    '.actions{display:flex;align-items:center;gap:8px;margin-left:auto}',
    '.bar[data-h="l"] .actions{margin-left:0;margin-right:auto}',
    '.bar[data-mode="play"] .actions{opacity:var(--pmk-play-opacity);transition:opacity .25s}',
    '.bar[data-mode="play"] .actions:hover,.bar[data-mode="play"] .actions:focus-within{opacity:1}',
    // Rück-Link zum Hub – klein, Monospace, gedämpft
    '.hub{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-family:var(--pmk-mono);font-size:12px;line-height:1;',
    '  letter-spacing:.04em;color:var(--c-muted);padding:7px 10px 7px 8px;border-radius:999px;background:var(--pmk-hub-bg);',
    '  -webkit-backdrop-filter:var(--pmk-blur);backdrop-filter:var(--pmk-blur);transition:color .2s,background .2s;white-space:nowrap}',
    '.hub:hover{color:var(--c-accent)}',
    '.hub:focus-visible{outline:2px solid var(--c-accent);outline-offset:2px}',
    '.hub .leaf{width:14px;height:14px;flex:none;display:block}',
    '.hub .leaf .cut{stroke:var(--pmk-cut)}',
    // Runde Icon-Knöpfe wie .icon-btn in den neuen Apps
    '.ib{all:unset;box-sizing:border-box;cursor:pointer;display:inline-grid;place-items:center;width:42px;height:42px;flex:none;border-radius:999px;',
    '  border:1px solid var(--c-line);color:var(--c-muted);background:var(--pmk-btn-bg);',
    '  -webkit-backdrop-filter:var(--pmk-blur);backdrop-filter:var(--pmk-blur);',
    '  transition:color .2s,border-color .2s,background .2s,transform .2s cubic-bezier(.2,.8,.2,1);user-select:none;-webkit-user-select:none}',
    '.ib:hover,.ib[aria-pressed="true"]{color:var(--c-accent);border-color:color-mix(in srgb,var(--c-accent) 45%,var(--c-line));background:color-mix(in srgb,var(--c-accent) 8%,var(--pmk-btn-bg))}',
    '.ib:active{transform:scale(.94)}',
    '.ib:focus-visible{outline:2px solid var(--c-accent);outline-offset:2px}',
    '.ib svg{width:20px;height:20px;display:block}',
    '@media (pointer:coarse){.ib{width:44px;height:44px}}',
    '@media (max-width:360px){.hub span{display:none}.hub{padding:7px 9px}}',
    // «compact»: auf engem Platz nur das Blatt (Name bleibt als aria-label erhalten)
    '.bar.compact .hub span{display:none}.bar.compact .hub{padding:7px 9px}',
    // Anleitung
    '.ov{position:fixed;inset:0;z-index:calc(var(--pmk-z) + 1);display:grid;place-items:center;overflow-y:auto;',
    '  padding:max(16px, env(safe-area-inset-top)) 14px max(16px, env(safe-area-inset-bottom));',
    '  background:color-mix(in srgb,var(--pmk-bg) 76%,transparent);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);animation:pmk-fade .25s ease both}',
    '.panel{position:relative;width:min(100%,560px);border-radius:20px;padding:24px 22px 20px;color:var(--pmk-text);',
    '  background:color-mix(in srgb,var(--pmk-surface) 96%,transparent);border:1px solid var(--pmk-line-strong);',
    '  box-shadow:0 40px 120px -20px rgba(0,0,0,.8),0 0 60px -30px var(--pmk-accent);animation:pmk-in .4s cubic-bezier(.2,.8,.2,1) both}',
    '.panel .x{position:absolute;top:14px;right:14px;background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none}',
    '.label{margin:0;font-family:var(--pmk-mono);font-size:11.5px;letter-spacing:.04em;color:var(--pmk-muted)}',
    '.title{margin:4px 48px 10px 0;font-family:var(--pmk-head);font-size:clamp(22px,4.6vw,28px);font-weight:700;letter-spacing:-.02em;line-height:1.1;color:var(--pmk-text)}',
    '.intro{margin:0 0 6px;font-size:15px;line-height:1.5;color:var(--pmk-muted)}',
    '.sec{margin-top:16px}',
    '.sec h3{margin:0 0 6px;font-family:var(--pmk-mono);font-size:12px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--pmk-accent)}',
    '.sec p{margin:0 0 6px;font-size:14.5px;line-height:1.55}',
    '.sec ul.list{margin:0;padding-left:18px;font-size:14.5px;line-height:1.55}',
    '.sec ul.list li{margin:2px 0}',
    '.keys{list-style:none;margin:0;padding:0;display:grid;gap:2px}',
    '.keys li{display:grid;grid-template-columns:minmax(118px,.9fr) 1.4fr;gap:12px;font-size:14px;line-height:1.4;padding:6px 0;border-bottom:1px dashed var(--pmk-line)}',
    '.keys li span:first-child{font-family:var(--pmk-mono);font-size:13px;color:var(--pmk-accent)}',
    '@media (max-width:420px){.keys li{grid-template-columns:1fr;gap:2px}}',
    '.acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}',
    '.btn{all:unset;box-sizing:border-box;cursor:pointer;flex:1 1 auto;display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 20px;',
    '  border-radius:var(--pmk-radius);font-family:var(--pmk-font);font-weight:600;font-size:15px;white-space:nowrap;text-align:center;',
    '  transition:transform .25s cubic-bezier(.2,.8,.2,1),box-shadow .3s,background .3s,border-color .3s}',
    '.btn:active{transform:scale(.97)}',
    '.btn:focus-visible{outline:2px solid var(--pmk-accent);outline-offset:2px}',
    '.btn.primary{background:var(--pmk-accent);color:var(--pmk-on-accent);box-shadow:0 0 0 1px color-mix(in srgb,var(--pmk-accent) 60%,transparent),0 0 24px -4px color-mix(in srgb,var(--pmk-accent) 55%,transparent)}',
    '.btn.primary:hover{box-shadow:0 0 0 1px var(--pmk-accent),0 0 38px -2px color-mix(in srgb,var(--pmk-accent) 80%,transparent)}',
    '.btn.ghost{border:1px solid var(--pmk-line-strong);color:var(--pmk-text);background:color-mix(in srgb,var(--pmk-accent) 4%,transparent)}',
    '.btn.ghost:hover{border-color:var(--pmk-accent);background:color-mix(in srgb,var(--pmk-accent) 10%,transparent)}',
    '.foot{display:flex;justify-content:flex-start;margin-top:14px}',
    '.foot .hub{background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none;padding-left:0}',
    '@keyframes pmk-fade{from{opacity:0}}',
    '@keyframes pmk-in{from{opacity:0;transform:translateY(14px) scale(.98)}}',
    '@media (prefers-reduced-motion:reduce){.ov,.panel{animation:none}.bar,.ib,.btn{transition:none}}',
  ].join('\n');

  // ---------------------------------------------------------------- Hilfsfunktionen
  var DEFAULT_THEME = {
    bg: '#0b0d12',
    surface: '#151922',
    text: '#eef2f6',
    muted: 'rgba(238,242,246,.66)',
    accent: '#eef2f6',
    onAccent: '#0b0d12',
    line: 'rgba(255,255,255,.14)',
    lineStrong: 'rgba(255,255,255,.28)',
    font: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    mono: 'ui-monospace, "SF Mono", "Cascadia Mono", Consolas, Menlo, monospace',
    head: '',
    radius: '12px',
    btnBg: '',
    hubBg: '',
    blur: 'blur(8px)',
    playOpacity: '0.6',
    // Optional nur für die Leiste (Standard: wie oben)
    barBg: '',
    barMuted: '',
    barLine: '',
    barAccent: '',
  };
  var VAR_NAMES = {
    bg: '--pmk-bg', surface: '--pmk-surface', text: '--pmk-text', muted: '--pmk-muted', accent: '--pmk-accent',
    onAccent: '--pmk-on-accent', line: '--pmk-line', lineStrong: '--pmk-line-strong', font: '--pmk-font',
    mono: '--pmk-mono', head: '--pmk-head', radius: '--pmk-radius', btnBg: '--pmk-btn-bg', hubBg: '--pmk-hub-bg',
    blur: '--pmk-blur', playOpacity: '--pmk-play-opacity', barBg: '--pmk-bar-bg', barMuted: '--pmk-bar-muted',
    barLine: '--pmk-bar-line', barAccent: '--pmk-bar-accent',
  };

  function px(v) {
    return typeof v === 'number' ? v + 'px' : v || '0px';
  }

  function safe(fn, fallback) {
    try {
      return fn();
    } catch (err) {
      if (window.console) console.warn('[pm-kit]', err);
      return fallback;
    }
  }

  function applyTheme(host, theme, z) {
    var t = {};
    var k;
    for (k in DEFAULT_THEME) t[k] = DEFAULT_THEME[k];
    for (k in theme || {}) if (theme[k] != null && theme[k] !== '') t[k] = theme[k];
    if (!t.head) t.head = t.font;
    if (!t.barBg) t.barBg = t.bg;
    if (!t.barMuted) t.barMuted = t.muted;
    if (!t.barLine) t.barLine = t.line;
    if (!t.barAccent) t.barAccent = t.accent;
    if (!t.btnBg) t.btnBg = 'color-mix(in srgb, ' + t.barBg + ' 45%, transparent)';
    if (!t.hubBg) t.hubBg = 'color-mix(in srgb, ' + t.barBg + ' 38%, transparent)';
    for (k in VAR_NAMES) host.style.setProperty(VAR_NAMES[k], k === 'radius' ? px(t[k]) : String(t[k]));
    host.style.setProperty('--pmk-z', String(z));
  }

  // Ereignisse aus dem Kit sollen das Spiel nicht erreichen (sonst schiesst/springt die Figur beim Klick).
  var SWALLOW = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'dblclick', 'contextmenu', 'wheel', 'keydown', 'keyup', 'keypress'];
  function isolate(el) {
    SWALLOW.forEach(function (type) {
      el.addEventListener(type, function (e) {
        e.stopPropagation();
      }, { passive: type === 'wheel' || type.indexOf('touch') === 0 });
    });
  }

  // Styles per Constructable Stylesheet: funktioniert auch unter strenger CSP ohne 'unsafe-inline'
  // (z. B. PhishGuard). Ältere Browser bekommen ein <style>-Element.
  var SHEET = null;
  function applyStyles(root) {
    try {
      if ('adoptedStyleSheets' in root && typeof CSSStyleSheet !== 'undefined' && 'replaceSync' in CSSStyleSheet.prototype) {
        if (!SHEET) {
          SHEET = new CSSStyleSheet();
          SHEET.replaceSync(CSS);
        }
        root.adoptedStyleSheets = [SHEET];
        return;
      }
    } catch (e) {
      // weiter mit dem Fallback
    }
    var style = document.createElement('style');
    style.textContent = CSS;
    root.appendChild(style);
  }

  function makeHost(theme, z) {
    var host = document.createElement('div');
    host.setAttribute('data-pm-kit', '');
    // Inline-Style schlägt jede Spiel-Regel wie «body > div {…}»; Custom Properties bleiben von «all» unberührt.
    host.style.cssText = 'all: initial; display: contents;';
    applyTheme(host, theme, z);
    var root = host.attachShadow({ mode: 'open' });
    applyStyles(root);
    return { host: host, root: root };
  }

  function hubLinkHTML(t) {
    return '<a class="hub" href="' + HUB_URL + '" aria-label="' + t.hub + '">' + LEAF + '<span>peppigminze.com</span></a>';
  }

  // ---------------------------------------------------------------- mount
  function mount(cfg) {
    cfg = cfg || {};
    var z = cfg.zIndex || 9000;
    var BUTTON_ORDER = ['pause', 'sound', 'info', 'settings', 'fullscreen'];
    var lang = cfg.lang || (/^en/i.test(document.documentElement.lang || '') ? 'en' : 'de');
    var T = STR[lang] || STR.de;
    // Welche Knöpfe pro Modus erscheinen (sofern das Spiel die Funktion überhaupt anbietet)
    var B = cfg.buttons || {};
    var buttonsFor = {
      home: B.home || ['sound', 'info', 'settings', 'fullscreen'],
      menu: B.menu || B.home || ['sound', 'info', 'settings', 'fullscreen'],
      play: B.play || ['pause', 'sound'],
    };
    var hubModes = cfg.hubModes || ['home'];
    var offsets = cfg.offset || {};
    var play = cfg.play || {};

    // --- Leiste
    var bar = makeHost(cfg.theme, z);
    var barEl = document.createElement('div');
    barEl.className = 'bar' + (cfg.container ? ' inline' : '') + (cfg.plain ? ' plain' : '');
    barEl.setAttribute('part', 'bar');
    barEl.innerHTML =
      (cfg.hub === false ? '' : hubLinkHTML(T)) +
      '<div class="actions">' +
      BUTTON_ORDER.map(function (k) {
        var iconName = k === 'info' ? 'help' : k;
        return '<button class="ib" type="button" data-k="' + k + '" hidden>' + icon(iconName) + '</button>';
      }).join('') +
      '</div>';
    bar.root.appendChild(barEl);
    isolate(barEl);
    var hubEl = barEl.querySelector('.hub');
    // Optional: Media Query, ab der nur noch das Blatt ohne Text gezeigt wird (enge Kopfzeilen)
    if (cfg.compact && window.matchMedia) {
      var mq = window.matchMedia(cfg.compact);
      var syncCompact = function () {
        barEl.classList.toggle('compact', mq.matches);
      };
      syncCompact();
      if (mq.addEventListener) mq.addEventListener('change', syncCompact);
      else if (mq.addListener) mq.addListener(syncCompact);
    }
    var btn = {};
    BUTTON_ORDER.forEach(function (k) {
      btn[k] = barEl.querySelector('[data-k="' + k + '"]');
    });

    // Vorhandene Funktionen bestimmen, welche Knöpfe es überhaupt gibt
    var has = {
      pause: typeof cfg.pause === 'function',
      sound: !!(cfg.sound && typeof cfg.sound.get === 'function' && typeof cfg.sound.set === 'function'),
      info: !!cfg.info,
      settings: typeof cfg.settings === 'function',
      fullscreen: cfg.fullscreen === true || typeof cfg.fullscreen === 'function',
    };

    // --- Anleitung (eigener Host direkt im <body>, damit «position:fixed» nie von Spiel-Containern eingefangen wird)
    var ov = makeHost(cfg.theme, z + 1);
    var ovEl = document.createElement('div');
    ovEl.className = 'ov';
    ovEl.hidden = true;
    ovEl.setAttribute('role', 'dialog');
    ovEl.setAttribute('aria-modal', 'true');
    ovEl.setAttribute('aria-labelledby', 'pmk-title');
    ovEl.innerHTML =
      '<div class="panel">' +
      '<button class="ib x" type="button" data-k="close" aria-label="' + T.close + '">' + icon('close') + '</button>' +
      '<p class="label"></p><h2 class="title" id="pmk-title"></h2><p class="intro" hidden></p>' +
      '<div class="body"></div>' +
      '<div class="acts"><button class="btn primary" type="button" data-k="ok">' + T.ok + '</button>' +
      '<button class="btn ghost" type="button" data-k="more" hidden></button></div>' +
      (cfg.hub === false ? '' : '<div class="foot">' + hubLinkHTML(T) + '</div>') +
      '</div>';
    ov.root.appendChild(ovEl);
    isolate(ovEl);

    var state = { mode: null, manual: null, sound: null, open: false, lastFocus: null, destroyed: false };

    // Alle Beschriftungen aus der Sprachtabelle setzen (auch nach setLang)
    function applyLabels() {
      ['pause', 'info', 'settings', 'fullscreen'].forEach(function (k) {
        btn[k].setAttribute('aria-label', T[k]);
        btn[k].setAttribute('title', T[k]);
      });
      [].forEach.call(bar.root.querySelectorAll('.hub'), function (a) { a.setAttribute('aria-label', T.hub); });
      [].forEach.call(ov.root.querySelectorAll('.hub'), function (a) { a.setAttribute('aria-label', T.hub); });
      ovEl.querySelector('[data-k="close"]').setAttribute('aria-label', T.close);
      ovEl.querySelector('[data-k="ok"]').textContent = T.ok;
      state.sound = null; // Ton-Beschriftung beim nächsten render() neu setzen
    }
    applyLabels();

    function currentMode() {
      if (state.manual) return state.manual;
      if (document.pointerLockElement) return 'off';
      var m = typeof cfg.mode === 'function' ? safe(cfg.mode, 'home') : cfg.mode || 'home';
      return m === 'play' || m === 'menu' || m === 'off' ? m : 'home';
    }

    function layoutFor(mode) {
      var o = mode === 'play' ? play.offset || offsets : offsets;
      var corner = (mode === 'play' && play.corner) || cfg.corner || 'tr';
      bar.host.style.setProperty('--pmk-top', px(o.top));
      bar.host.style.setProperty('--pmk-bottom', px(o.bottom));
      bar.host.style.setProperty('--pmk-left', px(o.left));
      bar.host.style.setProperty('--pmk-right', px(o.right));
      barEl.setAttribute('data-v', corner.charAt(0) === 'b' ? 'b' : 't');
      barEl.setAttribute('data-h', corner.charAt(1) === 'l' ? 'l' : 'r');
    }

    function render() {
      if (state.destroyed) return;
      var mode = currentMode();
      if (mode !== state.mode) {
        state.mode = mode;
        barEl.setAttribute('data-mode', mode);
        layoutFor(mode);
        var list = buttonsFor[mode] || [];
        BUTTON_ORDER.forEach(function (k) {
          btn[k].hidden = !(has[k] && list.indexOf(k) >= 0);
        });
        if (hubEl) hubEl.hidden = hubModes.indexOf(mode) < 0;
      }
      if (has.sound) {
        var on = !!safe(cfg.sound.get, true);
        if (on !== state.sound) {
          state.sound = on;
          btn.sound.innerHTML = icon(on ? 'sound' : 'mute');
          btn.sound.setAttribute('aria-label', on ? T.soundOff : T.soundOn);
          btn.sound.setAttribute('title', on ? T.soundOff : T.soundOn);
        }
      }
    }

    // --- Klicks
    barEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-k]') : null;
      if (!b) return;
      // Nach Maus/Touch den Fokus abgeben, sonst löst die Leertaste im Spiel den Knopf erneut aus
      if (e.detail > 0) b.blur();
      var k = b.getAttribute('data-k');
      if (k === 'sound') {
        var next = !safe(cfg.sound.get, true);
        safe(function () { cfg.sound.set(next); });
        if (cfg.sound.persist && cfg.id) safe(function () { localStorage.setItem('pmkit.' + cfg.id + '.sound', next ? '1' : '0'); });
        state.sound = null;
      } else if (k === 'pause') {
        safe(cfg.pause);
      } else if (k === 'settings') {
        safe(cfg.settings);
      } else if (k === 'info') {
        openInfo();
      } else if (k === 'fullscreen') {
        if (typeof cfg.fullscreen === 'function') safe(cfg.fullscreen);
        else toggleFullscreen();
      }
      render();
    });

    function toggleFullscreen() {
      safe(function () {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen();
      });
    }

    // --- Anleitung füllen und öffnen
    function fillInfo(info) {
      var q = function (s) { return ovEl.querySelector(s); };
      q('.label').textContent = info.label || T.info;
      q('.title').textContent = info.title || cfg.name || '';
      var intro = q('.intro');
      intro.hidden = !info.intro;
      intro.textContent = info.intro || '';
      var body = q('.body');
      body.textContent = '';
      (info.sections || []).forEach(function (s) {
        var sec = document.createElement('section');
        sec.className = 'sec';
        if (s.h) {
          var h = document.createElement('h3');
          h.textContent = s.h;
          sec.appendChild(h);
        }
        [].concat(s.p || []).forEach(function (txt) {
          var p = document.createElement('p');
          p.textContent = txt;
          sec.appendChild(p);
        });
        if (s.list) {
          var ul = document.createElement('ul');
          ul.className = 'list';
          s.list.forEach(function (txt) {
            var li = document.createElement('li');
            li.textContent = txt;
            ul.appendChild(li);
          });
          sec.appendChild(ul);
        }
        if (s.keys) {
          var kl = document.createElement('ul');
          kl.className = 'keys';
          s.keys.forEach(function (row) {
            var li = document.createElement('li');
            var a = document.createElement('span');
            var b = document.createElement('span');
            a.textContent = row[0];
            b.textContent = row[1];
            li.appendChild(a);
            li.appendChild(b);
            kl.appendChild(li);
          });
          sec.appendChild(kl);
        }
        body.appendChild(sec);
      });
      var more = q('[data-k="more"]');
      more.hidden = !info.more;
      more.textContent = info.more ? info.more.label : '';
    }

    function focusables() {
      return [].slice.call(ovEl.querySelectorAll('button:not([hidden]), a[href]')).filter(function (el) {
        return !el.closest('[hidden]');
      });
    }

    function openInfo() {
      if (typeof cfg.info === 'function') {
        safe(cfg.info);
        return;
      }
      if (!cfg.info || state.open) return;
      fillInfo(cfg.info);
      state.lastFocus = document.activeElement;
      state.open = true;
      ovEl.hidden = false;
      if (cfg.onInfo) safe(function () { cfg.onInfo(true); });
      setTimeout(function () {
        var ok = ovEl.querySelector('[data-k="ok"]');
        if (ok) ok.focus({ preventScroll: true });
      }, 30);
    }

    function closeInfo() {
      if (!state.open) return;
      state.open = false;
      // Fokus sofort abgeben – sonst schluckt das versteckte Fenster die nächsten Tasten
      var act = ov.root.activeElement;
      if (act && act.blur) act.blur();
      ovEl.hidden = true;
      if (cfg.onInfo) safe(function () { cfg.onInfo(false); });
      var lf = state.lastFocus;
      state.lastFocus = null;
      if (lf && lf.focus && lf !== document.body) safe(function () { lf.focus({ preventScroll: true }); });
    }

    ovEl.addEventListener('click', function (e) {
      if (e.target === ovEl) return closeInfo(); // Klick neben das Fenster
      var b = e.target.closest ? e.target.closest('[data-k]') : null;
      if (!b) return;
      var k = b.getAttribute('data-k');
      if (k === 'close' || k === 'ok') closeInfo();
      else if (k === 'more' && cfg.info && cfg.info.more) {
        closeInfo();
        safe(cfg.info.more.run);
      }
    });

    // Tastatur, solange die Anleitung offen ist: Escape schliesst, Tab bleibt im Fenster,
    // und keine Taste kommt beim Spiel an.
    function onKey(e) {
      if (!state.open) return;
      var inside = e.composedPath && e.composedPath().indexOf(ov.host) >= 0;
      if (e.type === 'keydown' && e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeInfo();
        return;
      }
      if (e.type === 'keydown' && e.key === 'Tab') {
        var f = focusables();
        if (!f.length) return;
        var active = ov.root.activeElement;
        var i = f.indexOf(active);
        var next = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : i < 0 || i === f.length - 1 ? 0 : i + 1;
        e.preventDefault();
        e.stopImmediatePropagation();
        f[next].focus();
        return;
      }
      if (!inside) e.stopImmediatePropagation();
    }
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);

    // --- Einhängen
    function attach() {
      var fs = document.fullscreenElement;
      // Im Vollbild eines Spiel-Containers wäre alles ausserhalb unsichtbar → mitwandern
      var base = fs && fs !== document.documentElement && fs !== document.body ? fs : document.body;
      var barParent = cfg.container && !fs ? cfg.container : base;
      if (bar.host.parentNode !== barParent) barParent.appendChild(bar.host);
      if (ov.host.parentNode !== base) base.appendChild(ov.host);
    }
    document.addEventListener('fullscreenchange', attach);

    // Gespeicherten Ton-Zustand anwenden (nur für Spiele ohne eigene Speicherung)
    if (has.sound && cfg.sound.persist && cfg.id) {
      safe(function () {
        var saved = localStorage.getItem('pmkit.' + cfg.id + '.sound');
        if (saved === '0' || saved === '1') cfg.sound.set(saved === '1');
      });
    }

    var timer = null;
    function start() {
      attach();
      render();
      timer = setInterval(render, cfg.interval || 250);
    }
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start, { once: true });

    var api = {
      version: VERSION,
      bar: bar.host,
      overlay: ov.host,
      refresh: function () {
        state.mode = null;
        state.sound = null;
        render();
      },
      setMode: function (m) {
        state.manual = m || null;
        api.refresh();
      },
      // Für Menüs, die ihr HTML bei jedem Rendern neu aufbauen: Leiste in den neuen Platzhalter umhängen
      // Sprache zur Laufzeit wechseln (z. B. RotationPro: Deutsch/Englisch)
      setLang: function (l) {
        T = STR[l] || STR.de;
        applyLabels();
        if (state.open && cfg.info && typeof cfg.info === 'object') fillInfo(cfg.info);
        render();
      },
      // Inhalt der Anleitung austauschen
      setInfo: function (info) {
        cfg.info = info;
        has.info = !!info;
        if (state.open && info && typeof info === 'object') fillInfo(info);
        api.refresh();
      },
      setContainer: function (el) {
        cfg.container = el || null;
        barEl.classList.toggle('inline', !!el);
        attach();
      },
      openInfo: openInfo,
      closeInfo: closeInfo,
      isInfoOpen: function () {
        return state.open;
      },
      destroy: function () {
        state.destroyed = true;
        clearInterval(timer);
        window.removeEventListener('keydown', onKey, true);
        window.removeEventListener('keyup', onKey, true);
        document.removeEventListener('fullscreenchange', attach);
        if (bar.host.parentNode) bar.host.parentNode.removeChild(bar.host);
        if (ov.host.parentNode) ov.host.parentNode.removeChild(ov.host);
      },
    };
    return api;
  }

  window.PMKit = { version: VERSION, mount: mount, icon: icon, HUB_URL: HUB_URL };
})();
