/* 
* User.js defines the Mongoose schema and model for user management.
* It includes fields for name, email, and authId, along with middleware to validate input and a method to update user information.
* The model is connected to the 'user' database and is used in the user controller to manage user profiles and interactions.
*/

const mongoose = require('mongoose');
const { getConnection } = require('../config/db');

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        minlength: 2,
        maxlength: 50,
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true,
        match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    authId: {
        type: mongoose.Schema.Types.ObjectId,
        required: [true, 'Auth ID is required'],
    },
    isActive: {
        type: Boolean,
        default: true,
    },
}, { timestamps: true });

const userConnection = getConnection('user');
const User = userConnection.models.User || userConnection.model('User', userSchema);

module.exports = User;