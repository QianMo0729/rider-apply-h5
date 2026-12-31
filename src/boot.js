// Runs inline in the head, before the first paint. Keep it tiny.
(() => {
  const root = document.documentElement;

  // A returning applicant should not see the consent page flash by.
  try {
    if (localStorage.getItem('rider-apply') || location.hash.length > 2) root.className = 'resuming';
  } catch {
    // storage is blocked: start fresh
  }

  // The text size from the iPhone's settings reaches a web page only through this font, which is 17px at the normal
  // setting. It is followed up to 150%, the range that is tested. WeChat enlarges pages by itself; that must not add up.
  if (/MicroMessenger/i.test(navigator.userAgent)) return;
  const probe = document.createElement('span');
  probe.style.font = '-apple-system-body';
  if (!probe.style.font) return; // not an Apple browser
  const follow = () => {
    document.head.append(probe);
    const times = parseFloat(getComputedStyle(probe).fontSize) / 17;
    probe.remove();
    root.style.fontSize = times > 1 ? Math.min(times, 1.5) * 100 + '%' : '';
  };
  follow();
  document.addEventListener('visibilitychange', follow); // back from the settings
})();
