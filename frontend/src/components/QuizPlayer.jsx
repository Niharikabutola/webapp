import React, { useState, useEffect } from 'react';
import { X, CheckCircle, XCircle, ArrowRight, ArrowLeft, Trophy } from 'lucide-react';
import { quizAPI } from '../services/api';

function QuizPlayer({ quizId, onClose, onComplete }) {
  const [quiz, setQuiz] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    loadQuiz();
  }, [quizId]);

  const loadQuiz = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await quizAPI.getQuizForStudent(quizId);
      if (response.success) {
        setQuiz(response.data);
        setAnswers(new Array(response.data.questions.length).fill(null));
      }
    } catch (err) {
      setError(err.message || 'Failed to load quiz');
    } finally {
      setLoading(false);
    }
  };

  const selectAnswer = (optionIndex) => {
    const updated = [...answers];
    updated[currentIndex] = optionIndex;
    setAnswers(updated);
  };

  const handleSubmit = async () => {
    const unanswered = answers.filter((a) => a === null).length;
    if (unanswered > 0) {
      if (!window.confirm(`You have ${unanswered} unanswered question(s). Submit anyway?`)) {
        return;
      }
    }

    setSubmitting(true);
    try {
      const response = await quizAPI.submitQuiz(quizId, answers);
      if (response.success) {
        setResult(response.data);
        onComplete?.(response.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to submit quiz');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 text-center">
          <p className="text-gray-600">Loading quiz...</p>
        </div>
      </div>
    );
  }

  if (error && !quiz) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <button onClick={onClose} className="px-6 py-2 bg-gray-200 rounded-xl font-bold">
            Close
          </button>
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
        <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
          <div className="p-6 border-b flex justify-between items-center sticky top-0 bg-white z-10">
            <h2 className="text-xl font-bold text-gray-900">Quiz Results</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X size={24} />
            </button>
          </div>

          <div className="p-8 text-center border-b bg-gradient-to-b from-teal-50 to-white">
            <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 ${
              result.passed ? 'bg-green-100' : 'bg-orange-100'
            }`}>
              <Trophy className={result.passed ? 'text-green-600' : 'text-orange-600'} size={40} />
            </div>
            <h3 className="text-2xl font-bold text-gray-900">
              {result.passed ? 'Great job!' : 'Keep practicing!'}
            </h3>
            <p className="text-4xl font-bold text-teal-600 mt-2">{result.percentage}%</p>
            <p className="text-gray-500 mt-2">
              {result.correctCount} of {result.totalQuestions} correct • Score {result.score}/{result.maxScore}
            </p>
            <p className={`text-sm font-semibold mt-2 ${result.passed ? 'text-green-600' : 'text-orange-600'}`}>
              {result.passed ? 'You passed!' : `Passing score: ${result.passingScore}%`}
            </p>
          </div>

          <div className="p-6 space-y-4">
            <h4 className="font-bold text-gray-800">Question breakdown</h4>
            {result.results.map((item, idx) => (
              <div
                key={idx}
                className={`p-4 rounded-xl border ${
                  item.isCorrect
                    ? 'bg-green-50 border-green-200'
                    : 'bg-red-50 border-red-200'
                }`}
              >
                <div className="flex items-start gap-2 mb-2">
                  {item.isCorrect ? (
                    <CheckCircle className="text-green-600 shrink-0 mt-0.5" size={20} />
                  ) : (
                    <XCircle className="text-red-600 shrink-0 mt-0.5" size={20} />
                  )}
                  <p className="font-medium text-gray-900 text-sm">
                    Q{idx + 1}: {item.question}
                  </p>
                </div>
                {item.isCorrect ? (
                  <p className="text-sm text-green-700 ml-7">
                    Correct! Your answer: <strong>{item.selectedAnswer}</strong>
                  </p>
                ) : (
                  <div className="text-sm ml-7 space-y-1">
                    <p className="text-red-700">
                      Wrong. You chose: <strong>{item.selectedAnswer || 'No answer'}</strong>
                    </p>
                    <p className="text-green-700">
                      Correct answer: <strong>{item.correctAnswer}</strong>
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="p-6 border-t">
            <button
              onClick={onClose}
              className="w-full py-3 bg-teal-600 text-white font-bold rounded-xl hover:bg-teal-700"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  const question = quiz.questions[currentIndex];
  const progress = ((currentIndex + 1) / quiz.questions.length) * 100;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl">
        <div className="p-6 border-b">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h2 className="text-xl font-bold text-gray-900">{quiz.title}</h2>
              <p className="text-sm text-gray-500">{quiz.course?.title}</p>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X size={24} />
            </button>
          </div>
          <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
            <div
              className="bg-teal-500 h-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-gray-400 mt-2">
            Question {currentIndex + 1} of {quiz.questions.length}
          </p>
        </div>

        <div className="p-8">
          <h3 className="text-lg font-bold text-gray-900 mb-6">{question.question}</h3>
          <div className="space-y-3">
            {question.options.map((option, idx) => {
              const isSelected = answers[currentIndex] === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => selectAnswer(idx)}
                  className={`w-full text-left p-4 rounded-xl border-2 transition font-medium ${
                    isSelected
                      ? 'border-teal-500 bg-teal-50 text-teal-900'
                      : 'border-gray-200 hover:border-teal-300 hover:bg-gray-50 text-gray-700'
                  }`}
                >
                  <span className="inline-flex w-8 h-8 items-center justify-center rounded-lg bg-white border border-gray-200 mr-3 text-sm font-bold">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-6 border-t flex justify-between gap-4">
          <button
            type="button"
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            disabled={currentIndex === 0}
            className="flex items-center px-4 py-2 border border-gray-200 rounded-xl font-bold text-gray-600 disabled:opacity-40 hover:bg-gray-50"
          >
            <ArrowLeft size={18} className="mr-1" /> Previous
          </button>

          {currentIndex < quiz.questions.length - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => i + 1)}
              disabled={answers[currentIndex] === null}
              className="flex items-center px-6 py-2 bg-teal-600 text-white rounded-xl font-bold hover:bg-teal-700 disabled:opacity-40"
            >
              Next <ArrowRight size={18} className="ml-1" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="flex items-center px-6 py-2 bg-teal-600 text-white rounded-xl font-bold hover:bg-teal-700 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Quiz'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default QuizPlayer;
