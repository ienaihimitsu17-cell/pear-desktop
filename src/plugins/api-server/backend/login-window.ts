// A small sign-in window for BetterLyrics/Flow: Flow's look around the real Google sign-in page.
// The page runs in Pear's own session, so signing in here signs YouTube Music in; Flow never sees
// the page, the password or any cookie. The window closes itself once YouTube Music is reached.
import {
  BrowserWindow,
  type Rectangle,
  WebContentsView,
  screen,
  session,
} from 'electron';

const MUSIC = 'https://music.youtube.com/';
const SIGN_IN =
  'https://accounts.google.com/ServiceLogin?service=youtube&uilel=3&passive=true&continue=' +
  encodeURIComponent(
    'https://www.youtube.com/signin?action_handle_signin=true&app=desktop&next=' +
      encodeURIComponent(MUSIC),
  );
const CHOOSE_ACCOUNT =
  'https://accounts.google.com/AccountChooser?service=youtube&continue=' +
  encodeURIComponent(
    'https://www.youtube.com/signin?action_handle_signin=true&app=desktop&next=' +
      encodeURIComponent(MUSIC),
  );

const WIDTH = 460;
const HEIGHT = 680;
const TOP = 108; // title bar + progress + address
const BOTTOM = 50; // footer

let current: BrowserWindow | null = null;
let currentView: WebContentsView | null = null;

export const isLoginWindowOpen = () => !!current && !current.isDestroyed();

/** Closes the sign-in window if it is open (the user chose "later" in Flow). */
export const closeLoginWindow = () => {
  if (current && !current.isDestroyed()) current.close();
};

// Only Google's own sign-in host gets the "official page" badge; other google.com hosts
// (sites.google.com, …) can carry anyone's content.
const isGoogle = (host: string) => host === 'accounts.google.com';

const chrome = (theme: 'light' | 'dark') => `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<style>
:root{--bg:#241a2b;--bg2:#1c1522;--text:#F4EFF7;--sub:#B9AFC3;--dim:#8C8296;--field:rgba(0,0,0,.25);--line:rgba(255,255,255,.08);--mint:#7FE3B0;--coral:#FF7A59;--violet:#9B6BE0}
:root.light{--bg:#f7f2f6;--bg2:#efe8ee;--text:#24161F;--sub:#5f5463;--dim:#8a7f8d;--field:rgba(36,22,31,.06);--line:rgba(36,22,31,.08);--mint:#1f9e63}
*{box-sizing:border-box;margin:0}
html,body{height:100%;overflow:hidden;background:linear-gradient(160deg,var(--bg),var(--bg2));color:var(--text);font-family:"Noto Sans KR","Malgun Gothic","Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;user-select:none}
.bar{display:flex;align-items:center;gap:10px;height:48px;padding:0 10px 0 16px;-webkit-app-region:drag}
.logo{width:20px;height:20px;border-radius:6px;background:linear-gradient(150deg,#FF9466,#E0568A 55%,#7E4BC9);box-shadow:0 2px 8px rgba(224,86,138,.35)}
.t{font-size:13px;font-weight:700;color:var(--sub)}
button{-webkit-app-region:no-drag;font:inherit;border:0;background:none;color:inherit;cursor:pointer}
.close{margin-left:auto;width:32px;height:32px;border-radius:16px;display:grid;place-items:center;color:var(--dim);transition:background .12s,color .12s}
.close:hover,.close:focus-visible{background:#C42B1C;color:#fff;outline:none}
.progress{height:2px;margin:0 14px;border-radius:2px;background:var(--line);overflow:hidden;opacity:0;transition:opacity .2s}
.progress.on{opacity:1}
.progress i{display:block;height:100%;width:35%;border-radius:2px;background:linear-gradient(90deg,var(--coral),var(--violet));animation:run 1.1s ease-in-out infinite}
@keyframes run{from{transform:translateX(-110%)}to{transform:translateX(320%)}}
.addr{display:flex;align-items:center;gap:8px;margin:10px 14px 0;height:36px;padding:0 12px;border-radius:11px;background:var(--field);font-size:12.5px;color:var(--sub);white-space:nowrap;overflow:hidden}
.host{display:flex;align-items:center;gap:6px;font-weight:700;overflow:hidden;text-overflow:ellipsis}
.host.ok{color:var(--mint)}
.host svg{flex:none}
.badge{margin-left:auto;font-size:11.5px;color:var(--dim)}
.foot{position:fixed;left:0;right:0;bottom:0;height:${BOTTOM}px;display:flex;align-items:center;gap:10px;padding:0 18px;font-size:12.5px;color:var(--sub)}
.ring{width:14px;height:14px;border-radius:50%;border:2px solid var(--line);border-top-color:var(--coral);animation:spin .9s linear infinite}
.done .ring{border-color:var(--mint);animation:none}
@keyframes spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.progress i,.ring{animation:none}}
</style></head>
<body>
<div class="bar"><i class="logo"></i><span class="t">YouTube Music 로그인</span>
<button class="close" aria-label="닫기" onclick="window.close()"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div>
<div class="progress" id="p"><i></i></div>
<div class="addr"><span class="host" id="h">불러오는 중…</span><span class="badge" id="b"></span></div>
<div class="foot" id="f"><i class="ring"></i><span id="ft">로그인을 마치면 창이 저절로 닫혀요</span></div>
<script>
${theme === 'light' ? "document.documentElement.classList.add('light');" : ''}
const shield = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M8 1.5l5 2v4c0 3.2-2.2 5.6-5 7-2.8-1.4-5-3.8-5-7v-4z" stroke="currentColor" stroke-width="1.5"/><path d="M5.6 8l1.7 1.7L10.6 6.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
window.update = (s) => {
  const h = document.getElementById('h');
  h.className = 'host' + (s.official ? ' ok' : '');
  h.innerHTML = (s.official ? shield : '') + '<span></span>';
  h.lastChild.textContent = s.host || '';
  document.getElementById('b').textContent = s.official ? 'Google 공식 페이지' : '';
  document.getElementById('p').classList.toggle('on', !!s.loading);
  if (s.done) { document.getElementById('f').classList.add('done'); document.getElementById('ft').textContent = '로그인됐어요'; }
};
</script></body></html>`;

/**
 * Opens (or focuses) the sign-in window. `onSignedIn` runs once YouTube Music is reached,
 * right before the window closes.
 */
export const openLoginWindow = (
  options: { chooseAccount?: boolean; theme?: 'light' | 'dark' },
  onSignedIn: () => void,
) => {
  if (current && !current.isDestroyed()) {
    // Asked again while open: switch to the account chooser if that is what is wanted now.
    if (options.chooseAccount && currentView && !currentView.webContents.isDestroyed()) {
      void currentView.webContents.loadURL(CHOOSE_ACCOUNT).catch(() => {});
    }
    current.show();
    current.focus();
    return;
  }

  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const height = Math.min(HEIGHT, area.height - 40);
  const theme = options.theme === 'light' ? 'light' : 'dark';
  const win = new BrowserWindow({
    width: WIDTH,
    height,
    x: Math.round(area.x + (area.width - WIDTH) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    show: false,
    title: 'YouTube Music 로그인',
    backgroundColor: theme === 'light' ? '#f7f2f6' : '#241a2b',
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      javascript: true,
    },
  });
  current = win;

  // The Google page: same session as YouTube Music, with the browser's own user agent (Google
  // refuses some spoofed ones on its sign-in page).
  const view = new WebContentsView({
    webPreferences: {
      session: session.defaultSession,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  currentView = view;
  view.webContents.setUserAgent(session.defaultSession.getUserAgent());
  view.setBorderRadius(14);
  view.setBackgroundColor('#ffffff');
  win.contentView.addChildView(view);
  const place = () => {
    const [w, h] = win.getContentSize();
    const bounds: Rectangle = { x: 14, y: TOP, width: w - 28, height: h - TOP - BOTTOM };
    view.setBounds(bounds);
  };
  place();

  let done = false;
  const report = (loading: boolean) => {
    if (win.isDestroyed()) return;
    let host = '';
    try {
      host = new URL(view.webContents.getURL()).hostname;
    } catch {
      /* about:blank */
    }
    const state = JSON.stringify({ host, official: isGoogle(host), loading, done });
    win.webContents.executeJavaScript(`window.update && update(${state})`).catch(() => {});
  };

  const finish = () => {
    if (done || win.isDestroyed()) return;
    done = true;
    report(false);
    onSignedIn();
    setTimeout(() => {
      if (!win.isDestroyed()) win.close();
    }, 700);
  };

  const onNavigate = (url: string) => {
    if (url.startsWith(MUSIC)) finish();
    else report(view.webContents.isLoading());
  };
  view.webContents.on('did-start-loading', () => report(true));
  view.webContents.on('did-stop-loading', () => report(false));
  view.webContents.on('did-navigate', (_e, url) => onNavigate(url));
  view.webContents.on('did-redirect-navigation', (_e, url) => onNavigate(url));
  view.webContents.on('did-navigate-in-page', (_e, url) => onNavigate(url));
  // Links that want a new window (help pages, "create account") open in the same view.
  view.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void view.webContents.loadURL(url).catch(() => {});
    return { action: 'deny' };
  });

  win.on('closed', () => {
    if (current === win) {
      current = null;
      currentView = null;
    }
    if (!view.webContents.isDestroyed()) view.webContents.close();
  });

  void win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(chrome(theme)));
  win.webContents.once('did-finish-load', () => {
    report(true);
    win.show();
    win.focus();
  });
  void view.webContents.loadURL(options.chooseAccount ? CHOOSE_ACCOUNT : SIGN_IN).catch(() => {});
};

/** Signs YouTube Music out inside Pear by removing Google and YouTube cookies from its session. */
export const signOut = async () => {
  const jar = session.defaultSession.cookies;
  const cookies = await jar.get({});
  await Promise.all(
    cookies
      .filter((c) => {
        const d = (c.domain ?? '').replace(/^\./, '');
        return d === 'google.com' || d.endsWith('.google.com') || d === 'youtube.com' || d.endsWith('.youtube.com');
      })
      .map((c) => {
        const host = (c.domain ?? '').replace(/^\./, '');
        const url = `http${c.secure ? 's' : ''}://${host}${c.path ?? '/'}`;
        return jar.remove(url, c.name).catch(() => {});
      }),
  );
  await jar.flushStore().catch(() => {});
};
