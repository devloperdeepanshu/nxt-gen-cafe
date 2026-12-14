import React, { useEffect, useState } from 'react';
import { Database, Download, KeyRound, Plus, Save, Trash2, Upload, UserPlus } from 'lucide-react';
import { api, getStoredToken } from '../api';
import { formatCurrency, formatDate } from '../utils/formatters';

export default function ExpensesAndSettingsView({
  stations,
  settings,
  staffName,
  currentUser,
  onSettingsUpdated,
  onStationsUpdated,
  onNotify
}) {
  const [expenses, setExpenses] = useState([]);
  const [expTotal, setExpTotal] = useState(0);
  const [newExp, setNewExp] = useState({
    title: '',
    category: 'Electricity',
    amount: '',
    paymentMethod: 'Cash',
    expenseDate: new Date().toISOString().slice(0, 10),
    notes: ''
  });

  const [formSettings, setFormSettings] = useState(settings || {});
  const [restoreMode, setRestoreMode] = useState('merge');
  const [restoring, setRestoring] = useState(false);

  const [users, setUsers] = useState([]);
  const [newUser, setNewUser] = useState({ username: '', name: '', password: '', role: 'staff' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [changingPw, setChangingPw] = useState(false);

  useEffect(() => {
    if (settings) setFormSettings(settings);
  }, [settings]);

  async function loadExpenses() {
    const res = await api.getExpenses();
    setExpenses(res.expenses || []);
    setExpTotal(res.total || 0);
  }

  async function loadUsers() {
    if (currentUser?.role !== 'admin') return;
    try {
      const res = await api.getUsers();
      setUsers(res.users || []);
    } catch (_err) {}
  }

  useEffect(() => {
    loadExpenses();
    loadUsers();
  }, [currentUser]);

  async function handleAddExpense(e) {
    e.preventDefault();
    try {
      await api.createExpense({
        ...newExp,
        amount: Number(newExp.amount),
        recordedBy: staffName
      });
      setNewExp({
        title: '',
        category: 'Electricity',
        amount: '',
        paymentMethod: 'Cash',
        expenseDate: new Date().toISOString().slice(0, 10),
        notes: ''
      });
      await loadExpenses();
      onNotify?.('Expense recorded.');
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  async function handleDeleteExpense(id) {
    await api.deleteExpense(id);
    await loadExpenses();
    onNotify?.('Expense deleted.');
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    try {
      const res = await api.updateSettings({
        ...formSettings,
        minimumMinutes: Number(formSettings.minimumMinutes || 0),
        minimumCharge: Number(formSettings.minimumCharge || 0),
        defaultTaxRate: Number(formSettings.defaultTaxRate || 0)
      });
      onSettingsUpdated?.(res.settings);
      onNotify?.('Billing rules & café settings saved.');
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  async function handleRateChange(stationId, hourlyRate) {
    try {
      await api.updateStation(stationId, { hourlyRate: Number(hourlyRate) });
      onStationsUpdated?.();
      onNotify?.('Station hourly rate updated.');
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  async function handleCreateStaffUser(e) {
    e.preventDefault();
    try {
      await api.createUser(newUser);
      setNewUser({ username: '', name: '', password: '', role: 'staff' });
      await loadUsers();
      onNotify?.('Staff account created.');
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  async function handleToggleUser(id) {
    try {
      await api.toggleUserActive(id);
      await loadUsers();
      onNotify?.('Staff account status updated.');
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      onNotify?.('New passwords do not match.', 'error');
      return;
    }
    setChangingPw(true);
    try {
      await api.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      onNotify?.('Password updated successfully.');
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setChangingPw(false);
    }
  }

  async function handleDownloadBackup() {
    const res = await fetch('/api/backup/export', {
      headers: { Authorization: `Bearer ${getStoredToken()}` }
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nxtgencafe-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleRestoreFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoring(true);
    try {
      const text = await file.text();
      const backup = JSON.parse(text);
      const res = await api.restoreBackup({ backup, mode: restoreMode });
      await loadExpenses();
      onStationsUpdated?.();
      onNotify?.(`Backup restored (${res.mode} mode): ${res.counts.invoices} invoices loaded.`);
    } catch (err) {
      onNotify?.(`Restore failed: ${err.message}`, 'error');
    } finally {
      setRestoring(false);
      e.target.value = '';
    }
  }

  return (
    <div className="space-y-6">
      {/* Expenses Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">Café Expenses Ledger</h3>
            <p className="text-xs text-slate-500">
              Used directly in Financial Reports to calculate actual Net Profit.
            </p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700">
            Total Expenses: {formatCurrency(expTotal)}
          </div>
        </div>

        <form onSubmit={handleAddExpense} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-6">
          <input
            required
            value={newExp.title}
            onChange={(e) => setNewExp({ ...newExp, title: e.target.value })}
            placeholder="Expense title (e.g. Electricity Bill)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 md:col-span-2"
          />
          <select
            value={newExp.category}
            onChange={(e) => setNewExp({ ...newExp, category: e.target.value })}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          >
            {['Rent', 'Electricity', 'Internet', 'Maintenance', 'Salaries', 'Inventory', 'Marketing', 'Other'].map(
              (c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              )
            )}
          </select>
          <input
            required
            type="number"
            min="0"
            step="0.01"
            value={newExp.amount}
            onChange={(e) => setNewExp({ ...newExp, amount: e.target.value })}
            placeholder="Amount (₹)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />
          <input
            type="date"
            value={newExp.expenseDate}
            onChange={(e) => setNewExp({ ...newExp, expenseDate: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />
          <button
            type="submit"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Add Expense
          </button>
        </form>

        <div className="mt-4 max-h-60 overflow-y-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Title</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Recorded By</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
                <th className="px-4 py-2.5 text-center">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-4 text-center text-slate-400">
                    No expenses recorded yet.
                  </td>
                </tr>
              ) : (
                expenses.map((exp) => (
                  <tr key={exp._id}>
                    <td className="px-4 py-2.5 text-slate-600">{formatDate(exp.expenseDate)}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{exp.title}</td>
                    <td className="px-4 py-2.5 text-slate-500">{exp.category}</td>
                    <td className="px-4 py-2.5 text-slate-500">{exp.recordedBy}</td>
                    <td className="px-4 py-2.5 text-right font-bold text-rose-600">
                      {formatCurrency(exp.amount)}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(exp._id)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="inline h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Billing Rules & Station Pricing */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form onSubmit={handleSaveSettings} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-base font-bold text-slate-900">Billing Rules & WhatsApp Settings</h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Café Name</label>
              <input
                value={formSettings.cafeName || ''}
                onChange={(e) => setFormSettings({ ...formSettings, cafeName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Café Phone</label>
              <input
                value={formSettings.cafePhone || ''}
                onChange={(e) => setFormSettings({ ...formSettings, cafePhone: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Café Address (Shown on Invoices)</label>
              <input
                value={formSettings.cafeAddress || ''}
                onChange={(e) => setFormSettings({ ...formSettings, cafeAddress: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Default Tax Rate (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={formSettings.defaultTaxRate ?? 0}
                onChange={(e) => setFormSettings({ ...formSettings, defaultTaxRate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Rounding Rule</label>
              <select
                value={formSettings.roundingMode || 'exact'}
                onChange={(e) => setFormSettings({ ...formSettings, roundingMode: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="exact">Exact Pro-Rata (Recommended)</option>
                <option value="ceil_1">Round Up to Nearest ₹1</option>
                <option value="ceil_5">Round Up to Nearest ₹5</option>
                <option value="ceil_10">Round Up to Nearest ₹10</option>
                <option value="nearest_5">Nearest ₹5</option>
                <option value="nearest_10">Nearest ₹10</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Minimum Billing Minutes</label>
              <input
                type="number"
                min={0}
                value={formSettings.minimumMinutes ?? 0}
                onChange={(e) => setFormSettings({ ...formSettings, minimumMinutes: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Minimum Charge (₹)</label>
              <input
                type="number"
                min={0}
                value={formSettings.minimumCharge ?? 0}
                onChange={(e) => setFormSettings({ ...formSettings, minimumCharge: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div className="flex items-end">
              <label className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(formSettings.whatsappConnected)}
                  onChange={(e) =>
                    setFormSettings({ ...formSettings, whatsappConnected: e.target.checked })
                  }
                />
                WhatsApp Connected
              </label>
            </div>
          </div>

          <button
            type="submit"
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Save className="h-4 w-4" /> Save Settings
          </button>
        </form>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-base font-bold text-slate-900">Station Hourly Pricing</h3>
          <p className="mt-1 text-xs text-slate-500">
            Different rates per station apply immediately to new sessions and extensions.
          </p>
          <div className="mt-4 max-h-64 space-y-2 overflow-y-auto pr-1">
            {stations.map((st) => (
              <div
                key={st._id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="font-bold text-slate-900">{st.name}</span>
                  <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                    {st.deviceType}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">₹/hr:</span>
                  <input
                    type="number"
                    min={0}
                    defaultValue={st.hourlyRate}
                    onBlur={(e) => {
                      if (Number(e.target.value) !== st.hourlyRate) {
                        handleRateChange(st._id, e.target.value);
                      }
                    }}
                    className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-right text-xs font-bold text-slate-900"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Admin Staff Accounts Management */}
      {currentUser?.role === 'admin' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-blue-600" />
            <h3 className="text-base font-bold text-slate-900">Staff & Admin Accounts</h3>
          </div>
          <form onSubmit={handleCreateStaffUser} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-5">
            <input
              required
              value={newUser.username}
              onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
              placeholder="Username"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
            <input
              required
              value={newUser.name}
              onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
              placeholder="Display Name"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
            <input
              required
              type="password"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              placeholder="Password"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
            <select
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            >
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              Create Login
            </button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            {users.map((u) => (
              <div
                key={u._id}
                className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                  u.active
                    ? 'border-slate-200 bg-slate-50 text-slate-700'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                }`}
              >
                <span>
                  <strong>{u.name}</strong> (@{u.username}) ·{' '}
                  <span className="font-bold uppercase text-blue-700">{u.role}</span>
                </span>
                {String(u._id) !== String(currentUser?.id) && (
                  <button
                    type="button"
                    onClick={() => handleToggleUser(u._id)}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-bold hover:bg-slate-100"
                  >
                    {u.active ? 'Disable' : 'Enable'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Change Password */}
      <form onSubmit={handleChangePassword} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-blue-600" />
          <h3 className="text-base font-bold text-slate-900">Account Security · Change Password</h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input
            type="password"
            required
            value={pwForm.currentPassword}
            onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
            placeholder="Current Password"
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />
          <input
            type="password"
            required
            minLength={6}
            value={pwForm.newPassword}
            onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
            placeholder="New Password (min 6 chars)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />
          <input
            type="password"
            required
            minLength={6}
            value={pwForm.confirmPassword}
            onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
            placeholder="Confirm New Password"
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />
          <button
            type="submit"
            disabled={changingPw}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {changingPw ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>

      {/* Database Backup & Restore */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Database Backup & Restore</h3>
              <p className="text-xs text-slate-500">
                Permanent MongoDB historical records · Export full JSON snapshot or restore safely.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Download className="h-4 w-4" /> Download Full Backup (JSON)
            </button>

            <select
              value={restoreMode}
              onChange={(e) => setRestoreMode(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="merge">Safe Merge (Keep Existing)</option>
              <option value="replace">Full Replace</option>
            </select>

            <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
              <Upload className="h-4 w-4" />
              {restoring ? 'Restoring...' : 'Restore Backup File'}
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleRestoreFile}
                className="hidden"
                disabled={restoring}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
