import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { BookOpen, Award, Clock, TrendingUp, Target, User as UserIcon } from 'lucide-react';
import { getTierColor } from '../../lib/ranking';

export function UserDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    completedModules: 0,
    totalModules: 0,
    averageScore: 0,
    timeSpent: 0,
    rank: 0,
  });
  const [loading, setLoading] = useState(true);
  const [reportingManager, setReportingManager] = useState<any>(null);

  useEffect(() => {
    if (user) {
      loadDashboardData();
    }
  }, [user]);

  const loadDashboardData = async () => {
    if (!user) return;

    try {
      const { data: progress } = await supabase
        .from('user_progress')
        .select('*')
        .eq('user_id', user.id);

      const { data: attempts } = await supabase
        .from('quiz_attempts')
        .select('*')
        .eq('user_id', user.id);

      const { data: modules } = await supabase
        .from('modules')
        .select('id');

      const { data: manager } = await supabase
        .from('users')
        .select('full_name, email')
        .eq('id', user.reporting_manager_id)
        .maybeSingle();

      const completed = new Set(progress?.filter(p => p.completed).map(p => p.sub_module_id)).size;
      const avgScore = attempts && attempts.length > 0
        ? attempts.reduce((sum, a) => sum + (a.score / a.total_questions) * 100, 0) / attempts.length
        : 0;
      const timeSpent = progress?.reduce((sum, p) => sum + p.time_spent_seconds, 0) || 0;

      setStats({
        completedModules: completed,
        totalModules: modules?.length || 0,
        averageScore: avgScore,
        timeSpent,
        rank: 0,
      });
      setReportingManager(manager);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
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
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-2xl p-8 text-white">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2">Welcome back, {user?.full_name}!</h1>
            <p className="text-blue-100">Continue your learning journey</p>
          </div>
          <div className="text-right">
            {user?.ranking_tier && (
              <div className="bg-white bg-opacity-20 rounded-lg px-4 py-2">
                <p className="text-sm text-blue-100">Current Rank</p>
                <p className="text-2xl font-bold capitalize">{user.ranking_tier}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Completed Modules</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">
                {stats.completedModules}/{stats.totalModules}
              </p>
            </div>
            <BookOpen className="w-10 h-10 text-blue-600" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Average Score</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">{Math.round(stats.averageScore)}%</p>
            </div>
            <Target className="w-10 h-10 text-green-600" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Time Spent</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">{Math.round(stats.timeSpent / 60)}m</p>
            </div>
            <Clock className="w-10 h-10 text-yellow-600" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Points</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">{user?.total_points || 0}</p>
            </div>
            <Award className={`w-10 h-10 ${getTierColor(user?.ranking_tier || null)}`} />
          </div>
        </div>
      </div>

      {reportingManager && (
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Your Reporting Manager</h2>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <UserIcon className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="font-medium text-gray-900">{reportingManager.full_name}</p>
              <p className="text-sm text-gray-500">{reportingManager.email}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
