/* const mongoose = require('mongoose'); */
const User = require('../models/User');

// this controller handles user profile operations like getting, creating, and updating user profiles

// get user profile by id
exports.getUserProfile = async (req, res) => {
    const userId = req.params.id;
    try {
        const user = await User.findById(userId).select('-authId -__v');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json(user);
    } catch (error) {
        res.status(500).json({ message: 'Internal server error' });
    }
};

exports.createUserProfile = async (req, res) => {
    const { name, email, authId } = req.body;
    try {
        if (!name || !email || !authId) {
            return res.status(400).json({ message: 'All fields are required' });
        }
        // by auth
        const existingUser = await User.findOne({ authId });
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists' });
        }
        const newUser = new User({ name, email, authId });
        await newUser.save();
        res.status(201).json(newUser);
    } catch (error) {
        res.status(500).json({ message: 'Internal server error' });
    }
};

exports.updateUserProfile = async (req, res) => {
    const userId = req.params.id;
    const { name, email } = req.body;
    try {
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        if (email && email !== user.email) {
            const existingUser = await User.findOne({ email });
            if (existingUser) {
                return res.status(400).json({ message: 'Email already in use' });
            }
            user.email = email;
        }
        if (name) {
            user.name = name;
        }
        await user.save();
        res.json(user);
    } catch (error) {
        res.status(500).json({ message: 'Internal server error' });
    }
};

exports.getCurrentUser = async (req, res) => {
    try {
        if (!req.auth || !req.auth.authId) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        const user = await User.findOne({ authId: req.auth.authId }).select('-__v');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        return res.json(user);
    } catch (error) {
        return res.status(500).json({ message: 'Internal server error' });
    }
};