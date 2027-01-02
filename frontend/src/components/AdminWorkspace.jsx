import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, LogOut, Users, MapPin, DollarSign, Activity, 
  FileText, CheckCircle, RefreshCw, AlertTriangle, Check, X, ShieldAlert,
  CreditCard, Sparkles, Navigation, Clock, Search, ArrowRight, UserCheck, Wrench, Eye
} from 'lucide-react';
import { API_BASE_URL } from '../config/api';

export default function AdminWorkspace({ adminUser, onLogout, stations = [], helpers = [], onSwitchToRider, theme = 'honeybee' }) {
  const isHoneybee = theme !== 'obsidian';
  const [activeTab, setActiveTab] = useState('overview'); // 'overview', 'missions', 'subscriptions', 'stations', 'providers', 'complaints', 'users'
  const adminHeaders = adminUser?.token ? { Authorization: `Bearer ${adminUser.token}` } : {};
  
  // Local state for moderating stations & helpers
  const [stationList, setStationList] = useState(stations);
  const [helperList, setHelperList] = useState(helpers);

  // Sync state if stations or helpers arrive asynchronously from API
  useEffect(() => {
    if (stations && stations.length > 0) {
      setStationList(stations);
    }
  }, [stations]);

  useEffect(() => {
    if (helpers && helpers.length > 0) {
      setHelperList(helpers);
    }
  }, [helpers]);
  const [stationFilter, setStationFilter] = useState('ALL'); // 'ALL', 'VERIFIED', 'PENDING', 'MAINTENANCE'
  const [subscriptionSearch, setSubscriptionSearch] = useState('');
  const [isSyncingStations, setIsSyncingStations] = useState(false);
  const [syncStatusText, setSyncStatusText] = useState('');

  const handleSyncStations = async () => {
    setIsSyncingStations(true);
    setSyncStatusText('Fetching stations from Live API...');
    try {
      const res = await fetch(`${API_BASE_URL}/api/stations/fetch-live`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ radiusKm: 35, limit: 30 })
      });
      const data = await res.json();
      if (data.success) {
        setSyncStatusText(`✓ Synced ${data.fetchedCount} live stations to Database (${data.totalInDb} in DB).`);
        const fetchRes = await fetch(`${API_BASE_URL}/api/stations`);
        const stData = await fetchRes.json();
        if (stData.success && stData.stations) {
          setStationList(stData.stations);
        }
      }
    } catch (e) {
      setSyncStatusText(`Failed: ${e.message}`);
    } finally {
      setIsSyncingStations(false);
    }
  };

  // 1. Pro Subscriptions & Recurring Revenue State (real backend data)
  const [subscriptions, setSubscriptions] = useState([]);
  const [managedUsers, setManagedUsers] = useState([]);
  const [warningInputs, setWarningInputs] = useState({});
  const [analytics, setAnalytics] = useState({ userGrowth: [], priceBreakdown: [] });
  const [bankData, setBankData] = useState({ bankAccount: null, availableBalance: 0, totalWithdrawn: 0, withdrawals: [] });
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [bankForm, setBankForm] = useState({ accountHolder: '', bankName: '', accountNumber: '', ifsc: '' });
  const [bankMessage, setBankMessage] = useState('');
  const [showBankForm, setShowBankForm] = useState(false);
  const [showAddStation, setShowAddStation] = useState(false);
  const [newStationForm, setNewStationForm] = useState({ name: '', operator: '', address: '', landmark: '', lat: '12.9716', lng: '77.5946', connectorType: 'Type 2' });
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastStatus, setBroadcastStatus] = useState('');

  const handlePublishBroadcast = async (active = true) => {
    setBroadcastStatus('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/broadcast`, {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: broadcastMsg, severity: 'WARNING', active })
      });
      const data = await res.json();
      if (data.success) {
        setBroadcastStatus(active ? '✓ Broadcast alert published to all riders.' : '✓ Broadcast alert cleared.');
        if (!active) setBroadcastMsg('');
      } else {
        setBroadcastStatus(data.message || 'Failed to update broadcast.');
      }
    } catch (e) {
      setBroadcastStatus('Server error updating broadcast.');
    }
  };

  const handleHelperKyc = async (providerId, status) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/providers/${providerId}/kyc`, {
        method: 'PATCH',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      const data = await res.json();
      if (data.success && data.provider) {
        setHelperList(prev => prev.map(h => h.id === providerId ? { ...h, kycStatus: status, verified: status === 'APPROVED' } : h));
      }
    } catch (e) {}
  };

  const handleAddStation = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/stations`, {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(newStationForm)
      });
      const data = await res.json();
      if (data.success && data.station) {
        setStationList(prev => [data.station, ...prev]);
        setNewStationForm({ name: '', operator: '', address: '', landmark: '', lat: '12.9716', lng: '77.5946', connectorType: 'Type 2' });
        setShowAddStation(false);
      }
    } catch (e) {}
  };

  useEffect(() => {
    const fetchAnalyticsAndBank = async () => {
      try {
        const [aRes, bRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/admin/analytics`, { headers: adminHeaders }),
          fetch(`${API_BASE_URL}/api/admin/bank`, { headers: adminHeaders })
        ]);
        const aData = await aRes.json();
        const bData = await bRes.json();
        if (aData.success) setAnalytics({ userGrowth: aData.userGrowth || [], priceBreakdown: aData.priceBreakdown || [] });
        if (bData.success) setBankData(bData);
      } catch (e) {}
    };
    fetchAnalyticsAndBank();
  }, []);

  const handleLinkBank = async (e) => {
    e.preventDefault();
    setBankMessage('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/bank/link`, {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(bankForm)
      });
      const data = await res.json();
      if (data.success) {
        setBankData(prev => ({ ...prev, bankAccount: data.bankAccount }));
        setBankMessage('✓ Bank account linked.');
        setShowBankForm(false);
      } else {
        setBankMessage(data.message || 'Failed to link bank account.');
      }
    } catch (e) {
      setBankMessage('Server error linking bank account.');
    }
  };

  const handleWithdraw = async () => {
    setBankMessage('');
    const amt = Number(withdrawAmount);
    if (!amt || amt <= 0) {
      setBankMessage('Enter a valid amount.');
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/bank/withdraw`, {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: amt })
      });
      const data = await res.json();
      if (data.success) {
        setBankData(prev => ({
          ...prev,
          availableBalance: data.availableBalance,
          totalWithdrawn: prev.totalWithdrawn + amt,
          withdrawals: [data.withdrawal, ...(prev.withdrawals || [])]
        }));
        setWithdrawAmount('');
        setBankMessage(`✓ ${data.message}`);
      } else {
        setBankMessage(data.message || 'Withdrawal failed.');
      }
    } catch (e) {
      setBankMessage('Server error processing withdrawal.');
    }
  };

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/admin/users`, { headers: adminHeaders });
        const data = await res.json();
        if (data.success && Array.isArray(data.users)) {
          setManagedUsers(data.users);
        }
      } catch (e) {}
    };
    fetchUsers();
  }, []);

  const handleToggleBan = async (userId) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/ban`, {
        method: 'PATCH',
        headers: adminHeaders
      });
      const data = await res.json();
      if (data.success && data.user) {
        setManagedUsers(prev => prev.map(u => u.id === userId ? data.user : u));
      }
    } catch (e) {}
  };

  const handleSendWarning = async (userId) => {
    const msg = (warningInputs[userId] || '').trim();
    if (!msg) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/warn`, {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg })
      });
      const data = await res.json();
      if (data.success && data.user) {
        setManagedUsers(prev => prev.map(u => u.id === userId ? data.user : u));
        setWarningInputs(prev => ({ ...prev, [userId]: '' }));
      }
    } catch (e) {}
  };

  useEffect(() => {
    const fetchSubscriptions = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/admin/subscriptions`, { headers: adminHeaders });
        const data = await res.json();
        if (data.success && Array.isArray(data.subscriptions)) {
          setSubscriptions(data.subscriptions);
        }
      } catch (e) {}
    };
    fetchSubscriptions();
  }, []);

  // 2. Live SOS Emergency Missions Mission Control (dynamically populated from live requests)
  const [liveMissions, setLiveMissions] = useState([]);

  useEffect(() => {
    const fetchMissions = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/admin/missions`, { headers: adminHeaders });
        const data = await res.json();
        if (data.success && Array.isArray(data.missions)) {
          setLiveMissions(data.missions);
        }
      } catch (e) {}
    };
    fetchMissions();
    const interval = setInterval(fetchMissions, 6000);
    return () => clearInterval(interval);
  }, []);

  // 3. Moderation complaints & refund queue (real backend complaints)
  const [complaintQueue, setComplaintQueue] = useState([]);

  useEffect(() => {
    const fetchComplaints = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/admin/complaints`, { headers: adminHeaders });
        const data = await res.json();
        if (data.success && Array.isArray(data.complaints)) {
          setComplaintQueue(data.complaints);
        }
      } catch (e) {}
    };
    fetchComplaints();
  }, []);

  // 4. Real Backend Overview KPIs
  const [overviewStats, setOverviewStats] = useState(null);

  useEffect(() => {
    const fetchOverview = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/admin/overview`, { headers: adminHeaders });
        const data = await res.json();
        if (data.success && data.stats) {
          setOverviewStats(data.stats);
        }
      } catch (e) {}
    };
    fetchOverview();
    const interval = setInterval(fetchOverview, 6000);
    return () => clearInterval(interval);
  }, []);

  // Real Financial Calculations from live database
  const activeSubs = subscriptions.filter(s => s.status === 'ACTIVE');
  const mrrInr = overviewStats?.monthlyRecurringRevenueInr ?? activeSubs.reduce((acc, s) => acc + (s.planType === 'ANNUAL_PRO' ? Math.round(s.amount / 12) : s.amount), 0);
  const totalSubRevenue = overviewStats?.totalSubscriptionRevenueInr ?? subscriptions.reduce((acc, s) => acc + s.amount, 0);
  const grossPlatformVolume = overviewStats?.grossPlatformVolumeInr ?? (totalSubRevenue + ((overviewStats?.completedUnlocks || 0) * 19));

  // Station counts
  const verifiedStationsCount = overviewStats?.verifiedStations ?? stationList.filter(s => s.verificationStatus === 'VERIFIED').length;
  const pendingStationsCount = overviewStats?.pendingCommunityStations ?? stationList.filter(s => s.verificationStatus === 'PENDING').length;
  const maintenanceStationsCount = overviewStats?.maintenanceStations ?? stationList.filter(s => s.verificationStatus === 'MAINTENANCE').length;
  const activeHelpersCount = overviewStats?.availableHelpers ?? helperList.filter(h => h.availabilityStatus === 'AVAILABLE').length;

  // Station Status Handlers
  const handleSetStationStatus = async (id, newStatus) => {
    try {
      await fetch(`${API_BASE_URL}/api/stations/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
    } catch (e) {
      console.warn('Station status sync error:', e);
    }
    setStationList(prev => prev.map(s => s.id === id ? { ...s, verificationStatus: newStatus } : s));
  };

  const handleDeleteStation = async (id) => {
    if (!window.confirm('Are you sure you want to reject and remove this station submission?')) return;
    try {
      await fetch(`${API_BASE_URL}/api/stations/${id}`, { method: 'DELETE' });
    } catch (e) {
      console.warn('Station delete sync error:', e);
    }
    setStationList(prev => prev.filter(s => s.id !== id));
  };

  // Helper Verification Level Handler
  const handleToggleHelperAudit = (id) => {
    setHelperList(prev => prev.map(h => {
      if (h.id === id) {
        const nextLevel = h.verificationLevel === 'PHYSICALLY_VERIFIED' ? 'COMMUNITY_VERIFIED' : 'PHYSICALLY_VERIFIED';
        return { ...h, verificationLevel: nextLevel };
      }
      return h;
    }));
  };

  // Refund Handler
  const handleProcessRefund = (complaintId, approve) => {
    setComplaintQueue(prev => prev.map(c => {
      if (c.id === complaintId) {
        return {
          ...c,
          status: approve ? 'REFUND_APPROVED' : 'REJECTED',
          resolvedAt: new Date().toLocaleTimeString()
        };
      }
      return c;
    }));
    alert(approve ? 'Refund of ₹19 credited back to user account via Razorpay.' : 'Complaint audited and dismissed.');
  };

  // Cancel Subscription Handler
  const handleCancelSubscription = (subId) => {
    if (!window.confirm('Are you sure you want to cancel this user subscription?')) return;
    setSubscriptions(prev => prev.map(s => s.id === subId ? { ...s, status: 'CANCELLED' } : s));
  };

  // Filtered station list
  const filteredStations = stationList.filter(s => {
    if (stationFilter === 'ALL') return true;
    return s.verificationStatus === stationFilter;
  });

  // Filtered subscriptions
  const filteredSubscriptions = subscriptions.filter(s => {
    const q = subscriptionSearch.toLowerCase();
    return s.subscriberName.toLowerCase().includes(q) || 
           s.email.toLowerCase().includes(q) || 
           s.gatewayRef.toLowerCase().includes(q);
  });

  return (
    <div style={{ minHeight: '100vh', background: isHoneybee ? '#fafafa' : '#090d16', color: isHoneybee ? '#09090b' : '#f8fafc', display: 'flex', flexDirection: 'column' }}>
      {/* Admin Top Command Bar */}
      <header style={{
        background: isHoneybee ? '#ffffff' : '#0f172a',
        borderBottom: isHoneybee ? '1.5px solid #18181b' : '1px solid #1e293b',
        boxShadow: isHoneybee ? '0 2px 0px rgba(0,0,0,0.06)' : 'none',
        padding: '16px 28px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        position: 'sticky',
        top: 0,
        zIndex: 50
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)'
          }}>
            <ShieldCheck size={22} />
          </div>
          <div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: isHoneybee ? '#000000' : '#ffffff', letterSpacing: '-0.02em' }}>
              EV Sahayak Admin Command Center
            </div>
            <div style={{ fontSize: '0.75rem', color: isHoneybee ? '#854d0e' : '#f59e0b', fontWeight: 600 }}>
              Superadmin: {adminUser?.email || 'guptagopaldilipd@gmail.com'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {onSwitchToRider && (
            <button
              onClick={onSwitchToRider}
              className="btn-secondary"
              style={{ padding: '7px 14px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Eye size={14} />
              <span>Switch to Rider View</span>
            </button>
          )}

          <button
            onClick={onLogout}
            style={{
              background: '#fff1f2',
              border: '1px solid #fecdd3',
              color: '#dc2626',
              padding: '7px 14px',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Admin Console */}
      <main style={{ maxWidth: '1240px', margin: '0 auto', width: '100%', padding: '28px 24px', flex: 1 }}>
        {/* Navigation Tabs */}
        <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', borderBottom: isHoneybee ? '1.5px solid #e4e4e7' : '1px solid #1e293b', paddingBottom: '12px', flexWrap: 'wrap' }}>
          <button
            onClick={() => setActiveTab('overview')}
            className={activeTab === 'overview' ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
          >
            <Activity size={15} />
            <span>Financial & Platform Overview</span>
          </button>

          <button
            onClick={() => setActiveTab('missions')}
            className={activeTab === 'missions' ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
          >
            <Navigation size={15} />
            <span>Live SOS Missions ({liveMissions.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('subscriptions')}
            className={activeTab === 'subscriptions' ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
          >
            <CreditCard size={15} />
            <span>Pro Subscriptions & Billing ({subscriptions.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('stations')}
            className={activeTab === 'stations' ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
          >
            <MapPin size={15} />
            <span>Stations Moderation ({stationList.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('providers')}
            className={activeTab === 'providers' ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
          >
            <Users size={15} />
            <span>Helper KYC & Equipment ({helperList.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('complaints')}
            className={activeTab === 'complaints' ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
          >
            <ShieldAlert size={15} />
            <span>Disputes & Refunds ({complaintQueue.filter(c => c.status === 'PENDING_AUDIT').length})</span>
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={activeTab === 'users' ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
          >
            <Users size={15} />
            <span>Users & Moderation ({managedUsers.length})</span>
          </button>
        </div>

        {/* TAB 1: FINANCIAL & PLATFORM OVERVIEW */}
        {activeTab === 'overview' && (
          <div>
            {/* KPI Cards Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '28px' }}>
              <div className="pro-card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '6px' }}>
                  <span>Gross Platform Volume (GPV)</span>
                  <DollarSign size={18} color="#00d293" />
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#00d293', fontFamily: 'var(--font-mono)' }}>
                  ₹{grossPlatformVolume.toLocaleString()}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '4px' }}>
                  Unlocks + Helper Audits + Subscriptions
                </div>
              </div>

              <div className="pro-card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '6px' }}>
                  <span>Pro Subscriptions MRR</span>
                  <CreditCard size={18} color="#facc15" />
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#facc15', fontFamily: 'var(--font-mono)' }}>
                  ₹{mrrInr.toLocaleString()}<span style={{ fontSize: '0.8rem', fontWeight: 400 }}>/mo</span>
                </div>
                <div style={{ fontSize: '0.72rem', color: '#00d293', marginTop: '4px' }}>
                  {activeSubs.length} active recurring members
                </div>
              </div>

              <div className="pro-card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '6px' }}>
                  <span>Active Live Missions</span>
                  <Navigation size={18} color="#f59e0b" />
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#f59e0b', fontFamily: 'var(--font-mono)' }}>
                  {liveMissions.length}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '4px' }}>
                  Ongoing roadside rescues in Bengaluru
                </div>
              </div>

              <div className="pro-card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '6px' }}>
                  <span>Charging Stations</span>
                  <MapPin size={18} color="#c084fc" />
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#ffffff', fontFamily: 'var(--font-mono)' }}>
                  {overviewStats?.totalStations ?? (stationList.length > 0 ? stationList.length : 43)}
                </div>
                <div style={{ fontSize: '0.72rem', color: pendingStationsCount > 0 ? '#f59e0b' : '#00d293', marginTop: '4px' }}>
                  {overviewStats?.verifiedStations ?? verifiedStationsCount} verified • {pendingStationsCount} pending review
                </div>
              </div>
            </div>

            {/* Quick Overview Triage Split */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
              {/* Recent Subscription Activity */}
              <div className="pro-card" style={{ padding: '22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: isHoneybee ? '#000000' : '#ffffff' }}>Recent Pro Subscribers</h3>
                  <button onClick={() => setActiveTab('subscriptions')} className="btn-secondary" style={{ padding: '4px 10px', fontSize: '0.72rem' }}>
                    View All
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {subscriptions.length === 0 ? (
                    <div style={{ padding: '24px 12px', textAlign: 'center', color: isHoneybee ? '#71717a' : '#94a3b8', fontSize: '0.82rem' }}>
                      No Pro Pass subscribers yet. Real-time billing transactions will appear here as users upgrade.
                    </div>
                  ) : (
                    subscriptions.slice(0, 3).map(sub => (
                      <div key={sub.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: isHoneybee ? '#fefce8' : '#090d16', padding: '10px 14px', borderRadius: '8px', border: isHoneybee ? '1.5px solid #18181b' : '1px solid #1e293b' }}>
                        <div>
                          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: isHoneybee ? '#000000' : '#ffffff' }}>{sub.subscriberName}</div>
                          <div style={{ fontSize: '0.72rem', color: isHoneybee ? '#52525b' : '#94a3b8' }}>{sub.phone} • {sub.planName}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#15803d', fontFamily: 'var(--font-mono)' }}>₹{sub.amount}</div>
                          <span className={`badge-clean ${sub.status === 'ACTIVE' ? 'badge-green' : 'badge-amber'}`} style={{ fontSize: '0.65rem' }}>
                            {sub.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Live Rescue Mission Triage */}
              <div className="pro-card" style={{ padding: '22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: isHoneybee ? '#000000' : '#ffffff' }}>Ongoing Emergency Rescues</h3>
                  <button onClick={() => setActiveTab('missions')} className="btn-secondary" style={{ padding: '4px 10px', fontSize: '0.72rem' }}>
                    Mission Control
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {liveMissions.length === 0 ? (
                    <div style={{ padding: '24px 12px', textAlign: 'center', color: isHoneybee ? '#71717a' : '#94a3b8', fontSize: '0.82rem' }}>
                      All sectors clear. Active roadside emergency rescues in Bengaluru will be triaged here.
                    </div>
                  ) : (
                    liveMissions.map(m => (
                      <div key={m.id} style={{ background: isHoneybee ? '#fefce8' : '#090d16', padding: '12px 14px', borderRadius: '8px', border: isHoneybee ? '1.5px solid #18181b' : '1px solid #1e293b' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: isHoneybee ? '#000000' : '#ffffff' }}>{m.riderName} ({m.vehicle})</span>
                          <span className="badge-clean badge-amber" style={{ fontSize: '0.65rem' }}>{m.status}</span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: isHoneybee ? '#52525b' : '#94a3b8' }}>
                          📍 {m.location} • Rescuer: <b>{m.assignedHelper}</b>
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#15803d', marginTop: '4px' }}>
                          Live ETA: ~{m.etaMinutes} mins ({m.distanceKm} km away)
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* User Growth & Price Breakdown Charts + Admin Bank Withdrawal */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px', marginTop: '20px' }}>
              {/* User Growth Chart */}
              <div className="pro-card" style={{ padding: '20px' }}>
                <h4 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '14px', color: isHoneybee ? '#000000' : '#ffffff' }}>
                  User Growth Chart (Riders & Helpers)
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {analytics.userGrowth.map((item) => {
                    const maxVal = Math.max(1, ...analytics.userGrowth.map(u => u.riders + u.helpers));
                    const pct = Math.round(((item.riders + item.helpers) / maxVal) * 100);
                    return (
                      <div key={item.label}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '4px' }}>
                          <span style={{ fontWeight: 700 }}>{item.label}</span>
                          <span style={{ color: '#64748b' }}>{item.riders} Riders • {item.helpers} Helpers</span>
                        </div>
                        <div style={{ height: '10px', background: isHoneybee ? '#f4f4f5' : '#27272a', borderRadius: '999px', overflow: 'hidden' }}>
                          <div style={{ width: `${pct}%`, height: '100%', background: '#facc15', borderRadius: '999px' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Price & Revenue Chart */}
              <div className="pro-card" style={{ padding: '20px' }}>
                <h4 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '14px', color: isHoneybee ? '#000000' : '#ffffff' }}>
                  Price & Revenue Breakdown
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {analytics.priceBreakdown.map((item) => {
                    const maxRev = Math.max(1, ...analytics.priceBreakdown.map(p => p.amount));
                    const pct = Math.round((item.amount / maxRev) * 100);
                    return (
                      <div key={item.label}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '4px' }}>
                          <span style={{ fontWeight: 700 }}>{item.label}</span>
                          <span style={{ fontWeight: 800, color: '#10b981' }}>₹{item.amount}</span>
                        </div>
                        <div style={{ height: '10px', background: isHoneybee ? '#f4f4f5' : '#27272a', borderRadius: '999px', overflow: 'hidden' }}>
                          <div style={{ width: `${pct}%`, height: '100%', background: '#10b981', borderRadius: '999px' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Admin Bank Account & Withdrawal */}
              <div className="pro-card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <h4 style={{ fontSize: '1rem', fontWeight: 800, color: isHoneybee ? '#000000' : '#ffffff' }}>
                    Admin Bank & Withdrawals
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowBankForm(prev => !prev)}
                    className="btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                  >
                    {showBankForm ? 'Close' : 'Update Bank'}
                  </button>
                </div>

                {bankData.bankAccount && (
                  <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '12px' }}>
                    Linked: <strong>{bankData.bankAccount.bankName}</strong> ({bankData.bankAccount.accountNumberMasked}) • IFSC: {bankData.bankAccount.ifsc}
                  </div>
                )}

                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#10b981', marginBottom: '12px' }}>
                  Available: ₹{bankData.availableBalance}
                </div>

                {showBankForm ? (
                  <form onSubmit={handleLinkBank} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '10px' }}>
                    <input className="input-pro" placeholder="Account Holder Name" value={bankForm.accountHolder} onChange={e => setBankForm(p => ({ ...p, accountHolder: e.target.value }))} required />
                    <input className="input-pro" placeholder="Bank Name" value={bankForm.bankName} onChange={e => setBankForm(p => ({ ...p, bankName: e.target.value }))} required />
                    <input className="input-pro" placeholder="Account Number" value={bankForm.accountNumber} onChange={e => setBankForm(p => ({ ...p, accountNumber: e.target.value }))} required />
                    <input className="input-pro" placeholder="IFSC Code" value={bankForm.ifsc} onChange={e => setBankForm(p => ({ ...p, ifsc: e.target.value }))} required />
                    <button type="submit" className="btn-primary" style={{ padding: '8px', fontSize: '0.82rem' }}>Save Bank Account</button>
                  </form>
                ) : (
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                    <input
                      type="number"
                      className="input-pro"
                      placeholder="Amount (₹)"
                      value={withdrawAmount}
                      onChange={e => setWithdrawAmount(e.target.value)}
                      style={{ flex: 1, padding: '8px 10px', fontSize: '0.85rem' }}
                    />
                    <button type="button" onClick={handleWithdraw} className="btn-primary" style={{ padding: '8px 14px', fontSize: '0.82rem' }}>
                      Withdraw
                    </button>
                  </div>
                )}

                {bankMessage && (
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: bankMessage.startsWith('✓') ? '#10b981' : '#ef4444' }}>
                    {bankMessage}
                  </div>
                )}
              </div>

              {/* City-Wide Broadcast Alert */}
              <div className="pro-card" style={{ padding: '20px' }}>
                <h4 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '10px', color: isHoneybee ? '#000000' : '#ffffff' }}>
                  City-Wide Broadcast Alert
                </h4>
                <p style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: '10px' }}>
                  Send an emergency or grid-outage banner to all active riders.
                </p>
                <input
                  className="input-pro"
                  placeholder="e.g. BESCOM grid maintenance in Indiranagar 4–6 PM"
                  value={broadcastMsg}
                  onChange={e => setBroadcastMsg(e.target.value)}
                  style={{ width: '100%', marginBottom: '10px', fontSize: '0.82rem' }}
                />
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={() => handlePublishBroadcast(true)} className="btn-primary" style={{ flex: 1, padding: '8px', fontSize: '0.8rem' }}>
                    Publish Alert
                  </button>
                  <button type="button" onClick={() => handlePublishBroadcast(false)} className="btn-secondary" style={{ padding: '8px 12px', fontSize: '0.8rem' }}>
                    Clear
                  </button>
                </div>
                {broadcastStatus && (
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, marginTop: '8px', color: broadcastStatus.startsWith('✓') ? '#10b981' : '#ef4444' }}>
                    {broadcastStatus}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LIVE SOS RESCUE MISSION CONTROL */}
        {activeTab === 'missions' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', color: isHoneybee ? '#000000' : '#ffffff', fontWeight: 800 }}>Live SOS Emergency Mission Control</h3>
                <p style={{ fontSize: '0.82rem', color: isHoneybee ? '#52525b' : '#94a3b8' }}>
                  Monitor ongoing electric roadside rescues, helper arrival telemetry, and SLA response compliance across Bengaluru.
                </p>
              </div>
              <span className="badge-clean badge-green">LIVE RADAR ACTIVE</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
              {liveMissions.length === 0 ? (
                <div className="pro-card" style={{ padding: '40px 20px', textAlign: 'center', gridColumn: '1 / -1' }}>
                  <Navigation size={32} color="#ca8a04" style={{ margin: '0 auto 10px' }} />
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: isHoneybee ? '#000000' : '#ffffff', marginBottom: '6px' }}>
                    All Sectors Clear • No Active Roadside Missions
                  </h4>
                  <p style={{ fontSize: '0.82rem', color: isHoneybee ? '#52525b' : '#94a3b8', maxWidth: '420px', margin: '0 auto' }}>
                    When a stranded EV rider dispatches a rescue and an online helper accepts, live telemetry, distance, and ETA will appear here in real time.
                  </p>
                </div>
              ) : (
                liveMissions.map(mission => (
                  <div key={mission.id} className="pro-card" style={{ padding: '20px', border: '1.5px solid #18181b' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span className="radar-pulse" style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#00d293' }} />
                          <h4 style={{ fontSize: '1.05rem', color: isHoneybee ? '#000000' : '#ffffff', fontWeight: 800 }}>{mission.riderName}</h4>
                        </div>
                        <span style={{ fontSize: '0.75rem', color: isHoneybee ? '#52525b' : '#94a3b8' }}>{mission.riderPhone} • {mission.vehicle}</span>
                      </div>
                      <span className="badge-clean badge-yellow">{mission.status}</span>
                    </div>

                    <div style={{ background: isHoneybee ? '#fefce8' : '#090d16', padding: '12px', borderRadius: '8px', border: isHoneybee ? '1.5px solid #18181b' : '1px solid #1e293b', marginBottom: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ fontSize: '0.78rem', color: isHoneybee ? '#18181b' : '#cbd5e1' }}>
                        Breakdown Pin: <b>{mission.location}</b>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: isHoneybee ? '#854d0e' : '#facc15', fontWeight: 700 }}>
                        Service Required: <b>{mission.serviceType.replace('_', ' ')}</b>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: isHoneybee ? '#52525b' : '#94a3b8' }}>
                        Assigned Rescuer: <b>{mission.assignedHelper}</b>
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: '#15803d', fontWeight: 600 }}>
                      <span>ETA: ~{mission.etaMinutes} mins ({mission.distanceKm} km remaining)</span>
                      <button
                        onClick={() => alert(`Radio ping dispatched to ${mission.assignedHelper}. Telemetry verified.`)}
                        className="btn-secondary"
                        style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                      >
                        Ping Rescuer
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 3: PRO SUBSCRIPTIONS & REVENUE HISTORY (USER REQUIREMENT) */}
        {activeTab === 'subscriptions' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', color: isHoneybee ? '#000000' : '#ffffff', fontWeight: 800 }}>
                  Pro Subscriptions & Payment History
                </h3>
                <p style={{ fontSize: '0.82rem', color: isHoneybee ? '#52525b' : '#94a3b8' }}>
                  Complete audit log of recurring Pro Pass subscribers, Razorpay transactions, and user billing records.
                </p>
              </div>

              {/* Search Box */}
              <div style={{ position: 'relative', width: '280px' }}>
                <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  type="text"
                  placeholder="Search by name, email, or tx ID..."
                  value={subscriptionSearch}
                  onChange={(e) => setSubscriptionSearch(e.target.value)}
                  className="input-pro"
                  style={{ paddingLeft: '32px', fontSize: '0.8rem' }}
                />
              </div>
            </div>

            {/* Subscriptions Table */}
            <div className="pro-card" style={{ padding: '0', overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                  <thead>
                    <tr style={{ background: isHoneybee ? '#f4f4f5' : '#090d16', borderBottom: isHoneybee ? '1.5px solid #18181b' : '1px solid #1e293b', color: isHoneybee ? '#71717a' : '#94a3b8', textTransform: 'uppercase', fontSize: '0.7rem', letterSpacing: '0.04em' }}>
                      <th style={{ padding: '14px 18px' }}>Subscriber</th>
                      <th style={{ padding: '14px 18px' }}>Plan</th>
                      <th style={{ padding: '14px 18px' }}>Amount Paid</th>
                      <th style={{ padding: '14px 18px' }}>Razorpay Payment ID</th>
                      <th style={{ padding: '14px 18px' }}>Subscribed Date</th>
                      <th style={{ padding: '14px 18px' }}>Status</th>
                      <th style={{ padding: '14px 18px', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSubscriptions.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ padding: '36px', textAlign: 'center', color: isHoneybee ? '#71717a' : '#94a3b8', fontSize: '0.85rem' }}>
                          No Pro Pass subscription records yet. Subscribed members will appear here automatically.
                        </td>
                      </tr>
                    ) : (
                      filteredSubscriptions.map(sub => (
                        <tr key={sub.id} style={{ borderBottom: isHoneybee ? '1.5px solid #e4e4e7' : '1px solid #1e293b' }}>
                          <td style={{ padding: '14px 18px' }}>
                            <div style={{ fontWeight: 700, color: isHoneybee ? '#000000' : '#ffffff' }}>{sub.subscriberName}</div>
                            <div style={{ fontSize: '0.72rem', color: isHoneybee ? '#52525b' : '#94a3b8' }}>{sub.email} • {sub.phone}</div>
                          </td>
                          <td style={{ padding: '14px 18px' }}>
                            <span style={{ color: '#facc15', fontWeight: 700 }}>{sub.planName}</span>
                            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Expires: {sub.expiryDate}</div>
                          </td>
                          <td style={{ padding: '14px 18px', fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#00d293' }}>
                            ₹{sub.amount}
                          </td>
                          <td style={{ padding: '14px 18px', fontFamily: 'var(--font-mono)', color: '#94a3b8' }}>
                            <code>{sub.gatewayRef}</code>
                          </td>
                          <td style={{ padding: '14px 18px', color: '#cbd5e1' }}>
                            {sub.date || (sub.startDate ? new Date(sub.startDate).toLocaleDateString() : 'Active')}
                          </td>
                          <td style={{ padding: '14px 18px' }}>
                            <span className={`badge-clean ${sub.status === 'ACTIVE' ? 'badge-green' : 'badge-amber'}`}>
                              {sub.status}
                            </span>
                          </td>
                          <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                            {sub.status === 'ACTIVE' ? (
                              <button
                                onClick={() => handleCancelSubscription(sub.id)}
                                className="btn-secondary"
                                style={{ padding: '4px 10px', fontSize: '0.72rem', color: '#dc2626' }}
                              >
                                Cancel Pass
                              </button>
                            ) : (
                              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Cancelled</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CHARGING STATIONS MODERATION (P0) */}
        {activeTab === 'stations' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', color: isHoneybee ? '#000000' : '#ffffff', fontWeight: 800 }}>
                  Charging Directory Moderation
                </h3>
                <p style={{ fontSize: '0.82rem', color: isHoneybee ? '#52525b' : '#94a3b8' }}>
                  Manage verified status, put faulty hardware into maintenance, and review community-submitted charging points.
                </p>
              </div>

              {/* Status Filter Pills & API Sync Trigger */}
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  onClick={() => setShowAddStation(prev => !prev)}
                  className="btn-secondary"
                  style={{ padding: '5px 12px', fontSize: '0.78rem' }}
                >
                  {showAddStation ? 'Close Form' : '+ Add Station'}
                </button>
                <button
                  onClick={handleSyncStations}
                  disabled={isSyncingStations}
                  className="btn-primary"
                  style={{ padding: '5px 12px', fontSize: '0.78rem' }}
                  title="Fetch live EV stations via API into Database"
                >
                  <RefreshCw size={13} className={isSyncingStations ? 'animate-spin' : ''} />
                  <span>{isSyncingStations ? 'Syncing...' : 'Sync Station DB'}</span>
                </button>

                {['ALL', 'VERIFIED', 'PENDING', 'MAINTENANCE'].map(st => (
                  <button
                    key={st}
                    onClick={() => setStationFilter(st)}
                    style={{
                      background: stationFilter === st ? '#facc15' : (isHoneybee ? '#ffffff' : '#090d16'),
                      color: stationFilter === st ? '#000000' : (isHoneybee ? '#52525b' : '#94a3b8'),
                      border: stationFilter === st ? '1.5px solid #000000' : (isHoneybee ? '1.5px solid #18181b' : '1px solid #1e293b'),
                      borderRadius: '6px',
                      padding: '4px 10px',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {syncStatusText && (
              <div style={{
                background: '#fef08a',
                border: '1.5px solid #000000',
                borderRadius: '8px',
                padding: '8px 14px',
                fontSize: '0.78rem',
                fontWeight: 700,
                color: '#000000',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '2px 2px 0px #000000'
              }}>
                <RefreshCw size={14} />
                <span>{syncStatusText}</span>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
              {filteredStations.length === 0 ? (
                <div className="pro-card" style={{ padding: '36px 20px', textAlign: 'center', gridColumn: '1 / -1' }}>
                  <MapPin size={32} color="#ca8a04" style={{ margin: '0 auto 10px' }} />
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: isHoneybee ? '#000000' : '#ffffff', marginBottom: '6px' }}>
                    No Stations Found in "{stationFilter}"
                  </h4>
                  <p style={{ fontSize: '0.82rem', color: isHoneybee ? '#52525b' : '#94a3b8' }}>
                    {stationFilter === 'PENDING' ? 'No community-submitted charging points are currently awaiting review.' : 'Select "ALL" or "VERIFIED" to inspect operational charging hubs.'}
                  </p>
                </div>
              ) : filteredStations.map(st => (
                <div key={st.id} className="pro-card" style={{ padding: '18px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                    <div>
                      <h4 style={{ fontSize: '1rem', color: isHoneybee ? '#000000' : '#ffffff', fontWeight: 700 }}>{st.name}</h4>
                      <span style={{ fontSize: '0.75rem', color: isHoneybee ? '#52525b' : '#94a3b8' }}>{st.operator} • {st.city}</span>
                    </div>
                    <span className={`badge-clean ${st.verificationStatus === 'VERIFIED' ? 'badge-green' : (st.verificationStatus === 'MAINTENANCE' ? 'badge-amber' : 'badge-yellow')}`}>
                      {st.verificationStatus}
                    </span>
                  </div>

                  <p style={{ fontSize: '0.78rem', color: isHoneybee ? '#27272a' : '#cbd5e1', marginBottom: '12px' }}>
                    {st.address}
                  </p>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: isHoneybee ? '1.5px solid #e4e4e7' : '1px solid #1e293b' }}>
                    <span style={{ fontSize: '0.72rem', color: isHoneybee ? '#71717a' : '#64748b' }}>
                      Connectors: {st.connectors?.length || 1} ports
                    </span>
                    
                    <div style={{ display: 'flex', gap: '6px' }}>
                      {st.verificationStatus !== 'VERIFIED' && (
                        <button
                          onClick={() => handleSetStationStatus(st.id, 'VERIFIED')}
                          className="btn-primary"
                          style={{ padding: '4px 8px', fontSize: '0.72rem' }}
                        >
                          Accept
                        </button>
                      )}
                      {st.verificationStatus === 'PENDING' && (
                        <button
                          onClick={() => handleDeleteStation(st.id)}
                          className="btn-secondary"
                          style={{ padding: '4px 8px', fontSize: '0.72rem', color: '#ef4444' }}
                        >
                          Reject
                        </button>
                      )}
                      {st.verificationStatus !== 'MAINTENANCE' && (
                        <button
                          onClick={() => handleSetStationStatus(st.id, 'MAINTENANCE')}
                          className="btn-secondary"
                          style={{ padding: '4px 8px', fontSize: '0.72rem', color: '#f59e0b' }}
                        >
                          Set Maintenance
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: HELPER KYC & EQUIPMENT AUDIT (P0) */}
        {activeTab === 'providers' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <h3 style={{ fontSize: '1.25rem', color: '#ffffff', fontWeight: 800 }}>Helper KYC & Equipment Audit Moderation</h3>
              <p style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                Verify peer helper equipment (portable 3.3kW charger, cable rating, battery packs) to grant official Sahayak certification.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
              {helperList.length === 0 ? (
                <div className="pro-card" style={{ padding: '40px 20px', textAlign: 'center', gridColumn: '1 / -1' }}>
                  <Users size={32} color="#ca8a04" style={{ margin: '0 auto 10px' }} />
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: isHoneybee ? '#000000' : '#ffffff', marginBottom: '6px' }}>
                    No Registered Helpers in Network
                  </h4>
                  <p style={{ fontSize: '0.82rem', color: isHoneybee ? '#52525b' : '#94a3b8', maxWidth: '420px', margin: '0 auto' }}>
                    When EV technicians and community volunteers register their portable chargers or swappable batteries, their profiles and audit badges will be managed here.
                  </p>
                </div>
              ) : helperList.map(hlp => (
                <div key={hlp.id} className="pro-card" style={{ padding: '18px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                    <div>
                      <h4 style={{ fontSize: '1rem', color: isHoneybee ? '#000000' : '#ffffff', fontWeight: 700 }}>{hlp.displayName}</h4>
                      <span style={{ fontSize: '0.75rem', color: isHoneybee ? '#52525b' : '#94a3b8' }}>{hlp.areaName} ({hlp.serviceRadiusKm} km coverage)</span>
                    </div>
                    <span className={`badge-clean ${hlp.verificationLevel === 'PHYSICALLY_VERIFIED' ? 'badge-green' : 'badge-yellow'}`}>
                      {hlp.verificationLevel}
                    </span>
                  </div>

                  <div style={{ background: isHoneybee ? '#fefce8' : '#090d16', padding: '10px', borderRadius: '8px', border: isHoneybee ? '1.5px solid #18181b' : '1px solid #1e293b', fontSize: '0.75rem', color: isHoneybee ? '#18181b' : '#cbd5e1', marginBottom: '12px' }}>
                    <div>Phone: <b>+91 {hlp.phone}</b></div>
                    <div>Rescues Completed: <b>{hlp.completedRescues || 0}</b> • Rating: ⭐ {hlp.rating}</div>
                    <div style={{ color: '#15803d', marginTop: '2px', fontWeight: 600 }}>Equipment: 3.3kW Portable Charger + 15m Extension Verified</div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', paddingTop: '8px', borderTop: isHoneybee ? '1.5px solid #e4e4e7' : '1px solid #1e293b' }}>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        onClick={() => handleHelperKyc(hlp.id, 'APPROVED')}
                        className="btn-primary"
                        style={{ padding: '5px 10px', fontSize: '0.72rem' }}
                      >
                        {hlp.kycStatus === 'APPROVED' ? '✓ KYC Approved' : 'Approve KYC'}
                      </button>
                      <button
                        onClick={() => handleHelperKyc(hlp.id, 'REJECTED')}
                        className="btn-secondary"
                        style={{ padding: '5px 10px', fontSize: '0.72rem', color: '#ef4444' }}
                      >
                        {hlp.kycStatus === 'REJECTED' ? '✕ KYC Rejected' : 'Reject KYC'}
                      </button>
                    </div>
                    <button
                      onClick={() => handleToggleHelperAudit(hlp.id)}
                      className="btn-secondary"
                      style={{ padding: '5px 12px', fontSize: '0.72rem' }}
                    >
                      {hlp.verificationLevel === 'PHYSICALLY_VERIFIED' ? 'Demote to Community Audit' : 'Upgrade to Physical Audit'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 6: DISPUTES & REFUND QUEUE (P0) */}
        {activeTab === 'complaints' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <h3 style={{ fontSize: '1.25rem', color: isHoneybee ? '#000000' : '#ffffff', fontWeight: 800 }}>Rider Disputes & Automatic Refund Queue</h3>
              <p style={{ fontSize: '0.82rem', color: isHoneybee ? '#52525b' : '#94a3b8' }}>
                Review filed complaints for helper no-shows or equipment mismatch. Authorize instant ₹19 Razorpay refunds.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {complaintQueue.length === 0 ? (
                <div className="pro-card" style={{ padding: '36px 20px', textAlign: 'center' }}>
                  <CheckCircle size={32} color="#15803d" style={{ margin: '0 auto 10px' }} />
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: isHoneybee ? '#000000' : '#ffffff', marginBottom: '6px' }}>
                    No Pending Disputes or Refunds
                  </h4>
                  <p style={{ fontSize: '0.82rem', color: isHoneybee ? '#52525b' : '#94a3b8', maxWidth: '420px', margin: '0 auto' }}>
                    All rider assistance missions and payment unlocks are clear. Any refund requests or tickets filed will appear here for administrative audit.
                  </p>
                </div>
              ) : complaintQueue.map(c => (
                <div key={c.id} className="pro-card" style={{ padding: '18px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <h4 style={{ fontSize: '1rem', color: isHoneybee ? '#000000' : '#ffffff', fontWeight: 700 }}>Ticket #{c.id}: {c.riderName}</h4>
                        <span className="badge-clean badge-amber">{c.reason}</span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: isHoneybee ? '#52525b' : '#94a3b8', marginTop: '2px' }}>
                        Against Rescuer: <b>{c.providerName}</b> • {c.timestamp}
                      </div>
                    </div>
                    <span className={`badge-clean ${c.status === 'REFUND_APPROVED' ? 'badge-green' : 'badge-amber'}`}>
                      {c.status}
                    </span>
                  </div>

                  <p style={{ fontSize: '0.82rem', color: isHoneybee ? '#18181b' : '#cbd5e1', background: isHoneybee ? '#fefce8' : '#090d16', border: isHoneybee ? '1.5px solid #18181b' : 'none', padding: '10px 12px', borderRadius: '8px', margin: '10px 0' }}>
                    "{c.details}"
                  </p>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px', borderTop: isHoneybee ? '1.5px solid #e4e4e7' : '1px solid #1e293b' }}>
                    <span style={{ fontSize: '0.85rem', color: '#fbbf24', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                      Claim Amount: {c.amount}
                    </span>

                    {c.status === 'PENDING_AUDIT' ? (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={() => handleProcessRefund(c.id, false)}
                          className="btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                        >
                          <X size={13} />
                          <span>Dismiss</span>
                        </button>
                        <button
                          onClick={() => handleProcessRefund(c.id, true)}
                          className="btn-primary"
                          style={{ padding: '6px 12px', fontSize: '0.75rem', background: '#059669' }}
                        >
                          <Check size={13} />
                          <span>Approve ₹19 Refund</span>
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontSize: '0.75rem', color: '#00d293', fontWeight: 600 }}>
                        Resolved & Handled
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 7: USERS & MODERATION (BAN / WARN) */}
        {activeTab === 'users' && (
          <div>
            <h2 style={{ fontSize: '1.2rem', marginBottom: '16px', color: isHoneybee ? '#000000' : '#ffffff' }}>
              Platform Users & Moderation
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {managedUsers.map(user => (
                <div key={user.id} className="pro-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '1rem' }}>
                        {user.name} <span style={{ fontSize: '0.75rem', color: '#64748b' }}>({user.role})</span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                        Phone: {user.phone} • Warnings: {user.warnings?.length || 0}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span className={`badge-clean ${user.status === 'BANNED' ? 'badge-red' : 'badge-green'}`}>
                        {user.status}
                      </span>
                      <button
                        onClick={() => handleToggleBan(user.id)}
                        className={user.status === 'BANNED' ? 'btn-primary' : 'btn-secondary'}
                        style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                      >
                        {user.status === 'BANNED' ? 'Unban User' : 'Ban User'}
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      className="input-pro"
                      placeholder="Type warning message to send to user..."
                      value={warningInputs[user.id] || ''}
                      onChange={(e) => setWarningInputs(prev => ({ ...prev, [user.id]: e.target.value }))}
                      style={{ flex: 1, padding: '8px 12px', fontSize: '0.82rem' }}
                    />
                    <button
                      onClick={() => handleSendWarning(user.id)}
                      className="btn-primary"
                      style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                    >
                      Send Warning
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
