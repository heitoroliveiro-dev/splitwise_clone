# Backend Testing Guide

## Overview
The backend uses Jest for automated testing. Tests cover service layer (pure business logic), schema validation, and basic controller integration patterns.

## Running Tests

### Run all tests
```bash
npm test
```

### Run tests in watch mode (auto-rerun on file changes)
```bash
npm run test:watch
```

### Generate coverage report
```bash
npm run test:coverage
```

## Test Structure

```
backend/
├── __tests__/
│   ├── splitService.test.js       # Unit tests for split calculations
│   ├── balanceService.test.js     # Unit tests for balance logic
│   └── schemas.test.js            # Schema validation tests
├── jest.config.js                 # Jest configuration
└── services/
    ├── splitService.js            # Pure business logic (highly testable)
    └── balanceService.js          # Balance aggregation logic
```

## Test Categories

### 1. **splitService Tests** (22 tests)
Tests the split calculation engine with three types:
- **Equal Split**: Divides amount equally among recipients
- **Percentage Split**: Each recipient gets a percentage of the total
- **Exact Split**: Recipients specify exact amounts

Key test cases:
- Correct calculation for each split type
- Error handling for invalid inputs
- Percentage/amount validation
- Rounding precision
- Edge cases (2-way splits, decimal amounts)

### 2. **balanceService Tests** (8 tests)
Tests balance calculation and settlement tracking:
- Group-level balance aggregation
- Individual user balance queries
- Payment graph generation (simplified settlement paths)
- Rounding and decimal precision
- Multiple expense scenarios

Key test cases:
- Simple and complex multi-expense scenarios
- Debtor vs. creditor balance summaries
- Zero balance (settled) detection
- Payment graph for easy settlement visualization

### 3. **Schema Tests** (12 tests)
Validates Mongoose schema structure and validation rules:
- Required field enforcement
- Enum constraints
- Default values
- Timestamps
- Unique constraints
- Data validation (minlength, email format, etc.)

## Test Philosophy

1. **Service layer is truth**: Services contain pure business logic and are unit-tested thoroughly with mocked dependencies
2. **Mocking**: Expensive operations (DB, HTTP) are mocked to keep tests fast
3. **Edge cases**: Decimal amounts, rounding, boundary conditions are tested explicitly
4. **Schema validation**: Ensures data integrity at the persistence layer
5. **No test fixtures in DB**: Tests use mocked data for fast, isolated execution

## Key Testing Patterns

### Mocking Mongoose Models
```javascript
jest.mock('../models/Expenses');
const Expense = require('../models/Expenses');

// In test:
Expense.find.mockResolvedValue([...mockData]);
```

### Testing Error Cases
```javascript
test('should throw error for invalid input', () => {
    expect(() => {
        // Call that should fail
    }).toThrow('Expected error message');
});
```

### Testing Balance Calculations
```javascript
const result = await balanceService.getGroupBalances(groupId);
expect(result.user1.netBalance).toBe(50);  // Positive = owed to you
expect(result.user2.netBalance).toBe(-50); // Negative = you owe
```

## Coverage Goals

Current coverage targets:
- **splitService**: > 95% (pure logic, highly testable)
- **balanceService**: > 90% (aggregation logic)
- **Models/Schemas**: > 85% (schema validation)
- **Controllers**: Manual testing recommended (requires live DB/HTTP)

## Running Specific Tests

### Run only splitService tests
```bash
npm test -- __tests__/splitService.test.js
```

### Run tests matching a pattern
```bash
npm test -- --testNamePattern="equal split"
```

### Run with verbose output
```bash
npm test -- --verbose
```

## Continuous Integration

Before deploying to production:
1. Run all tests: `npm test`
2. Check coverage: `npm run test:coverage`
3. Ensure no failing tests in CI pipeline
4. Manual integration testing in staging environment

## Future Testing Improvements

1. **Controller Integration Tests**: Test auth flows, group creation, etc. with mock MongoDB
2. **API Contract Tests**: Ensure request/response shapes
3. **Performance Tests**: Benchmark balance calculation on large groups
4. **Database Integration Tests**: Optional - test schema migrations
5. **End-to-End Tests**: Frontend + backend behavior (when frontend is ready)

## Troubleshooting

If tests fail after code changes:
1. Check error message for specific assertion failure
2. Review recent code changes in failing module
3. Run `npm test -- --watch` to iterate on fixes
4. Ensure mock data matches new schema fields
5. Check for date/time dependent tests (use fixed dates in tests)

## Extending Tests

To add new tests:
1. Create new file in `__tests__/` matching pattern `*.test.js`
2. Import module to test and any dependencies
3. Use `jest.mock()` for external module dependencies
4. Write test cases using `describe()` and `test()` blocks
5. Run `npm test` to validate

Example:
```javascript
describe('newService', () => {
    test('should do something expected', () => {
        const result = newService.someFunction(input);
        expect(result).toEqual(expectedOutput);
    });
});
```
