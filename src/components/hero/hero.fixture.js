export const metadata = {
  fixtures: {
    default: 'hero/default.html',
    short: 'hero/short.html',
    thin: 'hero/thin.html',
    editor: 'hero/editor.html',
    render: 'hero/render.html',
  },
};

/** @type {Record<string, { variant: 'default' | 'short' | 'thin' }>} */
const fixtures = {
  default: { variant: 'default' },
  short: { variant: 'short' },
  thin: { variant: 'thin' },
  editor: { variant: 'default' },
  render: { variant: 'default' },
};

export default fixtures;
