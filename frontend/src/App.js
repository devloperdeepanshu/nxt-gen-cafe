import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Gamepad2,
  LogOut,
  Menu,
  MessageSquare,
  Receipt,
  Settings,
  Users,
  AlertCircle,
  X
} from 'lucide-react';
import {
  api,
  API_BASE,
  getStoredToken,
  getStoredUser,
  setStoredAuth,
  setUnauthorizedHandler
} from './api';
import PortalView from './components/PortalView';
import LiveStationsView from './components/LiveStationsView';
import BookingsQueueView from './components/BookingsQueueView';
import BillingHistoryView from './components/BillingHistoryView';
import InvoiceDetailsView from './components/InvoiceDetailsView';
import AnalyticsView from './components/AnalyticsView';
import CustomersView from './components/CustomersView';
import ExpensesAndSettingsView from './components/ExpensesAndSettingsView';
import StartSessionModal from './components/StartSessionModal';
import ExtendSessionModal from './components/ExtendSessionModal';
import EndSessionModal from './components/EndSessionModal';
import SessionDetailsModal from './components/SessionDetailsModal';

export default function App() {
  const [token, setToken] = useState(() => getStoredToken());
  const [currentUser, setCurrentUser] = useState(() => getStoredUser());

  const [activeTab, setActiveTab] = useState('stations');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [stations, setStations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [settings, setSettings] = useState(null);
  const [staffName, setStaffName] = useState('Admin');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const [startStation, setStartStation] = useState(null);
  const [extendSession, setExtendSession] = useState(null);
  const [endSession, setEndSession] = useState(null);
  const [detailsSessionId, setDetailsSessionId] = useState(null);

  const [toast, setToast] = useState(null);

  const notify = useCallback((message, type = 'success', whatsappUrl = null) => {
    setToast({ message, type, whatsappUrl, id: Date.now() });
  }, []);

  const handleLogout = useCallback(() => {
    setStoredAuth('', null);
    setToken('');
    setCurrentUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleLogout);
  }, [handleLogout]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadStations = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.getStations();
      setStations(res.stations || []);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [token, notify]);

  const loadBookings = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.getBookings();
      setBookings(res.bookings || []);
    } catch (_err) {}
  }, [token]);

  const loadSettings = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.getSettings();
      setSettings(res.settings);
    } catch (_err) {}
  }, [token]);

  useEffect(() => {
    if (!token) return;
    api
      .getMe()
      .then((res) => {
        setCurrentUser(res.user);
        if (res.user?.name) setStaffName(res.user.name);
      })
      .catch(() => handleLogout());
    loadStations();
    loadBookings();
    loadSettings();
  }, [token, loadStations, loadBookings, loadSettings, handleLogout]);

  useEffect(() => {
    if (!token) return;
    const es = new EventSource(`${API_BASE}/events?token=${encodeURIComponent(token)}`);
    const triggerRefresh = () => {
      loadStations();
      loadBookings();
      setRefreshTrigger((n) => n + 1);
    };
    es.addEventListener('session:started', triggerRefresh);
    es.addEventListener('session:extended', triggerRefresh);
    es.addEventListener('session:ended', triggerRefresh);
    es.addEventListener('session:cancelled', triggerRefresh);
    es.addEventListener('booking:created', triggerRefresh);
    es.addEventListener('booking:updated', triggerRefresh);
    es.addEventListener('invoice:updated', () => setRefreshTrigger((n) => n + 1));
    es.addEventListener('backup:restored', triggerRefresh);
    return () => es.close();
  }, [token, loadStations, loadBookings]);

  if (!token) {
    return (
      <PortalView
        onLoggedIn={(newToken, user) => {
          setStoredAuth(newToken, user);
          setToken(newToken);
          setCurrentUser(user);
          if (user?.name) setStaffName(user.name);
        }}
      />
    );
  }

  async function handleCancelSession(session) {
    if (!window.confirm(`Cancel session for ${session.customerName} on ${session.stationName}?`)) {
      return;
    }
    try {
      await api.cancelSession(session._id, { reason: 'Cancelled by staff' });
      await loadStations();
      setRefreshTrigger((n) => n + 1);
      notify(`Session on ${session.stationName} cancelled.`);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  function handleExtensionConfirmed(res) {
    setExtendSession(null);
    loadStations();
    setRefreshTrigger((n) => n + 1);

    let waUrl = null;
    if (res.extension?.whatsappNotified && res.whatsappMessage && res.session?.customerMobile) {
      const digits = res.session.customerMobile.replace(/\D/g, '');
      waUrl = `https://wa.me/${digits}?text=${encodeURIComponent(res.whatsappMessage)}`;
    }

    notify(
      res.duplicate
        ? 'Extension already applied (duplicate prevented).'
        : `Extended ${res.session.stationName} by ${res.extension.additionalMinutes} min (+₹${res.extension.calculatedCharge}). Total Bill: ₹${res.session.totalBill}`,
      'success',
      waUrl
    );
  }

  function handleSessionEnded(res) {
    setEndSession(null);
    loadStations();
    setRefreshTrigger((n) => n + 1);
    notify(`Invoice ${res.invoice.invoiceNumber} generated (₹${res.invoice.finalAmount}).`);
    setSelectedInvoiceId(res.invoice._id);
    setActiveTab('billing');
  }

  const pendingBookingsCount = bookings.filter((b) => b.status === 'pending').length;

  const navItems = [
    { id: 'stations', label: 'Live Stations', icon: Gamepad2 },
    { id: 'bookings', label: 'Customer Bookings', icon: CalendarCheck, badge: pendingBookingsCount },
    { id: 'billing', label: 'Billing History', icon: Receipt },
    { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'settings', label: 'Expenses, Rules & Backup', icon: Settings }
  ];

  const currentNavLabel = navItems.find((n) => n.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Left Sidebar (Laundry-POS SaaS Style) */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 text-slate-100 transition-transform lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/30">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-wide text-white">
                {settings?.cafeName || 'NXT GEN CAFÉ'}
              </div>
              <div className="text-[11px] text-slate-400">POS & Lounge Manager</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id !== 'billing') setSelectedInvoiceId(null);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.badge > 0 && (
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <div className="mb-3 flex items-center justify-between rounded-xl bg-slate-800/80 px-3 py-2.5">
            <div>
              <div className="text-xs font-bold text-white">{currentUser?.name || staffName}</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-400">
                {currentUser?.role || 'staff'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="rounded-lg bg-slate-700/70 p-2 text-slate-300 hover:bg-rose-600 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <div className="text-center text-[10px] text-slate-500">
            MongoDB Persistent Storage Active
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                {selectedInvoiceId && activeTab === 'billing' ? 'Invoice Details' : currentNavLabel}
              </h1>
              <p className="text-xs text-slate-500">
                Real-time Gaming Café POS · Extensions, Billing & Analytics
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 text-xs sm:flex">
              <span className="text-slate-500">Operator:</span>
              <select
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
              >
                {Array.from(
                  new Set([currentUser?.name, ...(settings?.staffMembers || ['Admin'])].filter(Boolean))
                ).map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {activeTab === 'stations' && (
            <LiveStationsView
              stations={stations}
              pendingBookingsCount={pendingBookingsCount}
              onGoToBookings={() => setActiveTab('bookings')}
              onRefresh={loadStations}
              onStartSession={(station) => setStartStation(station)}
              onExtendSession={(session) => setExtendSession(session)}
              onEndSession={(session) => setEndSession(session)}
              onViewSessionDetails={(id) => setDetailsSessionId(id)}
              onCancelSession={handleCancelSession}
            />
          )}

          {activeTab === 'bookings' && (
            <BookingsQueueView
              bookings={bookings}
              stations={stations}
              onRefresh={() => {
                loadBookings();
                loadStations();
                setRefreshTrigger((n) => n + 1);
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'billing' && !selectedInvoiceId && (
            <BillingHistoryView
              refreshTrigger={refreshTrigger}
              onOpenInvoice={(id) => setSelectedInvoiceId(id)}
            />
          )}

          {activeTab === 'billing' && selectedInvoiceId && (
            <InvoiceDetailsView
              invoiceId={selectedInvoiceId}
              staffName={staffName}
              onBack={() => setSelectedInvoiceId(null)}
              onNotify={notify}
              onInvoiceUpdated={() => setRefreshTrigger((n) => n + 1)}
            />
          )}

          {activeTab === 'analytics' && <AnalyticsView refreshTrigger={refreshTrigger} />}

          {activeTab === 'customers' && <CustomersView refreshTrigger={refreshTrigger} />}

          {activeTab === 'settings' && (
            <ExpensesAndSettingsView
              stations={stations}
              settings={settings}
              staffName={staffName}
              currentUser={currentUser}
              onSettingsUpdated={(s) => setSettings(s)}
              onStationsUpdated={() => {
                loadStations();
                setRefreshTrigger((n) => n + 1);
              }}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      {startStation && (
        <StartSessionModal
          station={startStation}
          activeSessions={stations
            .filter((s) => s.status === 'occupied' && s.activeSessionId)
            .map((s) => s.activeSessionId)}
          staffName={staffName}
          settings={settings}
          onClose={() => setStartStation(null)}
          onStarted={(session) => {
            setStartStation(null);
            loadStations();
            setRefreshTrigger((n) => n + 1);
            notify(`Started session for ${session.customerName} on ${session.stationName}.`);
          }}
        />
      )}

      {extendSession && (
        <ExtendSessionModal
          session={extendSession}
          staffName={staffName}
          settings={settings}
          onClose={() => setExtendSession(null)}
          onExtended={handleExtensionConfirmed}
        />
      )}

      {endSession && (
        <EndSessionModal
          session={endSession}
          staffName={staffName}
          onClose={() => setEndSession(null)}
          onEnded={handleSessionEnded}
        />
      )}

      {detailsSessionId && (
        <SessionDetailsModal
          sessionId={detailsSessionId}
          onClose={() => setDetailsSessionId(null)}
          onOpenExtend={(s) => setExtendSession(s)}
          onOpenEnd={(s) => setEndSession(s)}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
          <div className="flex items-start gap-3">
            {toast.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            )}
            <div className="text-xs text-slate-800">
              <div className="font-semibold leading-relaxed">{toast.message}</div>
              {toast.whatsappUrl && (
                <a
                  href={toast.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Open WhatsApp Message
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
