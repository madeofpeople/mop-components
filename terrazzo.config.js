import { defineConfig } from '@terrazzo/parser';
import css from '@terrazzo/plugin-css';
import sass from '@terrazzo/plugin-sass';

export default defineConfig({
  tokens: './src/design-tokens/tokens.resolver.json',
  outDir: './tokens/',
  plugins: [
    css({
      filename: 'tokens.css',
      legacyHex: true,
      variableName: (token) => token.id.replaceAll('.', '-'),
      permutations: [
        {
          input: { theme: 'dark' },
          prepare: (contents) => `:root, :root[data-theme="dark"] {
  color-scheme: dark;
  ${contents}
}`,
        },
        {
          input: { theme: 'light' },
          prepare: (contents) => `@media (prefers-color-scheme: light) {
  :root:not([data-theme]) {
    color-scheme: light;
    ${contents}
  }
}

:root[data-theme="light"] {
  color-scheme: light;
  ${contents}
}`,
        },
      ],
    }),
    sass({ filename: 'tokens.scss' }),
    {
      name: 'wordpress-theme',
      enforce: 'post',
      build({ getTransforms, outputFile }) {
        const presets = [
          ['accent', 'Accent', 'color.accent'],
          // WordPress reserves has-text-color as a generic flag for any text color.
          ['foreground', 'Text', 'color.text'],
          ['surface', 'Surface', 'color.page-bg'],
          ['muted', 'Muted', 'color.gray-4'],
        ].map(([slug, name, id]) => {
          const [token] = getTransforms({ format: 'css', id, input: { theme: 'dark' } });
          if (!token || typeof token.localID !== 'string') {
            throw new Error(`Missing CSS transform for WordPress preset ${id}`);
          }
          return { slug, name, color: `var(${token.localID})` };
        });
        outputFile('theme.json', JSON.stringify({
          version: 3,
          settings: {
            color: {
              custom: false,
              defaultPalette: false,
              palette: presets,
            },
            typography: { customFontSize: false, defaultFontSizes: false, fontSizes: [] },
          },
        }, null, 2) + '\n');
        outputFile('presets.css', presets.map(({ slug, color }) =>
          `.has-${slug}-color { color: ${color} !important; }\n` +
          `.has-${slug}-background-color { background-color: ${color} !important; }\n` +
          `.has-${slug}-border-color { border-color: ${color} !important; }`,
        ).join('\n') + '\n');
      },
    },
  ],
}, { cwd: new URL('./', import.meta.url) });
