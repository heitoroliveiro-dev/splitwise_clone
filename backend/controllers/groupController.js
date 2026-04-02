const mongoose = require('mongoose');
const Group = require('../models/Group');
const User = require('../models/User');
const Activity = require('../models/Activity');
const Expense = require('../models/Expenses');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const isMember = (group, userId) => {
    return group.members.some((member) => member.userId.toString() === userId.toString());
};

const getActiveGroupOrNull = async (groupId) => {
    return Group.findOne({ _id: groupId, isActive: true });
};

exports.createGroup = async (req, res) => {
    const { name, description, createdBy, memberIds = [] } = req.body;

    try {
        if (!name || !createdBy) {
            return res.status(400).json({ message: 'name and createdBy are required' });
        }

        if (!isValidObjectId(createdBy)) {
            return res.status(400).json({ message: 'Invalid createdBy user id' });
        }

        const creator = await User.findById(createdBy);
        if (!creator) {
            return res.status(404).json({ message: 'Creator user not found' });
        }

        const normalizedMemberIds = [...new Set(memberIds.map((id) => String(id)))];
        const invalidMemberId = normalizedMemberIds.find((id) => !isValidObjectId(id));
        if (invalidMemberId) {
            return res.status(400).json({ message: `Invalid member id: ${invalidMemberId}` });
        }

        const members = [
            { userId: createdBy, role: 'admin' },
            ...normalizedMemberIds
                .filter((id) => id !== String(createdBy))
                .map((id) => ({ userId: id, role: 'member' })),
        ];

        const group = await Group.create({
            name,
            description,
            createdBy,
            members,
        });

        await Activity.create({
            groupId: group._id,
            actorUserId: createdBy,
            type: 'GROUP_CREATED',
            message: `${creator.name} created group '${group.name}'`,
            metadata: {
                groupId: group._id,
                membersCount: group.members.length,
            },
        });

        return res.status(201).json(group);
    } catch (error) {
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.addGroupMember = async (req, res) => {
    const { groupId } = req.params;
    const { userId, addedBy } = req.body;

    try {
        if (!isValidObjectId(groupId) || !isValidObjectId(userId) || !isValidObjectId(addedBy)) {
            return res.status(400).json({ message: 'Invalid groupId, userId or addedBy' });
        }

        const [group, memberUser, actorUser] = await Promise.all([
            getActiveGroupOrNull(groupId),
            User.findById(userId),
            User.findById(addedBy),
        ]);

        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }
        if (!memberUser || !actorUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        if (!isMember(group, addedBy)) {
            return res.status(403).json({ message: 'Only group members can add new members' });
        }

        if (isMember(group, userId)) {
            return res.status(400).json({ message: 'User is already a group member' });
        }

        group.members.push({ userId, role: 'member' });
        await group.save();

        await Activity.create({
            groupId: group._id,
            actorUserId: addedBy,
            targetUserId: userId,
            type: 'MEMBER_ADDED',
            message: `${actorUser.name} added ${memberUser.name} to group '${group.name}'`,
            metadata: {
                groupId: group._id,
                addedUserId: userId,
            },
        });

        return res.json(group);
    } catch (error) {
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.inviteGroupMemberByEmail = async (req, res) => {
    const { groupId } = req.params;
    const { email, addedBy } = req.body;

    try {
        if (!isValidObjectId(groupId) || !isValidObjectId(addedBy) || !email) {
            return res.status(400).json({ message: 'Valid groupId, addedBy and email are required' });
        }

        const normalizedEmail = String(email).trim().toLowerCase();

        const [group, actorUser, invitedUser] = await Promise.all([
            getActiveGroupOrNull(groupId),
            User.findById(addedBy),
            User.findOne({ email: normalizedEmail }),
        ]);

        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }
        if (!actorUser) {
            return res.status(404).json({ message: 'Actor user not found' });
        }
        if (!invitedUser) {
            return res.status(404).json({ message: 'No user found with this email' });
        }

        if (!isMember(group, addedBy)) {
            return res.status(403).json({ message: 'Only group members can invite users' });
        }

        if (isMember(group, invitedUser._id)) {
            return res.status(400).json({ message: 'User is already a group member' });
        }

        group.members.push({ userId: invitedUser._id, role: 'member' });
        await group.save();

        await Activity.create({
            groupId: group._id,
            actorUserId: addedBy,
            targetUserId: invitedUser._id,
            type: 'MEMBER_ADDED',
            message: `${actorUser.name} invited ${invitedUser.name} to group '${group.name}'`,
            metadata: {
                groupId: group._id,
                invitedUserId: invitedUser._id,
                invitedEmail: invitedUser.email,
            },
        });

        return res.json(group);
    } catch (error) {
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.getUserGroups = async (req, res) => {
    const { userId } = req.params;

    try {
        if (!isValidObjectId(userId)) {
            return res.status(400).json({ message: 'Invalid user id' });
        }

        const groups = await Group.find({
            isActive: true,
            'members.userId': userId,
        }).sort({ updatedAt: -1 });

        return res.json(groups);
    } catch (error) {
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.getGroupActivities = async (req, res) => {
    const { groupId } = req.params;
    const { userId, limit = 50 } = req.query;

    try {
        if (!isValidObjectId(groupId)) {
            return res.status(400).json({ message: 'Invalid group id' });
        }

        if (!userId || !isValidObjectId(userId)) {
            return res.status(400).json({ message: 'Valid userId query param is required' });
        }

        const group = await getActiveGroupOrNull(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (!isMember(group, userId)) {
            return res.status(403).json({ message: 'Only members can view group activities' });
        }

        const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);

        const activities = await Activity.find({ groupId })
            .sort({ createdAt: -1 })
            .limit(safeLimit);

        return res.json(activities);
    } catch (error) {
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.deleteGroup = async (req, res) => {
    const { groupId } = req.params;
    const { userId } = req.body;

    try {
        if (!isValidObjectId(groupId) || !isValidObjectId(userId)) {
            return res.status(400).json({ message: 'Invalid groupId or userId' });
        }

        const group = await getActiveGroupOrNull(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (!isMember(group, userId)) {
            return res.status(403).json({ message: 'Only group members can delete a group' });
        }

        if (String(group.createdBy) !== String(userId)) {
            return res.status(403).json({ message: 'Only the group creator can delete this group' });
        }

        const openExpense = await Expense.findOne({
            groupId,
            'splits.status': 'owed',
        }).select('_id');

        if (openExpense) {
            return res.status(409).json({
                message: 'You must settle all pending payments and receivements before deleting this group',
            });
        }

        group.isActive = false;
        await group.save();

        const actor = await User.findById(userId);
        await Activity.create({
            groupId: group._id,
            actorUserId: userId,
            type: 'GROUP_DELETED',
            message: `${(actor && actor.name) || 'A member'} deleted group '${group.name}'`,
            metadata: {
                groupId: group._id,
                deletedBy: userId,
            },
        });

        return res.json({ message: 'Group deleted successfully' });
    } catch (error) {
        return res.status(500).json({ message: 'Internal server error' });
    }
};