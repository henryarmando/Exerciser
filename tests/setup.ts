import { setUpTests } from 'react-native-reanimated';

// These libraries wait for native code that doesn't exist here, so each
// provides its own stand-in. Phone features are faked in fakePhone.ts instead.
setUpTests();
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
require('react-native-gesture-handler/jestSetup');
// Its stand-in leaves this one out. There is no second thread here to connect to.
jest.mock('react-native-gesture-handler/lib/module/handlers/gestures/installUIRuntimeBindings', () => ({
  installUIRuntimeBindings() {},
}));

jest.useFakeTimers();
