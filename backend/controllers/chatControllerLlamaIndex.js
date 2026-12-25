const { generateResponse, generateWithHistory, generateWithContext, DEFAULT_MODEL } = require('../utils/groqClient');
const { queryIndex } = require('../utils/llamaIndexConfig');
const cache = require('../utils/cache');

/**
 * Chat Controller using LlamaIndex + Jina + Groq
 * - Retrieval: LlamaIndex with Jina embeddings
 * - Generation: Groq LLM
 */

// Simple chat without context (general conversation)
const chatWithAI = async (req, res) => {
  try {
    const { message, history } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ 
        error: 'Message is required' 
      });
    }

    console.log('💬 General chat request');
    console.log(`   Message: "${message.substring(0, 50)}..."`);

    // Check if at least one AI API key is configured
    if (!process.env.GROQ_API_KEY && !process.env.GEMINI_API_KEY) {
      return res.status(500).json({ 
        error: 'No AI API keys configured (GROQ_API_KEY or GEMINI_API_KEY required)' 
      });
    }

    let response;

    // If history provided, use conversation mode
    if (history && Array.isArray(history) && history.length > 0) {
      console.log(`   Using conversation history (${history.length} messages)`);
      
      // Normalize history into Groq format { role: 'user'|'assistant', content: string }
      const normalizedHistory = history.map(item => {
        let text = item.content || '';
        if (!text && item.parts && Array.isArray(item.parts)) {
          text = item.parts.map(p => p.text || '').join('\n');
        }
        const role = (item.role === 'model' || item.role === 'assistant') ? 'assistant' : 'user';
        return { role, content: text };
      }).filter(item => item.content && item.content.trim());

      // Prepare messages for Groq
      const messages = [
        { role: 'system', content: 'You are a helpful and friendly AI study assistant. Answer questions clearly, accurately, and educationally.' },
        ...normalizedHistory.slice(-10), // Last 10 messages
        { role: 'user', content: message }
      ];
      
      response = await generateWithHistory(messages);
    } else {
      // Simple single-turn conversation
      const systemPrompt = `You are a friendly, highly knowledgeable AI study assistant. 

IMPORTANT RULES:
- If the user says "hi", "hello", "hey" or similar greetings, respond with ONLY 1-2 short sentences
- For questions, provide clear, accurate, educational explanations formatted nicely with Markdown
- Use bullet points, bold key terms, and examples where helpful
- Be friendly, encouraging, and supportive of student learning`;

      response = await generateResponse(message, { systemPrompt });
    }

    res.json({
      message: response,
      success: true,
      model: DEFAULT_MODEL
    });

  } catch (error) {
    console.error('❌ Chat error:', error);
    
    // Handle specific API errors
    if (error.message?.includes('API_KEY_INVALID') || error.message?.includes('401')) {
      return res.status(401).json({
        error: 'Invalid AI API credentials'
      });
    }
    
    if (error.message?.includes('429') || error.message?.includes('rate limit')) {
      return res.status(429).json({
        error: 'API rate limit exceeded. Please try again in a moment.'
      });
    }

    res.status(500).json({
      error: 'Failed to get AI response',
      message: error.message || 'An error occurred while generating AI response.'
    });
  }
};

// Chat with RAG context using LlamaIndex / MongoDB chunks (scoped to authenticated user)
const chatWithContext = async (req, res) => {
  try {
    const { message, noteId, history } = req.body;
    const currentUserId = req.user._id.toString();

    console.log('📨 RAG chat request received');
    console.log(`   Message: "${message?.substring(0, 50)}..."`);
    console.log(`   NoteId: ${noteId || 'null'}`);
    console.log(`   UserId: ${currentUserId}`);

    if (!message || !message.trim()) {
      return res.status(400).json({ 
        error: 'Message is required' 
      });
    }

    // Check if at least one AI API key is configured
    if (!process.env.GROQ_API_KEY && !process.env.GEMINI_API_KEY) {
      return res.status(500).json({ 
        error: 'AI API keys not configured' 
      });
    }

    // If noteId provided, verify that the authenticated user owns this note
    const Note = require('../models/Note');
    if (noteId) {
      const userOwnsNote = await Note.findOne({
        _id: noteId,
        $or: [{ user: req.user._id }, { isPublic: true }]
      });

      if (!userOwnsNote) {
        return res.status(403).json({
          error: 'Unauthorized',
          message: 'You do not have permission to query this note.'
        });
      }
    }

    // Check cache first
    const cacheKey = cache.ragKey(message, noteId || currentUserId);
    const cached = await cache.get(cacheKey);
    if (cached) {
      console.log('✓ RAG cache hit');
      return res.json({
        message: cached.response,
        success: true,
        usedRAG: true,
        cached: true,
        model: DEFAULT_MODEL
      });
    }

    // Check if user has any stored chunks before attempting vector retrieval
    const Chunk = require('../models/Chunk');
    const chunkFilter = noteId ? { noteId } : { userId: currentUserId };
    const hasChunks = await Chunk.countDocuments(chunkFilter);

    if (hasChunks === 0) {
      console.log('ℹ️ User has no uploaded study notes yet, answering via conversational AI directly');
      return chatWithAI(req, res);
    }

    console.log('🔍 Querying study notes index for context...');

    // Query index (handles retrieval + generation)
    let queryResult;
    try {
      queryResult = await queryIndex(message, chunkFilter, 5);
    } catch (queryError) {
      console.error('❌ Index query error:', queryError.message);
      
      // Fallback to general chat if retrieval fails
      console.log('⚠️ Falling back to general chat (no RAG)');
      return chatWithAI(req, res);
    }

    if (!queryResult || !queryResult.response) {
      console.log('⚠️ No matching study notes for this query, answering via conversational AI');
      return chatWithAI(req, res);
    }

    console.log('✅ RAG query successful');
    console.log(`   Retrieved ${queryResult.sourceNodes?.length || 0} source nodes`);

    // Cache the result
    await cache.set(cacheKey, {
      response: queryResult.response,
      sourceNodes: queryResult.sourceNodes
    }, 300); // 5 minutes TTL

    res.json({
      message: queryResult.response,
      success: true,
      usedRAG: true,
      sourceCount: queryResult.sourceNodes?.length || 0,
      model: DEFAULT_MODEL
    });

  } catch (error) {
    console.error('❌ Chat with context error:', error);
    
    // Handle specific errors
    if (error.message?.includes('API_KEY_INVALID') || error.message?.includes('401')) {
      return res.status(401).json({
        error: 'Invalid AI API credentials'
      });
    }
    
    if (error.message?.includes('429') || error.message?.includes('rate limit')) {
      return res.status(429).json({
        error: 'API rate limit exceeded. Please try again later.'
      });
    }

    res.status(500).json({
      error: 'Failed to get AI response',
      message: error.message || 'An error occurred while generating AI response.'
    });
  }
};

// Submit feedback for responses
const submitFeedback = async (req, res) => {
  try {
    const { noteId, query, response, rating, usedRAG } = req.body;
    const userId = req.user._id;

    if (!query || !response || !rating) {
      return res.status(400).json({
        error: 'Missing required fields: query, response, rating'
      });
    }

    if (!['positive', 'negative'].includes(rating)) {
      return res.status(400).json({
        error: 'Rating must be either "positive" or "negative"'
      });
    }

    const Feedback = require('../models/Feedback');

    const feedback = await Feedback.create({
      userId,
      noteId: noteId || null,
      query,
      response,
      rating,
      usedRAG: usedRAG || false
    });

    console.log(`✅ Feedback saved: ${rating} for ${usedRAG ? 'RAG' : 'regular'} response`);

    res.status(201).json({
      success: true,
      message: 'Feedback submitted successfully',
      feedbackId: feedback._id
    });

  } catch (error) {
    console.error('❌ Feedback submission error:', error);
    res.status(500).json({
      error: 'Failed to submit feedback',
      message: error.message
    });
  }
};

/**
 * Generate Structured Multiple-Choice Quiz on Study Topic
 * Returns clean JSON array with options, correct answer index, and explanations
 */
const generateQuiz = async (req, res) => {
  try {
    const { topic = 'General Study & Critical Thinking', context = '', count = 5 } = req.body;

    console.log(`🧠 Generating quiz for topic: "${topic}"...`);

    const fallbackQuestions = [
      {
        id: 1,
        question: `When studying complex concepts in "${topic}", which technique has been scientifically proven to produce the highest long-term retention?`,
        options: [
          "Re-reading the textbook multiple times passively",
          "Active recall through practice testing and flashcards",
          "Highlighting lines of text with colored pens",
          "Cramming all chapters the night before the examination"
        ],
        correctIndex: 1,
        explanation: "Active recall forces the brain to retrieve information from memory without looking at notes, strengthening neural pathways far more than passive re-reading."
      },
      {
        id: 2,
        question: `According to cognitive psychology, what is the 'Feynman Technique' primarily used for?`,
        options: [
          "Speed reading 500 words per minute",
          "Explaining a concept in simple, jargon-free language to identify gaps in understanding",
          "Memorizing complex numerical dates using mnemonics",
          "Organizing folders alphabetically in a drive"
        ],
        correctIndex: 1,
        explanation: "The Feynman Technique involves teaching or explaining an idea in terms simple enough for a beginner, exposing exactly where your conceptual understanding breaks down."
      },
      {
        id: 3,
        question: `What is the primary benefit of the Spaced Repetition System (SRS) during exam preparation?`,
        options: [
          "It eliminates the need to review material ever again",
          "It schedules reviews right when memory is about to decay, maximizing retention efficiency",
          "It compresses 40 hours of study into a single 2-hour session",
          "It guarantees 100% test scores without effort"
        ],
        correctIndex: 1,
        explanation: "Spaced repetition combats the Ebbinghaus forgetting curve by testing your recall at systematically increasing intervals just as memory begins to fade."
      },
      {
        id: 4,
        question: `When analyzing study documents with an AI Study Assistant, what does 'RAG' (Retrieval-Augmented Generation) ensure?`,
        options: [
          "The AI generates answers based solely on random web posts",
          "The AI retrieves specific excerpts from your indexed notes before generating an answer, preventing hallucinations",
          "The AI automatically deletes your documents after 24 hours",
          "The AI translates text into Morse code"
        ],
        correctIndex: 1,
        explanation: "RAG grounds the LLM response in your verified notes by finding the most semantically relevant chunks first, ensuring factual accuracy and direct citations."
      },
      {
        id: 5,
        question: `Which approach is most effective when preparing for multi-step problem solving in STEM or analytical courses?`,
        options: [
          "Reading through completed solution manuals without attempting the problem yourself",
          "Interleaving practice across different problem types rather than blocked repetitive drills",
          "Memorizing only final answers to sample test questions",
          "Skipping prerequisite foundational theory"
        ],
        correctIndex: 1,
        explanation: "Interleaving mixes different problem types, teaching your brain to discriminate between concepts and choose the correct problem-solving strategy dynamically."
      }
    ];

    if (!process.env.GROQ_API_KEY) {
      return res.json({
        success: true,
        topic,
        questions: fallbackQuestions
      });
    }

    const systemPrompt = `You are an elite academic professor and quiz creator.
Your task is to generate a high quality, interactive multiple-choice quiz based on the user's requested study topic or context.
You MUST output ONLY a valid JSON array of objects with NO markdown code fences, NO explanation, NO extra text.
The JSON must follow this exact schema:
[
  {
    "id": 1,
    "question": "Clear and challenging question text?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctIndex": 0,
    "explanation": "Brief, clear explanation of why this answer is correct and why it matters."
  }
]
Rules:
- Provide exactly ${count || 5} questions.
- Every question must have exactly 4 plausible options.
- correctIndex must be an integer between 0 and 3 corresponding to the correct option in the options array.
- The explanation must be concise, informative, and explain WHY the correct answer is right.`;

    const userPrompt = `Topic: "${topic}"\n${context ? `Study Material Context:\n${context.substring(0, 1500)}` : ''}\n\nGenerate the JSON quiz now.`;

    try {
      const rawResponse = await generateResponse(userPrompt, {
        systemPrompt,
        temperature: 0.4,
        maxTokens: 2500
      });

      let cleaned = rawResponse.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.replace(/^```json\s*/i, '').replace(/\s*```$/, '');
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }

      const parsedQuestions = JSON.parse(cleaned);
      if (Array.isArray(parsedQuestions) && parsedQuestions.length > 0) {
        return res.json({
          success: true,
          topic,
          questions: parsedQuestions
        });
      }
    } catch (llmErr) {
      console.warn('⚠️ Could not parse LLM quiz output as JSON, returning fallback quiz:', llmErr.message);
    }

    return res.json({
      success: true,
      topic,
      questions: fallbackQuestions
    });
  } catch (error) {
    console.error('❌ Error generating quiz:', error);
    res.status(500).json({
      error: 'Failed to generate quiz',
      message: error.message
    });
  }
};

/**
 * Generate Structured Flashcard Deck on Study Topic
 * Returns clean JSON array with term (front header), definition (back), and optional example
 */
const generateFlashcards = async (req, res) => {
  try {
    const { topic = 'General Study & Key Concepts', context = '', count = 10 } = req.body;

    console.log(`🗂️ Generating flashcards for topic: "${topic}"...`);

    const fallbackCards = [
      {
        id: 1,
        term: 'Active Recall',
        definition: 'A learning technique where you actively stimulate memory during study by testing yourself rather than passively re-reading notes.',
        example: 'Closing your textbook and writing down everything you remember about a chapter before checking.'
      },
      {
        id: 2,
        term: 'Spaced Repetition',
        definition: 'Reviewing information at systematically increasing intervals right before memory decay occurs to maximize long-term retention.',
        example: 'Reviewing a flashcard on Day 1, Day 3, Day 7, and Day 21.'
      },
      {
        id: 3,
        term: 'Feynman Technique',
        definition: 'A mental model for mastering concepts by explaining them in plain, jargon-free language as if teaching a beginner.',
        example: 'Explaining how vector embeddings work without using linear algebra notation.'
      },
      {
        id: 4,
        term: 'Retrieval-Augmented Generation (RAG)',
        definition: 'An AI pattern that retrieves relevant excerpts from indexed study materials before generating an answer, reducing hallucinations.',
        example: 'Querying your uploaded lecture PDFs so the assistant cites exact paragraphs.'
      },
      {
        id: 5,
        term: 'Interleaved Practice',
        definition: 'Mixing related topics or problem types within a single study session rather than drilling one skill repeatedly in isolation.',
        example: 'Alternating between calculus integration techniques instead of solving 20 identical problems in a row.'
      },
      {
        id: 6,
        term: 'Metacognition',
        definition: 'Awareness and understanding of your own thought processes—monitoring what you truly know versus what only feels familiar.',
        example: 'Grading yourself honestly during a flashcard test instead of assuming recognition equals recall.'
      }
    ];

    if (!process.env.GROQ_API_KEY && !process.env.GEMINI_API_KEY) {
      return res.json({
        success: true,
        topic,
        flashcards: fallbackCards
      });
    }

    const cardCount = Math.min(Math.max(Number(count) || 10, 3), 20);
    const systemPrompt = `You are an expert academic study coach and flashcard designer.
Your task is to generate a concise, high-yield deck of virtual flashcards based on the requested topic or study context.
You MUST output ONLY a valid JSON array of objects with NO markdown code fences, NO preamble, and NO extra text.
The JSON must follow this exact schema:
[
  {
    "id": 1,
    "term": "Short Main Header / Concept Name",
    "definition": "Clear, accurate, flashcard-style definition in 1-3 sentences.",
    "example": "Brief real-world example or memory cue (1 sentence)."
  }
]
Rules:
- Provide exactly ${cardCount} flashcards.
- "term" must be a crisp main header (2-7 words) suitable for the front of a flashcard without giving away the answer.
- "definition" must clearly explain the concept for the back of the card.
- "example" should reinforce recall concisely.`;

    const userPrompt = `Topic: "${topic}"\n${context ? `Study Material Context:\n${context.substring(0, 2500)}` : ''}\n\nGenerate the JSON flashcard deck now.`;

    try {
      const rawResponse = await generateResponse(userPrompt, {
        systemPrompt,
        temperature: 0.35,
        maxTokens: 3000
      });

      let cleaned = rawResponse.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.replace(/^```json\s*/i, '').replace(/\s*```$/, '');
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }

      const parsedCards = JSON.parse(cleaned);
      if (Array.isArray(parsedCards) && parsedCards.length > 0) {
        const normalized = parsedCards
          .filter(c => c && c.term && c.definition)
          .map((c, idx) => ({
            id: c.id || idx + 1,
            term: String(c.term).trim(),
            definition: String(c.definition).trim(),
            example: c.example ? String(c.example).trim() : ''
          }));

        if (normalized.length > 0) {
          return res.json({
            success: true,
            topic,
            flashcards: normalized
          });
        }
      }
    } catch (llmErr) {
      console.warn('⚠️ Could not parse LLM flashcards output as JSON, returning fallback deck:', llmErr.message);
    }

    return res.json({
      success: true,
      topic,
      flashcards: fallbackCards
    });
  } catch (error) {
    console.error('❌ Error generating flashcards:', error);
    res.status(500).json({
      error: 'Failed to generate flashcards',
      message: error.message
    });
  }
};

module.exports = {
  chatWithAI,
  chatWithContext,
  submitFeedback,
  generateQuiz,
  generateFlashcards
};
