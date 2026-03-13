import type {UserRole} from './roles';

export type UserProfile = {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
};

export type ActiveTimer = {
  uid: string;
  userName: string;
  startMs: number;
  status: 'running';
};

export type TimerSession = {
  uid: string;
  userName: string;
  startMs: number;
  endMs: number;
  durationSec: number;
};

export type ActivityLogType = 'TIMER_STARTED' | 'TIMER_STOPPED' | 'TIMER_KILLED' | 'LOGIN' | 'LOGOUT';
