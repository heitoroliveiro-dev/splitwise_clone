import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3001';
const ACTIVITY_PAGE_SIZE = 6;
const GROUP_ACTIVITY_PAGE_SIZE = 4;
const LIVE_SYNC_INTERVAL_MS = 15000;
const DEFAULT_EXPENSE_FORM = {
  description: '',
  amount: '',
  currency: 'USD',
  paidBy: '',
  splitType: 'equal',
};

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Request failed');
  }

  return data;
}

function AppContent() {
  const tabs = [
    { key: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
    { key: 'groups', label: 'Groups', icon: 'people-outline', activeIcon: 'people' },
    { key: 'activity', label: 'Activity', icon: 'pulse-outline', activeIcon: 'pulse' },
    { key: 'profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
  ];

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [authId, setAuthId] = useState('');
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [groups, setGroups] = useState([]);
  const [memberProfilesMap, setMemberProfilesMap] = useState({});
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [groupBalancesMap, setGroupBalancesMap] = useState({});
  const [groupActivitiesMap, setGroupActivitiesMap] = useState({});
  const [groupExpensesMap, setGroupExpensesMap] = useState({});
  const [activeTab, setActiveTab] = useState('home');
  const [groupsView, setGroupsView] = useState('list');
  const [activityPage, setActivityPage] = useState(1);
  const [groupActivityPage, setGroupActivityPage] = useState(1);
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [showAddExpenseForm, setShowAddExpenseForm] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showDeleteGroupBlockedModal, setShowDeleteGroupBlockedModal] = useState(false);
  const [showDeleteGroupConfirmModal, setShowDeleteGroupConfirmModal] = useState(false);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const [groupForm, setGroupForm] = useState({ name: '', description: '' });
  const [inviteEmail, setInviteEmail] = useState('');
  const [expenseForm, setExpenseForm] = useState(DEFAULT_EXPENSE_FORM);
  const [selectedSplitUserIds, setSelectedSplitUserIds] = useState([]);
  const [splitValues, setSplitValues] = useState({});
  const insets = useSafeAreaInsets();

  const canSubmit = useMemo(() => {
    if (mode === 'register') {
      return name.trim() && email.trim() && password.trim();
    }
    return email.trim() && password.trim();
  }, [mode, name, email, password]);

  const selectedGroup = useMemo(
    () => groups.find((group) => String(group._id) === String(selectedGroupId)) || null,
    [groups, selectedGroupId],
  );

  const selectedGroupMembers = useMemo(() => {
    if (!selectedGroup) return [];

    return (selectedGroup.members || []).map((member) => {
      const userId = String(member.userId);
      return {
        userId,
        role: member.role,
        name: memberProfilesMap[userId]?.name || 'Member',
      };
    });
  }, [selectedGroup, memberProfilesMap]);

  const selectedGroupBalance = useMemo(
    () => groupBalancesMap[selectedGroupId] || null,
    [groupBalancesMap, selectedGroupId],
  );

  const selectedGroupActivities = useMemo(
    () => groupActivitiesMap[selectedGroupId] || [],
    [groupActivitiesMap, selectedGroupId],
  );

  const selectedGroupExpenses = useMemo(
    () => groupExpensesMap[selectedGroupId] || [],
    [groupExpensesMap, selectedGroupId],
  );

  const selectedGroupMemberIds = useMemo(
    () => (selectedGroup?.members || []).map((member) => String(member.userId)),
    [selectedGroup],
  );

  const selectedGroupPayableExpenses = useMemo(() => {
    const myUserId = String(profile?._id || '');
    if (!myUserId) return [];

    return selectedGroupExpenses.filter((expense) =>
      expense.splits.some(
        (split) => String(split.userId) === myUserId && split.status === 'owed',
      ),
    );
  }, [profile?._id, selectedGroupExpenses]);

  const getOpenPositionFromExpenses = (expenses, myUserId) => {
    let toPay = 0;
    let toReceive = 0;

    for (const expense of expenses || []) {
      const paidByUserId = String(expense.paidBy || '');

      for (const split of expense.splits || []) {
        const splitUserId = String(split.userId || '');
        const splitStatus = split.status;
        const splitAmount = Number(split.amount || 0);

        if (splitStatus !== 'owed') continue;
        if (splitUserId === paidByUserId) continue;

        if (splitUserId === myUserId) {
          toPay += splitAmount;
        }

        if (paidByUserId === myUserId) {
          toReceive += splitAmount;
        }
      }
    }

    return {
      toPay,
      toReceive,
      net: toReceive - toPay,
    };
  };

  const selectedGroupPendingReceivements = useMemo(() => {
    const myUserId = String(profile?._id || '');
    if (!myUserId) return [];

    const list = [];

    for (const expense of selectedGroupExpenses) {
      if (String(expense.paidBy) !== myUserId) continue;

      for (const split of expense.splits) {
        const debtorId = String(split.userId || '');
        if (debtorId === myUserId || split.status !== 'owed') continue;

        list.push({
          expenseId: expense._id,
          splitUserId: debtorId,
          description: expense.description,
          amount: Number(split.amount || 0),
          currency: expense.currency,
          fromName: memberProfilesMap[debtorId]?.name || 'Member',
        });
      }
    }

    return list.sort((a, b) => b.amount - a.amount);
  }, [selectedGroupExpenses, memberProfilesMap, profile?._id]);

  const selectedGroupFinance = useMemo(() => {
    const myUserId = String(profile?._id || '');
    if (!myUserId) {
      return {
        toPay: 0,
        toReceive: 0,
        net: 0,
        totalPaid: 0,
        totalOwed: 0,
      };
    }

    const position = getOpenPositionFromExpenses(selectedGroupExpenses, myUserId);

    return {
      toPay: position.toPay,
      toReceive: position.toReceive,
      net: position.net,
      totalPaid: position.toReceive,
      totalOwed: position.toPay,
    };
  }, [profile?._id, selectedGroupExpenses]);

  const isSelectedGroupCreator = useMemo(() => {
    if (!selectedGroup || !profile?._id) return false;
    return String(selectedGroup.createdBy) === String(profile._id);
  }, [selectedGroup, profile?._id]);

  const selectedGroupHasPendingSettlements = useMemo(
    () => selectedGroupExpenses.some((expense) => expense.splits.some((split) => split.status === 'owed')),
    [selectedGroupExpenses],
  );

  const allActivityFeed = useMemo(() => {
    const merged = [];
    for (const [groupId, list] of Object.entries(groupActivitiesMap)) {
      const group = groups.find((item) => String(item._id) === String(groupId));
      const groupName = group?.name || 'Group';
      for (const activity of list) {
        merged.push({
          ...activity,
          groupName,
        });
      }
    }

    return merged.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [groupActivitiesMap, groups]);

  const pendingPayments = useMemo(() => {
    const myUserId = String(profile?._id || '');
    if (!myUserId) return [];

    const list = [];

    for (const [groupId, expenses] of Object.entries(groupExpensesMap)) {
      const groupName = groups.find((group) => String(group._id) === String(groupId))?.name || 'Group';

      for (const expense of expenses) {
        const mySplit = expense.splits.find(
          (split) => String(split.userId) === myUserId && split.status === 'owed',
        );

        if (mySplit) {
          const paidByUserId = String(expense.paidBy || '');
          list.push({
            expenseId: expense._id,
            groupId,
            groupName,
            description: expense.description,
            amount: Number(mySplit.amount || 0),
            currency: expense.currency,
            paidToName: memberProfilesMap[paidByUserId]?.name || 'Member',
          });
        }
      }
    }

    return list.sort((a, b) => b.amount - a.amount);
  }, [groupExpensesMap, groups, memberProfilesMap, profile?._id]);

  const pendingReceivements = useMemo(() => {
    const myUserId = String(profile?._id || '');
    if (!myUserId) return [];

    const list = [];

    for (const [groupId, expenses] of Object.entries(groupExpensesMap)) {
      const groupName = groups.find((group) => String(group._id) === String(groupId))?.name || 'Group';

      for (const expense of expenses) {
        if (String(expense.paidBy) !== myUserId) continue;

        for (const split of expense.splits) {
          const debtorId = String(split.userId || '');
          if (debtorId === myUserId || split.status !== 'owed') continue;

          list.push({
            expenseId: expense._id,
            splitUserId: debtorId,
            groupName,
            description: expense.description,
            amount: Number(split.amount || 0),
            currency: expense.currency,
            fromName: memberProfilesMap[debtorId]?.name || 'Member',
          });
        }
      }
    }

    return list.sort((a, b) => b.amount - a.amount);
  }, [groupExpensesMap, groups, memberProfilesMap, profile?._id]);

  const activityTotalPages = useMemo(
    () => Math.max(1, Math.ceil(allActivityFeed.length / ACTIVITY_PAGE_SIZE)),
    [allActivityFeed.length],
  );

  const paginatedAllActivityFeed = useMemo(() => {
    const startIndex = (activityPage - 1) * ACTIVITY_PAGE_SIZE;
    return allActivityFeed.slice(startIndex, startIndex + ACTIVITY_PAGE_SIZE);
  }, [allActivityFeed, activityPage]);

  const groupActivityTotalPages = useMemo(
    () => Math.max(1, Math.ceil(selectedGroupActivities.length / GROUP_ACTIVITY_PAGE_SIZE)),
    [selectedGroupActivities.length],
  );

  const paginatedSelectedGroupActivities = useMemo(() => {
    const startIndex = (groupActivityPage - 1) * GROUP_ACTIVITY_PAGE_SIZE;
    return selectedGroupActivities.slice(startIndex, startIndex + GROUP_ACTIVITY_PAGE_SIZE);
  }, [groupActivityPage, selectedGroupActivities]);

  useEffect(() => {
    setActivityPage((currentPage) => Math.min(currentPage, activityTotalPages));
  }, [activityTotalPages]);

  useEffect(() => {
    setGroupActivityPage((currentPage) => Math.min(currentPage, groupActivityTotalPages));
  }, [groupActivityTotalPages]);

  useEffect(() => {
    setGroupActivityPage(1);
  }, [selectedGroupId]);

  useEffect(() => {
    if (!token || !profile?._id) return;

    const syncDashboard = async () => {
      if (loading || dashboardLoading) return;
      try {
        await loadDashboardData(token, String(profile._id || ''), selectedGroupId);
      } catch {
        // Keep auto-sync silent and non-blocking.
      }
    };

    const appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        syncDashboard();
      }
    });

    const intervalId = setInterval(() => {
      if (AppState.currentState === 'active') {
        syncDashboard();
      }
    }, LIVE_SYNC_INTERVAL_MS);

    return () => {
      appStateSubscription.remove();
      clearInterval(intervalId);
    };
  }, [dashboardLoading, loading, profile?._id, selectedGroupId, token]);

  const dashboardTotals = useMemo(() => {
    const myUserId = String(profile?._id || '');
    if (!myUserId) {
      return {
        toPay: 0,
        toReceive: 0,
        net: 0,
        groupsCount: groups.length,
      };
    }

    let toPay = 0;
    let toReceive = 0;

    for (const expenses of Object.values(groupExpensesMap)) {
      const position = getOpenPositionFromExpenses(expenses, myUserId);
      toPay += position.toPay;
      toReceive += position.toReceive;
    }

    return {
      toPay,
      toReceive,
      net: toReceive - toPay,
      groupsCount: groups.length,
    };
  }, [groupExpensesMap, groups.length, profile?._id]);

  const clearNotice = () => {
    setMessage('');
    setError('');
  };

  const formatMoney = (value) => `$${Number(value || 0).toFixed(2)}`;

  const authRequest = (path, authToken, options = {}) =>
    request(path, {
      ...options,
      headers: {
        Authorization: `Bearer ${authToken}`,
        ...(options.headers || {}),
      },
    });

  const loadDashboardData = async (authToken, userId, preferredGroupId = '') => {
    setDashboardLoading(true);

    try {
      const userGroups = await authRequest(`/api/groups/user/${userId}`, authToken);
      setGroups(userGroups);

      const memberIds = [...new Set(
        userGroups.flatMap((group) => (group.members || []).map((member) => String(member.userId))),
      )];

      const profileEntries = await Promise.all(
        memberIds.map(async (memberId) => {
          try {
            const profileData = await authRequest(`/api/users/${memberId}`, authToken);
            return [memberId, profileData];
          } catch {
            return [memberId, { name: 'Member' }];
          }
        }),
      );

      setMemberProfilesMap(Object.fromEntries(profileEntries));

      const resolvedGroupId =
        preferredGroupId && userGroups.some((group) => String(group._id) === String(preferredGroupId))
          ? preferredGroupId
          : userGroups[0]?._id || '';

      setSelectedGroupId(String(resolvedGroupId || ''));

      if (!userGroups.length) {
        setGroupBalancesMap({});
        setGroupActivitiesMap({});
        setGroupExpensesMap({});
        return;
      }

      const bundleEntries = await Promise.all(
        userGroups.map(async (group) => {
          const groupId = String(group._id);
          const [balanceData, activityData, expenseData] = await Promise.all([
            authRequest(`/api/expenses/group/${groupId}/balances?userId=${userId}`, authToken),
            authRequest(`/api/groups/${groupId}/activities?userId=${userId}`, authToken),
            authRequest(`/api/expenses/group/${groupId}?userId=${userId}`, authToken),
          ]);

          return [groupId, { balanceData, activityData, expenseData }];
        }),
      );

      const nextBalances = {};
      const nextActivities = {};
      const nextExpenses = {};

      for (const [groupId, bundle] of bundleEntries) {
        nextBalances[groupId] = bundle.balanceData;
        nextActivities[groupId] = bundle.activityData;
        nextExpenses[groupId] = bundle.expenseData;
      }

      setGroupBalancesMap(nextBalances);
      setGroupActivitiesMap(nextActivities);
      setGroupExpensesMap(nextExpenses);
    } finally {
      setDashboardLoading(false);
    }
  };

  const refreshGroupData = async (groupId) => {
    if (!token || !profile?._id || !groupId) return;

    const userId = String(profile._id);
    const resolvedGroupId = String(groupId);

    const [balanceData, activityData, expenseData] = await Promise.all([
      authRequest(`/api/expenses/group/${resolvedGroupId}/balances?userId=${userId}`, token),
      authRequest(`/api/groups/${resolvedGroupId}/activities?userId=${userId}`, token),
      authRequest(`/api/expenses/group/${resolvedGroupId}?userId=${userId}`, token),
    ]);

    setGroupBalancesMap((current) => ({ ...current, [resolvedGroupId]: balanceData }));
    setGroupActivitiesMap((current) => ({ ...current, [resolvedGroupId]: activityData }));
    setGroupExpensesMap((current) => ({ ...current, [resolvedGroupId]: expenseData }));
  };

  const refreshSelectedGroupData = async () => {
    if (!selectedGroupId) return;
    await refreshGroupData(selectedGroupId);
  };

  const handleRegister = async () => {
    setLoading(true);
    clearNotice();

    try {
      await request('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      });
      setMessage('Account created. You can log in now.');
      setMode('login');
      setPassword('');
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    setLoading(true);
    clearNotice();

    try {
      const authData = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const nextToken = authData.token;
      const nextAuthId = String(authData.authId || authData.userId || '');

      if (!nextToken || !nextAuthId) {
        throw new Error('Invalid login response from server');
      }

      const userProfile = await authRequest('/api/users/me', nextToken);

      setToken(nextToken);
      setAuthId(nextAuthId);
      setProfile(userProfile);
      setActiveTab('home');
      setGroupsView('list');
      await loadDashboardData(nextToken, String(userProfile._id || ''));
      setPassword('');
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  };

  const refreshProfile = async () => {
    if (!token || !profile?._id) return;
    setLoading(true);
    clearNotice();

    try {
      const userProfile = await authRequest('/api/users/me', token);
      setProfile(userProfile);
      await loadDashboardData(token, String(userProfile._id || ''), selectedGroupId);
      setMessage('Profile updated.');
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setToken('');
    setAuthId('');
    setProfile(null);
    setGroups([]);
    setMemberProfilesMap({});
    setSelectedGroupId('');
    setGroupBalancesMap({});
    setGroupActivitiesMap({});
    setGroupExpensesMap({});
    setShowCreateGroupModal(false);
    setShowAddExpenseForm(false);
    setShowInviteModal(false);
    setShowDeleteGroupBlockedModal(false);
    setShowDeleteGroupConfirmModal(false);
    setGroupForm({ name: '', description: '' });
    setInviteEmail('');
    setExpenseForm(DEFAULT_EXPENSE_FORM);
    setSelectedSplitUserIds([]);
    setSplitValues({});
    setActiveTab('home');
    setGroupsView('list');
    setMessage('Logged out.');
    setError('');
  };

  useEffect(() => {
    if (!selectedGroupMembers.length) {
      setSelectedSplitUserIds([]);
      setSplitValues({});
      return;
    }

    const memberIds = selectedGroupMembers.map((member) => member.userId);
    setSelectedSplitUserIds(memberIds);

    const defaults = {};
    memberIds.forEach((memberId) => {
      defaults[memberId] = '';
    });
    setSplitValues(defaults);

    setExpenseForm((current) => {
      const fallbackPaidBy = memberIds.includes(String(profile?._id || ''))
        ? String(profile?._id || '')
        : memberIds[0];

      return {
        ...current,
        paidBy: memberIds.includes(current.paidBy) ? current.paidBy : fallbackPaidBy,
      };
    });
  }, [profile?._id, selectedGroupMembers]);

  const handleCreateExpense = async () => {
    if (!token || !profile?._id || !selectedGroupId) return;
    if (!expenseForm.description.trim() || !expenseForm.amount) {
      setError('Description and amount are required');
      return;
    }

    if (!selectedGroupMemberIds.length) {
      setError('This group has no members to split this expense');
      return;
    }

    if (!selectedSplitUserIds.length) {
      setError('Select at least one member to split this expense');
      return;
    }

    const totalAmount = Number(expenseForm.amount || 0);
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      setError('Amount must be greater than zero');
      return;
    }

    const splitType = expenseForm.splitType || 'equal';

    const buildSplitsData = () => {
      if (splitType === 'equal') {
        return selectedSplitUserIds.map((userId) => ({ userId }));
      }

      if (splitType === 'percentage') {
        return selectedSplitUserIds.map((userId) => ({
          userId,
          percentage: Number(splitValues[userId] || 0),
        }));
      }

      return selectedSplitUserIds.map((userId) => ({
        userId,
        amount: Number(splitValues[userId] || 0),
      }));
    };

    const splitsData = buildSplitsData();

    if (splitType === 'percentage') {
      const percentageTotal = splitsData.reduce((sum, split) => sum + Number(split.percentage || 0), 0);
      if (Math.abs(percentageTotal - 100) > 0.01) {
        setError('For percentage split, selected members must sum exactly 100%');
        return;
      }
    }

    if (splitType === 'exact') {
      const exactTotal = splitsData.reduce((sum, split) => sum + Number(split.amount || 0), 0);
      if (Math.abs(exactTotal - totalAmount) > 0.01) {
        setError('For exact split, split amounts must match the expense total');
        return;
      }
    }

    if (!expenseForm.paidBy) {
      setError('Select who paid for this expense');
      return;
    }

    setLoading(true);
    clearNotice();

    try {
      await authRequest('/api/expenses', token, {
        method: 'POST',
        body: JSON.stringify({
          groupId: selectedGroupId,
          description: expenseForm.description.trim(),
          amount: totalAmount,
          currency: String(expenseForm.currency || 'USD').toUpperCase(),
          paidBy: String(expenseForm.paidBy),
          createdBy: String(profile._id),
          splitType,
          splitsData,
        }),
      });

      await refreshSelectedGroupData();
      setExpenseForm(DEFAULT_EXPENSE_FORM);
      setSelectedSplitUserIds(selectedGroupMemberIds);
      setSplitValues({});
      setShowAddExpenseForm(false);
      setMessage('Expense added successfully');
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async () => {
    if (!token || !profile?._id) return;
    if (!groupForm.name.trim()) {
      setError('Group name is required');
      return;
    }

    setLoading(true);
    clearNotice();

    try {
      await authRequest('/api/groups', token, {
        method: 'POST',
        body: JSON.stringify({
          name: groupForm.name.trim(),
          description: groupForm.description.trim(),
          createdBy: String(profile._id),
          memberIds: [],
        }),
      });

      setShowCreateGroupModal(false);
      setGroupForm({ name: '', description: '' });
      await loadDashboardData(token, String(profile._id || ''));
      setGroupsView('list');
      setMessage('Group created successfully');
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSettleExpense = async (expenseId, groupId = selectedGroupId) => {
    if (!token || !profile?._id || !expenseId) return;

    setLoading(true);
    clearNotice();

    try {
      await authRequest(`/api/expenses/${expenseId}/settle`, token, {
        method: 'PATCH',
        body: JSON.stringify({
          userId: String(profile._id),
          settledBy: String(profile._id),
        }),
      });

      await refreshGroupData(groupId);
      setMessage('Payment marked as settled');
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  };

  const handleInviteGroupMemberByEmail = async () => {
    if (!token || !profile?._id || !selectedGroupId) return;
    if (!inviteEmail.trim()) {
      setError('Invite email is required');
      return;
    }

    setLoading(true);
    clearNotice();

    try {
      await authRequest(`/api/groups/${selectedGroupId}/invite-by-email`, token, {
        method: 'POST',
        body: JSON.stringify({
          email: inviteEmail.trim().toLowerCase(),
          addedBy: String(profile._id),
        }),
      });

      setShowInviteModal(false);
      setInviteEmail('');
      await loadDashboardData(token, String(profile._id || ''), selectedGroupId);
      setMessage('Invite sent successfully');
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteGroupPress = () => {
    if (!isSelectedGroupCreator) return;

    if (selectedGroupHasPendingSettlements) {
      setShowDeleteGroupBlockedModal(true);
      return;
    }

    setShowDeleteGroupConfirmModal(true);
  };

  const handleConfirmDeleteGroup = async () => {
    if (!token || !profile?._id || !selectedGroupId || !isSelectedGroupCreator) return;

    setLoading(true);
    clearNotice();

    try {
      const payload = { userId: String(profile._id) };
      const attempts = [
        { path: `/api/groups/${selectedGroupId}`, method: 'DELETE' },
        { path: `/api/groups/${selectedGroupId}`, method: 'POST' },
        { path: `/api/groups/${selectedGroupId}/delete`, method: 'POST' },
        { path: `/api/groups/${selectedGroupId}/delete`, method: 'DELETE' },
        { path: `/api/groups/delete/${selectedGroupId}`, method: 'POST' },
        { path: `/api/groups/delete/${selectedGroupId}`, method: 'DELETE' },
      ];

      let deleted = false;
      let lastError = null;

      for (const attempt of attempts) {
        try {
          await authRequest(attempt.path, token, {
            method: attempt.method,
            body: JSON.stringify(payload),
          });
          deleted = true;
          break;
        } catch (deleteError) {
          lastError = deleteError;
          if (!/route not found|request failed/i.test(deleteError.message)) {
            throw deleteError;
          }
        }
      }

      if (!deleted && lastError) {
        throw lastError;
      }

      setShowDeleteGroupConfirmModal(false);
      setShowDeleteGroupBlockedModal(false);
      setShowAddExpenseForm(false);
      setGroupsView('list');
      await loadDashboardData(token, String(profile._id || ''), '');
      setMessage('Group deleted successfully');
    } catch (submitError) {
      setShowDeleteGroupConfirmModal(false);
      if (/settle all pending payments/i.test(submitError.message)) {
        setShowDeleteGroupBlockedModal(true);
      } else {
        setError(submitError.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const isAuthenticated = Boolean(token && profile);

  const handlePullToRefresh = async () => {
    if (!token || !profile?._id || loading || dashboardLoading) return;

    setPullRefreshing(true);
    clearNotice();

    try {
      await loadDashboardData(token, String(profile._id || ''), selectedGroupId);
    } catch (refreshError) {
      setError(refreshError.message);
    } finally {
      setPullRefreshing(false);
    }
  };

  const renderHomeTab = () => (
    <>
      <Text style={styles.title}>Welcome, {profile?.name || 'Member'}</Text>
      <Text style={styles.meta}>{profile?.email || ''}</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Financial snapshot</Text>
        <View style={styles.statGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Need to pay</Text>
            <Text style={styles.statValue}>{formatMoney(dashboardTotals.toPay)}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Need to receive</Text>
            <Text style={styles.statValue}>{formatMoney(dashboardTotals.toReceive)}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Net</Text>
            <Text style={styles.statValue}>{formatMoney(dashboardTotals.net)}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Active groups</Text>
            <Text style={styles.statValue}>{dashboardTotals.groupsCount}</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Pending receivements</Text>
        {pendingReceivements.length === 0 ? (
          <Text style={styles.emptyText}>No pending receivements right now.</Text>
        ) : (
          pendingReceivements.map((item) => (
            <View key={`${item.expenseId}-${item.splitUserId}`} style={styles.activityCardSoft}>
              <Text style={styles.activityGroup}>{item.groupName}</Text>
              <Text style={styles.activityMessage}>{item.description}</Text>
              <Text style={styles.activityTime}>To receive from {item.fromName}</Text>
              <Text style={styles.activityTime}>{formatMoney(item.amount)} {item.currency}</Text>
            </View>
          ))
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Pending payments</Text>
        {pendingPayments.length === 0 ? (
          <Text style={styles.emptyText}>No pending payments. You are all settled.</Text>
        ) : (
          pendingPayments.map((item) => (
            <View key={item.expenseId} style={styles.activityCardSoft}>
              <Text style={styles.activityGroup}>{item.groupName}</Text>
              <Text style={styles.activityMessage}>{item.description}</Text>
              <Text style={styles.activityTime}>Pay to {item.paidToName}</Text>
              <Text style={styles.activityTime}>{formatMoney(item.amount)} {item.currency}</Text>
              <Pressable
                style={[styles.secondaryButton, loading && styles.buttonDisabled]}
                onPress={() => handleSettleExpense(item.expenseId, item.groupId)}
                disabled={loading}
              >
                <Text style={styles.secondaryButtonText}>Register payment</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>
    </>
  );

  const renderGroupsTab = () => (
    <>
      {groupsView === 'list' ? (
        <View style={styles.sectionNoDivider}>
          <View style={styles.groupListHeader}>
            <Text style={styles.sectionTitle}>Your groups</Text>
            <Pressable
              style={[styles.actionButtonCreate, styles.groupHeaderCreateButton, loading && styles.buttonDisabled]}
              onPress={() => setShowCreateGroupModal(true)}
              disabled={loading}
            >
              <Text style={styles.actionButtonCreateText}>Create group</Text>
            </Pressable>
          </View>
          {groups.length === 0 ? (
            <Text style={styles.emptyText}>No groups yet. Create your first group to get started.</Text>
          ) : (
            <View style={styles.groupVerticalList}>
              {groups.map((group) => {
                const myUserId = String(profile?._id || '');
                const hasExpenseData = Object.prototype.hasOwnProperty.call(groupExpensesMap, group._id);
                const groupPosition = hasExpenseData
                  ? getOpenPositionFromExpenses(groupExpensesMap[group._id] || [], myUserId)
                  : { net: 0, toPay: 0, toReceive: 0 };
                const net = Number(groupPosition.net || 0);
                const tone = net > 0.01 ? 'positive' : net < -0.01 ? 'negative' : 'neutral';

                return (
                  <Pressable
                    key={group._id}
                    style={styles.groupCard}
                    onPress={() => {
                      setSelectedGroupId(String(group._id));
                      setShowAddExpenseForm(false);
                      setGroupsView('detail');
                    }}
                  >
                    <Text style={styles.groupTitle}>{group.name}</Text>
                    <Text style={styles.groupMeta}>{group.members?.length || 0} members</Text>
                    <Text style={[styles.groupBalance, styles[`balance${tone}`]]}>
                      {!hasExpenseData
                        ? 'Syncing group balance...'
                        : net > 0.01
                        ? `You receive ${formatMoney(net)}`
                        : net < -0.01
                          ? `You owe ${formatMoney(Math.abs(net))}`
                          : 'Group settled'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      ) : null}

      {groupsView === 'detail' && selectedGroup ? (
        <View style={styles.section}>
          <View style={styles.groupTitleRow}>
            <Text style={styles.sectionTitle}>{selectedGroup.name}</Text>
            <Pressable
              style={[styles.actionButtonCreate, styles.groupHeaderActionButton, loading && styles.buttonDisabled]}
              onPress={() => setShowAddExpenseForm(true)}
              disabled={loading}
            >
              <Text style={styles.actionButtonCreateText}>Add expense</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionTitle}>Group overview</Text>

          <View style={styles.statGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Need to pay</Text>
              <Text style={styles.statValue}>{formatMoney(selectedGroupFinance.toPay)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Need to receive</Text>
              <Text style={styles.statValue}>{formatMoney(selectedGroupFinance.toReceive)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Net</Text>
              <Text style={styles.statValue}>{formatMoney(selectedGroupFinance.net)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Paid / Owed</Text>
              <Text style={styles.statValueSmall}>
                {formatMoney(selectedGroupFinance.totalPaid)} / {formatMoney(selectedGroupFinance.totalOwed)}
              </Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Your bills to pay</Text>
          {selectedGroupPayableExpenses.length === 0 ? (
            <Text style={styles.emptyText}>You do not owe anything in this group right now.</Text>
          ) : (
            selectedGroupPayableExpenses.map((expense) => {
              const owedSplit = expense.splits.find(
                (split) => String(split.userId) === String(profile?._id) && split.status === 'owed',
              );

              return (
                <View key={`owed-${expense._id}`} style={styles.expenseCard}>
                  <Text style={styles.activityMessage}>{expense.description}</Text>
                  <Text style={styles.activityTime}>
                    You owe {formatMoney(owedSplit?.amount || 0)} • {expense.currency}
                  </Text>

                  <Pressable
                    style={[styles.secondaryButton, loading && styles.buttonDisabled]}
                    onPress={() => handleSettleExpense(expense._id)}
                    disabled={loading}
                  >
                    <Text style={styles.secondaryButtonText}>Pay now</Text>
                  </Pressable>
                </View>
              );
            })
          )}

          <Text style={styles.sectionTitle}>Pending receivements</Text>
          {selectedGroupPendingReceivements.length === 0 ? (
            <Text style={styles.emptyText}>No pending receivements in this group.</Text>
          ) : (
            selectedGroupPendingReceivements.map((item) => (
              <View key={`${item.expenseId}-${item.splitUserId}`} style={styles.activityCardSoft}>
                <Text style={styles.activityMessage}>{item.description}</Text>
                <Text style={styles.activityTime}>To receive from {item.fromName}</Text>
                <Text style={styles.activityTime}>{formatMoney(item.amount)} {item.currency}</Text>
              </View>
            ))
          )}

          <Modal
            visible={showAddExpenseForm}
            transparent
            animationType="fade"
            presentationStyle="overFullScreen"
            statusBarTranslucent
            onRequestClose={() => setShowAddExpenseForm(false)}
          >
            <View style={styles.modalBackdrop}>
              <View style={styles.modalCard}>
                <Text style={styles.sectionTitle}>Add expense</Text>

                <TextInput
                  style={styles.input}
                  placeholder="Expense description"
                  value={expenseForm.description}
                  onChangeText={(value) => setExpenseForm((current) => ({ ...current, description: value }))}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Amount"
                  value={expenseForm.amount}
                  onChangeText={(value) => setExpenseForm((current) => ({ ...current, amount: value }))}
                  keyboardType="decimal-pad"
                />
                <TextInput
                  style={styles.input}
                  placeholder="Currency"
                  value={expenseForm.currency}
                  onChangeText={(value) =>
                    setExpenseForm((current) => ({ ...current, currency: value.toUpperCase() || 'USD' }))
                  }
                  autoCapitalize="characters"
                  maxLength={3}
                />

                <Text style={styles.fieldLabel}>Paid by</Text>
                <View style={styles.pickerWrap}>
                  {selectedGroupMembers.map((member) => {
                    const isActive = expenseForm.paidBy === member.userId;
                    return (
                      <Pressable
                        key={`paid-${member.userId}`}
                        style={[styles.chipButton, isActive && styles.chipButtonActive]}
                        onPress={() => setExpenseForm((current) => ({ ...current, paidBy: member.userId }))}
                      >
                        <Text style={[styles.chipButtonText, isActive && styles.chipButtonTextActive]}>
                          {member.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.fieldLabel}>Split mode</Text>
                <View style={styles.pickerWrap}>
                  {['equal', 'percentage', 'exact'].map((type) => {
                    const isActive = expenseForm.splitType === type;
                    return (
                      <Pressable
                        key={`split-${type}`}
                        style={[styles.chipButton, isActive && styles.chipButtonActive]}
                        onPress={() => setExpenseForm((current) => ({ ...current, splitType: type }))}
                      >
                        <Text style={[styles.chipButtonText, isActive && styles.chipButtonTextActive]}>
                          {type}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.fieldLabel}>Split with</Text>
                <View style={styles.memberSplitList}>
                  {selectedGroupMembers.map((member) => {
                    const selected = selectedSplitUserIds.includes(member.userId);
                    return (
                      <View key={`split-user-${member.userId}`} style={styles.memberSplitRow}>
                        <Pressable
                          style={[styles.memberToggle, selected && styles.memberToggleActive]}
                          onPress={() => {
                            setSelectedSplitUserIds((current) => {
                              if (current.includes(member.userId)) {
                                return current.filter((id) => id !== member.userId);
                              }
                              return [...current, member.userId];
                            });
                          }}
                        >
                          <Text style={[styles.memberToggleText, selected && styles.memberToggleTextActive]}>
                            {member.name}
                          </Text>
                        </Pressable>

                        {expenseForm.splitType !== 'equal' && selected ? (
                          <TextInput
                            style={styles.memberValueInput}
                            placeholder={expenseForm.splitType === 'percentage' ? '%' : '$'}
                            keyboardType="decimal-pad"
                            value={splitValues[member.userId] || ''}
                            onChangeText={(value) =>
                              setSplitValues((current) => ({ ...current, [member.userId]: value }))
                            }
                          />
                        ) : null}
                      </View>
                    );
                  })}
                </View>

                <View style={styles.modalActions}>
                  <Pressable
                    style={[styles.modalButton, styles.modalButtonCancel, loading && styles.buttonDisabled]}
                    onPress={() => setShowAddExpenseForm(false)}
                    disabled={loading}
                  >
                    <Text style={styles.modalButtonCancelText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.modalButton, styles.modalButtonConfirm, loading && styles.buttonDisabled]}
                    onPress={handleCreateExpense}
                    disabled={loading}
                  >
                    <Text style={styles.modalButtonConfirmText}>Confirm</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            visible={showDeleteGroupBlockedModal}
            transparent
            animationType="fade"
            presentationStyle="overFullScreen"
            statusBarTranslucent
            onRequestClose={() => setShowDeleteGroupBlockedModal(false)}
          >
            <View style={styles.modalBackdrop}>
              <View style={styles.modalCard}>
                <Text style={styles.sectionTitle}>Cannot delete group</Text>
                <Text style={styles.tipInline}>
                  Settle all pending payments and receivements before deleting this group.
                </Text>
                <View style={styles.modalActions}>
                  <Pressable
                    style={[styles.modalButton, styles.modalButtonCancel, loading && styles.buttonDisabled]}
                    onPress={() => setShowDeleteGroupBlockedModal(false)}
                    disabled={loading}
                  >
                    <Text style={styles.modalButtonCancelText}>Close</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            visible={showDeleteGroupConfirmModal}
            transparent
            animationType="fade"
            presentationStyle="overFullScreen"
            statusBarTranslucent
            onRequestClose={() => setShowDeleteGroupConfirmModal(false)}
          >
            <View style={styles.modalBackdrop}>
              <View style={styles.modalCard}>
                <Text style={styles.sectionTitle}>You sure?</Text>
                <Text style={styles.tipInline}>
                  This group will be removed from all members and no one will be able to access it anymore.
                </Text>
                <View style={styles.modalActions}>
                  <Pressable
                    style={[styles.modalButton, styles.modalButtonCancel, loading && styles.buttonDisabled]}
                    onPress={() => setShowDeleteGroupConfirmModal(false)}
                    disabled={loading}
                  >
                    <Text style={styles.modalButtonCancelText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.modalButton, styles.modalButtonDanger, loading && styles.buttonDisabled]}
                    onPress={handleConfirmDeleteGroup}
                    disabled={loading}
                  >
                    <Text style={styles.modalButtonDangerText}>Delete group</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          <Text style={styles.sectionTitle}>Expenses history</Text>

          {selectedGroupExpenses.length === 0 ? (
            <Text style={styles.emptyText}>No expenses yet for this group.</Text>
          ) : (
            selectedGroupExpenses.map((expense) => {
              const owedSplit = expense.splits.find(
                (split) => String(split.userId) === String(profile?._id) && split.status === 'owed',
              );

              return (
                <View key={expense._id} style={styles.expenseCard}>
                  <Text style={styles.activityMessage}>{expense.description}</Text>
                  <Text style={styles.activityTime}>
                    {formatMoney(expense.amount)} {expense.currency} • {expense.splitType}
                  </Text>

                  {owedSplit ? <Text style={styles.activityTime}>Status: You owe {formatMoney(owedSplit.amount)}</Text> : null}
                </View>
              );
            })
          )}

          <Text style={styles.sectionTitle}>Group activity</Text>
          {selectedGroupActivities.length === 0 ? (
            <Text style={styles.emptyText}>No activity yet in this group.</Text>
          ) : (
            paginatedSelectedGroupActivities.map((item) => (
              <View key={item._id} style={styles.activityCard}>
                <Text style={styles.activityMessage}>{item.message}</Text>
                <Text style={styles.activityTime}>{new Date(item.createdAt).toLocaleString()}</Text>
              </View>
            ))
          )}

          {selectedGroupActivities.length > 0 ? (
            <View style={styles.activityPagination}>
              <Text style={styles.activityPaginationMeta}>
                Page {groupActivityPage} of {groupActivityTotalPages} • {selectedGroupActivities.length} items
              </Text>
              <View style={styles.activityPaginationActions}>
                <Pressable
                  style={[styles.secondaryButton, groupActivityPage === 1 && styles.buttonDisabled]}
                  onPress={() => setGroupActivityPage((currentPage) => Math.max(1, currentPage - 1))}
                  disabled={groupActivityPage === 1}
                >
                  <Text style={styles.secondaryButtonText}>Previous</Text>
                </Pressable>
                <Pressable
                  style={[styles.secondaryButton, groupActivityPage === groupActivityTotalPages && styles.buttonDisabled]}
                  onPress={() => setGroupActivityPage((currentPage) => Math.min(groupActivityTotalPages, currentPage + 1))}
                  disabled={groupActivityPage === groupActivityTotalPages}
                >
                  <Text style={styles.secondaryButtonText}>Next</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <View style={styles.groupActionsCard}>
            <Text style={styles.fieldLabel}>Group actions</Text>

            <View style={styles.buttonRow}>
              <Pressable
                style={[styles.secondaryButton, styles.groupActionButton, loading && styles.buttonDisabled]}
                onPress={() => setShowInviteModal(true)}
                disabled={loading}
              >
                <Text style={styles.secondaryButtonText}>Send invite</Text>
              </Pressable>

              <Pressable
                style={[styles.secondaryButton, styles.groupActionButton]}
                onPress={() => {
                  setGroupsView('list');
                  setShowAddExpenseForm(false);
                }}
              >
                <Text style={styles.secondaryButtonText}>Back to groups</Text>
              </Pressable>
            </View>

            {isSelectedGroupCreator && !selectedGroupHasPendingSettlements ? (
              <Pressable
                style={[styles.ghostButton, styles.groupActionDangerButton]}
                onPress={handleDeleteGroupPress}
                disabled={loading}
              >
                <Text style={styles.ghostButtonText}>Delete group</Text>
              </Pressable>
            ) : null}
          </View>

          <Modal
            visible={showInviteModal}
            transparent
            animationType="fade"
            presentationStyle="overFullScreen"
            statusBarTranslucent
            onRequestClose={() => setShowInviteModal(false)}
          >
            <View style={styles.modalBackdrop}>
              <View style={styles.modalCard}>
                <Text style={styles.sectionTitle}>Send invite</Text>
                <TextInput
                  style={styles.input}
                  placeholder="friend@email.com"
                  value={inviteEmail}
                  onChangeText={setInviteEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <View style={styles.modalActions}>
                  <Pressable
                    style={[styles.modalButton, styles.modalButtonCancel, loading && styles.buttonDisabled]}
                    onPress={() => setShowInviteModal(false)}
                    disabled={loading}
                  >
                    <Text style={styles.modalButtonCancelText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.modalButton, styles.modalButtonConfirm, loading && styles.buttonDisabled]}
                    onPress={handleInviteGroupMemberByEmail}
                    disabled={loading}
                  >
                    <Text style={styles.modalButtonConfirmText}>Send invite</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>
        </View>
      ) : null}

      <Modal
        visible={showCreateGroupModal}
        transparent
        animationType="fade"
        presentationStyle="overFullScreen"
        statusBarTranslucent
        onRequestClose={() => setShowCreateGroupModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Create new group</Text>

            <TextInput
              style={styles.input}
              placeholder="Group name"
              value={groupForm.name}
              onChangeText={(value) => setGroupForm((current) => ({ ...current, name: value }))}
            />

            <TextInput
              style={styles.input}
              placeholder="Description"
              value={groupForm.description}
              onChangeText={(value) => setGroupForm((current) => ({ ...current, description: value }))}
            />

            <View style={styles.modalActions}>
              <Pressable
                style={[styles.modalButton, styles.modalButtonCancel, loading && styles.buttonDisabled]}
                onPress={() => setShowCreateGroupModal(false)}
                disabled={loading}
              >
                <Text style={styles.modalButtonCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalButton, styles.modalButtonConfirm, loading && styles.buttonDisabled]}
                onPress={handleCreateGroup}
                disabled={loading}
              >
                <Text style={styles.modalButtonConfirmText}>Create group</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );

  const renderActivityTab = () => (
    <>
      <View style={styles.sectionNoDivider}>
        <Text style={styles.sectionTitle}>All recent activity</Text>
        {allActivityFeed.length === 0 ? (
          <Text style={styles.emptyText}>No activity yet.</Text>
        ) : (
          paginatedAllActivityFeed.map((item) => (
            <View key={`${item._id}-global`} style={styles.activityCardSoft}>
              <Text style={styles.activityGroup}>{item.groupName}</Text>
              <Text style={styles.activityMessage}>{item.message}</Text>
              <Text style={styles.activityTime}>{new Date(item.createdAt).toLocaleString()}</Text>
            </View>
          ))
        )}

        {allActivityFeed.length > 0 ? (
          <View style={styles.activityPagination}>
            <Text style={styles.activityPaginationMeta}>
              Page {activityPage} of {activityTotalPages} • {allActivityFeed.length} items
            </Text>
            <View style={styles.activityPaginationActions}>
              <Pressable
                style={[styles.secondaryButton, activityPage === 1 && styles.buttonDisabled]}
                onPress={() => setActivityPage((currentPage) => Math.max(1, currentPage - 1))}
                disabled={activityPage === 1}
              >
                <Text style={styles.secondaryButtonText}>Previous</Text>
              </Pressable>
              <Pressable
                style={[styles.secondaryButton, activityPage === activityTotalPages && styles.buttonDisabled]}
                onPress={() => setActivityPage((currentPage) => Math.min(activityTotalPages, currentPage + 1))}
                disabled={activityPage === activityTotalPages}
              >
                <Text style={styles.secondaryButtonText}>Next</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </>
  );

  const renderProfileTab = () => (
    <>
      <View style={styles.sectionNoDivider}>
        <Text style={styles.sectionTitle}>Profile</Text>
        <Text style={styles.meta}>{profile?.name || 'Member'}</Text>
        <Text style={styles.meta}>{profile?.email || ''}</Text>
        <Text style={styles.meta}>Auth ID: {authId || '-'}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account actions</Text>
        <View style={styles.buttonColumn}>
          <Pressable
            style={[styles.secondaryButton, loading && styles.buttonDisabled]}
            onPress={refreshProfile}
            disabled={loading}
          >
            <Text style={styles.secondaryButtonText}>Refresh profile</Text>
          </Pressable>

          <Pressable style={styles.ghostButton} onPress={handleLogout}>
            <Text style={styles.ghostButtonText}>Logout</Text>
          </Pressable>
        </View>
      </View>
    </>
  );

  const renderActiveTab = () => {
    if (activeTab === 'groups') return renderGroupsTab();
    if (activeTab === 'activity') return renderActivityTab();
    if (activeTab === 'profile') return renderProfileTab();
    return renderHomeTab();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
          <ScrollView
            contentContainerStyle={[
              styles.wrapper,
              isAuthenticated ? styles.wrapperWithBottomNav : styles.authWrapper,
              { paddingTop: Math.max(18, insets.top + 10) },
              isAuthenticated ? { paddingBottom: 84 + Math.max(insets.bottom, 8) } : null,
            ]}
            refreshControl={
              <RefreshControl
                refreshing={pullRefreshing}
                onRefresh={handlePullToRefresh}
                enabled={isAuthenticated}
                tintColor="#0e7b6f"
                colors={['#0e7b6f']}
              />
            }
            keyboardShouldPersistTaps="handled"
          >
          <View style={styles.card}>
            {!isAuthenticated ? (
              <>
                <View style={styles.modeRow}>
                  <Pressable
                    style={[styles.modeButton, mode === 'login' && styles.modeButtonActive]}
                    onPress={() => {
                      setMode('login');
                      clearNotice();
                    }}
                  >
                    <Text style={[styles.modeText, mode === 'login' && styles.modeTextActive]}>Login</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.modeButton, mode === 'register' && styles.modeButtonActive]}
                    onPress={() => {
                      setMode('register');
                      clearNotice();
                    }}
                  >
                    <Text style={[styles.modeText, mode === 'register' && styles.modeTextActive]}>Register</Text>
                  </Pressable>
                </View>

                {mode === 'register' ? (
                  <TextInput
                    style={styles.input}
                    placeholder="Full name"
                    value={name}
                    onChangeText={setName}
                    autoCapitalize="words"
                  />
                ) : null}

                <TextInput
                  style={styles.input}
                  placeholder="Email"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />

                <TextInput
                  style={styles.input}
                  placeholder="Password"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                />

                <Pressable
                  style={[styles.primaryButton, (!canSubmit || loading) && styles.buttonDisabled]}
                  onPress={mode === 'register' ? handleRegister : handleLogin}
                  disabled={!canSubmit || loading}
                >
                  <Text style={styles.primaryButtonText}>
                    {mode === 'register' ? 'Create account' : 'Sign in'}
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <View style={styles.tabBody}>{renderActiveTab()}</View>
              </>
            )}

            {loading || dashboardLoading ? <ActivityIndicator style={styles.loader} /> : null}
            {message ? <Text style={styles.success}>{message}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>

          {!isAuthenticated ? (
            <Text style={styles.tip}>
              Tip: for Expo Go on phone, set EXPO_PUBLIC_API_URL to your computer LAN IP, for example
              {' '}
              http://192.168.1.10:3001
            </Text>
          ) : null}
        </ScrollView>

          {isAuthenticated ? (
            <View style={[styles.bottomTabDock, { paddingBottom: Math.max(insets.bottom, 8) }]}>
              <View style={styles.bottomTabRow}>
                {tabs.map((tab) => (
                  <Pressable
                    key={tab.key}
                    style={[styles.tabButton, activeTab === tab.key && styles.tabButtonActive]}
                    onPress={() => {
                      setActiveTab(tab.key);
                      if (tab.key === 'activity') {
                        setActivityPage(1);
                      }
                    }}
                  >
                    <Ionicons
                      name={activeTab === tab.key ? tab.activeIcon : tab.icon}
                      size={18}
                      color={activeTab === tab.key ? '#ffffff' : '#1d3546'}
                    />
                    <Text style={[styles.tabButtonText, activeTab === tab.key && styles.tabButtonTextActive]}>
                      {tab.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
      </KeyboardAvoidingView>
      <StatusBar style="dark" />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#f3f7f8',
  },
  wrapper: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 22,
    gap: 14,
  },
  wrapperWithBottomNav: {
    paddingBottom: 84,
  },
  authWrapper: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.16)',
    backgroundColor: '#ffffff',
    padding: 16,
    gap: 10,
  },
  section: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(17,34,48,0.12)',
    paddingTop: 10,
    gap: 8,
  },
  sectionNoDivider: {
    marginTop: 8,
    gap: 8,
  },
  groupDetailHeader: {
    gap: 8,
    marginBottom: 2,
  },
  groupListHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  groupTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  groupHeaderCreateButton: {
    flex: 0,
    minHeight: 40,
    paddingHorizontal: 14,
  },
  groupHeaderActionButton: {
    flex: 0,
    paddingHorizontal: 14,
    minHeight: 40,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#123144',
  },
  sectionSub: {
    color: '#496170',
    marginTop: -4,
  },
  modeRow: {
    flexDirection: 'row',
    backgroundColor: '#eef4f7',
    borderRadius: 999,
    padding: 4,
    marginBottom: 4,
  },
  modeButton: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
  },
  modeButtonActive: {
    backgroundColor: '#0e7b6f',
  },
  modeText: {
    fontWeight: '700',
    color: '#213746',
  },
  modeTextActive: {
    color: '#ffffff',
  },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.28)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    backgroundColor: '#ffffff',
  },
  fieldLabel: {
    color: '#2a4558',
    fontWeight: '700',
    fontSize: 13,
    marginTop: 2,
  },
  pickerWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipButton: {
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.25)',
    backgroundColor: '#f4f8fa',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipButtonActive: {
    borderColor: '#0e7b6f',
    backgroundColor: '#0e7b6f',
  },
  chipButtonText: {
    color: '#1d3546',
    fontWeight: '700',
    fontSize: 12,
    textTransform: 'capitalize',
  },
  chipButtonTextActive: {
    color: '#ffffff',
  },
  memberSplitList: {
    gap: 8,
  },
  memberSplitRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  memberToggle: {
    flex: 1,
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.2)',
    borderRadius: 10,
    backgroundColor: '#f7fbfd',
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  memberToggleActive: {
    borderColor: '#0e7b6f',
    backgroundColor: '#e9f7f4',
  },
  memberToggleText: {
    color: '#243b4b',
    fontWeight: '600',
    fontSize: 13,
  },
  memberToggleTextActive: {
    color: '#0c5e56',
  },
  memberValueInput: {
    width: 88,
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.25)',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
    fontSize: 14,
    backgroundColor: '#ffffff',
  },
  primaryButton: {
    backgroundColor: '#0e7b6f',
    borderRadius: 999,
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 4,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 15,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#132b3c',
  },
  meta: {
    color: '#4d6473',
  },
  emptyText: {
    color: '#587080',
    fontSize: 14,
  },
  groupVerticalList: {
    gap: 10,
  },
  groupCard: {
    width: '100%',
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.2)',
    borderRadius: 14,
    backgroundColor: '#f7fcfb',
    padding: 11,
    gap: 6,
  },
  groupCardActive: {
    borderColor: '#0e7b6f',
    backgroundColor: '#ecf8f6',
  },
  groupTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#123144',
  },
  groupMeta: {
    color: '#557081',
    fontSize: 12,
  },
  groupBalance: {
    fontSize: 12,
    fontWeight: '700',
  },
  balancepositive: {
    color: '#0a6a5f',
  },
  balancenegative: {
    color: '#a33414',
  },
  balanceneutral: {
    color: '#314858',
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statCard: {
    width: '48%',
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.14)',
    borderRadius: 12,
    backgroundColor: '#fbfdfe',
    padding: 10,
    gap: 4,
  },
  statLabel: {
    color: '#4e6776',
    fontSize: 12,
  },
  statValue: {
    color: '#123144',
    fontWeight: '800',
    fontSize: 17,
  },
  statValueSmall: {
    color: '#123144',
    fontWeight: '800',
    fontSize: 14,
  },
  activityCard: {
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.14)',
    borderRadius: 12,
    backgroundColor: '#ffffff',
    padding: 10,
    gap: 4,
  },
  activityCardSoft: {
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.1)',
    borderRadius: 12,
    backgroundColor: '#f7fafc',
    padding: 10,
    gap: 4,
  },
  activityGroup: {
    color: '#0e7b6f',
    fontWeight: '700',
    fontSize: 12,
    textTransform: 'uppercase',
  },
  activityMessage: {
    color: '#152f40',
    fontWeight: '700',
  },
  activityTime: {
    color: '#5c7381',
    fontSize: 12,
  },
  expenseActionRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  actionButtonCreate: {
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: '#0e7b6f',
    borderWidth: 1,
    borderColor: '#0a5e56',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    shadowColor: '#0e7b6f',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  actionButtonCreateText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
  actionButtonDelete: {
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: '#ffeaea',
    borderWidth: 1,
    borderColor: 'rgba(166,40,40,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  actionButtonDeleteText: {
    color: '#8b1a1a',
    fontWeight: '800',
    fontSize: 14,
  },
  expenseFormCard: {
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.14)',
    borderRadius: 12,
    backgroundColor: '#fbfdfe',
    padding: 10,
    gap: 8,
  },
  expenseCard: {
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.14)',
    borderRadius: 12,
    backgroundColor: '#ffffff',
    padding: 10,
    gap: 8,
  },
  tipInline: {
    color: '#5a6f7d',
    fontSize: 12,
    lineHeight: 18,
  },
  modalBackdrop: {
    width: '100%',
    height: '100%',
    flex: 1,
    backgroundColor: 'rgba(8, 17, 24, 0.45)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.2)',
    borderRadius: 14,
    backgroundColor: '#ffffff',
    padding: 14,
    gap: 10,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 8,
  },
  modalButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  modalButtonCancel: {
    backgroundColor: '#f2f5f7',
    borderColor: 'rgba(17,34,48,0.22)',
  },
  modalButtonCancelText: {
    color: '#2a4558',
    fontWeight: '700',
    fontSize: 14,
  },
  modalButtonConfirm: {
    backgroundColor: '#0e7b6f',
    borderColor: '#0a5e56',
  },
  modalButtonConfirmText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
  modalButtonDanger: {
    backgroundColor: '#ffeaea',
    borderColor: 'rgba(166,40,40,0.6)',
  },
  modalButtonDangerText: {
    color: '#8b1a1a',
    fontWeight: '800',
    fontSize: 14,
  },
  activityPagination: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(17,34,48,0.12)',
    paddingTop: 8,
    gap: 8,
  },
  activityPaginationMeta: {
    color: '#5c7381',
    fontSize: 12,
  },
  activityPaginationActions: {
    flexDirection: 'row',
    gap: 8,
  },
  groupActionsCard: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(17,34,48,0.12)',
    paddingTop: 10,
    gap: 8,
  },
  groupActionButton: {
    flex: 1,
  },
  groupActionDangerButton: {
    marginTop: 2,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  buttonColumn: {
    gap: 8,
  },
  secondaryButton: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.28)',
    alignItems: 'center',
    paddingVertical: 10,
    backgroundColor: '#f4f8fa',
  },
  secondaryButtonText: {
    fontWeight: '700',
    color: '#1d3546',
  },
  ghostButton: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(166,40,40,0.55)',
    alignItems: 'center',
    paddingVertical: 10,
    backgroundColor: '#ffeaea',
  },
  ghostButtonText: {
    fontWeight: '700',
    color: '#8b1a1a',
  },
  tabBody: {
    gap: 8,
  },
  bottomTabDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.16)',
    borderLeftWidth: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    backgroundColor: '#ffffff',
    paddingTop: 8,
    paddingHorizontal: 12,
  },
  bottomTabRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tabButton: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(17,34,48,0.18)',
    backgroundColor: '#f4f8fa',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 52,
  },
  tabButtonActive: {
    backgroundColor: '#0e7b6f',
    borderColor: '#0e7b6f',
  },
  tabButtonText: {
    fontWeight: '700',
    color: '#1d3546',
    fontSize: 11,
  },
  tabButtonTextActive: {
    color: '#ffffff',
  },
  loader: {
    marginTop: 4,
  },
  success: {
    color: '#0a6a5f',
    fontWeight: '700',
  },
  error: {
    color: '#8d2a0f',
    fontWeight: '700',
  },
  tip: {
    color: '#5a6f7d',
    fontSize: 12,
    lineHeight: 18,
  },
});
