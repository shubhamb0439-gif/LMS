import React, { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { UserManagement } from './pages/admin/UserManagement';
import { ModuleManagement } from './pages/admin/ModuleManagement';
import { AdminLeaderboard } from './pages/admin/AdminLeaderboard';
import { UserDashboard } from './pages/user/UserDashboard';
import { CoursesPage } from './pages/user/CoursesPage';
import { UserLeaderboard } from './pages/user/UserLeaderboard';
import { UserProfile } from './pages/user/UserProfile';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  Trophy,
  LogOut,
  Menu,
  X,
  AlertCircle
} from 'lucide-react';

type Page = 'login' | 'signup' | 'admin-dashboard' | 'users' | 'modules' | 'admin-leaderboard' |
            'user-dashboard' | 'courses' | 'user-leaderboard' | 'profile';

function Navigation() {
  const { user, isAdmin, signOut } = useAuth();
  const [currentPage, setCurrentPage] = useState<Page>(isAdmin ? 'admin-dashboard' : 'user-dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const adminNavItems = [
    { id: 'admin-dashboard' as Page, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'users' as Page, label: 'Users', icon: Users },
    { id: 'modules' as Page, label: 'Modules', icon: BookOpen },
    { id: 'admin-leaderboard' as Page, label: 'Leaderboard', icon: Trophy },
  ];

  const userNavItems = [
    { id: 'user-dashboard' as Page, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'courses' as Page, label: 'Courses', icon: BookOpen },
    { id: 'user-leaderboard' as Page, label: 'Leaderboard', icon: Trophy },
    { id: 'profile' as Page, label: 'Profile', icon: Users },
  ];

  const navItems = isAdmin ? adminNavItems : userNavItems;

  return (
    <>
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <div className="flex-shrink-0 flex items-center">
                <BookOpen className="w-8 h-8 text-blue-600" />
                <span className="ml-2 text-xl font-bold text-gray-900">LMS Platform</span>
              </div>
            </div>

            <div className="hidden md:flex items-center space-x-1">
              {navItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => setCurrentPage(item.id)}
                  className={`px-4 py-2 rounded-lg flex items-center gap-2 transition ${
                    currentPage === item.id
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="font-medium">{item.label}</span>
                </button>
              ))}
              <button
                onClick={signOut}
                className="ml-4 px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg flex items-center gap-2 transition"
              >
                <LogOut className="w-5 h-5" />
                <span className="font-medium">Logout</span>
              </button>
            </div>

            <div className="md:hidden flex items-center">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg text-gray-700 hover:bg-gray-100"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-gray-200 bg-white">
            <div className="px-4 py-2 space-y-1">
              {navItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => {
                    setCurrentPage(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full px-4 py-3 rounded-lg flex items-center gap-3 transition ${
                    currentPage === item.id
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="font-medium">{item.label}</span>
                </button>
              ))}
              <button
                onClick={signOut}
                className="w-full px-4 py-3 text-red-600 hover:bg-red-50 rounded-lg flex items-center gap-3 transition"
              >
                <LogOut className="w-5 h-5" />
                <span className="font-medium">Logout</span>
              </button>
            </div>
          </div>
        )}
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentPage === 'admin-dashboard' && <AdminDashboard />}
        {currentPage === 'users' && <UserManagement />}
        {currentPage === 'modules' && <ModuleManagement />}
        {currentPage === 'admin-leaderboard' && <AdminLeaderboard />}
        {currentPage === 'user-dashboard' && <UserDashboard />}
        {currentPage === 'courses' && <CoursesPage />}
        {currentPage === 'user-leaderboard' && <UserLeaderboard />}
        {currentPage === 'profile' && <UserProfile />}
      </main>
    </>
  );
}

function AppContent() {
  const { user, loading, isAdmin, isApproved } = useAuth();
  const [page, setPage] = useState<'login' | 'signup'>('login');

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user) {
    return page === 'login' ? (
      <div>
        <LoginPage onNavigateToSignup={() => setPage('signup')} />
        <div className="fixed bottom-4 right-4">
          <button
            onClick={() => setPage('signup')}
            className="text-blue-600 hover:text-blue-700 underline"
          >
            Need an account? Sign up
          </button>
        </div>
      </div>
    ) : (
      <div>
        <SignupPage onNavigateToLogin={() => setPage('login')} />
        <div className="fixed bottom-4 right-4">
          <button
            onClick={() => setPage('login')}
            className="text-blue-600 hover:text-blue-700 underline"
          >
            Have an account? Login
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin && !isApproved) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md text-center">
          <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-yellow-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Account Pending Approval</h2>
          <p className="text-gray-600 mb-6">
            Your account is awaiting approval from an administrator. You'll receive access once approved.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition"
          >
            Check Status
          </button>
        </div>
      </div>
    );
  }

  return <Navigation />;
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
