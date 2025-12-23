import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type User = {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'user';
  status: 'pending' | 'approved' | 'rejected';
  reporting_manager_id: string | null;
  title: string | null;
  ranking_tier: 'gold' | 'silver' | 'bronze' | null;
  total_points: number;
  created_at: string;
  updated_at: string;
};

export type Module = {
  id: string;
  title: string;
  description: string | null;
  created_by: string;
  order_index: number;
  created_at: string;
  updated_at: string;
};

export type SubModule = {
  id: string;
  module_id: string;
  title: string;
  type: 'manual' | 'ai_generated' | 'audio' | 'video';
  content: string | null;
  audio_url: string | null;
  video_url: string | null;
  ppt_url: string | null;
  ppt_description: string | null;
  ppt_generated_at: string | null;
  pdf_url: string | null;
  pdf_file_name: string | null;
  pdf_uploaded_at: string | null;
  order_index: number;
  created_at: string;
  updated_at: string;
};

export type Quiz = {
  id: string;
  module_id: string;
  questions: QuizQuestion[];
  passing_score: number;
  created_at: string;
  updated_at: string;
};

export type QuizQuestion = {
  id: string;
  question: string;
  type: 'mcq' | 'true_false' | 'short_answer';
  options?: string[];
  correct_answer: string;
  explanation?: string;
};

export type UserProgress = {
  id: string;
  user_id: string;
  sub_module_id: string;
  completed: boolean;
  time_spent_seconds: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type QuizAttempt = {
  id: string;
  user_id: string;
  quiz_id: string;
  score: number;
  total_questions: number;
  answers: Record<string, string>;
  passed: boolean;
  time_spent_seconds: number;
  created_at: string;
};

export type UserNote = {
  id: string;
  user_id: string;
  module_id: string;
  notes: string;
  created_at: string;
  updated_at: string;
};

export type UserActivity = {
  id: string;
  user_id: string;
  activity_date: string;
  minutes_spent: number;
  modules_completed: number;
  quizzes_taken: number;
  created_at: string;
};
