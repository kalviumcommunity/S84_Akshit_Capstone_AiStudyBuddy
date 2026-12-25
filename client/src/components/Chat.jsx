import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { marked } from 'marked';
import api from '../api/api';
import LoadingDots from './LoadingDots';
import { useAuth } from '../context/AuthContext';
import './Chat.css';

// Configure marked for GitHub Flavored Markdown and line breaks
marked.setOptions({
  gfm: true,
  breaks: true
});

const DEFAULT_WELCOME_MESSAGE = { 
  role: 'assistant', 
  content: 'Welcome to AI Study Buddy! 🎓\n\nI can help you with:\n* Analyzing documents and lecture notes you upload\n* Summarizing YouTube videos & lectures\n* Getting YouTube transcripts or lyrics (add "transcript only" or "lyrics only" after URL)\n* Answering questions grounded in your study materials\n* Interactive quizzes, flashcard prep, and academic assistance\n\nType a question, paste a YouTube link, or upload files to get started!' 
};

function Chat() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const userId = user?._id || 'guest';
  const storageKey = `studybuddy_chat_${userId}`;
  const ragKey = `studybuddy_rag_${userId}`;
  const notesKey = `studybuddy_notes_${userId}`;

  // Restore messages from sessionStorage so navigating to /quiz and back retains active chat
  const [messages, setMessages] = useState(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not restore chat session:', e);
    }
    return [DEFAULT_WELCOME_MESSAGE];
  });

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showUploadMenu, setShowUploadMenu] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  // RAG-related state (persisted across /quiz navigation)
  const [currentNoteId, setCurrentNoteId] = useState(() => {
    try {
      return sessionStorage.getItem(ragKey) || null;
    } catch {
      return null;
    }
  });

  const [uploadedNotes, setUploadedNotes] = useState(() => {
    try {
      const saved = sessionStorage.getItem(notesKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  
  // Feedback & Interactive States
  const [feedbackSubmitted, setFeedbackSubmitted] = useState({});
  const [speakingIndex, setSpeakingIndex] = useState(null);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [showCompanion, setShowCompanion] = useState(true);
  const [showYoutubeModal, setShowYoutubeModal] = useState(false);
  const [youtubeUrlInput, setYoutubeUrlInput] = useState('');
  const [youtubeAction, setYoutubeAction] = useState('summary');
  const [youtubeError, setYoutubeError] = useState('');
  
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const menuRef = useRef(null);
  const youtubeInputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Persist messages to sessionStorage so navigating to /quiz and back retains exact conversation
  useEffect(() => {
    try {
      if (messages && messages.length > 0) {
        sessionStorage.setItem(storageKey, JSON.stringify(messages));
      }
    } catch (e) {
      console.warn('Could not save chat session:', e);
    }
  }, [messages, storageKey]);

  // Persist RAG note id
  useEffect(() => {
    try {
      if (currentNoteId) {
        sessionStorage.setItem(ragKey, currentNoteId);
      } else {
        sessionStorage.removeItem(ragKey);
      }
    } catch (e) {
      console.warn('Could not save RAG state:', e);
    }
  }, [currentNoteId, ragKey]);

  // Persist uploaded notes
  useEffect(() => {
    try {
      sessionStorage.setItem(notesKey, JSON.stringify(uploadedNotes));
    } catch (e) {
      console.warn('Could not save uploaded notes state:', e);
    }
  }, [uploadedNotes, notesKey]);

  // Receive quiz results when returning from /quiz
  useEffect(() => {
    if (location.state?.quizResult) {
      const { topic, correct, total, percentage } = location.state.quizResult;
      
      const quizSummaryMsg = {
        role: 'assistant',
        content: `🎯 **Quiz Completed: ${topic}**\n\n* **Score:** ${correct} / ${total} (${percentage}%)\n* **Mastery Tier:** ${percentage === 100 ? '🌟 Perfect Score!' : percentage >= 80 ? '🏆 Mastery Level' : percentage >= 60 ? '👍 Solid Foundation' : '📖 Active Review Recommended'}\n\nI'm ready to continue our study session on **${topic}** or any other material you'd like to explore next!`,
        isQuizSummary: true
      };

      setMessages(prev => {
        const lastMsg = prev[prev.length - 1];
        if (lastMsg?.isQuizSummary && lastMsg?.content?.includes(topic)) {
          return prev;
        }
        return [...prev, quizSummaryMsg];
      });

      // Clear the quizResult from location.state so refresh doesn't re-trigger
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  // Clean up speech synthesis if component unmounts
  useEffect(() => {
    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowUploadMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Send a message (used by form submit and quick prompt chips)
  const sendMessage = async (userMessage) => {
    if (!userMessage || !userMessage.trim() || loading || uploading) return;

    const cleanMessage = userMessage.trim();
    const youtubeRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
    const isYouTubeUrl = youtubeRegex.test(cleanMessage);

    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: cleanMessage }]);
    setLoading(true);
    setError('');

    try {
      if (isYouTubeUrl) {
        let action = 'summary';
        const lowerMessage = cleanMessage.toLowerCase();
        
        if (lowerMessage.includes('transcript only') || lowerMessage.includes('get transcript')) {
          action = 'transcript';
        } else if (lowerMessage.includes('lyrics only') || lowerMessage.includes('get lyrics')) {
          action = 'lyrics';
        }

        const transcriptResponse = await api.post('/api/videos/transcript', { 
          youtubeUrl: cleanMessage,
          action: action,
          userId: user._id
        });

        let responseContent = '';
        let isAnalysis = false;

        if (action === 'transcript') {
          responseContent = `### 📝 Video Transcript\n\n${transcriptResponse.data.transcript}`;
        } else if (action === 'lyrics') {
          responseContent = `### 🎵 Video Lyrics\n\n${transcriptResponse.data.transcript}`;
        } else {
          responseContent = transcriptResponse.data.summary;
          isAnalysis = true;
          
          if (transcriptResponse.data.noteId) {
            setCurrentNoteId(transcriptResponse.data.noteId);
          }
        }

        setMessages(prev => [...prev, { 
          role: 'assistant', 
          content: responseContent,
          isAnalysis: isAnalysis,
          fileType: 'video/youtube',
          fileName: 'YouTube Video',
          ragEnabled: transcriptResponse.data.ragEnabled || false
        }]);

        if (action === 'summary') {
          await api.post('/api/videos', { 
            user: user._id,
            youtubeUrl: cleanMessage,
            title: 'YouTube Video',
            thumbnailUrl: `https://img.youtube.com/vi/${cleanMessage.match(youtubeRegex)[1]}/default.jpg`,
            channelTitle: 'Unknown Channel',
            duration: '0:00',
            summary: transcriptResponse.data.summary,
            tags: []
          });
        }
      } else {
        const conversationHistory = messages
          .filter(msg => !msg.isFile && !msg.isAnalysis && msg.content)
          .slice(1)
          .map(msg => ({
            role: msg.role === 'user' ? 'user' : 'assistant',
            content: msg.content
          }));

        const endpoint = '/api/chat/context';
        const payload = {
          message: cleanMessage,
          userId: user._id,
          noteId: currentNoteId || null,
          history: conversationHistory
        };
        
        const response = await api.post(endpoint, payload);
        
        if (response.data && response.data.message) {
          setMessages(prev => [...prev, { 
            role: 'assistant', 
            content: response.data.message,
            usedRAG: response.data.usedRAG || false
          }]);
        } else {
          throw new Error('Invalid response from server');
        }
      }
    } catch (err) {
      console.error('Chat error:', err);
      let errorMessage = 'Failed to send message. Please try again.';
      
      if (err.message === 'Authentication required') {
        errorMessage = 'Please log in to use the chat feature';
      } else if (err.response?.status === 503) {
        errorMessage = err.response.data.message || 'Service temporarily unavailable';
        if (err.response.data.details) {
          errorMessage += '\n\n' + err.response.data.details;
        }
      } else if (err.response?.status === 404 && err.response?.data?.message?.includes('transcript')) {
        errorMessage = 'Could not find a transcript for this video. The video might not have captions enabled.';
      } else if (err.message?.includes('Connection error') || err.response?.data?.message?.includes('Connection error')) {
        errorMessage = 'Connection temporarily interrupted. Re-sending your message will automatically route through backup AI channels.';
      } else {
        errorMessage = err.response?.data?.message || err.message || errorMessage;
      }
      
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: `Sorry, I encountered an error: ${errorMessage}` 
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleQuickPrompt = (promptText) => {
    sendMessage(promptText);
  };

  const handleFileUpload = async (file) => {
    if (!file || !user) {
      setError('Please select a file to upload');
      return;
    }

    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: `❌ File too large: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)\n\nThe maximum file size is 5MB. Please upload a smaller file.` 
      }]);
      return;
    }

    setUploading(true);
    setShowUploadMenu(false);
    setError('');

    setMessages(prev => [...prev, { 
      role: 'user', 
      content: `📎 Uploaded file: ${file.name}`,
      isFile: true,
      fileName: file.name,
      fileSize: (file.size / 1024 / 1024).toFixed(2) + ' MB'
    }]);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('user', user._id);

    try {
      const response = await api.post('/api/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      const fileInfo = response.data.file;
      
      if (fileInfo.ragEnabled && fileInfo.noteId) {
        setCurrentNoteId(fileInfo.noteId);
      }

      setUploadedNotes(prev => [...prev, {
        id: fileInfo.noteId || Date.now(),
        fileName: fileInfo.originalName,
        ragEnabled: fileInfo.ragEnabled || false
      }]);

      let analysisContent = '';
      if (fileInfo.summary) {
        analysisContent = fileInfo.summary;
      } else if (fileInfo.hasText) {
        analysisContent = `### 📄 Document Processed Successfully\n\nI've extracted the contents of **${file.name}** and indexed them for smart retrieval.\n\nAsk me any questions about this document or click the quick action chips below!`;
      } else {
        analysisContent = `I've uploaded **${file.name}**. You can now ask questions about it!`;
      }

      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: analysisContent,
        isAnalysis: true,
        fileType: file.type,
        fileName: file.name,
        ragEnabled: fileInfo.ragEnabled || false
      }]);

    } catch (err) {
      console.error('Upload error:', err);
      let errorMessage = 'Failed to upload file. Please try again.';
      
      if (err.response?.status === 413) {
        errorMessage = 'File too large. Please upload a smaller file.';
      } else if (err.response?.status === 400) {
        errorMessage = err.response.data.message || 'Invalid file format. Supported formats: PDF, TXT, DOC, DOCX, JPG, PNG.';
      } else if (err.response?.data?.message) {
        errorMessage = err.response.data.message;
      }
      
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: `❌ Upload failed: ${errorMessage}` 
      }]);
    } finally {
      setUploading(false);
    }
  };

  const handleCopy = (text, index) => {
    const cleanText = text.replace(/[*#`_]/g, '');
    navigator.clipboard.writeText(cleanText);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleSpeak = (text, index) => {
    if (!window.speechSynthesis) return;

    if (speakingIndex === index) {
      window.speechSynthesis.cancel();
      setSpeakingIndex(null);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = text
      .replace(/###|##|#/g, '')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/[*`_]/g, '')
      .replace(/•/g, '');

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onend = () => setSpeakingIndex(null);
    utterance.onerror = () => setSpeakingIndex(null);

    setSpeakingIndex(index);
    window.speechSynthesis.speak(utterance);
  };

  const handleFeedback = async (messageIndex, rating) => {
    const message = messages[messageIndex];
    const previousUserMessage = messages[messageIndex - 1];
    
    if (!message || !previousUserMessage || message.role !== 'assistant') {
      return;
    }

    try {
      await api.post('/api/feedback', {
        userId: user._id,
        noteId: currentNoteId,
        query: previousUserMessage.content,
        response: message.content,
        rating: rating,
        usedRAG: message.usedRAG || false
      });

      setFeedbackSubmitted(prev => ({
        ...prev,
        [messageIndex]: rating
      }));
    } catch (error) {
      console.error('Failed to submit feedback:', error);
    }
  };

  // Full Markdown Formatter using marked
  const formatMessage = (content) => {
    if (!content) return '';
    try {
      // Normalize headings that might be missing a space: e.g. "###Title" -> "### Title"
      const normalized = content.replace(/^(#{1,6})([^\s#])/gm, '$1 $2');
      return marked.parse(normalized);
    } catch (err) {
      console.error('Markdown parse error:', err);
      return content;
    }
  };

  const getFileIcon = (fileName) => {
    if (!fileName) return '📎';
    const extension = fileName.split('.').pop().toLowerCase();
    switch (extension) {
      case 'pdf': return '📄';
      case 'jpg':
      case 'jpeg':
      case 'png': return '🖼️';
      case 'txt': return '📝';
      case 'doc':
      case 'docx': return '📋';
      default: return '📎';
    }
  };

  // Extract key concept tags from the latest assistant message
  const lastAssistantMessage = useMemo(() => {
    return [...messages].reverse().find(m => m.role === 'assistant' && m.content);
  }, [messages]);

  const keyConcepts = useMemo(() => {
    if (!lastAssistantMessage) return ['MCP Architecture', 'API Integration', 'Knowledge RAG', 'Study Summary'];
    const text = lastAssistantMessage.content;
    const boldMatches = text.match(/\*\*(.*?)\*\*/g) || [];
    const concepts = boldMatches
      .map(m => m.replace(/\*\*/g, '').replace(/:$/, '').trim())
      .filter(m => m.length > 2 && m.length < 32 && !m.toLowerCase().includes('http') && !m.includes('<'))
      .slice(0, 6);
    return concepts.length > 0 ? Array.from(new Set(concepts)) : ['Key Concepts', 'Core Workflow', 'Study Summary', 'Definitions'];
  }, [lastAssistantMessage]);

  // Determine active topic for Study Companion Card
  const activeSubject = useMemo(() => {
    const analysisMsg = [...messages].reverse().find(m => m.isAnalysis || m.fileType);
    if (analysisMsg) {
      return {
        title: analysisMsg.fileName || (analysisMsg.fileType === 'video/youtube' ? 'YouTube Video Analysis' : 'Study Document'),
        type: analysisMsg.fileType === 'video/youtube' ? 'YouTube Lecture' : 'Uploaded File',
        rag: analysisMsg.ragEnabled || !!currentNoteId
      };
    }
    return {
      title: 'Interactive Study Session',
      type: 'Discussion',
      rag: !!currentNoteId
    };
  }, [messages, currentNoteId]);

  return (
    <div className={`chat-container ${showCompanion ? 'with-companion' : 'full-width'}`}>
      {/* Primary Chat & Study Viewport */}
      <div className="chat-content">
        <div className="chat-messages">
          <div className="chat-header">
            <div className="chat-header-badge">🎓 AI Study Workspace</div>
            <h2 className="chat-title">
              <span className="chat-icon">💬</span>
              <span className="chat-title-text">AI Assistant</span>
            </h2>
            <p className="chat-subtitle">
              Ask questions, upload lecture materials, or paste YouTube lectures for smart grounded study
            </p>
          </div>
          
          {messages.map((message, index) => (
            <div key={index} className={`message ${message.role}`}>
              <div className="message-content">
                {message.isFile ? (
                  <div className="file-message">
                    <div className="file-info">
                      <span className="file-icon">{getFileIcon(message.fileName)}</span>
                      <div className="file-details">
                        <span className="file-name">{message.fileName}</span>
                        <span className="file-size">{message.fileSize}</span>
                      </div>
                    </div>
                  </div>
                ) : message.isAnalysis ? (
                  <div className="analysis-message">
                    <div className="analysis-header">
                      <span className="analysis-icon">
                        {message.fileType === 'video/youtube' ? '📺' : '🤖'}
                      </span>
                      <span className="analysis-title">
                        {message.fileType === 'video/youtube' ? 'YouTube Analysis Complete' : 'AI Analysis Complete'}
                      </span>
                      {message.ragEnabled && (
                        <span className="rag-badge" title="RAG processing enabled for this file">
                          🎯 RAG Grounded
                        </span>
                      )}
                    </div>
                    <div 
                      className="analysis-content"
                      dangerouslySetInnerHTML={{ __html: formatMessage(message.content) }}
                    />
                  </div>
                ) : (
                  <div className="regular-message-wrapper">
                    {message.usedRAG && (
                      <div className="message-meta">
                        <span className="rag-badge" title="Answer generated from your uploaded notes">
                          🎯 Grounded in Notes
                        </span>
                      </div>
                    )}
                    <div 
                      className="regular-message"
                      dangerouslySetInnerHTML={{ __html: formatMessage(message.content) }}
                    />
                  </div>
                )}

                {/* Interactive Action Chips for Assistant Responses */}
                {message.role === 'assistant' && (
                  <div className="message-action-chips">
                    <button 
                      type="button"
                      className="action-chip" 
                      onClick={() => handleQuickPrompt("Can you summarize the above in 3 concise bullet points for quick exam revision?")}
                      title="Summarize in bullets"
                      disabled={loading || uploading}
                    >
                      ⚡ 3-Bullet Summary
                    </button>
                    <button 
                      type="button"
                      className="action-chip" 
                      onClick={() => navigate('/quiz', { state: { topic: activeSubject.title, context: message.content } })}
                      title="Open Interactive Quiz Page"
                      disabled={loading || uploading}
                    >
                      🧠 Quiz Me
                    </button>
                    <button 
                      type="button"
                      className="action-chip" 
                      onClick={() => navigate('/flashcards', { state: { topic: activeSubject.title, context: message.content } })}
                      title="Open Virtual Flashcards Page"
                      disabled={loading || uploading}
                    >
                      🗂️ Flashcards
                    </button>
                    <button 
                      type="button"
                      className="action-chip" 
                      onClick={() => handleQuickPrompt("Can you explain the key concepts above in simpler terms using an intuitive everyday analogy?")}
                      title="Explain Simpler"
                      disabled={loading || uploading}
                    >
                      💡 Simplify
                    </button>
                    <button 
                      type="button"
                      className="action-chip" 
                      onClick={() => handleCopy(message.content, index)}
                      title="Copy text"
                    >
                      {copiedIndex === index ? '✓ Copied' : '📋 Copy'}
                    </button>
                    <button 
                      type="button"
                      className={`action-chip ${speakingIndex === index ? 'active-speaking' : ''}`}
                      onClick={() => handleSpeak(message.content, index)}
                      title={speakingIndex === index ? 'Stop speaking' : 'Read aloud'}
                    >
                      {speakingIndex === index ? '⏹ Stop' : '🔊 Listen'}
                    </button>

                    {message.usedRAG && (
                      <div className="feedback-buttons-inline">
                        <button
                          className={`feedback-btn ${feedbackSubmitted[index] === 'positive' ? 'active' : ''}`}
                          onClick={() => handleFeedback(index, 'positive')}
                          disabled={feedbackSubmitted[index]}
                          title="Helpful answer"
                        >
                          👍
                        </button>
                        <button
                          className={`feedback-btn ${feedbackSubmitted[index] === 'negative' ? 'active' : ''}`}
                          onClick={() => handleFeedback(index, 'negative')}
                          disabled={feedbackSubmitted[index]}
                          title="Not helpful"
                        >
                          👎
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
          
          {(loading || uploading) && (
            <div className="message assistant">
              <div className="message-content">
                <LoadingDots 
                  text={uploading ? "Processing your study document..." : currentNoteId ? "Searching indexed study materials with RAG..." : "AI Study Buddy is thinking..."} 
                  size="small" 
                />
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
        
        {error && (
          <div className="chat-error">
            <span className="error-icon">⚠️</span>
            {error}
          </div>
        )}
        
        {/* Floating Input Bar */}
        <form onSubmit={handleSubmit} className="chat-input-container">
          <div className="input-wrapper">
            <div className="upload-section" ref={menuRef}>
              <button
                type="button"
                className={`upload-toggle ${showUploadMenu ? 'active' : ''}`}
                onClick={() => setShowUploadMenu(!showUploadMenu)}
                disabled={loading || uploading}
                title="Add Study Content"
              >
                <span className="plus-icon">+</span>
              </button>
              
              {showUploadMenu && (
                <div className="upload-menu">
                  <button 
                    type="button"
                    className="upload-option"
                    onClick={() => {
                      fileInputRef.current?.click();
                      setShowUploadMenu(false);
                    }}
                  >
                    <span className="option-icon">📄</span>
                    <span className="option-text">Upload Document (PDF, TXT, DOCX)</span>
                  </button>
                  <button 
                    type="button"
                    className="upload-option"
                    onClick={() => {
                      setShowUploadMenu(false);
                      setYoutubeUrlInput('');
                      setYoutubeAction('summary');
                      setYoutubeError('');
                      setShowYoutubeModal(true);
                      setTimeout(() => youtubeInputRef.current?.focus(), 50);
                    }}
                  >
                    <span className="option-icon">📺</span>
                    <span className="option-text">Analyze YouTube Video</span>
                  </button>
                </div>
              )}
            </div>
            
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => {
                const file = e.target.files[0];
                if (file) handleFileUpload(file);
                e.target.value = '';
              }}
              style={{ display: 'none' }}
              accept=".pdf,.txt,.doc,.docx,.jpg,.jpeg,.png"
            />
            
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="Ask anything, request a quiz, or paste a YouTube URL..."
              className="chat-input"
              rows="1"
              disabled={loading || uploading}
            />
            
            <button 
              type="submit" 
              className="send-button"
              disabled={!input.trim() || loading || uploading}
              title="Send message"
            >
              {loading ? (
                <div className="button-spinner"></div>
              ) : (
                <span className="send-icon">➤</span>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Desktop Study Companion Dock (Fills laptop screen space efficiently) */}
      <aside className={`study-companion-dock ${showCompanion ? 'open' : 'closed'}`}>
        <div className="companion-header">
          <div className="companion-title">
            <span className="companion-icon">⚡</span>
            <span>Study Companion</span>
          </div>
          <button 
            type="button"
            className="companion-toggle-btn"
            onClick={() => setShowCompanion(!showCompanion)}
            title="Collapse Study Tools"
          >
            ✕
          </button>
        </div>

        <div className="companion-body">
          {/* Active Context Card */}
          <div className="companion-card context-card">
            <div className="context-card-top">
              <span className="context-indicator active"></span>
              <span className="context-label">ACTIVE STUDY TOPIC</span>
              {activeSubject.rag && (
                <span className="context-rag-pill">🎯 RAG Active</span>
              )}
            </div>
            <h4 className="context-title">{activeSubject.title}</h4>
            <div className="context-meta">
              <span>{messages.filter(m => m.role === 'user').length} queries</span>
              <span>•</span>
              <span>{activeSubject.type}</span>
            </div>
          </div>

          {/* Quick Study Boosters */}
          <div className="companion-section">
            <h5 className="section-label">INTERACTIVE STUDY TOOLS</h5>
            <div className="booster-buttons">
              <button 
                type="button"
                className="booster-btn"
                onClick={() => navigate('/quiz', { state: { topic: activeSubject.title, context: messages.map(m => m.content).slice(-3).join('\n') } })}
                disabled={loading || uploading}
              >
                <span className="booster-icon">🧠</span>
                <div className="booster-text">
                  <span className="booster-name">Quiz Me</span>
                  <span className="booster-desc">Interactive recall practice</span>
                </div>
              </button>

              <button 
                type="button"
                className="booster-btn"
                onClick={() => handleQuickPrompt("Give me a concise 3-bullet point executive summary of the core points.")}
                disabled={loading || uploading}
              >
                <span className="booster-icon">⚡</span>
                <div className="booster-text">
                  <span className="booster-name">3-Bullet Summary</span>
                  <span className="booster-desc">Quick revision for exams</span>
                </div>
              </button>

              <button 
                type="button"
                className="booster-btn"
                onClick={() => handleQuickPrompt("Explain the concepts we discussed like I am 5 years old (ELI5) using simple everyday analogies.")}
                disabled={loading || uploading}
              >
                <span className="booster-icon">💡</span>
                <div className="booster-text">
                  <span className="booster-name">ELI5 Mode</span>
                  <span className="booster-desc">Break down complex jargon</span>
                </div>
              </button>

              <button 
                type="button"
                className="booster-btn"
                onClick={() => navigate('/flashcards', { state: { topic: activeSubject.title, context: messages.map(m => m.content).slice(-3).join('\n') } })}
                disabled={loading || uploading}
              >
                <span className="booster-icon">🗂️</span>
                <div className="booster-text">
                  <span className="booster-name">Virtual Flashcards</span>
                  <span className="booster-desc">Flip cards &amp; random test mode</span>
                </div>
              </button>
            </div>
          </div>

          {/* Key Concept Chips */}
          {keyConcepts.length > 0 && (
            <div className="companion-section">
              <h5 className="section-label">KEY CONCEPTS DETECTED</h5>
              <div className="concept-chips">
                {keyConcepts.map((concept, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="concept-chip"
                    onClick={() => handleQuickPrompt(`Can you explain more about "${concept}" with a practical code or real-world example?`)}
                    disabled={loading || uploading}
                    title={`Explore ${concept}`}
                  >
                    #{concept}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Session Reset */}
          <div className="companion-footer">
            <button
              type="button"
              className="companion-action-btn"
              onClick={() => {
                if (window.confirm("Start a fresh study session?")) {
                  setMessages([{ role: 'assistant', content: 'Ready for your next topic! Ask any question, paste a YouTube link, or upload notes.' }]);
                  setCurrentNoteId(null);
                }
              }}
            >
              🔄 Fresh Session
            </button>
          </div>
        </div>
      </aside>

      {/* Floating Toggle Button when Companion is Collapsed */}
      {!showCompanion && (
        <button
          type="button"
          className="floating-companion-toggle"
          onClick={() => setShowCompanion(true)}
          title="Open Study Companion"
        >
          ⚡ Study Tools
        </button>
      )}

      {/* In-App YouTube Video Analysis Modal */}
      {showYoutubeModal && (
        <div
          className="yt-modal-backdrop"
          onClick={() => setShowYoutubeModal(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setShowYoutubeModal(false);
          }}
        >
          <div
            className="yt-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="yt-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="yt-modal-header">
              <div className="yt-modal-title-group">
                <span className="yt-modal-icon">📺</span>
                <div>
                  <h3 id="yt-modal-title">Analyze YouTube Lecture</h3>
                  <p>Paste a YouTube link to summarize, index for Q&amp;A, or extract its transcript.</p>
                </div>
              </div>
              <button
                type="button"
                className="yt-modal-close"
                onClick={() => setShowYoutubeModal(false)}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <form
              className="yt-modal-form"
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = youtubeUrlInput.trim();
                const ytRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
                if (!ytRegex.test(trimmed)) {
                  setYoutubeError('Please enter a valid YouTube URL (e.g. youtube.com/watch?v=... or youtu.be/...).');
                  return;
                }
                const payload =
                  youtubeAction === 'summary'
                    ? trimmed
                    : `${trimmed} ${youtubeAction} only`;
                setShowYoutubeModal(false);
                sendMessage(payload);
              }}
            >
              <label className="yt-modal-label" htmlFor="yt-url-input">
                YouTube URL
              </label>
              <input
                id="yt-url-input"
                ref={youtubeInputRef}
                type="url"
                className="yt-modal-input"
                placeholder="https://www.youtube.com/watch?v=..."
                value={youtubeUrlInput}
                onChange={(e) => {
                  setYoutubeUrlInput(e.target.value);
                  if (youtubeError) setYoutubeError('');
                }}
                required
              />
              {youtubeError && <div className="yt-modal-error">{youtubeError}</div>}

              <div className="yt-modal-mode-group">
                <span className="yt-modal-label">Output Mode</span>
                <div className="yt-mode-pills">
                  {[
                    { id: 'summary', label: 'AI Summary + RAG' },
                    { id: 'transcript', label: 'Transcript Only' },
                    { id: 'lyrics', label: 'Lyrics Only' }
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      className={`yt-mode-pill ${youtubeAction === mode.id ? 'active' : ''}`}
                      onClick={() => setYoutubeAction(mode.id)}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="yt-modal-actions">
                <button
                  type="button"
                  className="yt-btn-cancel"
                  onClick={() => setShowYoutubeModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="yt-btn-submit">
                  Analyze Video
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Chat;