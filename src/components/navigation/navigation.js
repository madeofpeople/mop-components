export class NavigationMenu extends HTMLElement {
  connectedCallback() {
    if (this.cleanup) return;
    const toggle = this.querySelector('.nav_toggle');
    const nav = this.querySelector('nav');
    const subnavToggles = Array.from(this.querySelectorAll('.subnav__toggle'));
    if (!toggle || !nav) throw new Error('Navigation: required component markup is missing.');

    const isDesktop = () => getComputedStyle(this).getPropertyValue('--navigation-desktop').trim() === '1';
    const setExpanded = (button, expanded) => button.setAttribute('aria-expanded', String(expanded));
    const onToggle = () => setExpanded(toggle, toggle.getAttribute('aria-expanded') !== 'true');
    const listeners = [];
    for (const button of subnavToggles) {
      const item = button.parentElement;
      const click = () => setExpanded(button, button.getAttribute('aria-expanded') !== 'true');
      const enter = () => { if (isDesktop()) setExpanded(button, true); };
      const leave = () => { if (isDesktop() && !item.contains(document.activeElement)) setExpanded(button, false); };
      const focus = (event) => {
        if (isDesktop() && event.target !== button) setExpanded(button, true);
      };
      const blur = (event) => {
        if (isDesktop() && !item.contains(event.relatedTarget) && !item.matches(':hover')) setExpanded(button, false);
      };
      button.addEventListener('click', click);
      item.addEventListener('mouseenter', enter);
      item.addEventListener('mouseleave', leave);
      item.addEventListener('focusin', focus);
      item.addEventListener('focusout', blur);
      button.hidden = false;
      listeners.push(() => {
        button.removeEventListener('click', click);
        item.removeEventListener('mouseenter', enter);
        item.removeEventListener('mouseleave', leave);
        item.removeEventListener('focusin', focus);
        item.removeEventListener('focusout', blur);
        button.hidden = true;
        setExpanded(button, false);
      });
    }
    const escape = (event) => {
      if (event.key !== 'Escape') return;
      const open = subnavToggles.find((button) => button.getAttribute('aria-expanded') === 'true'
        && button.parentElement.contains(document.activeElement));
      if (open) {
        open.focus();
        setExpanded(open, false);
      } else if (!isDesktop() && toggle.getAttribute('aria-expanded') === 'true') {
        setExpanded(toggle, false);
        toggle.focus();
      }
    };
    toggle.addEventListener('click', onToggle);
    this.addEventListener('keydown', escape);
    toggle.hidden = false;
    this.classList.add('is-upgraded');
    this.cleanup = () => {
      toggle.removeEventListener('click', onToggle);
      this.removeEventListener('keydown', escape);
      listeners.forEach((remove) => remove());
      toggle.hidden = true;
      setExpanded(toggle, false);
      this.classList.remove('is-upgraded');
    };
  }

  disconnectedCallback() {
    this.cleanup?.();
    this.cleanup = undefined;
  }
}

if (!customElements.get('nav-menu')) customElements.define('nav-menu', NavigationMenu);
