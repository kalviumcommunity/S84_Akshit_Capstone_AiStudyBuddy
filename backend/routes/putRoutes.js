const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { 
  validateNoteUpdate, 
  validateSessionUpdate, 
  validateVideoUpdate, 
  updateNote, 
  updateSession, 
  updateVideo 
} = require('../controllers/putController');

// All PUT update routes require authentication
router.use(auth);

router.put('/notes/:id', validateNoteUpdate, updateNote);
router.put('/sessions/:id', validateSessionUpdate, updateSession);
router.put('/videos/:id', validateVideoUpdate, updateVideo);

module.exports = router; 