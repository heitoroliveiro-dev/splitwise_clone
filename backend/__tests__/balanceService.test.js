/**
 * balanceService.test.js - Tests for balance calculation logic
 */

// Mock the DB connection before loading any models
jest.mock('../config/db', () => ({
    connectDB: jest.fn(),
    getConnection: jest.fn(() => ({
        models: {},
        model: jest.fn((name, schema) => ({
            schema,
        })),
    })),
}));

// Create a proper mock for Expense model
const mockExpense = {
    find: jest.fn(),
};
jest.mock('../models/Expenses', () => mockExpense);

const balanceService = require('../services/balanceService');
const Expense = require('../models/Expenses');

describe('balanceService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('getGroupBalances', () => {
        test('should calculate balances correctly for simple expense', async () => {
            const mockExpenses = [
                {
                    groupId: 'group1',
                    paidBy: 'user1',
                    amount: 100,
                    splits: [
                        { userId: 'user1', amount: 50 },
                        { userId: 'user2', amount: 50 },
                    ],
                },
            ];

            Expense.find.mockResolvedValue(mockExpenses);

            const result = await balanceService.getGroupBalances('group1');

            expect(result.user1).toEqual({
                paid: 100,
                owed: 50,
                netBalance: 50,
            });
            expect(result.user2).toEqual({
                paid: 0,
                owed: 50,
                netBalance: -50,
            });
        });

        test('should handle multiple expenses', async () => {
            const mockExpenses = [
                {
                    groupId: 'group1',
                    paidBy: 'user1',
                    amount: 100,
                    splits: [
                        { userId: 'user1', amount: 50 },
                        { userId: 'user2', amount: 50 },
                    ],
                },
                {
                    groupId: 'group1',
                    paidBy: 'user2',
                    amount: 60,
                    splits: [
                        { userId: 'user1', amount: 30 },
                        { userId: 'user2', amount: 30 },
                    ],
                },
            ];

            Expense.find.mockResolvedValue(mockExpenses);

            const result = await balanceService.getGroupBalances('group1');

            // user1: paid 100, owed 50+30=80, net=20
            expect(result.user1.paid).toBe(100);
            expect(result.user1.owed).toBe(80);
            expect(result.user1.netBalance).toBe(20);

            // user2: paid 60, owed 50+30=80, net=-20
            expect(result.user2.paid).toBe(60);
            expect(result.user2.owed).toBe(80);
            expect(result.user2.netBalance).toBe(-20);
        });

        test('should handle no expenses in group', async () => {
            Expense.find.mockResolvedValue([]);

            const result = await balanceService.getGroupBalances('group1');

            expect(result).toEqual({});
        });

        test('should round to 2 decimal places', async () => {
            const mockExpenses = [
                {
                    groupId: 'group1',
                    paidBy: 'user1',
                    amount: 100,
                    splits: [
                        { userId: 'user1', amount: 33.33 },
                        { userId: 'user2', amount: 33.33 },
                        { userId: 'user3', amount: 33.34 },
                    ],
                },
            ];

            Expense.find.mockResolvedValue(mockExpenses);

            const result = await balanceService.getGroupBalances('group1');

            // Check that results are properly rounded
            expect(result.user1.netBalance).toBe(66.67);
            expect(result.user2.netBalance).toBe(-33.33);
            expect(result.user3.netBalance).toBe(-33.34);
        });
    });

    describe('getUserGroupBalance', () => {
        test('should return user balance with summary for creditor', async () => {
            const mockExpenses = [
                {
                    groupId: 'group1',
                    paidBy: 'user1',
                    amount: 100,
                    splits: [
                        { userId: 'user1', amount: 50 },
                        { userId: 'user2', amount: 50 },
                    ],
                },
            ];

            Expense.find.mockResolvedValue(mockExpenses);

            const result = await balanceService.getUserGroupBalance('group1', 'user1');

            expect(result.totalPaid).toBe(100);
            expect(result.totalOwed).toBe(50);
            expect(result.netBalance).toBe(50);
            expect(result.summary).toBe('50 owed to you');
        });

        test('should return user balance with summary for debtor', async () => {
            const mockExpenses = [
                {
                    groupId: 'group1',
                    paidBy: 'user1',
                    amount: 100,
                    splits: [
                        { userId: 'user1', amount: 50 },
                        { userId: 'user2', amount: 50 },
                    ],
                },
            ];

            Expense.find.mockResolvedValue(mockExpenses);

            const result = await balanceService.getUserGroupBalance('group1', 'user2');

            expect(result.totalPaid).toBe(0);
            expect(result.totalOwed).toBe(50);
            expect(result.netBalance).toBe(-50);
            expect(result.summary).toBe('You owe 50');
        });

        test('should return settled message when netBalance is zero', async () => {
            const mockExpenses = [
                {
                    groupId: 'group1',
                    paidBy: 'user1',
                    amount: 100,
                    splits: [
                        { userId: 'user1', amount: 50 },
                        { userId: 'user2', amount: 50 },
                    ],
                },
                {
                    groupId: 'group1',
                    paidBy: 'user2',
                    amount: 100,
                    splits: [
                        { userId: 'user1', amount: 50 },
                        { userId: 'user2', amount: 50 },
                    ],
                },
            ];

            Expense.find.mockResolvedValue(mockExpenses);

            const result = await balanceService.getUserGroupBalance('group1', 'user1');

            expect(result.netBalance).toBe(0);
            expect(result.summary).toBe('Settled');
        });

        test('should return zero balance for user not in any expense', async () => {
            const mockExpenses = [
                {
                    groupId: 'group1',
                    paidBy: 'user1',
                    amount: 100,
                    splits: [
                        { userId: 'user1', amount: 100 },
                    ],
                },
            ];

            Expense.find.mockResolvedValue(mockExpenses);

            const result = await balanceService.getUserGroupBalance('group1', 'user2');

            expect(result.totalPaid).toBe(0);
            expect(result.totalOwed).toBe(0);
            expect(result.netBalance).toBe(0);
            expect(result.summary).toBe('Settled');
        });
    });

    describe('getGroupPaymentGraph', () => {
        test('should return empty graph if everyone is settled', async () => {
            Expense.find.mockResolvedValue([]);

            const result = await balanceService.getGroupPaymentGraph('group1');

            expect(result).toEqual([]);
        });

        test('should return simple payment edge', async () => {
            const mockExpenses = [
                {
                    groupId: 'group1',
                    paidBy: 'user1',
                    amount: 100,
                    splits: [
                        { userId: 'user1', amount: 50 },
                        { userId: 'user2', amount: 50 },
                    ],
                },
            ];

            Expense.find.mockResolvedValue(mockExpenses);

            const result = await balanceService.getGroupPaymentGraph('group1');

            expect(result).toContainEqual({
                debtor: 'user2',
                creditor: 'user1',
                amount: 50,
            });
        });

        test('should handle complex payment graph', async () => {
            const mockExpenses = [
                {
                    groupId: 'group1',
                    paidBy: 'user1',
                    amount: 100,
                    splits: [
                        { userId: 'user1', amount: 33.33 },
                        { userId: 'user2', amount: 33.33 },
                        { userId: 'user3', amount: 33.34 },
                    ],
                },
                {
                    groupId: 'group1',
                    paidBy: 'user2',
                    amount: 50,
                    splits: [
                        { userId: 'user1', amount: 25 },
                        { userId: 'user2', amount: 25 },
                    ],
                },
            ];

            Expense.find.mockResolvedValue(mockExpenses);

            const result = await balanceService.getGroupPaymentGraph('group1');

            // user2 and user3 should owe user1
            const user2ToUser1 = result.find(p => p.debtor === 'user2' && p.creditor === 'user1');
            const user3ToUser1 = result.find(p => p.debtor === 'user3' && p.creditor === 'user1');

            expect(user2ToUser1).toBeDefined();
            expect(user3ToUser1).toBeDefined();
        });
    });
});
