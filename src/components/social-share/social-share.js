export class SocialShare extends HTMLElement {
  connectedCallback() {
    if (this.cleanup) return;
    const button = this.querySelector('.social-links__actuator');
    const list = this.querySelector('.social-links__list');
    if (!(button instanceof HTMLButtonElement) || !(list instanceof HTMLElement)) {
      throw new Error('Social share: button and link list are required.');
    }
    const setOpen = (open) => {
      list.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
    };
    const toggle = () => setOpen(list.hidden);
    const outside = (event) => {
      if (!list.hidden && event.target instanceof Node && !this.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (!list.hidden && event.key === 'Escape') {
        setOpen(false);
        button.focus();
      }
    };
    button.addEventListener('click', toggle);
    document.addEventListener('click', outside);
    document.addEventListener('keydown', escape);
    setOpen(false);
    button.hidden = false;
    this.cleanup = () => {
      button.removeEventListener('click', toggle);
      document.removeEventListener('click', outside);
      document.removeEventListener('keydown', escape);
      button.hidden = true;
      list.hidden = false;
    };
  }

  disconnectedCallback() {
    this.cleanup?.();
    this.cleanup = undefined;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('social-share')) {
  customElements.define('social-share', SocialShare);
}
