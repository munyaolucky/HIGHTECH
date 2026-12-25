export interface Celebration {
  id: string;
  title: string;
  message: string;
  emoji: string;
  category: 'NATIONAL' | 'RELIGIOUS' | 'SEASONAL' | 'COLLEGE';
  startDate: string;
  endDate: string;
  priority: number;
}

export interface TimeGreeting {
  title: string;
  message: string;
  emoji: string;
}

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/**
 * Meeus/Jones/Butcher Gregorian Easter calculation.
 * Returns Easter Sunday in the supplied year.
 */
export function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);

  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;

  return new Date(year, month - 1, day, 12, 0, 0);
}

function shiftDate(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function fixedCelebration(
  year: number,
  id: string,
  month: number,
  day: number,
  title: string,
  message: string,
  emoji: string,
  category: Celebration['category'],
  priority = 10,
): Celebration {
  const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return {
    id,
    title,
    message,
    emoji,
    category,
    startDate: date,
    endDate: date,
    priority,
  };
}

export function getKenyanCelebrations(year: number): Celebration[] {
  const easter = getEasterSunday(year);
  const goodFriday = shiftDate(easter, -2);
  const easterMonday = shiftDate(easter, 1);

  return [
    fixedCelebration(
      year,
      'new-year',
      1,
      1,
      'Happy New Year!',
      'HIGHTECH INTERNATIONAL COLLEGE wishes our students, staff, parents and partners a successful and fulfilling year.',
      '🎆',
      'SEASONAL',
      20,
    ),

    fixedCelebration(
      year,
      'good-friday',
      goodFriday.getMonth() + 1,
      goodFriday.getDate(),
      'Blessed Good Friday',
      'May this day bring reflection, peace and hope to our college community.',
      '✝️',
      'RELIGIOUS',
      20,
    ),

    fixedCelebration(
      year,
      'easter-sunday',
      easter.getMonth() + 1,
      easter.getDate(),
      'Happy Easter!',
      'Wishing our entire HIGHTECH INTERNATIONAL COLLEGE community a joyful Easter celebration.',
      '🌷',
      'RELIGIOUS',
      20,
    ),

    fixedCelebration(
      year,
      'easter-monday',
      easterMonday.getMonth() + 1,
      easterMonday.getDate(),
      'Happy Easter Monday!',
      'May the spirit of hope and renewal remain with our college community.',
      '🌼',
      'RELIGIOUS',
      15,
    ),

    fixedCelebration(
      year,
      'labour-day',
      5,
      1,
      'Happy Labour Day!',
      'We recognise and appreciate the dedication of every worker, educator and professional.',
      '🛠️',
      'NATIONAL',
      20,
    ),

    fixedCelebration(
      year,
      'madaraka-day',
      6,
      1,
      'Happy Madaraka Day!',
      'HIGHTECH INTERNATIONAL COLLEGE celebrates Kenya and the achievements, responsibility and opportunities of self-governance.',
      '🇰🇪',
      'NATIONAL',
      20,
    ),

    fixedCelebration(
      year,
      'mashujaa-day',
      10,
      20,
      'Happy Mashujaa Day!',
      'We honour the heroes and heroines whose service and sacrifice continue to shape Kenya.',
      '🇰🇪',
      'NATIONAL',
      20,
    ),

    fixedCelebration(
      year,
      'jamhuri-day',
      12,
      12,
      'Happy Jamhuri Day!',
      'Celebrating Kenya, our shared heritage and the future we build through education and innovation.',
      '🇰🇪',
      'NATIONAL',
      20,
    ),

    fixedCelebration(
      year,
      'christmas',
      12,
      25,
      'Merry Christmas!',
      'May your Christmas be filled with peace, kindness, joy and renewed hope.',
      '🎄',
      'RELIGIOUS',
      20,
    ),

    fixedCelebration(
      year,
      'boxing-day',
      12,
      26,
      'Happy Boxing Day!',
      'Wishing our students, staff and families a peaceful and refreshing holiday.',
      '🎁',
      'SEASONAL',
      15,
    ),
  ];
}

export function getTimeGreeting(date: Date): TimeGreeting {
  const hour = date.getHours();

  if (hour >= 5 && hour < 12) {
    return {
      title: 'Good morning!',
      message: 'Start today with curiosity, confidence and a commitment to learning.',
      emoji: '🌅',
    };
  }

  if (hour >= 12 && hour < 17) {
    return {
      title: 'Good afternoon!',
      message: 'Keep making progress. Every practical lesson brings you closer to your goals.',
      emoji: '☀️',
    };
  }

  if (hour >= 17 && hour < 21) {
    return {
      title: 'Good evening!',
      message: 'Take a moment to reflect on what you have learned and achieved today.',
      emoji: '🌇',
    };
  }

  return {
    title: 'Welcome to HIGHTECH INTERNATIONAL COLLEGE!',
    message: 'Your next opportunity to learn, innovate and succeed starts here.',
    emoji: '🌙',
  };
}

export function getActiveCelebration(
  date: Date,
  customCelebrations: Celebration[] = [],
): Celebration | null {
  const today = dateKey(date);

  const all = [
    ...getKenyanCelebrations(date.getFullYear()),
    ...customCelebrations,
  ];

  return all
    .filter(
      (item) =>
        item.startDate <= today &&
        item.endDate >= today,
    )
    .sort((a, b) => b.priority - a.priority)[0] ?? null;
}
