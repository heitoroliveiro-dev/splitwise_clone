const Auth = require('../models/Auth');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const validEmail = (email) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
};

const validPassword = (password) => {
    return password.length >= 6;
};

exports.register = async (req, res) => {
    const { name, email, password } = req.body;
    
    try {
        if (!name || !email || !password) {
            return res.status(400).json({ message: 'All fields are required' });
        }
        if (!validEmail(email)) {
            return res.status(400).json({ message: 'Invalid email format' });
        }
        if (!validPassword(password)) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }

        const existingUser = await Auth.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: 'Email already in use' });
        }

        const newUser = new Auth({ name, email, password });
        await newUser.save();

        // Create corresponding user profile
        let userProfile;
        try {
            userProfile = await User.create({
                name: String(name || '').trim(),
                email,
                authId: newUser._id,
            });
        } catch (error) {
            await Auth.findByIdAndDelete(newUser._id);
            throw new Error('Error creating user profile');
        }        
        res.status(201).json({ 
            message: 'User registered successfully',
            authId: newUser._id,
            userId: userProfile._id,
            name: userProfile.name,
            email: userProfile.email,
        });
    } catch (error) {
        res.status(500).json({ 
            message: 'Internal server error' 
        });
    }
};

exports.login = async (req, res) => {
    const { email, password } = req.body;
    
    try {
        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }
        if (!validEmail(email)) {
            return res.status(400).json({ message: 'Invalid email format' });
        }

        const user = await Auth.findOne({ email });
        if (!user) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({ message: 'JWT secret is not configured' });
        }

        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1h' });

        res.json({ 
            message: 'Login successful',
            token,
            authId: user._id,
            userId: user._id,
        });
    } catch (error) {
        res.status(500).json({ message: 'Internal server error' });
    }
};

exports.logout = (req, res) => {
    res.json({ message: 'Logout successful' });
}; 