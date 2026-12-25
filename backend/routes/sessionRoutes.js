const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { getAllSessions, getSessionById, getSessionsByUser, createSession, validateSession, deleteSession } = require('../controllers/sessionController');

// All session routes require authentication
router.use(auth);

// GET /api/sessions - Get all sessions for the authenticated user
router.get('/', getAllSessions);

// GET /api/sessions/user/:userId - Get sessions by user ID (restricted to authenticated user)
router.get('/user/:userId', getSessionsByUser);

// POST /api/sessions - Create a new session
router.post('/', validateSession, createSession);

// GET /api/sessions/:id - Get a specific session by ID
router.get('/:id', getSessionById);

// DELETE /api/sessions/:id - Delete a specific session by ID
router.delete('/:id', deleteSession);

module.exports = router;
