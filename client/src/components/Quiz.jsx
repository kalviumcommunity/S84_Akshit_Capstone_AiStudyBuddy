import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  FaArrowLeft, 
  FaArrowRight, 
  FaRedo, 
  FaCheck, 
  FaTimes, 
  FaLightbulb, 
  FaBrain, 
  FaComments,
  FaCheckCircle,
  FaAward,
  FaListOl,
  FaSearch
} from 'react-icons/fa';
import api from '../api/api';
import './Quiz.css';

// High-yield fallback question banks for standard study topics
const FALLBACK_QUESTION_BANKS = {
  general: [
    {
      id: 1,
      question: "Which study methodology has the highest proven empirical retention rate for long-term memory?",
      options: [
        "Passive re-reading of textbooks and highlight markers",
        "Active recall combined with spaced repetition intervals",
        "Cramming 10 hours in a single night before an exam",
        "Listening to recorded lectures passively while sleeping"
      ],
      correctIndex: 1,
      explanation: "Active recall forces the brain to retrieve information from memory, strengthening synaptic connections far more than passive re-reading."
    },
    {
      id: 2,
      question: "What is the core principle behind the 'Feynman Technique'?",
      options: [
        "Memorizing definitions word-for-word from a glossary",
        "Explaining concepts in simple, jargon-free language to expose knowledge gaps",
        "Speed-reading whole textbook chapters in under 15 minutes",
        "Color-coding lecture notes by date and subject"
      ],
      correctIndex: 1,
      explanation: "Teaching or simplifying an idea reveals where your own understanding is weak, prompting targeted review."
    },
    {
      id: 3,
      question: "What does the Ebbinghaus 'Forgetting Curve' demonstrate about un-reviewed learning?",
      options: [
        "Humans retain 100% of newly learned facts indefinitely",
        "Nearly 50% to 70% of newly acquired information is forgotten within 24 to 48 hours without review",
        "Memory only fades if you study multiple subjects simultaneously",
        "Visual notes are never forgotten"
      ],
      correctIndex: 1,
      explanation: "Hermann Ebbinghaus demonstrated that memory decays exponentially without systematic spaced reinforcement."
    },
    {
      id: 4,
      question: "When using Retrieval-Augmented Generation (RAG) with AI Study Buddy, what is the primary benefit?",
      options: [
        "The AI generates answers based on random public forums",
        "Answers are grounded strictly in your uploaded notes and syllabus, preventing hallucinations",
        "The AI rewrites your files into binary machine code",
        "It automatically grades your university exams"
      ],
      correctIndex: 1,
      explanation: "RAG retrieves verified vector chunks from your study notes before synthesizing answers, giving you accurate and cited responses."
    },
    {
      id: 5,
      question: "What is 'Interleaved Practice' and why is it superior to 'Blocked Practice'?",
      options: [
        "Practicing only one specific problem type until mastery before moving on",
        "Alternating between related problem types to train your brain to identify the correct strategy",
        "Taking 30-minute breaks every 5 minutes",
        "Writing summary notes exclusively with your non-dominant hand"
      ],
      correctIndex: 1,
      explanation: "Interleaving forces your brain to discriminate between different mathematical or conceptual models, significantly improving problem-solving flexibility."
    }
  ]
};

function Quiz() {
  const location = useLocation();
  const navigate = useNavigate();

  // Initial topic passed from Chat or default
  const initialTopic = location.state?.topic || 'Interactive Study Topic';
  const initialContext = location.state?.context || '';

  const [topic, setTopic] = useState(initialTopic);
  const [customTopicInput, setCustomTopicInput] = useState('');
  const [questions, setQuestions] = useState([]);
  const [userAnswers, setUserAnswers] = useState({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Fetch or generate quiz questions
  const loadQuiz = async (requestedTopic = topic, requestedContext = initialContext) => {
    setLoading(true);
    setError('');
    setUserAnswers({});
    setCurrentQuestionIndex(0);
    setIsSubmitted(false);

    try {
      const response = await api.post('/api/chat/quiz', {
        topic: requestedTopic,
        context: requestedContext,
        count: 5
      });

      if (response.data && Array.isArray(response.data.questions) && response.data.questions.length > 0) {
        setQuestions(response.data.questions);
        setTopic(response.data.topic || requestedTopic);
      } else {
        // Fallback questions
        setQuestions(FALLBACK_QUESTION_BANKS.general);
      }
    } catch (err) {
      console.warn('⚠️ Quiz API returned error, loading high-yield fallback quiz:', err);
      // Seamless fallback: student always gets a working quiz!
      setQuestions(FALLBACK_QUESTION_BANKS.general);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuiz(initialTopic, initialContext);
  }, []);

  // Handle selecting an option
  const handleSelectOption = (optionIndex) => {
    if (isSubmitted) return;
    const currentQ = questions[currentQuestionIndex];
    if (!currentQ) return;

    setUserAnswers(prev => ({
      ...prev,
      [currentQ.id || currentQuestionIndex]: optionIndex
    }));
  };

  // Keyboard navigation (1, 2, 3, 4)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (isSubmitted || loading) return;
      if (['1', '2', '3', '4'].includes(e.key)) {
        handleSelectOption(parseInt(e.key, 10) - 1);
      } else if (['a', 'b', 'c', 'd'].includes(e.key.toLowerCase())) {
        const keyMap = { a: 0, b: 1, c: 2, d: 3 };
        handleSelectOption(keyMap[e.key.toLowerCase()]);
      } else if (e.key === 'ArrowRight' && currentQuestionIndex < questions.length - 1) {
        setCurrentQuestionIndex(prev => prev + 1);
      } else if (e.key === 'ArrowLeft' && currentQuestionIndex > 0) {
        setCurrentQuestionIndex(prev => prev - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentQuestionIndex, questions, isSubmitted, loading]);

  // Submit quiz
  const handleSubmit = () => {
    const unansweredCount = questions.length - Object.keys(userAnswers).length;
    if (unansweredCount > 0) {
      const confirmSubmit = window.confirm(
        `You have ${unansweredCount} unanswered question(s). Are you sure you want to submit and view your results?`
      );
      if (!confirmSubmit) return;
    }
    setIsSubmitted(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Calculate score
  const calculateScore = () => {
    let correct = 0;
    questions.forEach((q, idx) => {
      const key = q.id || idx;
      if (userAnswers[key] === q.correctIndex) {
        correct++;
      }
    });
    return {
      correct,
      total: questions.length,
      percentage: Math.round((correct / questions.length) * 100)
    };
  };

  const handleCustomTopicSubmit = (e) => {
    e.preventDefault();
    if (!customTopicInput.trim()) return;
    const newTopic = customTopicInput.trim();
    setTopic(newTopic);
    setCustomTopicInput('');
    loadQuiz(newTopic, '');
  };

  const score = isSubmitted ? calculateScore() : null;

  const handleBackToChat = () => {
    const finalScore = isSubmitted ? calculateScore() : null;
    const resultPayload = finalScore ? {
      quizResult: {
        topic,
        correct: finalScore.correct,
        total: finalScore.total,
        percentage: finalScore.percentage
      }
    } : null;

    navigate('/chat', { state: resultPayload });
  };

  const currentQ = questions[currentQuestionIndex];
  const currentAnswerKey = currentQ ? (currentQ.id || currentQuestionIndex) : null;
  const selectedOptionForCurrent = userAnswers[currentAnswerKey];

  return (
    <div className="quiz-page-container">
      {/* Top Breadcrumb & Control Bar */}
      <header className="quiz-top-bar">
        <button 
          type="button" 
          className="quiz-back-btn" 
          onClick={handleBackToChat}
          title="Back to Study Chat"
        >
          <FaArrowLeft />
          <span>Back to Chat</span>
        </button>

        <div className="quiz-topic-badge">
          <FaBrain className="badge-icon" />
          <span className="badge-text">{topic}</span>
        </div>

        <form onSubmit={handleCustomTopicSubmit} className="quiz-topic-search-form">
          <input
            type="text"
            placeholder="Quiz another topic..."
            value={customTopicInput}
            onChange={(e) => setCustomTopicInput(e.target.value)}
            className="quiz-topic-input"
          />
          <button type="submit" className="quiz-topic-submit-btn" title="Generate Quiz on Topic">
            <FaSearch />
          </button>
        </form>
      </header>

      {/* Main Content Area */}
      <main className="quiz-main-content">
        {loading ? (
          <div className="quiz-loading-card">
            <div className="quiz-loading-spinner" />
            <h3>Generating Interactive Quiz</h3>
            <p>AI Study Buddy is formulating 5 tailored active recall questions for <strong>"{topic}"</strong>...</p>
          </div>
        ) : error ? (
          <div className="quiz-error-card">
            <p>{error}</p>
            <button className="btn-primary" onClick={() => loadQuiz(topic)}>
              Try Again
            </button>
          </div>
        ) : !isSubmitted ? (
          /* =================================================================
             QUIZ IN PROGRESS: ACTIVE QUESTION VIEW
             ================================================================= */
          <div className="quiz-card">
            {/* Progress Bar & Question Jumpers */}
            <div className="quiz-progress-section">
              <div className="quiz-progress-header">
                <span className="question-count-text">
                  Question <strong>{currentQuestionIndex + 1}</strong> of {questions.length}
                </span>
                <span className="answered-status-text">
                  {Object.keys(userAnswers).length} of {questions.length} Answered
                </span>
              </div>

              <div className="quiz-progress-track">
                <div 
                  className="quiz-progress-fill" 
                  style={{ width: `${((currentQuestionIndex + 1) / questions.length) * 100}%` }}
                />
              </div>

              {/* Fast Jump Pills */}
              <div className="quiz-jump-pills">
                {questions.map((q, idx) => {
                  const key = q.id || idx;
                  const isAnswered = userAnswers[key] !== undefined;
                  const isCurrent = idx === currentQuestionIndex;

                  return (
                    <button
                      key={idx}
                      type="button"
                      className={`jump-pill ${isCurrent ? 'current' : ''} ${isAnswered ? 'answered' : ''}`}
                      onClick={() => setCurrentQuestionIndex(idx)}
                      title={`Jump to Question ${idx + 1}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Question Text */}
            <div className="quiz-question-box">
              <h2 className="quiz-question-text">{currentQ.question}</h2>
            </div>

            {/* Options List */}
            <div className="quiz-options-list">
              {currentQ.options.map((optionText, optIdx) => {
                const isSelected = selectedOptionForCurrent === optIdx;
                const letter = String.fromCharCode(65 + optIdx); // A, B, C, D

                return (
                  <button
                    key={optIdx}
                    type="button"
                    className={`quiz-option-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelectOption(optIdx)}
                  >
                    <div className="option-letter-badge">{letter}</div>
                    <span className="option-label-text">{optionText}</span>
                    <div className="option-radio-ring">
                      {isSelected && <div className="option-radio-dot" />}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Bottom Navigation Buttons */}
            <div className="quiz-footer-controls">
              <button
                type="button"
                className="btn-secondary quiz-nav-btn"
                onClick={() => setCurrentQuestionIndex(prev => Math.max(0, prev - 1))}
                disabled={currentQuestionIndex === 0}
              >
                <FaArrowLeft /> Previous
              </button>

              {currentQuestionIndex < questions.length - 1 ? (
                <button
                  type="button"
                  className="btn-primary quiz-nav-btn"
                  onClick={() => setCurrentQuestionIndex(prev => prev + 1)}
                >
                  Next Question <FaArrowRight />
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-primary quiz-submit-btn"
                  onClick={handleSubmit}
                >
                  <FaCheck /> Submit Quiz & View Results
                </button>
              )}
            </div>
          </div>
        ) : (
          /* =================================================================
             QUIZ COMPLETED: RESULTS & DETAILED EXPLANATION VIEW
             ================================================================= */
          <div className="quiz-results-container">
            {/* Score Banner Card */}
            <div className="score-summary-card">
              <div className="score-badge-circle">
                <span className="score-percentage">{score.percentage}%</span>
                <span className="score-fraction">{score.correct} / {score.total}</span>
              </div>

              <div className="score-info">
                <div className="score-award-tag">
                  <FaAward />
                  <span>
                    {score.percentage === 100 
                      ? 'Perfect Score!' 
                      : score.percentage >= 80 
                      ? 'Mastery Level' 
                      : score.percentage >= 60 
                      ? 'Good Foundation' 
                      : 'Needs Active Review'}
                  </span>
                </div>
                <h2 className="score-headline">
                  {score.percentage === 100 
                    ? 'Incredible mastery of this material!' 
                    : score.percentage >= 80 
                    ? 'Great understanding of the core concepts!' 
                    : score.percentage >= 60 
                    ? 'Solid start! Review the explanations below to master the rest.' 
                    : 'Active recall exposes learning gaps — check each explanation below to retain these key facts.'}
                </h2>
                <p className="score-topic-subtitle">Topic: <strong>{topic}</strong></p>
              </div>

              <div className="score-actions">
                <button 
                  type="button" 
                  className="btn-secondary" 
                  onClick={() => {
                    setUserAnswers({});
                    setCurrentQuestionIndex(0);
                    setIsSubmitted(false);
                  }}
                >
                  <FaRedo /> Retake This Quiz
                </button>
                <button 
                  type="button" 
                  className="btn-primary" 
                  onClick={() => loadQuiz(topic)}
                >
                  <FaBrain /> Generate New Quiz
                </button>
                <button 
                  type="button" 
                  className="btn-secondary" 
                  onClick={handleBackToChat}
                >
                  <FaComments /> Return to Chat
                </button>
              </div>
            </div>

            {/* Detailed Question Review List */}
            <div className="results-breakdown-section">
              <h3 className="breakdown-section-title">
                <FaListOl className="section-title-icon" />
                <span>Detailed Question-by-Question Review & Explanations</span>
              </h3>

              <div className="review-cards-list">
                {questions.map((q, idx) => {
                  const key = q.id || idx;
                  const markedIndex = userAnswers[key];
                  const hasAnswered = markedIndex !== undefined;
                  const isCorrect = markedIndex === q.correctIndex;
                  const correctOptionText = q.options[q.correctIndex];
                  const markedOptionText = hasAnswered ? q.options[markedIndex] : 'Not Answered';

                  return (
                    <div 
                      key={idx} 
                      className={`review-question-card ${isCorrect ? 'correct-border' : 'incorrect-border'}`}
                    >
                      {/* Header */}
                      <div className="review-card-header">
                        <span className="review-q-num">Question {idx + 1}</span>
                        <div className={`review-status-pill ${isCorrect ? 'correct' : 'incorrect'}`}>
                          {isCorrect ? (
                            <>
                              <FaCheckCircle /> <span>Correct (+1)</span>
                            </>
                          ) : (
                            <>
                              <FaTimes /> <span>Incorrect</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Question Text */}
                      <h4 className="review-question-prompt">{q.question}</h4>

                      {/* Comparison: What I marked vs What is correct */}
                      <div className="review-answers-grid">
                        {/* What I marked */}
                        <div className={`review-marked-box ${isCorrect ? 'is-correct' : 'is-wrong'}`}>
                          <span className="box-label">WHAT YOU MARKED</span>
                          <div className="box-content">
                            <span className="box-icon">
                              {isCorrect ? <FaCheck /> : <FaTimes />}
                            </span>
                            <span className="box-text">
                              {hasAnswered ? `${String.fromCharCode(65 + markedIndex)}. ${markedOptionText}` : 'Unanswered (Skipped)'}
                            </span>
                          </div>
                        </div>

                        {/* What is correct */}
                        <div className="review-correct-box">
                          <span className="box-label">CORRECT ANSWER</span>
                          <div className="box-content">
                            <span className="box-icon"><FaCheckCircle /></span>
                            <span className="box-text">
                              {String.fromCharCode(65 + q.correctIndex)}. {correctOptionText}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Explanation Card */}
                      <div className="review-explanation-card">
                        <div className="explanation-header">
                          <FaLightbulb className="bulb-icon" />
                          <span className="explanation-title">Simple Explanation & Why</span>
                        </div>
                        <p className="explanation-text">{q.explanation}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="results-bottom-bar">
              <button 
                type="button" 
                className="btn-secondary" 
                onClick={handleBackToChat}
              >
                <FaArrowLeft /> Back to Workspace
              </button>
              <button 
                type="button" 
                className="btn-primary" 
                onClick={() => {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  setUserAnswers({});
                  setIsSubmitted(false);
                  setCurrentQuestionIndex(0);
                }}
              >
                <FaRedo /> Try Again
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default Quiz;
