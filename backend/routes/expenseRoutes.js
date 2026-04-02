const express = require('express');
const router = express.Router();
const {
    createExpense,
    getGroupExpenses,
    settleExpenseShare,
    getGroupBalances,
} = require('../controllers/expenseController');

router.post('/', createExpense);
router.get('/group/:groupId', getGroupExpenses);
router.get('/group/:groupId/balances', getGroupBalances);
router.patch('/:expenseId/settle', settleExpenseShare);

module.exports = router;