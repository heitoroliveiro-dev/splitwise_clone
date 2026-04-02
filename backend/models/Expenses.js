/* 
* Expenses.js defines the Mongoose schema and model for expenses in the application. 
* Each expense is associated with a group and contains details such as description, amount, currency, who paid, and how the expense is split among users. 
* The schema also includes validation rules to ensure data integrity.
*/

const mongoose = require('mongoose');
const { getConnection } = require('../config/db');

const splitSchema = new mongoose.Schema({
	userId: {
		type: mongoose.Schema.Types.ObjectId,
		required: true,
	},
	amount: {
		type: Number,
		required: true,
		min: 0,
	},
	percentage: {
		type: Number,
		min: 0,
		max: 100,
	},
	status: {
		type: String,
		enum: ['owed', 'settled'],
		default: 'owed',
	},
	settledAt: {
		type: Date,
	},
}, { _id: false });

const expenseSchema = new mongoose.Schema({
	groupId: {
		type: mongoose.Schema.Types.ObjectId,
		required: true,
		index: true,
	},
	description: {
		type: String,
		required: [true, 'Expense description is required'],
		trim: true,
		maxlength: 240,
	},
	amount: {
		type: Number,
		required: true,
		min: 0.01,
	},
	currency: {
		type: String,
		default: 'USD',
		trim: true,
		uppercase: true,
		minlength: 3,
		maxlength: 3,
	},
	paidBy: {
		type: mongoose.Schema.Types.ObjectId,
		required: true,
	},
	splits: {
		type: [splitSchema],
		validate: {
			validator: (arr) => Array.isArray(arr) && arr.length > 0,
			message: 'At least one split is required',
		},
	},
	createdBy: {
		type: mongoose.Schema.Types.ObjectId,
		required: true,
	},
	splitType: {
		type: String,
		enum: ['equal', 'percentage', 'exact'],
		default: 'equal',
	},
}, { timestamps: true });

expenseSchema.index({ groupId: 1, createdAt: -1 });

const expenseConnection = getConnection('expense');
const Expense = expenseConnection.models.Expense || expenseConnection.model('Expense', expenseSchema);

module.exports = Expense;
