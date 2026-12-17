const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Keep long lists readable with native scrolling, including without JavaScript.
for (const button of document.querySelectorAll('.expand')) {
  const list = document.getElementById(button.getAttribute('aria-controls'));
  const wrapper = document.createElement('div');
  wrapper.className = 'viewport';
  const rail = document.createElement('input');
  rail.type = 'range';
  rail.value = 0;
  rail.setAttribute('aria-label', 'Scroll ' + document.getElementById(list.getAttribute('aria-labelledby')).textContent);
  rail.setAttribute('aria-controls', list.id);
  rail.setAttribute('aria-orientation', 'vertical');
  list.before(wrapper);
  wrapper.append(list, rail);

  function sync() {
    const limit = list.scrollHeight - list.clientHeight;
    rail.value = limit ? list.scrollTop * 100 / limit : 0;
    rail.setAttribute('aria-valuetext', rail.value + '%');
  }
  function layout() {
    const expanded = list.classList.contains('expanded');
    const mobile = window.matchMedia('(max-width: 740px)').matches;
    const count = list.id === 'papers' ? (mobile ? 1 : 2) : (mobile ? 2 : 4);
    const first = list.firstElementChild;
    const last = list.children[Math.min(count, list.children.length) - 1];
    const height = last.getBoundingClientRect().bottom - first.getBoundingClientRect().top;
    list.style.maxHeight = expanded ? 'none' : Math.ceil(height) + 2 + 'px';
    rail.hidden = expanded || list.scrollHeight <= list.clientHeight;
    sync();
  }
  const observer = new ResizeObserver(layout);
  for (const item of list.children) observer.observe(item);
  rail.addEventListener('input', () => {
    list.scrollTop = (list.scrollHeight - list.clientHeight) * rail.valueAsNumber / 100;
  });
  list.addEventListener('scroll', sync);
  layout();
  button.hidden = false;
  button.addEventListener('click', () => {
    const start = list.offsetHeight;
    list.getAnimations().forEach(animation => animation.cancel());
    const open = list.classList.toggle('expanded');
    button.setAttribute('aria-expanded', String(open));
    button.textContent = open ? 'Show less' : 'Show all';
    list.tabIndex = open ? -1 : 0;
    layout();
    if (!reduceMotion.matches) {
      list.animate([{ maxHeight: start + 'px' }, { maxHeight: list.offsetHeight + 'px' }],
        { duration: 280, easing: 'cubic-bezier(.22,.7,.3,1)' });
    }
  });
}

for (const track of document.querySelectorAll('[data-carousel]')) {
  const slides = [...track.children];
  const controls = track.nextElementSibling;
  const [prev, next] = controls.querySelectorAll('button');
  const range = controls.querySelector('input');
  const counter = controls.querySelector('span');
  let current = 0;
  let visible = 1;
  let stride = 0;
  let destination = null;
  track.classList.add('slider');

  function update(index) {
    const last = slides.length - visible;
    current = index;
    prev.disabled = index === 0;
    next.disabled = index === last;
    const position = visible === 1 ? String(index + 1) : (index + 1) + '–' + (index + visible);
    counter.textContent = position + ' / ' + slides.length;
    range.value = index + 1;
    range.style.setProperty('--progress', index / Math.max(last, 1) * 100 + '%');
    const titles = slides.slice(index, index + visible).map(slide => slide.querySelector('h3, a').textContent.trim());
    range.setAttribute('aria-valuetext', titles.join(', '));
  }

  function show(index, animate = false) {
    index = Math.max(0, Math.min(index, slides.length - visible));
    const smooth = animate && !reduceMotion.matches;
    destination = smooth ? index : null;
    track.scrollTo({ left: index * stride, behavior: smooth ? 'smooth' : 'instant' });
    update(index);
  }

  function measure() {
    visible = Math.min(slides.length, Number(getComputedStyle(track).getPropertyValue('--visible')) || 1);
    stride = slides.length > 1 ? slides[1].getBoundingClientRect().left - slides[0].getBoundingClientRect().left : 0;
    range.max = slides.length - visible + 1;
    controls.hidden = visible === slides.length;
    show(current);
  }

  prev.addEventListener('click', () => show(current - 1, true));
  next.addEventListener('click', () => show(current + 1, true));
  range.addEventListener('input', () => show(range.valueAsNumber - 1));

  // Touch swipes, tabbing to links, and fragment navigation can all move the list.
  function syncPosition() {
    if (!stride) return;
    const index = Math.round(track.scrollLeft / stride);
    if (destination !== null && index !== destination) return;
    destination = null;
    if (index >= 0 && index <= slides.length - visible && index !== current) update(index);
  }
  track.addEventListener('scroll', syncPosition);
  for (const event of ['touchstart', 'wheel', 'focusin', 'keydown']) {
    track.addEventListener(event, () => { destination = null; }, { passive: true });
  }
  function followFragment() {
    const index = slides.findIndex(slide => '#' + slide.id === location.hash);
    if (index >= 0) show(index);
  }
  measure();
  new ResizeObserver(measure).observe(track);
  followFragment();
  window.addEventListener('hashchange', followFragment);
}
