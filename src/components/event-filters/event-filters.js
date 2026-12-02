class EventFilters extends HTMLElement {
  connectedCallback() {
    if (this.bound) {
      this.listing = this.closest('event-listing');
      this.listing?.addEventListener('click', this.onPaginationClick, true);
      return;
    }
    this.bound = true;
    this.addEventListener('submit', () => this.preserveCurrentQuery(), true);
    this.addEventListener('click', (event) => {
      const link = event.target.closest('.event-filters__clear');
      if (!link || !this.contains(link)) return;
      const url = new URL(window.location.href);
      this.ownNames().forEach((name) => url.searchParams.delete(name));
      url.searchParams.delete(this.dataset.pageKey);
      link.href = url.pathname + url.search + url.hash;
    }, true);
    this.listing = this.closest('event-listing');
    this.onPaginationClick = (event) => {
      const link = event.target.closest('nav.pagination a');
      if (!link || !this.listing.contains(link)) return;
      const pageKey = this.dataset.pageKey;
      const previous = new URL(link.href);
      const page = previous.searchParams.get(pageKey);
      if (!page) return;
      const current = new URL(window.location.href);
      current.searchParams.set(pageKey, page);
      const destination = new URL(previous);
      for (const name of new Set([...previous.searchParams.keys(), ...current.searchParams.keys()])) {
        destination.searchParams.delete(name);
        current.searchParams.getAll(name).forEach((value) => destination.searchParams.append(name, value));
      }
      const partialValue = link.getAttribute('hx-get');
      if (partialValue) {
        const partial = new URL(partialValue, window.location.href);
        const usesPageKey = partial.searchParams.has(pageKey);
        for (const name of new Set([...previous.searchParams.keys(), ...current.searchParams.keys()])) {
          if (name === pageKey && !usesPageKey) continue;
          partial.searchParams.delete(name);
          current.searchParams.getAll(name).forEach((value) => partial.searchParams.append(name, value));
        }
        link.setAttribute('hx-get', partial.href);
        window.htmx?.process(link);
      }
      link.href = destination.href;
    };
    this.listing?.addEventListener('click', this.onPaginationClick, true);
  }

  disconnectedCallback() {
    this.listing?.removeEventListener('click', this.onPaginationClick, true);
  }

  ownNames() {
    return new Set([...this.querySelectorAll('input:not([type="hidden"])[name], select[name]')].map((input) => input.name));
  }

  preserveCurrentQuery() {
    const form = this.querySelector('form');
    const own = this.ownNames();
    form.querySelectorAll('[data-filter-preserved]').forEach((input) => input.remove());
    for (const [name, value] of new URLSearchParams(window.location.search)) {
      if (own.has(name) || name === this.dataset.pageKey) continue;
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value;
      input.setAttribute('data-filter-preserved', '');
      form.append(input);
    }
  }
}

if (!customElements.get('event-filters')) {
  customElements.define('event-filters', EventFilters);
}
