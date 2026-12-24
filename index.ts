import { registerRootComponent } from 'expo';
import { createElement } from 'react';

import { App } from './src/App';
import { realPhone } from './src/phone/realPhone';

registerRootComponent(() => createElement(App, { phone: realPhone }));
