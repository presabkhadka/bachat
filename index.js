// App entry: register the background SMS task, then hand over to Expo Router.
import { AppRegistry } from 'react-native';

import { smsDrainTask } from './src/ingestion/headless';

AppRegistry.registerHeadlessTask('SmsDrain', () => smsDrainTask);

import 'expo-router/entry';
