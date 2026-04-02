const express = require('express');
const router = express.Router();
const {
	getCurrentUser,
	getUserProfile,
	createUserProfile,
	updateUserProfile,
} = require('../controllers/userController');

// user profile routes
router.get('/me', getCurrentUser);
router.get('/:id', getUserProfile);
router.post('/', createUserProfile);
router.put('/:id', updateUserProfile);

module.exports = router;
