/**
 * splitService.test.js - Tests for split calculation logic
 */

const splitService = require('../services/splitService');

describe('splitService', () => {
    describe('calculateSplits - EQUAL', () => {
        test('should split amount equally among recipients', () => {
            const result = splitService.calculateSplits('equal', 100, [
                { userId: 'user1' },
                { userId: 'user2' },
                { userId: 'user3' },
            ]);

            expect(result).toHaveLength(3);
            expect(result[0].amount).toBe(33.33);
            expect(result[1].amount).toBe(33.33);
            expect(result[2].amount).toBe(33.33);
        });

        test('should handle two-way equal split', () => {
            const result = splitService.calculateSplits('equal', 50, [
                { userId: 'user1' },
                { userId: 'user2' },
            ]);

            expect(result).toHaveLength(2);
            expect(result[0].amount).toBe(25);
            expect(result[1].amount).toBe(25);
        });

        test('should throw error if no recipients in equal split', () => {
            expect(() => {
                splitService.calculateSplits('equal', 100, []);
            }).toThrow('splitsData must be a non-empty array');
        });

        test('should preserve userId in result', () => {
            const result = splitService.calculateSplits('equal', 100, [
                { userId: 'alice' },
                { userId: 'bob' },
            ]);

            expect(result[0].userId).toBe('alice');
            expect(result[1].userId).toBe('bob');
        });
    });

    describe('calculateSplits - PERCENTAGE', () => {
        test('should split by percentage correctly', () => {
            const result = splitService.calculateSplits('percentage', 100, [
                { userId: 'user1', percentage: 50 },
                { userId: 'user2', percentage: 30 },
                { userId: 'user3', percentage: 20 },
            ]);

            expect(result).toHaveLength(3);
            expect(result[0].amount).toBe(50);
            expect(result[1].amount).toBe(30);
            expect(result[2].amount).toBe(20);
        });

        test('should throw if percentages do not sum to 100', () => {
            expect(() => {
                splitService.calculateSplits('percentage', 100, [
                    { userId: 'user1', percentage: 50 },
                    { userId: 'user2', percentage: 40 },
                ]);
            }).toThrow('Percentages must sum to 100');
        });

        test('should allow small floating point tolerance', () => {
            const result = splitService.calculateSplits('percentage', 100, [
                { userId: 'user1', percentage: 33.33 },
                { userId: 'user2', percentage: 33.33 },
                { userId: 'user3', percentage: 33.34 },
            ]);

            expect(result).toHaveLength(3);
        });

        test('should handle percentage split with decimal amounts', () => {
            const result = splitService.calculateSplits('percentage', 99.99, [
                { userId: 'user1', percentage: 50 },
                { userId: 'user2', percentage: 50 },
            ]);

            expect(result[0].amount).toBe(49.99);
            expect(result[1].amount).toBeCloseTo(50, 1);
        });
    });

    describe('calculateSplits - EXACT', () => {
        test('should accept exact split if amounts match', () => {
            const result = splitService.calculateSplits('exact', 100, [
                { userId: 'user1', amount: 60 },
                { userId: 'user2', amount: 40 },
            ]);

            expect(result).toHaveLength(2);
            expect(result[0].amount).toBe(60);
            expect(result[1].amount).toBe(40);
        });

        test('should throw if exact amounts do not sum correctly', () => {
            expect(() => {
                splitService.calculateSplits('exact', 100, [
                    { userId: 'user1', amount: 60 },
                    { userId: 'user2', amount: 30 },
                ]);
            }).toThrow('Sum of exact splits');
        });

        test('should allow small rounding tolerance in exact splits', () => {
            const result = splitService.calculateSplits('exact', 100.01, [
                { userId: 'user1', amount: 60 },
                { userId: 'user2', amount: 40.01 },
            ]);

            expect(result).toHaveLength(2);
        });

        test('should handle decimal exact amounts', () => {
            const result = splitService.calculateSplits('exact', 85.50, [
                { userId: 'user1', amount: 25.50 },
                { userId: 'user2', amount: 30 },
                { userId: 'user3', amount: 30 },
            ]);

            expect(result[0].amount).toBe(25.50);
            expect(result[1].amount).toBe(30);
            expect(result[2].amount).toBe(30);
        });
    });

    describe('calculateSplits - Error handling', () => {
        test('should throw error for unsupported split type', () => {
            expect(() => {
                splitService.calculateSplits('unknown', 100, [{ userId: 'user1' }]);
            }).toThrow('Unsupported split type');
        });

        test('should throw error if splitsData is not array', () => {
            expect(() => {
                splitService.calculateSplits('equal', 100, null);
            }).toThrow('splitsData must be a non-empty array');
        });

        test('should throw error if amount is zero or negative', () => {
            expect(() => {
                splitService.calculateSplits('equal', 0, [{ userId: 'user1' }]);
            }).toThrow('Total amount must be greater than 0');
        });

        test('should throw error if amount is negative', () => {
            expect(() => {
                splitService.calculateSplits('equal', -50, [{ userId: 'user1' }]);
            }).toThrow('Total amount must be greater than 0');
        });
    });

    describe('isSupportedSplitType', () => {
        test('should return true for equal', () => {
            expect(splitService.isSupportedSplitType('equal')).toBe(true);
        });

        test('should return true for percentage', () => {
            expect(splitService.isSupportedSplitType('percentage')).toBe(true);
        });

        test('should return true for exact', () => {
            expect(splitService.isSupportedSplitType('exact')).toBe(true);
        });

        test('should return false for unsupported type', () => {
            expect(splitService.isSupportedSplitType('custom')).toBe(false);
        });
    });

    describe('SPLIT_TYPES constant', () => {
        test('should export all split type constants', () => {
            expect(splitService.SPLIT_TYPES.EQUAL).toBe('equal');
            expect(splitService.SPLIT_TYPES.PERCENTAGE).toBe('percentage');
            expect(splitService.SPLIT_TYPES.EXACT).toBe('exact');
        });
    });
});
