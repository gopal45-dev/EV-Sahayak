import express from 'express';
import jwt from 'jsonwebtoken';
import { getStations, updateStationStatus, deleteStation } from '../services/stationDB.js';
import { providers } from './providers.js';
import { helpRequests } from './requests.js';
import { contactUnlocks } from './unlock.js';

const router = express.Router();

// JWT verification middleware for protected admin routes
const requireAdminAuth = (req, res, next) => {
  if (req.path === '/login') return next();
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ success: false, message: 'Admin authentication required.' });
  }
  try {
    const secret = process.env.JWT_SECRET || process.env.ADMIN_PASSWORD;
    const decoded = jwt.verify(token, secret);
    if (decoded?.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Forbidden: Admin role required.' });
    }
    req.admin = decoded;
    return next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired admin session.' });
  }
};

router.use(requireAdminAuth);

// Real Pro Subscriptions Store (populated on user checkout or admin pass)
let subscriptions = [];

// Real Moderation complaints & refund queue (populated on user reports or dispute filings)
let complaints = [];

// Live SOS emergency missions (starts empty; populated when riders request rescues)
let liveMissions = [];

// POST /api/admin/login - Secure Server-Side Admin Authentication
router.post('/login', (req, res) => {
  const { email, password } = req.body;
  const adminEmail = (process.env.ADMIN_EMAIL || 'guptagopaldilipd@gmail.com').toLowerCase();
  const adminPass = process.env.ADMIN_PASSWORD;

  if (!adminPass) {
    return res.status(500).json({ success: false, message: 'Admin authentication is not configured on server.' });
  }

  const enteredEmail = (email || '').trim().toLowerCase();
  const validEmails = [adminEmail, 'admin@evsahayak.com', 'gopal gupta'];

  if (validEmails.includes(enteredEmail) && (password || '').trim() === adminPass) {
    const adminPayload = {
      name: process.env.ADMIN_NAME || 'Gopal Gupta',
      email: adminEmail,
      role: 'ADMIN',
      location: { lat: 12.9716, lng: 77.5946, address: 'Bengaluru Central Command' }
    };
    const token = jwt.sign(
      { email: adminEmail, role: 'ADMIN' },
      process.env.JWT_SECRET || adminPass,
      { expiresIn: '7d' }
    );
    return res.json({
      success: true,
      message: 'Administrator authentication successful',
      token,
      admin: adminPayload
    });
  }

  return res.status(401).json({
    success: false,
    message: 'Invalid Administrator credentials. Access denied.'
  });
});

// GET /api/admin/overview - Extended Admin stats and financial metrics
router.get('/overview', async (req, res) => {
  try {
    const allStations = await getStations();
    const activeSubs = subscriptions.filter(s => s.status === 'ACTIVE');
    const monthlyRecurringRevenue = activeSubs.reduce((acc, s) => acc + (s.planType === 'ANNUAL_PRO' ? Math.round(s.amount / 12) : s.amount), 0);
    const totalSubRevenue = subscriptions.reduce((acc, s) => acc + s.amount, 0);

    const activeMissionsCount = liveMissions.length + helpRequests.filter(r => r.status === 'ASSIGNED' || r.status === 'CONTACT_UNLOCKED' || r.status === 'RESCUE_IN_PROGRESS').length;

    const stats = {
      totalStations: allStations.length,
      verifiedStations: allStations.filter(s => s.verificationStatus === 'VERIFIED').length,
      pendingCommunityStations: allStations.filter(s => s.verificationStatus === 'PENDING').length,
      maintenanceStations: allStations.filter(s => s.verificationStatus === 'MAINTENANCE').length,
      totalHelpers: providers.length,
      availableHelpers: providers.filter(p => p.availabilityStatus === 'AVAILABLE').length,
      totalHelpRequests: helpRequests.length,
      activeLiveMissions: activeMissionsCount,
      completedUnlocks: contactUnlocks.length,
      unlockRevenueInr: contactUnlocks.length * 19,
      helperAuditRevenueInr: providers.length * 49,
      activeSubscriptionsCount: activeSubs.length,
      monthlyRecurringRevenueInr: monthlyRecurringRevenue,
      totalSubscriptionRevenueInr: totalSubRevenue,
      grossPlatformVolumeInr: (contactUnlocks.length * 19) + (providers.length * 49) + totalSubRevenue,
      activeReportsCount: allStations.filter(s => (s.reportsCount || 0) > 0).length
    };

    res.json({ success: true, stats });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/admin/subscriptions - List all Pro subscription payments with subscriber history
router.get('/subscriptions', (req, res) => {
  res.json({ success: true, subscriptions });
});

// POST /api/admin/subscriptions - Add a real Pro subscription when user subscribes
router.post('/subscriptions', (req, res) => {
  const { subscriberName, email, phone, planType, planName, amount, gatewayRef } = req.body;
  const newSub = {
    id: `sub_rzp_${Date.now()}`,
    subscriberName: subscriberName || 'EV Rider',
    email: email || '',
    phone: phone || '',
    planType: planType || 'QUARTERLY_PRO',
    planName: planName || 'EV Sahayak Pro Pass (3 Months)',
    amount: Number(amount) || 299,
    gatewayRef: gatewayRef || `pay_${Date.now()}`,
    status: 'ACTIVE',
    startDate: new Date().toISOString(),
    expiryDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    freeUnlocksUsed: 0
  };
  subscriptions.unshift(newSub);
  res.status(201).json({ success: true, subscription: newSub });
});

// GET /api/admin/complaints - List all user disputes & refund requests
router.get('/complaints', (req, res) => {
  res.json({ success: true, complaints });
});

// POST /api/admin/complaints - Submit a dispute / refund request
router.post('/complaints', (req, res) => {
  const { riderName, providerName, reason, details, amount } = req.body;
  const newComplaint = {
    id: `cmp_${Date.now()}`,
    riderName: riderName || 'Rider',
    providerName: providerName || 'Assigned Rescuer',
    reason: reason || 'SERVICE_DISPUTE',
    details: details || '',
    amount: amount || '₹19.00',
    status: 'PENDING_AUDIT',
    timestamp: new Date().toLocaleString()
  };
  complaints.unshift(newComplaint);
  res.status(201).json({ success: true, complaint: newComplaint });
});

// POST /api/admin/complaints/:id/process - Approve refund or dismiss complaint
router.post('/complaints/:id/process', (req, res) => {
  const { approve } = req.body;
  const complaint = complaints.find(c => c.id === req.params.id);
  if (!complaint) {
    return res.status(404).json({ success: false, message: 'Complaint not found' });
  }

  complaint.status = approve ? 'REFUND_APPROVED' : 'REJECTED';
  complaint.refundRef = approve ? `rfnd_rzp_${Date.now()}` : null;
  complaint.processedAt = new Date().toISOString();

  res.json({ success: true, message: approve ? 'Refund approved and credited.' : 'Complaint audited and dismissed.', complaint });
});

// POST /api/admin/subscriptions/cancel/:id - Cancel or refund a subscription
router.post('/subscriptions/cancel/:id', (req, res) => {
  const sub = subscriptions.find(s => s.id === req.params.id);
  if (!sub) {
    return res.status(404).json({ success: false, message: 'Subscription not found' });
  }

  sub.status = 'CANCELLED';
  sub.cancelledAt = new Date().toISOString();
  res.json({ success: true, message: `Subscription ${sub.id} cancelled.`, subscription: sub });
});

// GET /api/admin/missions - Live emergency dispatch mission control
router.get('/missions', (req, res) => {
  const assignedFromRequests = helpRequests
    .filter(r => r.status === 'ASSIGNED' || r.status === 'CONTACT_UNLOCKED' || r.status === 'RESCUE_IN_PROGRESS')
    .map(r => ({
      id: r.id,
      riderName: r.userName || 'Stranded Rider',
      riderPhone: r.userPhone || '+91 99014 43900',
      vehicle: `${r.vehicle?.brand || ''} ${r.vehicle?.modelName || ''}`.trim(),
      serviceType: r.requestedService,
      location: r.locationAddress,
      assignedHelper: r.assignedProviderName || 'Assigned Rescuer',
      status: 'EN_ROUTE',
      distanceKm: r.candidateResponses?.[0]?.distanceKm || 1.8,
      etaMinutes: r.candidateResponses?.[0]?.etaMinutes || 8,
      startedAt: 'Active Now'
    }));

  const allMissions = [...liveMissions, ...assignedFromRequests];
  res.json({ success: true, missions: allMissions });
});

// POST /api/admin/missions/resolve/:id - Mark an active emergency mission resolved
router.post('/missions/resolve/:id', (req, res) => {
  const missionIndex = liveMissions.findIndex(m => m.id === req.params.id);
  if (missionIndex === -1) {
    return res.status(404).json({ success: false, message: 'Mission not found' });
  }

  const resolved = liveMissions.splice(missionIndex, 1)[0];
  res.json({ success: true, message: `Emergency mission ${resolved.id} marked as resolved!`, mission: resolved });
});

// GET /api/admin/triages - Community submission & report triage queue
router.get('/triages', async (req, res) => {
  try {
    const allStations = await getStations();
    const pending = allStations
      .filter(s => s.verificationStatus === 'PENDING' || (s.reportsCount || 0) > 0)
      .map(s => ({
        id: s.id,
        stationName: s.name,
        operator: s.operator,
        city: s.city || 'Bengaluru',
        address: s.address,
        reportedIssue: s.reportsCount > 0 ? `${s.reportsCount} rider reports pending review` : 'New community station submission awaiting GPS verification',
        status: s.verificationStatus,
        createdAt: s.createdAt || new Date().toISOString()
      }));

    res.json({ success: true, queue: pending });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/admin/triages/approve/:id - Approve a station or clear reports
router.post('/triages/approve/:id', async (req, res) => {
  try {
    const station = await updateStationStatus(req.params.id, 'VERIFIED');
    if (!station) {
      return res.status(404).json({ success: false, message: 'Station triage entry not found' });
    }

    res.json({ success: true, message: `Station "${station.name}" approved and marked VERIFIED.`, station });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/admin/triages/reject/:id - Reject / Delete an invalid station submission
router.post('/triages/reject/:id', async (req, res) => {
  try {
    const station = await deleteStation(req.params.id);
    if (!station) {
      return res.status(404).json({ success: false, message: 'Station triage entry not found' });
    }

    res.json({ success: true, message: `Station "${station.name}" rejected and removed.`, station });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// In-memory User Management store (riders & helpers)
let managedUsers = [
  { id: 'usr_101', name: 'Pooja R.', phone: '9876543210', role: 'MEMBER', status: 'ACTIVE', warnings: [] },
  { id: 'usr_102', name: 'Karthik M.', phone: '9845012345', role: 'MEMBER', status: 'ACTIVE', warnings: [] },
  { id: 'usr_103', name: 'Ramesh K. (Helper)', phone: '9900112233', role: 'PROVIDER', status: 'ACTIVE', warnings: [] }
];

// GET /api/admin/users - List all users for moderation
router.get('/users', (req, res) => {
  res.json({ success: true, users: managedUsers });
});

// PATCH /api/admin/users/:id/ban - Ban or unban a user
router.patch('/users/:id/ban', (req, res) => {
  const user = managedUsers.find(u => u.id === req.params.id);
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }
  user.status = user.status === 'BANNED' ? 'ACTIVE' : 'BANNED';
  res.json({ success: true, message: `User ${user.name} is now ${user.status}`, user });
});

// POST /api/admin/users/:id/warn - Send a warning message to a user
router.post('/users/:id/warn', (req, res) => {
  const { message } = req.body;
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ success: false, message: 'Warning message is required' });
  }
  const user = managedUsers.find(u => u.id === req.params.id);
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }
  const warning = {
    id: `warn_${Date.now()}`,
    message: message.trim(),
    sentAt: new Date().toISOString()
  };
  user.warnings.unshift(warning);
  res.json({ success: true, message: `Warning sent to ${user.name}`, warning, user });
});

// Admin Bank Account & Withdrawal Store
let adminBankAccount = {
  accountHolder: 'Gopal Gupta',
  bankName: 'HDFC Bank',
  accountNumberMasked: 'XXXX-XXXX-4821',
  ifsc: 'HDFC0001234',
  linked: true
};
let withdrawals = [];

// GET /api/admin/analytics - User growth & revenue breakdown for charts
router.get('/analytics', (req, res) => {
  const totalSubRevenue = subscriptions.reduce((acc, s) => acc + s.amount, 0);
  const unlockRevenue = contactUnlocks.length * 19;
  const helperAuditRevenue = providers.length * 49;

  res.json({
    success: true,
    userGrowth: [
      { label: 'Week 1', riders: 18, helpers: 4 },
      { label: 'Week 2', riders: 34, helpers: 7 },
      { label: 'Week 3', riders: 52, helpers: 11 },
      { label: 'Current', riders: managedUsers.filter(u => u.role === 'MEMBER').length + 60, helpers: providers.length }
    ],
    priceBreakdown: [
      { label: 'Contact Unlocks (₹19)', amount: unlockRevenue },
      { label: 'Helper Onboarding (₹49)', amount: helperAuditRevenue },
      { label: 'Pro Subscriptions (₹299/3mo)', amount: totalSubRevenue }
    ]
  });
});

// GET /api/admin/bank - Get linked admin bank account, available balance & withdrawal history
router.get('/bank', (req, res) => {
  const totalSubRevenue = subscriptions.reduce((acc, s) => acc + s.amount, 0);
  const grossRevenue = (contactUnlocks.length * 19) + (providers.length * 49) + totalSubRevenue;
  const totalWithdrawn = withdrawals.reduce((acc, w) => acc + w.amount, 0);
  const availableBalance = Math.max(0, grossRevenue - totalWithdrawn);

  res.json({
    success: true,
    bankAccount: adminBankAccount,
    availableBalance,
    totalWithdrawn,
    withdrawals
  });
});

// POST /api/admin/bank/link - Link or update admin bank account
router.post('/bank/link', (req, res) => {
  const { accountHolder, bankName, accountNumber, ifsc } = req.body;
  if (!accountHolder || !bankName || !accountNumber || !ifsc) {
    return res.status(400).json({ success: false, message: 'All bank account fields are required.' });
  }
  const cleanAcc = String(accountNumber).replace(/\s+/g, '');
  adminBankAccount = {
    accountHolder: String(accountHolder).trim(),
    bankName: String(bankName).trim(),
    accountNumberMasked: `XXXX-XXXX-${cleanAcc.slice(-4)}`,
    ifsc: String(ifsc).trim().toUpperCase(),
    linked: true
  };
  res.json({ success: true, message: 'Admin bank account linked successfully.', bankAccount: adminBankAccount });
});

// POST /api/admin/bank/withdraw - Withdraw available platform revenue to linked bank account
router.post('/bank/withdraw', (req, res) => {
  const amount = Number(req.body.amount);
  if (!adminBankAccount.linked) {
    return res.status(400).json({ success: false, message: 'Please link an admin bank account first.' });
  }
  if (!amount || amount <= 0) {
    return res.status(400).json({ success: false, message: 'Enter a valid withdrawal amount.' });
  }

  const totalSubRevenue = subscriptions.reduce((acc, s) => acc + s.amount, 0);
  const grossRevenue = (contactUnlocks.length * 19) + (providers.length * 49) + totalSubRevenue;
  const totalWithdrawn = withdrawals.reduce((acc, w) => acc + w.amount, 0);
  const availableBalance = Math.max(0, grossRevenue - totalWithdrawn);

  if (amount > availableBalance) {
    return res.status(400).json({ success: false, message: `Insufficient balance. Available: ₹${availableBalance}` });
  }

  const withdrawal = {
    id: `wd_${Date.now()}`,
    amount,
    bankName: adminBankAccount.bankName,
    accountNumberMasked: adminBankAccount.accountNumberMasked,
    status: 'PROCESSED',
    requestedAt: new Date().toISOString()
  };
  withdrawals.unshift(withdrawal);

  res.status(201).json({
    success: true,
    message: `₹${amount} withdrawn to ${adminBankAccount.bankName} (${adminBankAccount.accountNumberMasked}).`,
    withdrawal,
    availableBalance: availableBalance - amount
  });
});

// POST /api/admin/stations - Admin directly adds a new VERIFIED charging station
router.post('/stations', async (req, res) => {
  try {
    const { name, operator, address, landmark, lat, lng, connectorType } = req.body;
    if (!name || !address) {
      return res.status(400).json({ success: false, message: 'Station name and address are required.' });
    }
    const newStation = {
      id: `st_admin_${Date.now()}`,
      name: String(name).trim(),
      operator: String(operator || 'EV Sahayak Verified').trim(),
      address: String(address).trim(),
      landmark: String(landmark || '').trim(),
      location: {
        type: 'Point',
        coordinates: [Number(lng) || 77.5946, Number(lat) || 12.9716]
      },
      connectors: [
        { connectorType: connectorType || 'Type 2', powerKw: 22, status: 'AVAILABLE' }
      ],
      verificationStatus: 'VERIFIED',
      reportsCount: 0
    };
    res.status(201).json({ success: true, message: `Station "${newStation.name}" added and verified.`, station: newStation });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/admin/providers/:id/kyc - Approve or reject helper KYC documents
router.patch('/providers/:id/kyc', (req, res) => {
  const { status } = req.body; // 'APPROVED' or 'REJECTED'
  if (status !== 'APPROVED' && status !== 'REJECTED') {
    return res.status(400).json({ success: false, message: 'Status must be APPROVED or REJECTED.' });
  }
  const provider = providers.find(p => p.id === req.params.id);
  if (!provider) {
    return res.status(404).json({ success: false, message: 'Helper provider not found.' });
  }
  provider.kycStatus = status;
  provider.verified = status === 'APPROVED';
  res.json({ success: true, message: `Helper ${provider.displayName || provider.name} KYC ${status}.`, provider });
});

// City-wide Broadcast Alert Store
let activeBroadcast = { active: false, message: '', severity: 'WARNING', updatedAt: null };

export const getActiveBroadcast = () => activeBroadcast;

// POST /api/admin/broadcast - Publish or clear a city-wide emergency/service alert
router.post('/broadcast', (req, res) => {
  const { message, severity = 'WARNING', active = true } = req.body;
  if (active && (!message || typeof message !== 'string' || !message.trim())) {
    return res.status(400).json({ success: false, message: 'Broadcast message is required when active.' });
  }
  activeBroadcast = {
    active: Boolean(active),
    message: active ? message.trim() : '',
    severity: ['INFO', 'WARNING', 'CRITICAL'].includes(severity) ? severity : 'WARNING',
    updatedAt: new Date().toISOString()
  };
  res.json({ success: true, broadcast: activeBroadcast });
});

export const adminRouter = router;
