import { useState, useEffect, useRef } from 'react';
import {
  Account,
  AccountType,
  Category,
  CurrencyCode,
  Goal,
  Payment,
  PAYMENT_CATEGORIES,
  Purchase,
  Recurrence,
  Transaction,
  TransactionType,
  UserSettings,
} from '../types';
import { supabase } from '../lib/supabase';

const FINANCE_DATA_SYNC_USER_KEY = 'vibe_finance_sync_user_id';
const ACCOUNT_TYPES: AccountType[] = ['checking', 'credit', 'savings', 'deposit', 'cash', 'crypto', 'debt'];
const RECURRENCES: Recurrence[] = ['none', 'weekly', 'monthly', 'yearly'];
type DatabaseRow = Record<string, unknown>;
const REMOVED_CORRUPT_TRANSACTION_IDS = new Set([
  '9b957b44-6b51-48a6-a26a-52c0358ffd6f',
]);

function isExplicitlyRemovedTransaction(transaction: Pick<Transaction, 'id'>): boolean {
  return REMOVED_CORRUPT_TRANSACTION_IDS.has(String(transaction.id));
}

function migrateGoal(goal: Goal): Goal {
  const createdAt = typeof goal.createdAt === 'string' && Number.isFinite(Date.parse(goal.createdAt))
    ? goal.createdAt
    : new Date().toISOString();
  const startingSavedAmount = typeof goal.startingSavedAmount === 'number' && Number.isFinite(goal.startingSavedAmount)
    ? goal.startingSavedAmount
    : goal.savedAmount;

  return {
    ...goal,
    createdAt,
    startingSavedAmount,
    syncWithAccount: goal.syncWithAccount === true,
  };
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function asNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function optionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function asDateOnly(value: unknown): string | undefined {
  const text = asString(value);
  return text ? text.slice(0, 10) : undefined;
}

function getAccountEndDate(account: Account): string | undefined {
  if (!account.openedAt || !account.depositTermValue || !account.depositTermUnit) return undefined;
  const openedAt = new Date(`${account.openedAt.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(openedAt.getTime())) return undefined;
  if (account.depositTermUnit === 'days') {
    openedAt.setUTCDate(openedAt.getUTCDate() + account.depositTermValue);
  } else {
    openedAt.setUTCMonth(openedAt.getUTCMonth() + account.depositTermValue);
  }
  return openedAt.toISOString().slice(0, 10);
}

function mapAccountRow(row: DatabaseRow): Account {
  const typeValue = asString(row.account_type);
  const type = ACCOUNT_TYPES.find(accountType => accountType === typeValue) || 'checking';
  const creditLimit = optionalNumber(row.credit_limit);
  const currentDebt = optionalNumber(row.current_debt);

  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    type,
    bank: asString(row.bank_key) || 'none',
    bankName: asString(row.bank_name),
    balance: type === 'credit'
      ? (creditLimit ?? 0) - (currentDebt ?? 0)
      : asNumber(row.balance),
    creditLimit,
    interestRate: optionalNumber(row.interest_rate),
    openedAt: asDateOnly(row.opened_at),
    endDate: asDateOnly(row.end_date),
    capitalizationEnabled: row.capitalization_enabled === true,
    depositTermValue: optionalNumber(row.deposit_term_value),
    depositTermUnit: row.deposit_term_unit === 'days' || row.deposit_term_unit === 'months'
      ? row.deposit_term_unit
      : undefined,
    autoRenewal: row.auto_renewal === true,
    payoutFrequency: row.payout_frequency === 'monthly' || row.payout_frequency === 'at_term' || row.payout_frequency === 'daily'
      ? row.payout_frequency
      : undefined,
    payoutDay: optionalNumber(row.payout_day),
    payoutEndDate: asDateOnly(row.payout_end_date),
    gracePeriodDays: optionalNumber(row.grace_period_days),
    gracePeriodEndDate: asDateOnly(row.grace_period_end_date),
    isArchived: row.is_archived === true,
  };
}

function mapAccountToRow(account: Account, userId: string): DatabaseRow {
  const type = account.type || 'checking';
  const creditLimit = account.creditLimit ?? account.balance;
  return {
    id: account.id,
    user_id: userId,
    account_type: type,
    bank_key: account.bank || 'none',
    bank_name: account.bankName ?? null,
    name: account.name,
    balance: type === 'credit' ? null : account.balance,
    credit_limit: type === 'credit' ? creditLimit : null,
    current_debt: type === 'credit' ? Math.max(0, creditLimit - account.balance) : null,
    interest_rate: account.interestRate ?? null,
    opened_at: account.openedAt ?? null,
    end_date: account.endDate ?? getAccountEndDate(account) ?? null,
    capitalization_enabled: account.capitalizationEnabled ?? account.payoutFrequency === 'daily',
    deposit_term_value: account.depositTermValue ?? null,
    deposit_term_unit: account.depositTermUnit ?? null,
    auto_renewal: account.autoRenewal ?? false,
    payout_frequency: account.payoutFrequency ?? null,
    payout_day: account.payoutDay ?? null,
    payout_end_date: account.payoutEndDate ?? null,
    grace_period_days: account.gracePeriodDays ?? null,
    grace_period_end_date: account.gracePeriodEndDate ?? null,
    is_archived: account.isArchived ?? false,
  };
}

function mapTransactionRow(row: DatabaseRow): Transaction {
  const type = row.transaction_type === 'income' ? 'income' : 'expense';
  return {
    id: String(row.id),
    accountId: String(row.account_id),
    categoryId: String(row.category_id),
    type,
    amount: Math.abs(asNumber(row.amount)),
    date: String(row.transaction_date),
    note: asString(row.description),
    recurrence: RECURRENCES.find(recurrence => recurrence === row.recurrence),
    isRecurring: row.is_recurring === true,
    skipBalanceUpdate: row.skip_balance_update === true,
    isTransfer: row.is_transfer === true,
  };
}

function mapTransactionToRow(transaction: Transaction, userId: string): DatabaseRow {
  if (!isUuid(transaction.id)) {
    throw new Error(`Cannot sync transaction: invalid transaction id "${String(transaction.id)}".`);
  }
  if (!isUuid(transaction.accountId)) {
    throw new Error(`Cannot sync transaction ${transaction.id}: invalid account id "${String(transaction.accountId)}".`);
  }

  return {
    id: transaction.id,
    user_id: userId,
    account_id: transaction.accountId,
    category_id: transaction.categoryId,
    transaction_type: transaction.type,
    amount: transaction.type === 'expense'
      ? -Math.abs(transaction.amount)
      : Math.abs(transaction.amount),
    transaction_date: transaction.date,
    description: transaction.note ?? null,
    recurrence: transaction.recurrence ?? null,
    is_recurring: transaction.isRecurring ?? false,
    skip_balance_update: transaction.skipBalanceUpdate ?? false,
    is_transfer: transaction.isTransfer ?? false,
  };
}

function mapGoalRow(row: DatabaseRow): Goal {
  return migrateGoal({
    id: String(row.id),
    name: String(row.name ?? ''),
    targetAmount: asNumber(row.target_amount),
    savedAmount: asNumber(row.saved_amount),
    monthlyContribution: asNumber(row.monthly_contribution),
    startingSavedAmount: asNumber(row.starting_saved_amount),
    createdAt: String(row.created_at),
    linkedAccountId: asString(row.linked_account_id),
    syncWithAccount: row.sync_with_account === true,
    deadline: asDateOnly(row.deadline),
  });
}

function mapGoalToRow(goal: Goal, userId: string): DatabaseRow {
  return {
    id: goal.id,
    user_id: userId,
    name: goal.name,
    target_amount: goal.targetAmount,
    saved_amount: goal.savedAmount,
    monthly_contribution: goal.monthlyContribution,
    starting_saved_amount: goal.startingSavedAmount ?? goal.savedAmount,
    created_at: goal.createdAt ?? new Date().toISOString(),
    deadline: goal.deadline ?? null,
    linked_account_id: goal.linkedAccountId ?? null,
    sync_with_account: goal.syncWithAccount ?? false,
  };
}

function mapCategoryRow(row: DatabaseRow): Category {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    icon: String(row.icon ?? ''),
    color: asString(row.color),
    type: row.transaction_type === 'income' ? 'income' : 'expense',
    parentId: asString(row.parent_category_id) ?? null,
    isParent: row.is_parent === true,
  };
}

function mapCategoryToRow(category: Category, userId: string): DatabaseRow {
  return {
    id: category.id,
    user_id: userId,
    name: category.name,
    icon: category.icon,
    color: category.color ?? null,
    transaction_type: category.type,
    parent_category_id: category.parentId ?? null,
    is_parent: category.isParent ?? false,
  };
}

function mapPaymentRow(row: DatabaseRow): Payment {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    amount: asNumber(row.amount),
    date: asDateOnly(row.scheduled_date),
    isActive: row.is_active === true,
    recurrence: RECURRENCES.find(recurrence => recurrence === row.recurrence),
    isFlexible: row.is_flexible === true,
    accountId: asString(row.account_id),
    category: PAYMENT_CATEGORIES.find(category => category === row.category) ?? 'other',
  };
}

function mapPaymentToRow(payment: Payment, userId: string): DatabaseRow {
  return {
    id: payment.id,
    user_id: userId,
    name: payment.name,
    amount: payment.amount,
    scheduled_date: payment.date ?? null,
    is_active: payment.isActive,
    recurrence: payment.recurrence ?? null,
    is_flexible: payment.isFlexible ?? false,
    account_id: payment.accountId ?? null,
    category: payment.category ?? 'other',
  };
}

function isCategoryKeyName(value: unknown): boolean {
  return typeof value === 'string' && /^cat_[a-z0-9_]+$/i.test(value.trim());
}

function isCategoryKeyPayment(payment: Pick<Payment, 'name'>): boolean {
  return isCategoryKeyName(payment?.name);
}

function mapPurchaseRow(row: DatabaseRow): Purchase {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    amount: asNumber(row.amount),
  };
}

function mapPurchaseToRow(purchase: Purchase, userId: string): DatabaseRow {
  return {
    id: purchase.id,
    user_id: userId,
    name: purchase.name,
    amount: purchase.amount,
  };
}

function mapUserSettingsRow(row: DatabaseRow): UserSettings {
  const currencyValue = asString(row.currency);
  const currencies: CurrencyCode[] = ['USD', 'EUR', 'RUB', 'GBP'];
  const currency = currencies.find(value => value === currencyValue) || 'RUB';
  const language = row.language === 'en' ? 'en' : 'ru';
  const customBankOrder = Array.isArray(row.custom_bank_order)
    ? row.custom_bank_order.filter((value): value is string => typeof value === 'string')
    : [];
  const uiPreferences = row.ui_preferences && typeof row.ui_preferences === 'object' && !Array.isArray(row.ui_preferences)
    ? row.ui_preferences as Record<string, unknown>
    : {};

  return { currency, language, customBankOrder, uiPreferences };
}

function mapUserSettingsToRow(settings: UserSettings, salary: number, userId: string): DatabaseRow {
  return {
    user_id: userId,
    currency: settings.currency,
    language: settings.language,
    custom_bank_order: settings.customBankOrder,
    monthly_salary: salary,
    ui_preferences: settings.uiPreferences,
  };
}

function mergeRemoteById<T extends { id: string }>(localItems: T[], remoteItems: T[]): T[] {
  const merged = new Map(localItems.map(item => [item.id, item]));
  remoteItems.forEach(item => merged.set(item.id, item));
  return [...merged.values()];
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function normalizeLocalRowIds<T extends { id: string }>(items: T[]): T[] {
  return items.map(item => isUuid(String(item.id))
    ? item
    : { ...item, id: crypto.randomUUID() });
}

function getAccountIdentityKey(account: Account): string {
  return `${account.type ?? ''}|${account.bank ?? ''}|${String(account.name ?? '').trim().toLowerCase()}`;
}

function normalizeLegacyAccountIds(
  localAccounts: Account[],
  remoteAccounts: Account[],
): { accounts: Account[]; idMap: Map<string, string> } {
  const idMap = new Map<string, string>();
  const legacyAccountsById = new Map(localAccounts
    .filter(account => !isUuid(account.id))
    .map(account => [String(account.id), account]));
  const legacyIds = new Set(localAccounts
    .map(account => String(account.id))
    .filter(id => !isUuid(id)));

  legacyIds.forEach(legacyId => {
    const legacyAccount = legacyAccountsById.get(legacyId);
    if (!legacyAccount) return;
    const localMatches = localAccounts.filter(account =>
      !isUuid(account.id) && getAccountIdentityKey(account) === getAccountIdentityKey(legacyAccount)
    );
    const remoteMatches = remoteAccounts.filter(account =>
      getAccountIdentityKey(account) === getAccountIdentityKey(legacyAccount)
    );
    const matchingRemote = localMatches.length === 1 && remoteMatches.length === 1
      ? remoteMatches[0]
      : undefined;

    idMap.set(legacyId, matchingRemote?.id ?? crypto.randomUUID());
  });

  return {
    accounts: localAccounts.map(account => ({
      ...account,
      id: idMap.get(String(account.id)) ?? account.id,
    })),
    idMap,
  };
}

function formatSyncError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null) {
    const record = error as Record<string, unknown>;
    const code = typeof record.code === 'string' ? record.code : '';
    const message = typeof record.message === 'string' ? record.message : '';
    const details = typeof record.details === 'string' ? record.details : '';
    const hint = typeof record.hint === 'string' ? record.hint : '';
    const description = [message, details, hint].filter(Boolean).join(' — ');
    return [code, description].filter(Boolean).join(': ') || 'Unknown synchronization error.';
  }
  return typeof error === 'string' ? error : 'Unknown synchronization error.';
}

async function fetchUserRows(tableName: string, userId: string): Promise<DatabaseRow[]> {
  if (!supabase) throw new Error('Supabase is not configured.');

  const pageSize = 500;
  const rows: DatabaseRow[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from(tableName)
      .select('*')
      .eq('user_id', userId)
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    const page = (data ?? []) as DatabaseRow[];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

export const defaultCategories: Category[] = [
  // ================= INCOME =================
  { id: '1', name: 'cat_salary', icon: 'Briefcase', type: 'income', color: 'emerald' },
  { id: 'inc_bonus', name: 'cat_bonus', icon: 'Gift', type: 'income', color: 'yellow' },
  { id: 'inc_deposit', name: 'cat_deposit_interest', icon: 'Landmark', type: 'income', color: 'teal' },
  { id: 'inc_savings', name: 'cat_savings_interest', icon: 'PiggyBank', type: 'income', color: 'blue' },
  { id: 'inc_2', name: 'cat_investments', icon: 'Activity', type: 'income', color: 'purple' },
  { id: 'inc_freelance', name: 'cat_freelance', icon: 'Briefcase', type: 'income', color: 'cyan' },
  { id: 'inc_3', name: 'cat_gifts', icon: 'Gift', type: 'income', color: 'pink' },
  { id: 'inc_4', name: 'cat_cashback', icon: 'Box', type: 'income', color: 'green' },
  { id: 'inc_sales', name: 'cat_sales', icon: 'ShoppingBag', type: 'income', color: 'amber' },
  { id: 'inc_5', name: 'cat_other_income', icon: 'Box', type: 'income', color: 'neutral' },
  { id: 'inc_transfer', name: 'cat_transfer', icon: 'Repeat', type: 'income', color: 'neutral' },
  
  // ================= EXPENSES (PARENTS & SUBCATEGORIES) =================
  // 1. Еда и напитки
  { id: 'exp_food', name: 'cat_food', icon: 'Utensils', type: 'expense', color: 'orange', isParent: true },
  { id: 'exp_supermarkets', name: 'cat_supermarkets', icon: 'ShoppingCart', type: 'expense', color: 'orange', parentId: 'exp_food' },
  { id: 'exp_fastfood', name: 'cat_fastfood', icon: 'UtensilsCrossed', type: 'expense', color: 'amber', parentId: 'exp_food' },
  { id: 'exp_cafe', name: 'cat_cafe', icon: 'Store', type: 'expense', color: 'red', parentId: 'exp_food' },
  { id: 'exp_delivery', name: 'cat_delivery', icon: 'Truck', type: 'expense', color: 'yellow', parentId: 'exp_food' },
  { id: 'exp_coffee', name: 'cat_coffee', icon: 'Coffee', type: 'expense', color: 'pink', parentId: 'exp_food' },

  // 2. Транспорт
  { id: 'exp_transport', name: 'cat_transport_group', icon: 'Car', type: 'expense', color: 'blue', isParent: true },
  { id: 'exp_public_transport', name: 'cat_public_transport', icon: 'Bus', type: 'expense', color: 'blue', parentId: 'exp_transport' },
  { id: 'exp_taxi', name: 'cat_taxi', icon: 'Car', type: 'expense', color: 'yellow', parentId: 'exp_transport' },
  { id: 'exp_fuel', name: 'cat_fuel', icon: 'Flame', type: 'expense', color: 'sky', parentId: 'exp_transport' },
  { id: 'exp_car_service', name: 'cat_car_service', icon: 'Wrench', type: 'expense', color: 'cyan', parentId: 'exp_transport' },
  { id: 'exp_parking', name: 'cat_parking', icon: 'CircleDot', type: 'expense', color: 'neutral', parentId: 'exp_transport' },

  // 3. Жилье и быт
  { id: 'exp_housing', name: 'cat_housing', icon: 'Building', type: 'expense', color: 'purple', isParent: true },
  { id: 'exp_rent', name: 'cat_rent', icon: 'Key', type: 'expense', color: 'purple', parentId: 'exp_housing' },
  { id: 'exp_utilities', name: 'cat_utilities', icon: 'Zap', type: 'expense', color: 'sky', parentId: 'exp_housing' },
  { id: 'exp_home_goods', name: 'cat_home_goods', icon: 'Sofa', type: 'expense', color: 'emerald', parentId: 'exp_housing' },
  { id: 'exp_internet', name: 'cat_internet', icon: 'Wifi', type: 'expense', color: 'teal', parentId: 'exp_housing' },

  // 4. Шопинг и покупки
  { id: 'exp_shopping', name: 'cat_shopping', icon: 'ShoppingBag', type: 'expense', color: 'green', isParent: true },
  { id: 'exp_clothing', name: 'cat_clothing', icon: 'Shirt', type: 'expense', color: 'green', parentId: 'exp_shopping' },
  { id: 'exp_electronics', name: 'cat_electronics', icon: 'Laptop', type: 'expense', color: 'teal', parentId: 'exp_shopping' },
  { id: 'exp_marketplaces', name: 'cat_marketplaces', icon: 'Package', type: 'expense', color: 'purple', parentId: 'exp_shopping' },
  { id: 'exp_selfcare', name: 'cat_selfcare', icon: 'Sparkles', type: 'expense', color: 'pink', parentId: 'exp_shopping' },

  // 5. Здоровье и медицина
  { id: 'exp_health', name: 'cat_health', icon: 'Activity', type: 'expense', color: 'red', isParent: true },
  { id: 'exp_pharmacy', name: 'cat_pharmacy', icon: 'Pill', type: 'expense', color: 'red', parentId: 'exp_health' },
  { id: 'exp_doctors', name: 'cat_doctors', icon: 'Stethoscope', type: 'expense', color: 'pink', parentId: 'exp_health' },
  { id: 'exp_fitness', name: 'cat_fitness', icon: 'Dumbbell', type: 'expense', color: 'emerald', parentId: 'exp_health' },

  // 6. Развлечения и отдых
  { id: 'exp_entertainment', name: 'cat_entertainment', icon: 'Clapperboard', type: 'expense', color: 'purple', isParent: true },
  { id: 'exp_cinema', name: 'cat_cinema', icon: 'Film', type: 'expense', color: 'purple', parentId: 'exp_entertainment' },
  { id: 'exp_subs', name: 'cat_subs', icon: 'Tv', type: 'expense', color: 'blue', parentId: 'exp_entertainment' },
  { id: 'exp_hobbies', name: 'cat_hobbies', icon: 'Gamepad2', type: 'expense', color: 'pink', parentId: 'exp_entertainment' },
  { id: 'exp_travel', name: 'cat_travel', icon: 'Plane', type: 'expense', color: 'sky', parentId: 'exp_entertainment' },

  // 7. Семья и дети
  { id: 'exp_kids', name: 'cat_kids', icon: 'Heart', type: 'expense', color: 'yellow', isParent: true },
  { id: 'exp_kids_goods', name: 'cat_kids_goods', icon: 'Gift', type: 'expense', color: 'yellow', parentId: 'exp_kids' },
  { id: 'exp_education', name: 'cat_education', icon: 'GraduationCap', type: 'expense', color: 'teal', parentId: 'exp_kids' },
  { id: 'exp_pets', name: 'cat_pets', icon: 'PawPrint', type: 'expense', color: 'amber', parentId: 'exp_kids' },

  // 8. Платежи и финансы
  { id: 'exp_payments', name: 'cat_payments', icon: 'Landmark', type: 'expense', color: 'neutral', isParent: true },
  { id: 'exp_loans', name: 'cat_loans', icon: 'Percent', type: 'expense', color: 'red', parentId: 'exp_payments' },
  { id: 'exp_presents', name: 'cat_presents', icon: 'Gift', type: 'expense', color: 'green', parentId: 'exp_payments' },
  { id: 'exp_other', name: 'cat_other_expenses', icon: 'Box', type: 'expense', color: 'neutral', parentId: 'exp_payments' },
  { id: 'exp_transfer', name: 'cat_transfer', icon: 'Repeat', type: 'expense', color: 'neutral' }
];

export function useFinanceStore(userId: string | null = null) {
  const [categories, setCategories] = useState<Category[]>(() => {
    const saved = localStorage.getItem('vibe_categories');
    if (saved) {
      let parsed: Category[] = JSON.parse(saved);
      // Sync distinct icons with defaults
      parsed = parsed.map(c => {
        const def = defaultCategories.find(d => d.id === c.id);
        if (def && def.icon !== c.icon) {
          return { ...c, icon: def.icon };
        }
        return c;
      });

      // Check if user has legacy flat categories and needs migration
      const hasSubcategories = parsed.some(c => !!c.parentId || c.id === 'exp_supermarkets');
      if (!hasSubcategories || parsed.length <= 16) {
        // Merge custom categories from user with new hierarchical defaults
        const customUserCategories = parsed.filter(c => 
          !defaultCategories.some(d => d.id === c.id || d.name === c.name) &&
          !['2', '3', '4', 'exp_2', 'exp_4', 'exp_6', 'exp_7', 'exp_8', 'exp_9', 'exp_10', 'exp_11', 'exp_12', 'exp_13', 'exp_14', 'exp_15', 'exp_16'].includes(c.id)
        );
        return [...defaultCategories, ...customUserCategories];
      }
      
      // Ensure all default categories/subcategories exist
      const missingDefaults = defaultCategories.filter(def => 
        !parsed.some(c => c.id === def.id || (c.name === def.name && c.parentId === def.parentId))
      );
      if (missingDefaults.length > 0) {
        return [...parsed, ...missingDefaults];
      }

      return parsed;
    }
    return defaultCategories;
  });
  
  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem('vibe_transactions');
    return saved
      ? (JSON.parse(saved) as Transaction[]).filter(transaction => !isExplicitlyRemovedTransaction(transaction))
      : [];
  });

  const [salary, setSalary] = useState<number>(() => {
    const saved = localStorage.getItem('vibe_salary');
    return saved ? parseFloat(saved) : 0;
  });

  const [userSettings, setUserSettings] = useState<UserSettings>(() => {
    const saved = localStorage.getItem('vibe_user_settings');
    if (saved) return JSON.parse(saved) as UserSettings;
    const currency = localStorage.getItem('vibe_currency');
    const language = localStorage.getItem('vibe_lang');
    return {
      currency: currency === 'USD' || currency === 'EUR' || currency === 'GBP' || currency === 'RUB' ? currency : 'RUB',
      language: language === 'en' ? 'en' : 'ru',
      customBankOrder: [],
      uiPreferences: {},
    };
  });

  const [accounts, setAccounts] = useState<Account[]>(() => {
    const saved = localStorage.getItem('vibe_accounts');
    return saved
      ? (JSON.parse(saved) as Account[]).filter(account => !isCategoryKeyName(account?.name))
      : [];
  });

  const [payments, setPayments] = useState<Payment[]>(() => {
    const saved = localStorage.getItem('vibe_payments');
    return saved
      ? (JSON.parse(saved) as Payment[]).filter(payment => !isCategoryKeyPayment(payment))
      : [];
  });

  const [goals, setGoals] = useState<Goal[]>(() => {
    const saved = localStorage.getItem('vibe_goals');
    return saved
      ? (JSON.parse(saved) as Goal[])
        .filter(goal => !isCategoryKeyName(goal?.name))
        .map(migrateGoal)
      : [];
  });

  const [purchases, setPurchases] = useState<Purchase[]>(() => {
    const saved = localStorage.getItem('vibe_purchases');
    return saved
      ? (JSON.parse(saved) as Purchase[]).filter(purchase => !isCategoryKeyName(purchase?.name))
      : [];
  });

  const financeDataRef = useRef({
    accounts, transactions, payments, goals, purchases, categories, salary, userSettings,
  });
  financeDataRef.current = {
    accounts, transactions, payments, goals, purchases, categories, salary, userSettings,
  };
  const lastSyncedSignaturesRef = useRef<Record<string, string | null>>({});
  const lastSyncedIdsRef = useRef<Record<string, string[]>>({});
  const [syncReady, setSyncReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'local' | 'loading' | 'saving' | 'synced' | 'error'>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncRetry, setSyncRetry] = useState(0);
  const storedSyncUserId = localStorage.getItem(FINANCE_DATA_SYNC_USER_KEY);
  const isForeignLocalData = Boolean(userId && storedSyncUserId && storedSyncUserId !== userId);

  useEffect(() => {
    localStorage.setItem('vibe_categories', JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem('vibe_transactions', JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem('vibe_accounts', JSON.stringify(accounts));
  }, [accounts]);

  useEffect(() => {
    localStorage.setItem('vibe_purchases', JSON.stringify(purchases));
  }, [purchases]);

  useEffect(() => {
    localStorage.setItem('vibe_payments', JSON.stringify(payments));
  }, [payments]);

  useEffect(() => {
    localStorage.setItem('vibe_goals', JSON.stringify(goals));
  }, [goals]);

  useEffect(() => {
    if (userId && !syncReady) return;

    let hasChanges = false;
    const updatedGoals = goals.map(goal => {
      if (!goal.syncWithAccount) return goal;
      const linkedAccount = accounts.find(account => account.id === goal.linkedAccountId);
      if (!linkedAccount) {
        hasChanges = true;
        return { ...goal, linkedAccountId: undefined, syncWithAccount: false };
      }

      const savedAmount = Math.max(0, linkedAccount.balance);
      if (goal.savedAmount === savedAmount) return goal;
      hasChanges = true;
      return { ...goal, savedAmount };
    });

    if (hasChanges) setGoals(updatedGoals);
  }, [accounts, goals, syncReady, userId]);

  useEffect(() => {
    localStorage.setItem('vibe_salary', salary.toString());
  }, [salary]);

  useEffect(() => {
    localStorage.setItem('vibe_user_settings', JSON.stringify(userSettings));
  }, [userSettings]);

  useEffect(() => {
    if (!userId || !supabase) {
      setSyncReady(false);
      setSyncStatus('local');
      setSyncError(null);
      return;
    }

    let active = true;
    setSyncReady(false);
    setSyncStatus('loading');
    setSyncError(null);

    const loadUserData = async () => {
      const [
        accountRows,
        categoryRows,
        transactionRows,
        goalRows,
        paymentRows,
        purchaseRows,
        settingsResult,
      ] = await Promise.all([
        fetchUserRows('accounts', userId),
        fetchUserRows('categories', userId),
        fetchUserRows('transactions', userId),
        fetchUserRows('goals', userId),
        fetchUserRows('payment_plans', userId),
        fetchUserRows('purchases', userId),
        supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
      ]);
      if (settingsResult.error) throw settingsResult.error;
      if (!active) return;

      const remoteAccountsFromDatabase = accountRows.map(mapAccountRow);
      const remoteAccounts = remoteAccountsFromDatabase.filter(account => !isCategoryKeyName(account.name));
      const remoteCategories = categoryRows.map(mapCategoryRow);
      const remoteTransactionsFromDatabase = transactionRows.map(mapTransactionRow);
      const remoteTransactions = remoteTransactionsFromDatabase
        .filter(transaction => !isExplicitlyRemovedTransaction(transaction));
      const remoteGoalsFromDatabase = goalRows.map(mapGoalRow);
      const remoteGoals = remoteGoalsFromDatabase.filter(goal => !isCategoryKeyName(goal.name));
      const remotePaymentsFromDatabase = paymentRows.map(mapPaymentRow);
      const remotePayments = remotePaymentsFromDatabase.filter(payment => !isCategoryKeyPayment(payment));
      const remotePurchasesFromDatabase = purchaseRows.map(mapPurchaseRow);
      const remotePurchases = remotePurchasesFromDatabase.filter(purchase => !isCategoryKeyName(purchase.name));
      const remoteSettingsRow = settingsResult.data as DatabaseRow | null;
      const remoteSettings = remoteSettingsRow ? mapUserSettingsRow(remoteSettingsRow) : null;
      const remoteSalary = remoteSettingsRow ? asNumber(remoteSettingsRow.monthly_salary) : null;
      const localOwner = localStorage.getItem(FINANCE_DATA_SYNC_USER_KEY);
      const canUseLocalData = !localOwner || localOwner === userId;
      const localData = financeDataRef.current;
      const { accounts: localAccounts, idMap: localAccountIdMap } = canUseLocalData
        ? normalizeLegacyAccountIds(
          localData.accounts.filter(account => !isCategoryKeyName(account.name)),
          remoteAccounts,
        )
        : { accounts: [], idMap: new Map<string, string>() };
      const mapLocalAccountId = (id: string | undefined) => id
        ? (localAccountIdMap.get(String(id)) ?? id)
        : id;
      const localTransactions = canUseLocalData
        ? normalizeLocalRowIds(localData.transactions
          .filter(transaction => !isExplicitlyRemovedTransaction(transaction))
          .map(transaction => ({
            ...transaction,
            accountId: mapLocalAccountId(transaction.accountId) ?? transaction.accountId,
          })))
        : [];
      const localCategories = canUseLocalData ? localData.categories : defaultCategories;
      const localGoals = canUseLocalData
        ? normalizeLocalRowIds(localData.goals
          .filter(goal => !isCategoryKeyName(goal.name))
          .map(goal => ({
          ...goal,
          linkedAccountId: mapLocalAccountId(goal.linkedAccountId),
          })))
        : [];
      const localPayments = canUseLocalData
        ? normalizeLocalRowIds(localData.payments
          .filter(payment => !isCategoryKeyPayment(payment))
          .map(payment => ({ ...payment, accountId: mapLocalAccountId(payment.accountId) })))
        : [];
      const localPurchases = canUseLocalData
        ? normalizeLocalRowIds(localData.purchases.filter(purchase => !isCategoryKeyName(purchase.name)))
        : [];
      const resolvedAccounts = mergeRemoteById(localAccounts, remoteAccounts);
      const resolvedTransactions = mergeRemoteById(localTransactions, remoteTransactions);
      const resolvedCategories = mergeRemoteById(localCategories, remoteCategories);
      const resolvedGoals = mergeRemoteById(localGoals, remoteGoals).map(migrateGoal);
      const resolvedPayments = mergeRemoteById(localPayments, remotePayments);
      const resolvedPurchases = mergeRemoteById(localPurchases, remotePurchases);
      const resolvedSettings = remoteSettings || (canUseLocalData ? localData.userSettings : {
        currency: 'RUB' as CurrencyCode,
        language: 'ru' as const,
        customBankOrder: [],
        uiPreferences: {},
      });
      const resolvedSalary = remoteSalary ?? (canUseLocalData ? localData.salary : 0);

      lastSyncedSignaturesRef.current = {
        accounts: JSON.stringify(remoteAccountsFromDatabase),
        categories: JSON.stringify(remoteCategories),
        transactions: JSON.stringify(remoteTransactionsFromDatabase),
        goals: JSON.stringify(remoteGoalsFromDatabase),
        payments: JSON.stringify(remotePaymentsFromDatabase),
        purchases: JSON.stringify(remotePurchasesFromDatabase),
        settings: remoteSettingsRow ? JSON.stringify({ settings: remoteSettings, salary: remoteSalary }) : null,
      };
      lastSyncedIdsRef.current = {
        accounts: remoteAccountsFromDatabase.map(item => item.id),
        categories: remoteCategories.map(item => item.id),
        transactions: remoteTransactionsFromDatabase.map(item => item.id),
        goals: remoteGoalsFromDatabase.map(item => item.id),
        payments: remotePaymentsFromDatabase.map(item => item.id),
        purchases: remotePurchasesFromDatabase.map(item => item.id),
      };
      localStorage.setItem(FINANCE_DATA_SYNC_USER_KEY, userId);
      setAccounts(resolvedAccounts);
      setTransactions(resolvedTransactions);
      setCategories(resolvedCategories);
      setGoals(resolvedGoals);
      setPayments(resolvedPayments);
      setPurchases(resolvedPurchases);
      setUserSettings(resolvedSettings);
      setSalary(resolvedSalary);
      setSyncReady(true);
      setSyncStatus('synced');
    };

    loadUserData().catch(error => {
      if (!active) return;
      setSyncStatus('error');
      setSyncError(formatSyncError(error));
    });

    return () => {
      active = false;
    };
  }, [userId, syncRetry]);

  useEffect(() => {
    if (!userId || !supabase || !syncReady) return;

    const signatures = {
      accounts: JSON.stringify(accounts),
      categories: JSON.stringify(categories),
      transactions: JSON.stringify(transactions),
      goals: JSON.stringify(goals),
      payments: JSON.stringify(payments),
      purchases: JSON.stringify(purchases),
      settings: JSON.stringify({ settings: userSettings, salary }),
    };
    const changed = Object.keys(signatures).filter(key =>
      signatures[key as keyof typeof signatures] !== lastSyncedSignaturesRef.current[key]
    );
    if (changed.length === 0) return;

    let active = true;
    const timeoutId = window.setTimeout(async () => {
      setSyncStatus('saving');
      setSyncError(null);

      try {
        const currentIds = {
          accounts: accounts.map(item => item.id),
          categories: categories.map(item => item.id),
          transactions: transactions.map(item => item.id),
          goals: goals.map(item => item.id),
          payments: payments.map(item => item.id),
          purchases: purchases.map(item => item.id),
        };
        const changedSet = new Set(changed);

        const upsertRows = async (tableName: string, rows: DatabaseRow[], onConflict = 'id') => {
          if (rows.length === 0) return;
          const { error } = await supabase
            .from(tableName)
            .upsert(rows, { onConflict });
          if (error) throw error;
        };
        const deleteMissingRows = async (tableName: string, key: string, ids: string[]) => {
          const removedIds = (lastSyncedIdsRef.current[key] || []).filter(id => !ids.includes(id));
          if (removedIds.length === 0) return;
          const { error } = await supabase
            .from(tableName)
            .delete()
            .eq('user_id', userId)
            .in('id', removedIds);
          if (error) throw error;
        };

        if (changedSet.has('categories')) {
          await upsertRows('categories', categories.map(item => mapCategoryToRow(item, userId)), 'user_id,id');
        }
        if (changedSet.has('accounts')) {
          await upsertRows('accounts', accounts.map(item => mapAccountToRow(item, userId)));
        }
        if (changedSet.has('transactions')) {
          await upsertRows('transactions', transactions.map(item => mapTransactionToRow(item, userId)));
        }
        if (changedSet.has('goals')) {
          await upsertRows('goals', goals.map(item => mapGoalToRow(item, userId)));
        }
        if (changedSet.has('payments')) {
          await upsertRows('payment_plans', payments.map(item => mapPaymentToRow(item, userId)));
        }
        if (changedSet.has('purchases')) {
          await upsertRows('purchases', purchases.map(item => mapPurchaseToRow(item, userId)));
        }
        if (changedSet.has('settings')) {
          await upsertRows('user_settings', [mapUserSettingsToRow(userSettings, salary, userId)], 'user_id');
        }

        // Remove dependents before accounts/categories because the database enforces foreign keys.
        if (changedSet.has('transactions')) await deleteMissingRows('transactions', 'transactions', currentIds.transactions);
        if (changedSet.has('goals')) await deleteMissingRows('goals', 'goals', currentIds.goals);
        if (changedSet.has('payments')) await deleteMissingRows('payment_plans', 'payments', currentIds.payments);
        if (changedSet.has('purchases')) await deleteMissingRows('purchases', 'purchases', currentIds.purchases);
        if (changedSet.has('categories')) await deleteMissingRows('categories', 'categories', currentIds.categories);
        if (changedSet.has('accounts')) await deleteMissingRows('accounts', 'accounts', currentIds.accounts);
        if (!active) return;

        changed.forEach(key => {
          lastSyncedSignaturesRef.current[key] = signatures[key as keyof typeof signatures];
          lastSyncedIdsRef.current[key] = currentIds[key as keyof typeof currentIds] || [];
        });
        localStorage.setItem(FINANCE_DATA_SYNC_USER_KEY, userId);
        setSyncStatus('synced');
      } catch (error) {
        if (!active) return;
        setSyncStatus('error');
        setSyncError(formatSyncError(error));
      }
    }, 2000);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [
    userId,
    syncReady,
    accounts,
    transactions,
    payments,
    goals,
    purchases,
    categories,
    salary,
    userSettings,
  ]);

  useEffect(() => {
    if (!userId || !supabase || !syncReady) return;

    let active = true;
    const channel = supabase.channel(`normalized-finance:${userId}`);

    const reportRealtimeError = (error: unknown) => {
      if (!active) return;
      setSyncStatus('error');
      setSyncError(formatSyncError(error));
    };

    const listenToTable = <T extends { id: string }>(
      tableName: string,
      mapRow: (row: DatabaseRow) => T,
      setItems: (value: T[] | ((previous: T[]) => T[])) => void,
    ) => {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: tableName, filter: `user_id=eq.${userId}` },
        payload => {
          if (!active) return;
          if (payload.eventType === 'DELETE') {
            fetchUserRows(tableName, userId)
              .then(rows => {
                if (active) setItems(rows.map(mapRow));
              })
              .catch(reportRealtimeError);
            return;
          }

          const row = payload.new as DatabaseRow;
          if (row.user_id !== userId) return;
          const item = mapRow(row);
          setItems(previous => {
            const existingIndex = previous.findIndex(existing => existing.id === item.id);
            return existingIndex < 0
              ? [...previous, item]
              : previous.map(existing => existing.id === item.id ? item : existing);
          });
        },
      );
    };

    listenToTable('accounts', mapAccountRow, setAccounts);
    listenToTable('categories', mapCategoryRow, setCategories);
    listenToTable('transactions', mapTransactionRow, setTransactions);
    listenToTable('goals', mapGoalRow, setGoals);
    listenToTable('payment_plans', mapPaymentRow, setPayments);
    listenToTable('purchases', mapPurchaseRow, setPurchases);

    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'user_settings', filter: `user_id=eq.${userId}` },
      payload => {
        if (!active) return;
        if (payload.eventType === 'DELETE') {
          supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle()
            .then(({ data, error }) => {
              if (error) {
                reportRealtimeError(error);
                return;
              }
              if (!active) return;
              if (!data) {
                setUserSettings({
                  currency: 'RUB',
                  language: 'ru',
                  customBankOrder: [],
                  uiPreferences: {},
                });
                setSalary(0);
                return;
              }
              const row = data as DatabaseRow;
              setUserSettings(mapUserSettingsRow(row));
              setSalary(asNumber(row.monthly_salary));
            }, reportRealtimeError);
          return;
        }

        const row = payload.new as DatabaseRow;
        if (row.user_id !== userId) return;
        setUserSettings(mapUserSettingsRow(row));
        setSalary(asNumber(row.monthly_salary));
      },
    );

    channel.subscribe(status => {
      if (active && (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')) {
        setSyncStatus('error');
        setSyncError('Realtime sync is unavailable. Check the Supabase publication and connection.');
      }
    });

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [userId, syncReady]);

  const addAccount = (account: Omit<Account, 'id'>) => {
    setAccounts([...accounts, { ...account, id: crypto.randomUUID() }]);
  };

  const editAccount = (id: string, updatedAccount: Omit<Account, 'id'>) => {
    setAccounts(accounts.map(a => a.id === id ? { ...a, ...updatedAccount } : a));
  };

  const removeAccount = (id: string) => {
    setAccounts(accounts.filter(a => a.id !== id));
    setTransactions(items => items.filter(transaction => transaction.accountId !== id));
    setGoals(items => items.map(goal => goal.linkedAccountId === id
      ? { ...goal, linkedAccountId: undefined, syncWithAccount: false }
      : goal));
    setPayments(items => items.map(payment => payment.accountId === id
      ? { ...payment, accountId: undefined }
      : payment));
  };

  const addPayment = (payment: Omit<Payment, 'id'>) => {
    setPayments([...payments, { ...payment, id: crypto.randomUUID() }]);
  };

  const editPayment = (id: string, updatedPayment: Omit<Payment, 'id'>) => {
    setPayments(payments.map(p => p.id === id ? { ...p, ...updatedPayment } : p));
  };

  const removePayment = (id: string) => {
    setPayments(payments.filter(p => p.id !== id));
  };

  const togglePaymentActive = (id: string) => {
    setPayments(payments.map(p => 
      p.id === id ? { ...p, isActive: !p.isActive } : p
    ));
  };

  const addGoal = (goal: Omit<Goal, 'id'>) => {
    setGoals([...goals, migrateGoal({ ...goal, id: crypto.randomUUID() })]);
  };

  const editGoal = (id: string, updatedGoal: Omit<Goal, 'id'>) => {
    setGoals(goals.map(g => g.id === id ? { ...g, ...updatedGoal } : g));
  };

  const removeGoal = (id: string) => {
    setGoals(goals.filter(g => g.id !== id));
  };

  const addPurchase = (purchase: Omit<Purchase, 'id'>) => {
    setPurchases([...purchases, { ...purchase, id: crypto.randomUUID() }]);
  };

  const editPurchase = (id: string, updatedPurchase: Omit<Purchase, 'id'>) => {
    setPurchases(purchases.map(p => p.id === id ? { ...p, ...updatedPurchase } : p));
  };

  const removePurchase = (id: string) => {
    setPurchases(purchases.filter(p => p.id !== id));
  };

  const addTransaction = (transaction: Omit<Transaction, 'id'>) => {
    setTransactions(items => [...items, { ...transaction, id: crypto.randomUUID() }]);
    if (!transaction.skipBalanceUpdate) {
      setAccounts(items => items.map(acc => {
        if (acc.id === transaction.accountId) {
          return { 
            ...acc, 
            balance: transaction.type === 'income' ? acc.balance + transaction.amount : acc.balance - transaction.amount 
          };
        }
        return acc;
      }));
    }
  };

  const editTransaction = (id: string, updatedTransaction: Omit<Transaction, 'id'>) => {
    const oldTx = transactions.find(t => t.id === id);
    setTransactions(transactions.map(t => t.id === id ? { ...updatedTransaction, id } : t));
    
    // Revert old effect and apply new effect on accounts
    setAccounts(accounts.map(acc => {
      let balance = acc.balance;
      if (oldTx && !oldTx.skipBalanceUpdate && oldTx.accountId === acc.id) {
        balance = oldTx.type === 'income' ? balance - oldTx.amount : balance + oldTx.amount;
      }
      if (!updatedTransaction.skipBalanceUpdate && updatedTransaction.accountId === acc.id) {
        balance = updatedTransaction.type === 'income' ? balance + updatedTransaction.amount : balance - updatedTransaction.amount;
      }
      return balance !== acc.balance ? { ...acc, balance } : acc;
    }));
  };

  const removeTransaction = (id: string) => {
    const transaction = transactions.find(t => t.id === id);
    if (transaction) {
      setTransactions(items => items.filter(t => t.id !== id));
      if (!transaction.skipBalanceUpdate) {
        setAccounts(items => items.map(acc => {
          if (acc.id === transaction.accountId) {
            return { 
              ...acc, 
              balance: transaction.type === 'income' ? acc.balance - transaction.amount : acc.balance + transaction.amount 
            };
          }
          return acc;
        }));
      }
    }
  };

  const addCategory = (category: Omit<Category, 'id'>) => {
    setCategories([...categories, { ...category, id: crypto.randomUUID() }]);
  };

  const importFinanceData = (payload: {
    accounts?: Account[];
    transactions?: Transaction[];
    payments?: Payment[];
    goals?: Goal[];
    purchases?: Purchase[];
    categories?: Category[];
    salary?: number;
    mode: 'merge' | 'replace';
    skipBalanceUpdate?: boolean;
  }) => {
    const { mode, skipBalanceUpdate = false } = payload;
    let nextAccounts = [...accounts];
    let nextCategories = [...categories];
    let nextPayments = [...payments];
    let nextGoals = goals.filter(goal => !isCategoryKeyName(goal.name));
    let nextPurchases = [...purchases];
    let nextTransactions = [...transactions];

    const stats = {
      accounts: 0,
      transactions: 0,
      payments: 0,
      goals: 0,
      purchases: 0,
      categories: 0
    };

    // 1. Categories
    if (payload.categories && payload.categories.length > 0) {
      if (mode === 'replace') {
        nextCategories = payload.categories;
        stats.categories = payload.categories.length;
      } else {
        payload.categories.forEach(cat => {
          if (!nextCategories.some(c => c.id === cat.id || (c.name.toLowerCase() === cat.name.toLowerCase() && c.parentId === cat.parentId))) {
            nextCategories.push({ ...cat, id: cat.id || crypto.randomUUID() });
            stats.categories++;
          }
        });
      }
      setCategories(nextCategories);
    }

    // 2. Accounts
    if (payload.accounts && payload.accounts.length > 0) {
      if (mode === 'replace') {
        nextAccounts = payload.accounts;
        stats.accounts = payload.accounts.length;
      } else {
        payload.accounts.forEach(acc => {
          const existingIdx = nextAccounts.findIndex(a => 
            a.name.toLowerCase().trim() === acc.name.toLowerCase().trim() || a.id === acc.id
          );
          if (existingIdx >= 0) {
            nextAccounts[existingIdx] = { ...nextAccounts[existingIdx], ...acc, id: nextAccounts[existingIdx].id };
          } else {
            nextAccounts.push({ ...acc, id: acc.id || crypto.randomUUID() });
            stats.accounts++;
          }
        });
      }
      setAccounts(nextAccounts);
    }

    // 3. Payments
    if (payload.payments && payload.payments.length > 0) {
      if (mode === 'replace') {
        nextPayments = payload.payments;
        stats.payments = payload.payments.length;
      } else {
        payload.payments.forEach(p => {
          const existingIdx = nextPayments.findIndex(item => 
            item.name.toLowerCase().trim() === p.name.toLowerCase().trim() || item.id === p.id
          );
          if (existingIdx >= 0) {
            nextPayments[existingIdx] = { ...nextPayments[existingIdx], ...p, id: nextPayments[existingIdx].id };
          } else {
            nextPayments.push({ ...p, id: p.id || crypto.randomUUID() });
            stats.payments++;
          }
        });
      }
      setPayments(nextPayments);
    }

    // 4. Goals
    if (payload.goals && payload.goals.length > 0) {
      if (mode === 'replace') {
        nextGoals = payload.goals
          .filter(goal => !isCategoryKeyName(goal.name))
          .map(migrateGoal);
        stats.goals = payload.goals.length;
      } else {
        payload.goals.forEach(g => {
          const existingIdx = nextGoals.findIndex(item => 
            item.name.toLowerCase().trim() === g.name.toLowerCase().trim() || item.id === g.id
          );
          if (existingIdx >= 0) {
            nextGoals[existingIdx] = migrateGoal({ ...nextGoals[existingIdx], ...g, id: nextGoals[existingIdx].id });
          } else {
            nextGoals.push(migrateGoal({ ...g, id: g.id || crypto.randomUUID() }));
            stats.goals++;
          }
        });
      }
      setGoals(nextGoals);
    }

    // 5. Purchases
    if (payload.purchases && payload.purchases.length > 0) {
      if (mode === 'replace') {
        nextPurchases = payload.purchases;
        stats.purchases = payload.purchases.length;
      } else {
        payload.purchases.forEach(pr => {
          const existingIdx = nextPurchases.findIndex(item => 
            item.name.toLowerCase().trim() === pr.name.toLowerCase().trim() || item.id === pr.id
          );
          if (existingIdx >= 0) {
            nextPurchases[existingIdx] = { ...nextPurchases[existingIdx], ...pr, id: nextPurchases[existingIdx].id };
          } else {
            nextPurchases.push({ ...pr, id: pr.id || crypto.randomUUID() });
            stats.purchases++;
          }
        });
      }
      setPurchases(nextPurchases);
    }

    // 6. Salary
    if (payload.salary !== undefined && payload.salary > 0) {
      setSalary(payload.salary);
    }

    // 7. Transactions
    if (payload.transactions && payload.transactions.length > 0) {
      const txsToApply = payload.transactions
        .filter(transaction => !isExplicitlyRemovedTransaction(transaction))
        .map(t => ({
          ...t,
          id: t.id || crypto.randomUUID(),
          skipBalanceUpdate: skipBalanceUpdate || t.skipBalanceUpdate
        }));

      if (mode === 'replace') {
        nextTransactions = txsToApply;
        stats.transactions = txsToApply.length;
      } else {
        // In merge mode, prevent identical duplicate transactions
        txsToApply.forEach(tx => {
          const isDuplicate = nextTransactions.some(existing => 
            existing.date === tx.date &&
            Math.abs(existing.amount - tx.amount) < 0.001 &&
            existing.type === tx.type &&
            (existing.note || '').trim() === (tx.note || '').trim() &&
            existing.accountId === tx.accountId
          );
          if (!isDuplicate) {
            nextTransactions.push(tx);
            stats.transactions++;
          }
        });
      }
      setTransactions(nextTransactions);

      // If user wants balance updated and it's not replace mode with new accounts
      if (!skipBalanceUpdate && mode !== 'replace') {
        let updatedAccs = [...nextAccounts];
        txsToApply.forEach(tx => {
          if (!tx.skipBalanceUpdate && tx.accountId) {
            updatedAccs = updatedAccs.map(acc => {
              if (acc.id === tx.accountId) {
                return {
                  ...acc,
                  balance: tx.type === 'income' ? acc.balance + tx.amount : acc.balance - tx.amount
                };
              }
              return acc;
            });
          }
        });
        nextAccounts = updatedAccs;
        setAccounts(nextAccounts);
      }
    }

    if (payload.accounts && mode === 'replace') {
      const availableAccountIds = new Set(nextAccounts.map(account => account.id));
      nextTransactions = nextTransactions.filter(transaction => availableAccountIds.has(transaction.accountId));
      nextGoals = nextGoals.map(goal => goal.linkedAccountId && !availableAccountIds.has(goal.linkedAccountId)
        ? { ...goal, linkedAccountId: undefined, syncWithAccount: false }
        : goal);
      nextPayments = nextPayments.map(payment => payment.accountId && !availableAccountIds.has(payment.accountId)
        ? { ...payment, accountId: undefined }
        : payment);
      setTransactions(nextTransactions);
      setGoals(nextGoals);
      setPayments(nextPayments);
    }

    const { accounts: sanitizedAccounts, idMap: accountIdMap } = normalizeLegacyAccountIds(
      nextAccounts.filter(account => !isCategoryKeyName(account.name)),
      [],
    );
    const remapAccountId = (id: string | undefined) => id
      ? (accountIdMap.get(String(id)) ?? id)
      : id;
    nextAccounts = sanitizedAccounts;
    nextTransactions = normalizeLocalRowIds(nextTransactions.map(transaction => ({
      ...transaction,
      accountId: remapAccountId(transaction.accountId) ?? transaction.accountId,
    })));
    nextGoals = normalizeLocalRowIds(nextGoals
      .filter(goal => !isCategoryKeyName(goal.name))
      .map(goal => ({
      ...goal,
      linkedAccountId: remapAccountId(goal.linkedAccountId),
      })));
    nextPayments = normalizeLocalRowIds(nextPayments
      .filter(payment => !isCategoryKeyPayment(payment))
      .map(payment => ({ ...payment, accountId: remapAccountId(payment.accountId) })));
    nextPurchases = normalizeLocalRowIds(nextPurchases.filter(purchase => !isCategoryKeyName(purchase.name)));

    setAccounts(nextAccounts);
    setTransactions(nextTransactions);
    setGoals(nextGoals);
    setPayments(nextPayments);
    setPurchases(nextPurchases);

    return stats;
  };

  const resetFinanceData = (options?: {
    resetAccounts?: boolean;
    resetTransactions?: boolean;
    resetPayments?: boolean;
    resetGoals?: boolean;
    resetPurchases?: boolean;
    resetSalary?: boolean;
    resetCategories?: boolean;
  }) => {
    const opts = {
      resetAccounts: true,
      resetTransactions: true,
      resetPayments: true,
      resetGoals: true,
      resetPurchases: true,
      resetSalary: false,
      resetCategories: false,
      ...options
    };

    if (opts.resetAccounts) {
      const deletedAccountIds = new Set(accounts.map(account => account.id));
      setAccounts([]);
      setTransactions(items => opts.resetTransactions
        ? items
        : items.filter(transaction => !deletedAccountIds.has(transaction.accountId)));
      setGoals(items => opts.resetGoals
        ? items
        : items.map(goal => goal.linkedAccountId && deletedAccountIds.has(goal.linkedAccountId)
          ? { ...goal, linkedAccountId: undefined, syncWithAccount: false }
          : goal));
      setPayments(items => opts.resetPayments
        ? items
        : items.map(payment => payment.accountId && deletedAccountIds.has(payment.accountId)
          ? { ...payment, accountId: undefined }
          : payment));
      try { localStorage.removeItem('vibe_accounts'); } catch {}
    }
    if (opts.resetTransactions) {
      setTransactions([]);
      try { localStorage.removeItem('vibe_transactions'); } catch {}
    }
    if (opts.resetPayments) {
      setPayments([]);
      try { localStorage.removeItem('vibe_payments'); } catch {}
    }
    if (opts.resetGoals) {
      setGoals([]);
      try { localStorage.removeItem('vibe_goals'); } catch {}
    }
    if (opts.resetPurchases) {
      setPurchases([]);
      try { localStorage.removeItem('vibe_purchases'); } catch {}
    }
    if (opts.resetSalary) {
      setSalary(0);
      try { localStorage.removeItem('vibe_salary'); } catch {}
    }
    if (opts.resetCategories) {
      setCategories(defaultCategories);
      try { localStorage.removeItem('vibe_categories'); } catch {}
    }
  };

  return {
    salary, setSalary,
    userSettings, setUserSettings,
    accounts, setAccounts, addAccount, editAccount, removeAccount,
    payments, setPayments, addPayment, editPayment, removePayment, togglePaymentActive,
    goals, setGoals, addGoal, editGoal, removeGoal,
    purchases, setPurchases, addPurchase, editPurchase, removePurchase,
    transactions, setTransactions, addTransaction, editTransaction, removeTransaction,
    categories, setCategories, addCategory,
    importFinanceData,
    resetFinanceData,
    syncStatus,
    syncError,
    syncProblemTransactions: transactions.filter(transaction =>
      !isUuid(String(transaction.id)) || !isUuid(String(transaction.accountId))
    ),
    isForeignLocalData,
    retrySync: () => setSyncRetry(value => value + 1),
  };
}
