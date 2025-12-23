import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { User } from '../../lib/supabase';
import { Award, Trophy, TrendingUp } from 'lucide-react';
import { getTierColor, getTierBgColor } from '../../lib/ranking';

export function AdminLeaderboard() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLeaderboard();
  }, []);

  const loadLeaderboard = async () => {
    try {
      const adminToken = localStorage.getItem('admin_token');

      if (adminToken) {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-get-users`,
          {
            headers: {
              'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
              'X-Admin-Token': adminToken,
            },
          }
        );

        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        const sortedUsers = (data.users || [])
          .filter((u: User) => u.status === 'approved')
          .sort((a: User, b: User) => (b.total_points || 0) - (a.total_points || 0));
        setUsers(sortedUsers);
      } else {
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('role', 'user')
          .eq('status', 'approved')
          .order('total_points', { ascending: false });

        if (error) throw error;
        setUsers(data || []);
      }
    } catch (error) {
      console.error('Error loading leaderboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const rankedUsers = users.map((user, index) => ({
    ...user,
    rank: index + 1,
    displayTier: index === 0 ? 'gold' : index === 1 ? 'silver' : index === 2 ? 'bronze' : null,
  }));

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
        <h1 className="text-3xl font-bold text-gray-900">Leaderboard</h1>
        <p className="text-gray-600 mt-1">All students ranked by total points</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Rank
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Student
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Title
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Points
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Tier
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {rankedUsers.map((user) => (
                <tr key={user.id} className={`hover:bg-gray-50 ${
                  user.displayTier === 'gold' ? 'bg-yellow-50' :
                  user.displayTier === 'silver' ? 'bg-gray-50' :
                  user.displayTier === 'bronze' ? 'bg-orange-50' : ''
                }`}>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      {user.rank <= 3 && (
                        <Trophy className={`w-5 h-5 ${
                          user.rank === 1 ? 'text-yellow-500' :
                          user.rank === 2 ? 'text-gray-400' :
                          'text-orange-600'
                        }`} />
                      )}
                      <span className={`font-bold ${
                        user.rank <= 3 ? 'text-lg' : ''
                      }`}>#{user.rank}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="font-medium text-gray-900">{user.full_name}</div>
                    <div className="text-sm text-gray-500">{user.email}</div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">
                    {user.title || '-'}
                  </td>
                  <td className="px-6 py-4">
                    <span className="font-bold text-gray-900">{user.total_points || 0} pts</span>
                  </td>
                  <td className="px-6 py-4">
                    {user.displayTier ? (
                      <div className="flex items-center gap-2">
                        <Award className={`w-5 h-5 ${getTierColor(user.displayTier)}`} />
                        <span className={`font-medium capitalize ${getTierColor(user.displayTier)}`}>
                          {user.displayTier}
                        </span>
                      </div>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {rankedUsers.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">No students found</p>
          </div>
        )}
      </div>
    </div>
  );
}
