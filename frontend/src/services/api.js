const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

const getAuthHeaders = () => {
  const token = localStorage.getItem('token')

  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

const request = async (path, options = {}) => {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options.headers || {}),
    },
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const message = data.message || 'Request failed'
    throw new Error(message)
  }

  return data
}

export const api = {
  register: (payload) =>
    request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    request('/api/auth/logout', {
      method: 'POST',
    }),

  getCurrentUser: () => request('/api/users/me'),

  getUserGroups: (userId) => request(`/api/groups/user/${userId}`),

  createGroup: (payload) =>
    request('/api/groups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  inviteToGroupByEmail: (groupId, payload) =>
    request(`/api/groups/${groupId}/invite`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteGroup: async (groupId, payload) => {
    const attempts = [
      { path: `/api/groups/${groupId}`, method: 'DELETE' },
      { path: `/api/groups/${groupId}`, method: 'POST' },
      { path: `/api/groups/${groupId}/delete`, method: 'POST' },
      { path: `/api/groups/${groupId}/delete`, method: 'DELETE' },
      { path: `/api/groups/delete/${groupId}`, method: 'POST' },
      { path: `/api/groups/delete/${groupId}`, method: 'DELETE' },
    ]

    let lastError = null
    for (const attempt of attempts) {
      try {
        return await request(attempt.path, {
          method: attempt.method,
          body: JSON.stringify(payload),
        })
      } catch (error) {
        lastError = error
        if (!/route not found|request failed/i.test(error.message)) {
          throw error
        }
      }
    }

    throw lastError || new Error('Request failed')
  },

  getGroupActivities: (groupId, userId) =>
    request(`/api/groups/${groupId}/activities?userId=${userId}`),

  getGroupExpenses: (groupId, userId) =>
    request(`/api/expenses/group/${groupId}?userId=${userId}`),

  getGroupBalance: (groupId, userId) =>
    request(`/api/expenses/group/${groupId}/balances?userId=${userId}`),

  createExpense: (payload) =>
    request('/api/expenses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  settleExpenseShare: (expenseId, payload) =>
    request(`/api/expenses/${expenseId}/settle`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getUserProfile: (userId) => request(`/api/users/${userId}`),

  updateUserProfile: (userId, payload) =>
    request(`/api/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
}
