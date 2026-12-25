const express = require('express');
const { chatWithAI, chatWithContext, submitFeedback, generateQuiz, generateFlashcards } = require('../controllers/chatControllerLlamaIndex');
const auth = require('../middleware/auth');

const router = express.Router();

// Basic chat endpoint (Groq + Llama)
router.post('/', auth, chatWithAI);

// Chat with context (RAG with LlamaIndex + Jina + Groq)
router.post('/context', auth, chatWithContext);

// Submit feedback for RAG responses
router.post('/feedback', auth, submitFeedback);

// Generate structured quiz
router.post('/quiz', auth, generateQuiz);

// Generate structured flashcards
router.post('/flashcards', auth, generateFlashcards);

module.exports = router;