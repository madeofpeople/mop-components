export const metadata = {
  fixtures: {
    default: 'announcement-tout/default.html',
    secondary: 'announcement-tout/secondary.html',
    editor: 'announcement-tout/editor.html',
    render: 'announcement-tout/render.html',
  },
};

/** @type {Record<string, { variant: 'default' | 'secondary' }>} */
const fixtures = {
  default: { variant: 'default' },
  secondary: { variant: 'secondary' },
  editor: { variant: 'default' },
  render: { variant: 'default' },
};

export default fixtures;
