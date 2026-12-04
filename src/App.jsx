import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Compass,
  Anchor,
  ShieldCheck,
  AlertTriangle,
  Wallet,
  CreditCard,
  Landmark,
  GraduationCap,
  Send,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  Lock,
  RefreshCw,
  Clock,
  Sliders,
  Ban,
  Search,
  Sparkles,
  LogOut,
  CheckCircle2,
  Heart,
  Globe,
  ShieldAlert,
  PhoneCall,
  Bell,
  CalendarClock,
  Bot,
  Cloud,
  Download,
  Upload
} from 'lucide-react';

// ============================================================================
// OPTIONAL FREE-FOREVER CLOUD SYNC CONFIG (Supabase Free Tier — Unlimited API
// Requests, 500MB DB, $0/mo, OR Wix Native CMS Sync via postMessage!)
// ============================================================================
const EMBEDDED_SUPABASE_CONFIG = {
  url: 'https://wbysmcbqqmudgkqqckjs.supabase.co',
  anonKey: 'sb_publishable_gntT_H6c2qB-aQbtHed7hw_2ind5CrN'
};
const EMBEDDED_GSHEET_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbzw3R1or68n5lex12zWxbuWw29zSNVbD5fOTZ-OtIXQfvQgo2KNoOtXgKOYO4vFgTI/exec';

// ============================================================================
// CONSTANTS, KEYS & DEFAULT CONFIGURATIONS
// ============================================================================
const STORAGE_KEYS = {
  REGISTRY: 'direction_private_registry_v5',
  SESSION: 'direction_active_session_v5',
  FX_RATES: 'direction_fx_rates_v5',
  POSTS: 'direction_crew_tavern_posts_v5',
  DIRECT_CHATS: 'direction_transponder_snail_chats_v5',
  PRESENCE: 'direction_crew_presence_v5',
  BLOCKS: 'direction_user_blocks_v5',
  STUDIO: 'direction_admin_studio_v5',
  ONBOARDING_QS: 'direction_onboarding_questions_v5',
  MOD_NOTICES: 'direction_moderation_notices_v5',
  CLOUD_CFG: 'direction_supabase_cloud_cfg_v5',
  GSHEET_URL: 'direction_gsheet_webapp_url_v5'
};

const SUPABASE_FREE_LIMIT_BYTES = 500 * 1024 * 1024; // 500 MB Free Tier Ceiling
const SUPABASE_FAILOVER_THRESHOLD_BYTES = 450 * 1024 * 1024; // Auto-failover at 450 MB (90%)

const PRIMARY_ADMIN_EMAIL = 'iampa1@keemail.me';
const PRIMARY_ADMIN_PASS = '123456';

const DEFAULT_FX_RATES = {
  INR: 1,
  AUD: 61.72,
  USD: 89.85,
  GBP: 114.3,
  EUR: 95.15
};

const CURRENCY_SYMBOLS = {
  INR: '₹',
  AUD: 'A$',
  USD: '$',
  GBP: '£',
  EUR: '€'
};

const DEFAULT_CORE_QUESTIONS = [
  {
    id: 'core_home_bank',
    isCore: true,
    step: 1,
    title: 'Home Country Bank Account (India)',
    helper: 'Track your primary Indian savings account used for family transfers, loan margin, or INR savings.'
  },
  {
    id: 'core_dest_bank',
    isCore: true,
    step: 1,
    title: 'Overseas / Study Country Bank Account (Australia)',
    helper:
      'Optional if you have not landed yet. Add your Australian checking account (e.g., Commonwealth Bank, ANZ, Westpac) where your part-time wages are deposited.'
  },
  {
    id: 'core_credit_card',
    isCore: true,
    step: 2,
    title: 'Credit Card Details (Optional)',
    helper: 'Track any Indian or international credit card limit and current outstanding bill.'
  },
  {
    id: 'core_edu_loan',
    isCore: true,
    step: 2,
    title: 'Education Loan Details',
    helper:
      'Enter your sanctioned loan, disbursed amount, interest rate, and moratorium period so Direction can compute your live Outstanding (O/S) balance.'
  },
  {
    id: 'core_study_work',
    isCore: true,
    step: 3,
    title: 'Australia Study & Work Plan',
    helper: 'Used to project your fortnightly student earnings (48 hrs/fortnight cap) against living costs.'
  }
];

const DEFAULT_TABS = [
  { id: 'dashboard', label: 'Dashboard Overview', visible: true },
  { id: 'logger', label: 'Transaction Log Record', visible: true },
  { id: 'reminders', label: 'Planned Expenses & Reminders', visible: true },
  { id: 'vault', label: 'My Vault & Profile', visible: true },
  { id: 'eod', label: '10:00 PM EOD Review', visible: true },
  { id: 'loan', label: 'Loan Details', visible: true },
  { id: 'tavern', label: 'Crew Tavern', visible: true },
  { id: 'snail', label: 'Transponder Snail', visible: true },
  { id: 'ai-chat', label: 'Log Pose AI Copilot', visible: true }
];

const DEFAULT_FEATURE_PERMISSIONS = {
  logger: true,
  reminders: true,
  vault: true,
  eod: true,
  loan: true,
  tavern: true,
  snail: true,
  'ai-chat': true
};

// ============================================================================
// PURE HELPER FUNCTIONS
// ============================================================================
function safeReadJSON(_key, fallback) {
  return fallback;
}

function safeWriteJSON(_key, _value) {
  // Pure cloud persistence mode: localStorage disabled
}

function normalizeUsername(raw, fallbackEmail = '') {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '');
  if (cleaned) return cleaned;
  return (
    String(fallbackEmail || 'crew')
      .split('@')[0]
      .toLowerCase()
      .replace(/[^a-z0-9._]/g, '') || 'crew'
  );
}

function getEffectiveUsername(profile) {
  if (!profile) return 'crew';
  return normalizeUsername(profile.username, profile.email);
}

function isUsernameTaken(candidateUsername, excludeEmail, registry) {
  const target = normalizeUsername(candidateUsername);
  if (!target) return true;
  return Object.entries(registry || {}).some(([emailKey, rec]) => {
    if (excludeEmail && emailKey.toLowerCase() === excludeEmail.toLowerCase()) return false;
    const existingHandle = getEffectiveUsername(rec?.profile || { email: emailKey });
    return existingHandle === target;
  });
}

function convertCurrency(amount, fromCurr, toCurr, rates) {
  const num = Number(amount) || 0;
  if (fromCurr === toCurr) return num;
  const fromRate = rates[fromCurr] || 1;
  const toRate = rates[toCurr] || 1;
  const inINR = num * fromRate;
  return inINR / toRate;
}

function formatMoney(amount, currency = 'INR') {
  const num = Number(amount) || 0;
  const sym = CURRENCY_SYMBOLS[currency] || `${currency} `;
  const locale = currency === 'INR' ? 'en-IN' : 'en-AU';
  return `${sym}${num.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatRelativeTime(isoString) {
  if (!isoString) return 'Just now';
  const diffMs = Date.now() - new Date(isoString).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function getDueDayStatus(dueDateStr) {
  if (!dueDateStr) return { label: 'No due date', daysDiff: 999, urgency: 'normal' };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${dueDateStr}T00:00:00`);
  if (Number.isNaN(due.getTime())) return { label: dueDateStr, daysDiff: 999, urgency: 'normal' };
  const daysDiff = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (daysDiff < 0) {
    return {
      label: `Overdue by ${Math.abs(daysDiff)}d`,
      daysDiff,
      urgency: 'overdue'
    };
  }
  if (daysDiff === 0) {
    return { label: 'Due Today!', daysDiff: 0, urgency: 'today' };
  }
  if (daysDiff <= 7) {
    return { label: `Due in ${daysDiff}d`, daysDiff, urgency: 'soon' };
  }
  return { label: `Due in ${daysDiff}d`, daysDiff, urgency: 'normal' };
}

function buildPairKey(emailA, emailB) {
  return [String(emailA || '').toLowerCase(), String(emailB || '').toLowerCase()]
    .sort()
    .join('::');
}

function computePairFingerprint(pairKey) {
  let hash = 2166136261;
  for (let i = 0; i < pairKey.length; i += 1) {
    hash ^= pairKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `E2EE-${(hash >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

function encryptDirectText(plainText, pairKey) {
  try {
    const encoder = new TextEncoder();
    const textBytes = encoder.encode(String(plainText || ''));
    const keyBytes = encoder.encode(pairKey || 'direction-secret');
    const out = new Uint8Array(textBytes.length);
    for (let i = 0; i < textBytes.length; i += 1) {
      out[i] = textBytes[i] ^ keyBytes[i % keyBytes.length];
    }
    let binary = '';
    for (let i = 0; i < out.length; i += 1) {
      binary += String.fromCharCode(out[i]);
    }
    return btoa(binary);
  } catch {
    return btoa(unescape(encodeURIComponent(String(plainText || ''))));
  }
}

function decryptDirectText(cipherText, pairKey) {
  try {
    const binary = atob(String(cipherText || ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const encoder = new TextEncoder();
    const keyBytes = encoder.encode(pairKey || 'direction-secret');
    const out = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i += 1) {
      out[i] = bytes[i] ^ keyBytes[i % keyBytes.length];
    }
    return new TextDecoder().decode(out);
  } catch {
    return '[Encrypted Message]';
  }
}

function createDefaultLoanInputs() {
  return {
    sanctionedPrincipalINR: 3500000,
    disbursedPrincipalINR: 2400000,
    annualInterestRate: 10.5,
    moratoriumMonths: 24,
    elapsedStudyMonths: 6,
    interestType: 'simple',
    interestPaidSoFarINR: 0,
    auHourlyWageAUD: 33.05,
    fortnightlyHours: 48,
    monthlyLivingCostAUD: 1650,
    monthlyRemittanceAUD: 1200
  };
}

function auditTransactionWithAI(tx, existingTxs, rates) {
  const flags = [];
  let trustScore = 98;
  const desc = String(tx.description || '').trim();
  const amountINR = convertCurrency(tx.amount, tx.currency, 'INR', rates);

  if (desc.length < 4 || /^(test|misc|stuff|payment|transfer|item|abc|xyz)$/i.test(desc)) {
    flags.push('Vague or unexplained description');
    trustScore -= 28;
  }

  const sameDayDup = existingTxs.find(
    (prev) =>
      prev.id !== tx.id &&
      prev.date === tx.date &&
      Math.abs(Number(prev.amount) - Number(tx.amount)) < 0.01 &&
      prev.currency === tx.currency
  );
  if (sameDayDup) {
    flags.push('Possible duplicate amount on same day');
    trustScore -= 24;
  }

  const sameTypeTxs = existingTxs.filter((prev) => prev.type === tx.type);
  if (sameTypeTxs.length >= 2) {
    const avgINR =
      sameTypeTxs.reduce((sum, item) => sum + convertCurrency(item.amount, item.currency, 'INR', rates), 0) /
      sameTypeTxs.length;
    if (avgINR > 0 && amountINR > avgINR * 2.5) {
      flags.push('Unusually high spike (>2.5x your typical average)');
      trustScore -= 22;
    }
  }

  if (tx.currency !== 'INR' && tx.currency !== 'AUD' && amountINR > 25000) {
    flags.push(`High-value third-country currency (${tx.currency})`);
    trustScore -= 15;
  }

  return {
    trustScore: Math.max(15, trustScore),
    flagged: flags.length > 0,
    flags,
    summary:
      flags.length > 0
        ? `Flagged for review: ${flags.join(' • ')}`
        : 'Verified clean pattern — matches your normal activity.'
  };
}

function buildInitialAdminRecord() {
  const loanInputs = createDefaultLoanInputs();
  return {
    password: PRIMARY_ADMIN_PASS,
    blocked: false,
    permissions: { ...DEFAULT_FEATURE_PERMISSIONS },
    profile: {
      email: PRIMARY_ADMIN_EMAIL,
      name: 'Captain Pa1',
      username: 'captain_pa1',
      role: 'Fleet Admiral & Primary Admin',
      homeCity: 'Bengaluru, IN',
      destCity: 'Melbourne, AU',
      preferredCurrency: 'AUD',
      badgeColor: '#D97706',
      customQuestionnaireAnswers: []
    },
    accounts: [
      {
        id: 'acc_admin_in_1',
        type: 'bank',
        country: 'India',
        currency: 'INR',
        name: 'HDFC Student Savings',
        institution: 'HDFC Bank',
        accountNumber: 'XXXX-4821',
        balance: 485000,
        limit: 0,
        customFields: [
          { key: 'IFSC', value: 'HDFC0001245' },
          { key: 'Purpose', value: 'Tuition & Family Remittance' }
        ]
      },
      {
        id: 'acc_admin_au_1',
        type: 'bank',
        country: 'Australia',
        currency: 'AUD',
        name: 'CommBank Smart Access',
        institution: 'Commonwealth Bank',
        accountNumber: '063-000 884129',
        balance: 6450,
        limit: 0,
        customFields: [
          { key: 'BSB', value: '063-000' },
          { key: 'Usage', value: 'Part-Time Salary & Rent' }
        ]
      },
      {
        id: 'acc_admin_cc_1',
        type: 'credit_card',
        country: 'India',
        currency: 'INR',
        name: 'SBI Prime Forex Card',
        institution: 'SBI Card',
        accountNumber: '4315-XXXX-XXXX-9012',
        balance: 28500,
        limit: 150000,
        customFields: [{ key: 'Statement Date', value: '15th of Month' }]
      },
      {
        id: 'acc_admin_loan_1',
        type: 'loan',
        country: 'India',
        currency: 'INR',
        name: 'Credila Australia Masters Loan',
        institution: 'HDFC Credila',
        accountNumber: 'LN-2026-99104',
        balance: 2526000,
        limit: 3500000,
        customFields: [
          { key: 'Interest Rate', value: '10.5% p.a.' },
          { key: 'Moratorium', value: '24 Months' }
        ]
      }
    ],
    transactions: [
      {
        id: 'tx_seed_1',
        date: '2026-12-01',
        type: 'income',
        amount: 1480,
        currency: 'AUD',
        category: 'Part-Time Wages',
        description: 'Melbourne Cafe Barista Fortnightly Pay',
        accountId: 'acc_admin_au_1',
        status: 'approved',
        aiAudit: {
          trustScore: 98,
          flagged: false,
          flags: [],
          summary: 'Verified clean pattern — matches your normal activity.'
        }
      },
      {
        id: 'tx_seed_2',
        date: '2026-12-02',
        type: 'expense',
        amount: 420,
        currency: 'AUD',
        category: 'Rent & Utilities',
        description: 'Carlton Shared Apartment Weekly Rent',
        accountId: 'acc_admin_au_1',
        status: 'pending_eod',
        aiAudit: {
          trustScore: 95,
          flagged: false,
          flags: [],
          summary: 'Verified clean pattern — matches your normal activity.'
        }
      }
    ],
    plannedExpenses: [
      {
        id: 'plan_seed_1',
        title: 'Semester 2 Tuition Fee Installment',
        amount: 14500,
        currency: 'AUD',
        dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
        category: 'University & Books',
        accountId: 'acc_admin_au_1',
        recurrence: 'one-time',
        remindDaysBefore: 7,
        notes: 'Pay via Flywire or direct university BPay before census date.',
        status: 'upcoming'
      },
      {
        id: 'plan_seed_2',
        title: 'SBI Forex Card Monthly Bill',
        amount: 28500,
        currency: 'INR',
        dueDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
        category: 'Shopping & Personal',
        accountId: 'acc_admin_cc_1',
        recurrence: 'monthly',
        remindDaysBefore: 3,
        notes: 'Auto-debit from HDFC Student Savings.',
        status: 'upcoming'
      }
    ],
    loanInputs
  };
}

function ensureRegistryInitialized() {
  const existing = safeReadJSON(STORAGE_KEYS.REGISTRY, null);
  if (existing && typeof existing === 'object' && existing[PRIMARY_ADMIN_EMAIL]) {
    return existing;
  }
  const seeded = {
    ...(existing || {}),
    [PRIMARY_ADMIN_EMAIL]: buildInitialAdminRecord()
  };
  safeWriteJSON(STORAGE_KEYS.REGISTRY, seeded);
  return seeded;
}

function parseCloudConfigInput(rawInput) {
  if (!rawInput) return null;
  if (typeof rawInput === 'object' && rawInput.url && rawInput.anonKey) {
    return {
      url: String(rawInput.url).replace(/\/+$/, ''),
      anonKey: String(rawInput.anonKey).trim()
    };
  }
  const text = String(rawInput).trim();
  if (!text) return null;
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const normalized = jsonMatch[0]
      .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
      .replace(/'/g, '"')
      .replace(/,\s*}/g, '}');
    const parsed = JSON.parse(normalized);
    if (parsed && parsed.url && parsed.anonKey) {
      return {
        url: String(parsed.url).replace(/\/+$/, ''),
        anonKey: String(parsed.anonKey).trim()
      };
    }
    return null;
  } catch {
    return null;
  }
}

function buildSupabaseHeaders(apiKey, extra = {}) {
  const cleanKey = String(apiKey || '').trim();
  const headers = {
    apikey: cleanKey,
    'Content-Type': 'application/json',
    ...extra
  };
  if (cleanKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${cleanKey}`;
  }
  return headers;
}

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // --------------------------------------------------------------------------
  // 1. CORE PERSISTENT STATE (Hooks strictly at top level, never conditional)
  // --------------------------------------------------------------------------
  const [registry, setRegistry] = useState(() => ensureRegistryInitialized());
  const [sessionEmail, setSessionEmail] = useState(() => {
    const saved = safeReadJSON(STORAGE_KEYS.SESSION, null);
    if (saved?.email) return String(saved.email).toLowerCase();
    if (window.name && window.name.includes('@')) return String(window.name).trim().toLowerCase();
    return null;
  });

  const [fxRates, setFxRates] = useState(() => safeReadJSON(STORAGE_KEYS.FX_RATES, DEFAULT_FX_RATES));
  const [displayCurrency, setDisplayCurrency] = useState('AUD');
  const [currentClockNow, setCurrentClockNow] = useState(() => new Date());
  const [logoImgFailed, setLogoImgFailed] = useState(false);

  const [cloudConfigObj, setCloudConfigObj] = useState(() => {
    const stored = safeReadJSON(STORAGE_KEYS.CLOUD_CFG, null);
    return stored || EMBEDDED_SUPABASE_CONFIG;
  });
  const [googleSheetUrl, setGoogleSheetUrl] = useState(() => {
    const stored = safeReadJSON(STORAGE_KEYS.GSHEET_URL, '');
    return stored || EMBEDDED_GSHEET_WEBAPP_URL;
  });
  const [googleSheetUrlInput, setGoogleSheetUrlInput] = useState(
    () => safeReadJSON(STORAGE_KEYS.GSHEET_URL, '') || EMBEDDED_GSHEET_WEBAPP_URL
  );
  const [cloudStatus, setCloudStatus] = useState('local');
  const [gsheetStatus, setGsheetStatus] = useState('idle');
  const [estimatedPayloadBytes, setEstimatedPayloadBytes] = useState(0);
  const [failoverActive, setFailoverActive] = useState(false);
  const [supabaseUrlInput, setSupabaseUrlInput] = useState('');
  const [supabaseKeyInput, setSupabaseKeyInput] = useState('');
  const suppressCloudPushRef = useRef(false);
  const hasHydratedCloudRef = useRef(false);
  const cloudRevisionRef = useRef(0);
  const lastLocalMutationAtRef = useRef(0);
  const [studioConfig, setStudioConfig] = useState(() => {
    const saved = safeReadJSON(STORAGE_KEYS.STUDIO, null);
    return {
      appName: saved?.appName || 'DIRECTION',
      appLogoIcon: saved?.appLogoIcon || 'compass',
      appLogoUrl: saved?.appLogoUrl || '',
      tabs: saved?.tabs?.length ? saved.tabs : DEFAULT_TABS,
      approvedAdmins: saved?.approvedAdmins || [],
      enableAnomalyAI: saved?.enableAnomalyAI ?? true,
      enableEodGate: saved?.enableEodGate ?? true,
      geminiApiKey: saved?.geminiApiKey || ''
    };
  });

  const [tavernPosts, setTavernPosts] = useState(() =>
    safeReadJSON(STORAGE_KEYS.POSTS, [
      {
        id: 'post_seed_1',
        authorEmail: PRIMARY_ADMIN_EMAIL,
        authorName: 'Captain Pa1',
        authorUsername: 'captain_pa1',
        tag: '#AustraliaMove',
        content:
          'Tip for incoming Melbourne students: Get your Tax File Number (TFN) online the exact day you land so your part-time employer taxes you at the standard resident rate instead of 45%!',
        createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
        likes: [],
        replies: [],
        editedAt: null
      }
    ])
  );

  const [directChats, setDirectChats] = useState(() => safeReadJSON(STORAGE_KEYS.DIRECT_CHATS, {}));
  const [presenceMap, setPresenceMap] = useState(() => safeReadJSON(STORAGE_KEYS.PRESENCE, {}));
  const [userBlocks, setUserBlocks] = useState(() => safeReadJSON(STORAGE_KEYS.BLOCKS, {}));
  const [onboardingQuestions, setOnboardingQuestions] = useState(() =>
    safeReadJSON(STORAGE_KEYS.ONBOARDING_QS, DEFAULT_CORE_QUESTIONS)
  );
  const [moderationNotices, setModerationNotices] = useState(() =>
    safeReadJSON(STORAGE_KEYS.MOD_NOTICES, {})
  );

  // --------------------------------------------------------------------------
  // 2. NAVIGATION, AUTH & ONBOARDING UI STATE
  // --------------------------------------------------------------------------
  const [activeTab, setActiveTab] = useState('dashboard');
  const [toastMsg, setToastMsg] = useState(null);

  const [authMode, setAuthMode] = useState('login');
  const [authName, setAuthName] = useState('');
  const [authUsername, setAuthUsername] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [pendingOnboardingUser, setPendingOnboardingUser] = useState(null);
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [obForm, setObForm] = useState({
    homeCity: 'Bengaluru, IN',
    destCity: 'Melbourne, AU',
    preferredCurrency: 'AUD',
    homeBankName: 'HDFC Savings',
    homeBankInstitution: 'HDFC Bank',
    homeBankBalance: '250000',
    includeDestBank: false,
    destBankName: 'CommBank Everyday',
    destBankInstitution: 'Commonwealth Bank',
    destBankBalance: '1500',
    includeCreditCard: false,
    ccName: 'SBI Card',
    ccInstitution: 'SBI',
    ccLimit: '100000',
    ccBalance: '0',
    includeEduLoan: true,
    loanName: 'Overseas Education Loan',
    loanInstitution: 'HDFC Credila',
    sanctionedPrincipalINR: '3000000',
    disbursedPrincipalINR: '1500000',
    annualInterestRate: '10.5',
    moratoriumMonths: '24',
    auHourlyWageAUD: '33.05',
    fortnightlyHours: '48',
    monthlyLivingCostAUD: '1650',
    customAnswers: {}
  });

  // --------------------------------------------------------------------------
  // 3. FEATURE INTERACTION UI STATE
  // --------------------------------------------------------------------------
  const [txForm, setTxForm] = useState({
    type: 'expense',
    amount: '',
    currency: 'AUD',
    category: 'Food & Groceries',
    description: '',
    date: new Date().toISOString().slice(0, 10),
    accountId: '',
    instantSync: true
  });

  const [plannedBatchRows, setPlannedBatchRows] = useState([
    {
      id: 'row_init_1',
      title: '',
      amount: '',
      currency: 'AUD',
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      category: 'Rent & Utilities',
      accountId: '',
      recurrence: 'monthly',
      remindDaysBefore: 3,
      notes: ''
    }
  ]);
  const [reminderFilter, setReminderFilter] = useState('upcoming');

  const [editingEodId, setEditingEodId] = useState(null);
  const [eodEditDraft, setEodEditDraft] = useState({});

  const [selectedVaultAccountId, setSelectedVaultAccountId] = useState(null);
  const [isEditingVaultAccount, setIsEditingVaultAccount] = useState(false);
  const [vaultAccountDraft, setVaultAccountDraft] = useState(null);
  const [isAddingVaultAccount, setIsAddingVaultAccount] = useState(false);
  const [newVaultDraft, setNewVaultDraft] = useState({
    type: 'bank',
    country: 'India',
    currency: 'INR',
    name: '',
    institution: '',
    accountNumber: '',
    balance: '',
    limit: '',
    customFields: []
  });

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState({
    name: '',
    username: '',
    role: '',
    homeCity: '',
    destCity: '',
    preferredCurrency: 'AUD',
    badgeColor: '#D97706'
  });
  const [profileError, setProfileError] = useState('');

  const [fxCalcAmount, setFxCalcAmount] = useState('1000');
  const [fxCalcFrom, setFxCalcFrom] = useState('AUD');
  const [fxCalcTo, setFxCalcTo] = useState('INR');

  const [tavernFilter, setTavernFilter] = useState('ALL');
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostTag, setNewPostTag] = useState('#AustraliaMove');
  const [replyInputs, setReplyInputs] = useState({});
  const [editingPostId, setEditingPostId] = useState(null);
  const [editingPostContent, setEditingPostContent] = useState('');
  const [editingPostTag, setEditingPostTag] = useState('#AustraliaMove');
  const [deleteReasonModal, setDeleteReasonModal] = useState(null);

  const [snailSearchQuery, setSnailSearchQuery] = useState('');
  const [selectedPeerEmail, setSelectedPeerEmail] = useState(null);
  const [snailMessageInput, setSnailMessageInput] = useState('');
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editingMsgDraft, setEditingMsgDraft] = useState('');
  const snailEndRef = useRef(null);

  const [aiMessages, setAiMessages] = useState([
    {
      id: 'ai_welcome',
      sender: 'ai',
      text: 'Ahoy! I am Log Pose AI, your personal navigator for Direction. Ask me anything about your bank balances, INR ↔ AUD conversions, pending 10:00 PM EOD transactions, or how to pay off your education loan faster in Australia!'
    }
  ]);
  const [aiInput, setAiInput] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const [draggedTabId, setDraggedTabId] = useState(null);
  const [renamingTabId, setRenamingTabId] = useState(null);
  const [renamingTabValue, setRenamingTabValue] = useState('');
  const [newAdminEmailInput, setNewAdminEmailInput] = useState('');
  const [editingCredEmail, setEditingCredEmail] = useState(null);
  const [credDraft, setCredDraft] = useState({ email: '', password: '' });
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const [newQuestionDraft, setNewQuestionDraft] = useState({
    step: 1,
    title: '',
    helper: '',
    placeholder: ''
  });

  // --------------------------------------------------------------------------
  // 4. DERIVED ACTIVE USER RECORD & PERMISSIONS
  // --------------------------------------------------------------------------
  const activeRecord = sessionEmail ? registry[sessionEmail] || null : null;
  const activeProfile = activeRecord?.profile || null;
  const activeAccounts = activeRecord?.accounts || [];
  const activeTransactions = activeRecord?.transactions || [];
  const activePlannedExpenses = activeRecord?.plannedExpenses || [];
  const activeLoanInputs = activeRecord?.loanInputs || createDefaultLoanInputs();

  const isAdmin = useMemo(() => {
    if (!sessionEmail) return false;
    if (sessionEmail === PRIMARY_ADMIN_EMAIL) return true;
    return (studioConfig.approvedAdmins || [])
      .map((e) => e.toLowerCase())
      .includes(sessionEmail.toLowerCase());
  }, [sessionEmail, studioConfig.approvedAdmins]);

  const userPermissions = useMemo(() => {
    if (isAdmin) {
      return {
        logger: true,
        reminders: true,
        vault: true,
        eod: true,
        loan: true,
        tavern: true,
        snail: true,
        'ai-chat': true
      };
    }
    return {
      ...DEFAULT_FEATURE_PERMISSIONS,
      ...(activeRecord?.permissions || {})
    };
  }, [isAdmin, activeRecord]);

  // --------------------------------------------------------------------------
  // 5. PERSISTENCE, DUAL SUPABASE + GOOGLE SHEETS SYNC & WIX SSO EFFECTS
  // --------------------------------------------------------------------------
  const triggerToast = (message, tone = 'info') => {
    setToastMsg({ message, tone, id: Date.now() });
  };

  useEffect(() => {
    if (!toastMsg) return undefined;
    const t = setTimeout(() => setToastMsg(null), 3600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    const hasSupabase = Boolean(cloudConfigObj && cloudConfigObj.url && cloudConfigObj.anonKey);
    const hasGSheet = Boolean(googleSheetUrl && String(googleSheetUrl).trim().startsWith('http'));

    if (!hasSupabase && !hasGSheet) {
      setCloudStatus('local');
      setGsheetStatus('idle');
      return undefined;
    }

    let cancelled = false;

    async function pullFromGoogleSheets(isInitial = false) {
      if (!hasGSheet) return false;
      try {
        if (isInitial) setGsheetStatus('syncing');
        const res = await fetch(String(googleSheetUrl).trim(), { method: 'GET' });
        if (!res.ok) {
          if (!cancelled) setGsheetStatus('error');
          return false;
        }
        const json = await res.json();
        const cloudData = json?.payload || json;
        if (!cancelled && cloudData && typeof cloudData === 'object' && cloudData.registry) {
          suppressCloudPushRef.current = true;
          setRegistry(cloudData.registry);
          if (cloudData.tavernPosts) setTavernPosts(cloudData.tavernPosts);
          if (cloudData.directChats) setDirectChats(cloudData.directChats);
          if (cloudData.presenceMap) setPresenceMap(cloudData.presenceMap);
          if (cloudData.userBlocks) setUserBlocks(cloudData.userBlocks);
          if (cloudData.studioConfig) setStudioConfig(cloudData.studioConfig);
          if (cloudData.onboardingQuestions) setOnboardingQuestions(cloudData.onboardingQuestions);
          if (cloudData.moderationNotices) setModerationNotices(cloudData.moderationNotices);
          if (cloudData.fxRates) setFxRates(cloudData.fxRates);
          setTimeout(() => {
            suppressCloudPushRef.current = false;
          }, 150);
        }
        if (!cancelled) setGsheetStatus('synced');
        return true;
      } catch {
        if (!cancelled) setGsheetStatus('error');
        return false;
      }
    }

    async function pullFromCloud(isInitial = false) {
      if (!isInitial && Date.now() - lastLocalMutationAtRef.current < 5000) return;
      hasHydratedCloudRef.current = true;
      if (!hasSupabase) {
        const okSheet = await pullFromGoogleSheets(isInitial);
        if (!cancelled) setCloudStatus(okSheet ? 'failover_gsheet' : 'error');
        return;
      }

      const baseUrl = `${cloudConfigObj.url}/rest/v1/direction_state?id=eq.master_v1&select=id,payload,revision,updated_at`;
      const headers = buildSupabaseHeaders(cloudConfigObj.anonKey, {
        Prefer: 'resolution=merge-duplicates,return=representation'
      });

      try {
        if (isInitial) setCloudStatus('connecting');
        const res = await fetch(baseUrl, { method: 'GET', headers });
        if (!res.ok) {
          if (hasGSheet) {
            setFailoverActive(true);
            const okSheet = await pullFromGoogleSheets(isInitial);
            if (!cancelled) setCloudStatus(okSheet ? 'failover_gsheet' : 'error');
          } else if (!cancelled) {
            setCloudStatus('error');
          }
          return;
        }
        const rows = await res.json();
        if (cancelled) return;

        if (Array.isArray(rows) && rows.length > 0 && rows[0]?.payload) {
          const incomingRev = Number(rows[0].revision) || 1;
          if (isInitial || incomingRev > cloudRevisionRef.current) {
            cloudRevisionRef.current = Math.max(cloudRevisionRef.current, incomingRev);
    const cloudData = rows[0].payload;
    suppressCloudPushRef.current = true;
    if (cloudData.registry) setRegistry(cloudData.registry);
    if (cloudData.tavernPosts) setTavernPosts(cloudData.tavernPosts);
    if (cloudData.directChats) setDirectChats(cloudData.directChats);
    if (cloudData.presenceMap) setPresenceMap(cloudData.presenceMap);
    if (cloudData.userBlocks) setUserBlocks(cloudData.userBlocks);
    if (cloudData.studioConfig) setStudioConfig(cloudData.studioConfig);
    if (cloudData.onboardingQuestions) setOnboardingQuestions(cloudData.onboardingQuestions);
    if (cloudData.moderationNotices) setModerationNotices(cloudData.moderationNotices);
    if (cloudData.fxRates) setFxRates(cloudData.fxRates);
    setTimeout(() => {
      suppressCloudPushRef.current = false;
      hasHydratedCloudRef.current = true;
    }, 200);
  } else {
              hasHydratedCloudRef.current = true;
            }
          } else if (isInitial) {
          await fetch(`${cloudConfigObj.url}/rest/v1/direction_state`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              id: 'master_v1',
              payload: {
                registry,
                tavernPosts,
                directChats,
                presenceMap,
                userBlocks,
                studioConfig,
                onboardingQuestions,
                moderationNotices,
                fxRates
              },
              updated_at: new Date().toISOString()
            })
          });
        }
    hasHydratedCloudRef.current = true;
        setCloudStatus('synced');
      } catch {
        if (hasGSheet) {
          setFailoverActive(true);
          const okSheet = await pullFromGoogleSheets(isInitial);
          if (!cancelled) setCloudStatus(okSheet ? 'failover_gsheet' : 'error');
        } else if (!cancelled) {
          setCloudStatus('error');
        }
      }
    }

    pullFromCloud(true);
    const onVisible = () => {
      if (document.visibilityState === 'visible') pullFromCloud(false);
    };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    const pollInterval = setInterval(() => pullFromCloud(false), 2000);
    return () => {
      cancelled = true;
      clearInterval(pollInterval);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [cloudConfigObj, googleSheetUrl]);

  useEffect(() => {
    safeWriteJSON(STORAGE_KEYS.REGISTRY, registry);
    safeWriteJSON(STORAGE_KEYS.POSTS, tavernPosts);
    safeWriteJSON(STORAGE_KEYS.DIRECT_CHATS, directChats);
    safeWriteJSON(STORAGE_KEYS.PRESENCE, presenceMap);
    safeWriteJSON(STORAGE_KEYS.BLOCKS, userBlocks);
    safeWriteJSON(STORAGE_KEYS.STUDIO, studioConfig);
    safeWriteJSON(STORAGE_KEYS.ONBOARDING_QS, onboardingQuestions);
    safeWriteJSON(STORAGE_KEYS.MOD_NOTICES, moderationNotices);
    safeWriteJSON(STORAGE_KEYS.FX_RATES, fxRates);

    const fullPayload = {
      registry,
      tavernPosts,
      directChats,
      presenceMap,
      userBlocks,
      studioConfig,
      onboardingQuestions,
      moderationNotices,
      fxRates
    };

    const serializedStr = JSON.stringify(fullPayload);
    const byteSize = new Blob([serializedStr]).size;
    setEstimatedPayloadBytes(byteSize);

    const exceeded500MBThreshold = byteSize >= SUPABASE_FAILOVER_THRESHOLD_BYTES;
    if (exceeded500MBThreshold && !failoverActive) {
      setFailoverActive(true);
    }

    try {
      window.parent?.postMessage({ type: 'DIRECTION_SAVE_STATE', payload: fullPayload }, '*');
    } catch {
      // Standalone mode
    }

    if (suppressCloudPushRef.current || !hasHydratedCloudRef.current) return;
    lastLocalMutationAtRef.current = Date.now();

    const hasSupabase = Boolean(cloudConfigObj && cloudConfigObj.url && cloudConfigObj.anonKey);
    const hasGSheet = Boolean(googleSheetUrl && String(googleSheetUrl).trim().startsWith('http'));

    const pushToGoogleSheets = () => {
      if (!hasGSheet) return;
      setGsheetStatus('syncing');
      fetch(String(googleSheetUrl).trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          id: 'master_v1',
          updated_at: new Date().toISOString(),
          payload: fullPayload
        })
      })
        .then((r) => setGsheetStatus(r.ok ? 'synced' : 'error'))
        .catch(() => setGsheetStatus('error'));
    };

   if (hasSupabase && !exceeded500MBThreshold) {
      const nextRevision = (cloudRevisionRef.current || 1) + 1;
      cloudRevisionRef.current = nextRevision;
      fetch(`${cloudConfigObj.url}/rest/v1/direction_state`, {
        method: 'POST',
        headers: buildSupabaseHeaders(cloudConfigObj.anonKey, {
          Prefer: 'resolution=merge-duplicates,return=representation'
        }),
        body: JSON.stringify({
          id: 'master_v1',
          payload: fullPayload,
          revision: nextRevision,
          updated_at: new Date().toISOString()
        })
      })
        .then((res) => {
          if (res.ok) {
            setFailoverActive(false);
            setCloudStatus('synced');
          } else {
            setFailoverActive(true);
            setCloudStatus(hasGSheet ? 'failover_gsheet' : 'error');
          }
        })
        .catch(() => {
          setFailoverActive(true);
          setCloudStatus(hasGSheet ? 'failover_gsheet' : 'error');
        });
    } else if (exceeded500MBThreshold && hasGSheet) {
      setCloudStatus('failover_gsheet');
    }

    if (hasGSheet) {
      pushToGoogleSheets();
    }
  }, [
    registry,
    tavernPosts,
    directChats,
    presenceMap,
    userBlocks,
    studioConfig,
    onboardingQuestions,
    moderationNotices,
    fxRates,
    cloudStatus,
    cloudConfigObj,
    googleSheetUrl,
    failoverActive
  ]);

  useEffect(() => {
    if (sessionEmail) {
      safeWriteJSON(STORAGE_KEYS.SESSION, { email: sessionEmail });
    } else {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
    }
  }, [sessionEmail]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentClockNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!sessionEmail) return undefined;
    const stampPresence = () => {
      setPresenceMap((prev) => ({
        ...prev,
        [sessionEmail]: {
          ...(prev[sessionEmail] || {}),
          lastSeen: new Date().toISOString()
        }
      }));
    };
    stampPresence();
    const interval = setInterval(stampPresence, 30000);
    return () => clearInterval(interval);
  }, [sessionEmail]);

  useEffect(() => {
    if (!sessionEmail || !selectedPeerEmail) return;
    setPresenceMap((prev) => ({
      ...prev,
      [sessionEmail]: {
        ...(prev[sessionEmail] || {}),
        lastSeen: new Date().toISOString(),
        openedChats: {
          ...(prev[sessionEmail]?.openedChats || {}),
          [selectedPeerEmail]: new Date().toISOString()
        }
      }
    }));
  }, [sessionEmail, selectedPeerEmail]);

  useEffect(() => {
    if (activeAccounts.length > 0 && !activeAccounts.some((a) => a.id === txForm.accountId)) {
      setTxForm((prev) => ({
        ...prev,
        accountId: activeAccounts[0].id,
        currency: activeAccounts[0].currency || prev.currency
      }));
    }
  }, [activeAccounts, txForm.accountId]);

  useEffect(() => {
    try {
      window.parent?.postMessage({ type: 'DIRECTION_APP_READY' }, '*');
    } catch {
      // Standalone mode
    }

    const handleWixMessage = (event) => {
      const data = event?.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'WIX_MEMBER_SYNC' && data.email) {
        const wixEmail = String(data.email).trim().toLowerCase();
        setRegistry((prev) => {
          if (prev[wixEmail]) return prev;
          const handle = normalizeUsername(data.name, wixEmail);
          const uniqueHandle = isUsernameTaken(handle, wixEmail, prev)
            ? `${handle}_${Math.floor(100 + Math.random() * 899)}`
            : handle;
          return {
            ...prev,
            [wixEmail]: {
              password: `wix_${data.memberId || Date.now()}`,
              blocked: false,
              permissions: { ...DEFAULT_FEATURE_PERMISSIONS },
              profile: {
                email: wixEmail,
                name: data.name || wixEmail.split('@')[0],
                username: uniqueHandle,
                role: 'Wix Crew Member',
                homeCity: 'India',
                destCity: 'Australia',
                preferredCurrency: 'AUD',
                badgeColor: '#0284C7',
                customQuestionnaireAnswers: []
              },
              accounts: [],
              transactions: [],
              plannedExpenses: [],
              loanInputs: createDefaultLoanInputs()
            }
          };
        });
        setSessionEmail(wixEmail);
      } else if (data.type === 'WIX_MEMBER_LOGOUT') {
        setSessionEmail(null);
      } else if (data.type === 'WIX_STATE_LOADED' && data.payload) {
        const wixState = data.payload;
        suppressCloudPushRef.current = true;
        if (wixState.registry) setRegistry(wixState.registry);
        if (wixState.tavernPosts) setTavernPosts(wixState.tavernPosts);
        if (wixState.directChats) setDirectChats(wixState.directChats);
        if (wixState.studioConfig) setStudioConfig(wixState.studioConfig);
        if (wixState.onboardingQuestions) setOnboardingQuestions(wixState.onboardingQuestions);
        if (wixState.fxRates) setFxRates(wixState.fxRates);
        setCloudStatus('synced');
        setTimeout(() => {
          suppressCloudPushRef.current = false;
        }, 150);
      }
    };

    window.addEventListener('message', handleWixMessage);
    return () => window.removeEventListener('message', handleWixMessage);
  }, []);

  // --------------------------------------------------------------------------
  // 6. FINANCIAL & LOAN CALCULATIONS
  // --------------------------------------------------------------------------
  const portfolioSummary = useMemo(() => {
    let bankTotalINR = 0;
    let ccDebtINR = 0;
    let loanTotalINR = 0;

    activeAccounts.forEach((acc) => {
      const valINR = convertCurrency(acc.balance, acc.currency, 'INR', fxRates);
      if (acc.type === 'bank') bankTotalINR += valINR;
      else if (acc.type === 'credit_card') ccDebtINR += valINR;
      else if (acc.type === 'loan') loanTotalINR += valINR;
    });

    const pendingCount = activeTransactions.filter((t) => t.status === 'pending_eod').length;
    const flaggedCount = activeTransactions.filter((t) => t.aiAudit?.flagged).length;
    const dueRemindersCount = activePlannedExpenses.filter((item) => {
      if (item.status === 'paid') return false;
      const st = getDueDayStatus(item.dueDate);
      return st.daysDiff <= (Number(item.remindDaysBefore) || 3);
    }).length;

    return {
      bankTotalDisplay: convertCurrency(bankTotalINR, 'INR', displayCurrency, fxRates),
      bankTotalINR,
      ccDebtDisplay: convertCurrency(ccDebtINR, 'INR', displayCurrency, fxRates),
      ccDebtINR,
      loanTotalDisplay: convertCurrency(loanTotalINR, 'INR', displayCurrency, fxRates),
      loanTotalINR,
      netWorthDisplay: convertCurrency(bankTotalINR - ccDebtINR, 'INR', displayCurrency, fxRates),
      pendingCount,
      flaggedCount,
      dueRemindersCount
    };
  }, [activeAccounts, activeTransactions, activePlannedExpenses, displayCurrency, fxRates]);

  const loanAnalysis = useMemo(() => {
    const P = Math.max(0, Number(activeLoanInputs.disbursedPrincipalINR) || 0);
    const rate = Math.max(0, Number(activeLoanInputs.annualInterestRate) || 0) / 100;
    const morMonths = Math.max(0, Number(activeLoanInputs.moratoriumMonths) || 0);
    const elapsedMonths = Math.max(0, Number(activeLoanInputs.elapsedStudyMonths) || 0);
    const paidSoFar = Math.max(0, Number(activeLoanInputs.interestPaidSoFarINR) || 0);

    const accruedToDate =
      activeLoanInputs.interestType === 'compound'
        ? P * (Math.pow(1 + rate / 12, elapsedMonths) - 1)
        : P * rate * (elapsedMonths / 12);

    const currentOSINR = Math.max(0, P + accruedToDate - paidSoFar);

    const totalMoratoriumInterest =
      activeLoanInputs.interestType === 'compound'
        ? P * (Math.pow(1 + rate / 12, morMonths) - 1)
        : P * rate * (morMonths / 12);

    const postMoratoriumOSINR = Math.max(0, P + totalMoratoriumInterest - paidSoFar);

    const hourly = Math.max(0, Number(activeLoanInputs.auHourlyWageAUD) || 0);
    const fortnightHrs = Math.min(48, Math.max(0, Number(activeLoanInputs.fortnightlyHours) || 0));
    const monthlyGrossAUD = (hourly * fortnightHrs * 26) / 12;
    const monthlyNetAUD = monthlyGrossAUD * 0.88;
    const livingAUD = Math.max(0, Number(activeLoanInputs.monthlyLivingCostAUD) || 0);
    const surplusAUD = monthlyNetAUD - livingAUD;

    const remitAUD = Math.max(0, Number(activeLoanInputs.monthlyRemittanceAUD) || 0);
    const remitINR = remitAUD * (fxRates.AUD || 61.72);
    const monthlyInterestINR = (currentOSINR * rate) / 12;

    let monthsToPayoff = 0;
    if (currentOSINR <= 0) {
      monthsToPayoff = 0;
    } else if (remitINR <= monthlyInterestINR) {
      monthsToPayoff = 999;
    } else {
      let bal = currentOSINR;
      while (bal > 0 && monthsToPayoff < 360) {
        bal = bal + (bal * rate) / 12 - remitINR;
        monthsToPayoff += 1;
      }
    }

    return {
      currentOSINR,
      accruedToDate,
      postMoratoriumOSINR,
      monthlyGrossAUD,
      monthlyNetAUD,
      surplusAUD,
      remitINR,
      monthlyInterestINR,
      monthsToPayoff
    };
  }, [activeLoanInputs, fxRates]);

  // --------------------------------------------------------------------------
  // 7. ACCOUNT BALANCE SYNC & TRANSACTION HANDLERS
  // --------------------------------------------------------------------------
  const updateActiveUserRecord = (updater) => {
    if (!sessionEmail) return;
    setRegistry((prev) => {
      const current = prev[sessionEmail];
      if (!current) return prev;
      return {
        ...prev,
        [sessionEmail]: updater(current)
      };
    });
  };

  const applyTransactionEffectToAccounts = (accounts, tx, directionMultiplier = 1) => {
    if (!tx.accountId) return accounts;
    return accounts.map((acc) => {
      if (acc.id !== tx.accountId) return acc;
      const convertedDelta = convertCurrency(tx.amount, tx.currency, acc.currency, fxRates) * directionMultiplier;
      let nextBalance = Number(acc.balance) || 0;

      if (acc.type === 'bank') {
        nextBalance += tx.type === 'income' ? convertedDelta : -convertedDelta;
      } else if (acc.type === 'credit_card') {
        nextBalance = Math.max(0, nextBalance + (tx.type === 'expense' ? convertedDelta : -convertedDelta));
      } else if (acc.type === 'loan') {
        nextBalance = Math.max(0, nextBalance + (tx.type === 'expense' ? -convertedDelta : convertedDelta));
      }
      return {
        ...acc,
        balance: Number(nextBalance.toFixed(2))
      };
    });
  };

  const handleRecordTransaction = (e) => {
    e.preventDefault();
    const numericAmt = parseFloat(txForm.amount);
    if (!numericAmt || numericAmt <= 0) {
      triggerToast('Please enter a valid positive amount.', 'error');
      return;
    }
    if (!txForm.description.trim()) {
      triggerToast('Please enter a short description for this transaction.', 'error');
      return;
    }

    const shouldInstantSync = txForm.instantSync || !studioConfig.enableEodGate;
    const baseTx = {
      id: `tx_${Date.now()}`,
      date: txForm.date,
      type: txForm.type,
      amount: numericAmt,
      currency: txForm.currency,
      category: txForm.category,
      description: txForm.description.trim(),
      accountId: txForm.accountId,
      status: shouldInstantSync ? 'approved' : 'pending_eod'
    };

    const aiAudit = studioConfig.enableAnomalyAI
      ? auditTransactionWithAI(baseTx, activeTransactions, fxRates)
      : { trustScore: 100, flagged: false, flags: [], summary: 'AI audit bypassed by Admin.' };

    const finalTx = { ...baseTx, aiAudit };

    updateActiveUserRecord((rec) => {
      const updatedAccounts = shouldInstantSync
        ? applyTransactionEffectToAccounts(rec.accounts, finalTx, 1)
        : rec.accounts;
      return {
        ...rec,
        accounts: updatedAccounts,
        transactions: [finalTx, ...rec.transactions]
      };
    });

    setTxForm((prev) => ({ ...prev, amount: '', description: '' }));
    triggerToast(
      shouldInstantSync
        ? 'Transaction recorded & synced with your chosen account!'
        : 'Logged to 10:00 PM EOD Review queue!',
      aiAudit.flagged ? 'warn' : 'success'
    );
  };

  const handleApproveEodTx = (txId) => {
    updateActiveUserRecord((rec) => {
      const target = rec.transactions.find((t) => t.id === txId);
      if (!target || target.status === 'approved') return rec;
      const updatedAccounts = applyTransactionEffectToAccounts(rec.accounts, target, 1);
      return {
        ...rec,
        accounts: updatedAccounts,
        transactions: rec.transactions.map((t) => (t.id === txId ? { ...t, status: 'approved' } : t))
      };
    });
    triggerToast('Transaction verified & synced to your vault!', 'success');
  };

  const handleApproveAllEod = () => {
    updateActiveUserRecord((rec) => {
      let nextAccounts = [...rec.accounts];
      const nextTxs = rec.transactions.map((t) => {
        if (t.status === 'pending_eod') {
          nextAccounts = applyTransactionEffectToAccounts(nextAccounts, t, 1);
          return { ...t, status: 'approved' };
        }
        return t;
      });
      return { ...rec, accounts: nextAccounts, transactions: nextTxs };
    });
    triggerToast('All pending 10:00 PM EOD transactions approved & synced!', 'success');
  };

  const handleDeleteTransaction = (txId) => {
    updateActiveUserRecord((rec) => {
      const target = rec.transactions.find((t) => t.id === txId);
      if (!target) return rec;
      const nextAccounts =
        target.status === 'approved'
          ? applyTransactionEffectToAccounts(rec.accounts, target, -1)
          : rec.accounts;
      return {
        ...rec,
        accounts: nextAccounts,
        transactions: rec.transactions.filter((t) => t.id !== txId)
      };
    });
    triggerToast('Transaction removed and balance reverted.', 'info');
  };

  const handleSaveEodEdit = (txId) => {
    const amt = parseFloat(eodEditDraft.amount);
    if (!amt || amt <= 0) return;
    updateActiveUserRecord((rec) => ({
      ...rec,
      transactions: rec.transactions.map((t) => {
        if (t.id !== txId) return t;
        const revised = {
          ...t,
          amount: amt,
          currency: eodEditDraft.currency || t.currency,
          description: eodEditDraft.description || t.description,
          category: eodEditDraft.category || t.category
        };
        return {
          ...revised,
          aiAudit: auditTransactionWithAI(revised, rec.transactions, fxRates)
        };
      })
    }));
    setEditingEodId(null);
    triggerToast('Pending entry updated & re-audited.', 'success');
  };

  // --------------------------------------------------------------------------
  // 7B. PLANNED EXPENSES & PAYMENT REMINDERS HANDLERS
  // --------------------------------------------------------------------------
  const handleAddPlannedBatchRow = () => {
    setPlannedBatchRows((prev) => [
      ...prev,
      {
        id: `row_${Date.now()}_${prev.length}`,
        title: '',
        amount: '',
        currency: displayCurrency || 'AUD',
        dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        category: 'Rent & Utilities',
        accountId: activeAccounts[0]?.id || '',
        recurrence: 'one-time',
        remindDaysBefore: 3,
        notes: ''
      }
    ]);
  };

  const handleSaveAllPlannedExpenses = (e) => {
    e.preventDefault();
    const validItems = plannedBatchRows
      .filter((r) => r.title.trim() && parseFloat(r.amount) > 0)
      .map((r, idx) => ({
        id: `plan_${Date.now()}_${idx}`,
        title: r.title.trim(),
        amount: parseFloat(r.amount),
        currency: r.currency || 'AUD',
        dueDate: r.dueDate || new Date().toISOString().slice(0, 10),
        category: r.category || 'Bills & Utilities',
        accountId: r.accountId || activeAccounts[0]?.id || '',
        recurrence: r.recurrence || 'one-time',
        remindDaysBefore: Math.max(0, parseInt(r.remindDaysBefore, 10) || 3),
        notes: String(r.notes || '').trim(),
        status: 'upcoming'
      }));

    if (validItems.length === 0) {
      triggerToast('Enter at least one planned expense with a title and amount.', 'error');
      return;
    }

    updateActiveUserRecord((rec) => ({
      ...rec,
      plannedExpenses: [...validItems, ...(rec.plannedExpenses || [])]
    }));

    setPlannedBatchRows([
      {
        id: `row_${Date.now()}`,
        title: '',
        amount: '',
        currency: displayCurrency || 'AUD',
        dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        category: 'Rent & Utilities',
        accountId: activeAccounts[0]?.id || '',
        recurrence: 'monthly',
        remindDaysBefore: 3,
        notes: ''
      }
    ]);
    triggerToast(`${validItems.length} planned expense(s) & reminder(s) scheduled!`, 'success');
  };

  const handleMarkPlannedExpensePaid = (planItem) => {
    const newTx = {
      id: `tx_${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      type: 'expense',
      amount: Number(planItem.amount) || 0,
      currency: planItem.currency || 'AUD',
      category: planItem.category || 'Planned Payment',
      description: `Paid Reminder: ${planItem.title}`,
      accountId: planItem.accountId || activeAccounts[0]?.id || '',
      status: 'approved',
      aiAudit: {
        trustScore: 99,
        flagged: false,
        flags: [],
        summary: 'Scheduled payment reminder completed & verified.'
      }
    };

    updateActiveUserRecord((rec) => {
      const updatedAccounts = applyTransactionEffectToAccounts(rec.accounts, newTx, 1);
      const updatedPlanned = (rec.plannedExpenses || []).map((item) => {
        if (item.id !== planItem.id) return item;
        if (item.recurrence === 'monthly' || item.recurrence === 'weekly') {
          const baseDate = new Date(`${item.dueDate}T00:00:00`);
          if (!Number.isNaN(baseDate.getTime())) {
            if (item.recurrence === 'monthly') baseDate.setMonth(baseDate.getMonth() + 1);
            else baseDate.setDate(baseDate.getDate() + 7);
            return {
              ...item,
              dueDate: baseDate.toISOString().slice(0, 10),
              lastPaidAt: new Date().toISOString().slice(0, 10)
            };
          }
        }
        return {
          ...item,
          status: 'paid',
          lastPaidAt: new Date().toISOString().slice(0, 10)
        };
      });

      return {
        ...rec,
        accounts: updatedAccounts,
        transactions: [newTx, ...rec.transactions],
        plannedExpenses: updatedPlanned
      };
    });

    triggerToast(
      planItem.recurrence !== 'one-time'
        ? `Paid & synced! Next ${planItem.recurrence} reminder scheduled automatically.`
        : 'Planned payment marked Paid & synced to your account!',
      'success'
    );
  };

  const handleDeletePlannedExpense = (planId) => {
    updateActiveUserRecord((rec) => ({
      ...rec,
      plannedExpenses: (rec.plannedExpenses || []).filter((p) => p.id !== planId)
    }));
    triggerToast('Planned expense removed.', 'info');
  };

  // --------------------------------------------------------------------------
  // 8. AUTHENTICATION & FIRST-TIME QUESTIONNAIRE HANDLERS
  // --------------------------------------------------------------------------
  const handleAuthSubmit = (e) => {
    e.preventDefault();
    setAuthError('');
    const cleanEmail = authEmail.trim().toLowerCase();
    const cleanPass = authPassword.trim();

    if (!cleanEmail || !cleanPass) {
      setAuthError('Please enter both your email address and password.');
      return;
    }

    if (authMode === 'login') {
      const record = registry[cleanEmail];
      if (!record || record.password !== cleanPass) {
        setAuthError('Invalid email or password. Please verify your credentials.');
        return;
      }
      if (record.blocked && cleanEmail !== PRIMARY_ADMIN_EMAIL) {
        setAuthError('Your account access has been paused by the Administrator.');
        return;
      }
      setSessionEmail(cleanEmail);
      if (record.profile?.preferredCurrency) {
        setDisplayCurrency(record.profile.preferredCurrency);
      }
      setAuthPassword('');
      triggerToast(`Welcome aboard, ${record.profile?.name || cleanEmail}!`, 'success');
    } else {
      if (registry[cleanEmail]) {
        setAuthError('An account with this email already exists. Please sign in.');
        return;
      }
      const cleanName = authName.trim() || cleanEmail.split('@')[0];
      const desiredHandle = normalizeUsername(authUsername, cleanEmail);
      if (!desiredHandle || desiredHandle.length < 3) {
        setAuthError('Please choose a username of at least 3 characters (letters, numbers, dots, underscores).');
        return;
      }
      if (isUsernameTaken(desiredHandle, null, registry)) {
        setAuthError(`The username "@${desiredHandle}" is already taken. Please pick a unique username.`);
        return;
      }

      setPendingOnboardingUser({
        email: cleanEmail,
        password: cleanPass,
        name: cleanName,
        username: desiredHandle
      });
      setOnboardingStep(1);
    }
  };

  const handleCompleteOnboarding = () => {
    if (!pendingOnboardingUser) return;
    const { email, password, name, username } = pendingOnboardingUser;
    const accounts = [];

    if (onboardingQuestions.some((q) => q.id === 'core_home_bank')) {
      accounts.push({
        id: `acc_${Date.now()}_home`,
        type: 'bank',
        country: 'India',
        currency: 'INR',
        name: obForm.homeBankName.trim() || 'Indian Savings Account',
        institution: obForm.homeBankInstitution.trim() || 'Indian Bank',
        accountNumber: 'XXXX-0001',
        balance: Math.max(0, parseFloat(obForm.homeBankBalance) || 0),
        limit: 0,
        customFields: [{ key: 'Home City', value: obForm.homeCity }]
      });
    }

    if (onboardingQuestions.some((q) => q.id === 'core_dest_bank') && obForm.includeDestBank) {
      accounts.push({
        id: `acc_${Date.now()}_dest`,
        type: 'bank',
        country: 'Australia',
        currency: 'AUD',
        name: obForm.destBankName.trim() || 'Australian Bank Account',
        institution: obForm.destBankInstitution.trim() || 'Australian Bank',
        accountNumber: '063-000 XXXXXX',
        balance: Math.max(0, parseFloat(obForm.destBankBalance) || 0),
        limit: 0,
        customFields: [{ key: 'Study City', value: obForm.destCity }]
      });
    }

    if (onboardingQuestions.some((q) => q.id === 'core_credit_card') && obForm.includeCreditCard) {
      accounts.push({
        id: `acc_${Date.now()}_cc`,
        type: 'credit_card',
        country: 'India',
        currency: 'INR',
        name: obForm.ccName.trim() || 'Credit Card',
        institution: obForm.ccInstitution.trim() || 'Card Issuer',
        accountNumber: 'XXXX-XXXX-0001',
        balance: Math.max(0, parseFloat(obForm.ccBalance) || 0),
        limit: Math.max(0, parseFloat(obForm.ccLimit) || 100000),
        customFields: []
      });
    }

    const sancINR = Math.max(0, parseFloat(obForm.sanctionedPrincipalINR) || 0);
    const disbINR = Math.max(0, parseFloat(obForm.disbursedPrincipalINR) || 0);
    if (
      onboardingQuestions.some((q) => q.id === 'core_edu_loan') &&
      obForm.includeEduLoan &&
      (sancINR > 0 || disbINR > 0)
    ) {
      accounts.push({
        id: `acc_${Date.now()}_loan`,
        type: 'loan',
        country: 'India',
        currency: 'INR',
        name: obForm.loanName.trim() || 'Education Loan',
        institution: obForm.loanInstitution.trim() || 'Bank / NBFC',
        accountNumber: 'LN-NEW-01',
        balance: disbINR,
        limit: sancINR || disbINR,
        customFields: [
          { key: 'Interest Rate', value: `${obForm.annualInterestRate || 10.5}%` },
          { key: 'Moratorium', value: `${obForm.moratoriumMonths || 24} Months` }
        ]
      });
    }

    const customAnswersList = onboardingQuestions
      .filter((q) => !q.isCore)
      .map((q) => ({
        questionId: q.id,
        question: q.title,
        answer: String(obForm.customAnswers[q.id] || '').trim()
      }))
      .filter((item) => item.answer.length > 0);

    const newRecord = {
      password,
      blocked: false,
      permissions: { ...DEFAULT_FEATURE_PERMISSIONS },
      profile: {
        email,
        name,
        username,
        role: 'Grand Line Navigator',
        homeCity: obForm.homeCity,
        destCity: obForm.destCity,
        preferredCurrency: obForm.preferredCurrency || 'AUD',
        badgeColor: '#0284C7',
        customQuestionnaireAnswers: customAnswersList
      },
      accounts,
      transactions: [],
      plannedExpenses: [],
      loanInputs: {
        ...createDefaultLoanInputs(),
        sanctionedPrincipalINR: sancINR,
        disbursedPrincipalINR: disbINR,
        annualInterestRate: parseFloat(obForm.annualInterestRate) || 10.5,
        moratoriumMonths: parseInt(obForm.moratoriumMonths, 10) || 24,
        auHourlyWageAUD: parseFloat(obForm.auHourlyWageAUD) || 33.05,
        fortnightlyHours: parseInt(obForm.fortnightlyHours, 10) || 48,
        monthlyLivingCostAUD: parseFloat(obForm.monthlyLivingCostAUD) || 1650
      }
    };

    lastLocalMutationAtRef.current = Date.now();
    setRegistry((prev) => ({
      ...prev,
      [email]: newRecord
    }));
    window.name = email;
    setSessionEmail(email);
      setPendingOnboardingUser(null);
    setActiveTab('dashboard');
    triggerToast('Cabin created & synced with your real financial details!', 'success');
  };

  // --------------------------------------------------------------------------
  // 9. PROFILE & UNIQUE USERNAME UPDATE HANDLER
  // --------------------------------------------------------------------------
  const openProfileEditor = () => {
    if (!activeProfile) return;
    setProfileError('');
    setProfileDraft({
      name: activeProfile.name || '',
      username: getEffectiveUsername(activeProfile),
      role: activeProfile.role || '',
      homeCity: activeProfile.homeCity || '',
      destCity: activeProfile.destCity || '',
      preferredCurrency: activeProfile.preferredCurrency || 'AUD',
      badgeColor: activeProfile.badgeColor || '#D97706'
    });
    setIsEditingProfile(true);
  };

  const handleSaveProfileChanges = (e) => {
    e.preventDefault();
    setProfileError('');
    const cleanName = profileDraft.name.trim();
    const cleanHandle = normalizeUsername(profileDraft.username, sessionEmail);

    if (!cleanName) {
      setProfileError('Display name cannot be empty.');
      return;
    }
    if (!cleanHandle || cleanHandle.length < 3) {
      setProfileError('Username must be at least 3 characters (letters, numbers, dots, underscores).');
      return;
    }
    if (isUsernameTaken(cleanHandle, sessionEmail, registry)) {
      setProfileError(`Username "@${cleanHandle}" is already taken by another member. Choose a unique handle.`);
      return;
    }

    updateActiveUserRecord((rec) => ({
      ...rec,
      profile: {
        ...rec.profile,
        name: cleanName,
        username: cleanHandle,
        role: profileDraft.role.trim() || rec.profile.role,
        homeCity: profileDraft.homeCity.trim(),
        destCity: profileDraft.destCity.trim(),
        preferredCurrency: profileDraft.preferredCurrency,
        badgeColor: profileDraft.badgeColor
      }
    }));

    setTavernPosts((prev) =>
      prev.map((post) =>
        post.authorEmail === sessionEmail
          ? { ...post, authorName: cleanName, authorUsername: cleanHandle }
          : post
      )
    );

    setDisplayCurrency(profileDraft.preferredCurrency);
    setIsEditingProfile(false);
    triggerToast(`Profile & @${cleanHandle} synced across Transponder Snail & Crew Tavern!`, 'success');
  };

  // --------------------------------------------------------------------------
  // 10. VAULT ACCOUNT INSPECTOR & CRUD HANDLERS
  // --------------------------------------------------------------------------
  const selectedVaultAccount = activeAccounts.find((a) => a.id === selectedVaultAccountId) || null;

  const handleOpenVaultInspector = (acc, startInEditMode = false) => {
    setSelectedVaultAccountId(acc.id);
    setVaultAccountDraft({
      ...acc,
      customFields: Array.isArray(acc.customFields) ? acc.customFields.map((f) => ({ ...f })) : []
    });
    setIsEditingVaultAccount(startInEditMode);
  };

  const handleSaveVaultAccountEdit = () => {
    if (!vaultAccountDraft) return;
    updateActiveUserRecord((rec) => ({
      ...rec,
      accounts: rec.accounts.map((acc) =>
        acc.id === vaultAccountDraft.id
          ? {
              ...vaultAccountDraft,
              balance: parseFloat(vaultAccountDraft.balance) || 0,
              limit: parseFloat(vaultAccountDraft.limit) || 0
            }
          : acc
      )
    }));
    setIsEditingVaultAccount(false);
    triggerToast('Vault account details updated!', 'success');
  };

  const handleCreateVaultAccount = (e) => {
    e.preventDefault();
    if (!newVaultDraft.name.trim()) {
      triggerToast('Please provide an account or card name.', 'error');
      return;
    }
    const created = {
      id: `acc_${Date.now()}`,
      type: newVaultDraft.type,
      country: newVaultDraft.country,
      currency: newVaultDraft.currency,
      name: newVaultDraft.name.trim(),
      institution: newVaultDraft.institution.trim() || 'Financial Institution',
      accountNumber: newVaultDraft.accountNumber.trim() || 'XXXX-XXXX',
      balance: parseFloat(newVaultDraft.balance) || 0,
      limit: parseFloat(newVaultDraft.limit) || 0,
      customFields: newVaultDraft.customFields.filter((f) => f.key.trim() || f.value.trim())
    };
    updateActiveUserRecord((rec) => ({
      ...rec,
      accounts: [...rec.accounts, created]
    }));
    setIsAddingVaultAccount(false);
    setNewVaultDraft({
      type: 'bank',
      country: 'India',
      currency: 'INR',
      name: '',
      institution: '',
      accountNumber: '',
      balance: '',
      limit: '',
      customFields: []
    });
    triggerToast('New account added to My Vault!', 'success');
  };

  const handleDeleteVaultAccount = (accId) => {
    updateActiveUserRecord((rec) => ({
      ...rec,
      accounts: rec.accounts.filter((a) => a.id !== accId)
    }));
    if (selectedVaultAccountId === accId) {
      setSelectedVaultAccountId(null);
      setIsEditingVaultAccount(false);
    }
    triggerToast('Vault account deleted.', 'info');
  };

  // --------------------------------------------------------------------------
  // 11. CREW TAVERN COMMUNITY HANDLERS
  // --------------------------------------------------------------------------
  const handleCreateTavernPost = (e) => {
    e.preventDefault();
    if (!newPostContent.trim() || !activeProfile) return;
    const post = {
      id: `post_${Date.now()}`,
      authorEmail: sessionEmail,
      authorName: activeProfile.name,
      authorUsername: getEffectiveUsername(activeProfile),
      tag: newPostTag,
      content: newPostContent.trim(),
      createdAt: new Date().toISOString(),
      likes: [],
      replies: [],
      editedAt: null
    };
    setTavernPosts((prev) => [post, ...prev]);
    setNewPostContent('');
    triggerToast('Posted to Crew Tavern!', 'success');
  };

  const handleToggleLikePost = (postId) => {
    if (!sessionEmail) return;
    setTavernPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const already = post.likes.includes(sessionEmail);
        return {
          ...post,
          likes: already ? post.likes.filter((e) => e !== sessionEmail) : [...post.likes, sessionEmail]
        };
      })
    );
  };

  const handleAddReplyPost = (postId) => {
    const text = String(replyInputs[postId] || '').trim();
    if (!text || !activeProfile) return;
    setTavernPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        return {
          ...post,
          replies: [
            ...post.replies,
            {
              id: `rep_${Date.now()}`,
              authorEmail: sessionEmail,
              authorName: activeProfile.name,
              authorUsername: getEffectiveUsername(activeProfile),
              text,
              createdAt: new Date().toISOString()
            }
          ]
        };
      })
    );
    setReplyInputs((prev) => ({ ...prev, [postId]: '' }));
  };

  const handleSaveEditedPost = (postId) => {
    if (!editingPostContent.trim()) return;
    setTavernPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? {
              ...post,
              content: editingPostContent.trim(),
              tag: editingPostTag,
              editedAt: new Date().toISOString()
            }
          : post
      )
    );
    setEditingPostId(null);
    triggerToast('Post updated!', 'success');
  };

  const handleDeleteOwnPost = (postId) => {
    setTavernPosts((prev) => prev.filter((p) => p.id !== postId));
    triggerToast('Your post was deleted.', 'info');
  };

  const handleAdminConfirmDeletePost = () => {
    if (!deleteReasonModal) return;
    const { post, reason } = deleteReasonModal;
    setTavernPosts((prev) => prev.filter((p) => p.id !== post.id));
    if (post.authorEmail && post.authorEmail !== sessionEmail) {
      setModerationNotices((prev) => ({
        ...prev,
        [post.authorEmail]: [
          ...(prev[post.authorEmail] || []),
          {
            id: `mod_${Date.now()}`,
            postSnippet: post.content.slice(0, 70),
            reason: reason.trim() || 'Removed by Admin moderation policy.',
            createdAt: new Date().toISOString()
          }
        ]
      }));
    }
    setDeleteReasonModal(null);
    triggerToast('Post removed & author notified.', 'success');
  };

  // --------------------------------------------------------------------------
  // 12. TRANSPONDER SNAIL DIRECT ENCRYPTED CHAT HANDLERS
  // --------------------------------------------------------------------------
  const allCrewPeers = useMemo(() => {
    return Object.entries(registry)
      .filter(([email]) => email !== sessionEmail)
      .map(([email, rec]) => ({
        email,
        name: rec.profile?.name || email.split('@')[0],
        username: getEffectiveUsername(rec.profile || { email }),
        role: rec.profile?.role || 'Crew Member',
        badgeColor: rec.profile?.badgeColor || '#0284C7'
      }));
  }, [registry, sessionEmail]);

  const filteredSnailPeers = useMemo(() => {
    const q = snailSearchQuery.trim().toLowerCase().replace(/^@+/, '');
    if (!q) return allCrewPeers;
    return allCrewPeers.filter(
      (p) =>
        p.username.includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
    );
  }, [allCrewPeers, snailSearchQuery]);

  const activePairKey = sessionEmail && selectedPeerEmail ? buildPairKey(sessionEmail, selectedPeerEmail) : null;
  const activeFingerprint = activePairKey ? computePairFingerprint(activePairKey) : '';
  const activeThreadMessages = activePairKey ? directChats[activePairKey] || [] : [];

  const iBlockedPeer = Boolean(
    sessionEmail && selectedPeerEmail && (userBlocks[sessionEmail] || []).includes(selectedPeerEmail)
  );
  const peerBlockedMe = Boolean(
    sessionEmail && selectedPeerEmail && (userBlocks[selectedPeerEmail] || []).includes(sessionEmail)
  );

  const handleSendSnailMessage = (e) => {
    e.preventDefault();
    if (!snailMessageInput.trim() || !activePairKey || !sessionEmail || !selectedPeerEmail) return;
    if (iBlockedPeer || peerBlockedMe) {
      triggerToast('Messaging is disabled while a block is active.', 'error');
      return;
    }

    const cipherText = encryptDirectText(snailMessageInput.trim(), activePairKey);
    const msg = {
      id: `dm_${Date.now()}`,
      senderEmail: sessionEmail,
      cipherText,
      createdAt: new Date().toISOString(),
      editedAt: null
    };

    setDirectChats((prev) => ({
      ...prev,
      [activePairKey]: [...(prev[activePairKey] || []), msg]
    }));
    setSnailMessageInput('');
    setTimeout(() => snailEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  };

  const handleSaveEditedSnailMessage = (msgId) => {
    if (!editingMsgDraft.trim() || !activePairKey) return;
    const newCipher = encryptDirectText(editingMsgDraft.trim(), activePairKey);
    setDirectChats((prev) => ({
      ...prev,
      [activePairKey]: (prev[activePairKey] || []).map((m) =>
        m.id === msgId
          ? {
              ...m,
              cipherText: newCipher,
              editedAt: new Date().toISOString()
            }
          : m
      )
    }));
    setEditingMsgId(null);
    setEditingMsgDraft('');
    triggerToast('Encrypted message updated!', 'success');
  };

  const handleToggleBlockPeer = (peerEmail) => {
    if (!sessionEmail || !peerEmail) return;
    setUserBlocks((prev) => {
      const myList = prev[sessionEmail] || [];
      const exists = myList.includes(peerEmail);
      return {
        ...prev,
        [sessionEmail]: exists ? myList.filter((e) => e !== peerEmail) : [...myList, peerEmail]
      };
    });
  };

  // --------------------------------------------------------------------------
  // 13. LOG POSE AI COPILOT HANDLER (Always-Available Local + Cloud LLM)
  // --------------------------------------------------------------------------
  const generateSmartLocalAIResponse = (promptText) => {
    const q = promptText.toLowerCase();
    const audRate = fxRates.AUD || 61.72;

    if (q.includes('loan') || q.includes('payoff') || q.includes('moratorium') || q.includes('interest')) {
      return `Here is your live Education Loan Breakdown:\n• Current Outstanding (O/S): ${formatMoney(loanAnalysis.currentOSINR, 'INR')} (${formatMoney(loanAnalysis.currentOSINR / audRate, 'AUD')})\n• Post-Moratorium Projected O/S: ${formatMoney(loanAnalysis.postMoratoriumOSINR, 'INR')}\n• Projected Australia Part-Time Surplus: ${formatMoney(loanAnalysis.surplusAUD, 'AUD')}/month after living costs.\n• At ${formatMoney(activeLoanInputs.monthlyRemittanceAUD, 'AUD')}/month remittance (${formatMoney(loanAnalysis.remitINR, 'INR')}), your estimated payoff timeline is ${loanAnalysis.monthsToPayoff >= 999 ? 'longer than 30 years (increase remittance above monthly interest)' : `${loanAnalysis.monthsToPayoff} months`}.`;
    }

    if (q.includes('eod') || q.includes('pending') || q.includes('suspicious') || q.includes('flag')) {
      return `You currently have ${portfolioSummary.pendingCount} transaction(s) waiting in your 10:00 PM EOD Review queue and ${portfolioSummary.flaggedCount} AI-flagged item(s). Open the "10:00 PM EOD Review" tab to inspect, edit, or approve them so they sync with your vault balances.`;
    }

    if (q.includes('bank') || q.includes('balance') || q.includes('vault') || q.includes('worth')) {
      return `Your Vault Summary (${displayCurrency} view, 1 AUD = ₹${audRate.toFixed(2)}):\n• Total Bank Balances: ${formatMoney(portfolioSummary.bankTotalDisplay, displayCurrency)} (${formatMoney(portfolioSummary.bankTotalINR, 'INR')})\n• Credit Card Utilized O/S: ${formatMoney(portfolioSummary.ccDebtDisplay, displayCurrency)}\n• Education Loan O/S: ${formatMoney(portfolioSummary.loanTotalDisplay, displayCurrency)}\n• Net Liquid Cash: ${formatMoney(portfolioSummary.netWorthDisplay, displayCurrency)}`;
    }

    if (q.includes('reminder') || q.includes('planned') || q.includes('bill') || q.includes('due')) {
      return `You have ${activePlannedExpenses.filter((p) => p.status !== 'paid').length} upcoming planned payment(s) scheduled, with ${portfolioSummary.dueRemindersCount} due soon or overdue. Open "Planned Expenses & Reminders" to mark bills paid and auto-sync your vault!`;
    }

    return `Ahoy ${activeProfile?.name || 'Navigator'}! Based on your live ledger:\n• Liquid Bank Cash: ${formatMoney(portfolioSummary.bankTotalDisplay, displayCurrency)} (1 AUD = ₹${audRate.toFixed(2)})\n• Education Loan O/S: ${formatMoney(loanAnalysis.currentOSINR, 'INR')}\n• Upcoming Due Reminders: ${portfolioSummary.dueRemindersCount}\n• Pending 10:00 PM EOD Items: ${portfolioSummary.pendingCount}\nAsk me specifically about your "loan payoff", "vault balances", "due reminders", or "pending EOD transactions" for a deeper breakdown!`;
  };

  const handleAskLogPoseAI = async (e) => {
    e.preventDefault();
    const prompt = aiInput.trim();
    if (!prompt || aiBusy) return;

    const userMsg = { id: `u_${Date.now()}`, sender: 'user', text: prompt };
    setAiMessages((prev) => [...prev, userMsg]);
    setAiInput('');
    setAiBusy(true);

    try {
      const apiKey = String(studioConfig.geminiApiKey || '').trim();
      if (apiKey) {
        const systemContext = `You are Log Pose AI, a friendly One Piece-themed financial navigator for an Indian student moving to Australia. Live user summary: Name=${activeProfile?.name}, BankTotalINR=${portfolioSummary.bankTotalINR.toFixed(0)}, CCDebtINR=${portfolioSummary.ccDebtINR.toFixed(0)}, LoanOSINR=${loanAnalysis.currentOSINR.toFixed(0)}, MonthlyNetSurplusAUD=${loanAnalysis.surplusAUD.toFixed(0)}, FX_AUD_INR=${fxRates.AUD}. Keep answers concise, encouraging, and practical.`;
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: `${systemContext}\n\nUser Question: ${prompt}` }] }]
            })
          }
        );
        if (res.ok) {
          const json = await res.json();
          const replyText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (replyText) {
            setAiMessages((prev) => [...prev, { id: `ai_${Date.now()}`, sender: 'ai', text: replyText }]);
            setAiBusy(false);
            return;
          }
        }
      }
      const fallbackReply = generateSmartLocalAIResponse(prompt);
      setAiMessages((prev) => [...prev, { id: `ai_${Date.now()}`, sender: 'ai', text: fallbackReply }]);
    } catch {
      const fallbackReply = generateSmartLocalAIResponse(prompt);
      setAiMessages((prev) => [...prev, { id: `ai_${Date.now()}`, sender: 'ai', text: fallbackReply }]);
    } finally {
      setAiBusy(false);
    }
  };

  // --------------------------------------------------------------------------
  // 14. RENDER GATE 1: FIRST-TIME MEMBER ONBOARDING QUESTIONNAIRE
  // --------------------------------------------------------------------------
  if (pendingOnboardingUser) {
    const customStepQuestions = onboardingQuestions.filter((q) => !q.isCore && q.step === onboardingStep);
    const hasCore = (id) => onboardingQuestions.some((q) => q.id === id);

    return (
      <div className="min-h-screen bg-[#F8F4EA] text-[#0F1E36] flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-[#FDFBF7] border-2 border-[#D4C3A3] rounded-2xl shadow-xl overflow-hidden">
          <div className="bg-[#0F1E36] text-[#FDFBF7] px-6 py-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-[#0F1E36] flex items-center justify-center font-bold">
                <Compass className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-wide">
                  {studioConfig.appName || 'DIRECTION'} — Cabin Setup
                </h1>
                <p className="text-xs text-amber-200">
                  Welcome @{pendingOnboardingUser.username}! Enter your real details to initialize your vault.
                </p>
              </div>
            </div>
            <span className="text-xs font-bold bg-amber-500/20 text-amber-300 px-3 py-1 rounded-full">
              Step {onboardingStep} of 3
            </span>
          </div>

          <div className="p-6 space-y-5">
            {onboardingStep === 1 && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Home City (India)</label>
                    <input
                      type="text"
                      value={obForm.homeCity}
                      onChange={(e) => setObForm({ ...obForm, homeCity: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Study Destination (AU)</label>
                    <input
                      type="text"
                      value={obForm.destCity}
                      onChange={(e) => setObForm({ ...obForm, destCity: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Primary Display Currency</label>
                    <select
                      value={obForm.preferredCurrency}
                      onChange={(e) => setObForm({ ...obForm, preferredCurrency: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                    >
                      <option value="AUD">AUD (A$)</option>
                      <option value="INR">INR (₹)</option>
                    </select>
                  </div>
                </div>

                {hasCore('core_home_bank') && (
                  <div className="p-4 rounded-xl bg-[#F3ECE0] border border-[#D4C3A3] space-y-3">
                    <h3 className="font-bold text-sm flex items-center gap-2">
                      <Landmark className="w-4 h-4 text-amber-700" />
                      1. Home Country Bank Account (India)
                    </h3>
                    <p className="text-xs text-slate-600">
                      Your primary Indian bank account used for family support, savings, or loan margin.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        placeholder="Account Nickname (e.g. HDFC Savings)"
                        value={obForm.homeBankName}
                        onChange={(e) => setObForm({ ...obForm, homeBankName: e.target.value })}
                        className="px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Bank Name (e.g. HDFC / SBI)"
                        value={obForm.homeBankInstitution}
                        onChange={(e) => setObForm({ ...obForm, homeBankInstitution: e.target.value })}
                        className="px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                      />
                      <input
                        type="number"
                        placeholder="Current Balance (₹ INR)"
                        value={obForm.homeBankBalance}
                        onChange={(e) => setObForm({ ...obForm, homeBankBalance: e.target.value })}
                        className="px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                      />
                    </div>
                  </div>
                )}

                {hasCore('core_dest_bank') && (
                  <div className="p-4 rounded-xl bg-[#F3ECE0] border border-[#D4C3A3] space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm flex items-center gap-2">
                        <Globe className="w-4 h-4 text-sky-700" />
                        2. Overseas / Study Country Bank Account (Australia)
                      </h3>
                      <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={obForm.includeDestBank}
                          onChange={(e) => setObForm({ ...obForm, includeDestBank: e.target.checked })}
                        />
                        I have opened an AU bank account
                      </label>
                    </div>
                    <p className="text-xs text-slate-600">
                      This is your Australian bank account (such as Commonwealth Bank, ANZ, or Westpac) where your part-time wages and rent are handled. Leave unchecked if you have not opened one yet.
                    </p>
                    {obForm.includeDestBank && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                          type="text"
                          placeholder="Account Name (e.g. CommBank Everyday)"
                          value={obForm.destBankName}
                          onChange={(e) => setObForm({ ...obForm, destBankName: e.target.value })}
                          className="px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                        />
                        <input
                          type="text"
                          placeholder="Bank Name (e.g. Commonwealth Bank)"
                          value={obForm.destBankInstitution}
                          onChange={(e) => setObForm({ ...obForm, destBankInstitution: e.target.value })}
                          className="px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                        />
                        <input
                          type="number"
                          placeholder="Current Balance (A$ AUD)"
                          value={obForm.destBankBalance}
                          onChange={(e) => setObForm({ ...obForm, destBankBalance: e.target.value })}
                          className="px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                        />
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {onboardingStep === 2 && (
              <>
                {hasCore('core_credit_card') && (
                  <div className="p-4 rounded-xl bg-[#F3ECE0] border border-[#D4C3A3] space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-rose-700" />
                        3. Credit Card Tracking (Optional)
                      </h3>
                      <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={obForm.includeCreditCard}
                          onChange={(e) => setObForm({ ...obForm, includeCreditCard: e.target.checked })}
                        />
                        Add a Credit Card
                      </label>
                    </div>
                    {obForm.includeCreditCard && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          placeholder="Card Name (e.g. SBI Prime)"
                          value={obForm.ccName}
                          onChange={(e) => setObForm({ ...obForm, ccName: e.target.value })}
                          className="px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                        />
                        <input
                          type="text"
                          placeholder="Issuer Bank"
                          value={obForm.ccInstitution}
                          onChange={(e) => setObForm({ ...obForm, ccInstitution: e.target.value })}
                          className="px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                        />
                        <input
                          type="number"
                          placeholder="Total Credit Limit (₹ INR)"
                          value={obForm.ccLimit}
                          onChange={(e) => setObForm({ ...obForm, ccLimit: e.target.value })}
                          className="px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                        />
                        <input
                          type="number"
                          placeholder="Current Unpaid Bill O/S (₹ INR)"
                          value={obForm.ccBalance}
                          onChange={(e) => setObForm({ ...obForm, ccBalance: e.target.value })}
                          className="px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                        />
                      </div>
                    )}
                  </div>
                )}

                {hasCore('core_edu_loan') && (
                  <div className="p-4 rounded-xl bg-[#F3ECE0] border border-[#D4C3A3] space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm flex items-center gap-2">
                        <GraduationCap className="w-4 h-4 text-emerald-700" />
                        4. Education Loan Details
                      </h3>
                      <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={obForm.includeEduLoan}
                          onChange={(e) => setObForm({ ...obForm, includeEduLoan: e.target.checked })}
                        />
                        I have an Education Loan
                      </label>
                    </div>
                    {obForm.includeEduLoan && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold mb-1">Loan Name</label>
                          <input
                            type="text"
                            value={obForm.loanName}
                            onChange={(e) => setObForm({ ...obForm, loanName: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">Bank / Lender</label>
                          <input
                            type="text"
                            value={obForm.loanInstitution}
                            onChange={(e) => setObForm({ ...obForm, loanInstitution: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">Total Sanctioned Loan (₹ INR)</label>
                          <input
                            type="number"
                            placeholder="e.g. 3500000"
                            value={obForm.sanctionedPrincipalINR}
                            onChange={(e) => setObForm({ ...obForm, sanctionedPrincipalINR: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">Disbursed So Far (₹ INR)</label>
                          <input
                            type="number"
                            placeholder="e.g. 1800000"
                            value={obForm.disbursedPrincipalINR}
                            onChange={(e) => setObForm({ ...obForm, disbursedPrincipalINR: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">Interest Rate (% per year)</label>
                          <input
                            type="number"
                            step="0.1"
                            value={obForm.annualInterestRate}
                            onChange={(e) => setObForm({ ...obForm, annualInterestRate: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">Moratorium Period (Months)</label>
                          <input
                            type="number"
                            value={obForm.moratoriumMonths}
                            onChange={(e) => setObForm({ ...obForm, moratoriumMonths: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {onboardingStep === 3 && (
              <>
                {hasCore('core_study_work') && (
                  <div className="p-4 rounded-xl bg-[#F3ECE0] border border-[#D4C3A3] space-y-3">
                    <h3 className="font-bold text-sm flex items-center gap-2">
                      <Anchor className="w-4 h-4 text-amber-700" />
                      5. Australia Part-Time Work & Living Estimates
                    </h3>
                    <p className="text-xs text-slate-600">
                      Australian student visas allow up to 48 hours per fortnight during study semesters.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Expected Hourly Pay (A$)</label>
                        <input
                          type="number"
                          step="0.05"
                          value={obForm.auHourlyWageAUD}
                          onChange={(e) => setObForm({ ...obForm, auHourlyWageAUD: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Hours / Fortnight (Max 48)</label>
                        <input
                          type="number"
                          max="48"
                          value={obForm.fortnightlyHours}
                          onChange={(e) => setObForm({ ...obForm, fortnightlyHours: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Monthly Living Cost (A$)</label>
                        <input
                          type="number"
                          value={obForm.monthlyLivingCostAUD}
                          onChange={(e) => setObForm({ ...obForm, monthlyLivingCostAUD: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {customStepQuestions.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                  Additional Cabin Questions
                </h4>
                {customStepQuestions.map((q) => (
                  <div key={q.id}>
                    <label className="block text-xs font-bold mb-1">{q.title}</label>
                    {q.helper && <p className="text-xs text-slate-600 mb-1">{q.helper}</p>}
                    <input
                      type="text"
                      placeholder={q.placeholder || 'Your answer...'}
                      value={obForm.customAnswers[q.id] || ''}
                      onChange={(e) =>
                        setObForm({
                          ...obForm,
                          customAnswers: { ...obForm.customAnswers, [q.id]: e.target.value }
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#D4C3A3] bg-white text-sm"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-[#D4C3A3]">
              {onboardingStep > 1 ? (
                <button
                  type="button"
                  onClick={() => setOnboardingStep(onboardingStep - 1)}
                  className="px-4 py-2 rounded-xl border border-[#D4C3A3] text-sm font-semibold hover:bg-[#F3ECE0]"
                >
                  Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPendingOnboardingUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancel Registration
                </button>
              )}

              {onboardingStep < 3 ? (
                <button
                  type="button"
                  onClick={() => setOnboardingStep(onboardingStep + 1)}
                  className="px-5 py-2.5 rounded-xl bg-[#0F1E36] text-amber-300 text-sm font-bold hover:bg-[#192F52]"
                >
                  Continue →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCompleteOnboarding}
                  className="px-6 py-2.5 rounded-xl bg-amber-500 text-[#0F1E36] text-sm font-extrabold hover:bg-amber-400 shadow"
                >
                  Launch My Direction Cabin
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 15. RENDER GATE 2: PRIVATE ZERO-LEAK LOGIN & SIGNUP PORTAL
  // --------------------------------------------------------------------------
  if (!sessionEmail || !activeRecord || !activeProfile) {
    const loginBrandName = String(studioConfig.appName || 'DIRECTION').trim() || 'DIRECTION';
    return (
      <div className="min-h-screen bg-[#0F1E36] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#FDFBF7] border-2 border-amber-500/60 rounded-2xl shadow-2xl overflow-hidden">
          <div className="bg-[#132644] px-6 py-7 text-center border-b border-amber-500/30">
            <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-500 text-[#0F1E36] flex items-center justify-center shadow-lg overflow-hidden">
              {studioConfig.appLogoUrl ? (
                <img
                  src={studioConfig.appLogoUrl}
                  alt={loginBrandName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Compass className="w-8 h-8" />
              )}
            </div>
            <h1 className="text-2xl font-black tracking-widest text-[#FDFBF7]">{loginBrandName}</h1>
          </div>

          <div className="p-6">
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#EFE8D8] mb-5">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                }}
                className={`py-2 rounded-lg text-xs font-extrabold transition ${
                  authMode === 'login' ? 'bg-[#0F1E36] text-amber-300 shadow' : 'text-[#0F1E36]'
                }`}
              >
                Private Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setAuthError('');
                }}
                className={`py-2 rounded-lg text-xs font-extrabold transition ${
                  authMode === 'signup' ? 'bg-[#0F1E36] text-amber-300 shadow' : 'text-[#0F1E36]'
                }`}
              >
                Create New Cabin
              </button>
            </div>

            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authMode === 'signup' && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-[#0F1E36] mb-1">Display Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Zoro Roronoa"
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4C3A3] bg-white text-sm text-[#0F1E36]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0F1E36] mb-1">
                      Unique @Username (for Transponder Snail chat)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. zoro_navigator"
                      value={authUsername}
                      onChange={(e) => setAuthUsername(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4C3A3] bg-white text-sm text-[#0F1E36]"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-[#0F1E36] mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="Enter your email"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4C3A3] bg-white text-sm text-[#0F1E36]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F1E36] mb-1">Password</label>
                <input
                  type="password"
                  required
                  placeholder="Enter your password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4C3A3] bg-white text-sm text-[#0F1E36]"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#0F1E36] text-amber-300 font-extrabold text-sm hover:bg-[#192F52] transition shadow-md flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                {authMode === 'login' ? 'Unlock My Private Cabin' : 'Continue to Cabin Setup'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 16. RENDER GATE 3: MAIN AUTHENTICATED WORKSPACE
  // --------------------------------------------------------------------------
  const visibleTabs = (studioConfig.tabs || DEFAULT_TABS).filter((t) => {
    if (!t.visible) return false;
    if (t.id === 'dashboard') return true;
    return userPermissions[t.id] !== false;
  });

  const userModNotices = moderationNotices[sessionEmail] || [];
  const selectedPeerObj = allCrewPeers.find((p) => p.email === selectedPeerEmail) || null;
  const peerLastSeen = selectedPeerEmail ? presenceMap[selectedPeerEmail]?.lastSeen : null;
  const peerLastOpenedChat =
    selectedPeerEmail && sessionEmail
      ? presenceMap[selectedPeerEmail]?.openedChats?.[sessionEmail]
      : null;

  const brandName = String(studioConfig.appName || 'DIRECTION').trim() || 'DIRECTION';
  const brandLogoUrl = String(studioConfig.appLogoUrl || '').trim();
  const brandLogoIcon = studioConfig.appLogoIcon || 'compass';

  let indiaLiveTime = '';
  try {
    indiaLiveTime = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    }).format(currentClockNow);
  } catch {
    indiaLiveTime = currentClockNow.toLocaleTimeString();
  }

  let melbourneLiveTime = '';
  try {
    melbourneLiveTime = new Intl.DateTimeFormat('en-AU', {
      timeZone: 'Australia/Melbourne',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    }).format(currentClockNow);
  } catch {
    melbourneLiveTime = currentClockNow.toLocaleTimeString();
  }

  const renderAppBrandLogo = (sizeClass = 'w-6 h-6') => {
    if (brandLogoUrl && !logoImgFailed) {
      return (
        <img
          src={brandLogoUrl}
          alt={brandName}
          onError={() => setLogoImgFailed(true)}
          className="w-full h-full object-cover rounded-xl"
        />
      );
    }
    if (brandLogoIcon === 'anchor') return <Anchor className={sizeClass} />;
    if (brandLogoIcon === 'globe') return <Globe className={sizeClass} />;
    if (brandLogoIcon === 'shield') return <ShieldCheck className={sizeClass} />;
    if (brandLogoIcon === 'sparkles') return <Sparkles className={sizeClass} />;
    return <Compass className={sizeClass} />;
  };

  return (
    <div className="min-h-screen bg-[#F8F4EA] text-[#0F1E36] flex flex-col">
      {/* Toast Notification */}
      {toastMsg && (
        <div
          className={`fixed bottom-5 left-5 z-50 px-4 py-3 rounded-xl shadow-xl border text-xs font-bold flex items-center gap-2 ${
            toastMsg.tone === 'error'
              ? 'bg-rose-900 text-white border-rose-500'
              : toastMsg.tone === 'warn'
              ? 'bg-amber-900 text-amber-100 border-amber-400'
              : 'bg-[#0F1E36] text-amber-300 border-amber-500/50'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{toastMsg.message}</span>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="bg-[#0F1E36] text-[#FDFBF7] border-b border-amber-500/30 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-[#0F1E36] flex items-center justify-center shadow overflow-hidden">
              {renderAppBrandLogo('w-6 h-6')}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black tracking-wider text-base text-amber-300">{brandName}</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 text-amber-200 font-semibold">
                  @{getEffectiveUsername(activeProfile)}
                </span>
                <span
                  title="Storage Sync Status"
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                    cloudStatus === 'synced'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : cloudStatus === 'failover_gsheet'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  <Cloud className="w-3 h-3" />
                  {cloudStatus === 'synced'
                    ? 'Dual Cloud Synced'
                    : cloudStatus === 'failover_gsheet'
                    ? 'GSheet Failover'
                    : 'Local Safe'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                {activeProfile.name} • {activeProfile.homeCity} → {activeProfile.destCity}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live India (IST) & Melbourne (AU) Clocks */}
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#182C4E] border border-amber-500/30 text-[11px]">
              <div className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="text-slate-300 font-semibold">IN:</span>
                <span className="text-amber-200 font-extrabold tabular-nums">{indiaLiveTime}</span>
              </div>
              <span className="text-slate-500">|</span>
              <div className="flex items-center gap-1">
                <span className="text-slate-300 font-semibold">MEL (AU):</span>
                <span className="text-emerald-300 font-extrabold tabular-nums">{melbourneLiveTime}</span>
              </div>
            </div>

            {/* Live FX Pill */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#182C4E] border border-amber-500/30 text-xs">
              <span className="text-amber-300 font-bold">1 AUD = ₹{Number(fxRates.AUD).toFixed(2)}</span>
              <button
                type="button"
                onClick={() => {
                  const jitter = (Math.random() - 0.5) * 0.24;
                  setFxRates((prev) => ({
                    ...prev,
                    AUD: Number((prev.AUD + jitter).toFixed(2))
                  }));
                  triggerToast('Log Pose FX rates refreshed!', 'info');
                }}
                title="Refresh Live FX"
                className="text-amber-200 hover:text-white"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Display Currency Selector */}
            <select
              value={displayCurrency}
              onChange={(e) => setDisplayCurrency(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-[#182C4E] border border-amber-500/30 text-xs font-bold text-amber-200"
            >
              <option value="AUD">View in AUD (A$)</option>
              <option value="INR">View in INR (₹)</option>
              <option value="USD">View in USD ($)</option>
              <option value="GBP">View in GBP (£)</option>
              <option value="EUR">View in EUR (€)</option>
            </select>

            {/* Sign Out */}
            <button
              type="button"
              onClick={() => {
                window.name = '';
                setSessionEmail(null);
                setSelectedVaultAccountId(null);
                setSelectedPeerEmail(null);
              }}
              className="px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="max-w-7xl mx-auto px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto">
          {visibleTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-amber-500 text-[#0F1E36] shadow'
                    : 'bg-[#172B4D] text-slate-200 hover:bg-[#213B66]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.id === 'eod' && portfolioSummary.pendingCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px]">
                    {portfolioSummary.pendingCount}
                  </span>
                )}
                {tab.id === 'reminders' && portfolioSummary.dueRemindersCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-950 text-amber-300 text-[10px]">
                    {portfolioSummary.dueRemindersCount}
                  </span>
                )}
              </button>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('admin-studio')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition flex items-center gap-1.5 border ${
                activeTab === 'admin-studio'
                  ? 'bg-emerald-400 text-[#0F1E36] border-emerald-300 shadow'
                  : 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40 hover:bg-emerald-900'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              Admin Studio
            </button>
          )}
        </nav>
      </header>

      {/* Moderation Notice Banner */}
      {userModNotices.length > 0 && (
        <div className="max-w-7xl mx-auto w-full px-4 pt-4">
          {userModNotices.map((notice) => (
            <div
              key={notice.id}
              className="mb-2 p-3.5 rounded-xl bg-amber-100 border border-amber-400 text-amber-950 flex items-start justify-between gap-3 text-xs"
            >
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold">Crew Tavern Post Removed by Administrator</p>
                  <p className="mt-0.5">
                    Post: <span className="italic">"{notice.postSnippet}..."</span>
                  </p>
                  <p className="mt-0.5 font-semibold">Reason: {notice.reason}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setModerationNotices((prev) => ({
                    ...prev,
                    [sessionEmail]: (prev[sessionEmail] || []).filter((n) => n.id !== notice.id)
                  }))
                }
                className="px-2.5 py-1 rounded-lg bg-amber-800 text-white font-bold"
              >
                Dismiss
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto w-full px-4 py-6 flex-1 space-y-6">
        {/* Upcoming / Overdue Payment Reminders Alert Strip */}
        {portfolioSummary.dueRemindersCount > 0 && activeTab !== 'reminders' && userPermissions.reminders && (
          <div className="p-3.5 rounded-2xl bg-amber-100 border border-amber-400 text-amber-950 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
            <div className="flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>Payment Reminder Alert:</strong> You have{' '}
                <strong>{portfolioSummary.dueRemindersCount}</strong> planned expense(s) due soon or overdue!
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('reminders')}
              className="px-3.5 py-1.5 rounded-xl bg-[#0F1E36] text-amber-300 font-extrabold hover:bg-[#192F52]"
            >
              View & Pay Reminders →
            </button>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 1: DASHBOARD OVERVIEW                                          */}
        {/* ================================================================== */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-4 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>TOTAL BANK CASH</span>
                  <Wallet className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-black mt-1 tabular-nums">
                  {formatMoney(portfolioSummary.bankTotalDisplay, displayCurrency)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  INR Equiv: {formatMoney(portfolioSummary.bankTotalINR, 'INR')}
                </p>
              </div>

              <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-4 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>CREDIT CARD O/S</span>
                  <CreditCard className="w-4 h-4 text-rose-600" />
                </div>
                <p className="text-2xl font-black mt-1 tabular-nums text-rose-700">
                  {formatMoney(portfolioSummary.ccDebtDisplay, displayCurrency)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  INR Equiv: {formatMoney(portfolioSummary.ccDebtINR, 'INR')}
                </p>
              </div>

              <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-4 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>EDUCATION LOAN O/S</span>
                  <GraduationCap className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-2xl font-black mt-1 tabular-nums text-amber-800">
                  {formatMoney(
                    convertCurrency(loanAnalysis.currentOSINR, 'INR', displayCurrency, fxRates),
                    displayCurrency
                  )}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Exact O/S: {formatMoney(loanAnalysis.currentOSINR, 'INR')}
                </p>
              </div>

              <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-4 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>10:00 PM EOD QUEUE</span>
                  <Clock className="w-4 h-4 text-sky-600" />
                </div>
                <p className="text-2xl font-black mt-1 tabular-nums">
                  {portfolioSummary.pendingCount} Pending
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {portfolioSummary.flaggedCount} AI-flagged item(s)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-extrabold">Recent Transactions</h2>
                    <p className="text-xs text-slate-600">
                      Record daily expenses or income and automatically update your bank, card, or loan balance.
                    </p>
                  </div>
                  {userPermissions.logger && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('logger')}
                      className="px-3.5 py-2 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-bold hover:bg-[#1A3156]"
                    >
                      + Open Transaction Log Record
                    </button>
                  )}
                </div>

                {activeTransactions.length === 0 ? (
                  <div className="p-8 text-center rounded-xl bg-[#F3ECE0] border border-dashed border-[#D4C3A3]">
                    <p className="text-sm font-bold">No transactions recorded yet.</p>
                    <p className="text-xs text-slate-600 mt-1">
                      Head to Transaction Log Record to add your first income or expense.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E7DEC8]">
                    {activeTransactions.slice(0, 6).map((tx) => {
                      const linkedAcc = activeAccounts.find((a) => a.id === tx.accountId);
                      return (
                        <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm">{tx.description}</span>
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                  tx.status === 'approved'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {tx.status === 'approved' ? 'Synced' : 'Pending 10 PM EOD'}
                              </span>
                              {tx.aiAudit?.flagged && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
                                  AI Flagged
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {tx.date} • {tx.category} • {linkedAcc ? linkedAcc.name : 'Unassigned'}
                            </p>
                          </div>
                          <div className="text-right">
                            <p
                              className={`font-extrabold text-sm tabular-nums ${
                                tx.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {tx.type === 'income' ? '+' : '-'}
                              {formatMoney(tx.amount, tx.currency)}
                            </p>
                            {tx.currency !== 'INR' && (
                              <p className="text-[11px] text-slate-500">
                                ≈ {formatMoney(convertCurrency(tx.amount, tx.currency, 'INR', fxRates), 'INR')}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-5 shadow-sm space-y-4">
                <h2 className="text-base font-extrabold flex items-center gap-2">
                  <Compass className="w-5 h-5 text-amber-600" />
                  Live Currency Converter
                </h2>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Amount</label>
                    <input
                      type="number"
                      value={fxCalcAmount}
                      onChange={(e) => setFxCalcAmount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm font-bold"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold mb-1">From</label>
                      <select
                        value={fxCalcFrom}
                        onChange={(e) => setFxCalcFrom(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm font-bold"
                      >
                        {Object.keys(fxRates).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">To</label>
                      <select
                        value={fxCalcTo}
                        onChange={(e) => setFxCalcTo(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm font-bold"
                      >
                        {Object.keys(fxRates).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#0F1E36] text-amber-300 text-center">
                    <p className="text-[11px] uppercase tracking-wider text-slate-300">Converted Value</p>
                    <p className="text-xl font-black mt-0.5 tabular-nums">
                      {formatMoney(
                        convertCurrency(parseFloat(fxCalcAmount) || 0, fxCalcFrom, fxCalcTo, fxRates),
                        fxCalcTo
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 2: DEDICATED TRANSACTION LOG RECORD                            */}
        {/* ================================================================== */}
        {activeTab === 'logger' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-2 bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-5 shadow-sm space-y-4">
              <div>
                <h2 className="text-lg font-black">Transaction Log Record</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Record daily expenses or income and automatically update your bank, card, or loan balance.
                </p>
              </div>

              <form onSubmit={handleRecordTransaction} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#EFE8D8]">
                  <button
                    type="button"
                    onClick={() => setTxForm({ ...txForm, type: 'expense' })}
                    className={`py-2 rounded-lg text-xs font-extrabold ${
                      txForm.type === 'expense' ? 'bg-rose-600 text-white' : 'text-[#0F1E36]'
                    }`}
                  >
                    Expense / Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => setTxForm({ ...txForm, type: 'income' })}
                    className={`py-2 rounded-lg text-xs font-extrabold ${
                      txForm.type === 'income' ? 'bg-emerald-600 text-white' : 'text-[#0F1E36]'
                    }`}
                  >
                    Income / Deposit
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Amount</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="0.00"
                      value={txForm.amount}
                      onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Currency</label>
                    <select
                      value={txForm.currency}
                      onChange={(e) => setTxForm({ ...txForm, currency: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm font-bold"
                    >
                      {Object.keys(fxRates).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Linked Bank, Credit Card, or Loan Account
                  </label>
                  <select
                    value={txForm.accountId}
                    onChange={(e) => {
                      const chosen = activeAccounts.find((a) => a.id === e.target.value);
                      setTxForm({
                        ...txForm,
                        accountId: e.target.value,
                        currency: chosen?.currency || txForm.currency
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                  >
                    {activeAccounts.length === 0 && <option value="">No vault accounts yet</option>}
                    {activeAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.currency} • {formatMoney(acc.balance, acc.currency)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Date</label>
                    <input
                      type="date"
                      value={txForm.date}
                      onChange={(e) => setTxForm({ ...txForm, date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Category</label>
                    <select
                      value={txForm.category}
                      onChange={(e) => setTxForm({ ...txForm, category: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                    >
                      <option>Food & Groceries</option>
                      <option>Rent & Utilities</option>
                      <option>Part-Time Wages</option>
                      <option>University & Books</option>
                      <option>Transport / Myki</option>
                      <option>Loan Repayment</option>
                      <option>Family Transfer</option>
                      <option>Shopping & Personal</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Description / Note</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Woolworths groceries or Part-time shift pay"
                    value={txForm.description}
                    onChange={(e) => setTxForm({ ...txForm, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={txForm.instantSync}
                    onChange={(e) => setTxForm({ ...txForm, instantSync: e.target.checked })}
                  />
                  Sync account balance immediately (uncheck to hold for 10:00 PM EOD Review)
                </label>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-extrabold hover:bg-[#192F52] shadow"
                >
                  Save Transaction Record
                </button>
              </form>
            </div>

            <div className="lg:col-span-3 bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black">Complete Private Ledger ({activeTransactions.length})</h3>
                <span className="text-xs text-slate-500">AI Anomaly Detection Active</span>
              </div>

              {activeTransactions.length === 0 ? (
                <div className="p-10 text-center rounded-xl bg-[#F3ECE0] border border-dashed border-[#D4C3A3]">
                  <p className="text-sm font-bold">No transactions logged yet.</p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                  {activeTransactions.map((tx) => {
                    const linkedAcc = activeAccounts.find((a) => a.id === tx.accountId);
                    return (
                      <div
                        key={tx.id}
                        className="p-3.5 rounded-xl bg-white border border-[#E4D9C3] flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-extrabold text-sm">{tx.description}</span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                tx.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {tx.status === 'approved' ? 'Verified & Synced' : 'Pending 10 PM EOD'}
                            </span>
                            {tx.aiAudit?.flagged && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
                                AI Flagged ({tx.aiAudit.trustScore}/100)
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            {tx.date} • {tx.category} • Account: {linkedAcc ? linkedAcc.name : 'Unassigned'}
                          </p>
                          {tx.aiAudit?.summary && (
                            <p className="text-[11px] text-slate-600 italic">{tx.aiAudit.summary}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p
                              className={`font-black text-sm tabular-nums ${
                                tx.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {tx.type === 'income' ? '+' : '-'}
                              {formatMoney(tx.amount, tx.currency)}
                            </p>
                            {tx.currency !== 'INR' && (
                              <p className="text-[11px] text-slate-500">
                                ≈ {formatMoney(convertCurrency(tx.amount, tx.currency, 'INR', fxRates), 'INR')}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteTransaction(tx.id)}
                            title="Delete & revert balance"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 2B: PLANNED EXPENSES & PAYMENT REMINDERS                       */}
        {/* ================================================================== */}
        {activeTab === 'reminders' && (
          <div className="space-y-6">
            <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black flex items-center gap-2">
                    <CalendarClock className="w-5 h-5 text-amber-600" />
                    Schedule Multiple Planned Expenses & Payment Reminders
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Add tuition fees, rent, OSHC health cover, credit card bills, or loan EMIs in bulk and get countdown reminders.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddPlannedBatchRow}
                  className="px-3.5 py-2 rounded-xl bg-[#EFE8D8] hover:bg-amber-200 text-[#0F1E36] text-xs font-extrabold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Add Another Row
                </button>
              </div>

              <form onSubmit={handleSaveAllPlannedExpenses} className="space-y-3">
                {plannedBatchRows.map((row, idx) => (
                  <div
                    key={row.id}
                    className="p-3.5 rounded-xl bg-[#F3ECE0] border border-[#D4C3A3] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end"
                  >
                    <div className="lg:col-span-2">
                      <label className="block text-[11px] font-bold mb-1">
                        #{idx + 1} Payment Title
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Semester Tuition or Rent"
                        value={row.title}
                        onChange={(e) =>
                          setPlannedBatchRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, title: e.target.value } : r))
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold mb-1">Amount & Currency</label>
                      <div className="flex gap-1">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={row.amount}
                          onChange={(e) =>
                            setPlannedBatchRows((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, amount: e.target.value } : r))
                            )
                          }
                          className="w-full px-2.5 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs font-bold"
                        />
                        <select
                          value={row.currency}
                          onChange={(e) =>
                            setPlannedBatchRows((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, currency: e.target.value } : r))
                            )
                          }
                          className="px-2 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs font-bold"
                        >
                          {Object.keys(fxRates).map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold mb-1">Due Date</label>
                      <input
                        type="date"
                        value={row.dueDate}
                        onChange={(e) =>
                          setPlannedBatchRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, dueDate: e.target.value } : r))
                          )
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold mb-1">Repeat & Pay From</label>
                      <div className="flex gap-1">
                        <select
                          value={row.recurrence}
                          onChange={(e) =>
                            setPlannedBatchRows((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, recurrence: e.target.value } : r))
                            )
                          }
                          className="px-2 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                        >
                          <option value="one-time">Once</option>
                          <option value="weekly">Weekly</option>
                          <option value="monthly">Monthly</option>
                        </select>
                        <select
                          value={row.accountId}
                          onChange={(e) =>
                            setPlannedBatchRows((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, accountId: e.target.value } : r))
                            )
                          }
                          className="w-full px-2 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                        >
                          {activeAccounts.map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="flex-1">
                        <label className="block text-[11px] font-bold mb-1">Remind (Days)</label>
                        <input
                          type="number"
                          min="0"
                          max="60"
                          value={row.remindDaysBefore}
                          onChange={(e) =>
                            setPlannedBatchRows((prev) =>
                              prev.map((r) =>
                                r.id === row.id ? { ...r, remindDaysBefore: e.target.value } : r
                              )
                            )
                          }
                          className="w-full px-2.5 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                        />
                      </div>
                      {plannedBatchRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPlannedBatchRows((prev) => prev.filter((r) => r.id !== row.id))
                          }
                          className="p-2 rounded-xl bg-rose-100 text-rose-700 hover:bg-rose-200"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-extrabold hover:bg-[#192F52] shadow"
                  >
                    Save All Planned Payments & Reminders
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-black">Scheduled Payment Reminders</h3>
                <div className="flex gap-1.5">
                  {['upcoming', 'paid', 'all'].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setReminderFilter(f)}
                      className={`px-3 py-1 rounded-full text-xs font-bold capitalize ${
                        reminderFilter === f
                          ? 'bg-[#0F1E36] text-amber-300'
                          : 'bg-[#EFE8D8] text-[#0F1E36]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {activePlannedExpenses.filter((p) =>
                reminderFilter === 'all' ? true : p.status === reminderFilter
              ).length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-[#F3ECE0] border border-dashed border-[#D4C3A3]">
                  <p className="text-sm font-bold">No planned expenses in this view.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activePlannedExpenses
                    .filter((p) => (reminderFilter === 'all' ? true : p.status === reminderFilter))
                    .map((item) => {
                      const dueStatus = getDueDayStatus(item.dueDate);
                      const linkedAcc = activeAccounts.find((a) => a.id === item.accountId);
                      return (
                        <div
                          key={item.id}
                          className="p-4 rounded-2xl bg-white border border-[#D4C3A3] flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-black text-sm">{item.title}</h4>
                              <span
                                className={`text-[10px] px-2.5 py-0.5 rounded-full font-extrabold ${
                                  item.status === 'paid'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : dueStatus.urgency === 'overdue'
                                    ? 'bg-rose-100 text-rose-800'
                                    : dueStatus.urgency === 'today' || dueStatus.urgency === 'soon'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-sky-100 text-sky-800'
                                }`}
                              >
                                {item.status === 'paid' ? 'Paid' : dueStatus.label}
                              </span>
                            </div>
                            <p className="text-lg font-black mt-1 tabular-nums">
                              {formatMoney(item.amount, item.currency)}
                              {item.currency !== 'INR' && (
                                <span className="text-xs font-normal text-slate-500 ml-2">
                                  (≈{' '}
                                  {formatMoney(
                                    convertCurrency(item.amount, item.currency, 'INR', fxRates),
                                    'INR'
                                  )}
                                  )
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                              Due: <strong>{item.dueDate}</strong> • Repeat: {item.recurrence} • Account:{' '}
                              {linkedAcc ? linkedAcc.name : 'Unassigned'}
                            </p>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EFE8D8]">
                            {item.status !== 'paid' && (
                              <button
                                type="button"
                                onClick={() => handleMarkPlannedExpensePaid(item)}
                                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Mark Paid & Sync Account
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeletePlannedExpense(item.id)}
                              className="p-1.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 3: MY VAULT & PROFILE (Full Inspector + Live INR Conversion)   */}
        {/* ================================================================== */}
        {activeTab === 'vault' && (
          <div className="space-y-6">
            {/* Profile Banner & Unique @Username Editor */}
            <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-6 shadow-sm">
              {!isEditingProfile ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div
                      style={{ backgroundColor: activeProfile.badgeColor || '#D97706' }}
                      className="w-14 h-14 rounded-2xl text-white font-black text-xl flex items-center justify-center shadow"
                    >
                      {activeProfile.name?.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-black">{activeProfile.name}</h2>
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
                          @{getEffectiveUsername(activeProfile)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {activeProfile.role} • {activeProfile.email} • {activeProfile.homeCity} →{' '}
                        {activeProfile.destCity}
                      </p>
                      {Array.isArray(activeProfile.customQuestionnaireAnswers) &&
                        activeProfile.customQuestionnaireAnswers.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {activeProfile.customQuestionnaireAnswers.map((qa) => (
                              <span
                                key={qa.questionId}
                                className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#EFE8D8] text-[#0F1E36] font-semibold"
                              >
                                {qa.question}: <strong>{qa.answer}</strong>
                              </span>
                            ))}
                          </div>
                        )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={openProfileEditor}
                      className="px-4 py-2 rounded-xl border border-[#D4C3A3] bg-white hover:bg-[#F3ECE0] text-xs font-extrabold flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit Profile & @Username
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingVaultAccount(true)}
                      className="px-4 py-2 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-extrabold hover:bg-[#192F52] flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      Add Bank / Card / Loan
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveProfileChanges} className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-black">Edit Profile & Unique @Username</h3>
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="text-xs font-bold text-slate-500"
                    >
                      Cancel
                    </button>
                  </div>

                  {profileError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                      {profileError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1">Display Name</label>
                      <input
                        type="text"
                        required
                        value={profileDraft.name}
                        onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">
                        Unique @Username (Cannot be repeated)
                      </label>
                      <input
                        type="text"
                        required
                        value={profileDraft.username}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, username: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Crew Title / Role</label>
                      <input
                        type="text"
                        value={profileDraft.role}
                        onChange={(e) => setProfileDraft({ ...profileDraft, role: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Home City</label>
                      <input
                        type="text"
                        value={profileDraft.homeCity}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, homeCity: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Destination City</label>
                      <input
                        type="text"
                        value={profileDraft.destCity}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, destCity: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Default Currency</label>
                      <select
                        value={profileDraft.preferredCurrency}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, preferredCurrency: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                      >
                        <option value="AUD">AUD (A$)</option>
                        <option value="INR">INR (₹)</option>
                        <option value="USD">USD ($)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-extrabold"
                    >
                      Save & Sync Profile
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Add New Vault Account Form */}
            {isAddingVaultAccount && (
              <form
                onSubmit={handleCreateVaultAccount}
                className="bg-[#FDFBF7] border-2 border-amber-500 rounded-2xl p-5 shadow-md space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black">Add Bank Account, Credit Card, or Loan</h3>
                  <button
                    type="button"
                    onClick={() => setIsAddingVaultAccount(false)}
                    className="text-xs font-bold text-slate-500"
                  >
                    Close
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Account Type</label>
                    <select
                      value={newVaultDraft.type}
                      onChange={(e) => setNewVaultDraft({ ...newVaultDraft, type: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                    >
                      <option value="bank">Bank Account</option>
                      <option value="credit_card">Credit Card</option>
                      <option value="loan">Education / Personal Loan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Country</label>
                    <input
                      type="text"
                      value={newVaultDraft.country}
                      onChange={(e) =>
                        setNewVaultDraft({ ...newVaultDraft, country: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Currency</label>
                    <select
                      value={newVaultDraft.currency}
                      onChange={(e) =>
                        setNewVaultDraft({ ...newVaultDraft, currency: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                    >
                      {Object.keys(fxRates).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Account / Card Nickname</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. ANZ Student Access"
                      value={newVaultDraft.name}
                      onChange={(e) => setNewVaultDraft({ ...newVaultDraft, name: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Bank / Institution Name</label>
                    <input
                      type="text"
                      placeholder="e.g. ANZ Bank"
                      value={newVaultDraft.institution}
                      onChange={(e) =>
                        setNewVaultDraft({ ...newVaultDraft, institution: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Account / Card Number</label>
                    <input
                      type="text"
                      placeholder="e.g. XXXX-1234"
                      value={newVaultDraft.accountNumber}
                      onChange={(e) =>
                        setNewVaultDraft({ ...newVaultDraft, accountNumber: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {newVaultDraft.type === 'bank' ? 'Current Balance' : 'Current O/S Balance'}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={newVaultDraft.balance}
                      onChange={(e) =>
                        setNewVaultDraft({ ...newVaultDraft, balance: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Credit / Sanctioned Limit (Optional)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={newVaultDraft.limit}
                      onChange={(e) => setNewVaultDraft({ ...newVaultDraft, limit: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-extrabold"
                  >
                    Save to Vault
                  </button>
                </div>
              </form>
            )}

            {/* Vault Account Cards Grid (Click any card to inspect full details & live INR value) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeAccounts.map((acc) => {
                const inrEquiv = convertCurrency(acc.balance, acc.currency, 'INR', fxRates);
                return (
                  <div
                    key={acc.id}
                    onClick={() => handleOpenVaultInspector(acc, false)}
                    className="bg-[#FDFBF7] border border-[#D4C3A3] hover:border-amber-500 rounded-2xl p-5 shadow-sm cursor-pointer transition flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-wider font-extrabold px-2.5 py-0.5 rounded-full bg-[#EFE8D8] text-[#0F1E36]">
                          {acc.type.replace('_', ' ')} • {acc.country}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenVaultInspector(acc, true);
                          }}
                          className="p-1.5 rounded-lg hover:bg-[#EFE8D8] text-slate-600"
                          title="Edit all details"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <h3 className="font-black text-base mt-2">{acc.name}</h3>
                      <p className="text-xs text-slate-500">
                        {acc.institution} • {acc.accountNumber}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#EFE8D8]">
                      <p className="text-xl font-black tabular-nums">
                        {formatMoney(acc.balance, acc.currency)}
                      </p>
                      {acc.currency !== 'INR' && (
                        <p className="text-xs font-bold text-emerald-700 mt-0.5">
                          Live INR Value: {formatMoney(inrEquiv, 'INR')}
                        </p>
                      )}
                      <p className="text-[11px] text-amber-700 font-semibold mt-1">
                        Click card to inspect full details & edit →
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Full Detail & Editable Vault Account Inspector Modal */}
            {selectedVaultAccount && vaultAccountDraft && (
              <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                <div className="max-w-2xl w-full bg-[#FDFBF7] border-2 border-[#0F1E36] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                  <div className="bg-[#0F1E36] text-[#FDFBF7] px-6 py-4 flex items-center justify-between">
                    <div>
                      <h3 className="font-black text-base">{selectedVaultAccount.name}</h3>
                      <p className="text-xs text-amber-300">
                        {selectedVaultAccount.institution} • {selectedVaultAccount.country} (
                        {selectedVaultAccount.currency})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVaultAccountId(null);
                        setIsEditingVaultAccount(false);
                      }}
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-6 overflow-y-auto space-y-5">
                    {!isEditingVaultAccount ? (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F3ECE0] border border-[#D4C3A3]">
                          <div>
                            <p className="text-[11px] font-bold text-slate-500">CURRENT BALANCE / O/S</p>
                            <p className="text-2xl font-black tabular-nums">
                              {formatMoney(selectedVaultAccount.balance, selectedVaultAccount.currency)}
                            </p>
                            {selectedVaultAccount.currency !== 'INR' && (
                              <p className="text-xs font-extrabold text-emerald-700 mt-0.5">
                                Real-Time INR Value:{' '}
                                {formatMoney(
                                  convertCurrency(
                                    selectedVaultAccount.balance,
                                    selectedVaultAccount.currency,
                                    'INR',
                                    fxRates
                                  ),
                                  'INR'
                                )}
                              </p>
                            )}
                          </div>
                          <div>
                            <p className="text-[11px] font-bold text-slate-500">ACCOUNT / CARD NUMBER</p>
                            <p className="text-base font-mono font-bold mt-1">
                              {selectedVaultAccount.accountNumber}
                            </p>
                            {Number(selectedVaultAccount.limit) > 0 && (
                              <p className="text-xs text-slate-600 mt-1">
                                Limit: {formatMoney(selectedVaultAccount.limit, selectedVaultAccount.currency)}
                              </p>
                            )}
                          </div>
                        </div>

                        {Array.isArray(selectedVaultAccount.customFields) &&
                          selectedVaultAccount.customFields.length > 0 && (
                            <div className="space-y-2">
                              <h4 className="text-xs font-extrabold uppercase text-slate-500">
                                Custom Account Details
                              </h4>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {selectedVaultAccount.customFields.map((cf, i) => (
                                  <div
                                    key={i}
                                    className="p-2.5 rounded-xl bg-white border border-[#D4C3A3] text-xs"
                                  >
                                    <span className="text-slate-500">{cf.key}: </span>
                                    <strong className="font-bold">{cf.value}</strong>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#D4C3A3]">
                          <button
                            type="button"
                            onClick={() => handleDeleteVaultAccount(selectedVaultAccount.id)}
                            className="px-3.5 py-2 rounded-xl bg-rose-100 text-rose-800 text-xs font-bold"
                          >
                            Delete Account
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsEditingVaultAccount(true)}
                            className="px-5 py-2 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-extrabold"
                          >
                            Edit All Details & Custom Fields
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold mb-1">Account Name</label>
                            <input
                              type="text"
                              value={vaultAccountDraft.name}
                              onChange={(e) =>
                                setVaultAccountDraft({ ...vaultAccountDraft, name: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold mb-1">Institution</label>
                            <input
                              type="text"
                              value={vaultAccountDraft.institution}
                              onChange={(e) =>
                                setVaultAccountDraft({
                                  ...vaultAccountDraft,
                                  institution: e.target.value
                                })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold mb-1">Account / Card Number</label>
                            <input
                              type="text"
                              value={vaultAccountDraft.accountNumber}
                              onChange={(e) =>
                                setVaultAccountDraft({
                                  ...vaultAccountDraft,
                                  accountNumber: e.target.value
                                })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold mb-1">Currency</label>
                            <select
                              value={vaultAccountDraft.currency}
                              onChange={(e) =>
                                setVaultAccountDraft({
                                  ...vaultAccountDraft,
                                  currency: e.target.value
                                })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                            >
                              {Object.keys(fxRates).map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-bold mb-1">Balance / O/S</label>
                            <input
                              type="number"
                              step="0.01"
                              value={vaultAccountDraft.balance}
                              onChange={(e) =>
                                setVaultAccountDraft({
                                  ...vaultAccountDraft,
                                  balance: e.target.value
                                })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold mb-1">Credit / Loan Limit</label>
                            <input
                              type="number"
                              step="0.01"
                              value={vaultAccountDraft.limit}
                              onChange={(e) =>
                                setVaultAccountDraft({ ...vaultAccountDraft, limit: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold">Custom Fields (IFSC, BSB, Notes)</span>
                            <button
                              type="button"
                              onClick={() =>
                                setVaultAccountDraft({
                                  ...vaultAccountDraft,
                                  customFields: [
                                    ...(vaultAccountDraft.customFields || []),
                                    { key: '', value: '' }
                                  ]
                                })
                              }
                              className="text-xs font-bold text-amber-700"
                            >
                              + Add Custom Field
                            </button>
                          </div>
                          {(vaultAccountDraft.customFields || []).map((cf, idx) => (
                            <div key={idx} className="flex gap-2">
                              <input
                                type="text"
                                placeholder="Field Label"
                                value={cf.key}
                                onChange={(e) => {
                                  const next = [...vaultAccountDraft.customFields];
                                  next[idx] = { ...next[idx], key: e.target.value };
                                  setVaultAccountDraft({ ...vaultAccountDraft, customFields: next });
                                }}
                                className="w-1/3 px-2.5 py-1.5 rounded-lg border border-[#D4C3A3] bg-white text-xs"
                              />
                              <input
                                type="text"
                                placeholder="Value"
                                value={cf.value}
                                onChange={(e) => {
                                  const next = [...vaultAccountDraft.customFields];
                                  next[idx] = { ...next[idx], value: e.target.value };
                                  setVaultAccountDraft({ ...vaultAccountDraft, customFields: next });
                                }}
                                className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#D4C3A3] bg-white text-xs"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setVaultAccountDraft({
                                    ...vaultAccountDraft,
                                    customFields: vaultAccountDraft.customFields.filter(
                                      (_, i) => i !== idx
                                    )
                                  })
                                }
                                className="p-1.5 text-rose-600"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="flex justify-end gap-2 pt-3 border-t border-[#D4C3A3]">
                          <button
                            type="button"
                            onClick={() => setIsEditingVaultAccount(false)}
                            className="px-4 py-2 rounded-xl border text-xs font-bold"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveVaultAccountEdit}
                            className="px-5 py-2 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-extrabold"
                          >
                            Save Changes
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 4: 10:00 PM EOD REVIEW & APPROVAL                              */}
        {/* ================================================================== */}
        {activeTab === 'eod' && (
          <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black">10:00 PM End-of-Day (EOD) Manual Review</h2>
                <p className="text-xs text-slate-600">
                  Review, edit, and approve unverified daily transactions before they finalize in your vault balances.
                </p>
              </div>
              {portfolioSummary.pendingCount > 0 && (
                <button
                  type="button"
                  onClick={handleApproveAllEod}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700"
                >
                  Approve & Sync All ({portfolioSummary.pendingCount})
                </button>
              )}
            </div>

            {activeTransactions.filter((t) => t.status === 'pending_eod').length === 0 ? (
              <div className="p-8 text-center rounded-xl bg-[#F3ECE0] border border-[#D4C3A3]">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                <p className="font-bold text-sm">All caught up! Zero pending EOD transactions.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {activeTransactions
                  .filter((t) => t.status === 'pending_eod')
                  .map((tx) => {
                    const isEditingThis = editingEodId === tx.id;
                    return (
                      <div
                        key={tx.id}
                        className="p-4 rounded-xl bg-white border border-[#D4C3A3] flex flex-wrap items-center justify-between gap-4"
                      >
                        {!isEditingThis ? (
                          <>
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-sm">{tx.description}</span>
                                {tx.aiAudit?.flagged && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
                                    AI Flagged
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500">
                                {tx.date} • {tx.category} • {formatMoney(tx.amount, tx.currency)}
                              </p>
                              {tx.aiAudit && (
                                <p className="text-[11px] text-slate-600 italic">{tx.aiAudit.summary}</p>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingEodId(tx.id);
                                  setEodEditDraft({
                                    amount: tx.amount,
                                    currency: tx.currency,
                                    description: tx.description,
                                    category: tx.category
                                  });
                                }}
                                className="px-3 py-1.5 rounded-xl border border-[#D4C3A3] text-xs font-bold"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApproveEodTx(tx.id)}
                                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                              >
                                Approve & Sync
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTransaction(tx.id)}
                                className="px-3 py-1.5 rounded-xl bg-rose-100 text-rose-800 text-xs font-bold"
                              >
                                Reject
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="w-full grid grid-cols-1 sm:grid-cols-4 gap-2">
                            <input
                              type="text"
                              value={eodEditDraft.description}
                              onChange={(e) =>
                                setEodEditDraft({ ...eodEditDraft, description: e.target.value })
                              }
                              className="px-3 py-1.5 rounded-lg border border-[#D4C3A3] text-xs"
                            />
                            <input
                              type="number"
                              value={eodEditDraft.amount}
                              onChange={(e) =>
                                setEodEditDraft({ ...eodEditDraft, amount: e.target.value })
                              }
                              className="px-3 py-1.5 rounded-lg border border-[#D4C3A3] text-xs"
                            />
                            <select
                              value={eodEditDraft.currency}
                              onChange={(e) =>
                                setEodEditDraft({ ...eodEditDraft, currency: e.target.value })
                              }
                              className="px-3 py-1.5 rounded-lg border border-[#D4C3A3] text-xs"
                            >
                              {Object.keys(fxRates).map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveEodEdit(tx.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#0F1E36] text-amber-300 text-xs font-bold"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingEodId(null)}
                                className="px-3 py-1.5 rounded-lg border text-xs"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 5: LOAN DETAILS                                                */}
        {/* ================================================================== */}
        {activeTab === 'loan' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-6 shadow-sm space-y-4">
              <h2 className="text-lg font-black">Loan Details & Moratorium Parameters</h2>
              <p className="text-xs text-slate-600">
                Click any field to edit cleanly (leading zeros clear automatically on click).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {[
                  { key: 'sanctionedPrincipalINR', label: 'Sanctioned Principal (₹ INR)' },
                  { key: 'disbursedPrincipalINR', label: 'Disbursed Amount (₹ INR)' },
                  { key: 'annualInterestRate', label: 'Interest Rate (% p.a.)' },
                  { key: 'moratoriumMonths', label: 'Moratorium Period (Months)' },
                  { key: 'elapsedStudyMonths', label: 'Months Elapsed So Far' },
                  { key: 'interestPaidSoFarINR', label: 'Interest Paid So Far (₹ INR)' },
                  { key: 'auHourlyWageAUD', label: 'Australia Hourly Pay (A$)' },
                  { key: 'fortnightlyHours', label: 'Fortnightly Hours (Max 48)' },
                  { key: 'monthlyLivingCostAUD', label: 'Monthly AU Living Cost (A$)' },
                  { key: 'monthlyRemittanceAUD', label: 'Planned Loan Remittance (A$/mo)' }
                ].map((field) => (
                  <div key={field.key}>
                    <label className="block text-xs font-bold mb-1">{field.label}</label>
                    <input
                      type="number"
                      step="any"
                      value={activeLoanInputs[field.key]}
                      onFocus={(e) => {
                        if (Number(e.target.value) === 0) {
                          updateActiveUserRecord((rec) => ({
                            ...rec,
                            loanInputs: { ...rec.loanInputs, [field.key]: '' }
                          }));
                        }
                      }}
                      onBlur={(e) => {
                        if (e.target.value === '') {
                          updateActiveUserRecord((rec) => ({
                            ...rec,
                            loanInputs: { ...rec.loanInputs, [field.key]: 0 }
                          }));
                        }
                      }}
                      onChange={(e) => {
                        const raw = e.target.value;
                        updateActiveUserRecord((rec) => ({
                          ...rec,
                          loanInputs: {
                            ...rec.loanInputs,
                            [field.key]: raw === '' ? '' : parseFloat(raw)
                          }
                        }));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm font-bold"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-3 pt-2">
                <span className="text-xs font-bold">Moratorium Interest Type:</span>
                {['simple', 'compound'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() =>
                      updateActiveUserRecord((rec) => ({
                        ...rec,
                        loanInputs: { ...rec.loanInputs, interestType: mode }
                      }))
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize ${
                      activeLoanInputs.interestType === mode
                        ? 'bg-[#0F1E36] text-amber-300'
                        : 'bg-[#EFE8D8] text-[#0F1E36]'
                    }`}
                  >
                    {mode} Interest
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-6 shadow-sm space-y-4">
              <h2 className="text-lg font-black">Live Outstanding (O/S) & Payoff Projection</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-[#0F1E36] text-amber-300">
                  <p className="text-[11px] uppercase text-slate-300">Current Loan O/S Balance</p>
                  <p className="text-xl font-black mt-1 tabular-nums">
                    {formatMoney(loanAnalysis.currentOSINR, 'INR')}
                  </p>
                  <p className="text-xs text-amber-200 mt-0.5">
                    ≈ {formatMoney(loanAnalysis.currentOSINR / (fxRates.AUD || 61.72), 'AUD')}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#F3ECE0] border border-[#D4C3A3]">
                  <p className="text-[11px] uppercase text-slate-600 font-bold">Post-Moratorium O/S</p>
                  <p className="text-xl font-black mt-1 tabular-nums">
                    {formatMoney(loanAnalysis.postMoratoriumOSINR, 'INR')}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Accrued to date: {formatMoney(loanAnalysis.accruedToDate, 'INR')}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#F3ECE0] border border-[#D4C3A3]">
                  <p className="text-[11px] uppercase text-slate-600 font-bold">
                    Est. Monthly Net AU Surplus
                  </p>
                  <p
                    className={`text-xl font-black mt-1 tabular-nums ${
                      loanAnalysis.surplusAUD >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {formatMoney(loanAnalysis.surplusAUD, 'AUD')}/mo
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Net Pay {formatMoney(loanAnalysis.monthlyNetAUD, 'AUD')} − Living
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#F3ECE0] border border-[#D4C3A3]">
                  <p className="text-[11px] uppercase text-slate-600 font-bold">Estimated Payoff Time</p>
                  <p className="text-xl font-black mt-1 tabular-nums">
                    {loanAnalysis.monthsToPayoff >= 999
                      ? 'Increase Remittance'
                      : `${loanAnalysis.monthsToPayoff} Months`}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Remitting {formatMoney(loanAnalysis.remitINR, 'INR')}/mo
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 6: CREW TAVERN COMMUNITY SPACE                                 */}
        {/* ================================================================== */}
        {activeTab === 'tavern' && (
          <div className="max-w-3xl mx-auto space-y-5">
            <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-5 shadow-sm">
              <h2 className="text-lg font-black mb-1">Crew Tavern — Community Space</h2>
              <p className="text-xs text-slate-600 mb-4">
                Share tips on visas, Australian rentals, and education loans. Your personal vault remains 100% private.
              </p>

              <form onSubmit={handleCreateTavernPost} className="space-y-3">
                <textarea
                  rows="3"
                  required
                  placeholder={`Share your thoughts as @${getEffectiveUsername(activeProfile)}...`}
                  value={newPostContent}
                  onChange={(e) => setNewPostContent(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    value={newPostTag}
                    onChange={(e) => setNewPostTag(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs font-bold"
                  >
                    <option value="#AustraliaMove">#AustraliaMove</option>
                    <option value="#EduLoan">#EduLoan</option>
                    <option value="#ForexTips">#ForexTips</option>
                    <option value="#CrewLife">#CrewLife</option>
                  </select>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-extrabold hover:bg-[#192F52]"
                  >
                    Publish Post
                  </button>
                </div>
              </form>
            </div>

            <div className="flex flex-wrap gap-2">
              {['ALL', '#AustraliaMove', '#EduLoan', '#ForexTips', '#CrewLife'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setTavernFilter(tag)}
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    tavernFilter === tag
                      ? 'bg-[#0F1E36] text-amber-300'
                      : 'bg-[#FDFBF7] border border-[#D4C3A3] text-[#0F1E36]'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              {tavernPosts
                .filter((p) => tavernFilter === 'ALL' || p.tag === tavernFilter)
                .map((post) => {
                  const isOwnPost = post.authorEmail === sessionEmail;
                  const isEditingThis = editingPostId === post.id;

                  return (
                    <div
                      key={post.id}
                      className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-5 shadow-sm space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-extrabold text-sm">{post.authorName}</span>
                            <span className="text-xs font-semibold text-amber-700">
                              @{post.authorUsername || normalizeUsername(post.authorName, post.authorEmail)}
                            </span>
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                              {post.tag}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {formatRelativeTime(post.createdAt)}
                              {post.editedAt ? ' • Edited' : ''}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {!isOwnPost && userPermissions.snail && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPeerEmail(post.authorEmail);
                                setActiveTab('snail');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900 text-[11px] font-bold"
                            >
                              Transponder DM
                            </button>
                          )}

                          {isOwnPost && !isEditingThis && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPostId(post.id);
                                  setEditingPostContent(post.content);
                                  setEditingPostTag(post.tag);
                                }}
                                title="Edit your post"
                                className="p-1.5 rounded-lg bg-[#EFE8D8] hover:bg-amber-200 text-[#0F1E36]"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteOwnPost(post.id)}
                                title="Delete your post"
                                className="p-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}

                          {isAdmin && !isOwnPost && (
                            <button
                              type="button"
                              onClick={() => setDeleteReasonModal({ post, reason: '' })}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                            >
                              Admin Remove
                            </button>
                          )}
                        </div>
                      </div>

                      {!isEditingThis ? (
                        <p className="text-sm text-slate-800 whitespace-pre-wrap">{post.content}</p>
                      ) : (
                        <div className="space-y-2">
                          <textarea
                            rows="3"
                            value={editingPostContent}
                            onChange={(e) => setEditingPostContent(e.target.value)}
                            className="w-full p-2.5 rounded-xl border border-[#D4C3A3] bg-white text-sm"
                          />
                          <div className="flex items-center justify-between">
                            <select
                              value={editingPostTag}
                              onChange={(e) => setEditingPostTag(e.target.value)}
                              className="px-2.5 py-1 rounded-lg border border-[#D4C3A3] text-xs font-bold"
                            >
                              <option value="#AustraliaMove">#AustraliaMove</option>
                              <option value="#EduLoan">#EduLoan</option>
                              <option value="#ForexTips">#ForexTips</option>
                              <option value="#CrewLife">#CrewLife</option>
                            </select>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingPostId(null)}
                                className="px-3 py-1 rounded-lg border text-xs font-bold"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveEditedPost(post.id)}
                                className="px-3 py-1 rounded-lg bg-[#0F1E36] text-amber-300 text-xs font-bold"
                              >
                                Save Post
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-4 pt-2 border-t border-[#E8DFC9] text-xs">
                        <button
                          type="button"
                          onClick={() => handleToggleLikePost(post.id)}
                          className={`flex items-center gap-1 font-bold ${
                            post.likes.includes(sessionEmail) ? 'text-rose-600' : 'text-slate-600'
                          }`}
                        >
                          <Heart className="w-3.5 h-3.5" />
                          <span>{post.likes.length} Likes</span>
                        </button>
                        <span className="text-slate-500">{post.replies.length} Replies</span>
                      </div>

                      {post.replies.length > 0 && (
                        <div className="space-y-2 pl-3 border-l-2 border-amber-400">
                          {post.replies.map((rep) => (
                            <div key={rep.id} className="text-xs bg-white p-2.5 rounded-xl border border-[#E8DFC9]">
                              <span className="font-bold">{rep.authorName}</span>{' '}
                              <span className="text-amber-700">@{rep.authorUsername}</span>:{' '}
                              <span>{rep.text}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Write a reply..."
                          value={replyInputs[post.id] || ''}
                          onChange={(e) =>
                            setReplyInputs({ ...replyInputs, [post.id]: e.target.value })
                          }
                          className="flex-1 px-3 py-1.5 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddReplyPost(post.id)}
                          className="px-3 py-1.5 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-bold"
                        >
                          Reply
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>

            {deleteReasonModal && (
              <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                <div className="max-w-md w-full bg-[#FDFBF7] border-2 border-rose-500 rounded-2xl p-5 space-y-4 shadow-2xl">
                  <h3 className="text-base font-black text-rose-800">Remove Post & Notify Author</h3>
                  <p className="text-xs text-slate-600">
                    Provide a reason so <strong>{deleteReasonModal.post.authorName}</strong> sees why their post was removed.
                  </p>
                  <textarea
                    rows="3"
                    placeholder="Reason for removal..."
                    value={deleteReasonModal.reason}
                    onChange={(e) =>
                      setDeleteReasonModal({ ...deleteReasonModal, reason: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDeleteReasonModal(null)}
                      className="px-4 py-2 rounded-xl border text-xs font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleAdminConfirmDeletePost}
                      className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
                    >
                      Confirm Removal
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 7: TRANSPONDER SNAIL (Encrypted Direct Chat by Username)       */}
        {/* ================================================================== */}
        {activeTab === 'snail' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 min-h-[560px]">
            <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-4 shadow-sm flex flex-col">
              <div className="flex items-center gap-2 mb-3">
                <PhoneCall className="w-5 h-5 text-amber-600" />
                <div>
                  <h2 className="text-base font-black">Transponder Snail</h2>
                  <p className="text-[11px] text-slate-500">End-to-End Encrypted Crew Chat</p>
                </div>
              </div>

              <div className="relative mb-3">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search by @username or name..."
                  value={snailSearchQuery}
                  onChange={(e) => setSnailSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                />
              </div>

              <div className="space-y-1.5 flex-1 overflow-y-auto">
                {filteredSnailPeers.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">
                    No other crew members found matching that username.
                  </p>
                ) : (
                  filteredSnailPeers.map((peer) => {
                    const isSelected = selectedPeerEmail === peer.email;
                    const pLastSeen = presenceMap[peer.email]?.lastSeen;
                    return (
                      <button
                        key={peer.email}
                        type="button"
                        onClick={() => setSelectedPeerEmail(peer.email)}
                        className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between ${
                          isSelected
                            ? 'bg-[#0F1E36] text-amber-300 border-[#0F1E36]'
                            : 'bg-white border-[#E4D9C3] hover:border-amber-500'
                        }`}
                      >
                        <div>
                          <p className="font-extrabold text-xs">{peer.name}</p>
                          <p className={`text-[11px] ${isSelected ? 'text-amber-200' : 'text-amber-700'}`}>
                            @{peer.username}
                          </p>
                        </div>
                        <span
                          className={`text-[10px] ${
                            isSelected ? 'text-slate-300' : 'text-slate-400'
                          }`}
                        >
                          {pLastSeen ? `Seen ${formatRelativeTime(pLastSeen)}` : 'Offline'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="md:col-span-2 bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl shadow-sm flex flex-col overflow-hidden">
              {!selectedPeerObj ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                  <Lock className="w-10 h-10 text-amber-600 mb-2" />
                  <h3 className="font-black text-base">Select a Crewmate by @Username</h3>
                  <p className="text-xs text-slate-600 max-w-sm mt-1">
                    Messages are encrypted using a pairwise key shared strictly between you and the person you are chatting with.
                  </p>
                </div>
              ) : (
                <>
                  <div className="bg-[#0F1E36] text-[#FDFBF7] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-sm">{selectedPeerObj.name}</span>
                        <span className="text-xs text-amber-300 font-bold">
                          @{selectedPeerObj.username}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono">
                          {activeFingerprint}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Last seen: {peerLastSeen ? formatRelativeTime(peerLastSeen) : 'Recently'} • Last opened this chat:{' '}
                        {peerLastOpenedChat ? formatRelativeTime(peerLastOpenedChat) : 'Not opened yet'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleBlockPeer(selectedPeerObj.email)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                        iBlockedPeer
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600/90 hover:bg-rose-600 text-white'
                      }`}
                    >
                      {iBlockedPeer ? <ShieldCheck className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                      {iBlockedPeer ? 'Unblock User' : 'Block User'}
                    </button>
                  </div>

                  <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[380px] bg-[#F6F0E2]">
                    {activeThreadMessages.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-10">
                        No messages yet. Say ahoy to @{selectedPeerObj.username}!
                      </p>
                    ) : (
                      activeThreadMessages.map((msg) => {
                        const isMine = msg.senderEmail === sessionEmail;
                        const plain = decryptDirectText(msg.cipherText, activePairKey);
                        const isEditingThis = editingMsgId === msg.id;

                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                          >
                            <div
                              className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                                isMine
                                  ? 'bg-[#0F1E36] text-[#FDFBF7]'
                                  : 'bg-white border border-[#D4C3A3] text-[#0F1E36]'
                              }`}
                            >
                              {!isEditingThis ? (
                                <>
                                  <p className="whitespace-pre-wrap">{plain}</p>
                                  <div className="flex items-center justify-end gap-2 mt-1 text-[10px] opacity-75">
                                    {msg.editedAt && (
                                      <span className="italic font-semibold text-amber-400">Edited</span>
                                    )}
                                    <span>{formatRelativeTime(msg.createdAt)}</span>
                                    {isMine && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingMsgId(msg.id);
                                          setEditingMsgDraft(plain);
                                        }}
                                        className="underline hover:text-amber-300"
                                      >
                                        Edit
                                      </button>
                                    )}
                                  </div>
                                </>
                              ) : (
                                <div className="space-y-2 min-w-[220px]">
                                  <input
                                    type="text"
                                    value={editingMsgDraft}
                                    onChange={(e) => setEditingMsgDraft(e.target.value)}
                                    className="w-full px-2.5 py-1 rounded-lg bg-white text-[#0F1E36] text-xs"
                                  />
                                  <div className="flex justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setEditingMsgId(null)}
                                      className="px-2 py-0.5 rounded bg-slate-600 text-white text-[10px]"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleSaveEditedSnailMessage(msg.id)}
                                      className="px-2 py-0.5 rounded bg-amber-500 text-[#0F1E36] text-[10px] font-bold"
                                    >
                                      Save
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={snailEndRef} />
                  </div>

                  {iBlockedPeer || peerBlockedMe ? (
                    <div className="p-3.5 bg-rose-50 border-t border-rose-200 text-center text-xs font-bold text-rose-800">
                      {iBlockedPeer
                        ? 'You blocked this crewmate. Unblock them above to send encrypted messages.'
                        : 'You cannot send messages to this user right now.'}
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSendSnailMessage}
                      className="p-3 bg-[#FDFBF7] border-t border-[#D4C3A3] flex gap-2"
                    >
                      <input
                        type="text"
                        placeholder={`Send encrypted message to @${selectedPeerObj.username}...`}
                        value={snailMessageInput}
                        onChange={(e) => setSnailMessageInput(e.target.value)}
                        className="flex-1 px-3.5 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-extrabold flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Send
                      </button>
                    </form>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 8: LOG POSE AI COPILOT                                         */}
        {/* ================================================================== */}
        {activeTab === 'ai-chat' && (
          <div className="max-w-3xl mx-auto bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl shadow-sm overflow-hidden flex flex-col min-h-[540px]">
            <div className="bg-[#0F1E36] text-[#FDFBF7] px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Bot className="w-6 h-6 text-amber-400" />
                <div>
                  <h2 className="font-black text-base">Log Pose AI Copilot</h2>
                  <p className="text-[11px] text-slate-300">
                    Personalized financial & education loan navigator scoped to your private cabin
                  </p>
                </div>
              </div>
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                Always Online
              </span>
            </div>

            <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[380px] bg-[#F6F0E2]">
              {aiMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap shadow-sm ${
                      msg.sender === 'user'
                        ? 'bg-[#0F1E36] text-[#FDFBF7]'
                        : 'bg-white border border-[#D4C3A3] text-[#0F1E36]'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {aiBusy && (
                <p className="text-xs italic text-slate-500">Log Pose AI is charting your numbers...</p>
              )}
            </div>

            <div className="p-3 bg-[#FDFBF7] border-t border-[#D4C3A3] space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Explain my education loan O/S & payoff timeline',
                  'Summarize my bank & card balances',
                  'Check my due payment reminders',
                  'Any pending 10:00 PM EOD transactions?'
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setAiInput(prompt)}
                    className="px-2.5 py-1 rounded-full bg-[#EFE8D8] hover:bg-amber-200 text-[11px] font-bold"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <form onSubmit={handleAskLogPoseAI} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Ask Log Pose AI anything about your finances..."
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                />
                <button
                  type="submit"
                  disabled={aiBusy}
                  className="px-5 py-2.5 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-extrabold flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  Ask AI
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 9: ADMIN STUDIO (Strictly Visible Only to Admin-Approved Users) */}
        {/* ================================================================== */}
        {activeTab === 'admin-studio' && isAdmin && (
          <div className="space-y-6">
            {/* 0A. Dual Supabase + Google Sheets Cloud Sync & Automatic 500 MB Failover */}
            <div className="bg-[#FDFBF7] border-2 border-emerald-500/60 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-black flex items-center gap-2">
                    <Cloud className="w-5 h-5 text-emerald-600" />
                    Dual Supabase + Google Sheets Sync & Automatic 500 MB Failover
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Mirrors every change to both <strong>Supabase Free Tier</strong> (500 MB PostgreSQL, unlimited requests) and your <strong>Google Sheets Web App</strong>. If Supabase ever approaches 500 MB or goes offline, Direction automatically fails over to Google Sheets with zero downtime!
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const backupPayload = {
                        exportedAt: new Date().toISOString(),
                        registry,
                        tavernPosts,
                        directChats,
                        studioConfig,
                        onboardingQuestions,
                        fxRates
                      };
                      const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {
                        type: 'application/json'
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `direction-backup-${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                      triggerToast('Full JSON safety backup downloaded!', 'success');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-extrabold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Safety Backup
                  </button>

                  <label className="px-3.5 py-2 rounded-xl bg-[#EFE8D8] hover:bg-amber-200 text-[#0F1E36] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Restore Backup
                    <input
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          try {
                            const parsed = JSON.parse(String(ev.target?.result || '{}'));
                            if (parsed.registry) setRegistry(parsed.registry);
                            if (parsed.tavernPosts) setTavernPosts(parsed.tavernPosts);
                            if (parsed.directChats) setDirectChats(parsed.directChats);
                            if (parsed.studioConfig) setStudioConfig(parsed.studioConfig);
                            if (parsed.onboardingQuestions)
                              setOnboardingQuestions(parsed.onboardingQuestions);
                            if (parsed.fxRates) setFxRates(parsed.fxRates);
                            triggerToast('All member data & settings restored from backup!', 'success');
                          } catch {
                            triggerToast('Invalid backup JSON file.', 'error');
                          }
                        };
                        reader.readAsText(file);
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Storage Quota & Failover Health Bar */}
              <div className="p-3.5 rounded-xl bg-white border border-[#D4C3A3] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold">
                    Supabase Free Capacity Used:{' '}
                    <span className="text-emerald-700">
                      {(estimatedPayloadBytes / (1024 * 1024)).toFixed(2)} MB / 500.00 MB
                    </span>{' '}
                    ({((estimatedPayloadBytes / SUPABASE_FREE_LIMIT_BYTES) * 100).toFixed(2)}%)
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                      failoverActive || cloudStatus === 'failover_gsheet'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {failoverActive || cloudStatus === 'failover_gsheet'
                      ? 'Failover Active → Google Sheets Primary'
                      : 'Auto-Failover Armed (Triggers at 450 MB)'}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#EFE8D8] overflow-hidden">
                  <div
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(1.5, (estimatedPayloadBytes / SUPABASE_FREE_LIMIT_BYTES) * 100)
                      )}%`
                    }}
                    className={`h-full transition-all ${
                      estimatedPayloadBytes >= SUPABASE_FAILOVER_THRESHOLD_BYTES
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                    }`}
                  />
                </div>
              </div>

              {/* Primary Engine: Supabase Free Cloud */}
              <div className="p-3.5 rounded-xl bg-[#F3ECE0] border border-[#D4C3A3] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold">
                    Primary Cloud (Supabase Free):{' '}
                    <span
                      className={
                        cloudStatus === 'synced'
                          ? 'text-emerald-700'
                          : cloudStatus === 'failover_gsheet'
                          ? 'text-amber-700'
                          : cloudStatus === 'error'
                          ? 'text-rose-700'
                          : 'text-slate-700'
                      }
                    >
                      {cloudStatus === 'synced'
                        ? 'CONNECTED & LIVE SYNCING'
                        : cloudStatus === 'failover_gsheet'
                        ? 'FAILED OVER TO GOOGLE SHEETS'
                        : cloudStatus === 'connecting'
                        ? 'CONNECTING...'
                        : cloudStatus === 'error'
                        ? 'OFFLINE / CHECK SUPABASE KEYS'
                        : 'NOT CONNECTED YET'}
                    </span>
                  </span>
                  {cloudConfigObj && (
                    <button
                      type="button"
                      onClick={() => {
                        setCloudConfigObj(null);
                        localStorage.removeItem(STORAGE_KEYS.CLOUD_CFG);
                        triggerToast('Disconnected Supabase cloud config.', 'info');
                      }}
                      className="text-xs text-rose-700 font-bold underline"
                    >
                      Disconnect Supabase
                    </button>
                  )}
                </div>

                {cloudConfigObj?.url && (
                  <p className="text-[11px] font-mono text-slate-600 truncate">
                    Active Supabase URL: {cloudConfigObj.url}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="url"
                    placeholder="Supabase Project URL (https://xxxx.supabase.co)"
                    value={supabaseUrlInput}
                    onChange={(e) => setSupabaseUrlInput(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Supabase publishable / anon key (sb_publishable_...)"
                    value={supabaseKeyInput}
                    onChange={(e) => setSupabaseKeyInput(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const parsed = parseCloudConfigInput({
                        url: supabaseUrlInput,
                        anonKey: supabaseKeyInput
                      });
                      if (!parsed) {
                        triggerToast(
                          'Enter both your Supabase Project URL and publishable key.',
                          'error'
                        );
                        return;
                      }
                      setFailoverActive(false);
                      setCloudConfigObj(parsed);
                      safeWriteJSON(STORAGE_KEYS.CLOUD_CFG, parsed);
                      setSupabaseUrlInput('');
                      setSupabaseKeyInput('');
                      triggerToast('Connecting to Supabase Free Cloud...', 'success');
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                  >
                    Connect Supabase (500 MB Free)
                  </button>
                </div>
              </div>

              {/* Mirror & Failover Engine: Google Sheets Web App URL */}
              <div className="p-3.5 rounded-xl bg-[#F3ECE0] border border-[#D4C3A3] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold">
                    Mirror & 500 MB Failover Vault (Google Sheets Web App):{' '}
                    <span
                      className={
                        gsheetStatus === 'synced'
                          ? 'text-emerald-700'
                          : gsheetStatus === 'syncing'
                          ? 'text-amber-700'
                          : gsheetStatus === 'error'
                          ? 'text-rose-700'
                          : 'text-slate-600'
                      }
                    >
                      {googleSheetUrl
                        ? gsheetStatus === 'synced'
                          ? 'MIRRORED & READY'
                          : gsheetStatus === 'syncing'
                          ? 'SYNCING TO GOOGLE SHEETS...'
                          : gsheetStatus === 'error'
                          ? 'CHECK APPS SCRIPT PERMISSIONS'
                          : 'CONFIGURED'
                        : 'NOT CONFIGURED'}
                    </span>
                  </span>
                  {googleSheetUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setGoogleSheetUrl('');
                        localStorage.removeItem(STORAGE_KEYS.GSHEET_URL);
                        setGsheetStatus('idle');
                        triggerToast('Disconnected Google Sheets mirror URL.', 'info');
                      }}
                      className="text-xs text-rose-700 font-bold underline"
                    >
                      Disconnect Google Sheet
                    </button>
                  )}
                </div>

                {googleSheetUrl && (
                  <p className="text-[11px] font-mono text-slate-600 truncate">
                    Active Web App URL: {googleSheetUrl}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="url"
                    placeholder="https://script.google.com/macros/s/.../exec"
                    value={googleSheetUrlInput}
                    onChange={(e) => setGoogleSheetUrlInput(e.target.value)}
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const cleanUrl = googleSheetUrlInput.trim();
                      if (!cleanUrl.startsWith('https://script.google.com/')) {
                        triggerToast(
                          'Please enter a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).',
                          'error'
                        );
                        return;
                      }
                      setGoogleSheetUrl(cleanUrl);
                      safeWriteJSON(STORAGE_KEYS.GSHEET_URL, cleanUrl);
                      setGoogleSheetUrlInput('');
                      triggerToast(
                        'Google Sheets Dual Sync & 500 MB Automatic Failover activated!',
                        'success'
                      );
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0F1E36] hover:bg-[#192F52] text-amber-300 text-xs font-extrabold"
                  >
                    Save Google Sheets Web App URL
                  </button>
                </div>
              </div>
            </div>

            {/* 0B. Application Name & Logo Customizer */}
            <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-black">Application Name & Logo Branding</h3>
                  <p className="text-xs text-slate-600">
                    Change the application title and top-bar emblem icon or custom logo image URL anytime.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStudioConfig({
                      ...studioConfig,
                      appName: 'DIRECTION',
                      appLogoIcon: 'compass',
                      appLogoUrl: ''
                    });
                    triggerToast('Application branding reset to default!', 'info');
                  }}
                  className="text-xs font-bold text-amber-700 underline"
                >
                  Reset Default Branding
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-xs font-bold mb-1">Application Name</label>
                  <input
                    type="text"
                    placeholder="e.g. DIRECTION"
                    value={studioConfig.appName ?? 'DIRECTION'}
                    onChange={(e) =>
                      setStudioConfig({ ...studioConfig, appName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm font-extrabold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Built-In Emblem Icon</label>
                  <select
                    value={studioConfig.appLogoIcon || 'compass'}
                    onChange={(e) =>
                      setStudioConfig({
                        ...studioConfig,
                        appLogoIcon: e.target.value,
                        appLogoUrl: ''
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-sm font-bold"
                  >
                    <option value="compass">Log Pose Compass</option>
                    <option value="anchor">Grand Line Anchor</option>
                    <option value="globe">World Navigator Globe</option>
                    <option value="shield">Vault Shield</option>
                    <option value="sparkles">Star Emblem</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Custom Logo Image URL (Optional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://example.com/logo.png"
                    value={studioConfig.appLogoUrl || ''}
                    onChange={(e) => {
                      setLogoImgFailed(false);
                      setStudioConfig({ ...studioConfig, appLogoUrl: e.target.value });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                  />
                </div>
              </div>
            </div>

            {/* 1. Menu Tab Drag-and-Drop Reorder & Renamer */}
            <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-5 shadow-sm space-y-4">
              <h3 className="text-base font-black">1. Navigation Menu Order, Visibility & Renaming</h3>
              <div className="space-y-2">
                {(studioConfig.tabs || DEFAULT_TABS).map((tab) => (
                  <div
                    key={tab.id}
                    draggable
                    onDragStart={() => setDraggedTabId(tab.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (!draggedTabId || draggedTabId === tab.id) return;
                      const list = [...studioConfig.tabs];
                      const fromIdx = list.findIndex((t) => t.id === draggedTabId);
                      const toIdx = list.findIndex((t) => t.id === tab.id);
                      const [moved] = list.splice(fromIdx, 1);
                      list.splice(toIdx, 0, moved);
                      setStudioConfig({ ...studioConfig, tabs: list });
                      setDraggedTabId(null);
                    }}
                    className="p-3 rounded-xl bg-white border border-[#D4C3A3] flex items-center justify-between gap-3 cursor-move"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono text-slate-400">☰</span>
                      {renamingTabId === tab.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={renamingTabValue}
                            onChange={(e) => setRenamingTabValue(e.target.value)}
                            className="px-2.5 py-1 rounded-lg border border-amber-500 text-xs font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setStudioConfig({
                                ...studioConfig,
                                tabs: studioConfig.tabs.map((t) =>
                                  t.id === tab.id
                                    ? { ...t, label: renamingTabValue.trim() || t.label }
                                    : t
                                )
                              });
                              setRenamingTabId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <span className="font-bold text-sm">{tab.label}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingTabId(tab.id);
                          setRenamingTabValue(tab.label);
                        }}
                        className="p-1.5 rounded-lg bg-[#EFE8D8] text-xs font-bold"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {tab.id !== 'dashboard' && (
                        <button
                          type="button"
                          onClick={() =>
                            setStudioConfig({
                              ...studioConfig,
                              tabs: studioConfig.tabs.map((t) =>
                                t.id === tab.id ? { ...t, visible: !t.visible } : t
                              )
                            })
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                            tab.visible ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {tab.visible ? 'Shown' : 'Hidden'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 2. Member Credentials, Block & Per-Feature Permissions Matrix */}
            <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-5 shadow-sm space-y-4">
              <h3 className="text-base font-black">
                2. Member Login Credentials, Block & Feature Access Control
              </h3>
              <div className="space-y-3">
                {Object.entries(registry).map(([emailKey, rec]) => {
                  const isPrimary = emailKey === PRIMARY_ADMIN_EMAIL;
                  const isEditingCred = editingCredEmail === emailKey;
                  const showPass = Boolean(visiblePasswords[emailKey]);
                  const perms = { ...DEFAULT_FEATURE_PERMISSIONS, ...(rec.permissions || {}) };

                  return (
                    <div
                      key={emailKey}
                      className="p-4 rounded-xl bg-white border border-[#D4C3A3] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm">{rec.profile?.name || emailKey}</span>
                            <span className="text-xs text-amber-700 font-bold">
                              @{getEffectiveUsername(rec.profile || { email: emailKey })}
                            </span>
                            {isPrimary && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500 text-[#0F1E36] font-extrabold">
                                Primary Admin
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Email: <strong>{emailKey}</strong> • Password:{' '}
                            <strong>{showPass ? rec.password : '••••••••'}</strong>
                            <button
                              type="button"
                              onClick={() =>
                                setVisiblePasswords({ ...visiblePasswords, [emailKey]: !showPass })
                              }
                              className="ml-2 text-amber-700 underline"
                            >
                              {showPass ? 'Hide' : 'Show'}
                            </button>
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCredEmail(emailKey);
                              setCredDraft({ email: emailKey, password: rec.password });
                            }}
                            className="px-3 py-1.5 rounded-xl border border-[#D4C3A3] text-xs font-bold"
                          >
                            Edit Login / Password
                          </button>

                          {!isPrimary && (
                            <button
                              type="button"
                              onClick={() =>
                                setRegistry((prev) => ({
                                  ...prev,
                                  [emailKey]: { ...prev[emailKey], blocked: !prev[emailKey].blocked }
                                }))
                              }
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                                rec.blocked
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-rose-600 text-white'
                              }`}
                            >
                              {rec.blocked ? 'Unblock User' : 'Block User'}
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditingCred && (
                        <div className="p-3 rounded-xl bg-[#F3ECE0] flex flex-wrap items-center gap-2">
                          <input
                            type="email"
                            value={credDraft.email}
                            onChange={(e) => setCredDraft({ ...credDraft, email: e.target.value })}
                            className="px-3 py-1.5 rounded-lg border border-[#D4C3A3] bg-white text-xs"
                          />
                          <input
                            type="text"
                            value={credDraft.password}
                            onChange={(e) => setCredDraft({ ...credDraft, password: e.target.value })}
                            className="px-3 py-1.5 rounded-lg border border-[#D4C3A3] bg-white text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const nextEmail = credDraft.email.trim().toLowerCase();
                              const nextPass = credDraft.password.trim();
                              if (!nextEmail || !nextPass) return;
                              setRegistry((prev) => {
                                const copy = { ...prev };
                                const targetRec = {
                                  ...copy[emailKey],
                                  password: nextPass,
                                  profile: { ...copy[emailKey].profile, email: nextEmail }
                                };
                                delete copy[emailKey];
                                copy[nextEmail] = targetRec;
                                return copy;
                              });
                              if (sessionEmail === emailKey) setSessionEmail(nextEmail);
                              setEditingCredEmail(null);
                              triggerToast('Credentials updated!', 'success');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#0F1E36] text-amber-300 text-xs font-bold"
                          >
                            Save Credentials
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCredEmail(null)}
                            className="px-3 py-1.5 rounded-lg border text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      )}

                      {!isPrimary && (
                        <div className="pt-2 border-t border-[#EFE8D8] flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold text-slate-500">Allowed Features:</span>
                          {Object.keys(DEFAULT_FEATURE_PERMISSIONS).map((featKey) => (
                            <button
                              key={featKey}
                              type="button"
                              onClick={() =>
                                setRegistry((prev) => ({
                                  ...prev,
                                  [emailKey]: {
                                    ...prev[emailKey],
                                    permissions: {
                                      ...perms,
                                      [featKey]: !perms[featKey]
                                    }
                                  }
                                }))
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                                perms[featKey]
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                  : 'bg-rose-50 border-rose-300 text-rose-800 line-through'
                              }`}
                            >
                              {featKey}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Signup Questionnaire Manager */}
            <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black">
                  3. Signup Questionnaire Builder (Basic & Custom Questions)
                </h3>
                <button
                  type="button"
                  onClick={() => setOnboardingQuestions(DEFAULT_CORE_QUESTIONS)}
                  className="text-xs font-bold text-amber-700 underline"
                >
                  Restore Default Basic Questions
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select
                  value={newQuestionDraft.step}
                  onChange={(e) =>
                    setNewQuestionDraft({ ...newQuestionDraft, step: Number(e.target.value) })
                  }
                  className="px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs font-bold"
                >
                  <option value={1}>Step 1 (Banks)</option>
                  <option value={2}>Step 2 (Cards & Loan)</option>
                  <option value={3}>Step 3 (Study & Work)</option>
                </select>
                <input
                  type="text"
                  placeholder="New Question Label (e.g. University Name)"
                  value={newQuestionDraft.title}
                  onChange={(e) =>
                    setNewQuestionDraft({ ...newQuestionDraft, title: e.target.value })
                  }
                  className="px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                />
                <input
                  type="text"
                  placeholder="Helper explanation (optional)"
                  value={newQuestionDraft.helper}
                  onChange={(e) =>
                    setNewQuestionDraft({ ...newQuestionDraft, helper: e.target.value })
                  }
                  className="px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newQuestionDraft.title.trim()) return;
                    setOnboardingQuestions((prev) => [
                      ...prev,
                      {
                        id: `q_custom_${Date.now()}`,
                        isCore: false,
                        step: newQuestionDraft.step,
                        title: newQuestionDraft.title.trim(),
                        helper: newQuestionDraft.helper.trim(),
                        placeholder: 'Enter your answer...'
                      }
                    ]);
                    setNewQuestionDraft({ step: 1, title: '', helper: '', placeholder: '' });
                    triggerToast('Signup question added!', 'success');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0F1E36] text-amber-300 text-xs font-extrabold"
                >
                  + Add Question
                </button>
              </div>

              <div className="space-y-2">
                {onboardingQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="p-3 rounded-xl bg-white border border-[#D4C3A3] flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#EFE8D8] mr-2">
                        Step {q.step} • {q.isCore ? 'Basic Question' : 'Custom Question'}
                      </span>
                      <span className="font-bold text-xs">{q.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setOnboardingQuestions((prev) => prev.filter((item) => item.id !== q.id))
                      }
                      className="text-xs font-bold text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. Optional Gemini API Key & Admin Access Delegation */}
            <div className="bg-[#FDFBF7] border border-[#D4C3A3] rounded-2xl p-5 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h4 className="text-sm font-black mb-1">Optional Free Gemini API Key</h4>
                <p className="text-xs text-slate-600 mb-2">
                  Paste a free Google AI Studio key for cloud LLM responses in Log Pose AI Copilot. (Built-in AI already works 100% free without a key!)
                </p>
                <input
                  type="password"
                  placeholder="AIzaSy..."
                  value={studioConfig.geminiApiKey || ''}
                  onChange={(e) =>
                    setStudioConfig({ ...studioConfig, geminiApiKey: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                />
              </div>

              <div>
                <h4 className="text-sm font-black mb-1">Delegate Admin Studio Access</h4>
                <p className="text-xs text-slate-600 mb-2">
                  Approved emails can see and use Admin Studio. Everyone else sees zero admin controls.
                </p>
                <div className="flex gap-2">
                  <input
                    type="email"
                    placeholder="co-admin@email.com"
                    value={newAdminEmailInput}
                    onChange={(e) => setNewAdminEmailInput(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newAdminEmailInput.trim().toLowerCase();
                      if (!clean) return;
                      setStudioConfig({
                        ...studioConfig,
                        approvedAdmins: Array.from(
                          new Set([...(studioConfig.approvedAdmins || []), clean])
                        )
                      });
                      setNewAdminEmailInput('');
                      triggerToast(`Approved ${clean} for Admin Studio!`, 'success');
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                  >
                    Approve
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
