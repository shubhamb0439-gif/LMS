import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { User } from '../../lib/supabase';
import { Award, TrendingUp, TrendingDown } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getTierColor } from '../../lib/ranking';

export function UserLeaderboard() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLeaderboard();
    const interval = setInterval(() => {
      loadLeaderboard();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadLeaderboard = async () => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('role', 'user')
        .eq('status', 'approved')
        .order('total_points', { ascending: false });

      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error('Error loading leaderboard:', error);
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

  const currentUserRank = users.findIndex(u => u.id === currentUser?.id) + 1;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Leaderboard</h1>
          <p className="text-gray-600 mt-1">See how you rank against other learners</p>
        </div>
        <button
          onClick={loadLeaderboard}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm font-medium"
        >
          Refresh
        </button>
      </div>

      {currentUserRank > 0 && (
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100 text-sm">Your Current Rank</p>
              <p className="text-4xl font-bold mt-1">#{currentUserRank}</p>
            </div>
            <div className="text-right">
              <p className="text-blue-100 text-sm">Points</p>
              <p className="text-3xl font-bold mt-1">{currentUser?.total_points}</p>
            </div>
            <div className="text-right">
              <p className="text-blue-100 text-sm">Tier</p>
              <p className="text-2xl font-bold mt-1 capitalize">{currentUser?.ranking_tier || 'Unranked'}</p>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Rank</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">User</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tier</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {users.map((user, index) => (
                <tr
                  key={user.id}
                  className={`hover:bg-gray-50 ${user.id === currentUser?.id ? 'bg-blue-50' : ''}`}
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className={`text-lg font-bold ${
                        index === 0 ? 'text-yellow-500' :
                        index === 1 ? 'text-gray-400' :
                        index === 2 ? 'text-orange-600' :
                        'text-gray-500'
                      }`}>
                        #{index + 1}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div>
                      <p className="font-medium text-gray-900">
                        {user.full_name}
                        {user.id === currentUser?.id && (
                          <span className="ml-2 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">You</span>
                        )}
                      </p>
                      {user.title && (
                        <p className="text-sm text-gray-500">{user.title}</p>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {user.ranking_tier ? (
                      <div className="flex items-center gap-2">
                        <Award className={`w-5 h-5 ${getTierColor(user.ranking_tier)}`} />
                        <span className="text-sm font-medium capitalize">{user.ranking_tier}</span>
                      </div>
                    ) : (
                      <span className="text-sm text-gray-400">No rank</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-lg font-bold text-gray-900">{user.total_points}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
