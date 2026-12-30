import { validateDailyCheckinInput } from '@/domain/checkins';
import {
  MAX_DAILY_NOTIFICATIONS,
  isWithinQuietHours,
  planLocalNotifications,
} from '@/domain/reminders';
import { DEFAULT_SETTINGS } from '@/domain/settings';

describe('validateDailyCheckinInput', () => {
  it('accepts valid 3-question check-in and trims strings', () => {
    const res = validateDailyCheckinInput({
      feeling: ' Hopeful ',
      cravingManagement: 'Used breathing / SOS',
      todayGoal: '  Stay completely smoke-free  ',
      note: '  Good morning walk  ',
    });
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.data.feeling).toBe('Hopeful');
      expect(res.data.todayGoal).toBe('Stay completely smoke-free');
      expect(res.data.note).toBe('Good morning walk');
    }
  });

  it('rejects missing required fields and overly long notes', () => {
    const res = validateDailyCheckinInput({
      feeling: '',
      cravingManagement: '',
      todayGoal: '',
      note: 'a'.repeat(241),
    });
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.errors.feeling).toBeDefined();
      expect(res.errors.cravingManagement).toBeDefined();
      expect(res.errors.todayGoal).toBeDefined();
      expect(res.errors.note).toBeDefined();
    }
  });
});

describe('isWithinQuietHours & planLocalNotifications', () => {
  it('handles overnight wrap-around quiet hours (22:00 to 07:00)', () => {
    expect(isWithinQuietHours(23, 30, '22:00', '07:00')).toBe(true);
    expect(isWithinQuietHours(0, 15, '22:00', '07:00')).toBe(true);
    expect(isWithinQuietHours(6, 59, '22:00', '07:00')).toBe(true);
    expect(isWithinQuietHours(7, 0, '22:00', '07:00')).toBe(false);
    expect(isWithinQuietHours(14, 0, '22:00', '07:00')).toBe(false);
    expect(isWithinQuietHours(21, 59, '22:00', '07:00')).toBe(false);
  });

  it('skips reminders inside quiet hours and never exceeds max daily cap', () => {
    const insideQuiet = planLocalNotifications(
      { ...DEFAULT_SETTINGS, remindersEnabled: 'true', reminderTime: '23:00' },
      null,
      null
    );
    expect(insideQuiet).toHaveLength(0);

    const daytime = planLocalNotifications(
      { ...DEFAULT_SETTINGS, remindersEnabled: 'true', reminderTime: '09:00' },
      null,
      null
    );
    expect(daytime.length).toBeGreaterThan(0);
    expect(daytime.length).toBeLessThanOrEqual(MAX_DAILY_NOTIFICATIONS);
  });
});
