import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'

const defaultExpenseForm = {
  description: '',
  amount: '',
  currency: 'USD',
  splitType: 'equal',
  paidBy: '',
}

const ACTIVITY_PAGE_SIZE = 6
const LIVE_SYNC_INTERVAL_MS = 15000

const DashboardPage = () => {
  const { user, logout } = useAuth()
  const userId = String(user?._id || '')

  const [activeMenu, setActiveMenu] = useState('home')
  const [groups, setGroups] = useState([])
  const [profilesById, setProfilesById] = useState({})
  const [activeGroupId, setActiveGroupId] = useState('')
  const [groupExpensesMap, setGroupExpensesMap] = useState({})
  const [groupActivitiesMap, setGroupActivitiesMap] = useState({})
  const [groupBalancesMap, setGroupBalancesMap] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const [groupForm, setGroupForm] = useState({ name: '', description: '' })
  const [inviteEmail, setInviteEmail] = useState('')
  const [expenseForm, setExpenseForm] = useState(defaultExpenseForm)
  const [selectedSplitUsers, setSelectedSplitUsers] = useState([])
  const [splitValues, setSplitValues] = useState({})
  const [profileForm, setProfileForm] = useState({ name: '', email: '' })
  const [groupWorkspaceView, setGroupWorkspaceView] = useState('list')
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false)
  const [showCreateExpenseModal, setShowCreateExpenseModal] = useState(false)
  const [showDeleteBlockedModal, setShowDeleteBlockedModal] = useState(false)
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false)
  const [groupSearch, setGroupSearch] = useState('')
  const [activityPage, setActivityPage] = useState(1)

  const renderModal = (content) => createPortal(content, document.body)

  const activeGroup = useMemo(
    () => groups.find((group) => group._id === activeGroupId) || null,
    [groups, activeGroupId],
  )

  const groupNameById = useMemo(() => {
    const out = {}
    for (const group of groups) {
      out[group._id] = group.name
    }
    return out
  }, [groups])

  const groupMembers = useMemo(() => {
    if (!activeGroup) return []
    return activeGroup.members
      .map((member) => {
        const userId = String(member.userId)
        return {
          userId,
          role: member.role,
          name: profilesById[userId]?.name || 'Member',
          email: profilesById[userId]?.email || '',
        }
      })
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [activeGroup, profilesById])

  const activeGroupExpenses = useMemo(
    () => groupExpensesMap[activeGroupId] || [],
    [groupExpensesMap, activeGroupId],
  )
  const activeGroupActivities = useMemo(
    () => groupActivitiesMap[activeGroupId] || [],
    [groupActivitiesMap, activeGroupId],
  )
  const activeGroupBalance = useMemo(
    () => groupBalancesMap[activeGroupId] || null,
    [groupBalancesMap, activeGroupId],
  )

  const isActiveGroupCreator = useMemo(
    () => Boolean(activeGroup && userId && String(activeGroup.createdBy) === userId),
    [activeGroup, userId],
  )

  const activeGroupHasPendingSettlements = useMemo(
    () => activeGroupExpenses.some((expense) => expense.splits.some((split) => split.status === 'owed')),
    [activeGroupExpenses],
  )

  const filteredGroups = useMemo(() => {
    const query = groupSearch.trim().toLowerCase()
    if (!query) {
      return groups
    }

    return groups.filter((group) => {
      const name = String(group.name || '').toLowerCase()
      const description = String(group.description || '').toLowerCase()
      return name.includes(query) || description.includes(query)
    })
  }, [groupSearch, groups])

  const stats = useMemo(() => {
    if (!userId) {
      return {
        totalOwed: 0,
        totalToReceive: 0,
        netBalance: 0,
        groupsCount: groups.length,
        unsettledCount: 0,
      }
    }

    let totalOwed = 0
    let totalToReceive = 0
    let unsettledCount = 0

    for (const expenseList of Object.values(groupExpensesMap)) {
      for (const expense of expenseList) {
        const mySplit = expense.splits.find((split) => String(split.userId) === userId)

        if (mySplit && mySplit.status === 'owed') {
          totalOwed += Number(mySplit.amount || 0)
          unsettledCount += 1
        }

        if (String(expense.paidBy) === userId) {
          for (const split of expense.splits) {
            if (String(split.userId) !== userId && split.status === 'owed') {
              totalToReceive += Number(split.amount || 0)
            }
          }
        }
      }
    }

    return {
      totalOwed,
      totalToReceive,
      netBalance: totalToReceive - totalOwed,
      groupsCount: groups.length,
      unsettledCount,
    }
  }, [groupExpensesMap, groups.length, userId])

  const activeGroupStats = useMemo(() => {
    if (!userId) {
      return {
        totalOwed: 0,
        totalToReceive: 0,
        netBalance: 0,
        unsettledCount: 0,
      }
    }

    let totalOwed = 0
    let totalToReceive = 0
    let unsettledCount = 0

    for (const expense of activeGroupExpenses) {
      const mySplit = expense.splits.find((split) => String(split.userId) === userId)

      if (mySplit && mySplit.status === 'owed') {
        totalOwed += Number(mySplit.amount || 0)
        unsettledCount += 1
      }

      if (String(expense.paidBy) === userId) {
        for (const split of expense.splits) {
          if (String(split.userId) !== userId && split.status === 'owed') {
            totalToReceive += Number(split.amount || 0)
          }
        }
      }
    }

    return {
      totalOwed,
      totalToReceive,
      netBalance: totalToReceive - totalOwed,
      unsettledCount,
    }
  }, [activeGroupExpenses, userId])

  const pendingPayments = useMemo(() => {
    if (!userId) return []

    const list = []
    for (const [groupId, expenseList] of Object.entries(groupExpensesMap)) {
      for (const expense of expenseList) {
        const mySplit = expense.splits.find((split) => String(split.userId) === userId)
        if (mySplit && mySplit.status === 'owed') {
          list.push({
            expenseId: expense._id,
            groupId,
            groupName: groupNameById[groupId] || 'Group',
            description: expense.description,
            amount: Number(mySplit.amount || 0),
            currency: expense.currency,
            paidToName: profilesById[String(expense.paidBy)]?.name || 'Member',
          })
        }
      }
    }

    return list.sort((a, b) => b.amount - a.amount)
  }, [groupExpensesMap, groupNameById, profilesById, userId])

  const pendingReceivements = useMemo(() => {
    if (!userId) return []

    const list = []
    for (const [groupId, expenseList] of Object.entries(groupExpensesMap)) {
      for (const expense of expenseList) {
        if (String(expense.paidBy) !== userId) continue

        for (const split of expense.splits) {
          const splitUserId = String(split.userId)
          if (splitUserId === userId || split.status !== 'owed') continue

          list.push({
            expenseId: expense._id,
            splitUserId,
            groupId,
            groupName: groupNameById[groupId] || 'Group',
            description: expense.description,
            amount: Number(split.amount || 0),
            currency: expense.currency,
            fromName: profilesById[splitUserId]?.name || 'Member',
          })
        }
      }
    }

    return list.sort((a, b) => b.amount - a.amount)
  }, [groupExpensesMap, groupNameById, profilesById, userId])

  const activityFeed = useMemo(() => {
    const collected = []

    for (const [groupId, activities] of Object.entries(groupActivitiesMap)) {
      for (const item of activities) {
        const actor = String(item.actorUserId || '')
        const target = String(item.targetUserId || '')
        if (actor === userId || target === userId) {
          collected.push({
            ...item,
            groupName: groupNameById[groupId] || 'Group',
          })
        }
      }
    }

    return collected.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }, [groupActivitiesMap, groupNameById, userId])

  const activityTotalPages = useMemo(
    () => Math.max(1, Math.ceil(activityFeed.length / ACTIVITY_PAGE_SIZE)),
    [activityFeed.length],
  )

  const paginatedActivityFeed = useMemo(() => {
    const startIndex = (activityPage - 1) * ACTIVITY_PAGE_SIZE
    return activityFeed.slice(startIndex, startIndex + ACTIVITY_PAGE_SIZE)
  }, [activityFeed, activityPage])

  useEffect(() => {
    setActivityPage((currentPage) => Math.min(currentPage, activityTotalPages))
  }, [activityTotalPages])

  const refreshSingleGroup = async (groupId) => {
    if (!groupId || !userId) return

    const [expenseData, activityData, balanceData] = await Promise.all([
      api.getGroupExpenses(groupId, userId),
      api.getGroupActivities(groupId, userId),
      api.getGroupBalance(groupId, userId),
    ])

    setGroupExpensesMap((current) => ({ ...current, [groupId]: expenseData }))
    setGroupActivitiesMap((current) => ({ ...current, [groupId]: activityData }))
    setGroupBalancesMap((current) => ({ ...current, [groupId]: balanceData }))
  }

  const loadWorkspace = useCallback(async () => {
    if (!userId) return

    const data = await api.getUserGroups(userId)
    setGroups(data)

    if (!activeGroupId && data.length) {
      setActiveGroupId(data[0]._id)
    }

    if (activeGroupId && !data.some((group) => group._id === activeGroupId)) {
      setActiveGroupId(data[0]?._id || '')
    }

    const ids = [...new Set(data.flatMap((group) => group.members.map((member) => String(member.userId))))]
    const profileEntries = await Promise.all(
      ids.map(async (id) => {
        try {
          const profile = await api.getUserProfile(id)
          return [id, profile]
        } catch {
          return [id, { name: 'Member', email: '' }]
        }
      }),
    )
    setProfilesById(Object.fromEntries(profileEntries))

    const bundleEntries = await Promise.all(
      data.map(async (group) => {
        const [expenseData, activityData, balanceData] = await Promise.all([
          api.getGroupExpenses(group._id, userId),
          api.getGroupActivities(group._id, userId),
          api.getGroupBalance(group._id, userId),
        ])

        return [group._id, { expenseData, activityData, balanceData }]
      }),
    )

    const nextExpensesMap = {}
    const nextActivitiesMap = {}
    const nextBalancesMap = {}

    for (const [groupId, bundle] of bundleEntries) {
      nextExpensesMap[groupId] = bundle.expenseData
      nextActivitiesMap[groupId] = bundle.activityData
      nextBalancesMap[groupId] = bundle.balanceData
    }

    setGroupExpensesMap(nextExpensesMap)
    setGroupActivitiesMap(nextActivitiesMap)
    setGroupBalancesMap(nextBalancesMap)

    if (user) {
      setProfileForm({
        name: user.name || '',
        email: user.email || '',
      })
    }
  }, [activeGroupId, user, userId])

  useEffect(() => {
    const bootstrapDashboard = async () => {
      setLoading(true)
      setError('')
      try {
        await loadWorkspace()
      } catch (bootstrapError) {
        setError(bootstrapError.message)
      } finally {
        setLoading(false)
      }
    }

    bootstrapDashboard()
  }, [loadWorkspace])

  useEffect(() => {
    if (!userId) return

    const syncWorkspace = async () => {
      if (loading) return
      try {
        await loadWorkspace()
      } catch {
        // Keep background sync silent.
      }
    }

    const onWindowFocus = () => {
      syncWorkspace()
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncWorkspace()
      }
    }

    window.addEventListener('focus', onWindowFocus)
    document.addEventListener('visibilitychange', onVisibilityChange)

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncWorkspace()
      }
    }, LIVE_SYNC_INTERVAL_MS)

    return () => {
      window.removeEventListener('focus', onWindowFocus)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.clearInterval(intervalId)
    }
  }, [loadWorkspace, loading, userId])

  useEffect(() => {
    if (!groupMembers.length) return

    const ids = groupMembers.map((member) => member.userId)
    setSelectedSplitUsers(ids)

    const defaultSplitValues = {}
    for (const member of groupMembers) {
      defaultSplitValues[member.userId] = ''
    }

    setSplitValues(defaultSplitValues)
    setExpenseForm((current) => ({
      ...current,
      paidBy: ids.includes(current.paidBy) ? current.paidBy : userId || ids[0],
    }))
  }, [activeGroupId, groupMembers, userId])

  const handleCreateGroup = async (event) => {
    event.preventDefault()
    if (!userId) return

    setLoading(true)
    setError('')
    setFeedback('')

    try {
      await api.createGroup({
        ...groupForm,
        createdBy: userId,
        memberIds: [],
      })
      setFeedback('Group created successfully.')
      setGroupForm({ name: '', description: '' })
      await loadWorkspace()
      setActiveMenu('groups')
      setGroupWorkspaceView('list')
      setShowCreateGroupModal(false)
    } catch (createError) {
      setError(createError.message)
    } finally {
      setLoading(false)
    }
  }

  const handleInvite = async (event) => {
    event.preventDefault()
    if (!activeGroupId || !userId) return

    setLoading(true)
    setError('')
    setFeedback('')

    try {
      await api.inviteToGroupByEmail(activeGroupId, {
        email: inviteEmail,
        addedBy: userId,
      })
      setInviteEmail('')
      setFeedback('Invite sent. If this email is registered, user was added to the group.')
      await loadWorkspace()
    } catch (inviteError) {
      setError(inviteError.message)
    } finally {
      setLoading(false)
    }
  }

  const buildSplitsData = () => {
    if (expenseForm.splitType === 'equal') {
      return selectedSplitUsers.map((userId) => ({ userId }))
    }

    if (expenseForm.splitType === 'percentage') {
      return selectedSplitUsers.map((userId) => ({
        userId,
        percentage: Number(splitValues[userId] || 0),
      }))
    }

    return selectedSplitUsers.map((userId) => ({
      userId,
      amount: Number(splitValues[userId] || 0),
    }))
  }

  const handleCreateExpense = async (event) => {
    event.preventDefault()
    if (!activeGroupId || !userId) return

    setLoading(true)
    setError('')
    setFeedback('')

    try {
      const payload = {
        groupId: activeGroupId,
        description: expenseForm.description,
        amount: Number(expenseForm.amount),
        currency: expenseForm.currency,
        paidBy: expenseForm.paidBy || userId,
        createdBy: userId,
        splitType: expenseForm.splitType,
        splitsData: buildSplitsData(),
      }

      await api.createExpense(payload)
      setExpenseForm((current) => ({ ...defaultExpenseForm, paidBy: current.paidBy || userId }))
      setSelectedSplitUsers(groupMembers.map((member) => member.userId))
      setSplitValues({})
      setFeedback('Expense created successfully.')
      await refreshSingleGroup(activeGroupId)
      setShowCreateExpenseModal(false)
    } catch (expenseError) {
      setError(expenseError.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSettle = async (expenseId, groupId = activeGroupId) => {
    if (!userId || !groupId) return
    setLoading(true)
    setError('')
    setFeedback('')

    try {
      await api.settleExpenseShare(expenseId, {
        userId,
        settledBy: userId,
      })
      setFeedback('Payment marked as settled.')
      await refreshSingleGroup(groupId)
    } catch (settleError) {
      setError(settleError.message)
    } finally {
      setLoading(false)
    }
  }

  const onSplitTypeChange = (splitType) => {
    setExpenseForm((current) => ({ ...current, splitType }))
  }

  const handleDeleteGroupPress = () => {
    if (!isActiveGroupCreator) return

    if (activeGroupHasPendingSettlements) {
      setShowDeleteBlockedModal(true)
      return
    }

    setShowDeleteConfirmModal(true)
  }

  const handleConfirmDeleteGroup = async () => {
    if (!activeGroupId || !userId || !isActiveGroupCreator) return

    setLoading(true)
    setError('')
    setFeedback('')

    try {
      await api.deleteGroup(activeGroupId, { userId })
      setShowDeleteConfirmModal(false)
      setGroupWorkspaceView('list')
      setShowCreateExpenseModal(false)
      setFeedback('Group deleted successfully.')
      await loadWorkspace()
    } catch (deleteError) {
      setShowDeleteConfirmModal(false)
      if (/settle all pending payments/i.test(deleteError.message)) {
        setShowDeleteBlockedModal(true)
      } else {
        setError(deleteError.message)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleProfileUpdate = async (event) => {
    event.preventDefault()
    if (!userId) return

    setLoading(true)
    setError('')
    setFeedback('')

    try {
      const updated = await api.updateUserProfile(userId, profileForm)
      setProfilesById((current) => ({ ...current, [userId]: updated }))
      setFeedback('Profile updated successfully.')
    } catch (updateError) {
      setError(updateError.message)
    } finally {
      setLoading(false)
    }
  }

  const menuItems = [
    { key: 'home', label: 'Home' },
    { key: 'groups', label: 'Groups' },
    { key: 'activity', label: 'Activity' },
    { key: 'profile', label: 'Profile' },
  ]

  const handleMenuClick = (key) => {
    setActiveMenu(key)

    if (key === 'groups') {
      setGroupWorkspaceView('list')
    }

    if (key === 'activity') {
      setActivityPage(1)
    }
  }

  const formatMoney = (value, currency = 'USD') => {
    const amount = Number(value || 0)
    return `${amount.toFixed(2)} ${currency}`
  }

  const getOpenGroupPosition = (groupId) => {
    const expenseList = groupExpensesMap[groupId] || []

    let toPay = 0
    let toReceive = 0

    for (const expense of expenseList) {
      const paidBy = String(expense.paidBy || '')

      for (const split of expense.splits || []) {
        const splitUserId = String(split.userId || '')
        const splitStatus = split.status
        const splitAmount = Number(split.amount || 0)

        if (splitStatus !== 'owed') continue
        if (splitUserId === paidBy) continue

        if (splitUserId === userId) {
          toPay += splitAmount
        }

        if (paidBy === userId) {
          toReceive += splitAmount
        }
      }
    }

    return {
      toPay,
      toReceive,
      net: toReceive - toPay,
    }
  }

  const getGroupBalanceStatus = (groupId) => {
    const hasExpenseData = Object.prototype.hasOwnProperty.call(groupExpensesMap, groupId)
    if (!hasExpenseData) {
      return {
        status: 'neutral',
        label: 'Loading balance',
        helper: 'Syncing group totals',
      }
    }

    const position = getOpenGroupPosition(groupId)
    const net = Number(position.net || 0)

    if (net > 0.01) {
      return {
        status: 'positive',
        label: `You receive ${formatMoney(net)}`,
        helper: `Open receive ${formatMoney(position.toReceive)} • Open pay ${formatMoney(position.toPay)}`,
      }
    }

    if (net < -0.01) {
      return {
        status: 'negative',
        label: `You owe ${formatMoney(Math.abs(net))}`,
        helper: `Open receive ${formatMoney(position.toReceive)} • Open pay ${formatMoney(position.toPay)}`,
      }
    }

    return {
      status: 'neutral',
      label: 'Group settled',
      helper: `Open receive ${formatMoney(position.toReceive)} • Open pay ${formatMoney(position.toPay)}`,
    }
  }

  const openGroupDetails = (groupId) => {
    setActiveGroupId(groupId)
    setGroupWorkspaceView('detail')
  }

  const renderHome = () => (
    <section className="workspace-panel reveal reveal-2">
      <h2>Financial snapshot</h2>
      <p className="muted">A quick overview of what you owe and what you should receive.</p>

      <div className="stat-grid">
        <article className="stat-card">
          <p className="stat-label">Need to pay</p>
          <p className="stat-value">${stats.totalOwed.toFixed(2)}</p>
        </article>
        <article className="stat-card">
          <p className="stat-label">Need to receive</p>
          <p className="stat-value">${stats.totalToReceive.toFixed(2)}</p>
        </article>
        <article className="stat-card">
          <p className="stat-label">Net balance</p>
          <p className="stat-value">${stats.netBalance.toFixed(2)}</p>
        </article>
        <article className="stat-card">
          <p className="stat-label">Active groups</p>
          <p className="stat-value">{stats.groupsCount}</p>
        </article>
      </div>

      <div className="feed">
        <h3>Pending receivements</h3>
        {pendingReceivements.length === 0 ? <p className="muted">No pending receivements right now.</p> : null}
        {pendingReceivements.map((item) => (
          <article key={`${item.expenseId}-${item.splitUserId}`} className="feed-card">
            <p className="feed-title">{item.description}</p>
            <p className="muted">To receive from {item.fromName}</p>
            <p className="muted">{item.groupName} • {item.amount.toFixed(2)} {item.currency}</p>
          </article>
        ))}
      </div>

      <div className="feed">
        <h3>Pending payments</h3>
        {pendingPayments.length === 0 ? <p className="muted">No pending payments. You are all settled.</p> : null}
        {pendingPayments.map((item) => (
          <article key={item.expenseId} className="feed-card">
            <p className="feed-title">{item.description}</p>
            <p className="muted">Pay to {item.paidToName}</p>
            <p className="muted">{item.groupName} • {item.amount.toFixed(2)} {item.currency}</p>
            <button className="btn btn-small btn-pay" onClick={() => handleSettle(item.expenseId, item.groupId)} type="button">
              Register payment
            </button>
          </article>
        ))}
      </div>
    </section>
  )

  const renderGroups = () => (
    <section className="workspace-panel reveal reveal-2">
      <div className="groups-head">
        {groupWorkspaceView === 'list' ? (
          <>
            <div>
              <h2>Groups workspace</h2>
              <p className="muted">Manage all your groups in one place.</p>
            </div>
            <button type="button" className="btn btn-create" onClick={() => setShowCreateGroupModal(true)}>
              + Create New Group
            </button>
          </>
        ) : (
          <>
            <h2>{activeGroup?.name || 'Group'}</h2>
            <div className="groups-detail-actions">
              <button type="button" className="btn btn-small btn-back" onClick={() => setGroupWorkspaceView('list')}>
                Back to groups
              </button>
              <button type="button" className="btn btn-small btn-create" onClick={() => setShowCreateExpenseModal(true)}>
                + New expense
              </button>
            </div>
          </>
        )}
      </div>

      {groupWorkspaceView === 'list' ? (
        <>
          <div className="groups-toolbar">
            <input
              type="text"
              className="groups-search"
              placeholder="Search group by name or description"
              value={groupSearch}
              onChange={(event) => setGroupSearch(event.target.value)}
            />
            <div className="groups-summary-chip">Total groups: {groups.length}</div>
            <div className="groups-summary-chip">Showing: {filteredGroups.length}</div>
          </div>

          <div className="groups-grid-main">
          {groups.length === 0 ? (
            <p className="muted">No groups yet. Create your first group to start splitting expenses.</p>
          ) : null}
          {groups.length > 0 && filteredGroups.length === 0 ? (
            <p className="muted">No groups match your search.</p>
          ) : null}
          {filteredGroups.map((group) => {
            const groupBalance = groupBalancesMap[group._id]
            const groupBalanceStatus = getGroupBalanceStatus(group._id)
            return (
              <button key={group._id} type="button" className="group-card-main" onClick={() => openGroupDetails(group._id)}>
                <p className="group-card-title">{group.name}</p>
                <p className="muted">{group.description || 'No description yet.'}</p>
                <div className="group-card-footer">
                  <p className="muted">{group.members.length} members</p>
                  <span className="group-open-cta">Open workspace</span>
                </div>
                {groupBalance ? (
                  <div className="group-balance-box">
                    <div className="group-balance-topline">
                      <span className={`group-balance-dot ${groupBalanceStatus.status}`}></span>
                      <p className={`group-balance-label ${groupBalanceStatus.status}`}>{groupBalanceStatus.label}</p>
                    </div>
                    <p className="group-balance-helper">{groupBalanceStatus.helper}</p>
                  </div>
                ) : null}
              </button>
            )
          })}
          </div>
        </>
      ) : null}

      {groupWorkspaceView === 'detail' && activeGroup ? (
        <div className="group-detail-layout">
          <div className="group-inside-vertical">
            <div className="panel-block group-overview-block">
              <h3 className="panel-title">Group overview</h3>
              <p className="muted">Your current position in this group.</p>
              <div className="stat-grid group-stat-grid">
                <article className="stat-card">
                  <p className="stat-label">Need to pay</p>
                  <p className="stat-value">${activeGroupStats.totalOwed.toFixed(2)}</p>
                </article>
                <article className="stat-card">
                  <p className="stat-label">Need to receive</p>
                  <p className="stat-value">${activeGroupStats.totalToReceive.toFixed(2)}</p>
                </article>
                <article className="stat-card">
                  <p className="stat-label">Net balance</p>
                  <p className="stat-value">${activeGroupStats.netBalance.toFixed(2)}</p>
                </article>
                <article className="stat-card">
                  <p className="stat-label">Open settlements</p>
                  <p className="stat-value">{activeGroupStats.unsettledCount}</p>
                </article>
              </div>
            </div>

            <div className="panel-block">
              <h3 className="panel-title">Expenses history</h3>
              {activeGroupExpenses.length === 0 ? <p className="muted">No expenses yet.</p> : null}
              {activeGroupExpenses.map((expense) => {
                const mySplit = expense.splits.find((split) => String(split.userId) === userId)
                return (
                  <article key={expense._id} className="feed-card">
                    <p className="feed-title">{expense.description}</p>
                    <p className="muted">{expense.amount} {expense.currency} • {expense.splitType}</p>
                    {mySplit && mySplit.status === 'owed' ? (
                      <button
                        className="btn btn-small btn-pay"
                        onClick={() => handleSettle(expense._id, activeGroupId)}
                        type="button"
                      >
                        Register payment
                      </button>
                    ) : null}
                  </article>
                )
              })}
            </div>

            <div className="panel-block">
              <h3 className="panel-title">Activity history</h3>
              {activeGroupActivities.length === 0 ? <p className="muted">No activities yet.</p> : null}
              {activeGroupActivities.map((activity) => (
                <article key={activity._id} className="feed-card activity-card">
                  <p className="feed-title">{activity.message}</p>
                  <p className="muted">{new Date(activity.createdAt).toLocaleString()}</p>
                </article>
              ))}
            </div>

            <div className="panel-block">
              <h3>Invite friends</h3>
              <form className="stack-form" onSubmit={handleInvite}>
                <input
                  type="email"
                  placeholder="friend@email.com"
                  value={inviteEmail}
                  onChange={(event) => setInviteEmail(event.target.value)}
                  required
                />
                <button type="submit" className="btn btn-invite" disabled={loading}>Send invite</button>
              </form>

              <div className="member-list">
                <h3 className="panel-title">Members</h3>
                {groupMembers.map((member) => (
                  <p key={member.userId} className="member-line">
                    <strong>{member.name}</strong> <span className="muted">({member.role})</span>
                  </p>
                ))}
              </div>

              {activeGroupBalance ? (
                <div className="balance-card">
                  <div className="group-balance-topline detail-balance-head">
                    <span className={`group-balance-dot ${getGroupBalanceStatus(activeGroupId).status}`}></span>
                    <p className="group-card-meta">{getGroupBalanceStatus(activeGroupId).label}</p>
                  </div>
                  <p><strong>Paid:</strong> {activeGroupBalance.totalPaid}</p>
                  <p><strong>Owed:</strong> {activeGroupBalance.totalOwed}</p>
                  <p><strong>Net:</strong> {activeGroupBalance.netBalance}</p>
                  <p className="muted">{activeGroupBalance.summary}</p>
                </div>
              ) : null}
            </div>

            {isActiveGroupCreator ? (
              <div className="groups-detail-footer-actions">
                <button type="button" className="btn btn-small btn-danger" onClick={handleDeleteGroupPress}>
                  Delete group
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {showCreateGroupModal ? renderModal(
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Create group modal">
          <div className="modal-card">
            <h3>Create new group</h3>
            <form className="stack-form" onSubmit={handleCreateGroup}>
              <input
                type="text"
                placeholder="Group name"
                value={groupForm.name}
                onChange={(event) => setGroupForm((current) => ({ ...current, name: event.target.value }))}
                required
              />
              <input
                type="text"
                placeholder="Description"
                value={groupForm.description}
                onChange={(event) => setGroupForm((current) => ({ ...current, description: event.target.value }))}
              />
              <div className="modal-actions">
                <button type="button" className="btn btn-cancel" onClick={() => setShowCreateGroupModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-create" disabled={loading}>Create group</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {showDeleteBlockedModal ? renderModal(
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Delete group blocked modal">
          <div className="modal-card">
            <h3>Cannot delete group</h3>
            <p className="muted">
              Settle all pending payments and receivements before deleting this group.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn btn-cancel" onClick={() => setShowDeleteBlockedModal(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {showDeleteConfirmModal ? renderModal(
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Delete group confirmation modal">
          <div className="modal-card">
            <h3>You sure?</h3>
            <p className="muted">
              This group will be removed from all members workspaces and no one will be able to access it anymore.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn btn-cancel" onClick={() => setShowDeleteConfirmModal(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={handleConfirmDeleteGroup} disabled={loading}>
                Delete group
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {showCreateExpenseModal && activeGroup ? renderModal(
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Create expense modal">
          <div className="modal-card modal-large">
            <h3>Create expense in {activeGroup.name}</h3>
            <form className="stack-form" onSubmit={handleCreateExpense}>
              <input
                type="text"
                placeholder="Description"
                value={expenseForm.description}
                onChange={(event) => setExpenseForm((current) => ({ ...current, description: event.target.value }))}
                required
              />

              <div className="row-2">
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Amount"
                  value={expenseForm.amount}
                  onChange={(event) => setExpenseForm((current) => ({ ...current, amount: event.target.value }))}
                  required
                />
                <input
                  type="text"
                  maxLength={3}
                  placeholder="Currency"
                  value={expenseForm.currency}
                  onChange={(event) =>
                    setExpenseForm((current) => ({ ...current, currency: event.target.value.toUpperCase() }))
                  }
                  required
                />
              </div>

              <label>Paid by</label>
              <select
                value={expenseForm.paidBy}
                onChange={(event) => setExpenseForm((current) => ({ ...current, paidBy: event.target.value }))}
              >
                {groupMembers.map((member) => (
                  <option key={member.userId} value={member.userId}>{member.name}</option>
                ))}
              </select>

              <label>Split mode</label>
              <div className="split-switch">
                {['equal', 'percentage', 'exact'].map((type) => (
                  <button
                    key={type}
                    type="button"
                    className={expenseForm.splitType === type ? 'switch active' : 'switch'}
                    onClick={() => onSplitTypeChange(type)}
                  >
                    {type}
                  </button>
                ))}
              </div>

              <div className="member-grid">
                {groupMembers.map((member) => {
                  const checked = selectedSplitUsers.includes(member.userId)
                  return (
                    <label key={member.userId} className="member-pill">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => {
                          if (event.target.checked) {
                            setSelectedSplitUsers((current) => [...current, member.userId])
                          } else {
                            setSelectedSplitUsers((current) => current.filter((id) => id !== member.userId))
                          }
                        }}
                      />
                      <span>{member.name}</span>
                      {expenseForm.splitType !== 'equal' && checked ? (
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder={expenseForm.splitType === 'percentage' ? '%' : '$'}
                          value={splitValues[member.userId] || ''}
                          onChange={(event) =>
                            setSplitValues((current) => ({ ...current, [member.userId]: event.target.value }))
                          }
                        />
                      ) : null}
                    </label>
                  )
                })}
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-cancel" onClick={() => setShowCreateExpenseModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-create" disabled={loading || selectedSplitUsers.length === 0}>
                  Add expense
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  )

  const renderActivity = () => (
    <section className="workspace-panel reveal reveal-2">
      <h2>Your activity feed</h2>
      <p className="muted">Like an Instagram timeline, but for your money moves.</p>

      <div className="activity-grid">
        {activityFeed.length === 0 ? <p className="muted">No activity yet. Start by creating a group.</p> : null}
        {paginatedActivityFeed.map((activity) => (
          <article key={activity._id} className="feed-card activity-card">
            <p className="activity-group">{activity.groupName}</p>
            <p className="feed-title">{activity.message}</p>
            <p className="muted">{new Date(activity.createdAt).toLocaleString()}</p>
          </article>
        ))}
      </div>

      {activityFeed.length > 0 ? (
        <div className="activity-pagination">
          <p className="muted activity-pagination-meta">
            Page {activityPage} of {activityTotalPages} • {activityFeed.length} items
          </p>
          <div className="activity-pagination-actions">
            <button
              type="button"
              className="btn btn-small btn-outline"
              onClick={() => setActivityPage((currentPage) => Math.max(1, currentPage - 1))}
              disabled={activityPage === 1}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn btn-small btn-outline"
              onClick={() => setActivityPage((currentPage) => Math.min(activityTotalPages, currentPage + 1))}
              disabled={activityPage === activityTotalPages}
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )

  const renderProfile = () => (
    <section className="workspace-panel reveal reveal-2">
      <h2>Profile settings</h2>
      <p className="muted">Manage your account information and security basics.</p>

      <form className="stack-form profile-form" onSubmit={handleProfileUpdate}>
        <h3>Account details</h3>
        <label>Name</label>
        <input
          type="text"
          value={profileForm.name}
          onChange={(event) => setProfileForm((current) => ({ ...current, name: event.target.value }))}
          required
        />

        <label>Email</label>
        <input
          type="email"
          value={profileForm.email}
          onChange={(event) => setProfileForm((current) => ({ ...current, email: event.target.value }))}
          required
        />

        <button type="submit" className="btn btn-save" disabled={loading}>Save profile</button>
      </form>

      <div className="profile-meta">
        <p><strong>User ID:</strong> {userId || '-'}</p>
        <p><strong>Open groups:</strong> {groups.length}</p>
        <p><strong>Pending settlements:</strong> {stats.unsettledCount}</p>
      </div>
    </section>
  )

  const renderSection = () => {
    if (activeMenu === 'groups') return renderGroups()
    if (activeMenu === 'activity') return renderActivity()
    if (activeMenu === 'profile') return renderProfile()
    return renderHome()
  }

  return (
    <div className="page dashboard-page">
      <header className="topbar content-wrap reveal reveal-1">
        <div className="brand">splitwise clone | control center</div>
        <nav>
          <button className="btn btn-small btn-logout" onClick={logout} type="button">Logout</button>
        </nav>
      </header>

      <main className="content-wrap dashboard-shell">
        <aside className="dashboard-sidebar reveal reveal-1">
          <div>
            <p className="menu-kicker">Menu</p>
            <p className="sidebar-user">{profilesById[userId]?.name || user?.name || 'Member'}</p>
            <p className="muted">{profilesById[userId]?.email || user?.email || ''}</p>
          </div>

          <div className="menu-list">
            {menuItems.map((item) => (
              <button
                key={item.key}
                type="button"
                className={activeMenu === item.key ? 'menu-item active' : 'menu-item'}
                onClick={() => handleMenuClick(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </aside>

        <section className="dashboard-content">
          {renderSection()}
        </section>
      </main>

      {feedback ? <p className="status success">{feedback}</p> : null}
      {error ? <p className="status error">{error}</p> : null}
      {loading ? <p className="status">Syncing data...</p> : null}
    </div>
  )
}

export default DashboardPage
