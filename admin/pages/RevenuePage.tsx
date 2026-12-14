/**
 * 金流・訂單・退款管理中心（升級版收入報表）
 * 支援：實收淨額／4 大分類營收、30 日趨勢圖、訂單多維篩選搜尋、人工核單補發、全額／部分退款並自動回收權益、CSV 匯出、操作稽核日誌
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
    AdminOrder,
    RevenueBreakdown,
    AuditLogEntry,
    USD_TO_TWD_RATE,
    formatMoney,
    getAdminOrders,
    getRevenueBreakdown,
    approvePendingPayment,
    refundPayment,
    exportOrdersToCsv,
    getOrderNetAmount,
    getOrderNetAmountUsd,
    getRecentAuditLogs,
} from '../../services/orderService';
import { useToast } from '../../components/Toast';

const PAYMENT_TYPE_LABELS: Record<string, string> = {
    credits: '🎯 點數購買',
    monthly: '📅 VIP 月費',
    yearly: '🌟 VIP 年費',
    lifetime: '👑 終身 VIP',
    card_style: '🎨 牌面風格',
};

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
    completed: { label: '✅ 已完成', cls: 'bg-green-500/20 text-green-400' },
    pending: { label: '⏳ 待付款', cls: 'bg-yellow-500/20 text-yellow-400' },
    failed: { label: '❌ 失敗', cls: 'bg-red-500/20 text-red-400' },
    refunded: { label: '↩️ 已全額退款', cls: 'bg-purple-500/20 text-purple-300' },
    partially_refunded: { label: '↩️ 部分退款', cls: 'bg-indigo-500/20 text-indigo-300' },
};

const PROVIDER_LABELS: Record<string, string> = {
    google_play: '🤖 Google Play',
    apple_iap: '🍎 App Store',
    ecpay: '💳 綠界 ECPay',
    manual: '🛠️ 人工核單',
};

const RevenuePage: React.FC = () => {
    const toast = useToast();
    const [displayCurrency, setDisplayCurrency] = useState<'USD' | 'TWD'>('USD');
    const [breakdown, setBreakdown] = useState<RevenueBreakdown | null>(null);
    const [orders, setOrders] = useState<AdminOrder[]>([]);
    const [totalOrders, setTotalOrders] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [page, setPage] = useState(1);
    const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

    // 篩選條件
    const [statusFilter, setStatusFilter] = useState('all');
    const [typeFilter, setTypeFilter] = useState('all');
    const [providerFilter, setProviderFilter] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');

    const formatKpi = (usdAmount: number): string => {
        if (displayCurrency === 'USD') return formatMoney(usdAmount, 'USD');
        return formatMoney(usdAmount * USD_TO_TWD_RATE, 'TWD');
    };

    const [isLoadingStats, setIsLoadingStats] = useState(true);
    const [isLoadingOrders, setIsLoadingOrders] = useState(true);
    const [isExporting, setIsExporting] = useState(false);

    // 人工核單彈窗
    const [approveTarget, setApproveTarget] = useState<AdminOrder | null>(null);
    const [approveNote, setApproveNote] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // 退款彈窗
    const [refundTarget, setRefundTarget] = useState<AdminOrder | null>(null);
    const [refundAmount, setRefundAmount] = useState('');
    const [refundReason, setRefundReason] = useState('');
    const [refundTxId, setRefundTxId] = useState('');
    const [revokeEntitlement, setRevokeEntitlement] = useState(true);

    const PAGE_SIZE = 15;

    const loadStats = useCallback(async () => {
        setIsLoadingStats(true);
        const [rev, logs] = await Promise.all([
            getRevenueBreakdown(),
            getRecentAuditLogs(10),
        ]);
        setBreakdown(rev);
        setAuditLogs(logs);
        setIsLoadingStats(false);
    }, []);

    const loadOrders = useCallback(async () => {
        setIsLoadingOrders(true);
        const res = await getAdminOrders({
            page,
            limit: PAGE_SIZE,
            status: statusFilter,
            paymentType: typeFilter,
            provider: providerFilter,
            search: searchTerm,
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
        });
        setOrders(res.orders);
        setTotalOrders(res.total);
        setTotalPages(res.totalPages);
        setIsLoadingOrders(false);
    }, [page, statusFilter, typeFilter, providerFilter, searchTerm, dateFrom, dateTo]);

    useEffect(() => {
        loadStats();
    }, [loadStats]);

    useEffect(() => {
        loadOrders();
    }, [loadOrders]);

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setPage(1);
        loadOrders();
    };

    const handleExportCsv = async () => {
        setIsExporting(true);
        try {
            const res = await getAdminOrders({
                page: 1,
                limit: 1000,
                status: statusFilter,
                paymentType: typeFilter,
                provider: providerFilter,
                search: searchTerm,
                dateFrom: dateFrom || undefined,
                dateTo: dateTo || undefined,
            });
            if (res.orders.length === 0) {
                toast.info('目前篩選條件下沒有可匯出的訂單');
            } else {
                exportOrdersToCsv(res.orders);
                toast.success(`已匯出 ${res.orders.length} 筆訂單 CSV`);
            }
        } finally {
            setIsExporting(false);
        }
    };

    const handleApproveConfirm = async () => {
        if (!approveTarget) return;
        setIsSubmitting(true);
        const res = await approvePendingPayment(approveTarget.id, approveNote.trim() || '管理員核對綠界後台已入帳');
        setIsSubmitting(false);
        if (res.success) {
            toast.success(res.message);
            setApproveTarget(null);
            setApproveNote('');
            await Promise.all([loadStats(), loadOrders()]);
        } else {
            toast.error(res.message);
        }
    };

    const openRefundModal = (order: AdminOrder) => {
        setRefundTarget(order);
        setRefundAmount(String(getOrderNetAmount(order)));
        setRefundReason('');
        setRefundTxId('');
        setRevokeEntitlement(true);
    };

    const handleRefundConfirm = async () => {
        if (!refundTarget) return;
        const amt = Number(refundAmount);
        if (!amt || amt <= 0 || amt > Number(refundTarget.amount)) {
            toast.error(`退款金額必須介於 0.01 ~ ${refundTarget.amount} 之間`);
            return;
        }
        if (!refundReason.trim()) {
            toast.error('請填寫退款原因（供帳務稽核保存）');
            return;
        }

        setIsSubmitting(true);
        const res = await refundPayment({
            paymentId: refundTarget.id,
            refundAmount: amt,
            reason: refundReason.trim(),
            refundTransactionId: refundTxId.trim() || undefined,
            revokeEntitlement,
        });
        setIsSubmitting(false);

        if (res.success) {
            toast.success(res.message);
            setRefundTarget(null);
            await Promise.all([loadStats(), loadOrders()]);
        } else {
            toast.error(res.message);
        }
    };

    const maxRevenue = Math.max(...(breakdown?.dailyTrend.map(d => d.netAmountUsd) || [0]), 1);

    return (
        <div className="space-y-6">
            {/* 幣別顯示切換與本月原幣拆解 */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-800/80 border border-gray-700 rounded-xl px-4 py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-gray-300">
                    <span className="text-gray-400">🌍 全球多幣別彙整（自動排除 Sandbox 測試單）：</span>
                    {breakdown?.monthByCurrency && breakdown.monthByCurrency.length > 0 ? (
                        breakdown.monthByCurrency.map((c) => (
                            <span key={c.currency} className="px-2.5 py-1 rounded-full bg-gray-900 border border-gray-700 text-amber-300 font-medium">
                                本月 {c.currency}：{formatMoney(c.net, c.currency)}（{c.count} 筆）
                            </span>
                        ))
                    ) : (
                        <span className="text-gray-500">本月尚無正式成交單</span>
                    )}
                </div>
                <div className="flex items-center gap-1 bg-gray-900 p-1 rounded-lg border border-gray-700 text-xs">
                    <button
                        type="button"
                        onClick={() => setDisplayCurrency('USD')}
                        className={`px-3 py-1 rounded font-bold transition-colors ${displayCurrency === 'USD' ? 'bg-amber-500 text-black' : 'text-gray-400 hover:text-white'}`}
                    >
                        US$ 美金報表
                    </button>
                    <button
                        type="button"
                        onClick={() => setDisplayCurrency('TWD')}
                        className={`px-3 py-1 rounded font-bold transition-colors ${displayCurrency === 'TWD' ? 'bg-amber-500 text-black' : 'text-gray-400 hover:text-white'}`}
                    >
                        NT$ 台幣估算
                    </button>
                </div>
            </div>

            {/* 1. 核心 KPI 卡片 */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                    <p className="text-gray-400 text-xs">今日實收淨額</p>
                    <p className="text-2xl font-bold text-green-400 mt-2">
                        {isLoadingStats ? '...' : formatKpi(breakdown?.todayNetUsd || 0)}
                    </p>
                </div>
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                    <p className="text-gray-400 text-xs">本月實收淨額</p>
                    <p className="text-2xl font-bold text-green-400 mt-2">
                        {isLoadingStats ? '...' : formatKpi(breakdown?.monthNetUsd || 0)}
                    </p>
                </div>
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                    <p className="text-gray-400 text-xs">本月退款總額</p>
                    <p className="text-2xl font-bold text-purple-300 mt-2">
                        {isLoadingStats ? '...' : formatKpi(breakdown?.monthRefundedUsd || 0)}
                    </p>
                </div>
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                    <p className="text-gray-400 text-xs">待核對 / 未完成單</p>
                    <p className="text-2xl font-bold text-yellow-400 mt-2">
                        {isLoadingStats ? '...' : `${breakdown?.pendingCount || 0} 筆`}
                    </p>
                </div>
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                    <p className="text-gray-400 text-xs">VIP 會員（轉化率）</p>
                    <p className="text-2xl font-bold text-amber-400 mt-2">
                        {isLoadingStats ? '...' : `${breakdown?.totalVipUsers || 0}`}
                        <span className="text-sm text-blue-400 ml-2">({breakdown?.conversionRate || 0}%)</span>
                    </p>
                </div>
            </div>

            {/* 2. 本月四大收入分類（真實數字） */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                    <h4 className="text-gray-300 text-sm font-medium">🎯 點數收入（本月）</h4>
                    <p className="text-2xl font-bold text-white mt-2">
                        {isLoadingStats ? '...' : formatKpi(breakdown?.byCategoryUsd.credits || 0)}
                    </p>
                </div>
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                    <h4 className="text-gray-300 text-sm font-medium">📅 月／年訂閱（本月）</h4>
                    <p className="text-2xl font-bold text-white mt-2">
                        {isLoadingStats ? '...' : formatKpi(breakdown?.byCategoryUsd.subscription || 0)}
                    </p>
                </div>
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                    <h4 className="text-gray-300 text-sm font-medium">👑 終身會員（本月）</h4>
                    <p className="text-2xl font-bold text-white mt-2">
                        {isLoadingStats ? '...' : formatKpi(breakdown?.byCategoryUsd.lifetime || 0)}
                    </p>
                </div>
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                    <h4 className="text-gray-300 text-sm font-medium">🎨 牌面風格（本月）</h4>
                    <p className="text-2xl font-bold text-white mt-2">
                        {isLoadingStats ? '...' : formatKpi(breakdown?.byCategoryUsd.cardStyle || 0)}
                    </p>
                </div>
            </div>

            {/* 3. 30 日實收趨勢圖 */}
            <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <h3 className="text-lg font-bold text-white mb-4">📈 30 日實收淨額趨勢（{displayCurrency}）</h3>
                {isLoadingStats ? (
                    <div className="h-48 flex items-center justify-center text-gray-500">載入中...</div>
                ) : (
                    <div className="h-48 flex items-end justify-around gap-1">
                        {(breakdown?.dailyTrend || []).map((day, i) => (
                            <div key={i} className="flex-1 h-full flex items-end group relative">
                                <div
                                    className="w-full bg-green-500/60 rounded-t transition-all hover:bg-green-400"
                                    style={{
                                        height: `${day.netAmountUsd > 0 ? Math.max(8, (day.netAmountUsd / maxRevenue) * 100) : 2}%`,
                                    }}
                                />
                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-10 pointer-events-none">
                                    <div className="bg-gray-900 border border-gray-600 text-white text-xs px-2.5 py-1.5 rounded whitespace-nowrap shadow-lg">
                                        <div>{day.date}</div>
                                        <div className="text-green-400">實收：{formatKpi(day.netAmountUsd)}</div>
                                        {day.refundedUsd > 0 && <div className="text-purple-300">退款：{formatKpi(day.refundedUsd)}</div>}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* 4. 完整訂單與退款管理列表 */}
            <div className="bg-gray-800 rounded-xl p-6 border border-gray-700 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-lg font-bold text-white">🧾 訂單、金流與退款管理（共 {totalOrders} 筆）</h3>
                    <button
                        type="button"
                        onClick={handleExportCsv}
                        disabled={isExporting}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                    >
                        {isExporting ? '匯出中...' : '📥 匯出 CSV（對帳報表）'}
                    </button>
                </div>

                {/* 篩選列 */}
                <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-7 gap-3">
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="搜尋用戶 Email 或交易單號..."
                        className="md:col-span-2 bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                    />
                    <select
                        value={providerFilter}
                        onChange={(e) => { setProviderFilter(e.target.value); setPage(1); }}
                        className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                    >
                        <option value="all">所有通路</option>
                        <option value="google_play">Google Play</option>
                        <option value="apple_iap">App Store</option>
                        <option value="ecpay">綠界 ECPay</option>
                        <option value="manual">人工核單</option>
                    </select>
                    <select
                        value={statusFilter}
                        onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                        className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                    >
                        <option value="all">所有狀態</option>
                        <option value="completed">已完成</option>
                        <option value="pending">待付款（掉單核對）</option>
                        <option value="refunded">已全額退款</option>
                        <option value="partially_refunded">部分退款</option>
                        <option value="failed">付款失敗</option>
                    </select>
                    <select
                        value={typeFilter}
                        onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
                        className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                    >
                        <option value="all">所有商品類型</option>
                        <option value="credits">點數購買</option>
                        <option value="monthly">VIP 月費</option>
                        <option value="yearly">VIP 年費</option>
                        <option value="lifetime">終身 VIP</option>
                        <option value="card_style">牌面風格</option>
                    </select>
                    <input
                        type="date"
                        value={dateFrom}
                        onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
                        className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                        title="起始日期"
                    />
                    <div className="flex gap-2">
                        <input
                            type="date"
                            value={dateTo}
                            onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
                            className="flex-1 bg-gray-900 border border-gray-700 rounded-lg px-2 py-2 text-sm text-white min-w-0"
                            title="結束日期"
                        />
                        <button
                            type="submit"
                            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-lg text-sm whitespace-nowrap"
                        >
                            查
                        </button>
                    </div>
                </form>

                {/* 訂單表格 */}
                {isLoadingOrders ? (
                    <div className="py-12 flex justify-center">
                        <div className="w-8 h-8 border-4 border-amber-500/20 border-t-amber-500 rounded-full animate-spin" />
                    </div>
                ) : orders.length === 0 ? (
                    <p className="text-center text-gray-500 py-12">目前查無符合條件的訂單記錄</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-gray-700 bg-gray-900/70 text-gray-400 text-left">
                                    <th className="px-4 py-3">時間 / 單號</th>
                                    <th className="px-4 py-3">用戶</th>
                                    <th className="px-4 py-3">商品 / 通路</th>
                                    <th className="px-4 py-3">金額 / 實收</th>
                                    <th className="px-4 py-3">狀態</th>
                                    <th className="px-4 py-3 text-right">營運操作</th>
                                </tr>
                            </thead>
                            <tbody>
                                {orders.map((order) => {
                                    const badge = STATUS_BADGES[order.status] || { label: order.status, cls: 'bg-gray-600 text-gray-200' };
                                    const net = getOrderNetAmount(order);
                                    const cur = (order.currency || 'TWD').toUpperCase();
                                    const netUsd = getOrderNetAmountUsd(order);
                                    return (
                                        <tr key={order.id} className="border-b border-gray-700/70 hover:bg-gray-700/30">
                                            <td className="px-4 py-3">
                                                <div className="text-white flex items-center gap-1.5">
                                                    <span>{new Date(order.created_at).toLocaleString('zh-TW', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                                                    {order.store_environment === 'SANDBOX' && (
                                                        <span className="px-1.5 py-0.5 text-[10px] rounded bg-yellow-500/20 text-yellow-300 font-mono">SANDBOX</span>
                                                    )}
                                                </div>
                                                <div className="text-xs text-gray-500 font-mono">
                                                    {order.provider_transaction_id || order.id.slice(0, 8)}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="text-white truncate max-w-[200px]">{order.user_email}</div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="text-gray-200">{PAYMENT_TYPE_LABELS[order.payment_type] || order.payment_type}</div>
                                                <div className="text-xs text-gray-500">
                                                    {PROVIDER_LABELS[order.payment_provider || ''] || order.payment_provider || '-'}
                                                    {order.store_product_id ? ` · ${order.store_product_id}` : ''}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="text-green-400 font-bold">{formatMoney(Number(order.amount || 0), cur)}</div>
                                                {cur !== 'USD' && netUsd > 0 && (
                                                    <div className="text-[11px] text-gray-500">≈ {formatMoney(netUsd, 'USD')}</div>
                                                )}
                                                {Number(order.refund_amount || 0) > 0 && (
                                                    <div className="text-xs text-purple-300">
                                                        退 {formatMoney(Number(order.refund_amount), cur)} · 淨 {formatMoney(net, cur)}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`px-2.5 py-1 rounded-full text-xs ${badge.cls}`}>
                                                    {badge.label}
                                                </span>
                                                {order.refund_reason && (
                                                    <div className="text-xs text-gray-400 mt-1 max-w-[180px] truncate" title={order.refund_reason}>
                                                        原因：{order.refund_reason}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                                                {order.status === 'pending' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => { setApproveTarget(order); setApproveNote(''); }}
                                                        className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 text-xs font-bold"
                                                    >
                                                        ✓ 人工核單
                                                    </button>
                                                )}
                                                {(order.status === 'completed' || order.status === 'partially_refunded') && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openRefundModal(order)}
                                                        className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-300 hover:bg-red-500/30 text-xs font-bold"
                                                    >
                                                        ↩ 辦理退款
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* 分頁 */}
                {totalPages > 1 && (
                    <div className="flex justify-between items-center pt-2">
                        <span className="text-xs text-gray-400">第 {page} / {totalPages} 頁</span>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                disabled={page <= 1}
                                onClick={() => setPage(p => Math.max(1, p - 1))}
                                className="px-3 py-1.5 bg-gray-900 border border-gray-700 rounded text-xs text-gray-300 disabled:opacity-40"
                            >
                                上一頁
                            </button>
                            <button
                                type="button"
                                disabled={page >= totalPages}
                                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                className="px-3 py-1.5 bg-gray-900 border border-gray-700 rounded text-xs text-gray-300 disabled:opacity-40"
                            >
                                下一頁
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* 5. 最近帳務／權限操作稽核日誌 */}
            <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <h3 className="text-base font-bold text-white mb-3">🛡️ 最近管理員操作稽核日誌（Audit Log）</h3>
                {auditLogs.length === 0 ? (
                    <p className="text-gray-500 text-sm">尚無稽核紀錄（執行 supabase_admin_p0_upgrade.sql 後，所有改 VIP／加扣點／核單／退款皆會自動留痕）</p>
                ) : (
                    <div className="space-y-2 text-xs">
                        {auditLogs.map((log) => (
                            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-gray-900/70 rounded-lg">
                                <div className="flex items-center gap-2">
                                    <span className="text-gray-500">{new Date(log.created_at).toLocaleString('zh-TW')}</span>
                                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono">{log.action}</span>
                                    <span className="text-gray-300">{log.admin_email}</span>
                                </div>
                                <span className="text-gray-400 font-mono truncate max-w-md">
                                    {JSON.stringify(log.details)}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* 人工核單 Modal */}
            {approveTarget && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" onClick={() => setApproveTarget(null)}>
                    <div className="bg-gray-800 border border-gray-700 rounded-2xl w-full max-w-md p-6 space-y-4" onClick={e => e.stopPropagation()}>
                        <h3 className="text-lg font-bold text-white">✓ 人工核單補發權益</h3>
                        <p className="text-sm text-gray-300">
                            請先至綠界／Google Play／App Store 後台確認此筆訂單（單號 <span className="font-mono text-amber-300">{approveTarget.provider_transaction_id || approveTarget.id.slice(0, 8)}</span>、金額 <strong>{formatMoney(Number(approveTarget.amount), approveTarget.currency || 'TWD')}</strong>）已實際入帳。核准後系統將自動發放對應 VIP／點數／牌面。
                        </p>
                        <div>
                            <label className="block text-xs text-gray-400 mb-1">核單備註</label>
                            <input
                                type="text"
                                value={approveNote}
                                onChange={(e) => setApproveNote(e.target.value)}
                                placeholder="例：已於綠界後台確認刷卡成功但回調逾時"
                                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <button type="button" onClick={() => setApproveTarget(null)} className="px-4 py-2 bg-gray-700 text-gray-200 rounded-lg text-sm">取消</button>
                            <button type="button" disabled={isSubmitting} onClick={handleApproveConfirm} className="px-5 py-2 bg-amber-500 text-black font-bold rounded-lg text-sm disabled:opacity-50">
                                {isSubmitting ? '處理中...' : '確認核單並補發'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 退款 Modal */}
            {refundTarget && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" onClick={() => setRefundTarget(null)}>
                    <div className="bg-gray-800 border border-red-500/40 rounded-2xl w-full max-w-md p-6 space-y-4" onClick={e => e.stopPropagation()}>
                        <h3 className="text-lg font-bold text-red-400">↩ 辦理訂單退款</h3>
                        <div className="text-xs bg-gray-900 rounded-lg p-3 space-y-1 text-gray-300">
                            <div>用戶：{refundTarget.user_email}</div>
                            <div>商品：{PAYMENT_TYPE_LABELS[refundTarget.payment_type] || refundTarget.payment_type}</div>
                            <div>原金額：{formatMoney(Number(refundTarget.amount), refundTarget.currency || 'TWD')}（單號：{refundTarget.provider_transaction_id || '-'}）</div>
                        </div>
                        <div>
                            <label className="block text-xs text-gray-400 mb-1">退款金額（{(refundTarget.currency || 'TWD').toUpperCase()}）</label>
                            <input
                                type="number"
                                step="0.01"
                                value={refundAmount}
                                onChange={(e) => setRefundAmount(e.target.value)}
                                min={0.01}
                                max={Number(refundTarget.amount)}
                                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <div>
                            <label className="block text-xs text-gray-400 mb-1">退款原因（必填）</label>
                            <input
                                type="text"
                                value={refundReason}
                                onChange={(e) => setRefundReason(e.target.value)}
                                placeholder="例：重複刷卡 / 7日內鑑賞期退費"
                                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <div>
                            <label className="block text-xs text-gray-400 mb-1">金流退款單號（選填，於綠界／Play 退刷後填入）</label>
                            <input
                                type="text"
                                value={refundTxId}
                                onChange={(e) => setRefundTxId(e.target.value)}
                                placeholder="例：ECPay 退刷單號或 Play Order ID"
                                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <label className="flex items-start gap-2 text-sm text-gray-200 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={revokeEntitlement}
                                onChange={(e) => setRevokeEntitlement(e.target.checked)}
                                className="mt-1"
                            />
                            <span>自動回收對應權益（VIP 降回免費／扣除對應點數／收回牌面風格）</span>
                        </label>
                        <div className="flex justify-end gap-2 pt-2">
                            <button type="button" onClick={() => setRefundTarget(null)} className="px-4 py-2 bg-gray-700 text-gray-200 rounded-lg text-sm">取消</button>
                            <button type="button" disabled={isSubmitting} onClick={handleRefundConfirm} className="px-5 py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg text-sm disabled:opacity-50">
                                {isSubmitting ? '處理中...' : '確認辦理退款'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RevenuePage;
