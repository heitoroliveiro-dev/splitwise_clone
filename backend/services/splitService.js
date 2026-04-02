/**
 * splitService.js handles expense split calculations.
 * Supports three split types: equal, percentage, and exact.
 */

const SPLIT_TYPES = {
    EQUAL: 'equal',
    PERCENTAGE: 'percentage',
    EXACT: 'exact',
};

/**
 * Validate split type is supported.
 */
const isSupportedSplitType = (type) => Object.values(SPLIT_TYPES).includes(type);

/**
 * Calculate equal splits: amount / number of recipients.
 */
const calculateEqualSplits = (totalAmount, splitData) => {
    const recipientCount = splitData.length;
    if (recipientCount === 0) {
        throw new Error('At least one recipient is required for equal split');
    }

    const amountPerPerson = totalAmount / recipientCount;
    return splitData.map((split) => ({
        ...split,
        amount: Number((amountPerPerson).toFixed(2)),
    }));
};

/**
 * Calculate percentage splits: amount * (percentage / 100) for each split.
 * Validates that percentages sum to 100.
 */
const calculatePercentageSplits = (totalAmount, splitData) => {
    const totalPercentage = splitData.reduce((acc, split) => acc + (split.percentage || 0), 0);

    if (Math.abs(totalPercentage - 100) > 0.01) {
        throw new Error(`Percentages must sum to 100, got ${totalPercentage}`);
    }

    return splitData.map((split) => ({
        ...split,
        amount: Number((totalAmount * (split.percentage / 100)).toFixed(2)),
    }));
};

/**
 * Validate exact splits: amounts must sum to total within rounding tolerance.
 */
const validateExactSplits = (totalAmount, splitData) => {
    const splitTotal = splitData.reduce((acc, split) => acc + (split.amount || 0), 0);

    if (Math.abs(splitTotal - totalAmount) > 0.01) {
        throw new Error(
            `Sum of exact splits (${splitTotal}) does not match total amount (${totalAmount})`
        );
    }

    return splitData.map((split) => ({
        ...split,
        amount: Number((split.amount).toFixed(2)),
    }));
};

/**
 * Main split calculator: routes to appropriate calculation method.
 * @param {string} splitType - 'equal', 'percentage', or 'exact'
 * @param {number} totalAmount - Total expense amount
 * @param {array} splitData - Array of split objects with userId and either percentage or amount
 * @returns {array} Normalized split data with calculated amounts
 */
const calculateSplits = (splitType, totalAmount, splitData) => {
    if (!isSupportedSplitType(splitType)) {
        throw new Error(
            `Unsupported split type: ${splitType}. Supported types: ${Object.values(SPLIT_TYPES).join(', ')}`
        );
    }

    if (!Array.isArray(splitData) || splitData.length === 0) {
        throw new Error('splitsData must be a non-empty array');
    }

    const normalizedAmount = Number(totalAmount);
    if (normalizedAmount <= 0) {
        throw new Error('Total amount must be greater than 0');
    }

    switch (splitType) {
        case SPLIT_TYPES.EQUAL:
            return calculateEqualSplits(normalizedAmount, splitData);
        case SPLIT_TYPES.PERCENTAGE:
            return calculatePercentageSplits(normalizedAmount, splitData);
        case SPLIT_TYPES.EXACT:
            return validateExactSplits(normalizedAmount, splitData);
        default:
            throw new Error(`Unknown split type: ${splitType}`);
    }
};

module.exports = {
    SPLIT_TYPES,
    isSupportedSplitType,
    calculateSplits,
    calculateEqualSplits,
    calculatePercentageSplits,
    validateExactSplits,
};
