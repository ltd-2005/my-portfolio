// Text that types itself in through a few random characters
const GLYPHS = '!<>-_\\/[]{}—=+*^?#01';

export function scrambleTo(el, text, delay = 0) {
  const len = text.length; let f = 0;
  clearInterval(el._scr);
  el.textContent = '';
  setTimeout(() => {
    clearInterval(el._scr);
    el._scr = setInterval(() => {
      f++;
      el.textContent = [...text].map((ch, i) => (ch === ' ' || i < f / 1.5 ? ch : i < f ? GLYPHS[(Math.random() * GLYPHS.length) | 0] : '')).join('');
      if (f / 1.5 >= len) { clearInterval(el._scr); el.textContent = text; }
    }, 26);
  }, delay);
}
