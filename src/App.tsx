import React, { useState, useMemo, FormEvent } from 'react';
import { useFinanceStore } from './hooks/useFinanceStore';
import { useSettingsStore } from './hooks/useSettingsStore';
import { useTranslation, TxKey } from './i18n';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Building2, Tag, ArrowUpCircle, ArrowDownCircle, Search, Trash2, Wallet, CalendarDays, TrendingUp, CheckCircle2, Circle, Calculator, PiggyBank, Pencil, Landmark, Banknote, Bitcoin, CreditCard, Briefcase, Percent, Handshake, Repeat, Target, Bell, Download, Upload, ShoppingBag, LayoutDashboard, X, ShieldCheck, Zap, ArrowUpRight, ArrowDownRight, Compass, SlidersHorizontal, Filter, ChevronDown, ChevronLeft, ChevronRight, Calendar, BarChart3, PieChart as PieChartIcon, Check, RefreshCw, ArrowUpDown, ArrowDownWideNarrow, ArrowUpNarrowWide, ArrowRight, Layers, Sparkles, Clock, LogOut, GripVertical, Info, Car, Home, Play, Wifi } from 'lucide-react';
import { Account, Category, Payment, PaymentCategory, PAYMENT_CATEGORIES, Goal, AccountType, CurrencyCode, Recurrence, Transaction, UserSettings } from './types';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid, AreaChart, Area } from 'recharts';
import { NewTransactionForm as TransactionForm, CategoryForm, BankSelectorModal, FULL_BANKS, IconMap, CATEGORY_COLORS, getCategoryMeta } from './TransactionForms';
import { ExportModal } from './ExportModal';
import { ImportModal } from './ImportModal';
import { ResetDataModal } from './ResetDataModal';
import { AuthScreen } from './components/AuthScreen';
import { useSupabaseAuth } from './hooks/useSupabaseAuth';
import { formatMoney } from './utils';
import { FinancialTrends, type OverviewPeriod } from './FinancialTrends';
import { tokens } from './designTokens';
import { Card, CardHeader, Badge, MetricNumber, Button } from './components/ui/SharedComponents';

export { formatMoney };

function Modal({ children, onClose, title }: { children: React.ReactNode, onClose: () => void, title?: string }) {
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 safe-area-overlay bg-black/60 backdrop-blur-sm" 
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        className="safe-area-dialog w-full max-w-lg bg-[#161b22] border border-[#30363d] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e: any) => e.stopPropagation()}
      >
        {title && (
          <div className="flex items-center justify-between p-4 border-b border-[#30363d]/50 bg-[#0d1117]/50">
            <h3 className="font-medium text-neutral-200">{title}</h3>
            <button onClick={onClose} className="p-1 text-neutral-500 hover:text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        )}
        <div className="overflow-y-auto p-4 sm:p-5">
          {children}
        </div>
      </motion.div>
    </motion.div>
  );
}

type SearchableFilterOption = {
  value: string;
  label: string;
  group?: string;
  searchText?: string;
  typeLabel?: string;
  typeStyle?: string;
  rowStyle?: string;
};

function getProductTypeMeta(accType: AccountType | undefined, lang: string) {
  switch (accType) {
    case 'savings':
      return {
        label: lang === 'ru' ? 'Накопительный' : 'Savings',
        style: 'bg-teal-500/10 text-teal-300 border-teal-500/30',
        rowStyle: 'bg-teal-500/10 hover:bg-teal-500/15 border-teal-500/25'
      };
    case 'deposit':
      return {
        label: lang === 'ru' ? 'Вклад' : 'Deposit',
        style: 'bg-green-500/10 text-green-300 border-green-500/30',
        rowStyle: 'bg-green-500/10 hover:bg-green-500/15 border-green-500/25'
      };
    case 'cash':
      return {
        label: lang === 'ru' ? 'Наличные' : 'Cash',
        style: 'bg-gray-500/10 text-gray-300 border-gray-500/30',
        rowStyle: 'bg-gray-500/10 hover:bg-gray-500/15 border-gray-500/25'
      };
    case 'credit':
      return {
        label: lang === 'ru' ? 'Карта (кредит)' : 'Credit Card',
        style: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
        rowStyle: 'bg-amber-500/10 hover:bg-amber-500/15 border-amber-500/25'
      };
    case 'debt':
      return {
        label: lang === 'ru' ? 'Кредит' : 'Loan',
        style: 'bg-red-500/10 text-red-300 border-red-500/30',
        rowStyle: 'bg-red-500/10 hover:bg-red-500/15 border-red-500/25'
      };
    case 'crypto':
      return {
        label: lang === 'ru' ? 'Крипто' : 'Crypto',
        style: 'bg-purple-500/10 text-purple-300 border-purple-500/30',
        rowStyle: 'bg-purple-500/10 hover:bg-purple-500/15 border-purple-500/25'
      };
    case 'checking':
    default:
      return {
        label: lang === 'ru' ? 'Карта' : 'Card',
        style: 'bg-blue-500/10 text-blue-300 border-blue-500/30',
        rowStyle: 'bg-blue-500/10 hover:bg-blue-500/15 border-blue-500/25'
      };
  }
}

function SearchableFilter({
  id,
  value,
  options,
  allLabel,
  searchPlaceholder,
  emptyLabel,
  onChange
}: {
  id: string;
  value: string;
  options: SearchableFilterOption[];
  allLabel: string;
  searchPlaceholder: string;
  emptyLabel: string;
  onChange: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const selectedOption = options.find(option => option.value === value);
  const selectedLabel = value === 'all' ? allLabel : selectedOption?.label ?? allLabel;
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredOptions = options.filter(option =>
    `${option.label} ${option.group ?? ''} ${option.searchText ?? ''}`
      .toLocaleLowerCase()
      .includes(normalizedQuery)
  );

  React.useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    searchRef.current?.focus();

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const selectOption = (nextValue: string) => {
    onChange(nextValue);
    setQuery('');
    setIsOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${id}-options` : undefined}
        title={selectedLabel}
        onClick={() => setIsOpen(open => !open)}
        className="w-full min-w-0 flex items-center justify-between gap-2 bg-[#161b22] border border-[#30363d] rounded-lg px-2.5 py-1.5 text-xs text-white text-left outline-none focus:border-emerald-500"
      >
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 truncate">{selectedLabel}</span>
            {selectedOption?.typeLabel && (
              <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] leading-none ${selectedOption.typeStyle}`}>
                {selectedOption.typeLabel}
              </span>
            )}
          </span>
          {selectedOption?.typeLabel && selectedOption.group && (
            <span className="mt-0.5 block truncate text-[10px] text-neutral-500">{selectedOption.group}</span>
          )}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 text-neutral-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="mt-1 rounded-lg border border-[#30363d] bg-[#161b22] shadow-xl overflow-hidden">
          <div className="relative border-b border-[#30363d]">
            <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              ref={searchRef}
              type="search"
              aria-label={searchPlaceholder}
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent pl-8 pr-3 py-2 text-xs text-white placeholder:text-neutral-500 outline-none"
            />
          </div>
          <div id={`${id}-options`} role="listbox" aria-label={allLabel} className="max-h-52 overflow-y-auto p-1 compact-scrollbar">
            <button
              type="button"
              role="option"
              aria-selected={value === 'all'}
              onClick={() => selectOption('all')}
              className={`w-full px-2 py-1.5 rounded-md text-xs text-left transition-colors ${value === 'all' ? 'bg-emerald-500/15 text-emerald-300' : 'text-neutral-300 hover:bg-[#21262d]'}`}
            >
              {allLabel}
            </button>
            {filteredOptions.map((option, index) => (
              <React.Fragment key={option.value}>
                {option.group && (index === 0 || filteredOptions[index - 1].group !== option.group) && (
                  <div role="presentation" className="px-2 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
                    {option.group}
                  </div>
                )}
                <button
                  type="button"
                  role="option"
                  aria-selected={value === option.value}
                  onClick={() => selectOption(option.value)}
                  className={`w-full min-w-0 flex items-center justify-between gap-2 border px-2 py-1.5 rounded-md text-xs text-left transition-colors ${option.rowStyle
                    ? `${option.rowStyle} ${value === option.value ? 'ring-1 ring-emerald-400/60' : ''}`
                    : value === option.value ? 'border-transparent bg-emerald-500/15 text-emerald-300' : 'border-transparent text-neutral-300 hover:bg-[#21262d]'}`}
                >
                  <span className="min-w-0 truncate">{option.label}</span>
                  {option.typeLabel && (
                    <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] leading-none ${option.typeStyle}`}>
                      {option.typeLabel}
                    </span>
                  )}
                </button>
              </React.Fragment>
            ))}
          </div>
          {filteredOptions.length === 0 && (
            <p role="status" className="px-2 py-3 text-xs text-neutral-500 text-center">{emptyLabel}</p>
          )}
        </div>
      )}
    </div>
  );
}

function TransactionManager({ transactions, categories, accounts, onAdd, onEdit, onRemove, onAddCategory, onAddPayment, onOpenReset, t, currency, lang }: any) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [newTransactionType, setNewTransactionType] = useState<'income' | 'expense' | 'transfer'>('expense');
  const [editorInstance, setEditorInstance] = useState(0);
  
  // Filtering & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [periodFilter, setPeriodFilter] = useState<'all' | 'today' | 'yesterday' | 'week' | 'this_month' | 'last_month' | 'this_year' | 'custom'>('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [minAmount, setMinAmount] = useState<string>('');
  const [maxAmount, setMaxAmount] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);

  // Sorting state: 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc' | 'category_asc'
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc' | 'category_asc'>('date_desc');

  const startAdding = (initialType?: 'income' | 'expense' | 'transfer') => {
    if (accounts.length === 0) {
      alert(lang === 'ru' ? 'Сначала добавьте хотя бы один счет' : 'Please add an account first');
      return;
    }
    const defaultType = initialType || (typeFilter === 'income' ? 'income' : 'expense');
    setEditingTransaction(null);
    setNewTransactionType(defaultType);
    setEditorInstance(instance => instance + 1);
    setEditingId('new');
  };

  const cancel = () => {
    setEditingId(null);
  };

  // Date filtering helpers
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  // Start of current week (Monday)
  const startOfWeek = new Date(now);
  const day = startOfWeek.getDay();
  const diffToMon = (day === 0 ? -6 : 1) - day;
  startOfWeek.setDate(startOfWeek.getDate() + diffToMon);
  startOfWeek.setHours(0, 0, 0, 0);

  // Apply all filters
  const filteredTransactions = transactions.filter((tx: any) => {
    // Type filter
    if (typeFilter !== 'all' && (tx.isTransfer || tx.type !== typeFilter)) return false;

    // Category filter (Matches either specific subcategory OR parent category and its children)
    if (categoryFilter !== 'all') {
      const isMatch = tx.categoryId === categoryFilter || categories.some((c: any) => c.id === tx.categoryId && c.parentId === categoryFilter);
      if (!isMatch) return false;
    }

    // Account filter
    if (accountFilter !== 'all' && tx.accountId !== accountFilter) return false;

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const meta = getCategoryMeta(categories, tx.categoryId, t);
      const catName = meta.name.toLowerCase();
      const parentName = meta.parentName.toLowerCase();
      const acc = accounts.find((a: any) => a.id === tx.accountId);
      const accName = acc ? acc.name.toLowerCase() : '';
      const noteMatch = (tx.note || '').toLowerCase().includes(q);
      const amountMatch = tx.amount.toString().includes(q);
      if (!catName.includes(q) && !parentName.includes(q) && !accName.includes(q) && !noteMatch && !amountMatch) {
        return false;
      }
    }

    // Period filter
    const txDate = new Date(tx.date + 'T00:00:00');
    const txDateStr = tx.date;

    if (periodFilter === 'today') {
      return txDateStr === todayStr;
    } else if (periodFilter === 'yesterday') {
      return txDateStr === yesterdayStr;
    } else if (periodFilter === 'week') {
      return txDate >= startOfWeek;
    } else if (periodFilter === 'this_month') {
      return txDate.getFullYear() === currentYear && txDate.getMonth() === currentMonth;
    } else if (periodFilter === 'last_month') {
      const lastMonthDate = new Date(currentYear, currentMonth - 1, 1);
      const lastMonthYear = lastMonthDate.getFullYear();
      const lastMonthNum = lastMonthDate.getMonth();
      return txDate.getFullYear() === lastMonthYear && txDate.getMonth() === lastMonthNum;
    } else if (periodFilter === 'this_year') {
      return txDate.getFullYear() === currentYear;
    } else if (periodFilter === 'custom') {
      if (customStartDate && txDateStr < customStartDate) return false;
      if (customEndDate && txDateStr > customEndDate) return false;
      return true;
    }

    // Amount range filter
    if (minAmount.trim() !== '') {
      const min = parseFloat(minAmount);
      if (!isNaN(min) && tx.amount < min) return false;
    }
    if (maxAmount.trim() !== '') {
      const max = parseFloat(maxAmount);
      if (!isNaN(max) && tx.amount > max) return false;
    }

    return true;
  });

  // Sorting logic based on selected sortBy criteria
  const sortedTransactions = [...filteredTransactions].sort((a: any, b: any) => {
    if (sortBy === 'amount_desc') {
      // Highest amount first (largest expenses / incomes at top)
      const diff = (b.amount || 0) - (a.amount || 0);
      if (diff !== 0) return diff;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    }
    if (sortBy === 'amount_asc') {
      // Lowest amount first (smallest expenses / incomes at top)
      const diff = (a.amount || 0) - (b.amount || 0);
      if (diff !== 0) return diff;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    }
    if (sortBy === 'date_asc') {
      // Oldest date first
      const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
      if (diff !== 0) return diff;
      return (b.amount || 0) - (a.amount || 0);
    }
    if (sortBy === 'category_asc') {
      // Alphabetical by category name
      const metaA = getCategoryMeta(categories, a.categoryId, t).name || '';
      const metaB = getCategoryMeta(categories, b.categoryId, t).name || '';
      const cmp = metaA.localeCompare(metaB);
      if (cmp !== 0) return cmp;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    }
    // Default: 'date_desc' (newest transactions first)
    const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (diff !== 0) return diff;
    return (b.amount || 0) - (a.amount || 0);
  });

  // Aggregate stats for filtered list
  const totalFilteredIncome = filteredTransactions
    .filter((tx: any) => tx.type === 'income' && !tx.isTransfer)
    .reduce((sum: number, tx: any) => sum + tx.amount, 0);

  const totalFilteredExpense = filteredTransactions
    .filter((tx: any) => tx.type === 'expense' && !tx.isTransfer)
    .reduce((sum: number, tx: any) => sum + tx.amount, 0);

  const filteredNet = totalFilteredIncome - totalFilteredExpense;

  const accountFilterOptions: SearchableFilterOption[] = useMemo(() => {
    const groups = new Map<string, { label: string; order: number; options: SearchableFilterOption[] }>();

    accounts.forEach((account: any) => {
      const bankValue = typeof account.bank === 'string' ? account.bank.trim().toLocaleLowerCase() : '';
      const bankInfo = FULL_BANKS.find(bank =>
        bank.id !== 'none' && (bank.id === bankValue || bank.name.toLocaleLowerCase() === bankValue)
      );
      const groupId = bankInfo?.id ?? (account.type === 'cash' || bankValue === 'cash' ? 'cash' : 'other');
      const groupLabel = bankInfo?.name ?? (
        groupId === 'cash'
          ? (lang === 'ru' ? 'Наличные' : 'Cash')
          : (lang === 'ru' ? 'Другие счета' : 'Other accounts')
      );
      const order = bankInfo
        ? FULL_BANKS.findIndex(bank => bank.id === bankInfo.id)
        : groupId === 'cash' ? FULL_BANKS.length : FULL_BANKS.length + 1;
      const typeMeta = getProductTypeMeta(account.type, lang);
      const options = groups.get(groupId)?.options ?? [];

      options.push({
        value: account.id,
        label: account.name,
        group: groupLabel,
        searchText: [account.name, bankValue, bankInfo?.name, typeMeta.label].filter(Boolean).join(' '),
        typeLabel: typeMeta.label,
        typeStyle: typeMeta.style,
        rowStyle: typeMeta.rowStyle
      });

      groups.set(groupId, { label: groupLabel, order, options });
    });

    return Array.from(groups.values())
      .sort((a, b) => a.order - b.order)
      .flatMap(group => group.options);
  }, [accounts, lang]);

  const getAccountFilterLabel = (account: any) =>
    (() => {
      const option = accountFilterOptions.find(item => item.value === account.id);
      if (!option) return account.name;
      return [option.label, option.group, option.typeLabel].filter(Boolean).join(' · ');
    })();

  const categoryFilterOptions: SearchableFilterOption[] = useMemo(() => [
    ...categories
      .filter((category: any) => category.type === 'income')
      .map((category: any) => ({
        value: category.id,
        label: t(category.name),
        group: lang === 'ru' ? 'Доходы' : 'Income'
      })),
    ...categories
      .filter((category: any) => category.type === 'expense' && !category.parentId)
      .flatMap((parent: any) => {
        const parentLabel = t(parent.name);
        const children = categories.filter((category: any) => category.parentId === parent.id);
        return [
          {
            value: parent.id,
            label: `📁 ${parentLabel} (${lang === 'ru' ? 'вся группа' : 'all group'})`,
            group: lang === 'ru' ? 'Расходы' : 'Expenses',
            searchText: parentLabel
          },
          ...children.map((child: any) => ({
            value: child.id,
            label: `↳ ${t(child.name)}`,
            group: lang === 'ru' ? 'Расходы' : 'Expenses',
            searchText: `${parentLabel} ${t(child.name)}`
          }))
        ];
      })
  ], [categories, lang, t]);

  // Active filters list for chips and badge
  const activeFiltersList = useMemo(() => {
    const list: { id: string; label: string; onRemove: () => void }[] = [];
    if (typeFilter !== 'all') {
      list.push({
        id: 'type',
        label: typeFilter === 'income' ? (t('income') || (lang === 'ru' ? 'Доходы' : 'Income')) : (t('expenses') || (lang === 'ru' ? 'Расходы' : 'Expenses')),
        onRemove: () => setTypeFilter('all')
      });
    }
    if (categoryFilter !== 'all') {
      const cat = categories.find((c: any) => c.id === categoryFilter);
      list.push({
        id: 'category',
        label: `${lang === 'ru' ? 'Категория' : 'Category'}: ${cat ? t(cat.name) : (lang === 'ru' ? 'Категория' : 'Category')}`,
        onRemove: () => setCategoryFilter('all')
      });
    }
    if (accountFilter !== 'all') {
      const acc = accounts.find((a: any) => a.id === accountFilter);
      list.push({
        id: 'account',
        label: `${lang === 'ru' ? 'Счёт' : 'Account'}: ${acc ? getAccountFilterLabel(acc) : (lang === 'ru' ? 'Счёт' : 'Account')}`,
        onRemove: () => setAccountFilter('all')
      });
    }
    if (minAmount.trim() !== '' || maxAmount.trim() !== '') {
      let amountLabel = '';
      if (minAmount.trim() !== '' && maxAmount.trim() !== '') {
        amountLabel = `${minAmount} — ${maxAmount} ${currency}`;
      } else if (minAmount.trim() !== '') {
        amountLabel = `≥ ${minAmount} ${currency}`;
      } else {
        amountLabel = `≤ ${maxAmount} ${currency}`;
      }
      list.push({
        id: 'amount',
        label: amountLabel,
        onRemove: () => { setMinAmount(''); setMaxAmount(''); }
      });
    }
    if (periodFilter !== 'all') {
      const periodLabels: Record<string, string> = {
        today: lang === 'ru' ? 'Сегодня' : 'Today',
        yesterday: lang === 'ru' ? 'Вчера' : 'Yesterday',
        week: lang === 'ru' ? 'Эта неделя' : 'This Week',
        this_month: lang === 'ru' ? 'Этот месяц' : 'This Month',
        last_month: lang === 'ru' ? 'Прошлый месяц' : 'Last Month',
        this_year: lang === 'ru' ? 'Этот год' : 'This Year',
        custom: lang === 'ru' ? 'Период' : 'Custom period'
      };
      list.push({
        id: 'period',
        label: periodLabels[periodFilter] || periodFilter,
        onRemove: () => { setPeriodFilter('all'); setCustomStartDate(''); setCustomEndDate(''); }
      });
    }
    if (searchQuery.trim() !== '') {
      list.push({
        id: 'search',
        label: `"${searchQuery.trim()}"`,
        onRemove: () => setSearchQuery('')
      });
    }
    return list;
  }, [typeFilter, categoryFilter, accountFilter, minAmount, maxAmount, periodFilter, searchQuery, categories, accounts, accountFilterOptions, lang, currency, t]);

  const hasActiveFilters = activeFiltersList.length > 0;

  const resetFilters = () => {
    setTypeFilter('all');
    setCategoryFilter('all');
    setAccountFilter('all');
    setPeriodFilter('all');
    setCustomStartDate('');
    setCustomEndDate('');
    setSearchQuery('');
    setMinAmount('');
    setMaxAmount('');
  };

  // Group sorted transactions by day with localized headers & totals
  const groupedTransactions = useMemo(() => {
    const groups: { dateKey: string; dateTitle: string; transactions: any[]; totalIncome: number; totalExpense: number }[] = [];
    const map: Record<string, { dateKey: string; dateTitle: string; transactions: any[]; totalIncome: number; totalExpense: number }> = {};

    sortedTransactions.forEach(tx => {
      const dateKey = tx.date;
      if (!map[dateKey]) {
        const d = new Date(dateKey + 'T00:00:00');
        let title = '';
        if (dateKey === todayStr) {
          title = lang === 'ru' ? 'Сегодня' : 'Today';
        } else if (dateKey === yesterdayStr) {
          title = lang === 'ru' ? 'Вчера' : 'Yesterday';
        } else {
          if (lang === 'ru') {
            title = d.toLocaleDateString('ru-RU', { 
              day: 'numeric', 
              month: 'long', 
              year: d.getFullYear() !== currentYear ? 'numeric' : undefined 
            });
          } else {
            title = d.toLocaleDateString('en-US', { 
              day: 'numeric', 
              month: 'short', 
              year: d.getFullYear() !== currentYear ? 'numeric' : undefined 
            });
          }
        }

        map[dateKey] = {
          dateKey,
          dateTitle: title,
          transactions: [],
          totalIncome: 0,
          totalExpense: 0
        };
        groups.push(map[dateKey]);
      }

      map[dateKey].transactions.push(tx);
      if (!tx.isTransfer) {
        if (tx.type === 'income') {
          map[dateKey].totalIncome += tx.amount;
        } else {
          map[dateKey].totalExpense += tx.amount;
        }
      }
    });

    return groups;
  }, [sortedTransactions, todayStr, yesterdayStr, lang, currentYear]);

  return (
    <section className="flex flex-col bg-[#161b22] border border-[#30363d] rounded-2xl p-3 sm:p-5 gap-4 shrink-0 shadow-lg">
      {/* Header & Quick Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[#30363d]/50">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-[#0d1117] rounded-xl text-emerald-400 border border-[#30363d]">
            <Repeat className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">{t('transactions_title') || (lang === 'ru' ? 'Операции' : 'Transactions')}</h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              {lang === 'ru' ? 'Удобная фильтрация по периодам, категориям, счетам и типам' : 'Filter by period, category, account and type'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {transactions.length > 0 && onOpenReset && (
            <button 
              onClick={onOpenReset}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl text-xs font-medium border border-[#30363d] bg-[#0d1117] text-neutral-400 hover:text-neutral-200 hover:border-neutral-500 flex items-center gap-1.5 transition-all"
              title={lang === 'ru' ? 'Сброс счетов и операций' : 'Reset accounts and transactions'}
            >
              <Trash2 className="w-3.5 h-3.5 text-neutral-500" />
              <span className="hidden sm:inline text-[11px]">{lang === 'ru' ? 'Сброс' : 'Reset'}</span>
            </button>
          )}
          <button 
            onClick={() => setShowFilters(!showFilters)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-all ${showFilters || hasActiveFilters ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 shadow-sm' : 'bg-[#0d1117] border-[#30363d] text-neutral-300 hover:text-white'}`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{lang === 'ru' ? 'Фильтры' : 'Filters'}</span>
            {activeFiltersList.length > 0 && (
              <span className="w-4 h-4 rounded-full bg-emerald-500 text-black text-[10px] font-bold flex items-center justify-center shrink-0">
                {activeFiltersList.length}
              </span>
            )}
          </button>
          
          <button 
            onClick={() => startAdding()}
            className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" /> {t('add_transaction') || (lang === 'ru' ? 'Добавить операцию' : 'Add Transaction')}
          </button>
        </div>
      </div>

      {/* Summary KPI Strip: Compact 3 cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5">
        <div className="px-3 py-2 bg-[#0d1117] border border-[#30363d]/70 rounded-xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="p-1 rounded-md bg-emerald-500/10 text-emerald-400 shrink-0">
              <ArrowUpRight className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs text-neutral-400 truncate">{t('total_inflow') || (lang === 'ru' ? 'Доходы' : 'Income')}</span>
          </div>
          <span className="text-sm sm:text-base font-bold text-emerald-400 font-mono tracking-tight tabular-nums shrink-0">
            +{formatMoney(totalFilteredIncome, currency, lang)}
          </span>
        </div>

        <div className="px-3 py-2 bg-[#0d1117] border border-[#30363d]/70 rounded-xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="p-1 rounded-md bg-rose-500/10 text-rose-400 shrink-0">
              <ArrowDownRight className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs text-neutral-400 truncate">{t('total_outflow') || (lang === 'ru' ? 'Расходы' : 'Expense')}</span>
          </div>
          <span className="text-sm sm:text-base font-bold text-neutral-100 font-mono tracking-tight tabular-nums shrink-0">
            -{formatMoney(totalFilteredExpense, currency, lang)}
          </span>
        </div>

        <div className="px-3 py-2 bg-[#0d1117] border border-[#30363d]/70 rounded-xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="p-1 rounded-md bg-blue-500/10 text-blue-400 shrink-0">
              <Wallet className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs text-neutral-400 truncate">{t('net_period_flow') || (lang === 'ru' ? 'Сальдо' : 'Net Flow')}</span>
          </div>
          <span className={`text-sm sm:text-base font-bold font-mono tracking-tight tabular-nums shrink-0 ${filteredNet >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
            {filteredNet >= 0 ? '+' : ''}{formatMoney(filteredNet, currency, lang)}
          </span>
        </div>
      </div>

      {/* Main Interactive Filter Bar */}
      <div className="flex flex-col gap-2.5">
        {/* Search and Quick Type Pills */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input 
              type="text" 
              placeholder={t('filter_search_placeholder') || (lang === 'ru' ? 'Поиск по комментарию, категории, счету, сумме...' : 'Search by note, category, account or amount...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm text-white placeholder:text-neutral-500 outline-none focus:border-emerald-500 transition-colors"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Type Selector */}
          <div className="flex items-center p-1 bg-[#0d1117] border border-[#30363d] rounded-xl shrink-0">
            <button 
              onClick={() => setTypeFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${typeFilter === 'all' ? 'bg-[#161b22] text-white border border-[#30363d]' : 'text-neutral-400 hover:text-white'}`}
            >
              {t('filter_all') || (lang === 'ru' ? 'Все' : 'All')}
            </button>
            <button 
              onClick={() => setTypeFilter('income')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1 ${typeFilter === 'income' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'text-neutral-400 hover:text-emerald-300'}`}
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
              <span>{t('income') || (lang === 'ru' ? 'Доходы' : 'Income')}</span>
            </button>
            <button 
              onClick={() => setTypeFilter('expense')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1 ${typeFilter === 'expense' ? 'bg-red-500/20 text-red-400 border border-red-500/40' : 'text-neutral-400 hover:text-red-300'}`}
            >
              <ArrowDownCircle className="w-3.5 h-3.5" />
              <span>{t('expenses') || (lang === 'ru' ? 'Расходы' : 'Expenses')}</span>
            </button>
          </div>
        </div>

        {/* Quick Period Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto compact-scrollbar pb-1 text-xs">
          {[
            { id: 'all', label: t('filter_all_time') || (lang === 'ru' ? 'За все время' : 'All Time') },
            { id: 'today', label: t('filter_today') || (lang === 'ru' ? 'Сегодня' : 'Today') },
            { id: 'yesterday', label: t('filter_yesterday') || (lang === 'ru' ? 'Вчера' : 'Yesterday') },
            { id: 'week', label: t('filter_this_week') || (lang === 'ru' ? 'Эта неделя' : 'This Week') },
            { id: 'this_month', label: t('filter_this_month') || (lang === 'ru' ? 'Этот месяц' : 'This Month') },
            { id: 'last_month', label: t('filter_last_month') || (lang === 'ru' ? 'Прошлый месяц' : 'Last Month') },
            { id: 'this_year', label: t('filter_this_year') || (lang === 'ru' ? 'Этот год' : 'This Year') },
            { id: 'custom', label: t('filter_custom_date') || (lang === 'ru' ? 'Выбрать дату' : 'Custom Date') }
          ].map(p => (
            <button
              key={p.id}
              onClick={() => setPeriodFilter(p.id as any)}
              className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${periodFilter === p.id ? 'bg-neutral-200 text-black shadow-sm font-semibold' : 'bg-[#0d1117] text-neutral-400 hover:text-neutral-200 border border-[#30363d]/60'}`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Extended Filter Panel (Account, Category, Amount Range, Custom Date) */}
        <AnimatePresence>
          {(showFilters || periodFilter === 'custom') && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="p-3 sm:p-4 bg-[#0d1117] rounded-xl border border-[#30363d] overflow-hidden flex flex-col gap-3 shadow-md"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Account Filter */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-neutral-400 font-medium">{lang === 'ru' ? 'Счёт' : 'Account'}</label>
                  <SearchableFilter
                    id="account-filter"
                    value={accountFilter}
                    options={accountFilterOptions}
                    allLabel={lang === 'ru' ? 'Все счета' : 'All Accounts'}
                    searchPlaceholder={lang === 'ru' ? 'Найти счёт...' : 'Search accounts...'}
                    emptyLabel={lang === 'ru' ? 'Счета не найдены' : 'No accounts found'}
                    onChange={setAccountFilter}
                  />
                </div>

                {/* Category Filter */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-neutral-400 font-medium">{t('filter_category') || (lang === 'ru' ? 'Категория' : 'Category')}</label>
                  <SearchableFilter
                    id="category-filter"
                    value={categoryFilter}
                    options={categoryFilterOptions}
                    allLabel={lang === 'ru' ? 'Все категории' : 'All Categories'}
                    searchPlaceholder={lang === 'ru' ? 'Найти категорию...' : 'Search categories...'}
                    emptyLabel={lang === 'ru' ? 'Категории не найдены' : 'No categories found'}
                    onChange={setCategoryFilter}
                  />
                </div>

                {/* Amount Range Filter */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-neutral-400 font-medium">
                    {lang === 'ru' ? 'Диапазон суммы' : 'Amount Range'} ({currency})
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input 
                      type="number"
                      placeholder={lang === 'ru' ? 'От ₽' : 'Min'}
                      value={minAmount}
                      onChange={(e) => setMinAmount(e.target.value)}
                      className="bg-[#161b22] border border-[#30363d] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 outline-none focus:border-emerald-500 font-mono"
                    />
                    <input 
                      type="number" 
                      placeholder={lang === 'ru' ? 'До ₽' : 'Max'}
                      value={maxAmount}
                      onChange={(e) => setMaxAmount(e.target.value)}
                      className="bg-[#161b22] border border-[#30363d] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Custom Date Range if selected or general reset */}
              {periodFilter === 'custom' && (
                <div className="pt-2 border-t border-[#30363d]/50 flex flex-col sm:flex-row items-start sm:items-center gap-2">
                  <span className="text-xs text-neutral-400 font-medium">
                    {lang === 'ru' ? 'Точные даты:' : 'Exact dates:'}
                  </span>
                  <div className="flex items-center gap-2">
                    <input 
                      type="date" 
                      value={customStartDate} 
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="bg-[#161b22] border border-[#30363d] rounded-lg px-2 py-1 text-xs text-white outline-none focus:border-emerald-500"
                    />
                    <span className="text-neutral-500 text-xs">—</span>
                    <input 
                      type="date" 
                      value={customEndDate} 
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="bg-[#161b22] border border-[#30363d] rounded-lg px-2 py-1 text-xs text-white outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Filters Chips */}
        {activeFiltersList.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            <span className="text-xs text-neutral-400 font-medium mr-1">
              {lang === 'ru' ? 'Активные фильтры:' : 'Active filters:'}
            </span>
            {activeFiltersList.map(item => (
              <span 
                key={item.id} 
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-[#0d1117] border border-emerald-500/30 text-neutral-200"
              >
                <span>{item.label}</span>
                <button 
                  onClick={item.onRemove}
                  className="text-neutral-400 hover:text-rose-400 transition-colors p-0.5"
                  title={lang === 'ru' ? 'Удалить фильтр' : 'Remove filter'}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            <button 
              onClick={resetFilters}
              className="text-xs text-rose-400 hover:text-rose-300 underline font-medium ml-1"
            >
              {lang === 'ru' ? 'Очистить все' : 'Clear all'}
            </button>
          </div>
        )}
      </div>

      {/* Transaction Modal/Form */}
      <AnimatePresence>
        {editingId !== null && (
          <TransactionEntryEditor
            key={`${editingId}-${editorInstance}`}
            isNew={editingId === 'new'}
            transaction={editingTransaction}
            initialType={newTransactionType}
            categories={categories}
            accounts={accounts}
            transactions={transactions}
            onAdd={onAdd}
            onEdit={onEdit}
            onRemove={onRemove}
            onAddCategory={onAddCategory}
            onAddPayment={onAddPayment}
            cancel={cancel}
            t={t}
            currency={currency}
            lang={lang}
          />
        )}
      </AnimatePresence>

      {/* Transaction Sorting & Count Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 pb-1 border-t border-[#30363d]/40">
        <div className="flex items-center gap-2 text-xs text-neutral-400">
          <span>{lang === 'ru' ? 'Отображено операций:' : 'Displayed transactions:'}</span>
          <span className="font-semibold text-white font-mono bg-[#0d1117] px-2 py-0.5 rounded-md border border-[#30363d]">
            {sortedTransactions.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center gap-1 text-neutral-400 text-xs mr-0.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-xs font-medium">{t('sort_by') || (lang === 'ru' ? 'Сортировка:' : 'Sort:')}</span>
          </div>

          <div className="flex items-center gap-1">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-[#0d1117] border border-[#30363d] hover:border-emerald-500/50 rounded-lg px-2.5 py-1.5 text-xs text-emerald-300 font-medium outline-none cursor-pointer transition-colors focus:border-emerald-500"
            >
              <option value="date_desc">📅 {t('sort_date_desc') || (lang === 'ru' ? 'По дате: сначала новые' : 'Date: Newest first')}</option>
              <option value="amount_desc">💰 {t('sort_amount_desc') || (lang === 'ru' ? 'По сумме: от большего к меньшему' : 'Amount: High to low')}</option>
              <option value="amount_asc">🪙 {t('sort_amount_asc') || (lang === 'ru' ? 'По сумме: от меньшего к большему' : 'Amount: Low to high')}</option>
              <option value="date_asc">⏳ {t('sort_date_asc') || (lang === 'ru' ? 'По дате: сначала старые' : 'Date: Oldest first')}</option>
              <option value="category_asc">🔤 {t('sort_category_asc') || (lang === 'ru' ? 'По категории (А—Я)' : 'Category: A to Z')}</option>
            </select>

            {/* Quick Toggle Button for Amount vs Date */}
            <button
              type="button"
              onClick={() => {
                if (sortBy === 'date_desc') setSortBy('amount_desc');
                else if (sortBy === 'amount_desc') setSortBy('amount_asc');
                else if (sortBy === 'amount_asc') setSortBy('date_desc');
                else setSortBy('date_desc');
              }}
              title={lang === 'ru' ? 'Быстрое переключение сортировки' : 'Quick toggle sort'}
              className={`p-1.5 rounded-lg border text-xs flex items-center gap-1 transition-all ${
                sortBy === 'amount_desc' || sortBy === 'amount_asc'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                  : 'bg-[#0d1117] text-neutral-400 hover:text-white border-[#30363d]'
              }`}
            >
              {sortBy === 'amount_desc' ? (
                <ArrowDownWideNarrow className="w-3.5 h-3.5" />
              ) : sortBy === 'amount_asc' ? (
                <ArrowUpNarrowWide className="w-3.5 h-3.5" />
              ) : (
                <ArrowUpDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Transactions List Grouped by Days */}
      <div className="flex flex-col overflow-y-auto compact-scrollbar pr-1 max-h-[600px]">
        {sortedTransactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
            <div className="w-12 h-12 rounded-full bg-[#0d1117] border border-[#30363d] flex items-center justify-center text-neutral-500 mb-3">
              <Search className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-neutral-300">
              {hasActiveFilters 
                ? (lang === 'ru' ? 'Операции не найдены по выбранным фильтрам' : 'No transactions match the selected filters') 
                : (t('no_transactions') || (lang === 'ru' ? 'Операций пока нет' : 'No transactions yet'))}
            </p>
            {hasActiveFilters ? (
              <button 
                onClick={resetFilters}
                className="mt-3 px-3 py-1.5 text-xs bg-[#0d1117] border border-[#30363d] text-emerald-400 rounded-lg hover:border-emerald-500 transition-colors"
              >
                {t('filter_clear') || (lang === 'ru' ? 'Сбросить все фильтры' : 'Reset all filters')}
              </button>
            ) : (
              <button 
                onClick={() => startAdding()}
                className="mt-3 px-3.5 py-1.5 text-xs bg-emerald-500 font-semibold text-black rounded-lg hover:bg-emerald-400 transition-colors"
              >
                {lang === 'ru' ? 'Добавить первую операцию' : 'Add First Transaction'}
              </button>
            )}
          </div>
        ) : (
          groupedTransactions.map((group) => (
            <div key={group.dateKey} className="flex flex-col mb-2 last:mb-0">
              {/* Day Header with Localized Title and Daily Totals */}
              <div className="sticky top-0 z-10 bg-[#161b22]/95 backdrop-blur-sm py-1.5 px-2.5 border-b border-[#30363d]/50 flex items-center justify-between text-xs font-medium">
                <span className="font-semibold text-neutral-200">
                  {group.dateTitle}
                </span>
                <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                  {group.totalIncome === 0 && group.totalExpense === 0 ? (
                    <span className="text-neutral-500 font-medium">0 {currency}</span>
                  ) : (
                    <span className={`font-medium ${
                      group.totalIncome - group.totalExpense < 0
                        ? 'text-rose-400'
                        : group.totalIncome - group.totalExpense > 0
                          ? 'text-emerald-400'
                          : 'text-neutral-400'
                    }`}>
                      {group.totalIncome - group.totalExpense > 0 ? '+' : group.totalIncome - group.totalExpense < 0 ? '-' : ''}
                      {formatMoney(Math.abs(group.totalIncome - group.totalExpense), currency, lang)}
                    </span>
                  )}
                </div>
              </div>

              {/* Transactions for this Day */}
              <div className="flex flex-col divide-y divide-[#30363d]/25">
                {group.transactions.map((tx: any) => {
                  const catMeta = getCategoryMeta(categories, tx.categoryId, t);
                  const acc = accounts.find((a: any) => a.id === tx.accountId);
                  const isIncome = tx.type === 'income';
                  const hasRecurrence = tx.isRecurring || (tx.recurrence && tx.recurrence !== 'none');
                  
                  // Icon handling
                  const IconComp = IconMap[catMeta.icon] || (isIncome ? ArrowUpCircle : ShoppingBag);
                  const colorClass = CATEGORY_COLORS[catMeta.color || 'neutral'] || CATEGORY_COLORS['neutral'];

                  return (
                    <div 
                      key={tx.id} 
                      onClick={() => {
                        setEditingTransaction(tx);
                        setEditorInstance(instance => instance + 1);
                        setEditingId(tx.id);
                      }}
                      className="group flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-[#30363d]/25 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg border flex items-center justify-center shrink-0 bg-[#0d1117] ${isIncome ? 'border-emerald-500/30 text-emerald-400' : 'border-neutral-700 text-neutral-300'} ${colorClass}`}>
                          <IconComp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="font-medium text-xs sm:text-sm text-neutral-100 leading-tight group-hover:text-emerald-400 transition-colors truncate">
                              {catMeta.name}
                            </h4>
                            {catMeta.parentName && (
                              <span className="text-[11px] text-neutral-400 font-normal">
                                ({catMeta.parentName})
                              </span>
                            )}
                            {tx.skipBalanceUpdate && (
                              <span 
                                title={lang === 'ru' ? 'Без списания со счёта' : 'No balance deduction'}
                                className="inline-flex items-center text-amber-400/90 hover:text-amber-300 transition-colors cursor-help shrink-0"
                              >
                                <Clock className="w-3.5 h-3.5" />
                              </span>
                            )}
                            {hasRecurrence && (
                              <span 
                                title={tx.recurrence === 'weekly' ? (lang === 'ru' ? 'Повтор каждую неделю' : 'Repeats weekly') : tx.recurrence === 'yearly' ? (lang === 'ru' ? 'Повтор каждый год' : 'Repeats yearly') : (lang === 'ru' ? 'Повтор каждый месяц' : 'Repeats monthly')}
                                className="inline-flex items-center text-emerald-400/80 hover:text-emerald-300 transition-colors cursor-help shrink-0"
                              >
                                <Repeat className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-neutral-400 flex items-center gap-1.5 truncate mt-0.5">
                            {acc && <span className="text-neutral-400 truncate max-w-[130px] sm:max-w-[180px]">{acc.name}</span>}
                            {acc && tx.note && <span className="text-neutral-600">•</span>}
                            {tx.note && <span className="text-neutral-300 italic truncate max-w-[160px] sm:max-w-[320px]">«{tx.note}»</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 ml-3">
                        <span className={`font-semibold text-xs sm:text-sm font-mono tracking-tight tabular-nums ${isIncome ? 'text-emerald-400' : 'text-neutral-200'}`}>
                          {isIncome ? '+' : '-'}{formatMoney(tx.amount, currency, lang)}
                        </span>
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-neutral-400 hover:text-white hidden sm:block">
                          <Pencil className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

function TransactionEntryEditor({ isNew, transaction, initialType, categories, accounts, transactions, onAdd, onEdit, onRemove, onAddCategory, onAddPayment, cancel, t, currency, lang }: any) {
  const [amount, setAmount] = useState(transaction?.amount.toString() || '');
  const [type, setType] = useState<'income' | 'expense' | 'transfer'>(transaction?.type || initialType);
  const [categoryId, setCategoryId] = useState(transaction?.categoryId || categories.find((category: Category) => category.type === initialType)?.id || '');
  const [accountId, setAccountId] = useState(transaction?.accountId || accounts[0]?.id || '');
  const [transferToAccountId, setTransferToAccountId] = useState(accounts.find((account: Account) => account.id !== (transaction?.accountId || accounts[0]?.id))?.id || '');
  const [formError, setFormError] = useState('');
  const [date, setDate] = useState(transaction?.date || new Date().toISOString().split('T')[0]);
  const [note, setNote] = useState(transaction?.note || '');
  const [isRecurring, setIsRecurring] = useState(!!transaction?.isRecurring || (!!transaction?.recurrence && transaction.recurrence !== 'none'));
  const [recurrence, setRecurrence] = useState<Recurrence>(transaction?.recurrence || 'monthly');
  const [skipBalanceUpdate, setSkipBalanceUpdate] = useState(!!transaction?.skipBalanceUpdate);

  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState('ShoppingBag');
  const [catType, setCatType] = useState<'income' | 'expense'>(type === 'income' ? 'income' : 'expense');
  const [catParentId, setCatParentId] = useState('');
  const [catColor, setCatColor] = useState('orange');

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!amount || !date) {
      if (type === 'transfer') setFormError(t('transfer_amount_error'));
      return;
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      if (type === 'transfer') setFormError(t('transfer_amount_error'));
      return;
    }

    if (type === 'transfer') {
      if (!accountId || !transferToAccountId) {
        setFormError(t('transfer_accounts_error'));
        return;
      }
      if (accountId === transferToAccountId) {
        setFormError(t('transfer_same_account_error'));
        return;
      }

      const sourceCategory = categories.find((category: Category) => category.id === 'exp_transfer');
      const destinationCategory = categories.find((category: Category) => category.id === 'inc_transfer');
      if (!sourceCategory || !destinationCategory) {
        setFormError(t('transfer_category_error'));
        return;
      }

      const transfer = {
        amount: numericAmount,
        date,
        note,
        isRecurring: false,
        recurrence: 'none' as const,
        skipBalanceUpdate: false,
        isTransfer: true,
      };
      onAdd({
        ...transfer,
        type: 'expense',
        categoryId: sourceCategory.id,
        accountId,
      });
      onAdd({
        ...transfer,
        type: 'income',
        categoryId: destinationCategory.id,
        accountId: transferToAccountId,
      });
      cancel();
      return;
    }

    if (!categoryId || !accountId) return;
    const data = {
      amount: numericAmount,
      type,
      categoryId,
      accountId,
      date,
      note,
      isRecurring,
      recurrence: isRecurring ? recurrence : 'none',
      skipBalanceUpdate: !!skipBalanceUpdate
    };

    if (isNew) {
      onAdd(data);
      if (isRecurring && recurrence && recurrence !== 'none' && onAddPayment) {
        const selectedCat = categories.find((category: Category) => category.id === categoryId);
        const catTitle = selectedCat ? t(selectedCat.name) : '';
        const paymentName = catTitle ? (note ? `${catTitle} (${note})` : catTitle) : (note || (lang === 'ru' ? 'Регулярный расход' : 'Recurring expense'));
        onAddPayment({
          name: paymentName,
          amount: numericAmount,
          date,
          recurrence,
          isActive: true,
          accountId,
          isFlexible: false
        });
      }
    } else if (transaction) {
      if (onEdit) {
        onEdit(transaction.id, data);
      } else {
        onRemove(transaction.id);
        onAdd(data);
      }
    }
    cancel();
  };

  const handleAddCategorySubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!catName.trim() || !catIcon) return;
    onAddCategory({
      name: catName.trim(),
      icon: catIcon,
      type: catType,
      color: catColor || 'neutral',
      parentId: catParentId || undefined,
      isParent: !catParentId && catType === 'expense'
    });
    setIsAddingCategory(false);
    setCatName('');
    setCatParentId('');
  };

  return (
    <AnimatePresence>
      {!isAddingCategory && (
        <TransactionForm
          isNew={isNew}
          amount={amount} setAmount={setAmount}
          type={type} setType={setType}
          categoryId={categoryId} setCategoryId={setCategoryId}
          accountId={accountId} setAccountId={setAccountId}
          transferToAccountId={transferToAccountId} setTransferToAccountId={setTransferToAccountId}
          date={date} setDate={setDate}
          note={note} setNote={setNote}
          formError={formError} setFormError={setFormError}
          isRecurring={isRecurring} setIsRecurring={setIsRecurring}
          recurrence={recurrence} setRecurrence={setRecurrence}
          skipBalanceUpdate={skipBalanceUpdate} setSkipBalanceUpdate={setSkipBalanceUpdate}
          categories={categories}
          accounts={accounts}
          transactions={transactions}
          cancel={cancel}
          handleSubmit={handleSubmit}
          onRemove={() => { if (!isNew && transaction) onRemove(transaction.id); cancel(); }}
          t={t}
          currency={currency}
          lang={lang}
          onAddCategory={(presetParentId?: string | null) => {
            setCatType(type === 'income' ? 'income' : 'expense');
            setCatParentId(presetParentId || '');
            setIsAddingCategory(true);
          }}
        />
      )}
      {isAddingCategory && (
        <CategoryForm
          type={catType}
          setType={setCatType}
          name={catName} setName={setCatName}
          icon={catIcon} setIcon={setCatIcon}
          parentId={catParentId} setParentId={setCatParentId}
          color={catColor} setColor={setCatColor}
          categories={categories}
          cancel={() => { setIsAddingCategory(false); setCatParentId(''); }}
          handleSubmit={handleAddCategorySubmit}
          t={t}
          lang={lang}
        />
      )}
    </AnimatePresence>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'accounts' | 'purchases' | 'payments' | 'transactions'>('dashboard');
  const [isSyncDetailsOpen, setIsSyncDetailsOpen] = useState(false);
  const { session, isLoading: isAuthLoading, error: authError, setError: setAuthError, signOut } = useSupabaseAuth();
  const [isGuest, setIsGuest] = useState(false);
  const { language, setLanguage, currency, setCurrency } = useSettingsStore();
  const {
    salary, setSalary,
    userSettings, setUserSettings,
    accounts, addAccount, editAccount, removeAccount,
    payments, addPayment, editPayment, removePayment, togglePaymentActive,
    goals, addGoal, editGoal, removeGoal,
    purchases, addPurchase, editPurchase, removePurchase,
    transactions, addTransaction, editTransaction, removeTransaction,
    categories, addCategory,
    importFinanceData,
    resetFinanceData,
    syncStatus,
    syncError,
    syncProblemTransactions,
    isForeignLocalData,
    retrySync
  } = useFinanceStore(isGuest ? null : session?.user.id || null);

  const t = useTranslation(language);

  const handleAccountAction = async () => {
    if (!session) {
      setIsGuest(false);
      return;
    }

    try {
      await signOut();
      setIsGuest(false);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : String(error));
    }
  };

  // Capital: Strictly real money currently available (checking, savings, deposit, cash, crypto).
  // Credits, credit cards and loans are completely excluded from capital.
  const ownFunds = accounts
    .filter(a => a.type !== 'debt' && a.type !== 'credit')
    .reduce((sum, acc) => sum + (acc.balance > 0 ? acc.balance : 0), 0);

  const totalCreditDebt = accounts
    .filter(a => a.type === 'credit')
    .reduce((sum, a) => {
      const limit = a.creditLimit !== undefined && a.creditLimit !== null && a.creditLimit > 0 ? a.creditLimit : a.balance;
      const debtFromLimit = Math.max(0, limit - a.balance);
      const negDebt = a.balance < 0 ? Math.abs(a.balance) : 0;
      return sum + Math.max(debtFromLimit, negDebt);
    }, 0);

  const totalDebts = accounts
    .filter(a => a.type === 'debt')
    .reduce((sum, a) => sum + Math.abs(a.balance), 0);

  const totalDebtsAndCredit = totalCreditDebt + totalDebts;
  // Capital strictly reflects real money available at the current moment
  const grossAssets = ownFunds;
  const netWorth = ownFunds;
  const totalBalance = ownFunds;
  
  const today = new Date();
  today.setHours(0,0,0,0);
  const next30Days = new Date(today);
  next30Days.setDate(next30Days.getDate() + 30);

  const displayPayments = payments;

  const totalObligations = displayPayments.reduce((sum, p) => {
    if (!p.isActive) return sum;
    
    if (p.isFlexible) {
      return sum + p.amount;
    }
    
    if (p.recurrence === 'yearly') {
      return sum + (p.amount / 12);
    } else if (p.recurrence === 'monthly') {
      return sum + p.amount;
    } else if (p.recurrence === 'weekly') {
      return sum + (p.amount * 52 / 12);
    } else {
      const d = new Date(p.date + 'T00:00:00');
      d.setHours(0, 0, 0, 0);
      if (d >= today && d <= next30Days) {
        return sum + p.amount;
      }
      return sum;
    }
  }, 0);
  
  const monthlyInterest = accounts.reduce((sum, acc) => {
    if (!acc.interestRate) return sum;
    return sum + (acc.balance * (acc.interestRate / 100) / 12);
  }, 0);

  const totalIncome = salary + monthlyInterest;
  const freeCashFlow = totalIncome - totalObligations;

  const totalPurchases = purchases?.reduce((sum, p) => sum + p.amount, 0) || 0;
  const capitalAfterPurchases = netWorth - totalPurchases;

  const daysInCurrentMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const remainingDaysInMonth = Math.max(1, daysInCurrentMonth - today.getDate());
  const dailySafeSpend = Math.max(0, Math.round(freeCashFlow / remainingDaysInMonth));

  const [isCapitalDetailOpen, setIsCapitalDetailOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [exportInitialTable, setExportInitialTable] = useState<'transactions' | 'accounts' | 'payments' | 'goals_purchases' | 'full_report' | 'json_backup'>('transactions');

  const handleConfirmReset = (options: any) => {
    resetFinanceData(options);
    const msg = language === 'ru'
      ? 'Выбранные финансовые данные успешно сброшены'
      : 'Selected financial data has been reset';
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const openExportModal = (table: 'transactions' | 'accounts' | 'payments' | 'goals_purchases' | 'full_report' | 'json_backup' = 'transactions') => {
    setExportInitialTable(table);
    setIsExportOpen(true);
  };

  if (session && isForeignLocalData) {
    return (
      <main className="safe-area-page flex items-center justify-center bg-[#0d1117] text-neutral-200">
        <section className="w-full max-w-md rounded-2xl border border-[#30363d] bg-[#161b22] p-6 text-center shadow-2xl">
          <h1 className="text-xl font-semibold text-white">Vibe Finance</h1>
          <p className="mt-3 text-sm text-neutral-400">
            {syncStatus === 'error'
              ? (language === 'ru'
                ? 'Не удалось загрузить данные этого аккаунта. Локальные данные другого аккаунта скрыты.'
                : 'Could not load this account. Local data from another account is hidden.')
              : (language === 'ru'
                ? 'Загружаем данные этого аккаунта…'
                : 'Loading this account’s data…')}
          </p>
          {syncStatus === 'error' && (
            <p role="alert" className="mt-2 break-words text-xs text-rose-400">{syncError}</p>
          )}
          <div className="mt-5 flex justify-center gap-2">
            <button
              type="button"
              onClick={retrySync}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-neutral-950 hover:bg-emerald-400"
            >
              <RefreshCw className="h-4 w-4" />
              {language === 'ru' ? 'Повторить' : 'Retry'}
            </button>
            <button
              type="button"
              onClick={handleAccountAction}
              className="inline-flex items-center gap-2 rounded-xl border border-[#30363d] px-4 py-2 text-sm text-neutral-300 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              {language === 'ru' ? 'Выйти' : 'Sign out'}
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (!isGuest && !session) {
    return (
      <AuthScreen
        language={language}
        isLoading={isAuthLoading}
        authError={authError}
        onGuest={() => setIsGuest(true)}
      />
    );
  }

  return (
    <div className="app-viewport flex flex-col lg:flex-row w-full bg-[#0d1117] text-neutral-200 overflow-hidden font-sans">
      
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#161b22] border-b lg:border-b-0 lg:border-r border-[#30363d] flex flex-col shrink-0 z-20">
        <div className="p-3 sm:p-4 lg:p-6 flex flex-wrap items-center gap-3 border-b border-[#30363d] shrink-0">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Calculator className="w-6 h-6 shrink-0 text-emerald-400" />
            <h1 className="truncate text-xl font-semibold tracking-tight text-white lg:mr-auto">{t('app_title')}</h1>
          </div>
          <div className="flex w-full items-center justify-between gap-2 lg:hidden">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsResetOpen(true)}
                className="p-1.5 text-neutral-500 hover:text-neutral-300 bg-[#0d1117] border border-[#30363d] rounded-lg transition-colors"
                title={language === 'ru' ? 'Сброс счетов и операций' : 'Reset Accounts & Transactions'}
              >
                <Trash2 className="w-4 h-4 text-neutral-500" />
              </button>
              <button
                onClick={() => setIsImportOpen(true)}
                className="p-1.5 text-neutral-300 hover:text-white bg-[#0d1117] border border-[#30363d] rounded-lg"
                title={language === 'ru' ? 'Импорт финансов' : 'Import Finances'}
              >
                <Upload className="w-4 h-4 text-sky-400" />
              </button>
              <button
                onClick={() => openExportModal(activeTab === 'accounts' ? 'accounts' : activeTab === 'payments' ? 'payments' : activeTab === 'purchases' ? 'goals_purchases' : activeTab === 'transactions' ? 'transactions' : 'full_report')}
                className="p-1.5 text-neutral-300 hover:text-white bg-[#0d1117] border border-[#30363d] rounded-lg"
                title={language === 'ru' ? 'Экспорт данных' : 'Export Data'}
              >
                <Download className="w-4 h-4 text-emerald-400" />
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={language}
                onChange={e => setLanguage(e.target.value as 'en' | 'ru')}
                aria-label={language === 'ru' ? 'Язык' : 'Language'}
                className="bg-[#0d1117] border border-[#30363d] rounded-lg px-2 py-1.5 text-xs font-medium text-neutral-300 outline-none"
              >
                <option value="en">EN</option><option value="ru">RU</option>
              </select>
              <select
                value={currency}
                onChange={e => setCurrency(e.target.value as typeof currency)}
                aria-label={language === 'ru' ? 'Валюта' : 'Currency'}
                className="bg-[#0d1117] border border-[#30363d] rounded-lg px-2 py-1.5 text-xs font-medium text-neutral-300 outline-none"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="RUB">RUB</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
          </div>
        </div>
        
        <nav className="flex-none lg:flex-1 overflow-x-auto lg:overflow-y-auto p-3 lg:p-4 flex flex-row lg:flex-col gap-2 space-y-0 lg:space-y-1.5 compact-scrollbar">
          <button 
            onClick={() => setActiveTab('dashboard')}
            className={`flex-none lg:w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'dashboard' ? 'bg-emerald-500/10 text-emerald-400' : 'text-neutral-400 hover:bg-[#30363d]/30 hover:text-neutral-200'}`}
          >
            <LayoutDashboard className="w-4 h-4" />
            {t('nav_overview')}
          </button>
          
          <button 
            onClick={() => setActiveTab('accounts')}
            className={`flex-none lg:w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'accounts' ? 'bg-emerald-500/10 text-emerald-400' : 'text-neutral-400 hover:bg-[#30363d]/30 hover:text-neutral-200'}`}
          >
            <PiggyBank className="w-4 h-4" />
            {t('nav_accounts')}
          </button>
          
          <button 
            onClick={() => setActiveTab('purchases')}
            className={`flex-none lg:w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'purchases' ? 'bg-emerald-500/10 text-emerald-400' : 'text-neutral-400 hover:bg-[#30363d]/30 hover:text-neutral-200'}`}
          >
            <ShoppingBag className="w-4 h-4" />
            {t('nav_purchases')}
          </button>
          
          <button 
            onClick={() => setActiveTab('payments')}
            className={`flex-none lg:w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'payments' ? 'bg-emerald-500/10 text-emerald-400' : 'text-neutral-400 hover:bg-[#30363d]/30 hover:text-neutral-200'}`}
          >
            <CalendarDays className="w-4 h-4" />
            {t('nav_payments')}
          </button>
          <button 
            onClick={() => setActiveTab('transactions')}
            className={`flex-none lg:w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'transactions' ? 'bg-emerald-500/10 text-emerald-400' : 'text-neutral-400 hover:bg-[#30363d]/30 hover:text-neutral-200'}`}
          >
            <Repeat className="w-4 h-4" />
            {t('nav_transactions') || 'Transactions'}
          </button>
        </nav>

        <div className="flex items-center justify-between gap-2 border-t border-[#30363d] px-3 py-2 lg:px-4">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-neutral-300">
              {session?.user.email || (language === 'ru' ? 'Гостевой режим' : 'Guest mode')}
            </p>
            {syncStatus === 'error' ? (
              <button
                type="button"
                onClick={() => setIsSyncDetailsOpen(true)}
                className="block max-w-full truncate text-left text-[10px] text-rose-400 hover:text-rose-300"
                title={syncError || undefined}
              >
                {language === 'ru' ? 'Ошибка синхронизации · Подробнее' : 'Sync error · Details'}
              </button>
            ) : (
              <p className="truncate text-[10px] text-neutral-500">
                {isGuest
                  ? (language === 'ru' ? 'Данные только на этом устройстве' : 'Data stays on this device')
                  : syncStatus === 'loading'
                    ? (language === 'ru' ? 'Загрузка данных…' : 'Loading data…')
                    : syncStatus === 'saving'
                      ? (language === 'ru' ? 'Синхронизация…' : 'Syncing…')
                      : (language === 'ru' ? 'Синхронизировано' : 'Synced')}
              </p>
            )}
            {syncStatus === 'error' && syncError && (
              <p role="alert" className="max-w-40 truncate text-[10px] text-rose-400" title={syncError}>
                {syncError}
              </p>
            )}
          </div>
          {session && syncStatus === 'error' && (
            <button
              type="button"
              onClick={retrySync}
              title={syncError || (language === 'ru' ? 'Повторить синхронизацию' : 'Retry sync')}
              className="rounded-lg p-1.5 text-neutral-400 transition-colors hover:bg-[#30363d] hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleAccountAction}
            disabled={Boolean(session && (syncStatus === 'loading' || syncStatus === 'saving'))}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#30363d] bg-[#0d1117] px-2 py-1.5 text-[11px] font-medium text-neutral-300 transition-colors hover:border-neutral-500 hover:text-white disabled:cursor-wait disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            {session
              ? (language === 'ru' ? 'Выйти' : 'Sign out')
              : (language === 'ru' ? 'Войти' : 'Sign in')}
          </button>
        </div>

        <AnimatePresence>
          {isSyncDetailsOpen && (
            <Modal
              title={language === 'ru' ? 'Проблемы синхронизации' : 'Sync issues'}
              onClose={() => setIsSyncDetailsOpen(false)}
            >
              <div className="flex flex-col gap-4">
                <p role="alert" className="break-words rounded-lg border border-rose-500/20 bg-rose-500/5 p-3 text-sm text-rose-300">
                  {syncError || (language === 'ru' ? 'Неизвестная ошибка синхронизации.' : 'Unknown synchronization error.')}
                </p>
                {syncProblemTransactions.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <h4 className="text-sm font-medium text-neutral-200">
                      {language === 'ru' ? 'Операции с некорректными идентификаторами' : 'Transactions with invalid identifiers'}
                    </h4>
                    {syncProblemTransactions.map(transaction => (
                      <div key={transaction.id} className="rounded-xl border border-[#30363d] bg-[#0d1117] p-3">
                        <p className="break-all text-xs text-neutral-300">
                          {language === 'ru' ? 'Операция:' : 'Transaction:'} {transaction.id}
                        </p>
                        <p className="mt-1 break-all text-xs text-neutral-500">
                          account_id: {String(transaction.accountId)}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeTransaction(transaction.id)}
                          className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-500/30 px-3 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {language === 'ru' ? 'Удалить операцию' : 'Delete transaction'}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-neutral-400">
                    {language === 'ru'
                      ? 'Некорректные операции автоматически не найдены. Проверьте текст ошибки выше.'
                      : 'No malformed transactions were detected. Review the error above.'}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={retrySync}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-neutral-950 hover:bg-emerald-400"
                  >
                    <RefreshCw className="h-4 w-4" />
                    {language === 'ru' ? 'Повторить синхронизацию' : 'Retry sync'}
                  </button>
                </div>
              </div>
            </Modal>
          )}
        </AnimatePresence>

        <div className="hidden lg:flex p-4 border-t border-[#30363d] flex-col gap-2.5 shrink-0">
          <div className="grid grid-cols-2 gap-2">
            <button 
              onClick={() => openExportModal(activeTab === 'accounts' ? 'accounts' : activeTab === 'payments' ? 'payments' : activeTab === 'purchases' ? 'goals_purchases' : activeTab === 'transactions' ? 'transactions' : 'full_report')}
              className="px-2.5 py-2 flex items-center justify-center gap-1.5 bg-[#0d1117] border border-[#30363d] rounded-lg text-xs font-medium text-neutral-300 hover:text-white hover:border-emerald-500/50 transition-colors"
              title={language === 'ru' ? 'Экспорт данных (CSV, JSON)' : 'Export Data (CSV, JSON)'}
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>{t('export_csv') || (language === 'ru' ? 'Экспорт' : 'Export')}</span>
            </button>
            <button 
              onClick={() => setIsImportOpen(true)}
              className="px-2.5 py-2 flex items-center justify-center gap-1.5 bg-[#0d1117] border border-[#30363d] rounded-lg text-xs font-medium text-neutral-300 hover:text-white hover:border-sky-500/50 transition-colors"
              title={language === 'ru' ? 'Импорт финансов (CSV, JSON)' : 'Import Finances (CSV, JSON)'}
            >
              <Upload className="w-3.5 h-3.5 text-sky-400" />
              <span>{language === 'ru' ? 'Импорт' : 'Import'}</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select 
              value={language} 
              onChange={e => setLanguage(e.target.value)} 
              className="bg-[#0d1117] border border-[#30363d] rounded-lg px-2 py-1.5 text-xs font-medium text-neutral-300 outline-none focus:border-emerald-500/50 appearance-none text-center"
            >
              <option value="en">EN</option>
              <option value="ru">RU</option>
            </select>
            <select 
              value={currency} 
              onChange={e => setCurrency(e.target.value)} 
              className="bg-[#0d1117] border border-[#30363d] rounded-lg px-2 py-1.5 text-xs font-medium text-neutral-300 outline-none focus:border-emerald-500/50 appearance-none text-center"
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="RUB">RUB</option>
              <option value="GBP">GBP</option>
            </select>
          </div>
          <div className="flex justify-center pt-0.5">
            <button 
              onClick={() => setIsResetOpen(true)}
              className="inline-flex items-center gap-1.5 text-[11px] text-neutral-500 hover:text-neutral-400 hover:underline transition-colors py-0.5 px-1.5 rounded"
              title={language === 'ru' ? 'Сброс счетов и операций' : 'Reset Accounts & Transactions'}
            >
              <Trash2 className="w-3 h-3 text-neutral-500" />
              <span>{language === 'ru' ? 'Сброс данных' : 'Reset data'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 min-h-0 flex flex-col gap-6 bg-[#0d1117] relative overflow-x-hidden">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col gap-6 max-w-[1280px] w-full mx-auto"
            >
               <PaymentNotifications payments={payments} accounts={accounts} t={t} currency={currency} lang={language} />
               <AnalyticsManager 
                 accounts={accounts} 
                 payments={displayPayments} 
                 salary={salary} 
                 goals={goals} 
                 purchases={purchases} 
                 transactions={transactions} 
                 categories={categories} 
                 t={t} 
                 currency={currency} 
                 lang={language} 
                 setActiveTab={setActiveTab} 
                 capitalAfterPurchases={capitalAfterPurchases} 
                 totalPurchases={totalPurchases} 
                 grossAssets={grossAssets} 
                 totalDebtsAndCredit={totalDebtsAndCredit} 
               />
            </motion.div>
          )}
          
          {activeTab === 'accounts' && (
            <motion.div 
              key="accounts"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col gap-6 max-w-[1280px] w-full mx-auto"
            >
              <AccountManager 
                accounts={accounts} 
                userSettings={userSettings}
                setUserSettings={setUserSettings}
                onAdd={addAccount} 
                onEdit={editAccount} 
                onRemove={removeAccount} 
                t={t} 
                currency={currency} 
                lang={language} 
              />
              <GoalManager
                goals={goals}
                accounts={accounts}
                onAdd={addGoal}
                onEdit={editGoal}
                onRemove={removeGoal}
                t={t}
                currency={currency}
                lang={language}
                freeCash={freeCashFlow}
              />
            </motion.div>
          )}
          
          {activeTab === 'purchases' && (
             <motion.div 
              key="purchases"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col gap-6 max-w-[1280px] w-full mx-auto"
             >
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2">
                    <PurchaseManager
                      purchases={purchases || []}
                      onAdd={addPurchase}
                      onEdit={editPurchase}
                      onRemove={removePurchase}
                      t={t}
                      currency={currency}
                      lang={language}
                    />
                  </div>
                  <div className="flex flex-col gap-4">
                    <div className={`${tokens.components.card} p-5 flex flex-col justify-between`}>
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <ShoppingBag className="w-4 h-4 text-amber-400" />
                          <h3 className={tokens.typography.cardTitle}>{t('capital_after_purchases')}</h3>
                        </div>
                        <p className={tokens.typography.secondary}>
                          {language === 'ru' 
                            ? 'Остаток капитала после совершения всех запланированных покупок' 
                            : 'Remaining capital after completing all planned purchases'}
                        </p>
                      </div>
                      <div className="mt-4 pt-4 border-t border-[#30363d]/60 flex flex-col gap-2">
                        <div className="flex justify-between items-center text-xs text-neutral-400">
                          <span>{language === 'ru' ? 'Текущий капитал:' : 'Current Capital:'}</span>
                          <span className="font-mono text-emerald-400 font-semibold">{formatMoney(netWorth, currency, language)}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs text-neutral-400">
                          <span>{language === 'ru' ? 'Сумма покупок:' : 'Planned Purchases:'}</span>
                          <span className="font-mono text-amber-400 font-semibold">-{formatMoney(totalPurchases, currency, language)}</span>
                        </div>
                        <div className="h-px bg-[#30363d]/60 my-1" />
                        <div className="flex justify-between items-center text-sm font-semibold">
                          <span className="text-white">{language === 'ru' ? 'Итог:' : 'Net Remaining:'}</span>
                          <span className={`font-mono text-lg ${capitalAfterPurchases >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {formatMoney(capitalAfterPurchases, currency, language)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
             </motion.div>
          )}

          {activeTab === 'payments' && (
             <motion.div 
              key="payments"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col gap-6 max-w-[1280px] w-full mx-auto"
             >
                <PaymentManager 
                  payments={displayPayments}
                  onAdd={addPayment} 
                  onEdit={editPayment}
                  onRemove={removePayment} 
                  onToggle={togglePaymentActive} 
                  onAddTransaction={addTransaction}
                  categories={categories}
                  t={t} 
                  currency={currency} 
                  lang={language} 
                  accounts={accounts}
                />
             </motion.div>
          )}
          {activeTab === 'transactions' && (
             <motion.div 
              key="transactions"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col gap-6 max-w-[1280px] w-full mx-auto"
             >
                <TransactionManager 
                  transactions={transactions}
                  categories={categories}
                  accounts={accounts}
                  onAdd={addTransaction}
                  onEdit={editTransaction}
                  onRemove={removeTransaction}
                  onAddCategory={addCategory}
                  onAddPayment={addPayment}
                  onOpenReset={() => setIsResetOpen(true)}
                  t={t}
                  currency={currency}
                  lang={language}
                />
             </motion.div>
          )}
        </AnimatePresence>
      </main>

      <ExportModal 
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        accounts={accounts}
        payments={payments}
        goals={goals}
        purchases={purchases}
        transactions={transactions}
        categories={categories}
        salary={salary}
        currency={currency}
        lang={language}
        t={t}
        initialTable={exportInitialTable}
      />

      <ImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        accounts={accounts}
        payments={payments}
        goals={goals}
        purchases={purchases}
        transactions={transactions}
        categories={categories}
        salary={salary}
        currency={currency}
        lang={language}
        t={t}
        onImport={importFinanceData}
      />

      <ResetDataModal
        isOpen={isResetOpen}
        onClose={() => setIsResetOpen(false)}
        onConfirmReset={handleConfirmReset}
        accounts={accounts}
        transactions={transactions}
        payments={payments}
        goals={goals}
        purchases={purchases}
        categories={categories}
        salary={salary}
        currency={currency}
        lang={language}
        t={t}
      />

      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-5 right-5 z-[150] flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#161b22] border border-emerald-500/40 text-emerald-300 text-xs font-medium shadow-2xl shadow-emerald-950/50"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const CHART_PALETTE = [
  '#10b981', // emerald
  '#3b82f6', // blue
  '#f59e0b', // amber
  '#ec4899', // pink
  '#8b5cf6', // purple
  '#06b6d4', // cyan
  '#ef4444', // red
  '#14b8a6', // teal
  '#f97316', // orange
  '#6366f1', // indigo
  '#84cc16', // lime
  '#a855f7', // violet
  '#e11d48', // rose
  '#0ea5e9', // sky
  '#eab308', // yellow
  '#22c55e', // green
  '#38bdf8', // light blue
  '#94a3b8'  // slate for other
];

interface SmartPieChartProps {
  title: string;
  subtitle?: string;
  data: Array<{ name: string; value: number; color?: string; icon?: any; isOther?: boolean; subCount?: number }>;
  totalAmount: number;
  currency: string;
  lang: string;
  type: 'expense' | 'income' | 'balance';
  emptyMessage: string;
  emptyIcon: any;
  t: (key: TxKey) => string;
  groupByMainCategory?: boolean;
  onToggleGroupByMainCategory?: () => void;
}

function SmartPieChart({
  title,
  subtitle,
  data,
  totalAmount,
  currency,
  lang,
  type,
  emptyMessage,
  emptyIcon: EmptyIcon,
  t,
  groupByMainCategory,
  onToggleGroupByMainCategory
}: SmartPieChartProps) {
  const [viewMode, setViewMode] = useState<'donut' | 'bars'>('donut');
  const [showAll, setShowAll] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (!data || data.length === 0 || totalAmount <= 0) {
    return (
      <section className="flex flex-col p-5 bg-[#161b22] border border-[#30363d] rounded-2xl min-h-[340px]">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="text-sm font-semibold text-neutral-200">{title}</h3>
            {subtitle && <p className="text-xs text-neutral-500 mt-0.5">{subtitle}</p>}
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-neutral-500 text-xs">
          <EmptyIcon className="w-8 h-8 mb-2 opacity-30 text-neutral-400" />
          <p>{emptyMessage}</p>
        </div>
      </section>
    );
  }

  // Calculate percentages and prepare aggregated dataset for donut if too many items
  const shouldAggregate = data.length > 6 && !showAll;
  let chartData: Array<{ name: string; value: number; pct: number; color: string; isOther?: boolean; subCount?: number }> = [];

  if (shouldAggregate) {
    const topItems = data.slice(0, 5).map((item, idx) => ({
      name: item.name,
      value: item.value,
      pct: totalAmount > 0 ? (item.value / totalAmount) * 100 : 0,
      color: item.color || CHART_PALETTE[idx % CHART_PALETTE.length],
      isOther: false
    }));

    const otherItems = data.slice(5);
    const otherSum = otherItems.reduce((s, it) => s + it.value, 0);
    const otherPct = totalAmount > 0 ? (otherSum / totalAmount) * 100 : 0;

    chartData = [
      ...topItems,
      {
        name: lang === 'ru' ? 'Прочее' : 'Other',
        value: otherSum,
        pct: otherPct,
        color: '#94a3b8',
        isOther: true,
        subCount: otherItems.length
      }
    ];
  } else {
    chartData = data.map((item, idx) => ({
      name: item.name,
      value: item.value,
      pct: totalAmount > 0 ? (item.value / totalAmount) * 100 : 0,
      color: item.color || CHART_PALETTE[idx % CHART_PALETTE.length],
      isOther: false
    }));
  }

  // Full detailed list for rank/legend table with exact percentages
  const detailedList = data.map((item, idx) => ({
    name: item.name,
    value: item.value,
    pct: totalAmount > 0 ? (item.value / totalAmount) * 100 : 0,
    color: item.color || CHART_PALETTE[idx % CHART_PALETTE.length]
  }));

  const activeItem = activeIndex !== null ? chartData[activeIndex] : null;
  const countEndsInOne = data.length % 10 === 1 && data.length % 100 !== 11;
  const countNoun = type === 'balance'
    ? (countEndsInOne ? 'счёта' : 'счетов')
    : (countEndsInOne ? 'категории' : 'категорий');

  return (
    <section className="flex flex-col p-4 sm:p-5 bg-[#161b22] border border-[#30363d] rounded-2xl min-h-[380px] shadow-sm">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3 pb-3 border-b border-[#30363d]/60">
        <div>
          <h3 className="text-sm font-semibold text-neutral-100">{title}</h3>
          {subtitle && <p className="text-xs text-neutral-400 mt-0.5">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
          {data.length > 6 && (
            <button
              onClick={() => setShowAll(!showAll)}
              className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium transition-all ${
                showAll 
                  ? 'bg-neutral-800 border-neutral-600 text-neutral-200' 
                  : 'bg-[#0d1117] border-[#30363d] text-neutral-400 hover:text-neutral-200'
              }`}
              title={showAll ? (lang === 'ru' ? 'Группировать в топ-5' : 'Group to top 5') : (lang === 'ru' ? 'Показать все' : 'Show all')}
            >
              {showAll
                ? (lang === 'ru' ? 'Все' : 'All')
                : lang === 'ru'
                  ? `Топ-5 из ${data.length} ${countNoun}`
                  : `Top 5 of ${data.length} ${type === 'balance' ? 'accounts' : 'categories'}`}
            </button>
          )}

          {type === 'expense' && onToggleGroupByMainCategory && (
            <button
              type="button"
              aria-pressed={groupByMainCategory}
              onClick={onToggleGroupByMainCategory}
              className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium transition-all ${
                groupByMainCategory
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#0d1117] border-[#30363d] text-neutral-400 hover:text-neutral-200'
              }`}
              title={groupByMainCategory
                ? (lang === 'ru' ? 'Показать расходы по подкатегориям' : 'Show expense subcategories')
                : (lang === 'ru' ? 'Объединить подкатегории в основные категории' : 'Combine subcategories into main categories')}
            >
              {groupByMainCategory
                ? (lang === 'ru' ? 'По подкатегориям' : 'By subcategory')
                : (lang === 'ru' ? 'Общие категории' : 'Main categories')}
            </button>
          )}

          <div className="flex items-center bg-[#0d1117] border border-[#30363d] p-0.5 rounded-lg">
            <button
              onClick={() => setViewMode('donut')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'donut' ? 'bg-emerald-500/20 text-emerald-400' : 'text-neutral-400 hover:text-neutral-200'
              }`}
              title={lang === 'ru' ? 'Круговая диаграмма' : 'Donut Chart'}
            >
              <PieChartIcon className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('bars')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'bars' ? 'bg-emerald-500/20 text-emerald-400' : 'text-neutral-400 hover:text-neutral-200'
              }`}
              title={lang === 'ru' ? 'Рейтинг категорий' : 'Ranked List'}
            >
              <BarChart3 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'donut' ? (
        <div className="flex flex-col gap-4">
          {/* Donut Chart with Interactive Center */}
          <div className="relative w-full h-[220px] flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={88}
                  paddingAngle={2}
                  dataKey="value"
                  stroke="#161b22"
                  strokeWidth={2}
                  onMouseEnter={(_, index) => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                  onClick={(_, index) => setActiveIndex(prev => prev === index ? null : index)}
                >
                  {chartData.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={entry.color}
                      opacity={activeIndex === null || activeIndex === index ? 1 : 0.45}
                      style={{
                        outline: 'none',
                        cursor: 'pointer',
                        transition: 'opacity 0.2s ease, transform 0.2s ease'
                      }}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>

            {/* Centered Dynamic Data Info (only in center, no overlapping floating tooltips) */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
              {activeItem ? (
                <motion.div 
                  key={`active-${activeItem.name}`}
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.15 }}
                  className="flex flex-col items-center max-w-[130px]"
                >
                  <div className="flex items-center gap-1.5 max-w-full justify-center">
                    <span 
                      className="w-2 h-2 rounded-full shrink-0" 
                      style={{ backgroundColor: activeItem.color }} 
                    />
                    <span className="text-[11px] text-neutral-300 font-medium truncate" title={activeItem.name}>
                      {activeItem.name}
                    </span>
                  </div>
                  <span className={`text-lg font-bold font-mono leading-tight ${type === 'expense' ? 'text-red-400' : 'text-emerald-400'}`}>
                    {activeItem.pct.toFixed(1)}%
                  </span>
                  <span className="text-[11px] text-neutral-200 font-mono font-semibold truncate w-full">
                    {formatMoney(activeItem.value, currency, lang)}
                  </span>
                  {activeItem.isOther && (
                    <span className="text-[9px] text-neutral-500 mt-0.5">
                      {lang === 'ru' ? `${activeItem.subCount} категорий` : `${activeItem.subCount} items`}
                    </span>
                  )}
                </motion.div>
              ) : (
                <div className="flex flex-col items-center max-w-[130px]">
                  <span className="text-[10px] uppercase tracking-wider text-neutral-500 font-semibold">
                    {lang === 'ru' ? 'Всего' : 'Total'}
                  </span>
                  <span className="text-sm sm:text-base font-bold font-mono text-neutral-100 leading-tight">
                    {formatMoney(totalAmount, currency, lang)}
                  </span>
                  <span className="text-[10px] text-neutral-400 mt-0.5">
                    {type === 'balance'
                      ? (lang === 'ru' ? 'По счетам' : 'By account')
                      : `${data.length} ${lang === 'ru' ? 'категорий' : 'categories'}`}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* High-Readability Ranked Breakdown Legend */}
          <div className="flex flex-col gap-1.5 max-h-[190px] overflow-y-auto compact-scrollbar pr-1">
            {detailedList.map((item, idx) => {
              const isItemActive = activeItem && activeItem.name === item.name;
              return (
                <div
                  key={idx}
                  onClick={() => {
                    const matchIdx = chartData.findIndex(c => c.name === item.name || (c.isOther && idx >= 5));
                    if (matchIdx !== -1) setActiveIndex(prev => prev === matchIdx ? null : matchIdx);
                  }}
                  onMouseEnter={() => {
                    const matchIdx = chartData.findIndex(c => c.name === item.name || (c.isOther && idx >= 5));
                    if (matchIdx !== -1) setActiveIndex(matchIdx);
                  }}
                  onMouseLeave={() => setActiveIndex(null)}
                  className={`flex items-center justify-between p-2 rounded-xl transition-all cursor-pointer border ${
                    isItemActive
                      ? 'bg-neutral-800/80 border-neutral-600'
                      : 'bg-[#0d1117]/60 border-transparent hover:border-[#30363d] hover:bg-[#0d1117]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span 
                      className="w-2.5 h-2.5 rounded-full shrink-0" 
                      style={{ backgroundColor: item.color }} 
                    />
                    <span className="text-xs font-medium text-neutral-200 truncate" title={item.name}>
                      {item.name}
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-xs font-semibold font-mono text-neutral-100">
                      {formatMoney(item.value, currency, lang)}
                    </span>
                    <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 rounded bg-[#161b22] border border-[#30363d] text-emerald-400 min-w-[42px] text-right">
                      {item.pct.toFixed(1)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Ranked Bars View (High Clarity for many categories) */
        <div className="flex flex-col gap-2.5 overflow-y-auto compact-scrollbar pr-1 max-h-[380px]">
          {detailedList.map((item, idx) => {
            const maxVal = detailedList[0].value || 1;
            const barWidth = Math.min(100, Math.round((item.value / maxVal) * 100));

            return (
              <div key={idx} className="flex flex-col gap-1 p-2 bg-[#0d1117] border border-[#30363d]/60 rounded-xl">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-md bg-[#161b22] border border-[#30363d] flex items-center justify-center font-bold text-[10px] text-neutral-400 shrink-0">
                      {idx + 1}
                    </span>
                    <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="text-neutral-200 font-medium truncate">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-neutral-100 font-semibold font-mono">{formatMoney(item.value, currency, lang)}</span>
                    <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 rounded bg-[#161b22] border border-[#30363d] text-emerald-400">
                      {item.pct.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div className="w-full bg-[#161b22] h-1.5 rounded-full overflow-hidden mt-0.5">
                  <div 
                    className="h-full rounded-full transition-all duration-300"
                    style={{ 
                      width: `${barWidth}%`,
                      backgroundColor: item.color 
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function formatMonthDuration(months: number, lang: string): string {
  const count = Math.max(1, Math.ceil(months));
  if (count < 12) {
    if (lang !== 'ru') return `${count} ${count === 1 ? 'month' : 'months'}`;

    const finalTwoDigits = count % 100;
    const finalDigit = count % 10;
    const unit = finalTwoDigits >= 11 && finalTwoDigits <= 14
      ? 'месяцев'
      : finalDigit === 1
        ? 'месяц'
        : finalDigit >= 2 && finalDigit <= 4
          ? 'месяца'
          : 'месяцев';

    return `${count} ${unit}`;
  }

  const years = Math.floor(count / 12);
  const remainingMonths = count % 12;
  if (lang !== 'ru') {
    const yearText = `${years} ${years === 1 ? 'year' : 'years'}`;
    return remainingMonths > 0
      ? `${yearText} ${remainingMonths} ${remainingMonths === 1 ? 'month' : 'months'}`
      : yearText;
  }

  const finalTwoDigits = years % 100;
  const finalDigit = years % 10;
  const yearUnit = finalTwoDigits >= 11 && finalTwoDigits <= 14
    ? 'лет'
    : finalDigit === 1
      ? 'год'
      : finalDigit >= 2 && finalDigit <= 4
        ? 'года'
        : 'лет';

  return remainingMonths > 0
    ? `${years} ${yearUnit} ${remainingMonths} мес`
    : `${years} ${yearUnit}`;
}

function AnalyticsManager({ 
  accounts, 
  payments, 
  salary, 
  goals, 
  purchases, 
  transactions, 
  categories, 
  t, 
  currency, 
  lang,
  setActiveTab,
  capitalAfterPurchases,
  totalPurchases,
  grossAssets: propGrossAssets,
  totalDebtsAndCredit: propTotalDebtsAndCredit
}: any) {
  if (accounts.length === 0 && payments.length === 0 && !salary && (goals || []).length === 0 && (purchases || []).length === 0 && (transactions || []).length === 0) return null;

  // Detail dropdown states for primary cards
  const [isCapitalDetailOpen, setIsCapitalDetailOpen] = useState(false);
  const [groupExpensesByMainCategory, setGroupExpensesByMainCategory] = useState(false);

  // Period State
  const now = new Date();
  const [periodType, setPeriodType] = useState<OverviewPeriod>('12_months');
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth()); // 0-indexed (0 = Jan, 11 = Dec)
  const [showMonthDropdown, setShowMonthDropdown] = useState(false);

  // Month navigation helpers
  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear(selectedYear - 1);
    } else {
      setSelectedMonth(selectedMonth - 1);
    }
    setPeriodType('month');
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear(selectedYear + 1);
    } else {
      setSelectedMonth(selectedMonth + 1);
    }
    setPeriodType('month');
  };

  const handleResetToCurrentMonth = () => {
    setSelectedYear(now.getFullYear());
    setSelectedMonth(now.getMonth());
    setPeriodType('month');
  };

  const handleSelectPeriod = (period: OverviewPeriod) => {
    if (period === 'month') {
      handleResetToCurrentMonth();
      return;
    }

    if (period === 'previous_month') {
      const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      setSelectedYear(previousMonth.getFullYear());
      setSelectedMonth(previousMonth.getMonth());
      setPeriodType('previous_month');
      return;
    }

    setPeriodType(period);
  };

  const periodOptions: Array<{ value: OverviewPeriod; labelRu: string; labelEn: string }> = [
    { value: 'month', labelRu: 'Текущий месяц', labelEn: 'This month' },
    { value: 'previous_month', labelRu: 'Прошлый месяц', labelEn: 'Previous month' },
    { value: '3_months', labelRu: '3 мес', labelEn: '3 mo' },
    { value: '6_months', labelRu: '6 мес', labelEn: '6 mo' },
    { value: '12_months', labelRu: '12 мес', labelEn: '12 mo' },
    { value: 'all_time', labelRu: 'Всё время', labelEn: 'All time' }
  ];
  const isCurrentMonthSelected = periodType === 'month'
    && selectedYear === now.getFullYear()
    && selectedMonth === now.getMonth();
  const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const isPreviousMonthSelected = periodType === 'previous_month'
    || (periodType === 'month'
      && selectedYear === previousMonth.getFullYear()
      && selectedMonth === previousMonth.getMonth());

  // Determine active start & end dates based on filter
  let periodStartDate: Date;
  let periodEndDate: Date;
  let periodTitleLabel: string;

  if (periodType === 'month' || periodType === 'previous_month') {
    periodStartDate = new Date(selectedYear, selectedMonth, 1, 0, 0, 0);
    periodEndDate = new Date(selectedYear, selectedMonth + 1, 0, 23, 59, 59);
    
    const monthName = periodStartDate.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', { month: 'long', year: 'numeric' });
    periodTitleLabel = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  } else if (periodType === '3_months' || periodType === '6_months' || periodType === '12_months') {
    const monthsBack = periodType === '3_months' ? 2 : periodType === '6_months' ? 5 : 11;
    periodStartDate = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1, 0, 0, 0);
    periodEndDate = new Date(now.getTime());
    periodTitleLabel = periodType === '3_months'
      ? (lang === 'ru' ? 'Последние 3 месяца' : 'Last 3 months')
      : periodType === '6_months'
        ? (lang === 'ru' ? 'Последние 6 месяцев' : 'Last 6 months')
        : (lang === 'ru' ? 'Последние 12 месяцев' : 'Last 12 months');
  } else {
    // all_time
    periodStartDate = new Date(0);
    periodEndDate = new Date(8640000000000000);
    periodTitleLabel = lang === 'ru' ? 'Всё время' : 'All time';
  }

  // Filter transactions for chosen period
  const filteredTxs = (transactions || []).filter((tx: any) => {
    const txTime = new Date(tx.date).getTime();
    return txTime >= periodStartDate.getTime() && txTime <= periodEndDate.getTime();
  });

  const periodExpenses = filteredTxs.filter((tx: any) => tx.type === 'expense' && !tx.isTransfer);
  const periodIncomes = filteredTxs.filter((tx: any) => tx.type === 'income' && !tx.isTransfer);

  const totalActualExpensesPeriod = periodExpenses.reduce((sum: number, tx: any) => sum + tx.amount, 0);
  const totalActualIncomePeriod = periodIncomes.reduce((sum: number, tx: any) => sum + tx.amount, 0);

  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const currentMonthLabel = currentMonthStart.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', { month: 'long', year: 'numeric' });
  const currentMonthExpenseTransactions = (transactions || []).filter((tx: any) => {
    const transactionDate = new Date(tx.date);
    return tx.type === 'expense' && !tx.isTransfer && transactionDate >= currentMonthStart && transactionDate <= now;
  });
  const currentMonthExpenses = currentMonthExpenseTransactions.reduce((sum: number, tx: any) => sum + tx.amount, 0);
  const currentMonthWeekdaySpending = Array.from({ length: 5 }, () => Array<number>(7).fill(0));
  const firstWeekdayOffset = (currentMonthStart.getDay() + 6) % 7;
  currentMonthExpenseTransactions.forEach((tx: any) => {
    const transactionDate = new Date(tx.date);
    // Keep the requested five-row layout by folding a sixth calendar week into row five.
    const weekIndex = Math.min(4, Math.floor((transactionDate.getDate() - 1 + firstWeekdayOffset) / 7));
    const weekdayIndex = (transactionDate.getDay() + 6) % 7;
    currentMonthWeekdaySpending[weekIndex][weekdayIndex] += tx.amount;
  });
  const currentMonthSpendingCells = currentMonthWeekdaySpending.reduce((cells, week) => cells.concat(week), [] as number[]);
  const currentMonthSpendingMax = Math.max(...currentMonthSpendingCells);
  const currentMonthSpendingMin = Math.min(...currentMonthSpendingCells);

  const mandatoryExpenseCategoryIds = new Set([
    'exp_rent',
    'exp_supermarkets',
    'exp_public_transport',
    'exp_utilities',
    'exp_health',
    'exp_pharmacy',
    'exp_doctors',
    'exp_education'
  ]);
  const mandatoryExpenseCategoryNames = new Set([
    'cat_rent',
    'cat_supermarkets',
    'cat_public_transport',
    'cat_utilities',
    'cat_health',
    'cat_pharmacy',
    'cat_doctors',
    'cat_education'
  ]);
  const currentMonthMandatoryExpenses = currentMonthExpenseTransactions.reduce((sum: number, tx: any) => {
    const category = (categories || []).find((item: any) => item.id === tx.categoryId);
    return category && (mandatoryExpenseCategoryIds.has(category.id) || mandatoryExpenseCategoryNames.has(category.name))
      ? sum + tx.amount
      : sum;
  }, 0);
  const currentMonthDiscretionaryExpenses = Math.max(0, currentMonthExpenses - currentMonthMandatoryExpenses);
  const currentMonthMandatoryPercentage = currentMonthExpenses > 0
    ? Math.round(currentMonthMandatoryExpenses / currentMonthExpenses * 100)
    : 0;
  const currentMonthDiscretionaryPercentage = 100 - currentMonthMandatoryPercentage;

  const recentMonthsStart = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  const recentTransactions = (transactions || []).filter((tx: any) => {
    const transactionDate = new Date(tx.date);
    return !tx.isTransfer && transactionDate >= recentMonthsStart && transactionDate <= now;
  });
  const recentIncomeMonthsWithData = new Set(recentTransactions
    .filter((tx: any) => tx.type === 'income')
    .map((tx: any) => {
    const transactionDate = new Date(tx.date);
    return transactionDate.getFullYear() * 12 + transactionDate.getMonth();
  })).size;
  const recentIncomeTotal = recentTransactions
    .filter((tx: any) => tx.type === 'income')
    .reduce((sum: number, tx: any) => sum + tx.amount, 0);
  const averageMonthlyIncome = Math.round(recentIncomeTotal / Math.max(1, Math.min(3, recentIncomeMonthsWithData)));

  // Monthly deposit interest
  const totalMonthlyInterest = accounts.reduce((sum: number, acc: any) => {
    if ((acc.type === 'deposit' || acc.type === 'savings') && acc.interestRate) {
      return sum + (acc.balance * (acc.interestRate / 100) / 12);
    }
    return sum;
  }, 0);

  // Payments obligations
  const paymentData: any[] = payments.reduce((acc: any[], p: any) => {
    if (!p.isActive) return acc;
    let amount = p.amount;
    if (p.recurrence === 'yearly') amount = amount / 12;
    if (p.recurrence === 'weekly') amount = amount * 52 / 12;
    if (amount <= 0) return acc;
    acc.push({ name: p.name, value: amount });
    return acc;
  }, []);

  const totalMonthlyPlannedObligations = paymentData.reduce((sum: number, p: any) => sum + p.value, 0);

  // Goal data
  const goalData: any[] = (goals || []).map((g: any) => ({
    name: g.name,
    value: g.monthlyContribution || 0,
    target: g.targetAmount || 0,
    saved: g.savedAmount || 0,
    createdAt: g.createdAt,
    startingSavedAmount: g.startingSavedAmount
  }));

  const totalGoalContributions = goalData.reduce((sum: number, g: any) => sum + g.value, 0);

  // Planned Baseline Monthly Figures
  const totalMonthlySalaryIncome = salary + totalMonthlyInterest;
  const plannedMonthlyFreeCash = Math.max(0, totalMonthlySalaryIncome - totalMonthlyPlannedObligations - totalGoalContributions);

  // Dynamic Free Cash & Safe Spend for Current Month
  const currentMonthSafeRemaining = Math.max(0, plannedMonthlyFreeCash - currentMonthExpenses);

  // Capital & Real Asset Distribution (strictly real money accounts, excluding credit cards and loans)
  const accountBalances = accounts
    .filter((a: any) => a.balance > 0 && a.type !== 'debt' && a.type !== 'credit')
    .map((a: any) => ({ name: a.name, value: a.balance }))
    .sort((a, b) => b.value - a.value);
    
  const totalCreditDebt = accounts
    .filter((a: any) => a.type === 'credit')
    .reduce((sum: number, a: any) => {
      const limit = a.creditLimit !== undefined && a.creditLimit !== null && a.creditLimit > 0 ? a.creditLimit : a.balance;
      const debtFromLimit = Math.max(0, limit - a.balance);
      const negDebt = a.balance < 0 ? Math.abs(a.balance) : 0;
      return sum + Math.max(debtFromLimit, negDebt);
    }, 0);

  // Real money currently available: checking, savings, deposit, cash, crypto
  const ownAssets = accounts.filter((a: any) => a.type !== 'debt' && a.type !== 'credit').reduce((s: number, a: any) => s + (a.balance > 0 ? a.balance : 0), 0);
  const totalAssets = ownAssets;
  const totalDebts = accounts.filter((a: any) => a.type === 'debt').reduce((s: number, a: any) => s + Math.abs(a.balance), 0);
  // Capital strictly counts real money available right now: no credit limits, cards or debts added or subtracted
  const netWorth = ownAssets;
  const freeCashPercentage = netWorth > 0
    ? Math.round((currentMonthSafeRemaining / netWorth) * 100)
    : 0;
  const monthlyFreeCashOverrun = Math.max(0, currentMonthExpenses - plannedMonthlyFreeCash);
  const monthlyFreeCashOverrunPercentage = plannedMonthlyFreeCash > 0
    ? monthlyFreeCashOverrun / plannedMonthlyFreeCash * 100
    : null;
  const isMonthlyFreeCashOverrun = plannedMonthlyFreeCash > 0 && currentMonthExpenses > plannedMonthlyFreeCash;
  const freeCashMetricValue = currentMonthSafeRemaining > 0
    ? `${freeCashPercentage}%`
    : plannedMonthlyFreeCash <= 0
      ? '—'
      : isMonthlyFreeCashOverrun
      ? `+${Math.max(0.01, Math.round((monthlyFreeCashOverrunPercentage || 0) * 100) / 100).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits: 2 })}%`
        : '100%';
  const freeCashMetricLabel = currentMonthSafeRemaining > 0
    ? (lang === 'ru' ? 'Свободно от капитала' : 'Available relative to capital')
    : plannedMonthlyFreeCash <= 0
      ? (lang === 'ru' ? 'Нет планового свободного остатка' : 'No planned monthly free cash')
      : isMonthlyFreeCashOverrun
        ? (lang === 'ru' ? 'Превышение месячного свободного остатка' : 'Monthly free cash exceeded')
        : (lang === 'ru' ? 'Месячный свободный остаток исчерпан' : 'Monthly free cash used');
  const freeCashMetricDetail = currentMonthSafeRemaining > 0
    ? formatMoney(currentMonthSafeRemaining, currency, lang)
    : isMonthlyFreeCashOverrun
      ? `${lang === 'ru' ? 'Перерасход:' : 'Overrun:'} ${formatMoney(monthlyFreeCashOverrun, currency, lang)}`
      : plannedMonthlyFreeCash <= 0 && currentMonthExpenses > 0
        ? `${lang === 'ru' ? 'Потрачено:' : 'Spent:'} ${formatMoney(currentMonthExpenses, currency, lang)}`
        : formatMoney(0, currency, lang);

  const effectiveGrossAssets = totalAssets;
  const effectiveTotalDebtsAndCredit = totalCreditDebt + totalDebts;

  const totalPurchasesAmount = totalPurchases !== undefined 
    ? totalPurchases 
    : ((purchases || []).reduce((sum: number, p: any) => sum + (p.price || p.amount || 0), 0));
  const effectiveCapitalAfterPurchases = capitalAfterPurchases !== undefined 
    ? capitalAfterPurchases 
    : (netWorth - totalPurchasesAmount);

  // Liquid assets (cash, checking, savings) for runway calculation
  const liquidAssets = accounts
    .filter((a: any) => ['checking', 'savings', 'cash'].includes(a.type) && a.balance > 0)
    .reduce((s: number, a: any) => s + a.balance, 0);

  const runwayPeriodStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const runwayObservedMonths = new Set<number>();
  let runwayExpenseTotal = 0;
  (transactions || []).forEach((tx: any) => {
    const transactionDate = new Date(tx.date);
    if (tx.isTransfer || transactionDate < runwayPeriodStart || transactionDate > now) return;
    runwayObservedMonths.add(transactionDate.getFullYear() * 12 + transactionDate.getMonth());
    if (tx.type === 'expense') runwayExpenseTotal += tx.amount;
  });
  const runwayMonthCount = runwayObservedMonths.size > 0
    ? now.getFullYear() * 12 + now.getMonth() - Math.min(...runwayObservedMonths) + 1
    : 0;
  const averageMonthlyRunwayExpense = runwayMonthCount > 0 ? runwayExpenseTotal / runwayMonthCount : 0;

  // Expense By Category for chosen period
  const expenseByCategoryMap = periodExpenses.reduce((acc: any, tx: any) => {
    const cat = (categories || []).find((c: any) => c.id === tx.categoryId);
    const parentCategory = cat?.parentId
      ? (categories || []).find((category: any) => category.id === cat.parentId)
      : undefined;
    const displayCategory = groupExpensesByMainCategory && parentCategory ? parentCategory : cat;
    const catName = displayCategory ? (t(displayCategory.name) || displayCategory.name) : (lang === 'ru' ? 'Прочее' : 'Other');
    acc[catName] = (acc[catName] || 0) + tx.amount;
    return acc;
  }, {});
  
  const expenseByCategory = Object.keys(expenseByCategoryMap)
    .map(key => ({ name: key, value: expenseByCategoryMap[key] }))
    .sort((a, b) => b.value - a.value);

  // Income By Category for chosen period - STRICTLY FROM TRANSACTIONS IN PERIOD
  const incomeByCategoryMap = periodIncomes.reduce((acc: any, tx: any) => {
    const cat = (categories || []).find((c: any) => c.id === tx.categoryId);
    const catName = cat ? (t(cat.name) || cat.name) : (lang === 'ru' ? 'Основной доход' : 'Base income');
    acc[catName] = (acc[catName] || 0) + tx.amount;
    return acc;
  }, {});

  const incomeByCategory = Object.keys(incomeByCategoryMap)
    .map(key => ({ name: key, value: incomeByCategoryMap[key] }))
    .sort((a, b) => b.value - a.value);

  const totalEffectiveIncome = totalActualIncomePeriod;

  // Smart KPIs
  const runwayMonthlyBurn = averageMonthlyRunwayExpense || totalMonthlyPlannedObligations;
  const financialRunwayMonths = runwayMonthlyBurn > 0 ? liquidAssets / runwayMonthlyBurn : 0;

  // Savings rate calculation based strictly on chosen period transactions
  const hasPeriodIncome = totalActualIncomePeriod > 0;
  const periodActualSaved = totalActualIncomePeriod - totalActualExpensesPeriod;
  const savingsRate = hasPeriodIncome 
    ? (periodActualSaved > 0 ? Math.min(100, Math.round((periodActualSaved / totalActualIncomePeriod) * 100)) : 0)
    : null;

  const monthOptions = [
    { value: 0, nameRu: 'Январь', nameEn: 'January' },
    { value: 1, nameRu: 'Февраль', nameEn: 'February' },
    { value: 2, nameRu: 'Март', nameEn: 'March' },
    { value: 3, nameRu: 'Апрель', nameEn: 'April' },
    { value: 4, nameRu: 'Май', nameEn: 'May' },
    { value: 5, nameRu: 'Июнь', nameEn: 'June' },
    { value: 6, nameRu: 'Июль', nameEn: 'July' },
    { value: 7, nameRu: 'Август', nameEn: 'August' },
    { value: 8, nameRu: 'Сентябрь', nameEn: 'September' },
    { value: 9, nameRu: 'Октябрь', nameEn: 'October' },
    { value: 10, nameRu: 'Ноябрь', nameEn: 'November' },
    { value: 11, nameRu: 'Декабрь', nameEn: 'December' },
  ];

  return (
    <div className="flex flex-col gap-6 w-full">
      
      {/* Current metrics are independent of the selected analytics period. */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
        <DashboardCard
          title={lang === 'ru' ? 'Капитал' : 'Capital'}
          amount={netWorth}
          currency={currency}
          lang={lang}
          icon={<Wallet className="w-4 h-4 text-emerald-400" />}
          isClickable
          compactLayout
          onClick={() => setIsCapitalDetailOpen(!isCapitalDetailOpen)}
          isDetailOpen={isCapitalDetailOpen}
          detailsContent={
            <div className="mt-3 pt-2.5 border-t border-[#30363d]/60 flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between text-neutral-400">
                <span>{lang === 'ru' ? 'Счета, вклады и наличные:' : 'Accounts, deposits & cash:'}</span>
                <span className="font-mono font-semibold text-emerald-400">+{formatMoney(effectiveGrossAssets, currency, lang)}</span>
              </div>
              {effectiveTotalDebtsAndCredit > 0 && (
                <div className="flex items-center justify-between text-neutral-400">
                  <span>{lang === 'ru' ? 'Кредиты и карты (учитываются отдельно):' : 'Credit & debts (tracked separately):'}</span>
                  <span className="font-mono text-neutral-400">{formatMoney(effectiveTotalDebtsAndCredit, currency, lang)}</span>
                </div>
              )}
              {totalPurchasesAmount > 0 && (
                <div className="flex items-center justify-between text-neutral-400">
                  <span>{lang === 'ru' ? 'Запланированные покупки:' : 'Planned purchases:'}</span>
                  <span className="font-mono text-amber-400">-{formatMoney(totalPurchasesAmount, currency, lang)}</span>
                </div>
              )}
              {totalPurchasesAmount > 0 && (
                <div className="flex items-center justify-between text-neutral-300 font-medium pt-1 border-t border-[#30363d]/40">
                  <span>{lang === 'ru' ? 'Остаток после покупок:' : 'After purchases:'}</span>
                  <span className="font-mono text-emerald-400 font-semibold">{formatMoney(effectiveCapitalAfterPurchases, currency, lang)}</span>
                </div>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); setActiveTab?.('accounts'); }}
                className="mt-1 text-[11px] text-neutral-300 hover:text-white font-medium flex items-center justify-center gap-1.5 py-1.5 bg-[#0d1117] rounded-lg border border-[#30363d] hover:border-neutral-500 transition-colors"
              >
                <span>{lang === 'ru' ? 'Управление счетами' : 'Manage accounts'}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          }
        />

        <div className={`${tokens.components.card} p-4 sm:p-5 flex flex-col gap-3 min-w-0`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="shrink-0 text-blue-400 p-1.5 bg-[#0d1117] rounded-lg border border-[#30363d]/60">
              <Briefcase className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-xs text-neutral-300 uppercase tracking-wider leading-snug">
              {lang === 'ru' ? 'Среднемесячный доход (3 мес)' : 'Average monthly income (3 mo)'}
            </h3>
          </div>
          <div>
            <div className={`${tokens.typography.kpiPrimary} leading-tight whitespace-nowrap text-emerald-400`}>
              +{formatMoney(averageMonthlyIncome, currency, lang)}<span className="text-sm text-neutral-400">/{lang === 'ru' ? 'мес' : 'mo'}</span>
            </div>
          </div>
        </div>

        <div className={`${tokens.components.card} p-4 sm:p-5 flex flex-col gap-3 min-w-0`}>
          <div className="dashboard-card-header flex items-center justify-between gap-2">
            <div className="dashboard-card-heading flex items-center gap-2.5 min-w-0">
              <div className="shrink-0 text-emerald-400 p-1.5 bg-[#0d1117] rounded-lg border border-[#30363d]/60">
                <TrendingUp className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-xs text-neutral-300 uppercase tracking-wider leading-snug truncate">
                {lang === 'ru' ? 'Свободный остаток' : 'Free Cash'}
              </h3>
            </div>
          </div>
          <div className="flex flex-col">
            <div className={`${tokens.typography.kpiPrimary} leading-tight whitespace-nowrap ${
              isMonthlyFreeCashOverrun ? 'text-red-400' : currentMonthSafeRemaining > 0 ? 'text-emerald-400' : 'text-neutral-200'
            }`}>
              {freeCashMetricValue}
            </div>
            <span className={`${tokens.typography.secondary} mt-1.5 leading-snug`}>
              {freeCashMetricLabel}
            </span>
            <span className="text-xs text-neutral-500 mt-1">
              {freeCashMetricDetail}
            </span>
          </div>
        </div>
      </div>

      {(totalMonthlyPlannedObligations > 0 || totalMonthlyInterest > 0 || runwayMonthlyBurn > 0 || currentMonthExpenses > 0) && (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-sm font-semibold uppercase tracking-wider text-neutral-400">
              {lang === 'ru' ? 'Постоянные финансовые ориентиры' : 'Ongoing Financial Indicators'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {totalMonthlyPlannedObligations > 0 && (
              <div
                onClick={() => setActiveTab?.('payments')}
                className="flex flex-col p-4 bg-[#161b22] border border-[#30363d] rounded-2xl relative overflow-hidden group hover:border-red-500/40 cursor-pointer transition-all justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-neutral-400">{t('obligations')}</span>
                    <div className="p-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20">
                      <CalendarDays className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-2">
                    <span className="text-lg sm:text-xl font-bold tracking-tight text-white font-mono">
                      {formatMoney(totalMonthlyPlannedObligations, currency, lang)}
                    </span>
                  </div>
                </div>
                <div className="mt-2.5 pt-2 border-t border-[#30363d]/50 flex items-center justify-between text-xs text-neutral-500 group-hover:text-neutral-400">
                  <span className="truncate">{paymentData.length} {lang === 'ru' ? 'регулярных платежей' : 'regular bills'}</span>
                  <ArrowRight className="w-3 h-3 text-red-400 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>
            )}

            {totalMonthlyInterest > 0 && (
              <div
                onClick={() => setActiveTab?.('accounts')}
                className="flex flex-col p-4 bg-[#161b22] border border-[#30363d] rounded-2xl relative overflow-hidden group hover:border-teal-500/40 cursor-pointer transition-all justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-neutral-400">
                      {lang === 'ru' ? 'Пассивный доход' : 'Monthly Yield'}
                    </span>
                    <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20">
                      <PiggyBank className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="text-lg sm:text-xl font-bold tracking-tight text-teal-400 font-mono">
                      +{formatMoney(Math.round(totalMonthlyInterest), currency, lang)}
                    </span>
                    <span className="text-xs text-neutral-400 font-medium">/ {lang === 'ru' ? 'мес' : 'mo'}</span>
                  </div>
                </div>
                <div className="mt-2.5 pt-2 border-t border-[#30363d]/50 flex items-center justify-between text-xs text-neutral-500 group-hover:text-neutral-400">
                  <span className="truncate">{lang === 'ru' ? 'По вкладам и счетам' : 'From deposits & savings'}</span>
                  <ArrowRight className="w-3 h-3 text-teal-400 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>
            )}

            {runwayMonthlyBurn > 0 && (
              <div className="flex flex-col p-4 bg-[#161b22] border border-[#30363d] rounded-2xl relative overflow-hidden group hover:border-emerald-500/40 transition-all justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-neutral-400">{t('financial_runway')}</span>
                    <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-lg sm:text-xl font-bold tracking-tight text-white font-mono">
                      {financialRunwayMonths >= 100 ? '99+' : financialRunwayMonths.toFixed(1)}
                    </span>
                    <span className="text-xs text-neutral-400 font-medium">{t('months')}</span>
                  </div>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 mt-2 leading-relaxed">
                    {formatMoney(liquidAssets, currency, lang)} {lang === 'ru' ? 'ликвидных' : 'liquid'}
                  </p>
                  <p className="text-xs text-neutral-500 leading-relaxed">
                    {averageMonthlyRunwayExpense > 0
                      ? `${lang === 'ru' ? 'Ср. расход:' : 'Avg. spend:'} ${formatMoney(runwayMonthlyBurn, currency, lang)}/${lang === 'ru' ? 'мес' : 'mo'}`
                      : `${lang === 'ru' ? 'Платежи:' : 'Bills:'} ${formatMoney(runwayMonthlyBurn, currency, lang)}/${lang === 'ru' ? 'мес' : 'mo'}`}
                  </p>
                  <div className="mt-2 w-full bg-[#0d1117] h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-500 h-full rounded-full transition-all"
                      style={{ width: `${Math.min(100, (financialRunwayMonths / 12) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {currentMonthExpenses > 0 && (
              <div className="flex flex-col p-4 bg-[#161b22] border border-[#30363d] rounded-2xl gap-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-medium text-neutral-300">
                      {lang === 'ru' ? 'Структура расходов' : 'Spending Structure'}
                    </span>
                    <p className="mt-0.5 text-xs text-neutral-500">{currentMonthLabel}</p>
                  </div>
                  <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
                    <PieChartIcon className="w-4 h-4" />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-neutral-400">{lang === 'ru' ? 'Обязательные' : 'Essential'}</span>
                    <span className="text-emerald-300 font-mono text-right">
                      {currentMonthMandatoryPercentage}% · {formatMoney(currentMonthMandatoryExpenses, currency, lang)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-neutral-400">{lang === 'ru' ? 'Свободные' : 'Discretionary'}</span>
                    <span className="text-blue-300 font-mono text-right">
                      {currentMonthDiscretionaryPercentage}% · {formatMoney(currentMonthDiscretionaryExpenses, currency, lang)}
                    </span>
                  </div>
                  <div
                    className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#0d1117]"
                    role="img"
                    aria-label={`${lang === 'ru' ? 'Обязательные расходы' : 'Essential expenses'} ${currentMonthMandatoryPercentage}%, ${lang === 'ru' ? 'свободные' : 'discretionary'} ${currentMonthDiscretionaryPercentage}%`}
                  >
                    <div className="h-full bg-emerald-500" style={{ width: `${currentMonthMandatoryPercentage}%` }} />
                    <div className="h-full bg-blue-500" style={{ width: `${currentMonthDiscretionaryPercentage}%` }} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="h-px bg-[#30363d]/70" />

      <div className="flex flex-col gap-3 p-3.5 sm:p-4 bg-[#161b22] border border-[#30363d] rounded-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto compact-scrollbar pb-1">
            {periodOptions.map(option => {
              const isSelected = option.value === 'month'
                ? isCurrentMonthSelected
                : option.value === 'previous_month'
                  ? isPreviousMonthSelected
                  : periodType === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectPeriod(option.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                    isSelected
                      ? 'bg-emerald-500 text-neutral-950 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                      : 'bg-[#0d1117] border border-[#30363d] text-neutral-300 hover:text-white hover:border-neutral-500'
                  }`}
                >
                  {lang === 'ru' ? option.labelRu : option.labelEn}
                </button>
              );
            })}
          </div>

          {(periodType === 'month' || periodType === 'previous_month') && (
            <div className="flex items-center bg-[#0d1117] border border-[#30363d] rounded-xl p-1 self-start lg:self-auto">
              <button
                onClick={handlePrevMonth}
                className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors"
                title={lang === 'ru' ? 'Предыдущий месяц' : 'Previous month'}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="relative">
                <button
                  onClick={() => setShowMonthDropdown(!showMonthDropdown)}
                  className="px-3 py-1 text-xs font-semibold text-neutral-200 hover:text-emerald-400 flex items-center gap-1.5 transition-colors"
                >
                  <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {monthOptions[selectedMonth][lang === 'ru' ? 'nameRu' : 'nameEn']} {selectedYear}
                  </span>
                  <ChevronDown className="w-3 h-3 opacity-60" />
                </button>

                {showMonthDropdown && (
                  <div className="absolute right-0 top-full mt-2 w-56 bg-[#161b22] border border-[#30363d] rounded-xl shadow-2xl p-2 z-50">
                    <div className="flex items-center justify-between px-2 py-1 mb-2 border-b border-[#30363d]">
                      <span className="text-xs font-bold text-neutral-300">{lang === 'ru' ? 'Выберите месяц' : 'Select Month'}</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setSelectedYear(selectedYear - 1);
                            setPeriodType('month');
                          }}
                          className="px-1.5 py-0.5 text-xs text-neutral-400 hover:text-white bg-[#0d1117] rounded"
                        >
                          -1
                        </button>
                        <span className="text-xs font-mono font-bold text-emerald-400">{selectedYear}</span>
                        <button
                          onClick={() => {
                            setSelectedYear(selectedYear + 1);
                            setPeriodType('month');
                          }}
                          className="px-1.5 py-0.5 text-xs text-neutral-400 hover:text-white bg-[#0d1117] rounded"
                        >
                          +1
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1 max-h-48 overflow-y-auto compact-scrollbar">
                      {monthOptions.map((month) => (
                        <button
                          key={month.value}
                          onClick={() => {
                            setSelectedMonth(month.value);
                            setPeriodType('month');
                            setShowMonthDropdown(false);
                          }}
                          className={`text-left text-xs px-2.5 py-1.5 rounded-lg transition-colors ${
                            selectedMonth === month.value
                              ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                              : 'text-neutral-300 hover:bg-neutral-800'
                          }`}
                        >
                          {month[lang === 'ru' ? 'nameRu' : 'nameEn']}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={handleNextMonth}
                className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors"
                title={lang === 'ru' ? 'Следующий месяц' : 'Next month'}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {filteredTxs.length === 0 && (
        <p className="px-1 text-xs text-neutral-500">
          {lang === 'ru' ? 'Нет операций за период' : 'No transactions for this period'}
        </p>
      )}

      {/* 2. Financial Indicators */}
      {(savingsRate !== null || expenseByCategory.length > 0 || incomeByCategory.length > 0 || currentMonthExpenses > 0) && (
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
            {lang === 'ru' ? 'Аналитика периода' : 'Period Analytics'}
          </span>
        </div>

        <div className="flex flex-col gap-3.5">
          {savingsRate !== null && <div className="flex flex-col p-4 bg-[#161b22] border border-[#30363d] rounded-2xl relative overflow-hidden group hover:border-blue-500/40 transition-all justify-between sm:max-w-xl">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-400">{t('savings_rate')}</span>
                <div className={`p-1.5 rounded-lg border ${
                  savingsRate === null 
                    ? 'bg-neutral-800 text-neutral-400 border-neutral-700' 
                    : savingsRate <= 0 
                      ? 'bg-red-500/10 text-red-400 border-red-500/20' 
                      : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                }`}>
                  <Zap className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className={`text-base sm:text-lg font-bold tracking-tight font-mono ${
                  savingsRate === null 
                    ? 'text-neutral-400' 
                    : savingsRate <= 0 
                      ? 'text-red-400' 
                      : savingsRate >= 20 
                        ? 'text-emerald-400' 
                        : 'text-blue-400'
                }`}>
                  {savingsRate !== null ? `${savingsRate}%` : '—'}
                </span>
                <span className={`text-xs font-medium ${
                  savingsRate === null 
                    ? 'text-neutral-500' 
                    : savingsRate <= 0 
                      ? 'text-red-400' 
                      : savingsRate >= 20 
                        ? 'text-emerald-400' 
                        : 'text-neutral-400'
                }`}>
                  {savingsRate === null 
                    ? (lang === 'ru' ? 'Нет доходов' : 'No income') 
                    : savingsRate <= 0 
                      ? (lang === 'ru' ? 'Дефицит' : 'Deficit') 
                      : savingsRate >= 20 
                        ? (lang === 'ru' ? 'Отлично' : 'Great') 
                        : (lang === 'ru' ? 'Стандарт' : 'Normal')}
                </span>
              </div>
            </div>
            <div>
              <p className="text-[11px] text-neutral-500 mt-2 leading-relaxed truncate">
                {savingsRate === null 
                  ? (lang === 'ru' ? 'За выбранный период доходов не поступало' : 'No income in this period') 
                  : t('savings_rate_desc')}
              </p>
              <div className="mt-2 w-full bg-[#0d1117] h-1.5 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all ${
                    savingsRate === null || savingsRate <= 0 ? 'bg-red-500/40' : 'bg-blue-500'
                  }`}
                  style={{ width: `${savingsRate !== null && savingsRate > 0 ? Math.min(100, savingsRate) : 0}%` }}
                />
              </div>
            </div>
          </div>}

          {(expenseByCategory.length > 0 || incomeByCategory.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {expenseByCategory.length > 0 && <SmartPieChart
                title={t('expenses_by_cat') || (lang === 'ru' ? 'Расходы по категориям' : 'Expenses by Category')}
                data={expenseByCategory}
                totalAmount={totalActualExpensesPeriod}
                currency={currency}
                lang={lang}
                type="expense"
                emptyIcon={ShoppingBag}
                emptyMessage={lang === 'ru' ? `За период «${periodTitleLabel}» расходов не найдено.` : `No expenses found for ${periodTitleLabel}.`}
                t={t}
                groupByMainCategory={groupExpensesByMainCategory}
                onToggleGroupByMainCategory={() => setGroupExpensesByMainCategory(value => !value)}
              />}

              {incomeByCategory.length > 0 && <SmartPieChart
                title={t('income_by_cat') || (lang === 'ru' ? 'Источники доходов' : 'Income Sources')}
                data={incomeByCategory}
                totalAmount={totalEffectiveIncome}
                currency={currency}
                lang={lang}
                type="income"
                emptyIcon={Briefcase}
                emptyMessage={lang === 'ru' ? `За период «${periodTitleLabel}» доходов не найдено.` : `No income recorded for ${periodTitleLabel}.`}
                t={t}
              />}
            </div>
          )}

          <section className="flex flex-col gap-3 p-4 sm:p-5 bg-[#161b22] border border-[#30363d] rounded-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-neutral-100">
                  {lang === 'ru' ? 'Траты по дням недели' : 'Spending by Weekday'}
                </h3>
                <p className="mt-0.5 text-xs text-neutral-400">{currentMonthLabel}</p>
              </div>
            </div>

            {currentMonthExpenses > 0 ? (
              <>
                <div className="grid w-full max-w-2xl grid-cols-[2.5rem_repeat(7,minmax(0,1fr))] gap-0.5 sm:gap-1">
                  <span className="text-center text-[9px] text-neutral-500 sm:text-[10px]">
                    {lang === 'ru' ? 'Нед.' : 'Wk'}
                  </span>
                  {(lang === 'ru' ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']).map(day => (
                    <span key={day} className="text-center text-[10px] sm:text-xs font-medium text-neutral-400">{day}</span>
                  ))}

                  {currentMonthWeekdaySpending.map((week, weekIndex) => (
                    <React.Fragment key={weekIndex}>
                      <span className="flex items-center text-[10px] sm:text-xs text-neutral-500">
                        {weekIndex + 1}
                      </span>
                      {week.map((amount, weekdayIndex) => {
                        const intensity = currentMonthSpendingMax > 0 && amount > 0
                          ? 0.18 + (amount / currentMonthSpendingMax) * 0.72
                          : 0.04;
                        const weekdayLabel = lang === 'ru'
                          ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][weekdayIndex]
                          : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][weekdayIndex];
                        const compactAmount = amount >= 1_000_000
                          ? `${(amount / 1_000_000).toFixed(1)}${lang === 'ru' ? 'м' : 'm'}`
                          : amount >= 1_000
                            ? `${Math.round(amount / 1_000)}${lang === 'ru' ? 'к' : 'k'}`
                            : Math.round(amount).toString();

                        return (
                          <div
                            key={weekdayIndex}
                            title={`${weekIndex + 1}${lang === 'ru' ? '-я неделя' : ' week'} • ${weekdayLabel}: ${formatMoney(amount, currency, lang)}`}
                            className="flex h-7 min-w-0 items-center justify-center rounded-sm border border-[#30363d]/70 px-0.5 text-[9px] font-medium tabular-nums text-emerald-50 sm:h-10 sm:text-[11px]"
                            style={{ backgroundColor: `rgba(16, 185, 129, ${intensity})` }}
                          >
                            {amount > 0 ? compactAmount : ''}
                          </div>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[10px] text-neutral-400 sm:text-xs">
                  <span>{lang === 'ru' ? 'Мин.' : 'Min'}: {formatMoney(currentMonthSpendingMin, currency, lang)}</span>
                  <div className="h-2 w-24 rounded-full bg-gradient-to-r from-[#30363d] via-emerald-700 to-emerald-400" />
                  <span>{lang === 'ru' ? 'Макс.' : 'Max'}: {formatMoney(currentMonthSpendingMax, currency, lang)}</span>
                </div>
              </>
            ) : (
              <p className="text-xs text-neutral-500">
                {lang === 'ru' ? 'Нет расходов за текущий месяц' : 'No expenses this month'}
              </p>
            )}
          </section>

        </div>
      </div>
      )}

      {/* 4. Goals Progress Summary */}
      {goalData.length > 0 && <div className="grid grid-cols-1 gap-4 sm:gap-6">
        {/* Goals Progress Summary */}
        <section className={`${tokens.components.card} p-5 flex flex-col justify-between`}>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className={tokens.typography.cardTitle}>{t('goals_progress_summary')}</h3>
              <p className={tokens.typography.secondary}>{`${goalData.length} ${lang === 'ru' ? 'активных целей' : 'active goals'}`}</p>
            </div>
            <button 
              onClick={() => setActiveTab?.('purchases')}
              className="text-xs text-emerald-400 hover:text-emerald-300 transition-colors font-medium flex items-center gap-1"
            >
              <span>{lang === 'ru' ? 'Все цели' : 'All goals'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

            <div className="flex flex-col gap-3.5 mt-1">
              {goalData.slice(0, 4).map((g, idx) => {
                const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
                const goalCreatedAt = Date.parse(g.createdAt);
                const elapsedMonths = Number.isFinite(goalCreatedAt)
                  ? Math.max(0, (now.getTime() - goalCreatedAt) / (30.436875 * 24 * 60 * 60 * 1000))
                  : 0;
                const savedSinceStart = g.saved - (g.startingSavedAmount ?? g.saved);
                const monthlySavingPace = elapsedMonths > 0 ? savedSinceStart / elapsedMonths : 0;
                let forecastText: string;

                if (g.target > 0 && g.saved >= g.target) {
                  forecastText = lang === 'ru' ? 'Цель достигнута' : 'Goal reached';
                } else if (savedSinceStart === 0) {
                  forecastText = lang === 'ru' ? 'Нет накоплений по этой цели' : 'No savings toward this goal';
                } else if (monthlySavingPace <= 0 || g.target <= 0) {
                  forecastText = lang === 'ru' ? 'Темп накоплений недостаточен' : 'Savings pace is insufficient';
                } else {
                  const monthsToTarget = Math.max(0, (g.target - g.saved) / monthlySavingPace);
                  const targetDate = new Date(now.getTime() + monthsToTarget * 30.436875 * 24 * 60 * 60 * 1000);
                  const formattedDate = targetDate.toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  });
                  forecastText = lang === 'ru'
                    ? `При текущем темпе: ~${formatMonthDuration(monthsToTarget, lang)} (${formattedDate})`
                    : `At current pace: ~${formatMonthDuration(monthsToTarget, lang)} (${formattedDate})`;
                }

                return (
                  <div key={idx} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-neutral-100">{g.name}</span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="text-emerald-400 font-semibold font-mono">{formatMoney(g.saved, currency, lang)}</span>
                        <span className="text-neutral-400 font-mono">/ {formatMoney(g.target, currency, lang)}</span>
                        <span className="text-sm text-neutral-300 font-semibold ml-1 font-mono">{pct}%</span>
                      </div>
                    </div>
                    <div className="w-full bg-[#0d1117] h-3 rounded-full overflow-hidden">
                      <div 
                        className="bg-emerald-500 h-full rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-neutral-500 leading-relaxed">
                      {forecastText}
                    </p>
                  </div>
                );
              })}
            </div>
        </section>
      </div>}

      {/* 6. Comprehensive Financial Trends Suite */}
      <FinancialTrends 
        accounts={accounts}
        transactions={transactions}
        categories={categories}
        salary={salary}
        totalMonthlyInterest={totalMonthlyInterest}
        totalDebts={totalDebts}
        netWorth={netWorth}
        totalCreditDebt={totalCreditDebt}
        periodType={periodType}
        onPeriodChange={handleSelectPeriod}
        periodStartDate={periodStartDate}
        periodEndDate={periodEndDate}
        selectedMonth={selectedMonth}
        selectedYear={selectedYear}
        t={t}
        currency={currency}
        lang={lang}
      />

      {/* 7. Account Distribution */}
      <div className="w-full max-w-3xl mx-auto">
        {accountBalances.length > 0 && (
          <SmartPieChart 
            title={t('accounts_dist') || (lang === 'ru' ? 'Распределение капитала' : 'Capital Distribution')}
            data={accountBalances}
            totalAmount={totalAssets}
            currency={currency}
            lang={lang}
            type="balance"
            emptyIcon={Wallet}
            emptyMessage={lang === 'ru' ? 'Нет счетов с положительным балансом.' : 'No accounts with positive balance.'}
            t={t}
          />
        )}
      </div>

    </div>
  );
}

function PurchaseForm({ 
  isNew, name, setName, amount, setAmount,
  cancel, handleSubmit, onRemove, t 
}: any) {
  return (
    <Modal title={isNew ? t('add_purchase') : t('edit_purchase')} onClose={cancel}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <input 
            autoFocus
            type="text" 
            placeholder={t('goal_name')} 
            value={name} 
            onChange={e => setName(e.target.value)}
            className="bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 outline-none focus:border-emerald-500/50 transition-colors placeholder:text-neutral-600 w-full text-neutral-200"
          />
          <input
            type="number"
            step="0.01"
            placeholder={t('amount')} 
            value={amount} 
            onChange={e => setAmount(e.target.value)}
            className="bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 outline-none focus:border-emerald-500/50 transition-colors placeholder:text-neutral-600 w-full text-neutral-200"
          />
        </div>
        <div className="flex gap-3 justify-end mt-2 pt-4 border-t border-[#30363d]/50">
          {!isNew && (
            <button type="button" onClick={onRemove} className="px-4 py-2.5 text-sm font-medium text-red-400 hover:text-red-300 transition-colors mr-auto flex items-center gap-1.5"><Trash2 className="w-4 h-4"/> {t('cancel') === 'Cancel' ? 'Delete' : 'Удалить'}</button>
          )}
          <button type="button" onClick={cancel} className="px-4 py-2.5 text-sm font-medium text-neutral-400 hover:text-white bg-[#0d1117] border border-[#30363d] rounded-xl transition-colors">{t('cancel')}</button>
          <button type="submit" className="px-4 py-2.5 text-sm font-medium bg-emerald-500 text-neutral-950 rounded-xl hover:bg-emerald-400 transition-colors shadow-[0_0_15px_rgba(16,185,129,0.3)]">{t('save')}</button>
        </div>
      </form>
    </Modal>
  )
}

function PurchaseManager({ purchases, onAdd, onEdit, onRemove, t, currency, lang }: any) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');

  const startAdding = () => {
    setEditingId('new');
    setName('');
    setAmount('');
  };

  const startEditing = (p: any) => {
    setEditingId(p.id);
    setName(p.name);
    setAmount(p.amount.toString());
  };

  const cancel = () => {
    setEditingId(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name || !amount) return;
    
    const purchaseData = { 
      name, 
      amount: parseFloat(amount)
    };

    if (editingId === 'new') {
      onAdd(purchaseData);
    } else if (editingId) {
      onEdit(editingId, purchaseData);
    }
    setEditingId(null);
  };

  return (
    <section className="flex flex-col bg-[#161b22] border border-[#30363d] rounded-xl p-3 sm:p-4 gap-3 shrink-0">
      <div className="flex items-center justify-between pb-1">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-[#0d1117] rounded-lg text-emerald-500 border border-[#30363d]">
            <ShoppingBag className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-medium text-white">{t('purchases_title')}</h2>
        </div>
        <button 
          onClick={() => editingId === 'new' ? cancel() : startAdding()}
          className="text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1"
        >
          {editingId === 'new' ? t('cancel') : <><Plus className="w-3.5 h-3.5" /> {t('add_purchase')}</>}
        </button>
      </div>

      <AnimatePresence>
        {editingId !== null && (
          <PurchaseForm 
            key="form"
            isNew={editingId === 'new'}
            name={name} setName={setName}
            amount={amount} setAmount={setAmount}
            cancel={cancel} handleSubmit={handleSubmit} 
            onRemove={() => { if (editingId !== 'new') onRemove(editingId); cancel(); }} 
            t={t}
          />
        )}
      </AnimatePresence>

      <div className="flex flex-col gap-0 overflow-y-auto compact-scrollbar pr-1 max-h-[300px]">
        <AnimatePresence mode="popLayout">
          {purchases.length === 0 && (
            <div className="text-neutral-500 italic text-xs text-center py-4">{t('no_purchases')}</div>
          )}
          
          {purchases.map((purchase: any) => (
               <motion.div 
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                key={purchase.id} 
                className="flex items-center justify-between py-2 px-3 border-b border-[#30363d]/50 hover:bg-[#30363d]/20 group transition-all cursor-pointer relative overflow-hidden"
                onClick={() => startEditing(purchase)}
              >
                <h4 className="font-medium text-sm text-neutral-200 leading-tight">
                  {purchase.name}
                </h4>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-sm text-neutral-300">
                    {formatMoney(purchase.amount, currency, lang)}
                  </span>
                  <button 
                    onClick={(e) => { e.stopPropagation(); startEditing(purchase); }} 
                    className="text-neutral-500 hover:text-emerald-400 opacity-0 group-hover:opacity-100 transition-all z-10 bg-[#0d1117] border border-[#30363d] rounded-md p-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
}

function GoalForm({ 
  isNew, name, setName, targetAmount, setTargetAmount, monthlyContribution, setMonthlyContribution, savedAmount, setSavedAmount,
  linkedAccountId, setLinkedAccountId, syncWithAccount, setSyncWithAccount, accounts,
  cancel, handleSubmit, onRemove, t, lang
}: any) {
  const targetValue = parseFloat(targetAmount) || 0;
  const savedValue = parseFloat(savedAmount) || 0;
  const monthlyValue = parseFloat(monthlyContribution) || 0;
  const remaining = Math.max(0, targetValue - savedValue);
  const estimate = targetValue <= 0
    ? ''
    : remaining === 0
      ? t('goal_reached')
      : monthlyValue > 0
        ? `~${formatMonthDuration(Math.ceil(remaining / monthlyValue), lang)}`
        : (lang === 'ru' ? 'Укажите ежемесячный взнос для расчёта срока' : 'Enter a monthly contribution to estimate the time');

  return (
    <Modal title={isNew ? t('add_goal') : t('edit_goal')} onClose={cancel}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <input 
          autoFocus
          type="text" 
          placeholder={t('goal_name')} 
          value={name} 
          onChange={e => setName(e.target.value)}
          className="bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 outline-none focus:border-emerald-500/50 transition-colors placeholder:text-neutral-600 w-full text-neutral-200"
        />
        <div className="grid grid-cols-1 gap-3">
          <input 
            type="number" 
            step="0.01"
            placeholder={t('target_amount')} 
            value={targetAmount} 
            onChange={e => setTargetAmount(e.target.value)}
            className="bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 outline-none focus:border-emerald-500/50 transition-colors placeholder:text-neutral-600 w-full text-neutral-200"
          />
          <label className="flex flex-col gap-1.5 text-xs text-neutral-400">
            <span>{lang === 'ru' ? 'Счёт-источник' : 'Source account'}</span>
            <select
              value={linkedAccountId || ''}
              onChange={e => {
                const nextAccountId = e.target.value;
                setLinkedAccountId(nextAccountId);
                if (!nextAccountId) setSyncWithAccount(false);
              }}
              className="w-full rounded-xl border border-[#30363d] bg-[#0d1117] px-4 py-2.5 text-sm text-neutral-200 outline-none transition-colors focus:border-emerald-500/50"
            >
              <option value="">{lang === 'ru' ? 'Без привязки' : 'No account linked'}</option>
              {accounts.map((account: Account) => {
                const bankName = account.bankName || FULL_BANKS.find(bank => bank.id === account.bank)?.name;
                const typeName = getProductTypeMeta(account.type, lang).label;
                return (
                  <option key={account.id} value={account.id}>
                    {account.name}{bankName ? ` — ${bankName}` : ''} · {typeName}
                  </option>
                );
              })}
            </select>
          </label>
        </div>
        {linkedAccountId && (
          <label className="flex items-center gap-2.5 rounded-xl border border-[#30363d] bg-[#0d1117]/70 px-3.5 py-3 text-sm text-neutral-300">
            <input
              type="checkbox"
              checked={syncWithAccount}
              onChange={e => {
                const shouldSync = e.target.checked;
                setSyncWithAccount(shouldSync);
                if (shouldSync) {
                  const linkedAccount = accounts.find((account: Account) => account.id === linkedAccountId);
                  if (linkedAccount) setSavedAmount(Math.max(0, linkedAccount.balance).toString());
                }
              }}
              className="h-4 w-4 accent-emerald-500"
            />
            <span>{lang === 'ru' ? 'Синхронизировать с балансом счёта' : 'Sync with account balance'}</span>
          </label>
        )}
        <div className="grid grid-cols-2 gap-3">
          <input 
            type="number" 
            step="0.01"
            placeholder={t('saved_amount')} 
            value={savedAmount} 
            onChange={e => setSavedAmount(e.target.value)}
            readOnly={Boolean(linkedAccountId && syncWithAccount)}
            className={`w-full rounded-xl border border-[#30363d] bg-[#0d1117] px-4 py-2.5 text-neutral-200 outline-none transition-colors placeholder:text-neutral-600 focus:border-emerald-500/50 ${linkedAccountId && syncWithAccount ? 'cursor-not-allowed opacity-60' : ''}`}
          />
          <div className="flex flex-col gap-1.5">
            <input
              type="number"
              step="0.01"
              placeholder={t('monthly_contribution')}
              value={monthlyContribution}
              onChange={e => setMonthlyContribution(e.target.value)}
              className="w-full rounded-xl border border-[#30363d] bg-[#0d1117] px-4 py-2.5 text-neutral-200 outline-none transition-colors placeholder:text-neutral-600 focus:border-emerald-500/50"
            />
            <span className="text-[10px] text-neutral-500">
              {lang === 'ru' ? 'Откладывать в месяц' : 'Monthly contribution'}
            </span>
          </div>
        </div>
        {estimate && (
          <p aria-live="polite" className="rounded-lg border border-emerald-900/40 bg-emerald-950/20 px-3 py-2 text-xs text-emerald-300">
            {lang === 'ru' ? 'Предполагаемый срок:' : 'Estimated time:'} {estimate}
          </p>
        )}
        <div className="flex gap-3 justify-end mt-2 pt-4 border-t border-[#30363d]/50">
          {!isNew && (
            <button type="button" onClick={onRemove} className="px-4 py-2.5 text-sm font-medium text-red-400 hover:text-red-300 transition-colors mr-auto flex items-center gap-1.5"><Trash2 className="w-4 h-4"/> {t('cancel') === 'Cancel' ? 'Delete' : 'Удалить'}</button>
          )}
          <button type="button" onClick={cancel} className="px-4 py-2.5 text-sm font-medium text-neutral-400 hover:text-white bg-[#0d1117] border border-[#30363d] rounded-xl transition-colors">{t('cancel')}</button>
          <button type="submit" className="px-4 py-2.5 text-sm font-medium bg-emerald-500 text-neutral-950 rounded-xl hover:bg-emerald-400 transition-colors shadow-[0_0_15px_rgba(16,185,129,0.3)]">{t('save_goal')}</button>
        </div>
      </form>
    </Modal>
  )
}

function GoalManager({ goals, accounts, onAdd, onEdit, onRemove, t, currency, lang, freeCash }: any) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [calcId, setCalcId] = useState<string | null>(null);
  const [calcAmount, setCalcAmount] = useState('');
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [monthlyContribution, setMonthlyContribution] = useState('');
  const [savedAmount, setSavedAmount] = useState('');
  const [linkedAccountId, setLinkedAccountId] = useState('');
  const [syncWithAccount, setSyncWithAccount] = useState(false);

  React.useEffect(() => {
    if (!syncWithAccount) return;
    const linkedAccount = accounts.find((account: Account) => account.id === linkedAccountId);
    if (!linkedAccount) {
      setLinkedAccountId('');
      setSyncWithAccount(false);
      return;
    }

    const syncedAmount = Math.max(0, linkedAccount.balance);
    setSavedAmount(current => (
      Number(current) === syncedAmount ? current : syncedAmount.toString()
    ));
  }, [accounts, linkedAccountId, syncWithAccount]);

  const startAdding = () => {
    setEditingId('new');
    setName('');
    setTargetAmount('');
    setMonthlyContribution('');
    setSavedAmount('');
    setLinkedAccountId('');
    setSyncWithAccount(false);
  };

  const startEditing = (g: Goal) => {
    setEditingId(g.id);
    setName(g.name);
    setTargetAmount(g.targetAmount.toString());
    setMonthlyContribution(g.monthlyContribution.toString());
    setSavedAmount(g.savedAmount.toString());
    setLinkedAccountId(g.linkedAccountId || '');
    setSyncWithAccount(g.syncWithAccount === true);
  };

  const cancel = () => {
    setEditingId(null);
    setCalcId(null);
  };

  const startCalc = (acc: Account, e: any) => {
    e.stopPropagation();
    if (editingId) setEditingId(null);
    setCalcId(acc.id);
    setCalcAmount('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name || !targetAmount || !monthlyContribution) return;

    const sourceAccount = accounts.find((account: Account) => account.id === linkedAccountId);
    const shouldSyncWithAccount = Boolean(syncWithAccount && sourceAccount);
    const goalData = { 
      name, 
      targetAmount: parseFloat(targetAmount), 
      monthlyContribution: parseFloat(monthlyContribution),
      savedAmount: shouldSyncWithAccount
        ? Math.max(0, sourceAccount.balance)
        : parseFloat(savedAmount) || 0,
      linkedAccountId: sourceAccount ? linkedAccountId : undefined,
      syncWithAccount: shouldSyncWithAccount,
    };

    if (editingId === 'new') {
      onAdd(goalData);
    } else if (editingId) {
      onEdit(editingId, goalData);
    }
    setEditingId(null);
  };

  return (
    <section className="mx-auto flex w-full max-w-[1200px] flex-col bg-[#161b22] border border-[#30363d] rounded-xl p-3 sm:p-4 gap-3 shrink-0">
      <div className="flex items-center justify-between pb-1">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-[#0d1117] rounded-lg text-emerald-500 border border-[#30363d]">
            <Target className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-medium text-white">{t('goals_title')}</h2>
        </div>
        <button 
          onClick={() => editingId === 'new' ? cancel() : startAdding()}
          className="text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1"
        >
          {editingId === 'new' ? t('cancel') : <><Plus className="w-3.5 h-3.5" /> {t('add_goal')}</>}
        </button>
      </div>

      <AnimatePresence>
        {editingId !== null && (
          <GoalForm 
            key="form"
            isNew={editingId === 'new'}
            name={name} setName={setName}
            targetAmount={targetAmount} setTargetAmount={setTargetAmount}
            monthlyContribution={monthlyContribution} setMonthlyContribution={setMonthlyContribution}
            savedAmount={savedAmount} setSavedAmount={setSavedAmount}
            linkedAccountId={linkedAccountId} setLinkedAccountId={setLinkedAccountId}
            syncWithAccount={syncWithAccount} setSyncWithAccount={setSyncWithAccount}
            accounts={accounts}
            cancel={cancel} handleSubmit={handleSubmit} 
            onRemove={() => { if (editingId !== 'new') onRemove(editingId); cancel(); }} 
            t={t} lang={lang}
          />
        )}
      </AnimatePresence>

      <div className="flex flex-col gap-0 overflow-y-auto compact-scrollbar pr-1 max-h-[300px]">
        <AnimatePresence mode="popLayout">
          {goals.length === 0 && (
            <div className="text-neutral-500 italic text-xs text-center py-4">{t('no_goals')}</div>
          )}
          
          {goals.map((goal: Goal) => {
            const linkedAccount = goal.syncWithAccount
              ? accounts.find((account: Account) => account.id === goal.linkedAccountId)
              : undefined;
            const currentSavedAmount = linkedAccount
              ? Math.max(0, linkedAccount.balance)
              : goal.savedAmount;
            const isReached = currentSavedAmount >= goal.targetAmount;
            const remaining = Math.max(0, goal.targetAmount - currentSavedAmount);
            const monthsToReach = goal.monthlyContribution > 0 ? Math.ceil(remaining / goal.monthlyContribution) : 0;
            const timelineText = isReached
              ? t('goal_reached')
              : monthsToReach > 0
                ? t('goal_reach').replace('{{months}}', formatMonthDuration(monthsToReach, lang))
                : (lang === 'ru' ? 'Нет ежемесячного взноса' : 'No monthly contribution');
            const progress = Math.min(100, Math.max(0, (currentSavedAmount / goal.targetAmount) * 100));
            const progressPercent = Math.round(progress);

            return (
               <motion.div 
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                key={goal.id} 
                className="flex items-center justify-between gap-3 py-3 px-3 border-b border-[#30363d]/50 hover:bg-[#30363d]/20 group transition-all cursor-pointer relative"
                onClick={() => startEditing(goal)}
              >
                <div className="min-w-0 flex-1 pr-2">
                  <h4 className="truncate text-base font-semibold text-neutral-100 leading-tight">
                    {goal.name}
                  </h4>
                  <div className="flex flex-col gap-1 mt-0.5">
                     <span className="text-[10px] text-neutral-500 leading-tight">
                       {timelineText}
                     </span>
                  </div>
                </div>
                
                <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                  <span className="font-semibold text-xs sm:text-sm text-neutral-300 tabular-nums">
                    {formatMoney(currentSavedAmount, currency, lang)}
                  </span>
                  <div className="w-12 sm:w-16 md:w-24 h-2 bg-[#0d1117] rounded-full overflow-hidden shadow-inner">
                    <div className="h-full bg-emerald-500 transition-all duration-1000" style={{ width: `${progress}%` }} />
                  </div>
                  <span className="font-semibold text-xs sm:text-sm text-neutral-300 tabular-nums">
                    {formatMoney(goal.targetAmount, currency, lang)}
                  </span>
                  <span className="text-xs font-semibold text-neutral-400 tabular-nums">
                    {progressPercent}%
                  </span>
                  <button 
                    onClick={(e) => { e.stopPropagation(); startEditing(goal); }} 
                    className="text-neutral-500 hover:text-emerald-400 opacity-0 group-hover:opacity-100 transition-all z-10 bg-[#0d1117] border border-[#30363d] rounded-md p-1.5 hidden sm:block"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </section>
  );
}

function PaymentNotifications({ payments, accounts, t, currency, lang }: any) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const getNextDueDate = (p: Payment): Date | null => {
    if (!p.date || p.isFlexible || !p.isActive) return null;
    const initialDate = new Date(p.date + 'T00:00:00');
    initialDate.setHours(0, 0, 0, 0);

    if (!p.recurrence || p.recurrence === 'none') {
      return initialDate >= today ? initialDate : null;
    }

    let nextDate = new Date(initialDate);
    while (nextDate < today) {
      if (p.recurrence === 'weekly') nextDate.setDate(nextDate.getDate() + 7);
      else if (p.recurrence === 'monthly') nextDate.setMonth(nextDate.getMonth() + 1);
      else if (p.recurrence === 'yearly') nextDate.setFullYear(nextDate.getFullYear() + 1);
    }
    return nextDate;
  };

  const notifications = payments.reduce((acc: any[], p: Payment) => {
    const nextDate = getNextDueDate(p);
    if (!nextDate) return acc;
    
    const diffTime = nextDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays <= 2 && diffDays >= 0) {
      const account = accounts.find((a: any) => a.id === p.accountId);
      acc.push({ payment: p, account, dueDate: nextDate, diffDays });
    }
    return acc;
  }, []);

  if (notifications.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      {notifications.map((n: any, idx: number) => (
        <div key={idx} className="bg-amber-950/40 border border-amber-900/50 rounded-2xl p-4 flex items-start gap-4 shadow-lg shadow-amber-900/10">
          <div className="p-2 bg-amber-500/20 text-amber-400 rounded-full mt-0.5">
            <Bell className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h4 className="font-medium text-amber-200">
              {n.diffDays === 0 ? t('payment_due_today') || 'Payment due today' : 
               n.diffDays === 1 ? t('payment_due_tomorrow') || 'Payment due tomorrow' : 
               t('payment_due_soon')}
            </h4>
            <p className="text-sm text-amber-400/80 mt-1">
              <strong className="text-amber-300">{n.payment.name}</strong> • {formatMoney(n.payment.amount, currency, lang)} 
              {n.account ? ` ${t('from_account')} ${n.account.name}` : ` (${t('no_account')})`}
            </p>
          </div>

        </div>
      ))}
    </div>
  );
}

function DashboardCard({ 
  title, 
  amount, 
  icon, 
  isNegative = false, 
  isHighlight = false, 
  subtitle, 
  currency, 
  lang,
  isClickable = false,
  onClick,
  isDetailOpen = false,
  detailsContent,
  badge,
  compactAmount = false,
  compactLayout = false
}: any) {
  return (
    <div 
      onClick={isClickable ? onClick : undefined}
      className={`${tokens.components.card} p-4 sm:p-5 flex flex-col ${compactLayout ? 'justify-start gap-3' : 'justify-between gap-2'} min-w-0 transition-all ${
        isClickable ? 'cursor-pointer hover:border-emerald-500/40 hover:bg-[#161b22]/95' : 'hover:border-[#30363d]/80'
      }`}
    >
      <div className="dashboard-card-header flex items-center justify-between gap-2">
        <div className="dashboard-card-heading flex items-center gap-2.5 min-w-0">
          <div className="shrink-0 text-neutral-300 p-1.5 bg-[#0d1117] rounded-lg border border-[#30363d]/60">{icon}</div>
          <h3 className="font-semibold text-xs text-neutral-300 uppercase tracking-wider leading-snug truncate">{title}</h3>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {badge && (
            <span className={`${tokens.components.badgeBase} ${tokens.colors.neutral.badge}`}>
              {badge}
            </span>
          )}
          {isClickable && (
            <span className="text-xs px-2.5 py-0.5 rounded-md bg-[#0d1117] border border-[#30363d] text-neutral-300 hover:text-white transition-colors flex items-center gap-1 font-medium">
              <span>{isDetailOpen ? (lang === 'ru' ? 'Скрыть' : 'Hide') : (lang === 'ru' ? 'Детали' : 'Details')}</span>
              <span className={`transform transition-transform text-xs ${isDetailOpen ? 'rotate-180' : ''}`}>▼</span>
            </span>
          )}
        </div>
      </div>
      <div className={`flex flex-col ${compactLayout ? 'mt-0' : 'mt-2'}`}>
        <div className={`${compactAmount ? 'text-2xl font-bold tracking-tight font-mono' : tokens.typography.kpiPrimary} leading-tight whitespace-nowrap overflow-visible ${isHighlight ? (isNegative ? tokens.colors.expense.text : tokens.colors.income.text) : 'text-white'}`}>
          {formatMoney(amount, currency, lang)}
        </div>
        {subtitle && <span className={`${tokens.typography.secondary} mt-1.5 leading-snug truncate`}>{subtitle}</span>}
      </div>
      {isDetailOpen && detailsContent && (
        <motion.div 
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.15 }}
          onClick={(e: any) => e.stopPropagation()}
        >
          {detailsContent}
        </motion.div>
      )}
    </div>
  );
}




export const BANKS = [
  { id: 'none', name: 'Other / Cash', icon: Landmark, color: 'text-neutral-400', bg: 'bg-[#0d1117]' },
  { id: 'chase', name: 'Chase', icon: Building2, color: 'text-blue-500', bg: 'bg-blue-500/10' },
  { id: 'bofa', name: 'Bank of America', icon: Building2, color: 'text-red-500', bg: 'bg-red-500/10' },
  { id: 'wellsfargo', name: 'Wells Fargo', icon: Building2, color: 'text-yellow-500', bg: 'bg-yellow-500/10' },
  { id: 'sberbank', name: 'Sberbank', icon: Landmark, color: 'text-green-500', bg: 'bg-green-500/10' },
  { id: 'tinkoff', name: 'T-Bank', icon: Landmark, color: 'text-yellow-400', bg: 'bg-yellow-400/10' },
  { id: 'alfa', name: 'Alfa-Bank', icon: Landmark, color: 'text-red-600', bg: 'bg-red-600/10' },
  { id: 'revolut', name: 'Revolut', icon: Building2, color: 'text-white', bg: 'bg-white/10' }
];

function getLocalDateInputValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addAccountTerm(date: string, value: number, unit: 'days' | 'months') {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day || !Number.isInteger(value) || value <= 0) return '';

  if (unit === 'days') {
    const result = new Date(Date.UTC(year, month - 1, day + value));
    return `${result.getUTCFullYear()}-${String(result.getUTCMonth() + 1).padStart(2, '0')}-${String(result.getUTCDate()).padStart(2, '0')}`;
  }

  const monthIndex = year * 12 + month - 1 + value;
  const resultYear = Math.floor(monthIndex / 12);
  const resultMonth = monthIndex % 12;
  const lastDay = new Date(Date.UTC(resultYear, resultMonth + 1, 0)).getUTCDate();
  const result = new Date(Date.UTC(resultYear, resultMonth, Math.min(day, lastDay)));
  return `${result.getUTCFullYear()}-${String(result.getUTCMonth() + 1).padStart(2, '0')}-${String(result.getUTCDate()).padStart(2, '0')}`;
}

function getDepositMaturityDate(account: Account, today: string) {
  if (!account.openedAt || !account.depositTermValue || !account.depositTermUnit) return '';
  const initialMaturity = addAccountTerm(account.openedAt, account.depositTermValue, account.depositTermUnit);
  if (!initialMaturity || !account.autoRenewal || initialMaturity > today) return initialMaturity;

  const [startYear, startMonth, startDay] = initialMaturity.split('-').map(Number);
  const [todayYear, todayMonth, todayDay] = today.split('-').map(Number);
  const todayDate = Date.UTC(todayYear, todayMonth - 1, todayDay);
  let maturity = initialMaturity;

  if (account.depositTermUnit === 'months') {
    const monthDifference = (todayYear - startYear) * 12 + todayMonth - startMonth;
    const cycles = Math.max(0, Math.floor(monthDifference / account.depositTermValue));
    maturity = addAccountTerm(initialMaturity, cycles * account.depositTermValue, 'months');
  } else {
    const elapsedDays = Math.floor((todayDate - Date.UTC(startYear, startMonth - 1, startDay)) / 86_400_000);
    const cycles = Math.max(0, Math.floor(elapsedDays / account.depositTermValue));
    maturity = addAccountTerm(initialMaturity, cycles * account.depositTermValue, 'days');
  }

  if (maturity <= today) {
    const nextMaturity = addAccountTerm(maturity, account.depositTermValue, account.depositTermUnit);
    if (!nextMaturity || nextMaturity <= maturity) return '';
    maturity = nextMaturity;
  }
  return maturity;
}

function formatAccountDate(date: string, lang: string) {
  const [year, month, day] = date.split('-').map(Number);
  if (
    !Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)
    || year < 1 || month < 1 || month > 12 || day < 1 || day > 31
  ) return date;

  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (
    !Number.isFinite(parsedDate.getTime())
    || parsedDate.getUTCFullYear() !== year
    || parsedDate.getUTCMonth() !== month - 1
    || parsedDate.getUTCDate() !== day
  ) return date;

  return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(parsedDate);
}

function getAccountYieldEstimate(account: Account) {
  if (!account.interestRate || account.balance <= 0) return null;
  if (account.type === 'deposit') {
    if (!account.depositTermValue || !account.depositTermUnit) return null;
    const termInYears = account.depositTermUnit === 'months'
      ? account.depositTermValue / 12
      : account.depositTermValue / 365;
    return {
      amount: account.balance * (account.interestRate / 100) * termInYears,
      isTermProfit: true
    };
  }
  if (account.type === 'savings') {
    return {
      amount: (account.balance * (account.interestRate / 100)) / 12,
      isTermProfit: false
    };
  }
  return null;
}

function AccountForm({ 
  isNew, name, setName, balance, setBalance, type, setType, interestRate, setInterestRate, 
  creditLimit, setCreditLimit, gracePeriodDays, setGracePeriodDays,
  gracePeriodEndDate, setGracePeriodEndDate, openedAt, setOpenedAt,
  depositTermValue, setDepositTermValue, depositTermUnit, setDepositTermUnit, autoRenewal, setAutoRenewal,
  payoutFrequency, setPayoutFrequency, payoutDay, setPayoutDay, payoutEndDate, setPayoutEndDate,
  accountFormError, bank, setBank, cancel, handleSubmit, onRemove, t, currency, lang
}: any) {
  const [showBankSelector, setShowBankSelector] = React.useState(false);
  const selectedBankInfo = FULL_BANKS.find(b => b.id === bank);

  const numBalance = parseFloat(balance) || 0;
  const numLimit = parseFloat(creditLimit) || 0;
  const numRate = parseFloat(interestRate) || 0;
  const parsedTermValue = parseInt(depositTermValue, 10) || 0;
  const calculatedMaturityDate = openedAt && parsedTermValue > 0
    ? addAccountTerm(openedAt, parsedTermValue, depositTermUnit)
    : '';

  // Real-time calculations for credit cards
  const creditDebt = type === 'credit' ? numBalance : 0;
  const creditUsagePct = numLimit > 0 ? Math.min(100, Math.round((creditDebt / numLimit) * 100)) : 0;

  // Real-time calculations for yields
  const monthlyYield = (type === 'deposit' || type === 'savings' || numRate > 0) && numRate > 0 ? (numBalance * (numRate / 100)) / 12 : 0;
  const depositProfit = type === 'deposit' && parsedTermValue > 0
    ? numBalance * (numRate / 100) * (depositTermUnit === 'months' ? parsedTermValue / 12 : parsedTermValue / 365)
    : 0;
  const previewYield = type === 'deposit' ? depositProfit : monthlyYield;

  const handleSelectType = (selectedType: AccountType) => {
    setType(selectedType);
    const isDefaultName = !name || 
      name === 'Дебетовая карта' || name === 'Накопительный счёт' || name === 'Вклад' || name === 'Наличные' || 
      name === 'Кредитная карта' || name === 'Debit Card' || name === 'Savings' || name === 'Deposit' || name === 'Cash';
      
    if (isDefaultName) {
      if (selectedType === 'checking') setName(lang === 'ru' ? 'Дебетовая карта' : 'Debit Card');
      else if (selectedType === 'savings') setName(lang === 'ru' ? 'Накопительный счёт' : 'Savings Account');
      else if (selectedType === 'deposit') setName(lang === 'ru' ? 'Вклад' : 'Term Deposit');
      else if (selectedType === 'cash') {
        setName(lang === 'ru' ? 'Наличные' : 'Cash');
        setBank('none');
      }
      else if (selectedType === 'credit') setName(lang === 'ru' ? 'Кредитная карта' : 'Credit Card');
      else if (selectedType === 'debt') setName(lang === 'ru' ? 'Кредит / Займ' : 'Loan');
    }
    if (selectedType === 'deposit' && type !== 'deposit') {
      setOpenedAt(getLocalDateInputValue());
      setDepositTermValue('3');
      setDepositTermUnit('months');
    }
  };

  return (
    <Modal title={isNew ? (lang === 'ru' ? 'Добавить банковский продукт' : t('add_acc')) : (lang === 'ru' ? 'Редактировать продукт' : t('edit_acc'))} onClose={cancel}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {/* Quick Product Type Selector */}
        <div>
          <label className="block text-[11px] font-medium text-neutral-400 uppercase tracking-wider mb-1.5">
            {lang === 'ru' ? 'Тип продукта' : 'Product Type'}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => handleSelectType('checking')}
              className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 transition-all text-xs font-medium ${
                type === 'checking'
                  ? 'bg-blue-500/15 border-blue-500/60 text-blue-300 shadow-sm'
                  : 'bg-[#0d1117] border-[#30363d] text-neutral-400 hover:border-neutral-500 hover:text-neutral-200'
              }`}
            >
              <CreditCard className="w-4 h-4 text-blue-400" />
              <span>{lang === 'ru' ? 'Карта' : 'Card'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectType('savings')}
              className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 transition-all text-xs font-medium ${
                type === 'savings'
                  ? 'bg-teal-500/15 border-teal-500/60 text-teal-300 shadow-sm'
                  : 'bg-[#0d1117] border-[#30363d] text-neutral-400 hover:border-neutral-500 hover:text-neutral-200'
              }`}
            >
              <PiggyBank className="w-4 h-4 text-teal-400" />
              <span>{lang === 'ru' ? 'Накопительный' : 'Savings'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectType('deposit')}
              className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 transition-all text-xs font-medium ${
                type === 'deposit'
                  ? 'bg-green-500/15 border-green-500/60 text-green-300 shadow-sm'
                  : 'bg-[#0d1117] border-[#30363d] text-neutral-400 hover:border-neutral-500 hover:text-neutral-200'
              }`}
            >
              <Landmark className="w-4 h-4 text-green-400" />
              <span>{lang === 'ru' ? 'Вклад' : 'Deposit'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectType('cash')}
              className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 transition-all text-xs font-medium ${
                type === 'cash'
                  ? 'bg-gray-500/15 border-gray-500/60 text-gray-300 shadow-sm'
                  : 'bg-[#0d1117] border-[#30363d] text-neutral-400 hover:border-neutral-500 hover:text-neutral-200'
              }`}
            >
              <Banknote className="w-4 h-4 text-gray-400" />
              <span>{lang === 'ru' ? 'Наличные' : 'Cash'}</span>
            </button>
          </div>

          {/* Secondary Types: Credit & Loan */}
          <div className="flex items-center gap-2 mt-2">
            <button
              type="button"
              onClick={() => handleSelectType('credit')}
              className={`flex-1 py-1.5 px-2.5 rounded-lg border text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
                type === 'credit' 
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-300' 
                  : 'bg-[#0d1117] border-[#30363d]/60 text-neutral-400 hover:text-neutral-300'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5 text-amber-400" />
              <span>{lang === 'ru' ? 'Кредитная карта' : 'Credit Card'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectType('debt')}
              className={`flex-1 py-1.5 px-2.5 rounded-lg border text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
                type === 'debt' 
                  ? 'bg-red-500/15 border-red-500/50 text-red-300' 
                  : 'bg-[#0d1117] border-[#30363d]/60 text-neutral-400 hover:text-neutral-300'
              }`}
            >
              <Handshake className="w-3.5 h-3.5 text-red-400" />
              <span>{lang === 'ru' ? 'Кредит / Займ' : 'Loan / Debt'}</span>
            </button>
          </div>
        </div>

        {/* Bank Selector */}
        {type !== 'cash' && (
          <div>
            <label className="block text-[11px] font-medium text-neutral-400 uppercase tracking-wider mb-1.5">
              {lang === 'ru' ? 'Банк' : 'Bank'}
            </label>
            <button 
              type="button" 
              onClick={() => setShowBankSelector(true)}
              className="w-full flex items-center justify-between bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 hover:border-neutral-500 transition-colors"
            >
              <div className="flex items-center gap-3">
                {selectedBankInfo ? (
                  <>
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${selectedBankInfo.bg} ${selectedBankInfo.color}`}>
                      {selectedBankInfo.logo ? <selectedBankInfo.logo className="w-4 h-4"/> : selectedBankInfo.icon}
                    </div>
                    <span className="text-neutral-200 font-medium text-sm">{selectedBankInfo.name}</span>
                  </>
                ) : (
                  <span className="text-neutral-500 text-sm">{lang === 'ru' ? 'Выберите банк' : 'Select bank'}</span>
                )}
              </div>
              <span className="text-neutral-400 text-xs font-medium">{lang === 'ru' ? 'Изменить' : 'Change'}</span>
            </button>
          </div>
        )}
        
        {showBankSelector && (
          <BankSelectorModal onSelect={setBank} onClose={() => setShowBankSelector(false)} />
        )}

        {/* Product / Account Name */}
        <div>
          <label className="block text-[11px] font-medium text-neutral-400 uppercase tracking-wider mb-1.5">
            {lang === 'ru' ? 'Название продукта' : 'Product Name'}
          </label>
          <input 
            type="text" 
            placeholder={
              type === 'savings' ? (lang === 'ru' ? 'Накопительный счёт' : 'Savings Account') :
              type === 'deposit' ? (lang === 'ru' ? 'Вклад' : 'Term Deposit') :
              type === 'cash' ? (lang === 'ru' ? 'Наличные' : 'Cash') :
              (lang === 'ru' ? 'Дебетовая карта' : 'Debit Card')
            }
            value={name} 
            onChange={e => setName(e.target.value)}
            className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 outline-none focus:border-emerald-500/50 transition-colors placeholder:text-neutral-600 text-neutral-200 text-sm"
          />
        </div>

        {/* Dynamic Fields for Credit Card */}
        {type === 'credit' ? (
          <div className="flex flex-col gap-3 p-3.5 bg-[#0d1117] border border-[#30363d] rounded-xl">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                  {lang === 'ru' ? 'Кредитный лимит' : 'Credit Limit'}
                </label>
                <input 
                  type="number" 
                  step="0.01"
                  min="0"
                  required
                  placeholder="100000"
                  value={creditLimit}
                  onChange={e => setCreditLimit(e.target.value)}
                  className="w-full bg-[#161b22] border border-[#30363d] rounded-xl px-3.5 py-2 outline-none focus:border-emerald-500/50 transition-colors placeholder:text-neutral-600 text-neutral-100 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                  {lang === 'ru' ? 'Текущий долг' : 'Current Debt'}
                </label>
                <input 
                  type="number" 
                  step="0.01"
                  min="0"
                  required
                  placeholder="50000"
                  value={balance}
                  onChange={e => setBalance(e.target.value)}
                  className="w-full bg-[#161b22] border border-[#30363d] rounded-xl px-3.5 py-2 outline-none focus:border-emerald-500/50 transition-colors placeholder:text-neutral-600 text-neutral-100 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                  {lang === 'ru' ? 'Льготный период (дней)' : 'Grace Period (days)'}
                </label>
                <input 
                  type="number" 
                  step="1"
                  placeholder="55, 100, 120"
                  value={gracePeriodDays} 
                  onChange={e => setGracePeriodDays(e.target.value)}
                  className="w-full bg-[#161b22] border border-[#30363d] rounded-xl px-3.5 py-2 outline-none focus:border-emerald-500/50 transition-colors placeholder:text-neutral-600 text-neutral-100 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                  {lang === 'ru' ? 'Ставка вне грейса (% годовых)' : 'Interest Rate (%)'}
                </label>
                <input 
                  type="number" 
                  step="0.1"
                  placeholder="29.9"
                  value={interestRate} 
                  onChange={e => setInterestRate(e.target.value)}
                  className="w-full bg-[#161b22] border border-[#30363d] rounded-xl px-3.5 py-2 outline-none focus:border-emerald-500/50 transition-colors placeholder:text-neutral-600 text-neutral-100 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                {lang === 'ru' ? 'Следующий платёж до' : 'Next payment due'}
              </label>
              <input
                type="date"
                value={gracePeriodEndDate}
                onChange={e => setGracePeriodEndDate(e.target.value)}
                className="w-full bg-[#161b22] border border-[#30363d] rounded-xl px-3.5 py-2 outline-none focus:border-emerald-500/50 text-neutral-100 text-sm"
              />
            </div>

            {/* Live Credit Card preview bar */}
            {numLimit > 0 && (
              <div className="pt-2 border-t border-[#30363d]/60 flex flex-col gap-1.5 text-xs">
                <div className="flex justify-between items-center text-neutral-300">
                  <span>{lang === 'ru' ? 'Задолженность / Использовано:' : 'Current Debt:'}</span>
                  <span className={`font-semibold font-mono ${creditDebt > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {formatMoney(creditDebt, currency, lang)} ({creditUsagePct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-neutral-800 overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-300 ${
                      creditUsagePct > 70 ? 'bg-red-500' : creditUsagePct > 30 ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.min(100, creditUsagePct)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-neutral-400 uppercase tracking-wider mb-1.5">
                {type === 'debt' ? (lang === 'ru' ? 'Остаток долга' : 'Remaining Debt') : t('acc_balance')}
              </label>
              <input 
                type="number" 
                step="0.01"
                placeholder="0"
                value={balance} 
                onChange={e => setBalance(e.target.value)}
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 outline-none focus:border-emerald-500/50 transition-colors placeholder:text-neutral-600 text-neutral-200 text-sm font-mono"
              />
            </div>
            
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-medium text-neutral-400 uppercase tracking-wider">
                  {lang === 'ru' ? 'Ставка (% годовых)' : 'Interest Rate (%)'}
                </label>
                {(type === 'savings' || type === 'deposit') && (
                  <span className="text-[10px] text-emerald-400 font-medium">
                    {lang === 'ru' ? 'рекомендуется' : 'recommended'}
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  placeholder={type === 'savings' ? '13' : type === 'deposit' ? '14' : '0.0'}
                  value={interestRate}
                  onChange={e => setInterestRate(e.target.value)}
                  className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 outline-none focus:border-emerald-500/50 transition-colors placeholder:text-neutral-600 text-neutral-200 text-sm pl-9"
                />
                <Percent className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>
        )}

        {type === 'deposit' && (
          <div className="flex flex-col gap-3 p-3.5 bg-[#0d1117] border border-[#30363d] rounded-xl">
            <h4 className="text-xs font-semibold text-neutral-200">
              {lang === 'ru' ? 'Срок вклада' : 'Deposit term'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                  {lang === 'ru' ? 'Дата открытия' : 'Opened on'}
                </label>
                <input
                  type="date"
                  required
                  value={openedAt}
                  onChange={e => setOpenedAt(e.target.value)}
                  className="w-full bg-[#161b22] border border-[#30363d] rounded-xl px-3.5 py-2 text-neutral-100 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                  {lang === 'ru' ? 'Срок' : 'Term'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={depositTermValue}
                    onChange={e => setDepositTermValue(e.target.value)}
                    placeholder="3"
                    list="deposit-term-presets"
                    className="min-w-0 bg-[#161b22] border border-[#30363d] rounded-xl px-3 py-2 text-neutral-100 text-sm"
                  />
                  <datalist id="deposit-term-presets">
                    {depositTermUnit === 'months' && [3, 6, 12, 24].map(months => <option key={months} value={months} />)}
                  </datalist>
                  <select
                    value={depositTermUnit}
                    onChange={e => setDepositTermUnit(e.target.value as 'days' | 'months')}
                    className="min-w-0 bg-[#161b22] border border-[#30363d] rounded-xl px-2 py-2 text-neutral-100 text-sm"
                  >
                    <option value="days">{lang === 'ru' ? 'дней' : 'days'}</option>
                    <option value="months">{lang === 'ru' ? 'месяцев' : 'months'}</option>
                  </select>
                </div>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                {lang === 'ru' ? 'Дата окончания' : 'Maturity date'}
              </label>
              <input
                type="date"
                readOnly
                required
                value={calculatedMaturityDate}
                className="w-full bg-[#161b22] border border-[#30363d] rounded-xl px-3.5 py-2 text-neutral-300 text-sm"
              />
            </div>
            <label className="flex items-center justify-between gap-3 text-xs text-neutral-300">
              <span>{lang === 'ru' ? 'Автоматически продлевать вклад' : 'Automatically renew deposit'}</span>
              <input
                type="checkbox"
                checked={autoRenewal}
                onChange={e => setAutoRenewal(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
            </label>
          </div>
        )}

        {type === 'savings' && (
          <div className="flex flex-col gap-3 p-3.5 bg-[#0d1117] border border-[#30363d] rounded-xl">
            <div>
              <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                {lang === 'ru' ? 'Частота выплаты' : 'Payout frequency'}
              </label>
              <select
                value={payoutFrequency}
                onChange={e => setPayoutFrequency(e.target.value)}
                className="w-full bg-[#161b22] border border-[#30363d] rounded-xl px-3.5 py-2 text-neutral-100 text-sm"
              >
                <option value="">{lang === 'ru' ? 'Не указывать' : 'Not specified'}</option>
                <option value="monthly">{lang === 'ru' ? 'Ежемесячно' : 'Monthly'}</option>
                <option value="at_term">{lang === 'ru' ? 'В конце срока' : 'At end of term'}</option>
                <option value="daily">{lang === 'ru' ? 'Ежедневно (капитализация)' : 'Daily (compounding)'}</option>
              </select>
            </div>
            {payoutFrequency === 'monthly' && (
              <>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                    {lang === 'ru' ? 'Дата открытия / начала выплат' : 'Opened on / payout schedule start'}
                  </label>
                  <input
                    type="date"
                    required
                    value={openedAt}
                    onChange={e => setOpenedAt(e.target.value)}
                    className="w-full bg-[#161b22] border border-[#30363d] rounded-xl px-3.5 py-2 text-neutral-100 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                    {lang === 'ru' ? 'День выплаты (необязательно)' : 'Payout day (optional)'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    step="1"
                    value={payoutDay}
                    onChange={e => setPayoutDay(e.target.value)}
                    placeholder={lang === 'ru' ? 'По дате открытия' : 'Use opening date'}
                    className="w-full bg-[#161b22] border border-[#30363d] rounded-xl px-3.5 py-2 text-neutral-100 text-sm"
                  />
                </div>
              </>
            )}
            {payoutFrequency === 'at_term' && (
              <div>
                <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                  {lang === 'ru' ? 'Дата окончания срока' : 'Term end date'}
                </label>
                <input
                  type="date"
                  required
                  value={payoutEndDate}
                  onChange={e => setPayoutEndDate(e.target.value)}
                  className="w-full bg-[#161b22] border border-[#30363d] rounded-xl px-3.5 py-2 text-neutral-100 text-sm"
                />
              </div>
            )}
          </div>
        )}

        {/* Live Yield Hint */}
        {numRate > 0 && type !== 'credit' && type !== 'debt' && (
          <div className="p-2.5 bg-emerald-950/25 border border-emerald-900/50 rounded-xl text-xs text-emerald-300 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {lang === 'ru' ? `Будет показано: «${numRate}% годовых»` : `Will show badge: «${numRate}% APY»`}
            </span>
            {previewYield > 0 && (
              <span className="font-semibold font-mono text-emerald-400">
                +{formatMoney(previewYield, currency, lang)}{type === 'deposit'
                  ? ` ${lang === 'ru' ? 'за весь срок' : 'total'}`
                  : `/${lang === 'ru' ? 'мес' : 'mo'}`}
              </span>
            )}
          </div>
        )}

        {accountFormError && (
          <p role="alert" className="text-xs text-red-400">{accountFormError}</p>
        )}

        <div className="flex gap-3 justify-end mt-2 pt-4 border-t border-[#30363d]/50">
          {!isNew && (
            <button type="button" onClick={onRemove} className="px-4 py-2.5 text-sm font-medium text-red-400 hover:text-red-300 transition-colors mr-auto flex items-center gap-1.5">
              <Trash2 className="w-4 h-4"/> {t('cancel') === 'Cancel' ? 'Delete' : 'Удалить'}
            </button>
          )}
          <button type="button" onClick={cancel} className="px-4 py-2.5 text-sm font-medium text-neutral-400 hover:text-white bg-[#0d1117] border border-[#30363d] rounded-xl transition-colors">
            {t('cancel')}
          </button>
          <button type="submit" className="px-4 py-2.5 text-sm font-medium bg-emerald-500 text-neutral-950 rounded-xl hover:bg-emerald-400 transition-colors shadow-[0_0_15px_rgba(16,185,129,0.3)]">
            {t('save_acc')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function AccountManager({
  accounts,
  userSettings,
  setUserSettings,
  onAdd,
  onEdit,
  onRemove,
  t,
  currency,
  lang,
}: {
  accounts: Account[];
  userSettings: UserSettings;
  setUserSettings: React.Dispatch<React.SetStateAction<UserSettings>>;
  onAdd: (account: Omit<Account, 'id'>) => void;
  onEdit: (id: string, account: Omit<Account, 'id'>) => void;
  onRemove: (id: string) => void;
  t: (key: TxKey) => string;
  currency: CurrencyCode;
  lang: string;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [calcId, setCalcId] = useState<string | null>(null);
  const [calcAmount, setCalcAmount] = useState('');
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const [type, setType] = useState<AccountType>('checking');
  const [interestRate, setInterestRate] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [gracePeriodDays, setGracePeriodDays] = useState('');
  const [gracePeriodEndDate, setGracePeriodEndDate] = useState('');
  const [openedAt, setOpenedAt] = useState('');
  const [depositTermValue, setDepositTermValue] = useState('');
  const [depositTermUnit, setDepositTermUnit] = useState<'days' | 'months'>('months');
  const [autoRenewal, setAutoRenewal] = useState(false);
  const [payoutFrequency, setPayoutFrequency] = useState<Account['payoutFrequency'] | ''>('');
  const [payoutDay, setPayoutDay] = useState('');
  const [payoutEndDate, setPayoutEndDate] = useState('');
  const [accountFormError, setAccountFormError] = useState('');
  const [bank, setBank] = useState<string>('none');
  const [groupingMode, setGroupingMode] = useState<'bank' | 'category'>('bank');
  const [collapsedBankGroups, setCollapsedBankGroups] = useState<Record<string, boolean>>({});
  const [draggingBankId, setDraggingBankId] = useState<string | null>(null);
  const [dropTargetBankId, setDropTargetBankId] = useState<string | null>(null);

  const startAdding = (defaultType: AccountType = 'checking') => {
    setEditingId('new');
    setAccountFormError('');
    if (defaultType === 'savings') {
      setName(lang === 'ru' ? 'Накопительный счёт' : 'Savings Account');
      setInterestRate('13');
    } else if (defaultType === 'deposit') {
      setName(lang === 'ru' ? 'Вклад' : 'Term Deposit');
      setInterestRate('14');
    } else if (defaultType === 'cash') {
      setName(lang === 'ru' ? 'Наличные' : 'Cash');
      setInterestRate('');
    } else if (defaultType === 'credit') {
      setName(lang === 'ru' ? 'Кредитная карта' : 'Credit Card');
      setInterestRate('');
    } else {
      setName(lang === 'ru' ? 'Дебетовая карта' : 'Debit Card');
      setInterestRate('');
    }
    setBalance('');
    setType(defaultType);
    setCreditLimit('');
    setGracePeriodDays('');
    setGracePeriodEndDate('');
    setOpenedAt(defaultType === 'deposit' || defaultType === 'savings' ? getLocalDateInputValue() : '');
    setDepositTermValue(defaultType === 'deposit' ? '3' : '');
    setDepositTermUnit('months');
    setAutoRenewal(false);
    setPayoutFrequency('');
    setPayoutDay('');
    setPayoutEndDate('');
    setBank(defaultType === 'cash' ? 'none' : 'yandex');
  };

  const startEditing = (acc: Account) => {
    setEditingId(acc.id);
    setAccountFormError('');
    setName(acc.name);
    const effectiveCreditLimit = acc.creditLimit || acc.balance;
    setBalance(acc.type === 'credit'
      ? Math.max(0, effectiveCreditLimit - acc.balance).toString()
      : acc.balance.toString());
    setType(acc.type || 'checking');
    setInterestRate(acc.interestRate?.toString() || '');
    setCreditLimit(acc.type === 'credit'
      ? effectiveCreditLimit.toString()
      : acc.creditLimit?.toString() || '');
    setGracePeriodDays(acc.gracePeriodDays?.toString() || '');
    setGracePeriodEndDate(acc.gracePeriodEndDate || '');
    setOpenedAt(acc.openedAt || (acc.type === 'savings' ? getLocalDateInputValue() : ''));
    setDepositTermValue(acc.depositTermValue?.toString() || '');
    setDepositTermUnit(acc.depositTermUnit || 'months');
    setAutoRenewal(acc.autoRenewal || false);
    setPayoutFrequency(acc.payoutFrequency || '');
    setPayoutDay(acc.payoutDay?.toString() || '');
    setPayoutEndDate(acc.payoutEndDate || '');
    setBank(acc.bank || 'none');
  };

  const cancel = () => {
    setEditingId(null);
    setCalcId(null);
  };

  const startCalc = (acc: Account, e: any) => {
    e.stopPropagation();
    if (editingId) setEditingId(null);
    setCalcId(acc.id);
    setCalcAmount('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name || balance === '') return;
    
    const parsedRate = interestRate ? parseFloat(interestRate) : undefined;
    const parsedLimit = (type === 'credit' && creditLimit) ? parseFloat(creditLimit) : undefined;
    if (type === 'credit' && (parsedLimit === undefined || !Number.isFinite(parsedLimit) || parsedLimit < 0)) {
      setAccountFormError(lang === 'ru' ? 'Укажите корректный кредитный лимит.' : 'Enter a valid credit limit.');
      return;
    }
    const parsedBalance = parseFloat(balance);
    if (type === 'credit' && (!Number.isFinite(parsedBalance) || parsedBalance < 0)) {
      setAccountFormError(lang === 'ru' ? 'Укажите корректный текущий долг.' : 'Enter a valid current debt.');
      return;
    }
    const parsedGrace = (type === 'credit' && gracePeriodDays) ? parseInt(gracePeriodDays, 10) : undefined;
    const parsedTerm = type === 'deposit' ? parseInt(depositTermValue, 10) : undefined;
    const parsedPayoutDay = payoutFrequency === 'monthly' && payoutDay
      ? parseInt(payoutDay, 10)
      : undefined;
    if (parsedPayoutDay !== undefined && (!Number.isInteger(parsedPayoutDay) || parsedPayoutDay < 1 || parsedPayoutDay > 31)) {
      setAccountFormError(lang === 'ru' ? 'Укажите день выплаты от 1 до 31.' : 'Enter a payout day from 1 to 31.');
      return;
    }
    setAccountFormError('');

    const accountData = { 
      name, 
      balance: type === 'credit' && parsedLimit !== undefined
        ? parsedLimit - parsedBalance
        : parsedBalance,
      type, 
      interestRate: type !== 'cash' ? parsedRate : undefined,
      creditLimit: parsedLimit,
      gracePeriodDays: parsedGrace,
      gracePeriodEndDate: type === 'credit' ? (gracePeriodEndDate || undefined) : undefined,
      openedAt: type === 'deposit' || (type === 'savings' && payoutFrequency === 'monthly') ? (openedAt || undefined) : undefined,
      depositTermValue: parsedTerm,
      depositTermUnit: type === 'deposit' ? depositTermUnit : undefined,
      autoRenewal: type === 'deposit' ? autoRenewal : undefined,
      payoutFrequency: type === 'savings' ? (payoutFrequency || undefined) : undefined,
      payoutDay: parsedPayoutDay,
      payoutEndDate: type === 'savings' && payoutFrequency === 'at_term' ? (payoutEndDate || undefined) : undefined,
      bank: type === 'cash' ? 'none' : (bank || 'none')
    };

    if (editingId === 'new') {
      onAdd(accountData);
    } else if (editingId) {
      onEdit(editingId, accountData);
    }
    setEditingId(null);
  };

  // Helper: Seed demo products matching the user's mockup!
  const loadDemoProducts = () => {
    const demoAccounts: Omit<Account, 'id'>[] = [
      {
        name: lang === 'ru' ? 'Накопительный счёт' : 'Savings Account',
        balance: 87816,
        type: 'savings',
        interestRate: 13,
        bank: 'yandex'
      },
      {
        name: lang === 'ru' ? 'Вклад' : 'Term Deposit',
        balance: 1300000,
        type: 'deposit',
        interestRate: 14,
        bank: 'yandex'
      },
      {
        name: lang === 'ru' ? 'Дебетовая карта' : 'Debit Card',
        balance: 0,
        type: 'checking',
        bank: 'yandex'
      },
      {
        name: lang === 'ru' ? 'Т-Банк Black' : 'T-Bank Black',
        balance: 45200,
        type: 'checking',
        bank: 'tinkoff'
      },
      {
        name: lang === 'ru' ? 'Накопительный счёт Т' : 'T-Bank Savings',
        balance: 250000,
        type: 'savings',
        interestRate: 12,
        bank: 'tinkoff'
      },
      {
        name: lang === 'ru' ? 'Наличные в кошельке' : 'Cash in wallet',
        balance: 15000,
        type: 'cash',
        bank: 'none'
      }
    ];

    demoAccounts.forEach(acc => onAdd(acc));
  };

  // 1. Available Money (Доступные деньги): checking + cash accounts
  const availableAccounts = accounts.filter((a: Account) => a.type === 'checking' || a.type === 'cash' || !a.type);
  const totalAvailableFunds = availableAccounts.reduce((sum: number, a: Account) => sum + (a.balance > 0 ? a.balance : 0), 0);

  // 2. Savings & Deposits (Накопления): savings + deposit accounts
  const savingsAccounts = accounts.filter((a: Account) => a.type === 'savings' || a.type === 'deposit');
  const totalSavingsFunds = savingsAccounts.reduce((sum: number, a: Account) => sum + (a.balance > 0 ? a.balance : 0), 0);

  // 3. Monthly yield excludes term deposits, which are shown per full term.
  const totalMonthlyYield = accounts.reduce((sum: number, a: Account) => {
    if (a.type === 'deposit' || !a.interestRate || a.balance <= 0) return sum;
    return sum + (a.balance * (a.interestRate / 100)) / 12;
  }, 0);

  // 4. Weighted average savings rate
  const weightedRate = totalSavingsFunds > 0
    ? (savingsAccounts.reduce((sum: number, a: Account) => sum + (a.interestRate || 0) * Math.max(0, a.balance), 0) / totalSavingsFunds)
    : 0;

  // 5. Credit Cards & Debts
  const creditCards = accounts.filter((a: Account) => a.type === 'credit');
  const debtAccounts = accounts.filter((a: Account) => a.type === 'debt');
  const totalCreditLimit = creditCards.reduce((sum: number, a: Account) => sum + (a.creditLimit || a.balance), 0);
  const totalCreditDebt = creditCards.reduce(
    (sum: number, a: Account) => sum + Math.max(0, (a.creditLimit || a.balance) - a.balance),
    0
  );
  const totalDebts = debtAccounts.reduce((sum: number, a: Account) => sum + Math.abs(a.balance), 0);

  // Bank Logo Renderer matching screenshot branding
  const renderBankLogo = (bankId: string) => {
    if (bankId === 'yandex') {
      return (
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center font-black text-black bg-[#ffcc00] text-sm sm:text-base shrink-0 shadow-sm select-none">
          Я
        </div>
      );
    }
    if (bankId === 'tinkoff') {
      return (
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center font-black text-black bg-[#ffdd2d] text-sm sm:text-base shrink-0 shadow-sm select-none">
          T
        </div>
      );
    }
    if (bankId === 'sberbank') {
      return (
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center font-bold text-white bg-[#21a038] text-sm shrink-0 shadow-sm select-none">
          <CheckCircle2 className="w-5 h-5" />
        </div>
      );
    }
    if (bankId === 'alfa') {
      return (
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center font-bold text-white bg-[#ef3124] text-sm sm:text-base shrink-0 shadow-sm select-none">
          A
        </div>
      );
    }
    if (bankId === 'ozon') {
      return (
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center font-bold text-white bg-[#005bff] text-sm sm:text-base shrink-0 shadow-sm select-none">
          O
        </div>
      );
    }
    if (bankId === 'vtb') {
      return (
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center font-bold text-white bg-[#0a2896] text-sm sm:text-base shrink-0 shadow-sm select-none">
          V
        </div>
      );
    }
    if (bankId === 'cash') {
      return (
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-gray-400 bg-gray-500/10 border border-gray-500/30 shrink-0">
          <Banknote className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
      );
    }
    const b = FULL_BANKS.find(x => x.id === bankId);
    if (b) {
      return (
        <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center font-bold text-xs sm:text-sm shrink-0 ${b.bg} ${b.color}`}>
          {b.logo ? <b.logo className="w-4 h-4 sm:w-5 sm:h-5"/> : b.icon}
        </div>
      );
    }
    return (
      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-neutral-400 bg-[#0d1117] border border-[#30363d] shrink-0">
        <Landmark className="w-4 h-4" />
      </div>
    );
  };

  // Group accounts by Bank
  const bankGroups = React.useMemo(() => {
    const groups: Record<string, Account[]> = {};

    accounts.forEach((acc: Account) => {
      let bId = acc.bank;
      if (!bId || bId === 'none') {
        bId = acc.type === 'cash' ? 'cash' : 'none';
      }
      if (!groups[bId]) groups[bId] = [];
      groups[bId].push(acc);
    });

    const customOrder: string[] = Array.isArray(userSettings?.customBankOrder)
      ? userSettings.customBankOrder
      : [];

    return Object.entries(groups).map(([bankId, bankAccounts]) => {
      let bankName = lang === 'ru' ? 'Другие счета' : 'Other Accounts';
      if (bankId === 'cash') bankName = lang === 'ru' ? 'Наличные' : 'Cash';
      else {
        const info = FULL_BANKS.find(b => b.id === bankId);
        if (info) bankName = info.name;
      }

      const totalBalance = bankAccounts.reduce((sum, account) => {
        if (account.type === 'debt') return sum;
        if (account.type === 'credit') {
          const creditLimit = account.creditLimit || account.balance;
          return sum - Math.max(0, creditLimit - account.balance);
        }
        return sum + Math.max(0, account.balance);
      }, 0);

      const totalYield = bankAccounts.reduce((sum, a) => {
        if (!a.interestRate || a.balance <= 0) return sum;
        return sum + (a.balance * (a.interestRate / 100)) / 12;
      }, 0);

      return {
        bankId,
        bankName,
        bankAccounts,
        totalBalance,
        totalYield
      };
    }).sort((a, b) => {
      const aIndex = customOrder.indexOf(a.bankName);
      const bIndex = customOrder.indexOf(b.bankName);
      if (aIndex < 0 && bIndex < 0) return b.totalBalance - a.totalBalance;
      if (aIndex < 0) return 1;
      if (bIndex < 0) return -1;
      return aIndex - bIndex;
    });
  }, [accounts, lang, userSettings?.customBankOrder]);

  const getDepositStatus = (acc: Account) => {
    const today = getLocalDateInputValue();
    const maturityDate = acc.type === 'deposit' ? getDepositMaturityDate(acc, today) : '';
    return {
      today,
      maturityDate,
      isLocked: Boolean(maturityDate && maturityDate > today),
      formattedMaturityDate: maturityDate ? formatAccountDate(maturityDate, lang) : ''
    };
  };

  const renderProductTypeBadge = (acc: Account) => {
    const typeMeta = getProductTypeMeta(acc.type, lang);
    if (acc.type === 'cash') return null;

    return (
      <span className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium ${typeMeta.style}`}>
        {typeMeta.label}
      </span>
    );
  };

  const renderProductConditionBadges = (acc: Account) => {
    const { today, maturityDate, isLocked, formattedMaturityDate } = getDepositStatus(acc);

    return (
      <>
        {acc.type === 'deposit' && maturityDate && (
          <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-medium ${isLocked ? 'border-neutral-600/60 bg-neutral-700/20 text-neutral-400' : 'border-amber-700/40 bg-amber-500/10 text-amber-300'}`}>
            {isLocked
              ? `${lang === 'ru' ? 'До' : 'Until'} ${formattedMaturityDate}`
              : maturityDate === today
                ? (lang === 'ru' ? 'Доступно сегодня' : 'Available today')
                : (lang === 'ru' ? 'Срок истёк' : 'Matured')}
          </span>
        )}
        {acc.type === 'savings' && acc.payoutFrequency === 'monthly' && (
          <span className="shrink-0 rounded-md border border-emerald-700/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
            {lang === 'ru'
              ? `Выплата ${(acc.payoutDay || Number(acc.openedAt?.slice(-2)) || new Date().getDate())}-го`
              : `Payout on day ${acc.payoutDay || Number(acc.openedAt?.slice(-2)) || new Date().getDate()}`}
          </span>
        )}
        {acc.type === 'savings' && acc.payoutFrequency === 'daily' && (
          <span
            title={lang === 'ru' ? 'Ежедневная капитализация' : 'Daily compounding'}
            className="shrink-0 rounded-md border border-neutral-700 bg-neutral-800/50 px-2 py-0.5 text-[10px] text-neutral-400"
          >
            {lang === 'ru' ? 'Капитализация' : 'Compounding'}
          </span>
        )}
        {acc.type === 'savings' && acc.payoutFrequency === 'at_term' && (
          <span className="shrink-0 rounded-md border border-emerald-700/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
            {acc.payoutEndDate
              ? `${lang === 'ru' ? 'Выплата до' : 'Payout by'} ${formatAccountDate(acc.payoutEndDate, lang)}`
              : (lang === 'ru' ? 'В конце срока' : 'At end of term')}
          </span>
        )}
        {acc.type === 'credit' && acc.gracePeriodEndDate && (
          <span className="shrink-0 rounded-md border border-amber-700/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300">
            {lang === 'ru' ? 'Платёж до' : 'Payment by'} {formatAccountDate(acc.gracePeriodEndDate, lang)}
          </span>
        )}
      </>
    );
  };

  // Render product details while keeping rates and yields separate from type badges.
  const renderProductRow = (acc: Account) => {
    const depositStatus = getDepositStatus(acc);
    const isDepositLocked = depositStatus.isLocked;
    const formattedMaturityDate = depositStatus.formattedMaturityDate;
    const hasInterestRate = typeof acc.interestRate === 'number' && Number.isFinite(acc.interestRate) && acc.interestRate > 0;
    const yieldEstimate = getAccountYieldEstimate(acc);
    const creditDebt = acc.type === 'credit'
      ? Math.max(0, (acc.creditLimit || acc.balance) - acc.balance)
      : 0;
    const accountMainAmount = acc.type === 'credit' ? creditDebt : acc.balance;
    const accountCreditLimit = acc.type === 'credit' ? (acc.creditLimit || acc.balance) : 0;
    const additionalAmount = parseFloat(calcAmount) || 0;
    const extraTermProfit = acc.type === 'deposit' && acc.depositTermValue && acc.depositTermUnit
      ? additionalAmount * ((acc.interestRate || 0) / 100) * (acc.depositTermUnit === 'months' ? acc.depositTermValue / 12 : acc.depositTermValue / 365)
      : 0;
    const extraMonthlyYield = acc.type !== 'deposit'
      ? additionalAmount * ((acc.interestRate || 0) / 100) / 12
      : 0;
    const hasDisplayableYield = yieldEstimate !== null && Number.isFinite(yieldEstimate.amount) && Math.round(yieldEstimate.amount) > 0;

    return calcId === acc.id ? (
      <motion.div 
        key={`calc-${acc.id}`}
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: 'auto' }}
        exit={{ opacity: 0, height: 0 }}
        className="flex flex-col gap-3 p-3.5 bg-emerald-950/20 border-b border-emerald-900/40 overflow-hidden"
      >
        <div className="flex justify-between items-center">
          <h3 className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
            <Calculator className="w-3.5 h-3.5"/> {lang === 'ru' ? `Калькулятор доходности: ${acc.name}` : `Yield Calculator: ${acc.name}`}
          </h3>
          <button onClick={cancel} className="text-xs text-neutral-400 hover:text-white transition-colors">✕</button>
        </div>
        <div className="flex gap-2 items-center">
          <span className="text-xs text-neutral-400 whitespace-nowrap">{lang === 'ru' ? 'Пополнить на:' : 'Add funds:'}</span>
          <input 
            autoFocus
            type="number" 
            step="0.01"
            placeholder="100000"
            value={calcAmount} 
            onChange={e => setCalcAmount(e.target.value)}
            className="bg-[#0d1117] border border-[#30363d] rounded-lg px-3 py-1.5 text-xs text-neutral-200 outline-none focus:border-emerald-500/50 transition-colors w-full font-mono"
          />
        </div>
        {additionalAmount > 0 && acc.interestRate && (extraTermProfit > 0 || extraMonthlyYield > 0) && (
          <div className="text-xs text-neutral-300">
            {lang === 'ru' ? 'Дополнительная прибыль' : 'Extra profit'}: <span className="font-semibold text-emerald-400 font-mono">+{formatMoney(acc.type === 'deposit' ? extraTermProfit : extraMonthlyYield, currency, lang)}</span> {acc.type === 'deposit'
              ? (lang === 'ru' ? 'за весь срок' : 'over the full term')
              : (lang === 'ru' ? '/ месяц' : '/ month')}.
          </div>
        )}
      </motion.div>
    ) : (
      <div 
        key={acc.id}
        onClick={() => startEditing(acc)}
        className="flex items-start justify-between gap-3 px-3 sm:px-4 py-3 hover:bg-[#30363d]/25 transition-all cursor-pointer group"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="min-w-0 max-w-full truncate text-base font-medium text-neutral-100 transition-colors group-hover:text-emerald-400">
              {acc.name}
            </span>
            {renderProductTypeBadge(acc)}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {renderProductConditionBadges(acc)}
            {hasInterestRate && (
              <span className="shrink-0 rounded-md border border-[#30363d] px-1.5 py-0.5 text-[10px] text-neutral-400">
                {acc.interestRate}% {lang === 'ru' ? 'годовых' : 'APY'}
              </span>
            )}
          </div>
        </div>

        <div className="flex max-w-[52%] shrink-0 items-center gap-2">
          {hasInterestRate && (
            <button
              onClick={(e) => startCalc(acc, e)}
              className="hidden xl:block text-neutral-400 hover:text-emerald-400 transition-all bg-[#0d1117] border border-[#30363d] rounded-md p-1.5 opacity-0 group-hover:opacity-100"
              title={lang === 'ru' ? 'Калькулятор доходности' : 'Calculator'}
            >
              <Calculator className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="flex min-w-0 flex-col items-end">
            <div className="flex items-baseline justify-end gap-1.5">
              {isDepositLocked && (
                <span
                  title={lang === 'ru' ? `Доступно с ${formattedMaturityDate}` : `Available from ${formattedMaturityDate}`}
                  aria-label={lang === 'ru' ? `Доступно с ${formattedMaturityDate}` : `Available from ${formattedMaturityDate}`}
                  className="cursor-help text-xs text-neutral-400"
                >
                  🔒
                </span>
              )}
              <span className={`text-base font-semibold font-mono whitespace-nowrap ${isDepositLocked ? 'text-neutral-100/50' : acc.type === 'credit' && creditDebt > 0 ? 'text-amber-400' : 'text-neutral-100'}`}>
                {formatMoney(accountMainAmount, currency, lang)}
              </span>
            </div>
            {hasDisplayableYield && yieldEstimate && (
              <span className="mt-1 max-w-full break-words text-right text-xs leading-4 text-gray-500">
                +{formatMoney(yieldEstimate.amount, currency, lang)}{yieldEstimate.isTermProfit
                  ? ` ${lang === 'ru' ? 'за весь срок' : 'total'}`
                  : `/${lang === 'ru' ? 'мес' : 'mo'}`}
              </span>
            )}
            {acc.type === 'credit' && (
              <span className="mt-1 text-[10px] text-amber-400/80">
                {lang === 'ru' ? 'Лимит:' : 'Limit:'} {formatMoney(accountCreditLimit, currency, lang)}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderGroupedTypeCard = ({
    groupAccounts,
    groupName,
    icon,
    cardClassName,
    headerClassName,
    amountClassName,
    totalAmount,
    singleAmount,
    negativeAmount = false,
    multiDetail,
  }: {
    groupAccounts: Account[];
    groupName: string;
    icon: React.ReactNode;
    cardClassName: string;
    headerClassName: string;
    amountClassName: string;
    totalAmount: number;
    singleAmount?: (account: Account) => number;
    negativeAmount?: boolean;
    multiDetail?: React.ReactNode;
  }) => {
    const singleAccount = groupAccounts.length === 1 ? groupAccounts[0] : null;
    const depositStatus = singleAccount ? getDepositStatus(singleAccount) : null;
    const yieldEstimate = singleAccount ? getAccountYieldEstimate(singleAccount) : null;
    const amount = singleAccount
      ? singleAmount?.(singleAccount) ?? singleAccount.balance
      : totalAmount;
    const isCreditGroup = groupAccounts[0]?.type === 'credit';
    const displayAmountClass = isCreditGroup
      ? amount > 0 ? 'text-amber-400' : 'text-neutral-100'
      : depositStatus?.isLocked ? 'text-white/50' : amountClassName;
    const amountText = negativeAmount && amount > 0
      ? `-${formatMoney(amount, currency, lang)}`
      : formatMoney(amount, currency, lang);
    const showYield = Boolean(
      yieldEstimate
      && Number.isFinite(yieldEstimate.amount)
      && Math.round(yieldEstimate.amount) > 0
    );

    return (
      <div className={`${cardClassName} rounded-2xl overflow-hidden`}>
        <div
          className={`flex items-center justify-between gap-3 p-3 bg-[#161b22] border-b border-[#30363d]/60 ${headerClassName} ${singleAccount ? 'cursor-pointer hover:bg-[#1c222b]' : ''}`}
          onClick={singleAccount ? () => startEditing(singleAccount) : undefined}
          onKeyDown={singleAccount ? event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              startEditing(singleAccount);
            }
          } : undefined}
          role={singleAccount ? 'button' : undefined}
          tabIndex={singleAccount ? 0 : undefined}
        >
          <div className="flex min-w-0 items-center gap-2">
            {icon}
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                <span className={singleAccount
                  ? 'min-w-0 truncate text-base font-bold text-neutral-100'
                  : 'text-xs font-semibold text-neutral-200'}
                >
                  {singleAccount?.name || groupName}
                </span>
                {singleAccount && renderProductTypeBadge(singleAccount)}
              </div>
              {singleAccount && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {renderProductConditionBadges(singleAccount)}
                  {singleAccount.interestRate && singleAccount.interestRate > 0 && (
                    <span className="shrink-0 rounded-md border border-[#30363d] px-1.5 py-0.5 text-[10px] text-neutral-400">
                      {singleAccount.interestRate}% {lang === 'ru' ? 'годовых' : 'APY'}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end">
            <span className={`text-2xl font-semibold font-mono tabular-nums ${displayAmountClass}`}>
              {amountText}
            </span>
            {showYield && yieldEstimate && (
              <span className="mt-1 max-w-full break-words text-right text-xs leading-4 text-gray-500">
                +{formatMoney(yieldEstimate.amount, currency, lang)}{yieldEstimate.isTermProfit
                  ? ` ${lang === 'ru' ? 'за весь срок' : 'total'}`
                  : `/${lang === 'ru' ? 'мес' : 'mo'}`}
              </span>
            )}
            {singleAccount?.type === 'credit' && (
              <span className="mt-1 text-[10px] text-amber-400/80">
                {lang === 'ru' ? 'Лимит:' : 'Limit:'} {formatMoney(singleAccount.creditLimit || singleAccount.balance, currency, lang)}
              </span>
            )}
            {!singleAccount && multiDetail}
          </div>
        </div>
        {groupAccounts.length > 1 && (
          <div className="divide-y divide-[#30363d]/40">
            {groupAccounts.map(renderProductRow)}
          </div>
        )}
        {singleAccount && calcId === singleAccount.id && renderProductRow(singleAccount)}
      </div>
    );
  };

  const handleBankDrop = (targetBankId: string, event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const sourceBankId = draggingBankId || event.dataTransfer.getData('text/plain');
    setDropTargetBankId(null);
    if (!sourceBankId || sourceBankId === targetBankId) return;

    const sourceIndex = bankGroups.findIndex(group => group.bankId === sourceBankId);
    const targetIndex = bankGroups.findIndex(group => group.bankId === targetBankId);
    if (sourceIndex < 0 || targetIndex < 0) {
      setDraggingBankId(null);
      return;
    }

    const reorderedGroups = bankGroups.filter(group => group.bankId !== sourceBankId);
    const remainingTargetIndex = reorderedGroups.findIndex(group => group.bankId === targetBankId);
    const insertionIndex = sourceIndex < targetIndex
      ? remainingTargetIndex + 1
      : remainingTargetIndex;
    reorderedGroups.splice(insertionIndex, 0, bankGroups[sourceIndex]);
    setUserSettings(settings => ({
      ...settings,
      customBankOrder: reorderedGroups.map(group => group.bankName),
    }));
    setDraggingBankId(null);
  };

  return (
    <section className="mx-auto flex w-full max-w-[1200px] flex-col bg-[#161b22] border border-[#30363d] rounded-2xl p-4 sm:p-5 gap-4 shrink-0 shadow-sm">
      {/* Header & Quick Action Buttons */}
      <div className="flex flex-col gap-3 pb-2 border-b border-[#30363d]/50">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#0d1117] rounded-xl text-emerald-400 border border-[#30363d]">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                {lang === 'ru' ? 'Счета и накопления' : 'Accounts & Savings'}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
            <div className="flex items-center gap-1 p-1 bg-[#0d1117] border border-[#30363d] rounded-xl text-xs">
              <button
                onClick={() => setGroupingMode('bank')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors flex items-center gap-1.5 ${
                  groupingMode === 'bank'
                    ? 'bg-[#161b22] text-white font-semibold border border-[#30363d] shadow-sm'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 text-yellow-400" />
                <span>{lang === 'ru' ? 'По банкам' : 'By Banks'}</span>
              </button>
              <button
                onClick={() => setGroupingMode('category')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors flex items-center gap-1.5 ${
                  groupingMode === 'category'
                    ? 'bg-[#161b22] text-white font-semibold border border-[#30363d] shadow-sm'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-emerald-400" />
                <span>{lang === 'ru' ? 'По типам' : 'By Type'}</span>
              </button>
            </div>

            <button 
              onClick={() => editingId === 'new' ? cancel() : startAdding('checking')}
              className="whitespace-nowrap text-xs font-semibold text-neutral-950 bg-emerald-500 hover:bg-emerald-400 transition-colors px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 shadow-[0_0_12px_rgba(16,185,129,0.25)]"
            >
              {editingId === 'new' ? t('cancel') : <><Plus className="w-3.5 h-3.5" /> {lang === 'ru' ? 'Добавить продукт' : t('add_acc')}</>}
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. VISUAL SEPARATION: Available Money (Доступные) vs Savings (Накопления) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        {/* Available Money Card */}
        <div className={`${tokens.components.card} p-4 sm:p-5 flex flex-col justify-between relative overflow-hidden group hover:border-emerald-500/40 transition-colors`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-300 block">
                  {lang === 'ru' ? 'Доступные деньги' : 'Available Funds'}
                </span>
                <span className={`${tokens.typography.secondary} block mt-0.5`}>
                  {lang === 'ru' ? 'Дебетовые карты, расчетные счета и наличные' : 'Cards, checking & cash'}
                </span>
              </div>
            </div>
            <span className={`${tokens.components.badgeBase} ${tokens.colors.income.badge} whitespace-nowrap`}>
              {lang === 'ru' ? 'Для трат' : 'Daily spend'}
            </span>
          </div>

          <div className="mt-3.5 flex items-baseline justify-between">
            <span className="text-xl sm:text-2xl font-semibold font-mono tracking-tight text-white tabular-nums">
              {formatMoney(totalAvailableFunds, currency, lang)}
            </span>
          </div>
        </div>

        {/* Savings & Deposits Card */}
        <div className={`${tokens.components.card} p-4 sm:p-5 flex flex-col justify-between relative overflow-hidden group hover:border-teal-500/40 transition-colors`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20">
                <PiggyBank className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-300 block">
                  {lang === 'ru' ? 'Накопления и вклады' : 'Savings & Deposits'}
                </span>
                <span className="text-xs text-teal-400 font-medium block mt-0.5">
                  {totalMonthlyYield > 0 
                    ? `+${formatMoney(totalMonthlyYield, currency, lang)}/${lang === 'ru' ? 'мес пассивный доход' : 'mo passive yield'}` 
                    : (lang === 'ru' ? 'Счета под процент' : 'Yielding capital')}
                </span>
              </div>
            </div>
            {weightedRate > 0 && (
              <span className="text-xs px-2.5 py-0.5 rounded-md bg-teal-500/15 border border-teal-500/30 text-teal-300 font-bold font-mono whitespace-nowrap">
                ~{weightedRate.toFixed(1)}% {lang === 'ru' ? 'годовых' : 'APY'}
              </span>
            )}
          </div>

          <div className="mt-3.5 flex items-baseline justify-between">
            <span className="text-xl sm:text-2xl font-semibold font-mono tracking-tight text-teal-300 tabular-nums">
              {formatMoney(totalSavingsFunds, currency, lang)}
            </span>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {editingId !== null && (
          <AccountForm 
            key="form"
            isNew={editingId === 'new'}
            name={name} setName={setName}
            balance={balance} setBalance={setBalance}
            type={type} setType={setType}
            interestRate={interestRate} setInterestRate={setInterestRate}
            creditLimit={creditLimit} setCreditLimit={setCreditLimit}
            gracePeriodDays={gracePeriodDays} setGracePeriodDays={setGracePeriodDays}
            gracePeriodEndDate={gracePeriodEndDate} setGracePeriodEndDate={setGracePeriodEndDate}
            openedAt={openedAt} setOpenedAt={setOpenedAt}
            depositTermValue={depositTermValue} setDepositTermValue={setDepositTermValue}
            depositTermUnit={depositTermUnit} setDepositTermUnit={setDepositTermUnit}
            autoRenewal={autoRenewal} setAutoRenewal={setAutoRenewal}
            payoutFrequency={payoutFrequency} setPayoutFrequency={setPayoutFrequency}
            payoutDay={payoutDay} setPayoutDay={setPayoutDay}
            payoutEndDate={payoutEndDate} setPayoutEndDate={setPayoutEndDate}
            accountFormError={accountFormError}
            bank={bank} setBank={setBank}
            cancel={cancel} handleSubmit={handleSubmit} 
            onRemove={() => { if (editingId !== 'new') onRemove(editingId); cancel(); }} 
            t={t}
            currency={currency}
            lang={lang}
          />
        )}
      </AnimatePresence>

      {/* Account Groups List */}
      <div className="flex flex-col gap-4 overflow-y-auto compact-scrollbar pr-1 max-h-[580px]">
        {accounts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 px-4 text-center bg-[#0d1117]/60 border border-[#30363d]/60 rounded-2xl">
            <div className="w-12 h-12 rounded-2xl bg-[#161b22] border border-[#30363d] flex items-center justify-center text-emerald-400 mb-3 shadow-sm">
              <Building2 className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-neutral-200">
              {lang === 'ru' ? 'Нет добавленных продуктов' : 'No accounts or products yet'}
            </h3>
            <p className="text-xs text-neutral-400 max-w-sm mt-1">
              {lang === 'ru' 
                ? 'Добавьте дебетовую карту, накопительный счёт или вклад, либо загрузите пример структуры счетов.' 
                : 'Add a debit card, savings account or deposit, or load sample bank products.'}
            </p>
            <div className="flex items-center gap-3 mt-4 flex-wrap justify-center">
              <button 
                onClick={() => startAdding('checking')}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'ru' ? 'Добавить первый продукт' : 'Add First Product'}</span>
              </button>
              <button 
                onClick={loadDemoProducts}
                className="px-4 py-2 bg-[#161b22] hover:bg-[#21262d] border border-[#30363d] text-neutral-200 rounded-xl text-xs font-medium transition-colors flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
                <span>{lang === 'ru' ? 'Загрузить пример (Яндекс Банк, Т-Банк, Наличные)' : 'Load sample (Yandex Bank, T-Bank)'}</span>
              </button>
            </div>
          </div>
        ) : groupingMode === 'bank' ? (
          /* ========================================================================= */
          /* 2. GROUPED BY BANK (MATCHING THE USER'S ATTACHED SCREENSHOT MOCKUP!)      */
          /* ========================================================================= */
          <div className="mx-auto grid w-full max-w-[1200px] grid-cols-1 content-start items-start auto-rows-max gap-6 sm:grid-cols-2 lg:gap-8">
            {bankGroups.map(({ bankId, bankName, bankAccounts, totalBalance }) => {
              const singleAccount = bankAccounts.length === 1 ? bankAccounts[0] : null;
              const singleAccountStatus = singleAccount ? getDepositStatus(singleAccount) : null;
              const singleAccountYield = singleAccount ? getAccountYieldEstimate(singleAccount) : null;
              const singleCreditDebt = singleAccount?.type === 'credit'
                ? Math.max(0, (singleAccount.creditLimit || singleAccount.balance) - singleAccount.balance)
                : 0;
              const singleAccountBalance = singleAccount
                ? (singleAccount.type === 'credit'
                  ? singleCreditDebt
                  : singleAccount.type === 'debt' ? Math.abs(singleAccount.balance) : singleAccount.balance)
                : totalBalance;
              const singleCreditLimit = singleAccount?.type === 'credit'
                ? (singleAccount.creditLimit || singleAccount.balance)
                : 0;
              const canCollapse = bankAccounts.length > 0;
              const isCollapsed = Boolean(collapsedBankGroups[bankId]);
              const handleBankHeaderClick = () => {
                if (bankAccounts.length > 1) {
                  setCollapsedBankGroups(current => ({ ...current, [bankId]: !current[bankId] }));
                } else if (singleAccount) {
                  startEditing(singleAccount);
                }
              };

              return (
                <motion.div
                  key={bankId}
                  layout
                  transition={{ layout: { duration: 0.22, ease: 'easeOut' } }}
                  className={`${tokens.components.card} flex h-fit self-start flex-col transition-all duration-200 ${draggingBankId === bankId ? 'z-10 scale-[1.02] opacity-50 shadow-xl' : ''} ${dropTargetBankId === bankId && draggingBankId !== bankId ? 'border-dashed border-emerald-400/80 bg-emerald-500/5' : ''}`}
                  draggable
                  onDragStart={event => {
                    setDraggingBankId(bankId);
                    setDropTargetBankId(null);
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', bankId);
                  }}
                  onDragEnd={() => {
                    setDraggingBankId(null);
                    setDropTargetBankId(null);
                  }}
                  onDragOver={event => {
                    if (draggingBankId && draggingBankId !== bankId) {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'move';
                      setDropTargetBankId(bankId);
                    }
                  }}
                  onDrop={event => handleBankDrop(bankId, event)}
                >
                  <div
                    className={`flex flex-col gap-2 p-3.5 sm:p-4 bg-[#161b22] border-b border-[#30363d]/60 xl:flex-row xl:items-center xl:justify-between ${singleAccount || canCollapse ? 'cursor-pointer hover:bg-[#1c222b]' : ''}`}
                    onClick={singleAccount || canCollapse ? handleBankHeaderClick : undefined}
                    onKeyDown={singleAccount || canCollapse ? e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleBankHeaderClick();
                      }
                    } : undefined}
                    role={singleAccount || canCollapse ? 'button' : undefined}
                    tabIndex={singleAccount || canCollapse ? 0 : undefined}
                    aria-expanded={!singleAccount && canCollapse ? !isCollapsed : undefined}
                    aria-label={singleAccount
                      ? `${bankName} (${singleAccount.name}), ${lang === 'ru' ? 'редактировать счёт' : 'edit account'}`
                      : canCollapse
                        ? `${bankName}, ${lang === 'ru' ? (isCollapsed ? 'развернуть счета' : 'свернуть счета') : (isCollapsed ? 'expand accounts' : 'collapse accounts')}`
                        : undefined}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {renderBankLogo(bankId)}
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-2">
                          <h3 className="min-w-0 max-w-full truncate text-lg font-bold text-neutral-100 leading-tight">
                            {singleAccount && bankId !== 'cash' ? `${bankName} (${singleAccount.name})` : bankName}
                          </h3>
                          {singleAccount && renderProductTypeBadge(singleAccount)}
                        </div>
                        {singleAccount && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {renderProductConditionBadges(singleAccount)}
                            {singleAccount.interestRate && singleAccount.interestRate > 0 && (
                              <span className="shrink-0 rounded-md border border-[#30363d] px-1.5 py-0.5 text-[10px] text-neutral-400">
                                {singleAccount.interestRate}% {lang === 'ru' ? 'годовых' : 'APY'}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <span
                        title={lang === 'ru' ? 'Перетащить для сортировки' : 'Drag to reorder'}
                        className="cursor-grab rounded p-1 text-neutral-500"
                      >
                        <GripVertical className="h-4 w-4" />
                      </span>
                      {canCollapse && (
                        <button
                          type="button"
                          aria-label={`${bankName}, ${lang === 'ru' ? (isCollapsed ? 'развернуть счета' : 'свернуть счета') : (isCollapsed ? 'expand accounts' : 'collapse accounts')}`}
                          aria-expanded={!isCollapsed}
                          onClick={event => {
                            event.stopPropagation();
                            setCollapsedBankGroups(current => ({ ...current, [bankId]: !current[bankId] }));
                          }}
                          className="rounded p-1 text-neutral-400 transition-colors hover:bg-[#30363d]/50 hover:text-white"
                        >
                          <ChevronDown className={`h-4 w-4 transition-transform ${isCollapsed ? 'rotate-[-90deg]' : ''}`} />
                        </button>
                      )}
                    </div>

                    <div className="max-w-full shrink-0 self-end text-right xl:max-w-[48%] xl:self-auto">
                      <div className="flex items-center justify-end gap-1.5">
                        {singleAccount?.interestRate && singleAccount.interestRate > 0 && (
                          <button
                            onClick={e => startCalc(singleAccount, e)}
                            className="hidden xl:block text-neutral-400 hover:text-emerald-400 transition-all bg-[#0d1117] border border-[#30363d] rounded-md p-1.5"
                            title={lang === 'ru' ? 'Калькулятор доходности' : 'Calculator'}
                          >
                            <Calculator className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {singleAccountStatus?.isLocked && (
                          <span
                            title={lang === 'ru'
                              ? `Доступно с ${singleAccountStatus.formattedMaturityDate}`
                              : `Available from ${singleAccountStatus.formattedMaturityDate}`}
                            className="cursor-help text-xs text-neutral-400"
                          >
                            🔒
                          </span>
                        )}
                        <span className={`text-2xl font-semibold font-mono tracking-tight tabular-nums block ${singleAccountStatus?.isLocked ? 'text-white/50' : singleAccount?.type === 'credit' && singleCreditDebt > 0 ? 'text-amber-400' : 'text-white'}`}>
                          {formatMoney(singleAccountBalance, currency, lang)}
                        </span>
                      </div>
                      {singleAccountYield && Number.isFinite(singleAccountYield.amount) && Math.round(singleAccountYield.amount) > 0 && (
                        <span className="mt-1 max-w-full break-words text-xs leading-4 text-gray-500">
                          +{formatMoney(singleAccountYield.amount, currency, lang)}{singleAccountYield.isTermProfit
                            ? ` ${lang === 'ru' ? 'за весь срок' : 'total'}`
                            : `/${lang === 'ru' ? 'мес' : 'mo'}`}
                        </span>
                      )}
                      {singleAccount?.type === 'credit' && (
                        <span className="mt-1 block text-right text-[10px] text-amber-400/80">
                          {lang === 'ru' ? 'Лимит:' : 'Limit:'} {formatMoney(singleCreditLimit, currency, lang)}
                        </span>
                      )}
                    </div>
                  </div>

                  {singleAccount && !isCollapsed && (
                    <div className="flex min-h-20 flex-1 items-center justify-center p-3">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          startAdding(singleAccount.type || 'checking');
                          setBank(bankId === 'cash' ? 'none' : bankId);
                        }}
                        className="rounded-lg border border-dashed border-[#30363d] px-6 py-3 text-sm font-medium text-neutral-500 transition-colors hover:border-neutral-500 hover:text-neutral-300"
                      >
                        {lang === 'ru' ? '+ Добавить счет' : '+ Add account'}
                      </button>
                    </div>
                  )}

                  {!singleAccount && !isCollapsed && (
                    <div className="divide-y divide-[#30363d]/40 flex-1">
                      {bankAccounts.map(renderProductRow)}
                    </div>
                  )}
                  {singleAccount && !isCollapsed && calcId === singleAccount.id && renderProductRow(singleAccount)}
                </motion.div>
              );
            })}
          </div>
        ) : (
          /* ========================================================================= */
          /* 3. GROUPED BY CATEGORY (Checking / Savings / Deposits / Cash / Debts)      */
          /* ========================================================================= */
          <div className="mx-auto grid w-full max-w-[1200px] grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:gap-8">
            {availableAccounts.filter(a => a.type !== 'cash').length > 0 && renderGroupedTypeCard({
              groupAccounts: availableAccounts.filter(a => a.type !== 'cash'),
              groupName: lang === 'ru' ? '💳 Дебетовые карты и счета' : '💳 Debit Cards & Checking',
              icon: <CreditCard className="w-4 h-4 shrink-0 text-blue-400" />,
              cardClassName: 'bg-[#0d1117] border border-[#30363d]',
              headerClassName: 'text-neutral-200',
              amountClassName: 'text-neutral-200',
              totalAmount: availableAccounts.filter(a => a.type !== 'cash').reduce((sum, a) => sum + a.balance, 0),
            })}

            {savingsAccounts.length > 0 && renderGroupedTypeCard({
              groupAccounts: savingsAccounts,
              groupName: lang === 'ru' ? '🏦 Вклады и накопительные счета' : '🏦 Savings & Deposits',
              icon: <PiggyBank className="w-4 h-4 shrink-0 text-teal-400" />,
              cardClassName: 'bg-[#0d1117] border border-teal-500/30',
              headerClassName: 'text-teal-300',
              amountClassName: 'text-teal-300',
              totalAmount: totalSavingsFunds,
            })}

            {accounts.filter(a => a.type === 'cash').length > 0 && renderGroupedTypeCard({
              groupAccounts: accounts.filter(a => a.type === 'cash'),
              groupName: lang === 'ru' ? '💵 Наличные' : '💵 Cash',
              icon: <Banknote className="w-4 h-4 shrink-0 text-gray-400" />,
              cardClassName: 'bg-[#0d1117] border border-[#30363d]',
              headerClassName: 'text-gray-300',
              amountClassName: 'text-gray-300',
              totalAmount: accounts.filter(a => a.type === 'cash').reduce((sum, a) => sum + a.balance, 0),
            })}

            {creditCards.length > 0 && renderGroupedTypeCard({
              groupAccounts: creditCards,
              groupName: lang === 'ru' ? '💳 Кредитные карты' : '💳 Credit Cards',
              icon: <CreditCard className="w-4 h-4 shrink-0 text-amber-400" />,
              cardClassName: 'bg-[#0d1117] border border-amber-500/30',
              headerClassName: 'text-amber-300',
              amountClassName: 'text-amber-300',
              totalAmount: totalCreditDebt,
              singleAmount: account => Math.max(0, (account.creditLimit || account.balance) - account.balance),
              multiDetail: (
                <span className="text-[10px] font-normal text-amber-300/70">
                  {lang === 'ru' ? 'Лимит:' : 'Limit:'} {formatMoney(totalCreditLimit, currency, lang)}
                </span>
              ),
            })}

            {debtAccounts.length > 0 && renderGroupedTypeCard({
              groupAccounts: debtAccounts,
              groupName: lang === 'ru' ? '🤝 Кредиты и займы' : '🤝 Loans & Debts',
              icon: <Handshake className="w-4 h-4 shrink-0 text-red-400" />,
              cardClassName: 'bg-[#0d1117] border border-red-500/30',
              headerClassName: 'text-red-300',
              amountClassName: 'text-red-400',
              totalAmount: totalDebts,
              singleAmount: account => Math.abs(account.balance),
              negativeAmount: true,
            })}
          </div>
        )}
      </div>
    </section>
  );
}


function PaymentForm({ 
  isNew, name, setName, amount, setAmount, date, setDate, recurrence, setRecurrence,
  isFlexible, setIsFlexible, category, setCategory, accountId, setAccountId, accounts, cancel, handleSubmit, onRemove, t
}: any) {
  return (
    <Modal title={isNew ? t('add_plan') : t('edit_plan')} onClose={cancel}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <input 
          autoFocus
          type="text" 
          placeholder={t('plan_name')} 
          value={name} 
          onChange={e => setName(e.target.value)}
          className="bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 outline-none focus:border-emerald-500/50 transition-colors placeholder:text-neutral-600 text-neutral-200"
        />
        <div className="grid grid-cols-2 gap-3">
          <input 
            type="number" 
            step="0.01"
            placeholder={t('amount')} 
            value={amount} 
            onChange={e => setAmount(e.target.value)}
            className="bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 outline-none focus:border-emerald-500/50 transition-colors placeholder:text-neutral-600 w-full text-neutral-200"
          />
          {!isFlexible ? (
            <input 
              type="date" 
              value={date} 
              onChange={e => setDate(e.target.value)}
              className="bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 outline-none focus:border-emerald-500/50 transition-colors text-neutral-300 w-full"
              style={{ colorScheme: 'dark' }}
            />
          ) : (
            <div className="bg-[#0d1117]/50 border border-[#30363d] rounded-xl px-4 py-2.5 text-neutral-600 italic text-sm flex items-center">
              {t('flexible_expense')}
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <select 
            disabled={isFlexible}
            value={recurrence || 'none'} 
            onChange={e => setRecurrence(e.target.value as Recurrence)}
            className={`bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 outline-none focus:border-emerald-500/50 transition-colors text-neutral-300 w-full appearance-none ${isFlexible ? 'opacity-50 grayscale' : ''}`}
          >
            <option value="none">{t('rec_none')}</option>
            <option value="weekly">{t('rec_weekly')}</option>
            <option value="monthly">{t('rec_monthly')}</option>
            <option value="yearly">{t('rec_yearly')}</option>
          </select>
          
          <label className="flex items-center gap-3 px-4 py-2.5 bg-[#0d1117] border border-[#30363d] rounded-xl cursor-pointer hover:bg-[#30363d]/30 transition-colors group">
            <input 
              type="checkbox"
              checked={isFlexible}
              onChange={e => {
                setIsFlexible(e.target.checked);
                if (e.target.checked) setRecurrence('monthly');
              }}
              className="hidden"
            />
            <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${isFlexible ? 'bg-emerald-500 border-emerald-500' : 'border-neutral-700 group-hover:border-neutral-600'}`}>
              {isFlexible && <CheckCircle2 className="w-3.5 h-3.5 text-neutral-950" />}
            </div>
            <span className="text-xs font-medium text-neutral-400 group-hover:text-neutral-300">{t('flexible_expense')}</span>
            <span
              title={t('flexible_expense_tooltip')}
              aria-label={t('flexible_expense_tooltip')}
              className="cursor-help text-neutral-500 hover:text-neutral-300"
            >
              <Info className="h-3.5 w-3.5" />
            </span>
          </label>
        </div>
        <label className="flex flex-col gap-1.5 text-xs text-neutral-400">
          <span>{t('payment_category_label')}</span>
          <select
            value={category}
            onChange={e => setCategory(e.target.value as PaymentCategory)}
            className="bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 outline-none focus:border-emerald-500/50 transition-colors text-neutral-300 w-full appearance-none"
          >
            {PAYMENT_CATEGORIES.map(paymentCategory => (
              <option key={paymentCategory} value={paymentCategory}>
                {t(`payment_category_${paymentCategory}` as TxKey)}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-1 gap-3">
          <select 
            value={accountId || ''} 
            onChange={e => setAccountId(e.target.value)}
            className="bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-2.5 outline-none focus:border-emerald-500/50 transition-colors text-neutral-300 w-full appearance-none"
          >
            <option value="">{t('select_account')}</option>
            {accounts.map((acc: any) => (
              <option key={acc.id} value={acc.id}>{acc.name}</option>
            ))}
          </select>
        </div>
        <div className="flex gap-3 justify-end mt-2 pt-4 border-t border-[#30363d]/50">
          {!isNew && (
            <button type="button" onClick={onRemove} className="px-4 py-2.5 text-sm font-medium text-red-400 hover:text-red-300 transition-colors mr-auto flex items-center gap-1.5"><Trash2 className="w-4 h-4"/> {t('cancel') === 'Cancel' ? 'Delete' : 'Удалить'}</button>
          )}
          <button type="button" onClick={cancel} className="px-4 py-2.5 text-sm font-medium text-neutral-400 hover:text-white bg-[#0d1117] border border-[#30363d] rounded-xl transition-colors">{t('cancel')}</button>
          <button type="submit" className="px-4 py-2.5 text-sm font-medium bg-emerald-500 text-neutral-950 rounded-xl hover:bg-emerald-400 transition-colors shadow-[0_0_15px_rgba(16,185,129,0.3)]">{t('save_plan')}</button>
        </div>
      </form>
    </Modal>
  )
}

function PaymentManager({ payments, onAdd, onEdit, onRemove, onToggle, onAddTransaction, categories, t, currency, lang, accounts }: any) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [recurrence, setRecurrence] = useState<Recurrence>('none');
  const [isFlexible, setIsFlexible] = useState(false);
  const [accountId, setAccountId] = useState('');
  const [category, setCategory] = useState<PaymentCategory>('other');
  const [confirmingPayment, setConfirmingPayment] = useState<Payment | null>(null);
  const [confirmationAmount, setConfirmationAmount] = useState('');
  const [confirmationDate, setConfirmationDate] = useState('');
  const [confirmationAccountId, setConfirmationAccountId] = useState('');
  const [confirmationError, setConfirmationError] = useState('');

  const beginPaymentConfirmation = (payment: Payment) => {
    setConfirmingPayment(payment);
    setConfirmationAmount(payment.amount.toString());
    setConfirmationDate(payment.date || getLocalDateInputValue());
    setConfirmationAccountId(
      payment.accountId && accounts.some((account: Account) => account.id === payment.accountId)
        ? payment.accountId
        : ''
    );
    setConfirmationError('');
  };

  const closePaymentConfirmation = () => {
    setConfirmingPayment(null);
    setConfirmationError('');
  };

  const advanceScheduledDate = (scheduledDate: string, recurrence: Recurrence) => {
    const dateToAdvance = new Date(`${scheduledDate}T00:00:00`);
    if (Number.isNaN(dateToAdvance.getTime())) return '';

    if (recurrence === 'weekly') {
      dateToAdvance.setDate(dateToAdvance.getDate() + 7);
      return getLocalDateInputValue(dateToAdvance);
    }

    const originalDay = dateToAdvance.getDate();
    if (recurrence === 'monthly') {
      const nextMonth = dateToAdvance.getMonth() + 1;
      const nextYear = dateToAdvance.getFullYear() + Math.floor(nextMonth / 12);
      const monthIndex = nextMonth % 12;
      const lastDayOfNextMonth = new Date(nextYear, monthIndex + 1, 0).getDate();
      return getLocalDateInputValue(new Date(nextYear, monthIndex, Math.min(originalDay, lastDayOfNextMonth)));
    }

    if (recurrence === 'yearly') {
      const nextYear = dateToAdvance.getFullYear() + 1;
      const lastDayOfNextYearMonth = new Date(nextYear, dateToAdvance.getMonth() + 1, 0).getDate();
      return getLocalDateInputValue(new Date(
        nextYear,
        dateToAdvance.getMonth(),
        Math.min(originalDay, lastDayOfNextYearMonth)
      ));
    }

    return scheduledDate;
  };

  const handlePaymentConfirmation = (event: FormEvent) => {
    event.preventDefault();
    if (!confirmingPayment) return;

    const confirmedAmount = Number(confirmationAmount);
    if (!Number.isFinite(confirmedAmount) || confirmedAmount <= 0) {
      setConfirmationError(t('payment_confirm_amount_error'));
      return;
    }
    if (!confirmationDate) {
      setConfirmationError(t('payment_confirm_date_error'));
      return;
    }

    const selectedAccount = accounts.find((account: Account) => account.id === confirmationAccountId);
    if (!selectedAccount) {
      setConfirmationError(t('payment_confirm_account_error'));
      return;
    }

    const transactionCategoryIds: Record<PaymentCategory, string> = {
      subscriptions: 'exp_subs',
      housing: 'exp_rent',
      transport: 'exp_public_transport',
      internet: 'exp_internet',
      utilities: 'exp_utilities',
      loans: 'exp_loans',
      other: 'exp_other',
    };
    const requestedCategoryId = transactionCategoryIds[confirmingPayment.category || 'other'];
    const transactionCategory = categories.find((item: Category) => (
      item.id === requestedCategoryId && item.type === 'expense'
    )) || categories.find((item: Category) => item.id === 'exp_other' && item.type === 'expense')
      || categories.find((item: Category) => item.type === 'expense' && !item.isParent);
    if (!transactionCategory) {
      setConfirmationError(t('payment_confirm_category_error'));
      return;
    }

    const recurrence = confirmingPayment.recurrence;
    const isRecurringPayment = Boolean(recurrence && recurrence !== 'none');
    const nextScheduledDate = recurrence && recurrence !== 'none'
      ? advanceScheduledDate(confirmingPayment.date || confirmationDate, recurrence)
      : null;
    if (isRecurringPayment && !nextScheduledDate) {
      setConfirmationError(t('payment_confirm_date_error'));
      return;
    }

    onAddTransaction({
      amount: confirmedAmount,
      type: 'expense',
      categoryId: transactionCategory.id,
      accountId: selectedAccount.id,
      date: confirmationDate,
      note: confirmingPayment.name,
    });

    if (isRecurringPayment && nextScheduledDate) {
      const { id, ...updatedPayment } = {
        ...confirmingPayment,
        amount: confirmedAmount,
        date: nextScheduledDate,
        accountId: selectedAccount.id,
      };
      onEdit(id, updatedPayment);
    } else {
      onRemove(confirmingPayment.id);
    }
    closePaymentConfirmation();
  };

  const deferPaymentConfirmation = () => {
    if (
      confirmingPayment
      && !accounts.some((account: Account) => account.id === confirmingPayment.accountId)
      && confirmationAccountId
    ) {
      const { id, ...updatedPayment } = {
        ...confirmingPayment,
        accountId: confirmationAccountId,
      };
      onEdit(id, updatedPayment);
    }
    closePaymentConfirmation();
  };

  const skipPaymentConfirmation = () => {
    if (!confirmingPayment) return;

    const recurrence = confirmingPayment.recurrence;
    const nextScheduledDate = recurrence && recurrence !== 'none'
      ? advanceScheduledDate(confirmingPayment.date || '', recurrence)
      : null;
    if (recurrence && recurrence !== 'none' && !nextScheduledDate) {
      setConfirmationError(t('payment_confirm_date_error'));
      return;
    }

    const { id, ...updatedPayment } = {
      ...confirmingPayment,
      isActive: false,
      ...(nextScheduledDate ? { date: nextScheduledDate } : {}),
    };
    onEdit(id, updatedPayment);
    closePaymentConfirmation();
  };

  const startAdding = () => {
    setEditingId('new');
    setName('');
    setAmount('');
    setDate('');
    setRecurrence('none');
    setIsFlexible(false);
    setAccountId('');
    setCategory('other');
  };

  const startEditing = (p: Payment) => {
    setEditingId(p.id);
    setName(p.name);
    setAmount(p.amount.toString());
    setDate(p.date || '');
    setRecurrence(p.recurrence || 'none');
    setIsFlexible(p.isFlexible || false);
    setAccountId(p.accountId || '');
    setCategory(p.category || 'other');
  };

  const cancel = () => {
    setEditingId(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name || !amount) return;
    if (!isFlexible && !date) return;
    
    const paymentData = { 
      name, 
      amount: parseFloat(amount), 
      date: isFlexible ? undefined : date, 
      recurrence: isFlexible ? 'monthly' : recurrence, 
      isFlexible,
      accountId: accountId || undefined,
      category,
      isActive: editingId === 'new'
        ? true
        : payments.find((payment: Payment) => payment.id === editingId)?.isActive ?? true
    };

    if (editingId === 'new') {
      onAdd(paymentData);
    } else if (editingId) {
      onEdit(editingId, paymentData);
    }
    setEditingId(null);
  };

  const isPaymentPending = (payment: Payment) =>
    payment.isActive
    && !payment.isFlexible
    && payment.date !== undefined
    && payment.date <= getLocalDateInputValue();

  const getNextDueDate = (payment: Payment): Date | null => {
    if (!payment.date || payment.isFlexible) return null;

    const dueDate = new Date(`${payment.date}T00:00:00`);
    if (Number.isNaN(dueDate.getTime())) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    dueDate.setHours(0, 0, 0, 0);

    if (!payment.recurrence || payment.recurrence === 'none') {
      return dueDate;
    }

    while (dueDate < today) {
      if (payment.recurrence === 'weekly') dueDate.setDate(dueDate.getDate() + 7);
      else if (payment.recurrence === 'monthly') dueDate.setMonth(dueDate.getMonth() + 1);
      else if (payment.recurrence === 'yearly') dueDate.setFullYear(dueDate.getFullYear() + 1);
      else return null;
    }
    return dueDate;
  };

  const sortedPayments = [...payments].sort((a: Payment, b: Payment) => {
    const aIsPending = isPaymentPending(a);
    const bIsPending = isPaymentPending(b);
    if (aIsPending !== bIsPending) return aIsPending ? -1 : 1;
    if (a.isFlexible && !b.isFlexible) return -1;
    if (!a.isFlexible && b.isFlexible) return 1;
    const aDate = getNextDueDate(a);
    const bDate = getNextDueDate(b);
    if (!aDate && !bDate) return 0;
    if (!aDate) return 1;
    if (!bDate) return -1;
    return aDate.getTime() - bDate.getTime();
  });
  const activePaymentCount = sortedPayments.filter((payment: Payment) => payment.isActive).length;
  const activePaymentsTotal = sortedPayments.reduce(
    (total: number, payment: Payment) => total + (payment.isActive ? payment.amount : 0),
    0
  );
  const groupPaymentsByMonth = sortedPayments.length >= 8;
  const paymentGroups = groupPaymentsByMonth
    ? sortedPayments.reduce<Array<{ key: string; title: string; payments: Payment[] }>>((groups, payment) => {
      const dueDate = getNextDueDate(payment);
      const paymentDate = payment.date ? new Date(`${payment.date}T00:00:00`) : null;
      const groupingDate = isPaymentPending(payment) && paymentDate && !Number.isNaN(paymentDate.getTime())
        ? paymentDate
        : payment.isFlexible
        ? new Date()
        : dueDate || (paymentDate && !Number.isNaN(paymentDate.getTime()) ? paymentDate : new Date());
      const year = groupingDate.getFullYear();
      const month = groupingDate.getMonth();
      const key = `${year}-${month}`;
      const locale = lang === 'ru' ? 'ru-RU' : 'en-US';
      const titleDate = new Date(year, month, 1);
      const titleOptions: Intl.DateTimeFormatOptions = { month: 'long' };
      if (year !== new Date().getFullYear()) titleOptions.year = 'numeric';
      const rawTitle = titleDate.toLocaleDateString(locale, titleOptions);
      const title = rawTitle.charAt(0).toLocaleUpperCase(locale) + rawTitle.slice(1);
      const lastGroup = groups[groups.length - 1];

      if (lastGroup?.key === key) lastGroup.payments.push(payment);
      else groups.push({ key, title, payments: [payment] });
      return groups;
    }, [])
    : sortedPayments.length > 0
      ? [{ key: 'all', title: '', payments: sortedPayments }]
      : [];

  const getPaymentDateText = (payment: Payment) => {
    if (payment.isFlexible) return t('flexible_expense');
    if (!payment.date) return '';

    const paymentDate = new Date(`${payment.date}T00:00:00`);
    if (Number.isNaN(paymentDate.getTime())) return '';
    if (payment.recurrence === 'monthly') {
      return t('payment_monthly_day').replace('{{day}}', paymentDate.getDate().toString());
    }

    const dateOptions: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' };
    if (paymentDate.getFullYear() !== new Date().getFullYear()) dateOptions.year = 'numeric';
    return paymentDate.toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', dateOptions);
  };

  const getPaymentScheduleText = (payment: Payment) => {
    if (payment.isFlexible) return t('flexible_expense');
    if (payment.recurrence === 'weekly') return t('rec_weekly');
    if (payment.recurrence === 'yearly') {
      const dateText = getPaymentDateText(payment);
      return dateText ? `${t('rec_yearly')} · ${dateText}` : t('rec_yearly');
    }
    return getPaymentDateText(payment);
  };

  const getPaymentCategoryIcon = (paymentCategory: PaymentCategory) => {
    switch (paymentCategory) {
      case 'subscriptions': return <Play className="h-5 w-5 fill-current" />;
      case 'housing': return <Home className="h-5 w-5" />;
      case 'transport': return <Car className="h-5 w-5" />;
      case 'internet': return <Wifi className="h-5 w-5" />;
      case 'utilities': return <Zap className="h-5 w-5" />;
      case 'loans': return <CreditCard className="h-5 w-5" />;
      default: return <Landmark className="h-5 w-5" />;
    }
  };

  const getPaymentCategoryStyle = (paymentCategory: PaymentCategory) => {
    switch (paymentCategory) {
      case 'subscriptions': return 'border-purple-500/25 bg-purple-500/10 text-purple-300';
      case 'housing': return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300';
      case 'transport': return 'border-sky-500/25 bg-sky-500/10 text-sky-300';
      case 'internet': return 'border-blue-500/25 bg-blue-500/10 text-blue-300';
      case 'utilities': return 'border-amber-500/25 bg-amber-500/10 text-amber-300';
      case 'loans': return 'border-rose-500/25 bg-rose-500/10 text-rose-300';
      default: return 'border-neutral-500/25 bg-neutral-500/10 text-neutral-300';
    }
  };

  const getPaymentCategoryLabel = (paymentCategory: PaymentCategory) =>
    t(`payment_category_${paymentCategory}` as TxKey);

  return (
    <section className={`${tokens.components.card} p-4 sm:p-5 flex flex-col gap-4 shrink-0 shadow-sm`}>
      <div className="flex flex-col gap-3 border-b border-[#30363d]/50 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className={tokens.typography.cardTitle}>{t('my_payments_title')}</h2>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
            {t('payment_active_count').replace('{{count}}', activePaymentCount.toString())}
          </span>
          <button
            onClick={() => editingId === 'new' ? cancel() : startAdding()}
            className={tokens.components.buttonPrimary}
          >
            {editingId === 'new' ? t('cancel') : <><Plus className="w-3.5 h-3.5" /> {t('add_plan')}</>}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {editingId !== null && (
          <PaymentForm 
            key="form"
            isNew={editingId === 'new'}
            name={name} setName={setName}
            amount={amount} setAmount={setAmount}
            date={date} setDate={setDate}
            recurrence={recurrence} setRecurrence={setRecurrence}
            isFlexible={isFlexible} setIsFlexible={setIsFlexible}
            category={category} setCategory={setCategory}
            accountId={accountId} setAccountId={setAccountId} accounts={accounts}
            cancel={cancel} handleSubmit={handleSubmit} 
            onRemove={() => { if (editingId !== 'new') onRemove(editingId); cancel(); }} 
            t={t}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmingPayment && (
          <Modal
            title={t('payment_confirm_title').replace('{{name}}', confirmingPayment.name)}
            onClose={closePaymentConfirmation}
          >
            <form onSubmit={handlePaymentConfirmation} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-sm text-neutral-300">
                {t('payment_confirm_amount')}
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={confirmationAmount}
                  onChange={event => {
                    setConfirmationAmount(event.target.value);
                    setConfirmationError('');
                  }}
                  className="w-full rounded-lg border border-[#30363d] bg-[#0d1117] px-3 py-2 text-neutral-100 outline-none focus:border-emerald-500"
                  required
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm text-neutral-300">
                {t('payment_confirm_date')}
                <input
                  type="date"
                  value={confirmationDate}
                  onChange={event => {
                    setConfirmationDate(event.target.value);
                    setConfirmationError('');
                  }}
                  className="w-full rounded-lg border border-[#30363d] bg-[#0d1117] px-3 py-2 text-neutral-100 outline-none focus:border-emerald-500"
                  required
                />
              </label>

              {accounts.some((account: Account) => account.id === confirmingPayment.accountId) ? (
                <div className="flex flex-col gap-1.5 text-sm text-neutral-300">
                  <span>{t('from_account')}</span>
                  <span className="rounded-lg border border-[#30363d] bg-[#0d1117] px-3 py-2 text-neutral-100">
                    {accounts.find((account: Account) => account.id === confirmingPayment.accountId)?.bankName
                      || accounts.find((account: Account) => account.id === confirmingPayment.accountId)?.name}
                  </span>
                </div>
              ) : (
                <label className="flex flex-col gap-1.5 text-sm text-neutral-300">
                  {t('from_account')}
                  <select
                    value={confirmationAccountId}
                    onChange={event => {
                      setConfirmationAccountId(event.target.value);
                      setConfirmationError('');
                    }}
                    className="w-full rounded-lg border border-[#30363d] bg-[#0d1117] px-3 py-2 text-neutral-100 outline-none focus:border-emerald-500"
                  >
                    <option value="">{t('select_account')}</option>
                    {accounts.map((account: Account) => (
                      <option key={account.id} value={account.id}>
                        {account.bankName ? `${account.bankName} · ` : ''}{account.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {confirmationError && (
                <p role="alert" className="text-sm text-rose-400">{confirmationError}</p>
              )}

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={deferPaymentConfirmation}
                  className="rounded-lg border border-[#30363d] px-4 py-2 text-sm font-medium text-neutral-300 transition-colors hover:bg-white/5"
                >
                  {t('payment_not_paid')}
                </button>
                <button
                  type="button"
                  onClick={skipPaymentConfirmation}
                  className="rounded-lg border border-neutral-600/70 px-4 py-2 text-sm font-medium text-neutral-300 transition-colors hover:border-neutral-500 hover:bg-white/5"
                >
                  {t('payment_skip_button')}
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-[#0d1117] transition-colors hover:bg-emerald-400"
                >
                  <Check className="h-4 w-4" />
                  {t('payment_confirm_paid')}
                </button>
              </div>
            </form>
          </Modal>
        )}
      </AnimatePresence>

      <div className="flex max-h-[460px] flex-col gap-3 overflow-y-auto compact-scrollbar pr-1">
        {sortedPayments.length === 0 && (
          <div className="text-neutral-400 italic text-xs text-center py-6">{t('no_plans')}</div>
        )}

        {paymentGroups.map(group => (
          <div key={group.key} className="flex flex-col gap-3">
            {groupPaymentsByMonth && (
              <h3 className="px-3 py-2 text-xs font-semibold tracking-wide text-neutral-500">
                {group.title}
              </h3>
            )}
            <AnimatePresence mode="popLayout">
              {group.payments.map(payment => {
                const linkedAccount = accounts.find((account: Account) => account.id === payment.accountId);
                const accountLabel = linkedAccount?.bankName || linkedAccount?.name || '';
                const paymentCategory = PAYMENT_CATEGORIES.find(value => value === payment.category) || 'other';
                const isPending = isPaymentPending(payment);

                return (
                  <motion.div
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: payment.isActive ? 1 : 0.5, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    key={payment.id}
                    onClick={isPending ? () => beginPaymentConfirmation(payment) : undefined}
                    className={`group flex items-center gap-2 rounded-xl border px-3 py-3 shadow-sm transition-colors ${
                      isPending
                        ? 'cursor-pointer border-amber-500/30 bg-amber-500/[0.06] hover:bg-amber-500/10'
                        : 'border-[#30363d] bg-[#1c222b] hover:border-[#484f58]'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      {isPending ? (
                        <div className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left">
                          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${getPaymentCategoryStyle(paymentCategory)}`}>
                            {getPaymentCategoryIcon(paymentCategory)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="truncate text-sm font-semibold leading-tight text-neutral-100">
                              {payment.name}
                            </h4>
                            <p className="mt-1 truncate text-xs text-neutral-500">
                              {[getPaymentScheduleText(payment), accountLabel].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={event => {
                                event.stopPropagation();
                                beginPaymentConfirmation(payment);
                              }}
                              className="whitespace-nowrap text-[10px] font-medium leading-none text-amber-300 transition-colors hover:text-amber-200 sm:text-xs"
                            >
                              {t('payment_confirm_question')}
                            </button>
                            <div className="flex flex-col items-end gap-1">
                              <span className="whitespace-nowrap font-mono text-sm font-bold tabular-nums text-neutral-100 sm:text-base">
                                {formatMoney(payment.amount, currency, lang)}
                              </span>
                              <span className="text-xs text-neutral-500">
                                {getPaymentCategoryLabel(paymentCategory)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-pressed={payment.isActive}
                          onClick={event => {
                            event.stopPropagation();
                            onToggle(payment.id);
                          }}
                          className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
                        >
                          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${getPaymentCategoryStyle(paymentCategory)}`}>
                            {getPaymentCategoryIcon(paymentCategory)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className={`truncate text-sm font-semibold leading-tight ${payment.isActive ? 'text-neutral-100' : 'text-neutral-400'}`}>
                              {payment.name}
                            </h4>
                            <p className="mt-1 truncate text-xs text-neutral-500">
                              {[getPaymentScheduleText(payment), accountLabel].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <span className={`font-mono text-sm font-bold tabular-nums sm:text-base ${payment.isActive ? 'text-neutral-100' : 'text-neutral-400 line-through'}`}>
                              {formatMoney(payment.amount, currency, lang)}
                            </span>
                            <div className="flex flex-col items-end">
                              <span className="text-xs text-neutral-500">
                                {getPaymentCategoryLabel(paymentCategory)}
                              </span>
                              {!payment.isActive && (
                                <span className="text-[10px] font-medium text-neutral-500">
                                  {t('payment_skipped')}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      )}
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center">
                        <button
                          type="button"
                          aria-label={`${t('payment_edit')}: ${payment.name}`}
                          onClick={event => {
                            event.stopPropagation();
                            startEditing(payment);
                          }}
                          className="rounded-md border border-[#30363d] bg-[#0d1117] p-1.5 text-neutral-400 transition-colors hover:text-emerald-400 sm:opacity-0 sm:group-hover:opacity-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        ))}
      </div>

      <div className="sticky bottom-0 mt-1 flex items-center justify-between border-t border-[#30363d]/60 bg-[#161b22] pr-[52px] pt-4">
        <span className="text-sm font-semibold text-neutral-300">{t('payment_total')}</span>
        <span className="font-mono text-lg font-bold tabular-nums text-neutral-100">
          {formatMoney(activePaymentsTotal, currency, lang)}
        </span>
      </div>
    </section>
  );
}
