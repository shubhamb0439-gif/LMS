import React, { useState, useEffect } from 'react';
import { X, Edit } from 'lucide-react';
import { normalizeQuizQuestions } from '../../lib/quiz-utils';

interface QuizPreviewModalProps {
  quiz: any;
  onClose: () => void;
  editingQuiz: boolean;
  onEdit: () => void;
  onSave: (questions: any[]) => void;
}

export function QuizPreviewModal({ quiz, onClose, editingQuiz, onEdit, onSave }: QuizPreviewModalProps) {
  const [editedQuestions, setEditedQuestions] = useState<any[]>([]);

  useEffect(() => {
    const normalized = normalizeQuizQuestions(quiz.questions || []);
    setEditedQuestions(normalized);
  }, [quiz]);

  const updateQuestion = (index: number, field: string, value: any) => {
    const updated = [...editedQuestions];
    updated[index] = { ...updated[index], [field]: value };
    setEditedQuestions(updated);
  };

  const updateOption = (questionIndex: number, optionIndex: number, value: string) => {
    const updated = [...editedQuestions];
    updated[questionIndex].options[optionIndex] = value;
    setEditedQuestions(updated);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[60]">
      <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">
            Quiz Preview {editingQuiz && <span className="text-blue-600">(Editing)</span>}
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="mb-4 flex gap-2">
          {!editingQuiz ? (
            <button
              onClick={onEdit}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
            >
              <Edit className="w-4 h-4" />
              Edit Quiz
            </button>
          ) : (
            <>
              <button
                onClick={() => onSave(editedQuestions)}
                className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition"
              >
                Save Changes
              </button>
              <button
                onClick={() => {
                  setEditedQuestions(quiz.questions);
                  onClose();
                }}
                className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                Cancel
              </button>
            </>
          )}
        </div>

        <div className="space-y-6">
          {editedQuestions.map((question: any, qIndex: number) => (
            <div key={qIndex} className="bg-gray-50 rounded-lg p-6">
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Question {qIndex + 1}
                </label>
                {editingQuiz ? (
                  <textarea
                    value={question.question}
                    onChange={(e) => updateQuestion(qIndex, 'question', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    rows={2}
                  />
                ) : (
                  <p className="text-lg font-medium text-gray-900">{question.question}</p>
                )}
              </div>

              <div className="space-y-2">
                {question.options?.map((option: string, oIndex: number) => (
                  <div
                    key={oIndex}
                    className={`p-3 rounded-lg border-2 ${
                      question.correct_answer === option
                        ? 'border-green-500 bg-green-50'
                        : 'border-gray-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-700">{String.fromCharCode(65 + oIndex)}.</span>
                      {editingQuiz ? (
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="text"
                            value={option}
                            onChange={(e) => updateOption(qIndex, oIndex, e.target.value)}
                            className="flex-1 px-3 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
                          />
                          <label className="flex items-center gap-1 text-sm">
                            <input
                              type="radio"
                              name={`correct-${qIndex}`}
                              checked={question.correct_answer === option}
                              onChange={() => updateQuestion(qIndex, 'correct_answer', option)}
                              className="text-green-600"
                            />
                            <span className="text-gray-600">Correct</span>
                          </label>
                        </div>
                      ) : (
                        <span className="flex-1">{option}</span>
                      )}
                      {question.correct_answer === option && !editingQuiz && (
                        <span className="text-green-600 font-medium text-sm">✓ Correct Answer</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {editedQuestions.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            No questions in this quiz yet.
          </div>
        )}
      </div>
    </div>
  );
}
