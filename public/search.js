(function () {
  const indexNode = document.getElementById('city-index');
  if (!indexNode || !indexNode.textContent) return;
  const cities = JSON.parse(indexNode.textContent);
  const base = document.documentElement.getAttribute('data-base') || '/';

  function matches(city, query) {
    const q = query.trim().toLowerCase();
    if (!q) return false;
    if (city.city.toLowerCase().includes(q)) return true;
    if (city.state.toLowerCase().includes(q)) return true;
    if (city.code.toLowerCase() === q) return true;
    if (city.metro.toLowerCase().includes(q)) return true;
    const digits = q.replace(/\D/g, '');
    if (digits.length >= 3 && city.zips.some((zip) => zip.startsWith(digits))) return true;
    return false;
  }

  function href(city) {
    const target = city.path || `cities/${city.id}/`;
    return `${base}${String(target).replace(/^\//, '')}`;
  }

  function isVehicle(value) {
    return ['rv', 'boat', 'trailer', 'car', 'covered', 'enclosed', 'indoor', 'open'].includes(value);
  }

  function filterKey(type) {
    return type === 'indoor' ? 'enclosed' : type;
  }

  const states = [
    { name: 'Florida', code: 'FL', slug: 'florida' },
    { name: 'Arizona', code: 'AZ', slug: 'arizona' },
    { name: 'Texas', code: 'TX', slug: 'texas' },
    { name: 'Georgia', code: 'GA', slug: 'georgia' },
    { name: 'Nevada', code: 'NV', slug: 'nevada' },
    { name: 'North Carolina', code: 'NC', slug: 'north-carolina' },
    { name: 'California', code: 'CA', slug: 'california' },
    { name: 'South Carolina', code: 'SC', slug: 'south-carolina' },
    { name: 'Tennessee', code: 'TN', slug: 'tennessee' },
  ];

  function bestState(query) {
    const q = normPlace(query);
    if (!q) return null;
    return states.find((state) => normPlace(state.name) === q || state.code.toLowerCase() === q || state.slug === q) || null;
  }

  function selectedTypes(form) {
    const picked = [];
    if (form) {
      form.querySelectorAll('input[name="type"]:checked').forEach((box) => {
        if (isVehicle(box.value) && !picked.includes(box.value)) picked.push(box.value);
      });
      if (picked.length) return picked;
      const select = form.querySelector('select[name="type"]');
      if (select && isVehicle(select.value)) return [select.value];
      const hidden = form.querySelector('input[type="hidden"][name="type"]');
      if (hidden && isVehicle(hidden.value)) return [hidden.value];
    }
    const fromUrl = new URLSearchParams(window.location.search)
      .getAll('type')
      .flatMap((value) => value.split(','))
      .filter((value) => isVehicle(value));
    return [...new Set(fromUrl)];
  }

  function withTypes(url, types) {
    const next = new URL(url, window.location.origin);
    next.searchParams.delete('type');
    types.forEach((type) => next.searchParams.append('type', type));
    return `${next.pathname}${next.search}${next.hash}`;
  }

  function pageHref(urlPath) {
    return `${base}${String(urlPath).replace(/^\//, '')}`;
  }

  function normPlace(value) {
    return String(value)
      .toLowerCase()
      .replace(/\./g, '')
      .replace(/\bsaint\b/g, 'st')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function queryZip(value) {
    const match = String(value).trim().match(/^(\d{5})(?:-\d{4})?$/);
    return match ? match[1] : null;
  }

  function bestCity(query) {
    const q = normPlace(query);
    if (!q || queryZip(query)) return null;
    const exact = cities.filter((city) => {
      const name = normPlace(city.city);
      return name === q || `${name} ${city.code.toLowerCase()}` === q || normPlace(`${city.city}, ${city.code}`) === q;
    });
    if (exact.length === 1) return exact[0];
    if (exact.length > 1) return null;
    if (q.length < 4) return null;
    const prefix = cities.filter((city) => normPlace(city.city).startsWith(q));
    return prefix.length === 1 ? prefix[0] : null;
  }

  document.querySelectorAll('[data-city-search]').forEach((input) => {
    const list = document.getElementById(input.getAttribute('aria-controls') || '');
    if (!list) return;
    let active = -1;

    function render() {
      const found = cities.filter((city) => matches(city, input.value)).slice(0, 8);
      list.innerHTML = '';
      active = -1;
      if (!input.value.trim()) {
        list.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        return;
      }
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      const stateHit = bestState(input.value);
      if (stateHit) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = pageHref(`states/${stateHit.slug}/`);
        link.id = `${input.id}-opt-state`;
        link.setAttribute('role', 'option');
        link.textContent = `${stateHit.name} — state`;
        item.append(link);
        list.append(item);
      }
      if (!found.length && !stateHit) {
        const empty = document.createElement('li');
        empty.className = 'search-empty';
        empty.textContent = 'No listed city has that name. Press Search for nearest facilities.';
        list.append(empty);
        return;
      }
      found.forEach((city, index) => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = withTypes(href(city), selectedTypes(input.form));
        link.id = `${input.id}-opt-${index}`;
        link.setAttribute('role', 'option');
        link.textContent = `${city.city}, ${city.code}`;
        item.append(link);
        list.append(item);
      });
    }

    input.addEventListener('input', render);
    input.addEventListener('keydown', (event) => {
      const options = [...list.querySelectorAll('a')];
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (!options.length) return;
        event.preventDefault();
        active = event.key === 'ArrowDown' ? Math.min(options.length - 1, active + 1) : Math.max(0, active - 1);
        options.forEach((option, index) => option.classList.toggle('is-active', index === active));
        input.setAttribute('aria-activedescendant', options[active].id);
      }
      if (event.key === 'Enter' && active >= 0 && options[active]) {
        event.preventDefault();
        window.location.href = options[active].href;
      }
      if (event.key === 'Escape') {
        list.hidden = true;
        input.setAttribute('aria-expanded', 'false');
      }
    });

    const form = input.form;
    if (form) {
      form.addEventListener('submit', (event) => {
        const hidden = form.querySelector('input[type="hidden"][name="type"]');
        if (hidden && !hidden.value) hidden.disabled = true;
        const active = list.querySelector('a.is-active');
        const types = selectedTypes(form);
        if (active) {
          event.preventDefault();
          window.location.href = withTypes(active.href, types);
          return;
        }
        const stateHit = bestState(input.value);
        if (stateHit) {
          event.preventDefault();
          window.location.href = pageHref(`states/${stateHit.slug}/`);
          return;
        }
        const city = bestCity(input.value);
        if (city) {
          event.preventDefault();
          window.location.href = withTypes(href(city), types);
        }
      });
      form.querySelectorAll('.type-pills input').forEach((choice) => {
        choice.addEventListener('click', () => {
          if (choice.dataset.was === '1') {
            choice.checked = false;
            choice.dataset.was = '0';
          } else {
            form.querySelectorAll('.type-pills input').forEach((item) => {
              item.dataset.was = '0';
            });
            choice.dataset.was = '1';
          }
          render();
        });
      });
    }
  });

  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('[data-popular-city]') : null;
    if (!link) return;
    const types = selectedTypes(link.closest('form'));
    if (!types.length) return;
    event.preventDefault();
    window.location.href = withTypes(link.href, types);
  });

  const urlTypes = selectedTypes(null);
  const urlType = urlTypes[0] || '';
  if (urlTypes.length) {
    document.querySelectorAll('input[type="hidden"][name="type"]').forEach((input) => {
      if (!input.value) input.value = urlType;
    });
    const labels = {
      rv: 'RV storage',
      boat: 'boat storage',
      trailer: 'trailer storage',
      car: 'car or vehicle storage',
      covered: 'covered storage',
      enclosed: 'enclosed storage',
      indoor: 'indoor storage',
      open: 'open storage',
    };
    document.querySelectorAll('[data-type-note]').forEach((note) => {
      note.hidden = false;
      const text = note.querySelector('[data-type-copy]');
      const names = urlTypes.map((type) => labels[type] || type);
      if (text) {
        text.textContent = names.length === 1
          ? `Showing facilities that list ${names[0]}.`
          : `Showing facilities that match ${names.join(' and ')}.`;
      }
      const hub = note.querySelector('[data-boat-hub]');
      if (hub) hub.hidden = !urlTypes.includes('boat');
    });
  }

  const header = document.querySelector('.site-header');
  if (header) {
    const pin = () => {
      document.documentElement.style.setProperty('--header-sticky', `${header.offsetHeight}px`);
    };
    pin();
    window.addEventListener('resize', pin);
    const searchToggle = header.querySelector('[data-search-toggle]');
    const navToggle = header.querySelector('[data-nav-toggle]');
    searchToggle?.addEventListener('click', () => {
      const open = !header.classList.contains('is-search-open');
      header.classList.toggle('is-search-open', open);
      searchToggle.setAttribute('aria-expanded', String(open));
      if (open) header.querySelector('#header-q')?.focus();
    });
    navToggle?.addEventListener('click', () => {
      const open = !header.classList.contains('is-nav-open');
      header.classList.toggle('is-nav-open', open);
      navToggle.setAttribute('aria-expanded', String(open));
    });
  }

  document.querySelectorAll('[data-sheet-open]').forEach((button) => {
    const root = button.closest('[data-filter-root]') || document;
    const sheet = root.querySelector('[data-sheet]');
    if (!sheet) return;
    const openSheet = () => {
      sheet.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      document.body.classList.add('sheet-open');
    };
    const closeSheet = () => {
      sheet.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('sheet-open');
    };
    button.addEventListener('click', openSheet);
    sheet.querySelectorAll('[data-sheet-close]').forEach((control) => {
      control.addEventListener('click', closeSheet);
    });
    sheet.addEventListener('click', (event) => {
      if (event.target === sheet) closeSheet();
    });
  });

  const refreshers = [];
  let zipTable = null;

  function milesBetween(a, b) {
    const toRad = (value) => (value * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  async function censusZips() {
    if (zipTable) return zipTable;
    const response = await fetch(pageHref('zcta.csv'));
    if (!response.ok) return null;
    zipTable = new Map();
    for (const line of (await response.text()).split('\n')) {
      const [zip, lat, lng] = line.split(',');
      if (!zip || zip === 'zip') continue;
      zipTable.set(zip, { lat: Number(lat), lng: Number(lng) });
    }
    return zipTable;
  }

  document.querySelectorAll('[data-filter-bar]').forEach((bar) => {
    const root = bar.closest('[data-filter-root]') || document;
    const cards = [...root.querySelectorAll('[data-listing]')];
    cards.forEach((card, index) => {
      if (!card.dataset.order) card.dataset.order = String(index);
    });
    const empty = root.querySelector('[data-filter-empty]');
    const count = root.querySelector('[data-filter-count]');
    const status = root.querySelector('[data-sort-status]');
    const lengthInput = bar.querySelector('[data-min-length]');
    const sortSelect = bar.querySelector('[data-sort]');
    const zipInput = root.querySelector('[data-distance-zip]');
    const distancePanel = root.querySelector('[data-distance-panel]');
    const filterOpen = bar.querySelector('[data-sheet-open]');
    const list = root.querySelector('[data-listing-list]');
    const total = cards.length;
    const params = new URLSearchParams(window.location.search);
    let activeTypes = [...new Set(params.getAll('type').flatMap((value) => value.split(',')).map(filterKey))]
      .filter((value) => ['rv', 'boat', 'trailer', 'car', 'covered', 'enclosed', 'open'].includes(value));
    if (activeTypes.length) {
      bar.querySelectorAll('[data-filter]').forEach((item) => {
        const key = item.getAttribute('data-filter');
        item.setAttribute('aria-pressed', activeTypes.includes(key) ? 'true' : 'false');
      });
    }

    function sortValue() {
      return sortSelect ? sortSelect.value : 'default';
    }

    function apply() {
      const keys = [...bar.querySelectorAll('[data-filter]')]
        .filter((button) => button.getAttribute('data-filter') !== 'all' && button.getAttribute('aria-pressed') === 'true')
        .map((button) => button.getAttribute('data-filter'));
      activeTypes.forEach((typed) => {
        if (typed && !keys.includes(typed)) keys.push(typed);
      });
      const minLength = Number(lengthInput && lengthInput.value);
      const useLength = Number.isFinite(minLength) && minLength > 0;
      const mode = sortValue();
      const ranked = [...cards].sort((a, b) => {
        const orderA = Number(a.dataset.order);
        const orderB = Number(b.dataset.order);
        if (mode === 'price-asc' || mode === 'price-desc') {
          const priceA = a.getAttribute('data-monthly');
          const priceB = b.getAttribute('data-monthly');
          const left = priceA ? Number(priceA) : null;
          const right = priceB ? Number(priceB) : null;
          if (left == null && right == null) return orderA - orderB;
          if (left == null) return 1;
          if (right == null) return -1;
          return mode === 'price-asc' ? left - right || orderA - orderB : right - left || orderA - orderB;
        }
        if (mode === 'distance') {
          const left = a.dataset.miles ? Number(a.dataset.miles) : null;
          const right = b.dataset.miles ? Number(b.dataset.miles) : null;
          if (left == null && right == null) return orderA - orderB;
          if (left == null) return 1;
          if (right == null) return -1;
          return left - right || orderA - orderB;
        }
        return orderA - orderB;
      });
      if (list) ranked.forEach((card) => list.append(card));
      let shown = 0;
      let unknownLength = 0;
      ranked.forEach((card) => {
        const attrs = keys.every((key) => card.getAttribute(`data-${key}`) === 'true');
        const published = card.getAttribute('data-max-length');
        const tooShort = useLength && published && Number(published) < minLength;
        const ok = attrs && !tooShort;
        card.hidden = !ok;
        if (!ok) return;
        shown += 1;
        if (useLength && !published) unknownLength += 1;
      });
      if (empty) empty.hidden = shown !== 0;
      if (count) {
        const noun = shown === 1 ? 'facility' : 'facilities';
        const span = shown ? `1–${shown}` : '0';
        let text = `${span} of ${total} ${noun}`;
        if (useLength && unknownLength) {
          text += `. ${unknownLength} ${unknownLength === 1 ? 'has' : 'have'} no published length, so ${unknownLength === 1 ? 'it is' : 'they are'} not ruled out`;
        }
        count.textContent = text;
      }
      if (distancePanel) distancePanel.hidden = mode !== 'distance';
      if (filterOpen) {
        const active = keys.length + (useLength ? 1 : 0);
        filterOpen.textContent = active ? `Filters · ${active}` : 'Filters';
      }
      if (status) {
        if (mode === 'price-asc' || mode === 'price-desc') {
          status.textContent = 'Lowest published monthly price first. Lots without a monthly price stay last.';
        } else if (mode === 'distance' && !cards.some((card) => card.dataset.miles)) {
          status.textContent = 'Use your location, or enter a ZIP. Lots without a point stay last.';
        } else if (mode === 'distance') {
          status.textContent = 'Nearest first. Lots without a point stay last.';
        } else {
          status.textContent = '';
        }
      }
      if (window.refreshResultMap) window.refreshResultMap();
    }

    async function measureZip() {
      const zip = (zipInput?.value || '').replace(/\D/g, '').slice(0, 5);
      if (zip.length !== 5) return;
      const table = await censusZips();
      const origin = table && table.get(zip);
      if (!origin || !Number.isFinite(origin.lat)) {
        if (status) status.textContent = 'That ZIP is not in the Census table. Try a ZIP from a listed facility.';
        return;
      }
      cards.forEach((card) => {
        const lat = Number(card.getAttribute('data-lat'));
        const lng = Number(card.getAttribute('data-lng'));
        let point = null;
        if (card.hasAttribute('data-lat') && Number.isFinite(lat) && Number.isFinite(lng)) {
          point = { lat, lng };
        } else {
          const cardZip = card.getAttribute('data-zip');
          const centroid = cardZip && table.get(cardZip);
          if (centroid && Number.isFinite(centroid.lat)) point = centroid;
        }
        if (!point) delete card.dataset.miles;
        else card.dataset.miles = String(milesBetween(origin, point));
      });
      if (sortSelect) sortSelect.value = 'distance';
      apply();
    }

    bar.addEventListener('click', (event) => {
      const button = event.target.closest('[data-filter]');
      if (!button || !bar.contains(button)) return;
      event.preventDefault();
      const filter = button.getAttribute('data-filter');
      if (filter === 'all') {
        activeTypes = [];
        bar.querySelectorAll('[data-filter]').forEach((item) => {
          item.setAttribute('aria-pressed', item === button ? 'true' : 'false');
        });
      } else {
        const next = button.getAttribute('aria-pressed') !== 'true';
        button.setAttribute('aria-pressed', next ? 'true' : 'false');
        if (!next) activeTypes = activeTypes.filter((type) => type !== filter);
        const any = [...bar.querySelectorAll('[data-filter]')].some(
          (item) => item.getAttribute('data-filter') !== 'all' && item.getAttribute('aria-pressed') === 'true',
        );
        const all = bar.querySelector('[data-filter="all"]');
        if (all) all.setAttribute('aria-pressed', any ? 'false' : 'true');
      }
      apply();
    });

    if (lengthInput) lengthInput.addEventListener('input', apply);
    if (sortSelect) {
      sortSelect.addEventListener('change', () => {
        if (sortSelect.value === 'distance' && zipInput && zipInput.value.replace(/\D/g, '').length === 5) {
          measureZip();
          return;
        }
        apply();
      });
    }
    if (zipInput && !zipInput.closest('[data-distance-form]')) {
      zipInput.addEventListener('change', measureZip);
    }
    root.querySelector('[data-zip-go]')?.addEventListener('click', measureZip);
    root.querySelector('[data-near-me-lite]')?.addEventListener('click', () => {
      if (!navigator.geolocation) {
        if (status) status.textContent = 'This browser cannot share a location. Enter a ZIP instead.';
        return;
      }
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const origin = { lat: position.coords.latitude, lng: position.coords.longitude };
          const table = await censusZips();
          cards.forEach((card) => {
            const lat = Number(card.getAttribute('data-lat'));
            const lng = Number(card.getAttribute('data-lng'));
            let point = null;
            if (card.hasAttribute('data-lat') && Number.isFinite(lat) && Number.isFinite(lng)) {
              point = { lat, lng };
            } else if (table) {
              const cardZip = card.getAttribute('data-zip');
              const centroid = cardZip && table.get(cardZip);
              if (centroid && Number.isFinite(centroid.lat)) point = centroid;
            }
            if (!point) delete card.dataset.miles;
            else card.dataset.miles = String(milesBetween(origin, point));
          });
          if (sortSelect) sortSelect.value = 'distance';
          apply();
        },
        () => {
          if (status) status.textContent = 'Location was blocked. Enter a ZIP instead.';
        },
        { enableHighAccuracy: false, timeout: 8000 },
      );
    });
    refreshers.push(apply);
    apply();
  });

  window.refreshListingFilters = () => {
    refreshers.forEach((apply) => apply());
  };

  let storageMenuPromise = null;

  function loadStorageMenu() {
    if (!storageMenuPromise) {
      storageMenuPromise = fetch(pageHref('storage-menu.json'))
        .then((response) => {
          if (!response.ok) throw new Error('storage menu');
          return response.json();
        })
        .catch(() => null);
    }
    return storageMenuPromise;
  }

  function menuElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function paintStorageMenu(stepper, data) {
    if (stepper.getAttribute('data-ready') === 'true' || !data || !Array.isArray(data.types)) return;
    stepper.setAttribute('data-ready', 'true');
    data.types.forEach((type) => {
      const statesPanel = document.createElement('div');
      statesPanel.dataset.stepPanel = `type-${type.id}`;
      statesPanel.hidden = true;
      const backTypes = menuElement('button', 'step-back', '‹ All types');
      backTypes.type = 'button';
      backTypes.setAttribute('data-step-back', 'types');
      const stateList = menuElement('ul', 'step-links');
      const cityPanels = [];
      type.states.forEach((state) => {
        const stateId = `type-${type.id}--${state.slug}`;
        const li = document.createElement('li');
        const button = menuElement('button', 'step-choice');
        button.type = 'button';
        button.setAttribute('data-step-to', stateId);
        const chev = menuElement('span', 'chev', '›');
        chev.setAttribute('aria-hidden', 'true');
        button.append(
          menuElement('span', '', state.name),
          menuElement('span', 'count', state.pages.length === 1 ? '1 city' : `${state.pages.length} cities`),
          chev,
        );
        li.append(button);
        stateList.append(li);

        const citiesPanel = document.createElement('div');
        citiesPanel.dataset.stepPanel = stateId;
        citiesPanel.hidden = true;
        const backStates = menuElement('button', 'step-back', '‹ All states');
        backStates.type = 'button';
        backStates.setAttribute('data-step-back', `type-${type.id}`);
        const cityList = menuElement('ul', 'step-links');
        state.pages.forEach((page) => {
          const item = document.createElement('li');
          const link = document.createElement('a');
          link.href = pageHref(page.path);
          link.append(
            menuElement('span', '', page.city),
            menuElement('span', 'count', page.count === 1 ? '1 location' : `${page.count} locations`),
          );
          item.append(link);
          cityList.append(item);
        });
        citiesPanel.append(
          backStates,
          menuElement('p', 'step-heading', `${type.label} in ${state.name}`),
          cityList,
        );
        cityPanels.push(citiesPanel);
      });
      statesPanel.append(
        backTypes,
        menuElement('p', 'step-heading', type.label),
        menuElement('p', 'menu-label', 'Choose a state'),
        stateList,
      );
      stepper.append(statesPanel);
      cityPanels.forEach((panel) => stepper.append(panel));
    });
  }

  function resetSteppers(scope) {
    scope.querySelectorAll('[data-stepper]').forEach((stepper) => {
      stepper.querySelectorAll('[data-step-panel]').forEach((panel, index) => {
        panel.hidden = index !== 0;
      });
      const scroller = stepper.closest('[data-menu-panel]');
      if (scroller) scroller.scrollTop = 0;
    });
  }

  function showStep(stepper, id) {
    const shell = stepper.closest('[data-menu-panel]');
    if (shell && shell.hidden) return;
    let next = null;
    stepper.querySelectorAll('[data-step-panel]').forEach((panel) => {
      const match = panel.getAttribute('data-step-panel') === id;
      panel.hidden = !match;
      if (match) next = panel;
    });
    if (!next) return;
    if (shell) shell.scrollTop = 0;
    const focusTarget = next.querySelector('[data-step-back], button, a');
    if (focusTarget instanceof HTMLElement) focusTarget.focus({ preventScroll: true });
  }

  document.querySelectorAll('[data-stepper]').forEach((stepper) => {
    stepper.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const to = target.closest('[data-step-to]');
      const back = target.closest('[data-step-back]');
      if ((!to && !back) || !stepper.contains(to || back)) return;
      event.preventDefault();
      if (back) {
        showStep(stepper, back.getAttribute('data-step-back') || '');
        return;
      }
      const id = to.getAttribute('data-step-to') || '';
      const existing = id ? stepper.querySelector(`[data-step-panel="${CSS.escape(id)}"]`) : null;
      if (existing) {
        showStep(stepper, id);
        return;
      }
      if (!stepper.hasAttribute('data-storage-menu')) return;
      const status = stepper.querySelector('[data-menu-status]');
      if (status) status.hidden = false;
      loadStorageMenu().then((data) => {
        if (status) status.hidden = true;
        if (!data) {
          const href = to.getAttribute('href');
          if (href) window.location.assign(href);
          return;
        }
        paintStorageMenu(stepper, data);
        showStep(stepper, id);
      });
    });
  });

  function closeMenus(except) {
    document.querySelectorAll('[data-menu]').forEach((menu) => {
      if (menu === except) return;
      const button = menu.querySelector('[aria-expanded]');
      const panel = menu.querySelector('[data-menu-panel]');
      if (button) {
        button.setAttribute('aria-expanded', 'false');
        button.dataset.pinned = 'false';
      }
      if (panel) panel.hidden = true;
      resetSteppers(menu);
    });
  }

  document.querySelectorAll('[data-menu]').forEach((menu) => {
    const button = menu.querySelector('[aria-expanded]');
    const panel = menu.querySelector('[data-menu-panel]');
    if (!button || !panel) return;
    const wide = () => window.matchMedia('(min-width: 861px)').matches;
    let closeTimer = 0;
    const openMenu = () => {
      window.clearTimeout(closeTimer);
      closeMenus(menu);
      resetSteppers(menu);
      button.setAttribute('aria-expanded', 'true');
      panel.hidden = false;
      if (panel.hasAttribute('data-storage-menu')) loadStorageMenu();
    };
    menu.addEventListener('mouseenter', () => {
      if (!wide()) return;
      openMenu();
    });
    menu.addEventListener('mouseleave', () => {
      if (!wide() || button.dataset.pinned === 'true') return;
      window.clearTimeout(closeTimer);
      closeTimer = window.setTimeout(() => {
        button.setAttribute('aria-expanded', 'false');
        panel.hidden = true;
        resetSteppers(menu);
      }, 280);
    });
    button.addEventListener('click', () => {
      const pinned = button.dataset.pinned === 'true';
      closeMenus(menu);
      if (pinned) {
        button.dataset.pinned = 'false';
        button.setAttribute('aria-expanded', 'false');
        panel.hidden = true;
        resetSteppers(menu);
        return;
      }
      resetSteppers(menu);
      button.dataset.pinned = 'true';
      button.setAttribute('aria-expanded', 'true');
      panel.hidden = false;
      if (panel.hasAttribute('data-storage-menu')) loadStorageMenu();
    });
    button.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeMenus();
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        button.setAttribute('aria-expanded', 'true');
        panel.hidden = false;
        panel.querySelector('button, a')?.focus();
      }
    });
  });
  document.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('[data-menu]')) return;
    closeMenus();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenus();
  });

  function markPins(id) {
    document.querySelectorAll('[data-pins]').forEach((pin) => {
      const ids = (pin.getAttribute('data-pins') || '').split(' ');
      pin.classList.toggle('is-hot', Boolean(id) && ids.includes(id));
    });
  }
  document.addEventListener('mouseover', (event) => {
    const card = event.target instanceof Element ? event.target.closest('[data-listing]') : null;
    markPins(card ? card.id : '');
  });
  document.addEventListener('focusin', (event) => {
    const card = event.target instanceof Element ? event.target.closest('[data-listing]') : null;
    if (card) markPins(card.id);
  });

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        seen.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    document.querySelectorAll('.listing, .state-card, .place-link').forEach((card) => {
      card.classList.add('will-enter');
      seen.observe(card);
    });
  }
})();
