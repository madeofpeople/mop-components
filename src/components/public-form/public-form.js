export function attachPublicForm(form, result, config) {
  if (!(form instanceof HTMLFormElement) || !(result instanceof HTMLElement)) {
    throw new Error('Public form is missing its form or result container.');
  }
  const started = form.querySelector('[data-started-at]');
  const button = form.querySelector('[type="submit"]');
  if (started instanceof HTMLInputElement) started.value = String(Date.now());
  let pending = false;

  function show(message, error = false, details = []) {
    const wrapper = document.createElement('div');
    wrapper.setAttribute('role', error ? 'alert' : 'status');
    const text = document.createElement('p');
    text.textContent = message;
    wrapper.appendChild(text);
    if (details.length) {
      const list = document.createElement('ul');
      for (const detail of details) {
        const item = document.createElement('li');
        item.textContent = detail;
        list.appendChild(item);
      }
      wrapper.appendChild(list);
    }
    result.replaceChildren(wrapper);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (pending) return;
    pending = true;
    if (button instanceof HTMLButtonElement) button.disabled = true;
    show(config.sending || 'Sending...');
    const fields = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ form_slug: form.dataset.formSlug, fields }),
      });
      const data = await response.json();
      if (response.ok && data?.success === true) {
        show(data.message || config.success || 'Your form was submitted.');
        form.reset();
        if (started instanceof HTMLInputElement) started.value = String(Date.now());
      } else {
        const errors = data?.errors && typeof data.errors === 'object'
          ? Object.values(data.errors).filter((error) => typeof error === 'string' && error !== '')
          : [];
        show(data?.message || config.generic || 'Something went wrong. Please try again.', true, errors);
      }
    } catch (error) {
      console.error('Public form request failed:', error);
      show(config.connection || 'We could not confirm your submission because the connection failed.', true);
    } finally {
      pending = false;
      if (button instanceof HTMLButtonElement) button.disabled = false;
    }
  });
}

if (typeof customElements !== 'undefined' && !customElements.get('public-form')) {
  customElements.define('public-form', class extends HTMLElement {
    connectedCallback() {
      if (this.dataset.enhanced === 'true') return;
      const form = this.querySelector('form');
      const result = this.querySelector('[data-form-result]');
      const config = JSON.parse(this.dataset.config || '{}');
      attachPublicForm(form, result, config);
      this.dataset.enhanced = 'true';
    }
  });
}
