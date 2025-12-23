import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { Module, SubModule } from '../../lib/supabase';
import { Plus, Edit, Trash2, FileText, Mic, Video, Sparkles, X, BookOpen } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { generateQuiz } from '../../lib/openai';
import { CreateSubModuleModal } from './CreateSubModuleModal';
import { QuizPreviewModal } from './QuizPreviewModal';

export function ModuleManagement() {
  const { user } = useAuth();
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedModule, setSelectedModule] = useState<Module | null>(null);

  useEffect(() => {
    loadModules();
  }, []);

  const loadModules = async () => {
    try {
      const adminToken = localStorage.getItem('admin_token');

      if (adminToken) {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-modules`,
          {
            headers: {
              'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
              'X-Admin-Token': adminToken,
            },
          }
        );

        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setModules(data.modules || []);
      } else {
        const { data, error } = await supabase
          .from('modules')
          .select('*')
          .order('order_index', { ascending: true });

        if (error) throw error;
        setModules(data || []);
      }
    } catch (error) {
      console.error('Error loading modules:', error);
    } finally {
      setLoading(false);
    }
  };

  const createModule = async (title: string, description: string, deadlineDays: number | null = null) => {
    if (!user) return;

    try {
      const adminToken = localStorage.getItem('admin_token');

      if (adminToken) {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-modules`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
              'X-Admin-Token': adminToken,
            },
            body: JSON.stringify({
              action: 'create',
              title,
              description,
              deadline_days: deadlineDays,
              order_index: modules.length,
            }),
          }
        );

        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
      } else {
        const { data, error } = await supabase
          .from('modules')
          .insert([{
            title,
            description,
            deadline_days: deadlineDays,
            created_by: user.id,
            order_index: modules.length,
          }])
          .select()
          .single();

        if (error) throw error;
      }

      await loadModules();
      setShowCreateModal(false);
    } catch (error) {
      console.error('Error creating module:', error);
      alert('Failed to create module. Please try again.');
    }
  };

  const deleteModule = async (moduleId: string) => {
    if (!confirm('Delete this module and all its content?')) return;

    try {
      const adminToken = localStorage.getItem('admin_token');

      if (adminToken) {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-modules`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
              'X-Admin-Token': adminToken,
            },
            body: JSON.stringify({
              action: 'delete',
              moduleId,
            }),
          }
        );

        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
      } else {
        const { error } = await supabase
          .from('modules')
          .delete()
          .eq('id', moduleId);

        if (error) throw error;
      }

      await loadModules();
    } catch (error) {
      console.error('Error deleting module:', error);
      alert('Failed to delete module. Please try again.');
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
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Module Management</h1>
          <p className="text-gray-600 mt-1">Create and manage learning modules</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Create Module
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {modules.map(module => (
          <div key={module.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-2">{module.title}</h3>
            <p className="text-gray-600 text-sm mb-4">{module.description}</p>
            <div className="flex gap-2">
              <button
                onClick={() => setSelectedModule(module)}
                className="flex-1 bg-blue-50 text-blue-600 px-4 py-2 rounded-lg hover:bg-blue-100 transition text-sm font-medium"
              >
                Manage
              </button>
              <button
                onClick={() => deleteModule(module.id)}
                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {modules.length === 0 && (
        <div className="text-center py-12 bg-white rounded-xl shadow-sm border border-gray-200">
          <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">No modules yet. Create your first module!</p>
        </div>
      )}

      {showCreateModal && (
        <CreateModuleModal
          onClose={() => setShowCreateModal(false)}
          onCreate={createModule}
        />
      )}

      {selectedModule && (
        <ModuleDetailsModal
          module={selectedModule}
          onClose={() => setSelectedModule(null)}
        />
      )}
    </div>
  );
}

function CreateModuleModal({ onClose, onCreate }: any) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadlineDays, setDeadlineDays] = useState<number | ''>('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate(title, description, deadlineDays === '' ? null : deadlineDays);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Create Module</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Deadline (days to complete)
            </label>
            <input
              type="number"
              value={deadlineDays}
              onChange={(e) => setDeadlineDays(e.target.value === '' ? '' : parseInt(e.target.value))}
              min="1"
              placeholder="Leave empty for no deadline"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-sm text-gray-500 mt-1">
              Students will have this many days to complete the module after starting it
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Create
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModuleDetailsModal({ module, onClose }: any) {
  const [subModules, setSubModules] = useState<SubModule[]>([]);
  const [showCreateSubModule, setShowCreateSubModule] = useState(false);
  const [loading, setLoading] = useState(true);
  const [quiz, setQuiz] = useState<any>(null);
  const [showQuizPreview, setShowQuizPreview] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState(false);

  useEffect(() => {
    loadSubModules();
    loadQuiz();
  }, [module.id]);

  const loadSubModules = async () => {
    try {
      const adminToken = localStorage.getItem('admin_token');

      if (adminToken) {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-sub-modules?module_id=${module.id}`,
          {
            headers: {
              'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
              'X-Admin-Token': adminToken,
            },
          }
        );

        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setSubModules(data.subModules || []);
      } else {
        const { data, error } = await supabase
          .from('sub_modules')
          .select('*')
          .eq('module_id', module.id)
          .order('order_index', { ascending: true });

        if (error) throw error;
        setSubModules(data || []);
      }
    } catch (error) {
      console.error('Error loading sub-modules:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadQuiz = async () => {
    try {
      const adminToken = localStorage.getItem('admin_token');

      if (adminToken) {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-modules?action=get_quiz&module_id=${module.id}`,
          {
            headers: {
              'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
              'X-Admin-Token': adminToken,
            },
          }
        );

        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setQuiz(data.quiz);
      } else {
        const { data, error } = await supabase
          .from('quizzes')
          .select('*')
          .eq('module_id', module.id)
          .maybeSingle();

        if (error) throw error;
        setQuiz(data);
      }
    } catch (error) {
      console.error('Error loading quiz:', error);
    }
  };

  const saveQuizEdits = async (updatedQuestions: any) => {
    try {
      const adminToken = localStorage.getItem('admin_token');

      if (adminToken) {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-modules`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
              'X-Admin-Token': adminToken,
            },
            body: JSON.stringify({
              action: 'save_quiz',
              moduleId: module.id,
              quiz: updatedQuestions,
              passing_score: quiz.passing_score || 70,
            }),
          }
        );

        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
      } else {
        const { error } = await supabase
          .from('quizzes')
          .update({
            questions: updatedQuestions,
          })
          .eq('module_id', module.id);

        if (error) throw error;
      }

      await loadQuiz();
      setEditingQuiz(false);
      alert('Quiz updated successfully!');
    } catch (error) {
      console.error('Error saving quiz:', error);
      alert('Failed to save quiz changes');
    }
  };

  const deleteSubModule = async (subModuleId: string) => {
    if (!confirm('Delete this sub-module?')) return;

    try {
      const adminToken = localStorage.getItem('admin_token');

      if (!adminToken) {
        throw new Error('No admin token found');
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-sub-modules?id=${subModuleId}`,
        {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'X-Admin-Token': adminToken,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete sub-module');
      }

      await loadSubModules();
    } catch (error) {
      console.error('Error deleting sub-module:', error);
      alert(`Failed to delete sub-module: ${error.message || 'Unknown error'}`);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-6xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{module.title}</h2>
            <p className="text-gray-600 mt-1">{module.description}</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-gray-900">Sub-Modules</h3>
          <div className="flex gap-2">
            <button
              onClick={() => setShowCreateSubModule(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Sub-Module
            </button>
            {quiz && (
              <button
                onClick={() => setShowQuizPreview(true)}
                className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition flex items-center gap-2"
              >
                <BookOpen className="w-4 h-4" />
                View Quiz ({quiz.questions?.length || 0} questions)
              </button>
            )}
            <button
              onClick={async () => {
                if (subModules.length === 0) {
                  alert('Please add at least one sub-module before generating a quiz.');
                  return;
                }
                if (!confirm('Generate AI quiz for this module? This will create a quiz based on all sub-modules.')) return;

                const loadingAlert = document.createElement('div');
                loadingAlert.className = 'fixed top-4 right-4 bg-blue-600 text-white px-6 py-3 rounded-lg shadow-lg z-[100]';
                loadingAlert.textContent = 'Generating quiz with AI...';
                document.body.appendChild(loadingAlert);

                try {
                  console.log('Preparing module content for quiz generation...');
                  const moduleContent = subModules.map(sm => `${sm.title}: ${sm.content || ''}`).join('\n\n');
                  console.log('Module content length:', moduleContent.length);

                  console.log('Calling OpenAI to generate quiz...');
                  const quiz = await generateQuiz(moduleContent);
                  console.log('Quiz generated:', quiz);

                  if (!Array.isArray(quiz) || quiz.length === 0) {
                    throw new Error('Invalid quiz format or empty quiz returned');
                  }

                  console.log('Saving quiz to database...');
                  const adminToken = localStorage.getItem('admin_token');

                  if (adminToken) {
                    const response = await fetch(
                      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-modules`,
                      {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
                          'X-Admin-Token': adminToken,
                        },
                        body: JSON.stringify({
                          action: 'save_quiz',
                          moduleId: module.id,
                          quiz: quiz,
                          passing_score: 70,
                        }),
                      }
                    );

                    const data = await response.json();
                    if (!response.ok) throw new Error(data.error);
                  } else {
                    const { error } = await supabase
                      .from('quizzes')
                      .upsert([{
                        module_id: module.id,
                        questions: quiz,
                        passing_score: 70,
                      }], { onConflict: 'module_id' });

                    if (error) throw error;
                  }

                  document.body.removeChild(loadingAlert);
                  await loadQuiz();
                  alert(`Quiz generated successfully with ${quiz.length} questions!`);
                } catch (error) {
                  console.error('Error generating quiz:', error);
                  if (loadingAlert.parentNode) {
                    document.body.removeChild(loadingAlert);
                  }
                  alert(`Failed to generate quiz: ${error.message || 'Unknown error'}`);
                }
              }}
              className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={subModules.length === 0}
            >
              <Sparkles className="w-4 h-4" />
              Generate AI Quiz
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <div className="space-y-3">
            {subModules.map((subModule) => (
              <div key={subModule.id} className="bg-gray-50 rounded-lg p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {subModule.type === 'manual' && <FileText className="w-5 h-5 text-blue-600" />}
                  {subModule.type === 'audio' && <Mic className="w-5 h-5 text-green-600" />}
                  {subModule.type === 'video' && <Video className="w-5 h-5 text-red-600" />}
                  {subModule.type === 'ai_generated' && <Sparkles className="w-5 h-5 text-purple-600" />}
                  <div>
                    <p className="font-medium text-gray-900">{subModule.title}</p>
                    <p className="text-sm text-gray-500 capitalize">{subModule.type.replace('_', ' ')}</p>
                  </div>
                </div>
                <button
                  onClick={() => deleteSubModule(subModule.id)}
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            ))}

            {subModules.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                No sub-modules yet. Add your first sub-module!
              </div>
            )}
          </div>
        )}

        {showCreateSubModule && (
          <CreateSubModuleModal
            moduleId={module.id}
            orderIndex={subModules.length}
            onClose={() => setShowCreateSubModule(false)}
            onSuccess={() => {
              setShowCreateSubModule(false);
              loadSubModules();
            }}
          />
        )}

        {showQuizPreview && quiz && (
          <QuizPreviewModal
            quiz={quiz}
            onClose={() => {
              setShowQuizPreview(false);
              setEditingQuiz(false);
            }}
            editingQuiz={editingQuiz}
            onEdit={() => setEditingQuiz(true)}
            onSave={saveQuizEdits}
          />
        )}
      </div>
    </div>
  );
}

