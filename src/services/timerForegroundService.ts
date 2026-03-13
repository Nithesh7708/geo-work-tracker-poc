import BackgroundService from 'react-native-background-actions';

import {formatHms} from './timeFormat';

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

type TimerTaskData = {startMs: number};

let runningStartMs: number | null = null;

async function timerTask(taskData: TimerTaskData) {
  const {startMs} = taskData;
  while (BackgroundService.isRunning()) {
    const elapsedSeconds = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
    await BackgroundService.updateNotification({
      taskDesc: `${formatHms(elapsedSeconds)} • Tap to open`,
    } as any);
    await sleep(1000);
  }
}

export async function startTimerForegroundService(startMs: number) {
  if (BackgroundService.isRunning()) {
    if (runningStartMs === startMs) return;
    await BackgroundService.stop();
  }
  runningStartMs = startMs;
  const options = {
    taskName: 'TimerRunning',
    taskTitle: 'Timer Running',
    taskDesc: '00:00:00 • Tap to open',
    taskIcon: {name: 'ic_launcher', type: 'mipmap'},
    color: '#2563eb',
    linkingURI: '',
    parameters: {startMs},
  };
  await BackgroundService.start(timerTask as any, options as any);
}

export async function stopTimerForegroundService() {
  if (BackgroundService.isRunning()) {
    await BackgroundService.stop();
  }
  runningStartMs = null;
}
