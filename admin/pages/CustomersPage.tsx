/**
 * 客戶管理頁面（CRM 升級版）
 * 支援：同步新舊 VIP 方案與期限、手動加扣點數、贈送／回收牌面風格、查閱該用戶歷史訂單、客服備註、停用帳號封鎖
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
    getUsers,
    getUserById,
    getUserStats,
    setUserVipPlan,
    adjustUserCredits,
    updateUserFreeQuota,
    resetUserMonthlyQuota,
    updateUserAdminNote,
    toggleUserActive,
    getUserCrmExtras,
    grantOrRevokeUserStyle,
    isProfileVip,
    GetUsersResult,
    UserStats,
} from '../../services/adminService';
import { getAllStylesForAdmin, CardStyle } from '../../services/cardStyleService';
import { AdminOrder, formatMoney } from '../../services/orderService';
import { UserProfile } from '../../services/userService';
import { useToast } from '../../components/Toast';

const SUB_BADGES: Record<string, { label: string; cls: string }> = {
    lifetime: { label: '👑 終身 VIP', cls: 'bg-amber-500/20 text-amber-300' },
    yearly: { label: '🌟 年費 VIP', cls: 'bg-purple-500/20 text-purple-300' },
    monthly: { label: '📅 月費 VIP', cls: 'bg-blue-500/20 text-blue-300' },
    credits: { label: '🎯 點數會員', cls: 'bg-emerald-500/20 text-emerald-300' },
    free: { label: '免費', cls: 'bg-gray-600 text-gray-300' },
};

// 用戶 CRM 詳情彈窗
const UserDetailModal: React.FC<{
    user: UserProfile | null;
    allStyles: CardStyle[];
    onClose: () => void;
    onUpdate: (userId: string) => void;
}> = ({ user, allStyles, onClose, onUpdate }) => {
    const toast = useToast();
    const [tab, setTab] = useState<'rights' | 'orders' | 'styles'>('rights');
    const [isUpdating, setIsUpdating] = useState(false);

    // VIP 方案設定
    const [vipPlan, setVipPlan] = useState<'free' | 'monthly' | 'yearly' | 'lifetime'>('free');
    const [vipDays, setVipDays] = useState('30');
    const [vipReason, setVipReason] = useState('');

    // 點數調整
    const [creditsDelta, setCreditsDelta] = useState('');
    const [creditsReason, setCreditsReason] = useState('');

    // 免費額度 & 客服備註
    const [quotaInput, setQuotaInput] = useState('');
    const [adminNote, setAdminNote] = useState('');

    // 額外資料：訂單與擁有風格
    const [orders, setOrders] = useState<AdminOrder[]>([]);
    const [ownedStyleIds, setOwnedStyleIds] = useState<string[]>([]);
    const [loadingExtras, setLoadingExtras] = useState(false);

    useEffect(() => {
        if (!user) return;
        const sub = (user.subscription_type as any) || (user.is_vip ? 'lifetime' : 'free');
        setVipPlan(['free', 'monthly', 'yearly', 'lifetime'].includes(sub) ? sub : 'free');
        setAdminNote(user.admin_note || '');
        setTab('rights');

        const uid = user.user_id || user.id;
        setLoadingExtras(true);
        getUserCrmExtras(uid).then((extras) => {
            setOrders(extras.orders);
            setOwnedStyleIds(extras.ownedStyleIds);
            setLoadingExtras(false);
        });
    }, [user]);

    if (!user) return null;

    const effectiveVip = isProfileVip(user);
    const targetUid = user.user_id || user.id;

    const handleSaveVip = async () => {
        setIsUpdating(true);
        let expiresAt: Date | null = null;
        if (vipPlan === 'monthly' || vipPlan === 'yearly') {
            const days = parseInt(vipDays, 10) || (vipPlan === 'yearly' ? 365 : 30);
            expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + days);
        }
        const res = await setUserVipPlan(user.id, vipPlan, expiresAt, vipReason.trim() || '後台調整');
        if (res.success) {
            toast.success(res.message);
            setVipReason('');
            onUpdate(user.id);
        } else {
            toast.error(res.message);
        }
        setIsUpdating(false);
    };

    const handleAdjustCredits = async (deltaOverride?: number) => {
        const delta = deltaOverride ?? parseInt(creditsDelta, 10);
        if (isNaN(delta) || delta === 0) {
            toast.error('請輸入非 0 整數（正數加點、負數扣點）');
            return;
        }
        setIsUpdating(true);
        const res = await adjustUserCredits(user.id, delta, creditsReason.trim() || '後台點數調整');
        if (res.success) {
            toast.success(res.message);
            setCreditsDelta('');
            setCreditsReason('');
            onUpdate(user.id);
        } else {
            toast.error(res.message);
        }
        setIsUpdating(false);
    };

    const handleUpdateQuota = async () => {
        const newQuota = parseInt(quotaInput, 10);
        if (isNaN(newQuota) || newQuota < 0) {
            toast.error('請輸入有效的數字');
            return;
        }
        setIsUpdating(true);
        const success = await updateUserFreeQuota(user.id, newQuota);
        if (success) {
            setQuotaInput('');
            toast.success('免費額度已同步更新');
            onUpdate(user.id);
        } else {
            toast.error('更新失敗');
        }
        setIsUpdating(false);
    };

    const handleResetQuota = async () => {
        setIsUpdating(true);
        const success = await resetUserMonthlyQuota(user.id);
        if (success) {
            toast.success('已重置本月免費額度');
            onUpdate(user.id);
        }
        setIsUpdating(false);
    };

    const handleSaveNote = async () => {
        setIsUpdating(true);
        const ok = await updateUserAdminNote(user.id, adminNote.trim());
        if (ok) {
            toast.success('客服備註已儲存');
            onUpdate(user.id);
        } else {
            toast.error('儲存失敗（請確認已執行 P0 SQL 升級腳本）');
        }
        setIsUpdating(false);
    };

    const handleToggleActive = async () => {
        if (!confirm(`確定要${user.is_active ? '停用封鎖' : '恢復啟用'}此用戶？停用後該帳號在前台將無法登入使用。`)) return;
        setIsUpdating(true);
        const success = await toggleUserActive(user.id, !user.is_active);
        if (success) {
            toast.success(user.is_active ? '帳號已停用' : '帳號已恢復啟用');
            onUpdate(user.id);
        }
        setIsUpdating(false);
    };

    const handleToggleStyle = async (style: CardStyle, currentlyOwned: boolean) => {
        setIsUpdating(true);
        const res = await grantOrRevokeUserStyle(targetUid, style.id, !currentlyOwned, '後台手動調整');
        if (res.success) {
            toast.success(res.message);
            setOwnedStyleIds(prev => currentlyOwned ? prev.filter(id => id !== style.id) : [...prev, style.id]);
        } else {
            toast.error(res.message);
        }
        setIsUpdating(false);
    };

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" onClick={onClose}>
            <div className="bg-gray-800 rounded-2xl border border-gray-700 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className="p-5 border-b border-gray-700 flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-bold text-white flex items-center gap-2">
                            {user.display_name || '未設定名稱'}
                            {!user.is_active && <span className="px-2 py-0.5 text-xs rounded bg-red-500/20 text-red-400">已停用</span>}
                        </h3>
                        <p className="text-gray-400 text-xs mt-0.5">{user.email} · 註冊：{new Date(user.created_at).toLocaleDateString('zh-TW')}</p>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl px-2">&times;</button>
                </div>

                {/* 分頁標籤 */}
                <div className="flex border-b border-gray-700 px-5 pt-2 gap-2">
                    {[
                        { id: 'rights', label: '👑 權益與點數' },
                        { id: 'orders', label: `🧾 歷史訂單 (${orders.length})` },
                        { id: 'styles', label: `🎨 牌面權限 (${ownedStyleIds.length})` },
                    ].map(t => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setTab(t.id as any)}
                            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                                tab === t.id ? 'border-amber-500 text-amber-400' : 'border-transparent text-gray-400 hover:text-white'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {/* Content */}
                <div className="p-5 overflow-y-auto space-y-5 flex-1">
                    {tab === 'rights' && (
                        <>
                            {/* 統計總覽 */}
                            <div className="grid grid-cols-3 gap-3">
                                <div className="bg-gray-900 rounded-xl p-3 text-center">
                                    <p className="text-2xl font-bold text-white">{user.total_readings_count || 0}</p>
                                    <p className="text-gray-400 text-xs mt-1">累計占卜</p>
                                </div>
                                <div className="bg-gray-900 rounded-xl p-3 text-center">
                                    <p className="text-2xl font-bold text-amber-400">{user.credits_balance ?? 0}</p>
                                    <p className="text-gray-400 text-xs mt-1">點數餘額</p>
                                </div>
                                <div className="bg-gray-900 rounded-xl p-3 text-center">
                                    <p className="text-2xl font-bold text-blue-400">
                                        {effectiveVip ? '∞' : `${Math.max(0, 3 - (user.free_readings_used ?? 0))}/3`}
                                    </p>
                                    <p className="text-gray-400 text-xs mt-1">免費額度</p>
                                </div>
                            </div>

                            {/* VIP 方案同步管理 */}
                            <div className="bg-gray-900 rounded-xl p-4 space-y-3">
                                <div className="flex items-center justify-between">
                                    <p className="text-white font-bold text-sm">👑 VIP 訂閱方案（同步更新新舊欄位）</p>
                                    <span className="text-xs text-gray-400">
                                        到期：{(user.subscription_expires_at || user.vip_expires_at)
                                            ? new Date((user.subscription_expires_at || user.vip_expires_at)!).toLocaleDateString('zh-TW')
                                            : (effectiveVip ? '永久有效' : '無')}
                                    </span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {([
                                        { id: 'free', label: '降回免費' },
                                        { id: 'monthly', label: '月費 VIP' },
                                        { id: 'yearly', label: '年費 VIP' },
                                        { id: 'lifetime', label: '終身 VIP' },
                                    ] as const).map(opt => (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => {
                                                setVipPlan(opt.id);
                                                if (opt.id === 'monthly') setVipDays('30');
                                                if (opt.id === 'yearly') setVipDays('365');
                                            }}
                                            className={`py-2 px-3 rounded-lg text-xs font-bold border transition-all ${
                                                vipPlan === opt.id
                                                    ? 'bg-amber-500 text-black border-amber-400'
                                                    : 'bg-gray-800 text-gray-300 border-gray-700 hover:border-gray-500'
                                            }`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                                {(vipPlan === 'monthly' || vipPlan === 'yearly') && (
                                    <div className="flex items-center gap-2">
                                        <label className="text-xs text-gray-400 whitespace-nowrap">有效天數（從今日起算）：</label>
                                        <input
                                            type="number"
                                            value={vipDays}
                                            onChange={e => setVipDays(e.target.value)}
                                            min={1}
                                            className="w-24 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-white"
                                        />
                                        <span className="text-xs text-gray-500">天</span>
                                    </div>
                                )}
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={vipReason}
                                        onChange={e => setVipReason(e.target.value)}
                                        placeholder="調整原因（例：KOL 體驗 / 客訴補償）"
                                        className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white"
                                    />
                                    <button
                                        type="button"
                                        disabled={isUpdating}
                                        onClick={handleSaveVip}
                                        className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-lg text-xs disabled:opacity-50"
                                    >
                                        套用 VIP 設定
                                    </button>
                                </div>
                            </div>

                            {/* 手動加扣點數 */}
                            <div className="bg-gray-900 rounded-xl p-4 space-y-3">
                                <p className="text-white font-bold text-sm">🎯 手動加扣點數（目前：{user.credits_balance ?? 0} 點）</p>
                                <div className="flex flex-wrap gap-2">
                                    {[+1, +3, +5, +10, -1, -5].map(n => (
                                        <button
                                            key={n}
                                            type="button"
                                            disabled={isUpdating}
                                            onClick={() => handleAdjustCredits(n)}
                                            className={`px-3 py-1 rounded text-xs font-bold ${
                                                n > 0 ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30' : 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
                                            }`}
                                        >
                                            {n > 0 ? `+${n} 點` : `${n} 點`}
                                        </button>
                                    ))}
                                </div>
                                <div className="flex gap-2">
                                    <input
                                        type="number"
                                        value={creditsDelta}
                                        onChange={e => setCreditsDelta(e.target.value)}
                                        placeholder="自訂增減 (如 20 或 -3)"
                                        className="w-40 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white"
                                    />
                                    <input
                                        type="text"
                                        value={creditsReason}
                                        onChange={e => setCreditsReason(e.target.value)}
                                        placeholder="原因（選填）"
                                        className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white"
                                    />
                                    <button
                                        type="button"
                                        disabled={isUpdating || !creditsDelta}
                                        onClick={() => handleAdjustCredits()}
                                        className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold disabled:opacity-50"
                                    >
                                        執行
                                    </button>
                                </div>
                            </div>

                            {/* 免費額度調整 */}
                            {!effectiveVip && (
                                <div className="bg-gray-900 rounded-xl p-4 space-y-3">
                                    <p className="text-white font-bold text-sm">🆓 免費額度調整</p>
                                    <div className="flex gap-2">
                                        <input
                                            type="number"
                                            placeholder="設定剩餘免費次數"
                                            value={quotaInput}
                                            onChange={(e) => setQuotaInput(e.target.value)}
                                            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white"
                                        />
                                        <button
                                            type="button"
                                            onClick={handleUpdateQuota}
                                            disabled={isUpdating || !quotaInput}
                                            className="px-4 py-2 bg-blue-500 text-white rounded-lg text-xs hover:bg-blue-400 disabled:opacity-50"
                                        >
                                            設定
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleResetQuota}
                                            disabled={isUpdating}
                                            className="px-4 py-2 bg-gray-700 text-gray-200 rounded-lg text-xs hover:bg-gray-600 disabled:opacity-50"
                                        >
                                            重置為 3 次
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* 客服備註 & 帳號停用 */}
                            <div className="bg-gray-900 rounded-xl p-4 space-y-3">
                                <p className="text-white font-bold text-sm">📝 客服備註（僅管理員可見）</p>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={adminNote}
                                        onChange={e => setAdminNote(e.target.value)}
                                        placeholder="記錄客訴處理歷程、特殊方案來源等..."
                                        className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white"
                                    />
                                    <button
                                        type="button"
                                        disabled={isUpdating}
                                        onClick={handleSaveNote}
                                        className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-xs"
                                    >
                                        儲存備註
                                    </button>
                                </div>
                                <div className="pt-3 border-t border-gray-800 flex items-center justify-between">
                                    <div>
                                        <p className="text-white text-sm font-medium">帳號封鎖狀態</p>
                                        <p className={`text-xs ${user.is_active ? 'text-green-400' : 'text-red-400'}`}>
                                            {user.is_active ? '正常使用中' : '已停用封鎖（前台會自動登出攔截）'}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleToggleActive}
                                        disabled={isUpdating}
                                        className={`px-4 py-2 rounded-lg text-xs font-bold transition-all disabled:opacity-50 ${
                                            user.is_active
                                                ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                                                : 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
                                        }`}
                                    >
                                        {user.is_active ? '停用封鎖帳號' : '解除封鎖'}
                                    </button>
                                </div>
                            </div>
                        </>
                    )}

                    {tab === 'orders' && (
                        loadingExtras ? (
                            <p className="text-center text-gray-500 py-8">載入訂單中...</p>
                        ) : orders.length === 0 ? (
                            <p className="text-center text-gray-500 py-8">此用戶尚無付款紀錄</p>
                        ) : (
                            <div className="space-y-2">
                                {orders.map(o => (
                                    <div key={o.id} className="p-3 bg-gray-900 rounded-lg flex items-center justify-between text-xs">
                                        <div>
                                            <div className="text-white font-medium">{o.payment_type} · {formatMoney(Number(o.amount), o.currency || 'TWD')}</div>
                                            <div className="text-gray-500 mt-0.5">
                                                {new Date(o.created_at).toLocaleString('zh-TW')} · 單號 {o.provider_transaction_id || '-'}
                                            </div>
                                        </div>
                                        <span className={`px-2 py-0.5 rounded-full ${
                                            o.status === 'completed' ? 'bg-green-500/20 text-green-400'
                                                : o.status === 'refunded' ? 'bg-purple-500/20 text-purple-300'
                                                    : 'bg-yellow-500/20 text-yellow-400'
                                        }`}>
                                            {o.status}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )
                    )}

                    {tab === 'styles' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {allStyles.filter(s => !s.is_free).map(style => {
                                const owned = ownedStyleIds.includes(style.id);
                                return (
                                    <div key={style.id} className="p-3 bg-gray-900 rounded-lg flex items-center justify-between">
                                        <div className="min-w-0 pr-2">
                                            <p className="text-white text-sm font-medium truncate">{style.name_zh}</p>
                                            <p className="text-gray-500 text-xs">NT$ {style.price}</p>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={isUpdating}
                                            onClick={() => handleToggleStyle(style, owned)}
                                            className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap ${
                                                owned
                                                    ? 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
                                                    : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                                            }`}
                                        >
                                            {owned ? '回收權限' : '+ 贈送解鎖'}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const CustomersPage: React.FC = () => {
    const [searchTerm, setSearchTerm] = useState('');
    const [filter, setFilter] = useState<'all' | 'vip' | 'free' | 'disabled'>('all');
    const [currentPage, setCurrentPage] = useState(1);
    const [isLoading, setIsLoading] = useState(true);
    const [result, setResult] = useState<GetUsersResult>({ users: [], total: 0, page: 1, totalPages: 0 });
    const [stats, setStats] = useState<UserStats | null>(null);
    const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
    const [allStyles, setAllStyles] = useState<CardStyle[]>([]);

    const ITEMS_PER_PAGE = 15;

    const loadData = useCallback(async () => {
        setIsLoading(true);
        const [usersResult, statsResult] = await Promise.all([
            getUsers({
                page: currentPage,
                limit: ITEMS_PER_PAGE,
                search: searchTerm,
                filter,
            }),
            getUserStats(),
        ]);
        setResult(usersResult);
        setStats(statsResult);
        setIsLoading(false);
    }, [currentPage, filter, searchTerm]);

    useEffect(() => {
        loadData();
    }, [currentPage, filter]);

    useEffect(() => {
        getAllStylesForAdmin().then(setAllStyles).catch(() => {});
    }, []);

    const handleSearch = () => {
        setCurrentPage(1);
        loadData();
    };

    const handleUserUpdate = async (userId: string) => {
        await loadData();
        const fresh = await getUserById(userId);
        if (fresh) setSelectedUser(fresh);
    };

    return (
        <div className="space-y-6">
            {/* 統計卡片 */}
            {stats && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                        <p className="text-3xl font-bold text-white">{stats.totalUsers}</p>
                        <p className="text-gray-400 text-sm">總用戶</p>
                    </div>
                    <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                        <p className="text-3xl font-bold text-amber-400">{stats.vipUsers}</p>
                        <p className="text-gray-400 text-sm">VIP 用戶</p>
                    </div>
                    <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                        <p className="text-3xl font-bold text-blue-400">{stats.activeToday}</p>
                        <p className="text-gray-400 text-sm">今日活躍</p>
                    </div>
                    <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                        <p className="text-3xl font-bold text-green-400">{stats.newThisMonth}</p>
                        <p className="text-gray-400 text-sm">本月新增</p>
                    </div>
                </div>
            )}

            {/* 搜尋列 */}
            <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1 flex gap-2">
                    <input
                        type="text"
                        placeholder="搜尋用戶 Email 或名稱..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                        className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-amber-500"
                    />
                    <button
                        onClick={handleSearch}
                        className="px-6 py-3 bg-amber-500 text-black font-bold rounded-lg hover:bg-amber-400"
                    >
                        搜尋
                    </button>
                </div>
                <select
                    value={filter}
                    onChange={(e) => {
                        setFilter(e.target.value as any);
                        setCurrentPage(1);
                    }}
                    className="bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none"
                >
                    <option value="all">所有用戶</option>
                    <option value="vip">VIP 用戶</option>
                    <option value="free">免費用戶</option>
                    <option value="disabled">已停用帳號</option>
                </select>
            </div>

            {/* 用戶列表 */}
            <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                {isLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="w-10 h-10 border-4 border-amber-500/20 border-t-amber-500 rounded-full animate-spin"></div>
                    </div>
                ) : result.users.length === 0 ? (
                    <div className="text-center py-20 text-gray-400">
                        <p className="text-4xl mb-4">👥</p>
                        <p>沒有找到用戶</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-gray-700 bg-gray-900">
                                    <th className="text-left px-5 py-4 text-gray-400 font-medium">用戶</th>
                                    <th className="text-left px-5 py-4 text-gray-400 font-medium">方案狀態</th>
                                    <th className="text-left px-5 py-4 text-gray-400 font-medium">點數 / 免費額度</th>
                                    <th className="text-left px-5 py-4 text-gray-400 font-medium">占卜次數</th>
                                    <th className="text-left px-5 py-4 text-gray-400 font-medium">加入日期</th>
                                    <th className="text-right px-5 py-4 text-gray-400 font-medium">操作</th>
                                </tr>
                            </thead>
                            <tbody>
                                {result.users.map((user) => {
                                    const subKey = user.subscription_type || (user.is_vip ? 'lifetime' : 'free');
                                    const subBadge = SUB_BADGES[subKey] || SUB_BADGES.free;
                                    const vip = isProfileVip(user);
                                    return (
                                        <tr key={user.id} className={`border-b border-gray-700 hover:bg-gray-700/50 ${!user.is_active ? 'opacity-50' : ''}`}>
                                            <td className="px-5 py-4">
                                                <p className="text-white font-medium">{user.display_name || '未設定'}</p>
                                                <p className="text-gray-400 text-xs">{user.email}</p>
                                                {user.admin_note && (
                                                    <p className="text-amber-400/80 text-xs mt-0.5 truncate max-w-[220px]">📝 {user.admin_note}</p>
                                                )}
                                            </td>
                                            <td className="px-5 py-4">
                                                <span className={`px-2.5 py-1 rounded-full text-xs ${subBadge.cls}`}>
                                                    {subBadge.label}
                                                </span>
                                                {!user.is_active && (
                                                    <span className="ml-2 px-2 py-0.5 bg-red-500/20 text-red-400 rounded-full text-xs">停用</span>
                                                )}
                                            </td>
                                            <td className="px-5 py-4">
                                                <div className="text-amber-400 font-bold">{user.credits_balance ?? 0} 點</div>
                                                <div className="text-xs text-gray-400">
                                                    {vip ? 'VIP 無限' : `免費剩 ${Math.max(0, 3 - (user.free_readings_used ?? 0))}/3`}
                                                </div>
                                            </td>
                                            <td className="px-5 py-4 text-white">{user.total_readings_count || 0}</td>
                                            <td className="px-5 py-4 text-gray-400">
                                                {new Date(user.created_at).toLocaleDateString('zh-TW')}
                                            </td>
                                            <td className="px-5 py-4 text-right">
                                                <button
                                                    onClick={() => setSelectedUser(user)}
                                                    className="px-3 py-1.5 rounded-lg bg-blue-500/20 text-blue-300 hover:bg-blue-500/30 text-xs font-bold"
                                                >
                                                    管理 / CRM
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* 分頁 */}
            {result.totalPages > 1 && (
                <div className="flex justify-between items-center">
                    <p className="text-gray-400 text-sm">
                        第 {currentPage} 頁，共 {result.totalPages} 頁（{result.total} 筆）
                    </p>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                            className="px-4 py-2 bg-gray-800 text-gray-300 rounded-lg disabled:opacity-50"
                        >
                            上一頁
                        </button>
                        <button
                            onClick={() => setCurrentPage(p => Math.min(result.totalPages, p + 1))}
                            disabled={currentPage === result.totalPages}
                            className="px-4 py-2 bg-gray-800 text-gray-300 rounded-lg disabled:opacity-50"
                        >
                            下一頁
                        </button>
                    </div>
                </div>
            )}

            {/* 用戶 CRM 詳情彈窗 */}
            <UserDetailModal
                user={selectedUser}
                allStyles={allStyles}
                onClose={() => setSelectedUser(null)}
                onUpdate={handleUserUpdate}
            />
        </div>
    );
};

export default CustomersPage;
