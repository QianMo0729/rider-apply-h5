/**
 * Runs inside the page and lists, in plain words, everything a person would see as broken.
 * Works on what is really on screen: text line boxes and controls, cut down to the part their scroll area shows.
 */
export function layoutProblems(): string[] {
  type Box = { left: number; top: number; right: number; bottom: number };
  const problems = new Set<string>();
  const width = window.innerWidth;
  const height = window.innerHeight;
  const IGNORED = '.offscreen, .probe, script, style, noscript, option, svg';

  const label = (el: Element) => {
    const text = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 18);
    return `<${el.tagName.toLowerCase()}${el.classList.length ? `.${[...el.classList].join('.')}` : ''}>「${text}」`;
  };
  const shown = (el: Element) => {
    const s = getComputedStyle(el);
    if (!el.getClientRects().length) return false; // inside something that is switched off
    return s.visibility === 'visible' && s.display !== 'none' && s.opacity !== '0' && !el.closest(IGNORED);
  };
  /** What is left of a box after every scroll area around it has cut it off. */
  const visiblePart = (el: Element, box: Box): Box | null => {
    let { left, top, right, bottom } = box;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const b = p.getBoundingClientRect();
      left = Math.max(left, b.left);
      top = Math.max(top, b.top);
      right = Math.min(right, b.right);
      bottom = Math.min(bottom, b.bottom);
    }
    return right - left > 1 && bottom - top > 1 ? { left, top, right, bottom } : null;
  };
  const overlap = (a: Box, b: Box) => ({
    x: Math.min(a.right, b.right) - Math.max(a.left, b.left),
    y: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
  });
  const solid = (el: Element) => {
    const s = getComputedStyle(el);
    return s.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(s.borderTopWidth) > 0;
  };

  const scrolls = (el: Element) => /auto|scroll/.test(getComputedStyle(el).overflowY);

  const everything = [...document.body.querySelectorAll('*')].filter(shown);

  // 1. Nothing is wider than the screen or than the box it sits in.
  if (document.documentElement.scrollWidth > width) problems.add(`页面比屏幕宽 ${document.documentElement.scrollWidth - width}px`);
  for (const el of everything) {
    if (getComputedStyle(el).display.startsWith('inline') || !el.clientWidth) continue;
    if (el.scrollWidth - el.clientWidth > 1) problems.add(`内容超出 ${label(el)} ${el.scrollWidth - el.clientWidth}px`);
    if (getComputedStyle(el).overflowY === 'hidden' && el.scrollHeight - el.clientHeight > 1) problems.add(`内容被裁掉 ${label(el)}`);
  }

  for (const el of everything) {
    const s = getComputedStyle(el);
    const parent = el.parentElement!;
    if (/absolute|fixed/.test(s.position) || s.display.startsWith('inline') || parent === document.body) continue;
    const p = getComputedStyle(parent);
    if (p.display.startsWith('inline')) continue;
    const r = el.getBoundingClientRect();
    const b = parent.getBoundingClientRect();
    const left = b.left + parseFloat(p.borderLeftWidth) + parseFloat(p.paddingLeft) + Math.min(0, parseFloat(s.marginLeft));
    const right = b.right - parseFloat(p.borderRightWidth) - parseFloat(p.paddingRight) - Math.min(0, parseFloat(s.marginRight));
    if (r.left < left - 1 || r.right > right + 1) problems.add(`占到边距 ${label(el)} ${Math.round(Math.max(left - r.left, r.right - right))}px`);
    if (p.overflowY !== 'visible') continue; // taller than its scroll area is fine
    const above = b.top + Math.min(0, parseFloat(s.marginTop)) - r.top;
    const below = r.bottom - b.bottom + Math.min(0, parseFloat(s.marginBottom));
    if (Math.max(above, below) > 1) problems.add(`上下顶出 ${label(parent)} ${Math.round(Math.max(above, below))}px`);
  }

  // 2. Every line of text stays on screen and inside the button or panel it belongs to.
  const lines: { el: Element; box: Box }[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement!;
    if (!node.textContent!.trim() || !shown(el)) continue;
    // The nearest thing with a background or border. Beyond a scroll area, being "outside" just means scrolled away.
    let holder: Element | null = el;
    while (holder && !solid(holder)) holder = scrolls(holder) ? null : holder.parentElement;
    if (holder && scrolls(holder)) holder = null;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      if (r.width < 1) continue;
      // Fonts reserve space above and below the strokes; compare the strokes only.
      const box = { left: r.left, right: r.right, top: r.top + r.height * 0.2, bottom: r.bottom - r.height * 0.2 };
      if (box.left < -0.5 || box.right > width + 0.5) problems.add(`文字超出屏幕 ${label(el)}`);
      const h = holder?.getBoundingClientRect();
      if (h && (box.left < h.left - 1 || box.right > h.right + 1 || box.top < h.top - 1 || box.bottom > h.bottom + 1)) {
        problems.add(`文字跑出 ${label(holder!)}`);
      }
      const part = visiblePart(el, box);
      if (part) lines.push({ el, box: part });
    }
  }

  // 3. Text stands out from what is behind it, 7 to 1 as in the palette, also on a button being pressed or not active yet.
  const brightness = (colour: string) => {
    const [r, g, b] = colour.match(/[\d.]+/g)!.map((part) => {
      const c = Number(part) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05;
  };
  for (const el of new Set(lines.map((line) => line.el))) {
    let back = el;
    while (getComputedStyle(back).backgroundColor === 'rgba(0, 0, 0, 0)') back = back.parentElement!;
    const text = brightness(getComputedStyle(el).color);
    const behind = brightness(getComputedStyle(back).backgroundColor);
    const contrast = Math.max(text, behind) / Math.min(text, behind);
    if (contrast < 7) problems.add(`文字看不清 ${label(el)} 对比度 ${contrast.toFixed(1)}`);
  }

  // 4. No text lies under something else, and no two pieces of text cover each other.
  for (const { el, box } of lines) {
    if (box.bottom - box.top < 4) continue; // a sliver at the edge of its scroll area is scrolled away, not covered
    for (const x of [0.2, 0.5, 0.8]) {
      const hit = document.elementFromPoint(box.left + (box.right - box.left) * x, (box.top + box.bottom) / 2);
      if (hit && !el.contains(hit) && !hit.contains(el)) problems.add(`文字被挡住 ${label(el)}`);
    }
  }
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const { x, y } = overlap(lines[i]!.box, lines[j]!.box);
      if (x > 2 && y > 2) problems.add(`文字重叠 ${label(lines[i]!.el)} 和 ${label(lines[j]!.el)}`);
    }
  }

  // 5. Controls are big enough for a thumb, do not cover each other, and are really reachable.
  const controls = everything.filter((el) => el.matches('button, a, select, input:not([type=checkbox]), label.agree'));
  const boxes = controls.map((el) => ({ el, box: el.getBoundingClientRect(), part: visiblePart(el, el.getBoundingClientRect()) }));
  for (const { el, box } of boxes) {
    if (box.width < 44 || box.height < 43.5) problems.add(`点击区域太小 ${label(el)} ${Math.round(box.width)}×${Math.round(box.height)}`);
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i]!, boxes[j]!];
      if (!a.part || !b.part || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const { x, y } = overlap(a.part, b.part);
      if (x > 1 && y > 1) problems.add(`控件重叠 ${label(a.el)} 和 ${label(b.el)}`);
    }
  }
  const scrolled = everything.filter((el) => el.scrollTop > 0).map((el) => [el, el.scrollTop] as const);
  for (const el of controls) {
    el.scrollIntoView({ block: 'nearest' });
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
    if (!hit || !(el.contains(hit) || hit.contains(el))) problems.add(`点不到 ${label(el)}`);
    // The real checkbox is invisible. Screen readers and keyboards go by its place, so it has to move with its label.
    const input = el.matches('label') ? el.querySelector('input')?.getBoundingClientRect() : null;
    if (input && (input.top < r.top - 1 || input.bottom > r.bottom + 1 || input.left < r.left - 1 || input.right > r.right + 1)) {
      problems.add(`勾选框和文字分开了 ${label(el)}`);
    }
  }
  for (const el of everything) if (el.scrollTop > 0) el.scrollTop = 0;
  for (const [el, top] of scrolled) el.scrollTop = top;

  // 6. The AI notice is complete, on top, and not covered by anything.
  const bar = document.querySelector('.ai-bar')!;
  const b = bar.getBoundingClientRect();
  const language = document.querySelector('.language')!;
  const l = language.getBoundingClientRect();
  const en = document.documentElement.lang === 'en';
  if (language.textContent !== (en ? '中文' : 'English') || l.width < 44 || l.height < 44 ||
    l.left < b.right - 0.5 || l.right > width + 0.5 || Math.abs(l.top) > 0.5 || l.bottom > height ||
    !language.contains(document.elementFromPoint(l.left + l.width / 2, l.top + l.height / 2))) problems.add('语言切换按钮被挡住');
  if (bar.textContent !== (en ? 'AI assistant · Talk to a person' : '本服务由 AI 提供 · 可随时转人工')) problems.add('AI 标识文字不对');
  if (Math.abs(b.top) > 0.5 || b.width + l.width < Math.min(width, 480) - 0.5 || b.width < Math.min(width, 480) * 0.5 || b.bottom > height) problems.add('AI 标识不在屏幕顶部');
  for (const x of [0.1, 0.5, 0.9]) {
    const hit = document.elementFromPoint(b.left + b.width * x, b.top + b.height / 2);
    if (!hit || !bar.contains(hit)) problems.add('AI 标识被挡住');
  }
  return [...problems];
}
