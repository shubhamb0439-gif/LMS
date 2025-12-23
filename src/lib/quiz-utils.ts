export function normalizeQuizQuestions(questions: any[]): any[] {
  if (!questions || !Array.isArray(questions)) {
    return [];
  }

  return questions.map((q: any) => {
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
      question: q.question || '',
      options: q.options || [],
      correct_answer: q.correct_answer || ''
    };
  });
}
