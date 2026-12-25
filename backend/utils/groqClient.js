const Groq = require('groq-sdk');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const apiKeyManager = require('./apiKeyManager');

/**
 * Groq API Client with Automatic Fallback to Google Gemini
 * Ensures zero downtime even during connection issues or rate limits
 */

// Available models on Groq
const MODELS = {
  GPT_OSS_20B: 'openai/gpt-oss-20b',
  GPT_OSS_120B: 'openai/gpt-oss-120b',
  QWEN_3_8_27B: 'qwen/qwen3.8-27b'
};

// Aliases to automatically map deprecated Llama model names to active Groq models
const MODEL_ALIASES = {
  'llama-3.1-70b-versatile': MODELS.GPT_OSS_20B,
  'llama-3.3-70b-versatile': MODELS.GPT_OSS_20B,
  'llama-3.1-8b-instant': MODELS.GPT_OSS_20B,
  'llama-3.2-3b-preview': MODELS.GPT_OSS_20B,
  'llama-3.1-70b': MODELS.GPT_OSS_20B,
  'llama-3.3-70b': MODELS.GPT_OSS_20B,
  'groq-llama-3.1-70b': MODELS.GPT_OSS_20B
};

const resolveModel = (model) => {
  if (!model) return MODELS.GPT_OSS_20B;
  return MODEL_ALIASES[model] || model;
};

// Default model - fast, responsive, and reliable
const DEFAULT_MODEL = process.env.GROQ_MODEL || MODELS.GPT_OSS_20B;

/**
 * Get Groq client instance
 * @returns {Groq} Groq client
 */
function getGroqClient() {
  const apiKey = process.env.GROQ_API_KEY;
  
  if (!apiKey) {
    throw new Error('GROQ_API_KEY not configured in environment variables');
  }
  
  return new Groq({ 
    apiKey,
    timeout: 30000,
    maxRetries: 2
  });
}

/**
 * Fallback to Google Gemini when Groq is unavailable or times out
 */
async function generateWithGemini(prompt, systemPrompt = '', history = []) {
  console.log('🤖 Generating fallback response with Gemini (gemini-3.5-flash-lite)...');
  try {
    const apiKey = apiKeyManager.getNextKey();
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash-lite' });

    if (history && history.length > 0) {
      // Filter valid history messages
      const validHistory = history
        .filter(h => h.content && typeof h.content === 'string' && h.content.trim())
        .map(h => ({
          role: h.role === 'assistant' || h.role === 'model' ? 'model' : 'user',
          parts: [{ text: h.content.trim() }]
        }));

      // Ensure the history doesn't start with model role (Gemini requires first message to be user)
      while (validHistory.length > 0 && validHistory[0].role === 'model') {
        validHistory.shift();
      }

      const chat = model.startChat({
        history: validHistory,
        systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined
      });
      const result = await chat.sendMessage(prompt);
      return result.response.text();
    } else {
      const fullPrompt = systemPrompt ? `${systemPrompt}\n\nUser Question:\n${prompt}` : prompt;
      const result = await model.generateContent(fullPrompt);
      return result.response.text();
    }
  } catch (geminiError) {
    console.error('❌ Gemini fallback error:', geminiError.message);
    // Try one more time with gemini-3.5-flash
    try {
      const apiKey = apiKeyManager.getNextKey();
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash' });
      const fullPrompt = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
      const result = await model.generateContent(fullPrompt);
      return result.response.text();
    } catch (e2) {
      console.error('❌ Gemini secondary model error:', e2.message);
      throw geminiError;
    }
  }
}

/**
 * Generate chat completion using Groq with multi-model fallback and Gemini safety net
 * @param {string} prompt - User prompt or system + user messages
 * @param {Object} options - Generation options
 * @returns {Promise<string>} Generated response
 */
async function generateResponse(prompt, options = {}) {
  let {
    model = DEFAULT_MODEL,
    temperature = 0.7,
    maxTokens = 4000,
    systemPrompt = 'You are a helpful AI study assistant.',
    _retryCount = 0
  } = options;

  model = resolveModel(model);

  try {
    console.log(`🤖 Generating response with Groq (${model})...`);
    
    const groq = getGroqClient();
    
    const completion = await groq.chat.completions.create({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt }
      ],
      model: model,
      temperature: temperature,
      max_tokens: maxTokens,
      top_p: 1,
      stream: false
    });

    const response = completion.choices[0]?.message?.content || '';
    
    console.log(`✅ Groq response generated (${response.length} chars)`);
    
    return response;
    
  } catch (error) {
    console.error(`❌ Groq API error (${model}):`, error.message);
    
    // Model fallback sequence on Groq
    if (model !== MODELS.GPT_OSS_20B && _retryCount < 2) {
      console.log(`⚠️ Model ${model} failed, falling back to ${MODELS.GPT_OSS_20B}...`);
      return generateResponse(prompt, { 
        ...options, 
        model: MODELS.GPT_OSS_20B, 
        _retryCount: _retryCount + 1 
      });
    }

    if (model !== MODELS.QWEN_3_8_27B && _retryCount < 2) {
      console.log(`⚠️ Trying Groq Qwen fallback (${MODELS.QWEN_3_8_27B})...`);
      return generateResponse(prompt, { 
        ...options, 
        model: MODELS.QWEN_3_8_27B, 
        _retryCount: _retryCount + 1 
      });
    }

    // Safety Net: If Groq has connection errors or rate limits, fallback to Gemini
    console.log('⚠️ Groq unavailable, falling back to Google Gemini...');
    try {
      return await generateWithGemini(prompt, systemPrompt);
    } catch (fallbackError) {
      console.error('❌ All AI providers failed:', fallbackError.message);
      throw error;
    }
  }
}

/**
 * Generate chat completion with conversation history and fallback safety net
 * @param {Array} messages - Array of {role, content} messages
 * @param {Object} options - Generation options
 * @returns {Promise<string>} Generated response
 */
async function generateWithHistory(messages, options = {}) {
  let {
    model = DEFAULT_MODEL,
    temperature = 0.7,
    maxTokens = 4000,
    _retryCount = 0
  } = options;

  model = resolveModel(model);

  try {
    console.log(`🤖 Generating response with history (${messages.length} messages, ${model})...`);
    
    const groq = getGroqClient();
    
    const completion = await groq.chat.completions.create({
      messages: messages,
      model: model,
      temperature: temperature,
      max_tokens: maxTokens,
      top_p: 1,
      stream: false
    });

    const response = completion.choices[0]?.message?.content || '';
    
    console.log(`✅ Groq response generated with history`);
    
    return response;
    
  } catch (error) {
    console.error(`❌ Groq API error with history (${model}):`, error.message);
    
    if (model !== MODELS.GPT_OSS_20B && _retryCount < 2) {
      console.log(`⚠️ Model ${model} failed, falling back to ${MODELS.GPT_OSS_20B}...`);
      return generateWithHistory(messages, { 
        ...options, 
        model: MODELS.GPT_OSS_20B, 
        _retryCount: _retryCount + 1 
      });
    }

    if (model !== MODELS.QWEN_3_8_27B && _retryCount < 2) {
      console.log(`⚠️ Trying Groq Qwen fallback (${MODELS.QWEN_3_8_27B})...`);
      return generateWithHistory(messages, { 
        ...options, 
        model: MODELS.QWEN_3_8_27B, 
        _retryCount: _retryCount + 1 
      });
    }

    // Safety Net: Fallback to Gemini with history
    console.log('⚠️ Groq unavailable, falling back to Google Gemini with history...');
    try {
      const systemMsg = messages.find(m => m.role === 'system')?.content || '';
      const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')?.content || '';
      const historyMsgs = messages.filter(m => m.role !== 'system');
      const priorHistory = historyMsgs.slice(0, historyMsgs.length - 1);

      return await generateWithGemini(lastUserMsg, systemMsg, priorHistory);
    } catch (fallbackError) {
      console.error('❌ All AI providers failed:', fallbackError.message);
      throw error;
    }
  }
}

/**
 * Generate response with RAG context
 * @param {string} query - User query
 * @param {string} context - Retrieved context from RAG
 * @param {Object} options - Generation options
 * @returns {Promise<string>} Generated response
 */
async function generateWithContext(query, context, options = {}) {
  const prompt = `Context from study notes:
${context}

Student's question: ${query}

Instructions:
- Answer based on the context provided above
- Be clear, concise, and educational
- If the context doesn't contain the answer, say so
- Use examples when helpful

Answer:`;

  return generateResponse(prompt, {
    ...options,
    systemPrompt: 'You are a helpful AI study assistant. Answer questions based on the provided context from the student\'s notes.'
  });
}

module.exports = {
  getGroqClient,
  generateResponse,
  generateWithHistory,
  generateWithContext,
  generateWithGemini,
  MODELS,
  DEFAULT_MODEL,
  resolveModel
};
