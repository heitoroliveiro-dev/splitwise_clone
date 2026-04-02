/* 
* Group.js defines the Mongoose schema and model for groups in the application. 
* Each group has a name, description, creator, members, and an active status. 
* The schema includes validation rules for the group name and description, as well as an index on member user IDs for efficient querying.
*/

const mongoose = require('mongoose');
const { getConnection } = require('../config/db');

const groupMemberSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
    },
    role: {
        type: String,
        enum: ['admin', 'member'],
        default: 'member',
    },
    joinedAt: {
        type: Date,
        default: Date.now,
    },
}, { _id: false });

const groupSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Group name is required'],
        trim: true,
        minlength: 2,
        maxlength: 80,
    },
    description: {
        type: String,
        trim: true,
        maxlength: 300,
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
    },
    members: {
        type: [groupMemberSchema],
        default: [],
    },
    isActive: {
        type: Boolean,
        default: true,
    },
}, { timestamps: true });

groupSchema.index({ 'members.userId': 1 });

const groupConnection = getConnection('group');
const Group = groupConnection.models.Group || groupConnection.model('Group', groupSchema);

module.exports = Group;