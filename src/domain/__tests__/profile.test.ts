import {
  addDaysYMD,
  defaultDailyTarget,
  estimateSpendKobo,
  formatDateYMD,
  parseYMD,
  validateProfileInput,
} from '@/domain/profile';

const FIXED_NOW = new Date(2026, 11, 29, 12, 0, 0); // 29 Dec 2026 local

describe('date helpers', () => {
  it('formats and offsets local YYYY-MM-DD dates', () => {
    expect(formatDateYMD(FIXED_NOW)).toBe('2026-12-29');
    expect(addDaysYMD(FIXED_NOW, 3)).toBe('2027-01-01');
    expect(addDaysYMD(FIXED_NOW, -1)).toBe('2026-12-28');
  });

  it('strictly rejects impossible calendar dates', () => {
    expect(parseYMD('2026-02-28')).not.toBeNull();
    expect(parseYMD('2024-02-29')).not.toBeNull(); // leap year
    expect(parseYMD('2026-02-29')).toBeNull(); // non-leap year
    expect(parseYMD('2026-02-30')).toBeNull();
    expect(parseYMD('2026-13-01')).toBeNull();
    expect(parseYMD('not-a-date')).toBeNull();
  });
});

describe('validateProfileInput', () => {
  it('accepts valid quit_now input and converts Naira to kobo', () => {
    const result = validateProfileInput(
      {
        displayName: '  Tunde  ',
        quitMode: 'quit_now',
        baselineCigsPerDay: 12,
        cigsPerPack: 20,
        packPriceNaira: 1500.5,
        quitDate: FIXED_NOW.toISOString(),
      },
      FIXED_NOW
    );

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.data.displayName).toBe('Tunde');
      expect(result.data.packPriceKobo).toBe(150050);
      expect(result.data.dailyTargetCigs).toBe(0);
    }
  });

  it('rejects empty name, invalid numbers, and zero pack price', () => {
    const result = validateProfileInput(
      {
        displayName: '   ',
        quitMode: 'quit_now',
        baselineCigsPerDay: 0,
        cigsPerPack: 0,
        packPriceNaira: 0,
        quitDate: 'bad-date',
      },
      FIXED_NOW
    );

    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.displayName).toBeDefined();
      expect(result.errors.baselineCigsPerDay).toBeDefined();
      expect(result.errors.cigsPerPack).toBeDefined();
      expect(result.errors.packPriceNaira).toBeDefined();
      expect(result.errors.quitDate).toBeDefined();
    }
  });

  it('rejects future quit dates for already_quit', () => {
    const result = validateProfileInput(
      {
        displayName: 'Ada',
        quitMode: 'already_quit',
        baselineCigsPerDay: 10,
        cigsPerPack: 20,
        packPriceNaira: 1500,
        quitDate: '2026-12-30',
      },
      FIXED_NOW
    );
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.quitDate).toMatch(/future/i);
    }
  });

  it('rejects past target dates and out-of-range daily targets for reduce', () => {
    const result = validateProfileInput(
      {
        displayName: 'Chidi',
        quitMode: 'reduce',
        baselineCigsPerDay: 10,
        cigsPerPack: 20,
        packPriceNaira: 1500,
        quitDate: '2026-12-20',
        dailyTargetCigs: 15,
      },
      FIXED_NOW
    );
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.quitDate).toMatch(/future/i);
      expect(result.errors.dailyTargetCigs).toBeDefined();
    }
  });

  it('computes sensible default daily targets', () => {
    expect(defaultDailyTarget(10)).toBe(8);
    expect(defaultDailyTarget(20)).toBe(16);
    expect(defaultDailyTarget(1)).toBe(1);
  });
});

describe('estimateSpendKobo', () => {
  it('calculates 30-day spend accurately in kobo', () => {
    // 10 cigs/day, 20 cigs/pack = 0.5 pack/day -> 15 packs in 30 days * ₦1,500 = ₦22,500 = 2,250,000 kobo
    expect(estimateSpendKobo(10, 20, 150000, 30)).toBe(2250000);
    expect(estimateSpendKobo(10, 0, 150000, 30)).toBe(0);
  });
});
