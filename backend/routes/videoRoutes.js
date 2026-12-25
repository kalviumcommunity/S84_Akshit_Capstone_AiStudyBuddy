const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { getAllVideos, getVideoById, getVideosByUser, createVideo, validateVideo, deleteVideo, getLatestVideo, getYoutubeTranscript } = require('../controllers/videoController');
const { updateVideo, validateVideoUpdate } = require('../controllers/putController');

// All video routes require authentication
router.use(auth);

// GET /api/videos - Get all videos for authenticated user
router.get('/', getAllVideos);

// GET /api/videos/user/:userId - Get videos by user ID (restricted to authenticated user)
router.get('/user/:userId', getVideosByUser);

// GET /api/videos/latest - Get the latest video for authenticated user
router.get('/latest', getLatestVideo);

// GET /api/videos/:id - Get a specific video by ID
router.get('/:id', getVideoById);

// POST /api/videos - Create a new video
router.post('/', validateVideo, createVideo);

// POST /api/videos/transcript - Get YouTube transcript
router.post('/transcript', getYoutubeTranscript);

// PUT /api/videos/:id - Update a video
router.put('/:id', validateVideoUpdate, updateVideo);

// DELETE /api/videos/:id - Delete a video
router.delete('/:id', deleteVideo);

module.exports = router; 