const OPENAI_API_KEY = import.meta.env.VITE_OPENAI_API_KEY;

export async function generateModuleContent(prompt: string): Promise<string> {
  if (!OPENAI_API_KEY || OPENAI_API_KEY === 'your_openai_api_key_here') {
    throw new Error('OpenAI API key not configured');
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are an expert educational content creator. Generate comprehensive, well-structured learning module content.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to generate content: ${errorText}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

export async function generateQuiz(moduleContent: string): Promise<any[]> {
  if (!OPENAI_API_KEY || OPENAI_API_KEY === 'your_openai_api_key_here') {
    throw new Error('OpenAI API key not configured');
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are an expert at creating educational quizzes. Generate a comprehensive multiple-choice quiz. Return ONLY a valid JSON array. Each question must have exactly 4 options, and correct_answer must be the FULL TEXT of the correct option, not a letter. Format: [{"question": "What is X?", "options": ["Option A text", "Option B text", "Option C text", "Option D text"], "correct_answer": "Option B text"}]',
        },
        {
          role: 'user',
          content: `Create a quiz with 10 multiple-choice questions based on this module content. Each question must have 4 options and the correct_answer must be the exact text of the correct option:\n\n${moduleContent.substring(0, 3000)}`,
        },
      ],
      temperature: 0.7,
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to generate quiz: ${errorText}`);
  }

  const data = await response.json();
  const content = data.choices[0].message.content;

  try {
    const parsed = JSON.parse(content);
    let questions = [];

    if (Array.isArray(parsed)) {
      questions = parsed;
    } else if (parsed.questions && Array.isArray(parsed.questions)) {
      questions = parsed.questions;
    } else if (parsed.quiz && Array.isArray(parsed.quiz)) {
      questions = parsed.quiz;
    } else {
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        questions = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No valid question array found in response');
      }
    }

    return questions.map((q: any) => normalizeQuestion(q));
  } catch (e) {
    console.error('Failed to parse quiz:', content);
    throw new Error(`Failed to parse quiz JSON: ${e.message}`);
  }
}

function normalizeQuestion(q: any): any {
  if (q.type === 'mcq' && q.options && q.correct_answer) {
    const letterMatch = q.correct_answer.match(/^([A-D])$/);
    if (letterMatch) {
      const index = letterMatch[1].charCodeAt(0) - 65;
      if (q.options[index]) {
        return {
          question: q.question,
          options: q.options,
          correct_answer: q.options[index]
        };
      }
    }
  }

  if (q.type === 'true_false') {
    return {
      question: q.question,
      options: ['True', 'False'],
      correct_answer: q.correct_answer
    };
  }

  if (q.type === 'short_answer') {
    return {
      question: q.question,
      options: [q.correct_answer, 'Other answer 1', 'Other answer 2', 'Other answer 3'],
      correct_answer: q.correct_answer
    };
  }

  return {
    question: q.question,
    options: q.options || [],
    correct_answer: q.correct_answer
  };
}

export async function generatePerformanceAnalysis(userData: {
  completedModules: number;
  averageScore: number;
  timeSpent: number;
  recentQuizScores: number[];
}): Promise<string> {
  if (!OPENAI_API_KEY || OPENAI_API_KEY === 'your_openai_api_key_here') {
    throw new Error('OpenAI API key not configured');
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are an educational performance analyst. Provide constructive, encouraging feedback with specific improvement suggestions.',
        },
        {
          role: 'user',
          content: `Analyze this learner's performance and provide insights and recommendations:\n\nCompleted Modules: ${userData.completedModules}\nAverage Quiz Score: ${userData.averageScore}%\nTotal Time Spent: ${Math.round(userData.timeSpent / 60)} minutes\nRecent Quiz Scores: ${userData.recentQuizScores.join(', ')}%`,
        },
      ],
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to generate analysis: ${errorText}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}
