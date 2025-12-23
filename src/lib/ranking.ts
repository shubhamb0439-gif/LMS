import type { User, UserProgress, QuizAttempt, UserActivity } from './supabase';

export type RankingData = {
  userId: string;
  totalPoints: number;
  tier: 'gold' | 'silver' | 'bronze';
  rank: number;
};

export function calculateUserPoints(
  progress: UserProgress[],
  quizAttempts: QuizAttempt[],
  activities: UserActivity[]
): number {
  const completionPoints = progress.filter(p => p.completed).length * 100;

  const quizPoints = quizAttempts.reduce((total, attempt) => {
    const scorePercentage = (attempt.score / attempt.total_questions) * 100;
    return total + scorePercentage;
  }, 0);

  const timePoints = progress.reduce((total, p) => {
    return total + Math.min(p.time_spent_seconds / 60, 120);
  }, 0);

  const streakBonus = calculateStreakBonus(activities);

  return Math.round(completionPoints + quizPoints + timePoints + streakBonus);
}

function calculateStreakBonus(activities: UserActivity[]): number {
  if (activities.length === 0) return 0;

  const sortedActivities = [...activities].sort(
    (a, b) => new Date(a.activity_date).getTime() - new Date(b.activity_date).getTime()
  );

  let currentStreak = 1;
  let maxStreak = 1;

  for (let i = 1; i < sortedActivities.length; i++) {
    const prevDate = new Date(sortedActivities[i - 1].activity_date);
    const currDate = new Date(sortedActivities[i].activity_date);
    const diffDays = Math.floor(
      (currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (diffDays === 1) {
      currentStreak++;
      maxStreak = Math.max(maxStreak, currentStreak);
    } else if (diffDays > 1) {
      currentStreak = 1;
    }
  }

  return maxStreak * 50;
}

export function assignTier(points: number, allPoints: number[]): 'gold' | 'silver' | 'bronze' {
  const sortedPoints = [...allPoints].sort((a, b) => b - a);
  const position = sortedPoints.indexOf(points);
  const percentile = (position / sortedPoints.length) * 100;

  if (percentile <= 20) return 'gold';
  if (percentile <= 50) return 'silver';
  return 'bronze';
}

export function getRankings(users: User[], allData: Map<string, {
  progress: UserProgress[];
  quizAttempts: QuizAttempt[];
  activities: UserActivity[];
}>): RankingData[] {
  const userPoints = users.map(user => {
    const data = allData.get(user.id);
    if (!data) return { userId: user.id, points: 0 };

    return {
      userId: user.id,
      points: calculateUserPoints(data.progress, data.quizAttempts, data.activities),
    };
  });

  const allPoints = userPoints.map(up => up.points);

  const rankings = userPoints.map((up, index) => ({
    userId: up.userId,
    totalPoints: up.points,
    tier: assignTier(up.points, allPoints),
    rank: index + 1,
  }));

  rankings.sort((a, b) => b.totalPoints - a.totalPoints);

  rankings.forEach((ranking, index) => {
    ranking.rank = index + 1;
  });

  return rankings;
}

export function getTierColor(tier: 'gold' | 'silver' | 'bronze' | null): string {
  switch (tier) {
    case 'gold':
      return 'text-yellow-500';
    case 'silver':
      return 'text-gray-400';
    case 'bronze':
      return 'text-orange-600';
    default:
      return 'text-gray-500';
  }
}

export function getTierBgColor(tier: 'gold' | 'silver' | 'bronze' | null): string {
  switch (tier) {
    case 'gold':
      return 'bg-yellow-100';
    case 'silver':
      return 'bg-gray-100';
    case 'bronze':
      return 'bg-orange-100';
    default:
      return 'bg-gray-50';
  }
}
