// Themed system cursor: a cream arrow with a dark outline, and a matching hand over anything
// clickable (the 3D cases included). It is a real CSS cursor, so it never lags the pointer.
// Fine pointers only; touch keeps the system default.
export function createCursor() {
  if (!matchMedia('(pointer: fine)').matches) return { setCase() {} };
  const html = document.documentElement;
  html.classList.add('has-cursor');
  return { setCase(on) { html.classList.toggle('on-case', !!on); } };
}
