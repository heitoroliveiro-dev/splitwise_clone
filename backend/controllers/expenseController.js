/*
* expenseController.js contains the logic for handling expense-related operations in the application.
* It includes functions to create a new expense, retrieve expenses for a specific group, and settle an expense share.
* Each function validates the input data, checks permissions, interacts with the database models, and returns appropriate responses.
*/

const mongoose = require('mongoose');
const Expense = require('../models/Expenses');
const Group = require('../models/Group');
const User = require('../models/User');
const Activity = require('../models/Activity');
const splitService = require('../services/splitService');
const balanceService = require('../services/balanceService');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const isGroupMember = (group, userId) => {
    return group.members.some((member) => member.userId.toString() === userId.toString());
};

const getActiveGroupOrNull = async (groupId) => {
    return Group.findOne({ _id: groupId, isActive: true });
};

exports.createExpense = async (req, res) => {
    const { groupId, description, amount, currency, paidBy, createdBy, splitType, splitsData } = req.body;

    try {
        if (!groupId || !description || !amount || !paidBy || !createdBy || !splitType || !Array.isArray(splitsData)) {
            return res.status(400).json({
                message: 'groupId, description, amount, paidBy, createdBy, splitType and splitsData are required',
            });
        }

        if (!splitService.isSupportedSplitType(splitType)) {
            return res.status(400).json({
                message: `Invalid splitType. Supported: ${Object.values(splitService.SPLIT_TYPES).join(', ')}`,
            });
        }

        const idsToCheck = [groupId, paidBy, createdBy, ...splitsData.map((split) => split.userId)];
        const invalidId = idsToCheck.find((id) => !isValidObjectId(id));
        if (invalidId) {
            return res.status(400).json({ message: `Invalid id: ${invalidId}` });
        }

        const [group, payerUser] = await Promise.all([
            getActiveGroupOrNull(groupId),
            User.findById(paidBy),
        ]);

        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }
        if (!payerUser) {
            return res.status(404).json({ message: 'Payer user not found' });
        }

        if (!isGroupMember(group, paidBy) || !isGroupMember(group, createdBy)) {
            return res.status(403).json({ message: 'paidBy and createdBy must be members of this group' });
        }

        for (const split of splitsData) {
            if (!split.userId) {
                return res.status(400).json({ message: 'Each split must contain userId' });
            }
            if (!isGroupMember(group, split.userId)) {
                return res.status(400).json({ message: `User ${split.userId} is not a group member` });
            }
        }

        const normalizedAmount = Number(amount);
        let calculatedSplits;

        try {
            calculatedSplits = splitService.calculateSplits(splitType, normalizedAmount, splitsData);
        } catch (error) {
            return res.status(400).json({ message: error.message });
        }

        const expense = await Expense.create({
            groupId,
            description,
            amount: normalizedAmount,
            currency: currency || 'USD',
            paidBy,
            createdBy,
            splitType,
            splits: calculatedSplits.map((split) => ({
                userId: split.userId,
                amount: Number(split.amount),
                status: split.userId === paidBy ? 'settled' : 'owed',
                settledAt: split.userId === paidBy ? new Date() : undefined,
            })),
        });

        await Activity.create({
            groupId,
            actorUserId: createdBy,
            type: 'EXPENSE_CREATED',
            message: `${payerUser.name} added expense '${description}' (${normalizedAmount} ${currency || 'USD'})`,
            metadata: {
                expenseId: expense._id,
                amount: normalizedAmount,
                currency: currency || 'USD',
                splitType,
            },
        });

        return res.status(201).json(expense);
    } catch (error) {
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.getGroupExpenses = async (req, res) => {
    const { groupId } = req.params;
    const { userId } = req.query;

    try {
        if (!isValidObjectId(groupId) || !isValidObjectId(userId)) {
            return res.status(400).json({ message: 'Invalid groupId or userId' });
        }

        const group = await getActiveGroupOrNull(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (!isGroupMember(group, userId)) {
            return res.status(403).json({ message: 'Only group members can list expenses' });
        }

        const expenses = await Expense.find({ groupId }).sort({ createdAt: -1 });
        return res.json(expenses);
    } catch (error) {
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.settleExpenseShare = async (req, res) => {
    const { expenseId } = req.params;
    const { userId, settledBy } = req.body;

    try {
        if (!isValidObjectId(expenseId) || !isValidObjectId(userId) || !isValidObjectId(settledBy)) {
            return res.status(400).json({ message: 'Invalid expenseId, userId or settledBy' });
        }

        const expense = await Expense.findById(expenseId);
        if (!expense) {
            return res.status(404).json({ message: 'Expense not found' });
        }

        const group = await getActiveGroupOrNull(expense.groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found for this expense' });
        }

        if (!isGroupMember(group, userId) || !isGroupMember(group, settledBy)) {
            return res.status(403).json({ message: 'Only group members can settle expenses' });
        }

        const splitIndex = expense.splits.findIndex((split) => split.userId.toString() === userId.toString());
        if (splitIndex === -1) {
            return res.status(404).json({ message: 'User split not found in this expense' });
        }

        if (expense.splits[splitIndex].status === 'settled') {
            return res.status(400).json({ message: 'This split is already settled' });
        }

        const [settledUser, paidUser] = await Promise.all([
            User.findById(userId),
            User.findById(expense.paidBy),
        ]);

        expense.splits[splitIndex].status = 'settled';
        expense.splits[splitIndex].settledAt = new Date();
        await expense.save();

        await Activity.create({
            groupId: expense.groupId,
            actorUserId: settledBy,
            targetUserId: expense.paidBy,
            type: 'PAYMENT_SETTLED',
            message: `${(settledUser && settledUser.name) || 'A member'} paid ${(paidUser && paidUser.name) || 'another member'} for '${expense.description}'`,
            metadata: {
                expenseId: expense._id,
                settledUserId: userId,
                paidBy: expense.paidBy,
                amount: expense.splits[splitIndex].amount,
                currency: expense.currency,
            },
        });

        return res.json(expense);
    } catch (error) {
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.getGroupBalances = async (req, res) => {
    const { groupId } = req.params;
    const { userId } = req.query;

    try {
        if (!isValidObjectId(groupId)) {
            return res.status(400).json({ message: 'Invalid groupId' });
        }

        const group = await getActiveGroupOrNull(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (!userId || !isValidObjectId(userId)) {
            return res.status(400).json({ message: 'userId query param is required' });
        }

        if (!isGroupMember(group, userId)) {
            return res.status(403).json({ message: 'Only group members can view balances' });
        }

        const balance = await balanceService.getUserGroupBalance(groupId, userId);
        return res.json(balance);
    } catch (error) {
        return res.status(500).json({ message: 'Internal server error' });
    }
};