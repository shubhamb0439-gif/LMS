import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { User } from '../../lib/supabase';
import { Check, X, Trash2, Award } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

type UserWithOverdue = User & { is_overdue?: boolean };

export function UserManagement() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserWithOverdue[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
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

        const usersData = data.users || [];
        const usersWithOverdue = await enrichUsersWithOverdueStatus(usersData);
        setUsers(usersWithOverdue);
      } else {
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('role', 'user')
          .order('created_at', { ascending: false });

        if (error) throw error;

        const usersWithOverdue = await enrichUsersWithOverdueStatus(data || []);
        setUsers(usersWithOverdue);
      }
    } catch (error) {
      console.error('Error loading users:', error);
    } finally {
      setLoading(false);
    }
  };

  const enrichUsersWithOverdueStatus = async (usersData: User[]): Promise<UserWithOverdue[]> => {
    try {
      const { data: overdueData, error } = await supabase
        .from('user_module_status')
        .select('user_id, is_overdue')
        .eq('is_overdue', true);

      if (error) throw error;

      const overdueUserIds = new Set(overdueData?.map(d => d.user_id) || []);

      return usersData.map(user => ({
        ...user,
        is_overdue: overdueUserIds.has(user.id),
      }));
    } catch (error) {
      console.error('Error checking overdue status:', error);
      return usersData.map(user => ({ ...user, is_overdue: false }));
    }
  };

  const performAction = async (action: 'approve' | 'reject' | 'delete', userId: string) => {
    try {
      const adminToken = localStorage.getItem('admin_token');

      if (adminToken) {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-users-actions`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
              'X-Admin-Token': adminToken,
            },
            body: JSON.stringify({ action, userId }),
          }
        );

        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        await loadUsers();
      } else {
        if (action === 'approve') {
          const { error } = await supabase
            .from('users')
            .update({
              status: 'approved',
              reporting_manager_id: currentUser?.id,
            })
            .eq('id', userId);
          if (error) throw error;
        } else if (action === 'reject') {
          const { error } = await supabase
            .from('users')
            .update({ status: 'rejected' })
            .eq('id', userId);
          if (error) throw error;
        } else if (action === 'delete') {
          const { error } = await supabase.auth.admin.deleteUser(userId);
          if (error) throw error;
        }
        await loadUsers();
      }
    } catch (error) {
      console.error(`Error ${action}ing user:`, error);
    }
  };

  const approveUser = async (userId: string) => {
    await performAction('approve', userId);
  };

  const rejectUser = async (userId: string) => {
    await performAction('reject', userId);
  };

  const deleteUser = async (userId: string) => {
    if (!confirm('Are you sure you want to delete this user?')) return;
    await performAction('delete', userId);
  };

  const filteredUsers = users.filter(u => filter === 'all' || u.status === filter);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">User Management</h1>
          <p className="text-gray-600 mt-1">Approve, manage, and monitor users</p>
        </div>
      </div>

      <div className="flex gap-2">
        {(['all', 'pending', 'approved', 'rejected'] as const).map(status => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              filter === status
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
            }`}
          >
            {status.charAt(0).toUpperCase() + status.slice(1)}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Ranking
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Points
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredUsers.map(user => (
                <tr
                  key={user.id}
                  className={`hover:bg-gray-50 ${user.is_overdue ? 'bg-red-50' : ''}`}
                >
                  <td className="px-6 py-4">
                    <div>
                      <div className={`font-medium ${user.is_overdue ? 'text-red-900' : 'text-gray-900'}`}>
                        {user.full_name}
                        {user.is_overdue && (
                          <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800">
                            Overdue
                          </span>
                        )}
                      </div>
                      <div className={`text-sm ${user.is_overdue ? 'text-red-600' : 'text-gray-500'}`}>
                        {user.email}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      user.status === 'approved' ? 'bg-green-100 text-green-800' :
                      user.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {user.status}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {user.ranking_tier ? (
                      <div className="flex items-center gap-2">
                        <Award className={`w-4 h-4 ${
                          user.ranking_tier === 'gold' ? 'text-yellow-500' :
                          user.ranking_tier === 'silver' ? 'text-gray-400' :
                          'text-orange-600'
                        }`} />
                        <span className="text-sm capitalize">{user.ranking_tier}</span>
                      </div>
                    ) : (
                      <span className="text-sm text-gray-400">No rank</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900">
                    {user.total_points}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      {user.status === 'pending' && (
                        <>
                          <button
                            onClick={() => approveUser(user.id)}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition"
                            title="Approve"
                          >
                            <Check className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => rejectUser(user.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                            title="Reject"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => deleteUser(user.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                        title="Delete"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredUsers.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">No users found</p>
          </div>
        )}
      </div>
    </div>
  );
}
