import { setUpTests } from 'react-native-reanimated';

// These two libraries wait for native code that doesn't exist here, so each
// provides its own stand-in. Phone features are faked in fakePhone.ts instead.
setUpTests();
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

jest.useFakeTimers();
