/**
 * balanceService.js calculates group-level balances.
 * Tracks how much each user has paid and owes, enabling settlement tracking.
 */

const Expense = require('../models/Expenses');

/**
 * Get all open balances in a group.
 * Returns: { userId -> { paid, owed, netBalance } }
 * netBalance > 0: user should receive money
 * netBalance < 0: user should pay money
 * netBalance = 0: settled
 */
const getGroupBalances = async (groupId) => {
    const expenses = await Expense.find({ groupId });

    const balances = {};

    expenses.forEach((expense) => {
        const paidByUserId = String(expense.paidBy);
        const splits = Array.isArray(expense.splits) ? expense.splits : [];

        if (!balances[paidByUserId]) {
            balances[paidByUserId] = { paid: 0, owed: 0 };
        }

        // Only open splits affect current payable/receivable amounts.
        splits.forEach((split) => {
            const { userId, amount: splitAmount, status } = split;

            // Backward compatibility: older records may not have status set.
            if (status === 'settled') return;

            const splitUserId = String(userId);

            if (!balances[splitUserId]) {
                balances[splitUserId] = { paid: 0, owed: 0 };
            }

            balances[paidByUserId].paid += splitAmount;
            balances[splitUserId].owed += splitAmount;
        });
    });

    // Calculate net balances
    const netBalances = {};
    Object.entries(balances).forEach(([userId, { paid, owed }]) => {
        netBalances[userId] = {
            paid: parseFloat(paid.toFixed(2)),
            owed: parseFloat(owed.toFixed(2)),
            netBalance: parseFloat((paid - owed).toFixed(2)),
        };
    });

    return netBalances;
};

/**
 * Get simplified balance for a specific user in a group.
 * @returns {object} { totalPaid, totalOwed, netBalance, summary }
 */
const getUserGroupBalance = async (groupId, userId) => {
    const balances = await getGroupBalances(groupId);
    const userBalance = balances[userId] || { paid: 0, owed: 0, netBalance: 0 };

    const summary =
        userBalance.netBalance > 0
            ? `${userBalance.netBalance} owed to you`
            : userBalance.netBalance < 0
              ? `You owe ${Math.abs(userBalance.netBalance)}`
              : 'Settled';

    return {
        totalPaid: userBalance.paid,
        totalOwed: userBalance.owed,
        netBalance: userBalance.netBalance,
        summary,
    };
};

/**
 * Get who owes whom in a group (debtor -> creditor relationships).
 * @returns {array} Array of { debtor, creditor, amount } entries
 */
const getGroupPaymentGraph = async (groupId) => {
    const balances = await getGroupBalances(groupId);
    const users = Object.keys(balances);

    const paymentGraph = [];

    for (let i = 0; i < users.length; i++) {
        const debtorId = users[i];
        const debtorBalance = balances[debtorId];

        if (debtorBalance.netBalance < 0) {
            // This user owes money overall
            const totalOwed = Math.abs(debtorBalance.netBalance);
            let remainingDebt = totalOwed;

            // Try to match with creditors
            for (let j = 0; j < users.length && remainingDebt > 0.01; j++) {
                const creditorId = users[j];
                if (debtorId === creditorId) continue;

                const creditorBalance = balances[creditorId];
                if (creditorBalance.netBalance > 0.01) {
                    const paymentAmount = Math.min(remainingDebt, creditorBalance.netBalance);
                    paymentGraph.push({
                        debtor: debtorId,
                        creditor: creditorId,
                        amount: parseFloat(paymentAmount.toFixed(2)),
                    });
                    remainingDebt -= paymentAmount;
                }
            }
        }
    }

    return paymentGraph;
};

module.exports = {
    getGroupBalances,
    getUserGroupBalance,
    getGroupPaymentGraph,
};
