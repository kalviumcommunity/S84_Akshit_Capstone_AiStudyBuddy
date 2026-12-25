const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
// Switch to LlamaIndex controller
const { getAllNotes, getNoteById, getNotesByUser, createNote, validateNote, deleteNote } = require('../controllers/noteControllerLlamaIndex');

// All note routes require authentication
router.use(auth);

// GET /api/notes - Get all notes for the authenticated user
router.get('/', getAllNotes);

// GET /api/notes/user/:userId - Get notes by user ID (restricted to authenticated user)
router.get('/user/:userId', getNotesByUser);

// POST /api/notes - Create a new note (with LlamaIndex processing)
router.post('/', validateNote, createNote);

// GET /api/notes/:id - Get a specific note by ID (scoped to owner)
router.get('/:id', getNoteById);

// DELETE /api/notes/:id - Delete a specific note by ID (scoped to owner)
router.delete('/:id', deleteNote);

module.exports = router; 