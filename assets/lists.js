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
    const open = list.classList.toggle('expanded');
    button.setAttribute('aria-expanded', String(open));
    button.textContent = open ? 'Show less' : 'Show all';
    list.tabIndex = open ? -1 : 0;
    layout();
  });
}

const studies = document.getElementById('studies');
if (studies) {
  const slides = [...studies.children];
  const controls = document.querySelector('.controls');
  const [prev, next] = controls.querySelectorAll('button');
  const range = controls.querySelector('input');
  const counter = controls.querySelector('span');
  let current = 0;
  range.max = slides.length;
  controls.hidden = false;
  studies.classList.add('slider');

  function update(index) {
    current = index;
    prev.disabled = index === 0;
    next.disabled = index === slides.length - 1;
    counter.textContent = (index + 1) + ' / ' + slides.length;
    range.value = index + 1;
    range.style.setProperty('--progress', index / (slides.length - 1) * 100 + '%');
    range.setAttribute('aria-valuetext', slides[index].querySelector('h3').textContent);
  }

  function show(index) {
    if (!slides[index]) return;
    studies.scrollLeft = index * studies.clientWidth;
    update(index);
  }

  prev.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
  range.addEventListener('input', () => show(range.valueAsNumber - 1));

  // Touch swipes, tabbing to links, and fragment navigation can all move the list.
  studies.addEventListener('scroll', () => {
    const index = Math.round(studies.scrollLeft / studies.clientWidth);
    if (slides[index] && index !== current) update(index);
  });
  function followFragment() {
    const index = slides.findIndex(slide => '#' + slide.id === location.hash);
    if (index >= 0) show(index);
  }
  update(0);
  followFragment();
  window.addEventListener('hashchange', followFragment);
}
