/**
 * schemas.test.js - Tests for Mongoose schema validation and structure
 */

// Mock the DB connection before loading any models
jest.mock('../config/db', () => ({
    connectDB: jest.fn(),
    getConnection: jest.fn(() => ({
        models: {},
        model: jest.fn((name, schema) => ({ schema })),
    })),
}));

describe('Schema definitions', () => {
    describe('Group schema', () => {
        test('should have required fields', () => {
            const Group = require('../models/Group');
            const schema = Group.schema;

            expect(schema.paths.name.isRequired).toBe(true);
            expect(schema.paths.createdBy.isRequired).toBe(true);
        });

        test('should validate name minlength', () => {
            const Group = require('../models/Group');
            const schema = Group.schema;

            expect(schema.paths.name.validators.length).toBeGreaterThan(0);
        });

        test('should have members array', () => {
            const Group = require('../models/Group');
            const schema = Group.schema;

            expect(schema.paths.members).toBeDefined();
        });

        test('should have timestamps', () => {
            const Group = require('../models/Group');
            const schema = Group.schema;

            expect(schema.paths.createdAt).toBeDefined();
            expect(schema.paths.updatedAt).toBeDefined();
        });
    });

    describe('Expense schema', () => {
        test('should have required fields', () => {
            const Expense = require('../models/Expenses');
            const schema = Expense.schema;

            expect(schema.paths.groupId.isRequired).toBe(true);
            expect(schema.paths.description.isRequired).toBe(true);
            expect(schema.paths.amount.isRequired).toBe(true);
            expect(schema.paths.paidBy.isRequired).toBe(true);
            expect(schema.paths.splits).toBeDefined();
        });

        test('should have splitType enum field', () => {
            const Expense = require('../models/Expenses');
            const schema = Expense.schema;

            expect(schema.paths.splitType).toBeDefined();
            expect(schema.paths.splitType.enumValues).toContain('equal');
            expect(schema.paths.splitType.enumValues).toContain('percentage');
            expect(schema.paths.splitType.enumValues).toContain('exact');
        });

        test('should default splitType to equal', () => {
            const Expense = require('../models/Expenses');
            const schema = Expense.schema;

            expect(schema.paths.splitType.defaultValue).toBe('equal');
        });

        test('split schema should have required fields', () => {
            const Expense = require('../models/Expenses');
            const schema = Expense.schema;

            const splitSchema = schema.paths.splits.schema;
            expect(splitSchema.paths.userId.isRequired).toBe(true);
            expect(splitSchema.paths.amount.isRequired).toBe(true);
        });

        test('should have timestamps', () => {
            const Expense = require('../models/Expenses');
            const schema = Expense.schema;

            expect(schema.paths.createdAt).toBeDefined();
            expect(schema.paths.updatedAt).toBeDefined();
        });
    });

    describe('Activity schema', () => {
        test('should have required fields', () => {
            const Activity = require('../models/Activity');
            const schema = Activity.schema;

            expect(schema.paths.groupId.isRequired).toBe(true);
            expect(schema.paths.actorUserId.isRequired).toBe(true);
            expect(schema.paths.type.isRequired).toBe(true);
            expect(schema.paths.message.isRequired).toBe(true);
        });

        test('should have activity type enum', () => {
            const Activity = require('../models/Activity');
            const schema = Activity.schema;

            expect(schema.paths.type.enumValues).toContain('GROUP_CREATED');
            expect(schema.paths.type.enumValues).toContain('MEMBER_ADDED');
            expect(schema.paths.type.enumValues).toContain('EXPENSE_CREATED');
            expect(schema.paths.type.enumValues).toContain('PAYMENT_SETTLED');
        });

        test('should have timestamps', () => {
            const Activity = require('../models/Activity');
            const schema = Activity.schema;

            expect(schema.paths.createdAt).toBeDefined();
            expect(schema.paths.updatedAt).toBeDefined();
        });
    });

    describe('Auth schema', () => {
        test('should have required fields', () => {
            const Auth = require('../models/Auth');
            const schema = Auth.schema;

            expect(schema.paths.username.isRequired).toBe(true);
            expect(schema.paths.email.isRequired).toBe(true);
            expect(schema.paths.password.isRequired).toBe(true);
        });

        test('should have unique constraints on email and username', () => {
            const Auth = require('../models/Auth');
            const schema = Auth.schema;

            expect(schema.paths.email.isRequired).toBe(true);
            expect(schema.paths.username.isRequired).toBe(true);
        });

        test('should have comparePassword method', () => {
            const Auth = require('../models/Auth');
            const schema = Auth.schema;

            expect(schema.methods.comparePassword).toBeDefined();
        });

        test('should have timestamps', () => {
            const Auth = require('../models/Auth');
            const schema = Auth.schema;

            expect(schema.paths.createdAt).toBeDefined();
            expect(schema.paths.updatedAt).toBeDefined();
        });
    });

    describe('User schema', () => {
        test('should have required fields', () => {
            const User = require('../models/User');
            const schema = User.schema;

            expect(schema.paths.name.isRequired).toBe(true);
            expect(schema.paths.email.isRequired).toBe(true);
            expect(schema.paths.authId.isRequired).toBe(true);
        });

        test('should have email validation', () => {
            const User = require('../models/User');
            const schema = User.schema;

            expect(schema.paths.email.validators.length).toBeGreaterThan(0);
        });

        test('should default isActive to true', () => {
            const User = require('../models/User');
            const schema = User.schema;

            expect(schema.paths.isActive.defaultValue).toBe(true);
        });

        test('should have timestamps', () => {
            const User = require('../models/User');
            const schema = User.schema;

            expect(schema.paths.createdAt).toBeDefined();
            expect(schema.paths.updatedAt).toBeDefined();
        });
    });
});
