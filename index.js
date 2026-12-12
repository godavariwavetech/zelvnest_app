/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { registerBackgroundHandler } from './src/services/push';

// Must be set up outside the component tree: Android spins up a headless JS
// context for messages that arrive while the app is backgrounded or killed, and
// only code registered here runs in it.
registerBackgroundHandler();

AppRegistry.registerComponent(appName, () => App);
