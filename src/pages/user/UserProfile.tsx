import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { User, Award, Clock, Target, TrendingUp } from 'lucide-react';
import { getTierColor, getTierBgColor } from '../../lib/ranking';

export function UserProfile() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    completedModules: 0,
    quizzesTaken: 0,
    averageScore: 0,
    timeSpent: 0,
    recentScores: [] as number[],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadProfileData();
    }
  }, [user]);

  const loadProfileData = async () => {
    if (!user) return;

    try {
      const { data: progress } = await supabase
        .from('user_progress')
        .select('*')
        .eq('user_id', user.id);

      const { data: attempts } = await supabase
        .from('quiz_attempts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);

      const completedCount = progress?.filter(p => p.completed).length || 0;
      const totalTime = progress?.reduce((sum, p) => sum + p.time_spent_seconds, 0) || 0;
      const avgScore = attempts && attempts.length > 0
        ? attempts.reduce((sum, a) => sum + (a.score / a.total_questions) * 100, 0) / attempts.length
        : 0;
      const recentScores = attempts?.map(a => (a.score / a.total_questions) * 100) || [];

      setStats({
        completedModules: completedCount,
        quizzesTaken: attempts?.length || 0,
        averageScore: avgScore,
        timeSpent: totalTime,
        recentScores,
      });
    } catch (error) {
      console.error('Error loading profile data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">My Profile</h1>
        <p className="text-gray-600 mt-1">View your learning progress and achievements</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="text-center">
              <div className={`w-24 h-24 rounded-full mx-auto mb-4 flex items-center justify-center ${
                user?.ranking_tier ? getTierBgColor(user.ranking_tier) : 'bg-gray-100'
              }`}>
                <User className={`w-12 h-12 ${
                  user?.ranking_tier ? getTierColor(user.ranking_tier) : 'text-gray-400'
                }`} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-1">{user?.full_name}</h2>
              <p className="text-gray-600 mb-4">{user?.email}</p>

              {user?.ranking_tier && (
                <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full ${getTierBgColor(user.ranking_tier)}`}>
                  <Award className={`w-5 h-5 ${getTierColor(user.ranking_tier)}`} />
                  <span className={`font-bold capitalize ${getTierColor(user.ranking_tier)}`}>
                    {user.ranking_tier} Tier
                  </span>
                </div>
              )}

              {user?.title && (
                <p className="mt-3 text-sm font-medium text-blue-600">{user.title}</p>
              )}
            </div>

            <div className="mt-6 pt-6 border-t border-gray-200">
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Points</span>
                  <span className="font-bold text-gray-900">{user?.total_points || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Status</span>
                  <span className="font-medium text-green-600 capitalize">{user?.status}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <p className="font-medium text-gray-600">Modules Completed</p>
                <Target className="w-6 h-6 text-blue-600" />
              </div>
              <p className="text-4xl font-bold text-gray-900">{stats.completedModules}</p>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <p className="font-medium text-gray-600">Average Score</p>
                <TrendingUp className="w-6 h-6 text-green-600" />
              </div>
              <p className="text-4xl font-bold text-gray-900">{Math.round(stats.averageScore)}%</p>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <p className="font-medium text-gray-600">Time Spent</p>
                <Clock className="w-6 h-6 text-yellow-600" />
              </div>
              <p className="text-4xl font-bold text-gray-900">{Math.round(stats.timeSpent / 60)}m</p>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <p className="font-medium text-gray-600">Quizzes Taken</p>
                <Award className="w-6 h-6 text-purple-600" />
              </div>
              <p className="text-4xl font-bold text-gray-900">{stats.quizzesTaken}</p>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Recent Quiz Scores</h3>
            {stats.recentScores.length > 0 ? (
              <div className="space-y-3">
                {stats.recentScores.map((score, index) => (
                  <div key={index} className="flex items-center gap-4">
                    <span className="text-sm text-gray-600 w-20">Quiz {index + 1}</span>
                    <div className="flex-1 bg-gray-100 rounded-full h-3 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          score >= 80 ? 'bg-green-500' :
                          score >= 60 ? 'bg-yellow-500' :
                          'bg-red-500'
                        }`}
                        style={{ width: `${score}%` }}
                      />
                    </div>
                    <span className="text-sm font-bold text-gray-900 w-16">{Math.round(score)}%</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-gray-500 py-8">No quiz attempts yet</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
