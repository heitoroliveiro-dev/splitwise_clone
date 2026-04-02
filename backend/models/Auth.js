/* 
* Auth.js defines the Mongoose schema and model for user authentication.
* It includes fields for username, email, and password, along with pre-save middleware to 
* hash passwords and a method to compare passwords during login.
* The model is connected to the 'auth' database and is used in the authentication controller 
* to manage user registration and login.
*/


const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { getConnection } = require('../config/db');

const authSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
}, { timestamps: true });

// Hash password before saving
authSchema.pre('save', async function () {
    if (!this.isModified('password')) {
        return;
    }

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

/* Method to compare passwords */
authSchema.methods.comparePassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

const authConnection = getConnection('auth');
const Auth = authConnection.models.Auth || authConnection.model('Auth', authSchema);

module.exports = Auth;