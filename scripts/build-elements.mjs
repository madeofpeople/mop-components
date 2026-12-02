import { build } from 'vite';
import { elements, elementConfig } from '../vite.elements.config.mjs';

for (const element of Object.keys(elements)) {
  await build({ ...elementConfig(element), configFile: false });
}
