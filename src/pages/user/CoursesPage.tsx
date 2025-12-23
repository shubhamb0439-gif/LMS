import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { Module, SubModule } from '../../lib/supabase';
import { BookOpen, CheckCircle, Clock, Play, ArrowLeft, FileText, Mic, Video, Sparkles } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { QuizModal } from './QuizModal';

export function CoursesPage() {
  const { user } = useAuth();
  const [modules, setModules] = useState<Module[]>([]);
  const [selectedModule, setSelectedModule] = useState<Module | null>(null);
  const [subModules, setSubModules] = useState<SubModule[]>([]);
  const [selectedSubModule, setSelectedSubModule] = useState<SubModule | null>(null);
  const [loading, setLoading] = useState(true);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [progressId, setProgressId] = useState<string | null>(null);
  const [moduleProgress, setModuleProgress] = useState<{ [key: string]: boolean }>({});
  const [subModuleQuizzes, setSubModuleQuizzes] = useState<{ [key: string]: any }>({});
  const [quizAttempts, setQuizAttempts] = useState<{ [key: string]: any }>({});
  const [showQuiz, setShowQuiz] = useState(false);
  const [currentSubModuleQuiz, setCurrentSubModuleQuiz] = useState<any>(null);

  useEffect(() => {
    loadModules();
  }, []);

  useEffect(() => {
    if (selectedModule) {
      loadSubModules();
      loadModuleProgress();
      loadSubModuleQuizzes();
      loadQuizAttempts();
    } else {
      setModuleProgress({});
      setSubModuleQuizzes({});
      setQuizAttempts({});
    }
  }, [selectedModule]);

  useEffect(() => {
    if (selectedSubModule) {
      loadProgress();
      const interval = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);
      return () => clearInterval(interval);
    } else {
      setElapsedTime(0);
      setIsCompleted(false);
      setProgressId(null);
    }
  }, [selectedSubModule]);

  const loadModules = async () => {
    try {
      const { data, error } = await supabase
        .from('modules')
        .select('*')
        .order('order_index', { ascending: true });

      if (error) throw error;
      setModules(data || []);
    } catch (error) {
      console.error('Error loading modules:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSubModules = async () => {
    if (!selectedModule) return;

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('sub_modules')
        .select('*')
        .eq('module_id', selectedModule.id)
        .order('order_index', { ascending: true });

      if (error) throw error;
      setSubModules(data || []);
    } catch (error) {
      console.error('Error loading sub-modules:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadModuleProgress = async () => {
    if (!selectedModule || !user) return;

    try {
      const { data, error } = await supabase
        .from('user_progress')
        .select('sub_module_id, completed')
        .eq('user_id', user.id);

      if (error) throw error;

      const progressMap: { [key: string]: boolean } = {};
      data?.forEach(p => {
        progressMap[p.sub_module_id] = p.completed;
      });
      setModuleProgress(progressMap);
    } catch (error) {
      console.error('Error loading module progress:', error);
    }
  };

  const loadSubModuleQuizzes = async () => {
    if (!selectedModule || !user) return;

    try {
      const { data: subModulesData, error: subModulesError } = await supabase
        .from('sub_modules')
        .select('id')
        .eq('module_id', selectedModule.id);

      if (subModulesError) throw subModulesError;

      const subModuleIds = subModulesData.map(sm => sm.id);

      const { data, error } = await supabase
        .from('sub_module_quizzes')
        .select('*')
        .in('sub_module_id', subModuleIds);

      if (error) throw error;

      const quizzesMap: { [key: string]: any } = {};
      data?.forEach(quiz => {
        quizzesMap[quiz.sub_module_id] = quiz;
      });
      setSubModuleQuizzes(quizzesMap);
    } catch (error) {
      console.error('Error loading sub-module quizzes:', error);
    }
  };

  const loadQuizAttempts = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('quiz_attempts')
        .select('*, sub_module_quizzes!inner(sub_module_id)')
        .eq('user_id', user.id)
        .eq('passed', true);

      if (error) throw error;

      const attemptsMap: { [key: string]: any } = {};
      data?.forEach(attempt => {
        const subModuleId = (attempt as any).sub_module_quizzes?.sub_module_id;
        if (subModuleId) {
          attemptsMap[subModuleId] = attempt;
        }
      });
      setQuizAttempts(attemptsMap);
    } catch (error) {
      console.error('Error loading quiz attempts:', error);
    }
  };

  const loadProgress = async () => {
    if (!selectedSubModule || !user) return;

    try {
      const { data, error } = await supabase
        .from('user_progress')
        .select('*')
        .eq('user_id', user.id)
        .eq('sub_module_id', selectedSubModule.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setProgressId(data.id);
        setIsCompleted(data.completed);
        setElapsedTime(data.time_spent_seconds || 0);
      } else {
        const { data: newProgress, error: insertError } = await supabase
          .from('user_progress')
          .insert({
            user_id: user.id,
            sub_module_id: selectedSubModule.id,
            completed: false,
            time_spent_seconds: 0,
          })
          .select()
          .single();

        if (insertError) throw insertError;
        setProgressId(newProgress.id);
      }
    } catch (error) {
      console.error('Error loading progress:', error);
    }
  };

  const handleCompleteLesson = async () => {
    if (!progressId || !user || !selectedSubModule) return;

    try {
      const { error } = await supabase
        .from('user_progress')
        .update({
          completed: true,
          time_spent_seconds: elapsedTime,
          completed_at: new Date().toISOString(),
        })
        .eq('id', progressId);

      if (error) throw error;
      setIsCompleted(true);
      await loadModuleProgress();

      const quiz = subModuleQuizzes[selectedSubModule.id];
      if (quiz) {
        setCurrentSubModuleQuiz({ ...quiz, subModuleId: selectedSubModule.id });
        setShowQuiz(true);
      } else {
        alert('Lesson completed! Great job!');
      }
    } catch (error) {
      console.error('Error completing lesson:', error);
      alert('Failed to mark lesson as complete');
    }
  };

  const handleRetakeLesson = async () => {
    if (!progressId) return;

    try {
      const { error } = await supabase
        .from('user_progress')
        .update({
          completed: false,
          time_spent_seconds: 0,
          completed_at: null,
        })
        .eq('id', progressId);

      if (error) throw error;
      setIsCompleted(false);
      setElapsedTime(0);
      alert('Lesson reset! You can start over.');
    } catch (error) {
      console.error('Error retaking lesson:', error);
      alert('Failed to reset lesson');
    }
  };

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getSubModuleIcon = (type: string) => {
    switch (type) {
      case 'manual':
        return <FileText className="w-5 h-5" />;
      case 'audio':
        return <Mic className="w-5 h-5" />;
      case 'video':
        return <Video className="w-5 h-5" />;
      case 'ai_generated':
        return <Sparkles className="w-5 h-5" />;
      default:
        return <FileText className="w-5 h-5" />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (selectedSubModule) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSelectedSubModule(null)}
              className="p-2 hover:bg-gray-100 rounded-lg transition"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{selectedSubModule.title}</h1>
              <p className="text-gray-600 mt-1">{selectedModule?.title}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="bg-blue-50 px-6 py-3 rounded-lg border border-blue-200">
              <div className="flex items-center gap-2 text-blue-900">
                <Clock className="w-5 h-5" />
                <span className="text-2xl font-bold font-mono">{formatTime(elapsedTime)}</span>
              </div>
            </div>
            {isCompleted && (
              <div className="bg-green-50 px-4 py-3 rounded-lg border border-green-200">
                <div className="flex items-center gap-2 text-green-700">
                  <CheckCircle className="w-5 h-5" />
                  <span className="font-medium">Completed</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {selectedSubModule.ppt_url && (
            <div className="bg-gradient-to-br from-purple-50 to-blue-50 p-6 border-b border-gray-200">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-2 bg-purple-600 rounded-lg">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">Interactive Presentation</h3>
              </div>
              <div className="bg-white rounded-lg shadow-lg overflow-hidden">
                <iframe
                  src={selectedSubModule.ppt_url}
                  className="w-full h-[600px]"
                  allowFullScreen
                  title="Lesson Presentation"
                />
              </div>
            </div>
          )}

          {selectedSubModule.pdf_url && (
            <div className="bg-gradient-to-br from-green-50 to-teal-50 p-6 border-b border-gray-200">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-2 bg-green-600 rounded-lg">
                  <FileText className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900">Course Material PDF</h3>
                  <p className="text-sm text-gray-600">{selectedSubModule.pdf_file_name || 'Download or view the PDF'}</p>
                </div>
                <a
                  href={selectedSubModule.pdf_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download
                </a>
              </div>
              <div className="bg-white rounded-lg shadow-lg overflow-hidden">
                <iframe
                  src={selectedSubModule.pdf_url}
                  className="w-full h-[700px]"
                  title="Course PDF"
                />
              </div>
            </div>
          )}

          {selectedSubModule.type === 'video' && selectedSubModule.video_url && (
            <div className="bg-gradient-to-br from-red-50 to-pink-50 p-6 border-b border-gray-200">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-2 bg-red-600 rounded-lg">
                  <Video className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">Video Lesson</h3>
              </div>
              <div className="bg-black rounded-lg shadow-lg overflow-hidden">
                <video controls className="w-full">
                  <source src={selectedSubModule.video_url} type="video/mp4" />
                  Your browser does not support the video tag.
                </video>
              </div>
            </div>
          )}

          {selectedSubModule.type === 'audio' && selectedSubModule.audio_url && (
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 border-b border-gray-200">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-2 bg-blue-600 rounded-lg">
                  <Mic className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">Audio Lesson</h3>
              </div>
              <div className="bg-white rounded-lg shadow-md p-4">
                <audio controls className="w-full">
                  <source src={selectedSubModule.audio_url} type="audio/mpeg" />
                  Your browser does not support the audio tag.
                </audio>
              </div>
            </div>
          )}

          {selectedSubModule.content && (
            <div className="p-8">
              <div className="prose prose-lg max-w-none">
                <div
                  className="text-gray-800 leading-relaxed"
                  style={{
                    fontSize: '1.125rem',
                    lineHeight: '1.75',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word'
                  }}
                >
                  {selectedSubModule.content.split('\n\n').map((paragraph, index) => (
                    <p key={index} className="mb-4">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          )}

          {!selectedSubModule.content && !selectedSubModule.video_url && !selectedSubModule.audio_url && !selectedSubModule.ppt_url && !selectedSubModule.pdf_url && (
            <div className="p-8">
              <p className="text-gray-500 text-center py-8">No content available for this sub-module yet.</p>
            </div>
          )}

          <div className="flex gap-4 p-8 border-t border-gray-200 bg-gray-50">
            {!isCompleted ? (
              <button
                onClick={handleCompleteLesson}
                className="flex-1 bg-green-600 text-white py-3 px-6 rounded-lg hover:bg-green-700 transition flex items-center justify-center gap-2 font-medium"
              >
                <CheckCircle className="w-5 h-5" />
                Mark as Complete
              </button>
            ) : (
              <button
                onClick={handleRetakeLesson}
                className="flex-1 bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 transition flex items-center justify-center gap-2 font-medium"
              >
                <Play className="w-5 h-5" />
                Retake Lesson
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (selectedModule) {
    return (
      <>
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                setSelectedModule(null);
                setSubModules([]);
              }}
              className="p-2 hover:bg-gray-100 rounded-lg transition"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{selectedModule.title}</h1>
              <p className="text-gray-600 mt-1">{selectedModule.description}</p>
            </div>
          </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {subModules.map((subModule, index) => {
            const isSubModuleCompleted = moduleProgress[subModule.id] || false;
            const hasQuiz = !!subModuleQuizzes[subModule.id];
            const hasPassedQuiz = !!quizAttempts[subModule.id];

            const previousSubModule = index > 0 ? subModules[index - 1] : null;
            const isPreviousCompleted = !previousSubModule || moduleProgress[previousSubModule.id];
            const hasPreviousQuiz = previousSubModule ? !!subModuleQuizzes[previousSubModule.id] : false;
            const hasPassedPreviousQuiz = previousSubModule ? !!quizAttempts[previousSubModule.id] : true;

            const isLocked = index > 0 && (!isPreviousCompleted || (hasPreviousQuiz && !hasPassedPreviousQuiz));

            return (
              <button
                key={subModule.id}
                onClick={() => !isLocked && setSelectedSubModule(subModule)}
                disabled={isLocked}
                className={`bg-white rounded-xl shadow-sm border-2 p-6 transition text-left relative ${
                  isLocked
                    ? 'opacity-50 cursor-not-allowed border-gray-200'
                    : hasPassedQuiz
                    ? 'border-green-200 hover:shadow-md'
                    : 'border-gray-200 hover:shadow-md'
                }`}
              >
                {isLocked && (
                  <div className="absolute top-4 right-4">
                    <div className="w-6 h-6 bg-gray-300 rounded-full flex items-center justify-center">
                      <span className="text-white text-xs">🔒</span>
                    </div>
                  </div>
                )}
                {!isLocked && hasPassedQuiz && (
                  <div className="absolute top-4 right-4">
                    <CheckCircle className="w-6 h-6 text-green-600" />
                  </div>
                )}
                <div className="flex items-start gap-4">
                  <div className={`flex-shrink-0 w-12 h-12 rounded-lg flex items-center justify-center ${
                    isLocked ? 'bg-gray-100 text-gray-400' : 'bg-blue-100 text-blue-600'
                  }`}>
                    {getSubModuleIcon(subModule.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-sm font-medium text-gray-500">Lesson {index + 1}</span>
                      {hasQuiz && !hasPassedQuiz && isSubModuleCompleted && (
                        <span className="text-xs bg-orange-100 text-orange-600 px-2 py-1 rounded">Quiz Required</span>
                      )}
                      {hasPassedQuiz && (
                        <span className="text-xs bg-green-100 text-green-600 px-2 py-1 rounded">Quiz Passed</span>
                      )}
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-1">{subModule.title}</h3>
                    <p className="text-sm text-gray-500 capitalize">{subModule.type.replace('_', ' ')}</p>
                    {isLocked && (
                      <p className="text-xs text-orange-600 mt-2">Complete previous lesson and quiz to unlock</p>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>


        {subModules.length === 0 && (
          <div className="text-center py-12 bg-white rounded-xl shadow-sm border border-gray-200">
            <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">No lessons available in this course yet</p>
          </div>
        )}
        </div>

        {showQuiz && currentSubModuleQuiz && user && (
          <QuizModal
            quiz={currentSubModuleQuiz}
            subModuleId={currentSubModuleQuiz.subModuleId}
            userId={user.id}
            onClose={() => {
              setShowQuiz(false);
              setCurrentSubModuleQuiz(null);
            }}
            onComplete={async (passed, score) => {
              setShowQuiz(false);
              setCurrentSubModuleQuiz(null);
              await loadQuizAttempts();
              if (passed) {
                alert(`Congratulations! You passed with ${score}%! You can now proceed to the next lesson.`);
              } else {
                alert(`You scored ${score}%. You need to pass the quiz to unlock the next lesson. Try again!`);
              }
            }}
          />
        )}
      </>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Courses</h1>
        <p className="text-gray-600 mt-1">Explore and complete your learning modules</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {modules.map(module => (
          <div key={module.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition">
            <div className="bg-gradient-to-r from-blue-500 to-blue-600 h-32 flex items-center justify-center">
              <BookOpen className="w-12 h-12 text-white" />
            </div>
            <div className="p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-2">{module.title}</h3>
              <p className="text-gray-600 text-sm mb-4 line-clamp-2">{module.description}</p>
              <div className="flex items-center gap-4 text-sm text-gray-500 mb-4">
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  <span>0 min</span>
                </div>
                <div className="flex items-center gap-1">
                  <CheckCircle className="w-4 h-4" />
                  <span>0/0</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedModule(module)}
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 transition flex items-center justify-center gap-2 font-medium"
              >
                <Play className="w-5 h-5" />
                Start Learning
              </button>
            </div>
          </div>
        ))}
      </div>

      {modules.length === 0 && (
        <div className="text-center py-12 bg-white rounded-xl shadow-sm border border-gray-200">
          <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">No courses available yet</p>
        </div>
      )}

    </div>
  );
}
