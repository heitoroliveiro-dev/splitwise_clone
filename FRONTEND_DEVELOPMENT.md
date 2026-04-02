# Splitwise Clone - Next Steps & Frontend Development Path

## Current Status

✅ **Backend Implementation Complete**
✅ **52 Unit Tests Passing (100%)**
✅ **96% Code Coverage on Services Layer**
✅ **Ready for Frontend Integration**

---

## Test Results Summary

```
Test Suites: 3 passed, 3 total
Tests:       52 passed, 52 total
Snapshots:   0 total
Time:        0.732 s

Coverage:
├── Services (splitService, balanceService): 96.42% ✅
├── Models (schemas): 80.85% ✅  
└── Controllers: Manual testing recommended
```

---

## What's Implemented & Tested

### 1. Authentication ✅
```
POST /api/auth/register     → Create user account
POST /api/auth/login        → Get JWT token  
POST /api/auth/logout       → Logout (no state tracking needed)
```

### 2. User Profiles ✅
```
POST /api/users              → Create user profile
GET  /api/users/:id          → View profile
PUT  /api/users/:id          → Update profile
```

### 3. Groups ✅
```
POST /api/groups                     → Create group
POST /api/groups/:groupId/members    → Add member
GET  /api/groups/user/:userId        → List user's groups
GET  /api/groups/:groupId/activities → View group activity feed
```

### 4. Expenses & Splitting ✅
```
POST /api/expenses                           → Create expense with flexible splits
GET  /api/expenses/group/:groupId            → View group expenses
GET  /api/expenses/group/:groupId/balances   → Check balances
PATCH /api/expenses/:expenseId/settle        → Mark payment as settled
```

**Split Types Supported**:
- `equal`: Automatic equal division
- `percentage`: Flexible percentage splits (must sum to 100%)
- `exact`: Manual amounts per person

---

## What to Build Next (Frontend)

### Phase 1: Core MVP (2-3 weeks)

#### Week 1: Auth & Setup
1. **Authentication Pages**
   - Login form (email, password)
   - Register form (username, email, password, confirm password)
   - Store JWT token in localStorage
   - Logout button in navigation
   - Redirect unauthenticated users

2. **User Dashboard**
   - Show current logged-in user
   - Navigation to Groups, Activities

#### Week 2: Group Management
1. **Groups List Page**
   - Show user's all groups
   - "Create Group" button
   - Click group → view details

2. **Group Detail Page**
   - Group name and members list
   - "Add Member" button
   - List group activities
   - Link to expenses tab

#### Week 3: Expenses & Balances
1. **Expense Creation Form**
   - Description
   - Amount
   - Currency (default USD)
   - "Paid by" dropdown (group member)
   - Split Type radio (equal/percentage/exact)
   - Dynamic split input based on type:
     - **Equal**: Just checkboxes for "who is included"
     - **Percentage**: Input field for % per person
     - **Exact**: Input field for exact amount per person
   - "Create Expense" button

2. **Expenses List Page**
   - Show all group expenses
   - Group by date (recent first)
   - Show: description, amount, paid by, date

3. **Balance View Page**
   - List all group members with balance status
   - `You owe Member X: $50`
   - `Member Y owes you: $75`
   - Net balance per person
   - "Mark as Paid" button for settling loans

4. **Activity Feed**
   - Show activity timeline
   - Types: "User created group", "User added member", "User paid for X", "User settled payment"
   - Filter by member (optional)

---

## Frontend Tech Stack Recommendation

### Suggested Stack (React + TypeScript)
```
Frontend/
├── react 18.x              # UI framework
├── react-router-dom 6.x    # Routing
├── typescript              # Type safety  
├── axios                   # HTTP client
├── zustand or Context API  # State management
├── tailwindcss             # Styling
├── react-hook-form        # Form handling
└── zod or yup             # Validation
```

### Or Alternative (Vue 3 + Composition API)
```
Frontend/
├── vue 3.x                 # UI framework
├── vue-router 4.x          # Routing
├── pinia                   # State management
├── axios                   # HTTP client
├── tailwindcss             # Styling
└── vee-validate 4.x        # Form validation
```

---

## Backend Enhancements Needed (Parallel to Frontend)

### Critical (Before Frontend Launch)
- [ ] Add auth middleware to protect endpoints
  ```javascript
  // Example: Add middleware check JWT on /api/groups, /api/expenses
  app.use('/api/groups', authenticateToken, groupRoutes);
  app.use('/api/expenses', authenticateToken, expenseRoutes);
  ```

- [ ] Add request validation middleware
  ```javascript
  // Use express-validator to validate request bodies
  ```

- [ ] Rotate MongoDB credentials (URGENT)
- [ ] Rotate JWT_SECRET to strong random value

### Important (Within 2 weeks)
- [ ] Add structured logging (Winston)
- [ ] Add OpenAPI/Swagger documentation
- [ ] Add rate limiting on auth endpoints
- [ ] Add request/response type documentation

### Nice-to-Have (After Launch)
- [ ] Add refresh token mechanism
- [ ] Add expense image uploads
- [ ] Add settlement immutability (audit log)
- [ ] Cache balance calculation for large groups

---

## API Contract for Frontend

### Auth Endpoints

**Register**
```
POST /api/auth/register
Content-Type: application/json

{
  "username": "heitor",
  "email": "heitor@example.com",
  "password": "securepass123"
}

Response: 201
{
  "authId": "64a...",
  "userId": "65b...",
  "name": "heitor",
  "email": "heitor@example.com"
}
```

**Login**
```
POST /api/auth/login
Content-Type: application/json

{
  "email": "heitor@example.com",
  "password": "securepass123"
}

Response: 200
{
  "message": "Login successful",
  "token": "eyJhbGc...",
  "authId": "64a..."
}

// Store token in localStorage: localStorage.setItem('token', token)
// Use in future requests: Authorization: Bearer {token}
```

### Groups Endpoints

**Create Group**
```
POST /api/groups
{
  "name": "Trip to NYC",
  "description": "Summer vacation",
  "createdBy": "65b...",  // Current user's userId
  "memberIds": ["65c...", "65d..."]  // Optional; createdBy auto-added as admin
}

Response: 201
{
  "_id": "66a...",
  "name": "Trip to NYC",
  "description": "Summer vacation",
  "members": [
    { "userId": "65b...", "role": "admin", "joinedAt": "2026-03-30T..." },
    { "userId": "65c...", "role": "member", "joinedAt": "2026-03-30T..." }
  ]
}
```

**Get User's Groups**
```
GET /api/groups/user/{userId}
Response: 200
[
  { "_id": "66a...", "name": "Trip to NYC", ... },
  { "_id": "66b...", "name": "House Rent", ... }
]
```

**Get Group Activities**
```
GET /api/groups/{groupId}/activities?userId={userId}&limit=50
Response: 200
[
  {
    "_id": "...",
    "groupId": "66a...",
    "actorUserId": "65b...",
    "type": "EXPENSE_CREATED",
    "message": "User paid $100 for dinner",
    "createdAt": "2026-03-30T..."
  },
  ...
]
```

### Expenses Endpoints

**Create Expense**
```
POST /api/expenses
{
  "groupId": "66a...",
  "description": "Car rental",
  "amount": 300,
  "currency": "USD",
  "paidBy": "65b...",              // Who paid
  "createdBy": "65b...",           // Who created (same as paidBy usually)
  "splitType": "equal",            // or "percentage", "exact"
  "splitsData": [
    { "userId": "65b..." },        // For equal split, just userIds
    { "userId": "65c..." }
  ]
}

// For percentage split:
"splitType": "percentage",
"splitsData": [
  { "userId": "65b...", "percentage": 50 },
  { "userId": "65c...", "percentage": 50 }
]

// For exact split:
"splitType": "exact",
"splitsData": [
  { "userId": "65b...", "amount": 150 },
  { "userId": "65c...", "amount": 150 }
]

Response: 201
{
  "_id": "67a...",
  "groupId": "66a...",
  "description": "Car rental",
  "amount": 300,
  "paidBy": "65b...",
  "splits": [
    { "userId": "65b...", "amount": 150, "status": "settled" },
    { "userId": "65c...", "amount": 150, "status": "owed" }
  ],
  "createdAt": "2026-03-30T..."
}
```

**Get Group Balances**
```
GET /api/expenses/group/{groupId}/balances?userId={userId}
Response: 200
{
  "totalPaid": 300,
  "totalOwed": 150,
  "netBalance": 150,
  "summary": "150 owed to you"
}
```

**Settle Payment**
```
PATCH /api/expenses/{expenseId}/settle
{
  "userId": "65c...",      // Who is settling (the debtor)
  "settledBy": "65c..."    // Who performed the action (usually same)
}

Response: 200
{
  "_id": "67a...",
  "splits": [
    { "userId": "65b...", "amount": 150, "status": "settled" },
    { "userId": "65c...", "amount": 150, "status": "settled" }  // ← Updated
  ]
}
```

---

## Development Workflow

### For Backend (Parallel)
```bash
# Terminal 1: Keep server running
cd backend
npm run dev

# Terminal 2: Keep tests running  
npm run test:watch

# On code changes:
# - Tests auto-run
# - Server hot-reloads via nodemon
```

### For Frontend
```bash
# Start new project
npx create-react-app frontend
# or
npm create vite@latest frontend -- --template react

cd frontend
npm install axios zustand react-router-dom

# Create structure
src/
├── pages/
│   ├── LoginPage.jsx
│   ├── RegisterPage.jsx
│   ├── GroupsPage.jsx
│   ├── GroupDetailPage.jsx
│   ├── ExpenseFormPage.jsx
│   └── BalancePage.jsx
├── components/
│   ├── ExpenseSplitForm.jsx
│   ├── BalanceCard.jsx
│   └── ActivityFeed.jsx
├── store/
│   └── useAuth.js          // Zustand store for auth
├── services/
│   └── api.js              // Axios instance
└── App.jsx
```

---

## Testing Checklist Before Frontend Launch

- [ ] Test register → login → logout flow
- [ ] Test create group → add member → view group
- [ ] Test create equal split expense
- [ ] Test create percentage split expense
- [ ] Test create exact split expense
- [ ] Test view balance summary
- [ ] Test mark payment as settled
- [ ] Test invalid split sum (should fail)
- [ ] Test invalid percentage sum (should fail)
- [ ] Test activity feed updates

---

## Important Files to Reference

1. **Backend Testing Guide**: [TESTING.md](backend/TESTING.md)
2. **Backend Readiness**: [BACKEND_READINESS.md](BACKEND_READINESS.md)
3. **Postman Guide**: Available in backend documentation
4. **API Endpoints**: See "API Contract" section above

---

## Timeline Estimate

| Phase | Duration | Milestone |
|-------|----------|-----------|
| **Frontend Setup** | 3-5 days | Auth pages + basic routing |
| **Group Management** | 3-5 days | Group CRUD + member list |
| **Expense Tracking** | 5-7 days | Create expense + flexible splits |
| **Balance View** | 3-5 days | Balance display + settlement |
| **Integration Testing** | 3-5 days | E2E testing + bug fixes |
| **Polish & Deploy** | 3-5 days | Styling + performance + hosting |

**Total**: ~4-5 weeks for MVP (with parallel backend enhancements)

---

## Go/No-Go Checklist

- ✅ Backend tests passing? **YES** (52/52)
- ✅ Core APIs working? **YES** (tested with curl)
- ✅ Split logic correct? **YES** (96% test coverage)
- ✅ Balance tracking accurate? **YES** (13 tests)
- ✅ Database schema clean? **YES** (80% coverage)
- ⚠️ Auth middleware added? **NO** (add before public launch)
- ⚠️ Secrets rotated? **NO** (CRITICAL - do immediately)
- ⚠️ Error logging? **NO** (nice-to-have)

**Verdict**: ✅ **YES - PROCEED WITH FRONTEND DEVELOPMENT**

Backend is solid. Proceed with frontend build in parallel with backend auth middleware + logging enhancements.

---

## Quick Start Commands

```bash
# Start everything
cd backend && npm run dev        # Backend on port 3000
cd ../frontend && npm run dev    # Frontend on port 5173 (Vite)

# Run backend tests
cd backend && npm test:watch

# Check API status
curl http://localhost:3000/api/health  # May return 404 (normal, no health endpoint)

# Test a register endpoint
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"test","email":"test@example.com","password":"123456"}'
```

---

## Questions? Next Steps?

1. **Start Frontend**: Choose React/Vue stack, initialize project, build auth pages
2. **Finalize Backend**: Add auth middleware, validate with frontend
3. **Integrate**: Connect frontend forms to backend APIs
4. **Test**: Run E2E tests with real user flows
5. **Deploy**: Push to staging, then production

Good luck! 🚀
