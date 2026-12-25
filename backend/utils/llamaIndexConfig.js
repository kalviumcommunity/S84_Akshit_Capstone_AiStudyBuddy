const { embedText, embedBatch } = require('./jinaEmbedding');
const { generateWithContext, generateResponse, DEFAULT_MODEL } = require('./groqClient');
const Chunk = require('../models/Chunk');
const { findTopSimilar } = require('./similarity');
const { chunkText } = require('./chunkText');

/**
 * RAG & LlamaIndex Configuration with Jina Embeddings + Groq LLM + MongoDB Chunks
 */

// Custom Jina Embedding class
class JinaEmbedding {
  async getTextEmbedding(text) {
    return await embedText(text);
  }

  async getQueryEmbedding(query) {
    return await embedText(query);
  }

  async getTextEmbeddings(texts) {
    return await embedBatch(texts);
  }
}

// Custom Groq LLM class
class GroqLLM {
  async chat(messages) {
    const lastMessage = messages[messages.length - 1];
    const context = messages.slice(0, -1).map(m => m.content).join('\n\n');
    
    const response = await generateWithContext(
      lastMessage.content,
      context
    );
    
    return { message: { content: response } };
  }

  async complete(prompt) {
    return { text: await generateResponse(prompt) };
  }
}

/**
 * Initialize LlamaIndex Settings
 */
function initializeLlamaIndex() {
  console.log('🔧 Initializing RAG Configuration with Jina + Groq...');
  console.log('✅ RAG initialized');
  console.log('   Embeddings: Jina AI (1024 dimensions)');
  console.log(`   LLM: Groq (${DEFAULT_MODEL})`);
  console.log('   Chunk storage: MongoDB Chunks collection');
}

// Auto-initialize on module load
initializeLlamaIndex();

/**
 * Create index from text content
 * @param {string} text - Text content to index
 * @param {Object} metadata - Document metadata
 * @returns {Promise<Object>} Created index info
 */
async function createIndexFromText(text, metadata = {}) {
  try {
    if (!text || !text.trim()) {
      console.log('⚠️ Empty text content provided for indexing, skipping');
      return null;
    }

    console.log(`📚 Indexing document: "${metadata.title || 'Untitled'}" (${text.length} chars)`);
    const chunks = chunkText(text, 500, 50);
    console.log(`✓ Split content into ${chunks.length} chunks`);

    const chunkDocs = [];
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      try {
        const embedding = await embedText(chunk);
        chunkDocs.push({
          text: chunk,
          embedding: embedding,
          noteId: metadata.noteId,
          userId: metadata.userId,
          metadata: {
            chunkIndex: i,
            totalChunks: chunks.length,
            wordCount: chunk.split(/\s+/).length,
            fileType: metadata.fileType || 'text',
            sourceFileName: metadata.sourceFileName || metadata.title || ''
          }
        });
      } catch (embErr) {
        console.warn(`   ⚠️ Embedding failed for chunk ${i + 1}:`, embErr.message);
      }
    }

    if (chunkDocs.length > 0) {
      await Chunk.insertMany(chunkDocs);
      console.log(`✅ Stored ${chunkDocs.length} chunks with Jina embeddings in MongoDB`);
    }

    return { success: true, count: chunkDocs.length };
  } catch (error) {
    console.error('❌ Error creating index from text:', error.message);
    throw error;
  }
}

/**
 * Create index from documents
 */
async function createIndexFromDocuments(documents, userId, noteId) {
  try {
    let totalCreated = 0;
    for (const doc of documents) {
      const text = doc.text || doc.content || '';
      const meta = {
        userId,
        noteId,
        ...(doc.metadata || {})
      };
      const res = await createIndexFromText(text, meta);
      if (res && res.count) totalCreated += res.count;
    }
    return { success: true, count: totalCreated };
  } catch (error) {
    console.error('❌ Error creating index from documents:', error.message);
    throw error;
  }
}

/**
 * Query existing chunks index for grounded RAG response
 * @param {string} query - User query
 * @param {Object} filter - Filter criteria (userId, noteId)
 * @param {number} topK - Number of results to return
 * @returns {Promise<Object>} Query results with context and response
 */
async function queryIndex(query, filter = {}, topK = 5) {
  try {
    console.log(`🔍 Querying index: "${query.substring(0, 50)}..."`);
    console.log(`   Filter:`, filter);
    console.log(`   Top K: ${topK}`);

    const mongoQuery = {};
    if (filter.noteId) {
      mongoQuery.noteId = filter.noteId;
    }
    if (filter.userId) {
      mongoQuery.userId = filter.userId;
    }

    // Check if there are any chunks matching the filter in MongoDB
    const chunkCount = await Chunk.countDocuments(mongoQuery);
    if (chunkCount === 0) {
      console.log('ℹ️ No stored chunks found for filter, skipping RAG retrieval');
      return {
        response: null,
        sourceNodes: []
      };
    }

    // Generate query embedding with Jina
    const queryEmbedding = await embedText(query);
    if (!queryEmbedding || !Array.isArray(queryEmbedding)) {
      console.log('⚠️ Failed to generate query embedding, skipping RAG');
      return {
        response: null,
        sourceNodes: []
      };
    }

    // Retrieve candidate chunks
    const chunks = await Chunk.find(mongoQuery).lean();
    if (!chunks || chunks.length === 0) {
      return {
        response: null,
        sourceNodes: []
      };
    }

    const chunkItems = chunks.map(c => ({
      embedding: c.embedding,
      data: c
    }));

    // Find top similar chunks using cosine similarity
    const topChunks = findTopSimilar(queryEmbedding, chunkItems, topK, 0.25);

    if (!topChunks || topChunks.length === 0) {
      console.log('ℹ️ No chunks met similarity threshold (min 0.25)');
      return {
        response: null,
        sourceNodes: []
      };
    }

    console.log(`✅ Found ${topChunks.length} relevant chunks for RAG`);
    const context = topChunks
      .map((c, i) => `[Study Note Source ${i + 1}]:\n${c.data.text}`)
      .join('\n\n');

    const response = await generateWithContext(query, context);

    return {
      response: response,
      sourceNodes: topChunks.map(c => ({
        text: c.data.text,
        score: c.similarity,
        metadata: c.data.metadata
      })),
      metadata: { sourceCount: topChunks.length }
    };

  } catch (error) {
    console.error('❌ Error querying index:', error.message);
    throw error;
  }
}

module.exports = {
  initializeLlamaIndex,
  createIndexFromDocuments,
  createIndexFromText,
  queryIndex,
  JinaEmbedding,
  GroqLLM
};
