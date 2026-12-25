import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  FaArrowLeft,
  FaArrowRight,
  FaRedo,
  FaRandom,
  FaCheck,
  FaTimes,
  FaLayerGroup,
  FaSearch,
  FaEye,
  FaBookOpen,
  FaAward,
  FaLightbulb
} from 'react-icons/fa';
import api from '../api/api';
import './Flashcards.css';

const FALLBACK_CARDS = [
  {
    id: 1,
    term: 'Active Recall',
    definition: 'Actively retrieving information from memory without looking at notes, which builds stronger neural retention than passive re-reading.',
    example: 'Testing yourself with flashcards before checking the answer.'
  },
  {
    id: 2,
    term: 'Spaced Repetition',
    definition: 'Scheduling reviews at increasing intervals right before memory decays to lock concepts into long-term memory.',
    example: 'Reviewing key terms after 1 day, 3 days, 7 days, and 21 days.'
  },
  {
    id: 3,
    term: 'Feynman Technique',
    definition: 'Explaining a complex idea in simple, jargon-free language to uncover gaps in your conceptual understanding.',
    example: 'Teaching a concept aloud as if explaining it to a middle-school student.'
  },
  {
    id: 4,
    term: 'Retrieval-Augmented Generation (RAG)',
    definition: 'Retrieving relevant chunks from your indexed notes before generating an AI response so answers stay grounded in your sources.',
    example: 'Asking AI Study Buddy a question about page 14 of an uploaded PDF.'
  },
  {
    id: 5,
    term: 'Interleaved Practice',
    definition: 'Alternating between different problem types or subtopics in a single study session rather than drilling one type repeatedly.',
    example: 'Mixing conceptual definitions with applied case studies during exam prep.'
  }
];

/**
 * Parse a markdown table of | Term | Definition | rows if present in chat context
 */
function parseMarkdownFlashcardTable(text) {
  if (!text || typeof text !== 'string') return null;
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const cards = [];

  for (const line of lines) {
    if (!line.startsWith('|') || !line.endsWith('|')) continue;
    // Skip separator row like |------|------|
    if (/^\|[\s:-]+\|/.test(line) && !/[a-zA-Z0-9]/.test(line.replace(/\|/g, ''))) continue;

    const cells = line
      .slice(1, -1)
      .split('|')
      .map(c => c.replace(/\*\*/g, '').trim());

    if (cells.length >= 2 && cells[0] && cells[1]) {
      const headerLower = cells[0].toLowerCase();
      if (headerLower === 'term' || headerLower === 'concept' || headerLower === 'header') {
        continue;
      }
      cards.push({
        id: cards.length + 1,
        term: cells[0],
        definition: cells[1],
        example: cells[2] || ''
      });
    }
  }

  return cards.length >= 2 ? cards : null;
}

function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function Flashcards() {
  const location = useLocation();
  const navigate = useNavigate();

  const initialTopic = location.state?.topic || 'Study Deck & Key Concepts';
  const initialContext = location.state?.context || '';

  const [topic, setTopic] = useState(initialTopic);
  const [customTopicInput, setCustomTopicInput] = useState('');
  const [baseCards, setBaseCards] = useState([]);
  const [deck, setDeck] = useState([]);
  const [mode, setMode] = useState('revision'); // 'revision' | 'test'
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(true);

  // Test mode recall tracking
  const [results, setResults] = useState({}); // { [cardId]: 'known' | 'review' }
  const [testCompleted, setTestCompleted] = useState(false);

  const startSessionWithCards = useCallback((cards, targetMode) => {
    const prepared = targetMode === 'test' ? shuffleArray(cards) : [...cards];
    setDeck(prepared);
    setCurrentIndex(0);
    setIsFlipped(false);
    setResults({});
    setTestCompleted(false);
  }, []);

  const loadFlashcards = useCallback(async (requestedTopic = topic, requestedContext = initialContext, forceApi = false) => {
    setLoading(true);

    if (!forceApi && requestedContext) {
      const parsedFromTable = parseMarkdownFlashcardTable(requestedContext);
      if (parsedFromTable) {
        setBaseCards(parsedFromTable);
        startSessionWithCards(parsedFromTable, mode);
        setLoading(false);
        return;
      }
    }

    try {
      const response = await api.post('/api/chat/flashcards', {
        topic: requestedTopic,
        context: requestedContext,
        count: 10
      });

      const fetched = response.data?.flashcards;
      if (Array.isArray(fetched) && fetched.length > 0) {
        setBaseCards(fetched);
        setTopic(response.data.topic || requestedTopic);
        startSessionWithCards(fetched, mode);
      } else {
        setBaseCards(FALLBACK_CARDS);
        startSessionWithCards(FALLBACK_CARDS, mode);
      }
    } catch (err) {
      console.warn('⚠️ Flashcards API error, loading fallback deck:', err);
      setBaseCards(FALLBACK_CARDS);
      startSessionWithCards(FALLBACK_CARDS, mode);
    } finally {
      setLoading(false);
    }
  }, [topic, initialContext, mode, startSessionWithCards]);

  useEffect(() => {
    loadFlashcards(initialTopic, initialContext);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleModeSwitch = (nextMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    startSessionWithCards(baseCards, nextMode);
  };

  const handleShuffleDeck = () => {
    startSessionWithCards(baseCards, 'test');
    if (mode !== 'test') {
      // Keep current mode but shuffle the deck in place
      setDeck(shuffleArray(baseCards));
      setMode(mode);
      setCurrentIndex(0);
      setIsFlipped(false);
    }
  };

  const handleFlip = () => {
    setIsFlipped(prev => !prev);
  };

  const handleNext = () => {
    if (currentIndex < deck.length - 1) {
      setIsFlipped(false);
      setCurrentIndex(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setIsFlipped(false);
      setCurrentIndex(prev => prev - 1);
    }
  };

  const handleGradeCard = (status) => {
    const card = deck[currentIndex];
    if (!card) return;
    const key = card.id || currentIndex;

    const updated = { ...results, [key]: status };
    setResults(updated);

    if (currentIndex < deck.length - 1) {
      setIsFlipped(false);
      setCurrentIndex(prev => prev + 1);
    } else {
      setTestCompleted(true);
    }
  };

  const handleRetestMissed = () => {
    const missed = deck.filter((card, idx) => results[card.id || idx] === 'review');
    if (missed.length === 0) return;
    setMode('test');
    startSessionWithCards(missed, 'test');
  };

  const handleCustomTopicSubmit = (e) => {
    e.preventDefault();
    if (!customTopicInput.trim()) return;
    const nextTopic = customTopicInput.trim();
    setTopic(nextTopic);
    setCustomTopicInput('');
    loadFlashcards(nextTopic, '', true);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (loading || testCompleted) return;
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;

      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        setIsFlipped(prev => !prev);
      } else if (mode === 'revision' && e.key === 'ArrowRight') {
        handleNext();
      } else if (mode === 'revision' && e.key === 'ArrowLeft') {
        handlePrev();
      } else if (mode === 'test' && isFlipped && e.key === '1') {
        handleGradeCard('review');
      } else if (mode === 'test' && isFlipped && e.key === '2') {
        handleGradeCard('known');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, testCompleted, mode, isFlipped, currentIndex, deck]);

  const currentCard = deck[currentIndex];
  const knownCount = Object.values(results).filter(v => v === 'known').length;
  const reviewCount = Object.values(results).filter(v => v === 'review').length;
  const testPercentage = deck.length > 0 ? Math.round((knownCount / deck.length) * 100) : 0;

  return (
    <div className="flashcards-page-container">
      {/* Top Bar */}
      <header className="fc-top-bar">
        <button
          type="button"
          className="fc-back-btn"
          onClick={() => navigate('/chat')}
          title="Back to Study Chat"
        >
          <FaArrowLeft />
          <span>Back to Chat</span>
        </button>

        <div className="fc-topic-badge">
          <FaLayerGroup className="fc-badge-icon" />
          <span className="fc-badge-text">{topic}</span>
        </div>

        <form onSubmit={handleCustomTopicSubmit} className="fc-topic-search-form">
          <input
            type="text"
            placeholder="Flashcards for topic..."
            value={customTopicInput}
            onChange={(e) => setCustomTopicInput(e.target.value)}
            className="fc-topic-input"
          />
          <button type="submit" className="fc-topic-search-btn" title="Generate Flashcard Deck">
            <FaSearch />
          </button>
        </form>
      </header>

      {/* Mode Selector Bar */}
      {!loading && deck.length > 0 && (
        <div className="fc-controls-row">
          <div className="fc-mode-tabs" role="tablist" aria-label="Flashcard study mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'revision'}
              className={`fc-mode-tab ${mode === 'revision' ? 'active' : ''}`}
              onClick={() => handleModeSwitch('revision')}
            >
              <FaBookOpen />
              <span>Revision Mode</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'test'}
              className={`fc-mode-tab ${mode === 'test' ? 'active' : ''}`}
              onClick={() => handleModeSwitch('test')}
            >
              <FaRandom />
              <span>Test Mode (Random)</span>
            </button>
          </div>

          <div className="fc-deck-meta">
            <span className="fc-count-pill">
              Card {Math.min(currentIndex + 1, deck.length)} of {deck.length}
            </span>
            {mode === 'revision' && (
              <button
                type="button"
                className="fc-shuffle-btn"
                onClick={handleShuffleDeck}
                title="Shuffle cards"
              >
                <FaRandom />
                <span>Shuffle</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      {loading ? (
        <div className="fc-loading-card">
          <div className="fc-spinner"></div>
          <h3>Building Virtual Flashcards</h3>
          <p>Extracting key concepts and definitions for <strong>{topic}</strong>...</p>
        </div>
      ) : testCompleted ? (
        /* Test Mode Results Summary */
        <div className="fc-results-card">
          <div className="fc-results-icon">
            <FaAward />
          </div>
          <h2>Random Recall Test Complete</h2>
          <p className="fc-results-subtitle">Topic: {topic}</p>

          <div className="fc-results-stats">
            <div className="fc-stat-box score">
              <span className="fc-stat-value">{testPercentage}%</span>
              <span className="fc-stat-label">Mastery</span>
            </div>
            <div className="fc-stat-box known">
              <span className="fc-stat-value">{knownCount}</span>
              <span className="fc-stat-label">Got It</span>
            </div>
            <div className="fc-stat-box review">
              <span className="fc-stat-value">{reviewCount}</span>
              <span className="fc-stat-label">Need Review</span>
            </div>
          </div>

          <div className="fc-results-actions">
            {reviewCount > 0 && (
              <button type="button" className="btn-primary fc-action-btn" onClick={handleRetestMissed}>
                <FaRedo />
                <span>Retest Missed ({reviewCount})</span>
              </button>
            )}
            <button
              type="button"
              className="btn-secondary fc-action-btn"
              onClick={() => startSessionWithCards(baseCards, 'test')}
            >
              <FaRandom />
              <span>New Random Test</span>
            </button>
            <button
              type="button"
              className="btn-secondary fc-action-btn"
              onClick={() => handleModeSwitch('revision')}
            >
              <FaBookOpen />
              <span>Revision Mode</span>
            </button>
          </div>
        </div>
      ) : currentCard ? (
        <>
          {/* Progress Bar */}
          <div className="fc-progress-track">
            <div
              className="fc-progress-fill"
              style={{ width: `${((currentIndex + 1) / deck.length) * 100}%` }}
            />
          </div>

          {/* 3D Flippable Virtual Flashcard */}
          <div className="fc-stage">
            <div
              className={`fc-card ${isFlipped ? 'is-flipped' : ''}`}
              onClick={handleFlip}
              role="button"
              tabIndex={0}
              aria-label={isFlipped ? 'Showing definition. Click to show term.' : 'Showing term. Click to reveal definition.'}
            >
              {/* Front Face: Only Main Header / Term */}
              <div className="fc-face fc-face-front">
                <div className="fc-face-top">
                  <span className="fc-face-tag">
                    {mode === 'test' ? 'RANDOM TEST • TERM' : 'TERM'}
                  </span>
                  <span className="fc-card-num">#{currentIndex + 1}</span>
                </div>

                <div className="fc-front-center">
                  <h2 className="fc-term-heading">{currentCard.term}</h2>
                </div>

                <div className="fc-flip-hint">
                  <FaEye />
                  <span>Click card or press Space to reveal definition</span>
                </div>
              </div>

              {/* Back Face: Definition + Optional Example */}
              <div className="fc-face fc-face-back">
                <div className="fc-face-top">
                  <span className="fc-face-tag back">DEFINITION</span>
                  <span className="fc-card-num">{currentCard.term}</span>
                </div>

                <div className="fc-back-center">
                  <p className="fc-definition-text">{currentCard.definition}</p>
                  {currentCard.example && (
                    <div className="fc-example-box">
                      <FaLightbulb className="fc-example-icon" />
                      <span><strong>Example:</strong> {currentCard.example}</span>
                    </div>
                  )}
                </div>

                <div className="fc-flip-hint">
                  <span>Click card to flip back to term</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Controls */}
          {mode === 'revision' ? (
            <div className="fc-nav-footer">
              <button
                type="button"
                className="fc-nav-btn"
                onClick={handlePrev}
                disabled={currentIndex === 0}
              >
                <FaArrowLeft />
                <span>Previous</span>
              </button>

              <div className="fc-dots">
                {deck.map((c, idx) => (
                  <button
                    key={c.id || idx}
                    type="button"
                    className={`fc-dot ${idx === currentIndex ? 'active' : ''}`}
                    onClick={() => {
                      setIsFlipped(false);
                      setCurrentIndex(idx);
                    }}
                    title={c.term}
                    aria-label={`Go to card ${idx + 1}`}
                  />
                ))}
              </div>

              <button
                type="button"
                className="fc-nav-btn primary"
                onClick={handleNext}
                disabled={currentIndex === deck.length - 1}
              >
                <span>Next</span>
                <FaArrowRight />
              </button>
            </div>
          ) : (
            <div className="fc-test-footer">
              {!isFlipped ? (
                <button
                  type="button"
                  className="btn-primary fc-reveal-btn"
                  onClick={handleFlip}
                >
                  <FaEye />
                  <span>Reveal Definition</span>
                </button>
              ) : (
                <div className="fc-grade-actions">
                  <button
                    type="button"
                    className="fc-grade-btn review"
                    onClick={() => handleGradeCard('review')}
                  >
                    <FaTimes />
                    <span>Need Review (1)</span>
                  </button>
                  <button
                    type="button"
                    className="fc-grade-btn known"
                    onClick={() => handleGradeCard('known')}
                  >
                    <FaCheck />
                    <span>Got It! (2)</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}

export default Flashcards;
