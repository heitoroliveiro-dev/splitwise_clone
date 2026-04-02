/* 
* Activity.js defines the Mongoose schema and model for activities in the application. 
* Each activity is associated with a group and contains details about the actor, target, type of activity, and a message describing the activity. 
* The schema includes validation rules and indexes for efficient querying.
*/

const mongoose = require('mongoose');
const { getConnection } = require('../config/db');

const activitySchema = new mongoose.Schema({
    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true,
    },
    actorUserId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true,
    },
    targetUserId: {
        type: mongoose.Schema.Types.ObjectId,
        index: true,
    },
    type: {
        type: String,
        enum: [
            'GROUP_CREATED',
            'MEMBER_ADDED',
            'EXPENSE_CREATED',
            'PAYMENT_SETTLED',
            'GROUP_DELETED',
        ],
        required: true,
    },
    message: {
        type: String,
        required: true,
        trim: true,
        maxlength: 300,
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
    },
}, { timestamps: true });

activitySchema.index({ groupId: 1, createdAt: -1 });

const groupConnection = getConnection('group');
const Activity = groupConnection.models.Activity || groupConnection.model('Activity', activitySchema);

module.exports = Activity;