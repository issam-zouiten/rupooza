import type { ArenaTournament, TournamentStatus } from './types';

function parseHHMM(raw: string | undefined, fallbackH: number, fallbackM: number): { h: number; m: number } {
  if (!raw) return { h: fallbackH, m: fallbackM };
  const match = raw.match(/(\d{1,2}):(\d{2})/);
  if (!match) return { h: fallbackH, m: fallbackM };
  return { h: Math.min(23, Math.max(0, Number(match[1]))), m: Math.min(59, Math.max(0, Number(match[2]))) };
}

/** Computes target timestamps for the tournament week starting on `week_start` (Monday UTC). */
export function getWeekScheduleDates(tournament: ArenaTournament) {
  const [y, mo, d] = tournament.week_start.split('-').map(Number);
  const monday = new Date(Date.UTC(y, (mo || 1) - 1, d || 1, 0, 0, 0));

  const qStartTime = parseHHMM(tournament.config.qualifier_start, 0, 0);
  const qEndTime = parseHHMM(tournament.config.qualifier_end, 23, 59);
  const liveTime = parseHHMM(tournament.config.live_start, 20, 0);

  // Friday = Monday + 4 days
  const qualifierStart = new Date(monday.getTime() + 4 * 86400000);
  qualifierStart.setUTCHours(qStartTime.h, qStartTime.m, 0, 0);

  // Saturday = Monday + 5 days
  const qualifierEnd = new Date(monday.getTime() + 5 * 86400000);
  qualifierEnd.setUTCHours(qEndTime.h, qEndTime.m, 59, 0);

  // Sunday = Monday + 6 days
  const liveStart = new Date(monday.getTime() + 6 * 86400000);
  liveStart.setUTCHours(liveTime.h, liveTime.m, 0, 0);

  // Next Monday
  const nextWeekStart = new Date(monday.getTime() + 7 * 86400000);

  return {
    monday,
    qualifierStart,
    qualifierEnd,
    liveStart,
    nextWeekStart,
  };
}

export function getNextPhaseTarget(tournament: ArenaTournament): {
  label: string;
  targetIso: string;
} {
  const sched = getWeekScheduleDates(tournament);
  const map: Record<TournamentStatus, { label: string; targetIso: string }> = {
    registration: {
      label: 'انطلاق جولة التصفيات',
      targetIso: sched.qualifierStart.toISOString(),
    },
    qualifier: {
      label: 'إغلاق التصفيات وقرعة الـ 64',
      targetIso: sched.qualifierEnd.toISOString(),
    },
    live: {
      label: 'الجولة النهائية المباشرة',
      targetIso: sched.liveStart.toISOString(),
    },
    finished: {
      label: 'بداية الأسبوع القادم',
      targetIso: sched.nextWeekStart.toISOString(),
    },
  };
  return map[tournament.status];
}
