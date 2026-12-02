import { calendarLinks } from './calendar-links.js';

let instance = 0;

export class AddToCalendarButton extends HTMLElement {
  connectedCallback() {
    if (this.cleanup) return;
    const button = this.querySelector('.atc-actuator');
    const drawer = this.querySelector('.atc-drawer');
    const google = this.querySelector('.atc-google');
    const apple = this.querySelector('.atc-apple');
    const outlook = this.querySelector('.atc-outlook');
    const status = this.querySelector('.atc-status');
    if (!button || !drawer || !google || !apple || !outlook || !status) {
      throw new Error('Add to Calendar: required component markup is missing.');
    }

    let links;
    let icsUrl;
    try {
      links = calendarLinks(this.dataset);
      icsUrl = URL.createObjectURL(new Blob([links.ics], { type: 'text/calendar;charset=utf-8' }));
    } catch (error) {
      status.textContent = this.dataset.errorMessage || 'Could not prepare this event for a calendar.';
      console.error('Add to Calendar:', error);
      return;
    }
    google.href = links.google;
    outlook.href = links.outlook;
    apple.href = icsUrl;
    if (!drawer.id) drawer.id = `atc-drawer-${++instance}`;
    button.setAttribute('aria-controls', drawer.id);
    button.disabled = false;
    status.textContent = '';

    const setOpen = (open) => {
      drawer.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
    };
    const toggle = () => setOpen(drawer.hidden);
    const outside = (event) => {
      if (!this.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (!drawer.hidden && event.key === 'Escape') {
        setOpen(false);
        button.focus();
      }
    };
    button.addEventListener('click', toggle);
    document.addEventListener('click', outside);
    document.addEventListener('keydown', escape);
    this.cleanup = () => {
      button.removeEventListener('click', toggle);
      document.removeEventListener('click', outside);
      document.removeEventListener('keydown', escape);
      URL.revokeObjectURL(icsUrl);
      button.disabled = true;
      setOpen(false);
    };
  }

  disconnectedCallback() {
    this.cleanup?.();
    this.cleanup = undefined;
  }
}

if (!customElements.get('add-to-calendar-button')) {
  customElements.define('add-to-calendar-button', AddToCalendarButton);
}
