/**
 * 後台訂單、金流與退款管理服務
 * 支援：訂單篩選／搜尋／分頁、人工核單補發、全額／部分退款並自動回收權益、實收分類統計、CSV 匯出
 */

import { supabase } from './supabaseClient';

export type OrderStatus = 'pending' | 'completed' | 'failed' | 'refunded' | 'partially_refunded';

export interface AdminOrder {
    id: string;
    user_id: string;
    user_email?: string;
    payment_type: string;
    amount: number;
    currency?: string | null;
    amount_usd?: number | null;
    store_product_id?: string | null;
    store_environment?: string | null;
    credits_purchased?: number | null;
    subscription_months?: number | null;
    status: OrderStatus | string;
    payment_provider?: string | null;
    provider_transaction_id?: string | null;
    refund_amount?: number | null;
    refund_reason?: string | null;
    refund_transaction_id?: string | null;
    refunded_at?: string | null;
    refunded_by?: string | null;
    admin_note?: string | null;
    item_ref_id?: string | null;
    created_at: string;
    completed_at?: string | null;
}

export interface OrderQueryOptions {
    page: number;
    limit: number;
    status?: string;        // 'all' | OrderStatus
    paymentType?: string;   // 'all' | 'credits' | 'monthly' | 'yearly' | 'lifetime' | 'card_style'
    provider?: string;      // 'all' | 'google_play' | 'apple_iap' | 'ecpay' | 'manual'
    search?: string;        // 交易編號或用戶 Email
    dateFrom?: string;      // YYYY-MM-DD
    dateTo?: string;        // YYYY-MM-DD
}

export interface OrderQueryResult {
    orders: AdminOrder[];
    total: number;
    page: number;
    totalPages: number;
}

export interface CurrencySummary {
    currency: string;
    net: number;
    refunded: number;
    count: number;
}

export interface RevenueBreakdown {
    todayNetUsd: number;
    monthNetUsd: number;
    monthRefundedUsd: number;
    monthByCurrency: CurrencySummary[];
    pendingCount: number;
    totalVipUsers: number;
    conversionRate: number;
    byCategoryUsd: {
        credits: number;
        subscription: number;
        lifetime: number;
        cardStyle: number;
    };
    dailyTrend: { date: string; netAmountUsd: number; refundedUsd: number }[];
}

export interface AuditLogEntry {
    id: string;
    admin_email: string;
    action: string;
    target_user_id: string | null;
    target_ref_id: string | null;
    details: Record<string, unknown>;
    created_at: string;
}

// 參考換算匯率（1 單位外幣 ≈ USD），僅用於資料庫未填 amount_usd 時的統一報表估算
export const USD_TO_TWD_RATE = 32.5;
const CURRENCY_TO_USD: Record<string, number> = {
    USD: 1,
    TWD: 1 / USD_TO_TWD_RATE,
    EUR: 1.08,
    GBP: 1.27,
    CAD: 0.73,
    AUD: 0.65,
    JPY: 1 / 155,
    HKD: 1 / 7.8,
    SGD: 0.75,
    KRW: 1 / 1380,
};

/** 依幣別格式化金額 */
export const formatMoney = (amount: number, currency: string = 'TWD'): string => {
    const code = (currency || 'TWD').toUpperCase();
    const val = Number(amount || 0);
    if (code === 'TWD') return `NT$ ${Math.round(val).toLocaleString()}`;
    if (code === 'JPY' || code === 'KRW') return `${code === 'JPY' ? '¥' : '₩'}${Math.round(val).toLocaleString()}`;
    const formatted = val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (code === 'USD') return `US$ ${formatted}`;
    if (code === 'EUR') return `€${formatted}`;
    if (code === 'GBP') return `£${formatted}`;
    return `${code} ${formatted}`;
};

/** 計算訂單原幣實收淨額（扣除退款） */
export const getOrderNetAmount = (order: Pick<AdminOrder, 'status' | 'amount' | 'refund_amount'>): number => {
    if (order.status === 'pending' || order.status === 'failed') return 0;
    const gross = Number(order.amount || 0);
    const refund = Number(order.refund_amount || 0);
    if (order.status === 'refunded') return Math.max(0, gross - (refund || gross));
    return Math.max(0, gross - refund);
};

/** 將訂單金額換算為美金（優先採用商店回傳的 amount_usd，無則依參考匯率換算） */
export const convertToUsd = (amount: number, currency?: string | null, explicitUsd?: number | null, grossAmount?: number): number => {
    const code = (currency || 'TWD').toUpperCase();
    if (code === 'USD') return Number(amount || 0);
    if (explicitUsd && explicitUsd > 0 && grossAmount && grossAmount > 0) {
        return Number(explicitUsd) * (Number(amount || 0) / Number(grossAmount));
    }
    const rate = CURRENCY_TO_USD[code] ?? (1 / USD_TO_TWD_RATE);
    return Math.round(Number(amount || 0) * rate * 100) / 100;
};

export const getOrderNetAmountUsd = (
    order: Pick<AdminOrder, 'status' | 'amount' | 'refund_amount' | 'currency' | 'amount_usd'>
): number => {
    const netNative = getOrderNetAmount(order);
    if (netNative <= 0) return 0;
    return convertToUsd(netNative, order.currency, order.amount_usd, Number(order.amount || 0));
};

/** 依 user_id 批次補上 Email */
async function attachUserEmails(orders: AdminOrder[]): Promise<AdminOrder[]> {
    const userIds = [...new Set(orders.map(o => o.user_id).filter(Boolean))];
    if (userIds.length === 0) return orders;

    const { data: profiles } = await supabase
        .from('user_profiles')
        .select('id, user_id, email')
        .or(`user_id.in.(${userIds.join(',')}),id.in.(${userIds.join(',')})`);

    const emailMap = new Map<string, string>();
    (profiles || []).forEach((p: any) => {
        if (p.user_id && p.email) emailMap.set(p.user_id, p.email);
        if (p.id && p.email) emailMap.set(p.id, p.email);
    });

    return orders.map(o => ({
        ...o,
        user_email: emailMap.get(o.user_id) || '未知用戶',
    }));
}

/**
 * 查詢完整訂單列表（支援多維篩選與搜尋）
 */
export const getAdminOrders = async (options: OrderQueryOptions): Promise<OrderQueryResult> => {
    const { page, limit, status, paymentType, provider, search, dateFrom, dateTo } = options;
    const offset = (page - 1) * limit;

    try {
        let matchedUserIds: string[] | null = null;

        // 若搜尋關鍵字含 @ 或非純英數單號，先查符合的用戶 ID
        if (search && search.trim()) {
            const kw = search.trim();
            const { data: users } = await supabase
                .from('user_profiles')
                .select('id, user_id')
                .or(`email.ilike.%${kw}%,display_name.ilike.%${kw}%`)
                .limit(50);

            if (users && users.length > 0) {
                matchedUserIds = [...new Set(users.flatMap((u: any) => [u.user_id, u.id]).filter(Boolean))];
            }
        }

        let query = supabase
            .from('payment_records')
            .select('*', { count: 'exact' });

        if (status && status !== 'all') {
            query = query.eq('status', status);
        }
        if (paymentType && paymentType !== 'all') {
            query = query.eq('payment_type', paymentType);
        }
        if (provider && provider !== 'all') {
            query = query.eq('payment_provider', provider);
        }
        if (dateFrom) {
            query = query.gte('created_at', new Date(`${dateFrom}T00:00:00`).toISOString());
        }
        if (dateTo) {
            query = query.lte('created_at', new Date(`${dateTo}T23:59:59.999`).toISOString());
        }

        if (search && search.trim()) {
            const kw = search.trim();
            if (matchedUserIds && matchedUserIds.length > 0) {
                query = query.or(`provider_transaction_id.ilike.%${kw}%,user_id.in.(${matchedUserIds.join(',')})`);
            } else {
                query = query.ilike('provider_transaction_id', `%${kw}%`);
            }
        }

        const { data, error, count } = await query
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1);

        if (error) {
            console.error('[OrderService] getAdminOrders failed:', error);
            return { orders: [], total: 0, page, totalPages: 0 };
        }

        const enriched = await attachUserEmails((data || []) as AdminOrder[]);
        const total = count || 0;
        return {
            orders: enriched,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    } catch (err) {
        console.error('[OrderService] getAdminOrders error:', err);
        return { orders: [], total: 0, page, totalPages: 0 };
    }
};

/**
 * 取得完整營收統計（統一折合 USD ＋ 本月分幣別實收明細）與 30 日趨勢
 */
export const getRevenueBreakdown = async (): Promise<RevenueBreakdown> => {
    const empty: RevenueBreakdown = {
        todayNetUsd: 0,
        monthNetUsd: 0,
        monthRefundedUsd: 0,
        monthByCurrency: [],
        pendingCount: 0,
        totalVipUsers: 0,
        conversionRate: 0,
        byCategoryUsd: { credits: 0, subscription: 0, lifetime: 0, cardStyle: 0 },
        dailyTrend: [],
    };

    try {
        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const thirtyDaysAgo = new Date(now);
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
        thirtyDaysAgo.setHours(0, 0, 0, 0);

        const [
            { data: recent30 },
            { count: pendingCount },
            { count: vipCount },
            { count: totalUsers },
        ] = await Promise.all([
            supabase
                .from('payment_records')
                .select('payment_type, amount, currency, amount_usd, refund_amount, status, store_environment, created_at')
                .gte('created_at', (monthStart < thirtyDaysAgo ? monthStart : thirtyDaysAgo).toISOString()),
            supabase
                .from('payment_records')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'pending'),
            supabase
                .from('user_profiles')
                .select('*', { count: 'exact', head: true })
                .or('is_vip.eq.true,subscription_type.in.(monthly,yearly,lifetime)'),
            supabase
                .from('user_profiles')
                .select('*', { count: 'exact', head: true }),
        ]);

        let todayNetUsd = 0;
        let monthNetUsd = 0;
        let monthRefundedUsd = 0;
        const byCategoryUsd = { credits: 0, subscription: 0, lifetime: 0, cardStyle: 0 };
        const currencyMap = new Map<string, CurrencySummary>();

        const trendMap = new Map<string, { netAmountUsd: number; refundedUsd: number }>();
        for (let i = 0; i < 30; i++) {
            const d = new Date(thirtyDaysAgo);
            d.setDate(d.getDate() + i);
            trendMap.set(d.toISOString().split('T')[0], { netAmountUsd: 0, refundedUsd: 0 });
        }

        (recent30 || []).forEach((row: any) => {
            // 沙盒測試訂單不計入正式營收報表
            if (row.store_environment === 'SANDBOX') return;

            const created = new Date(row.created_at);
            const dateKey = created.toISOString().split('T')[0];
            const currency = (row.currency || 'TWD').toUpperCase();
            const netNative = getOrderNetAmount(row);
            const refundNative = row.status === 'refunded'
                ? Number(row.refund_amount || row.amount || 0)
                : Number(row.refund_amount || 0);

            const netUsd = getOrderNetAmountUsd(row);
            const refundUsd = refundNative > 0
                ? convertToUsd(refundNative, currency, row.amount_usd, Number(row.amount || 0))
                : 0;

            if (created >= todayStart) {
                todayNetUsd += netUsd;
            }
            if (created >= monthStart) {
                monthNetUsd += netUsd;
                monthRefundedUsd += refundUsd;
                if (row.payment_type === 'credits') byCategoryUsd.credits += netUsd;
                else if (row.payment_type === 'monthly' || row.payment_type === 'yearly') byCategoryUsd.subscription += netUsd;
                else if (row.payment_type === 'lifetime') byCategoryUsd.lifetime += netUsd;
                else if (row.payment_type === 'card_style') byCategoryUsd.cardStyle += netUsd;

                if (netNative > 0 || refundNative > 0) {
                    const cur = currencyMap.get(currency) || { currency, net: 0, refunded: 0, count: 0 };
                    cur.net += netNative;
                    cur.refunded += refundNative;
                    cur.count += 1;
                    currencyMap.set(currency, cur);
                }
            }

            if (trendMap.has(dateKey)) {
                const slot = trendMap.get(dateKey)!;
                slot.netAmountUsd += netUsd;
                slot.refundedUsd += refundUsd;
            }
        });

        const conversionRate = totalUsers ? Math.round(((vipCount || 0) / totalUsers) * 1000) / 10 : 0;

        return {
            todayNetUsd: Math.round(todayNetUsd * 100) / 100,
            monthNetUsd: Math.round(monthNetUsd * 100) / 100,
            monthRefundedUsd: Math.round(monthRefundedUsd * 100) / 100,
            monthByCurrency: Array.from(currencyMap.values()).sort((a, b) => b.count - a.count),
            pendingCount: pendingCount || 0,
            totalVipUsers: vipCount || 0,
            conversionRate,
            byCategoryUsd: {
                credits: Math.round(byCategoryUsd.credits * 100) / 100,
                subscription: Math.round(byCategoryUsd.subscription * 100) / 100,
                lifetime: Math.round(byCategoryUsd.lifetime * 100) / 100,
                cardStyle: Math.round(byCategoryUsd.cardStyle * 100) / 100,
            },
            dailyTrend: Array.from(trendMap.entries()).map(([date, val]) => ({
                date,
                netAmountUsd: Math.round(val.netAmountUsd * 100) / 100,
                refundedUsd: Math.round(val.refundedUsd * 100) / 100,
            })),
        };
    } catch (err) {
        console.error('[OrderService] getRevenueBreakdown error:', err);
        return empty;
    }
};

/**
 * 人工核單補發（處理掉單卡在 pending 的交易）
 */
export const approvePendingPayment = async (
    paymentId: string,
    note: string
): Promise<{ success: boolean; message: string }> => {
    try {
        const { error } = await supabase.rpc('admin_approve_pending_payment', {
            p_payment_id: paymentId,
            p_note: note,
        });
        if (error) {
            console.error('[OrderService] approvePendingPayment failed:', error);
            return {
                success: false,
                message: error.message.includes('Could not find the function')
                    ? '請先於 Supabase SQL Editor 執行 supabase_admin_p0_upgrade.sql 啟用核單函式'
                    : `核單失敗：${error.message}`,
            };
        }
        return { success: true, message: '已核准訂單並自動發放對應權益！' };
    } catch (err: any) {
        return { success: false, message: err?.message || '系統錯誤' };
    }
};

/**
 * 辦理全額／部分退款，並可選擇自動回收對應 VIP／點數／牌面權益
 */
export const refundPayment = async (params: {
    paymentId: string;
    refundAmount: number;
    reason: string;
    refundTransactionId?: string;
    revokeEntitlement: boolean;
}): Promise<{ success: boolean; message: string }> => {
    try {
        const { error } = await supabase.rpc('admin_refund_payment', {
            p_payment_id: params.paymentId,
            p_refund_amount: params.refundAmount,
            p_reason: params.reason,
            p_refund_tx_id: params.refundTransactionId || null,
            p_revoke_entitlement: params.revokeEntitlement,
        });
        if (error) {
            console.error('[OrderService] refundPayment failed:', error);
            return {
                success: false,
                message: error.message.includes('Could not find the function')
                    ? '請先於 Supabase SQL Editor 執行 supabase_admin_p0_upgrade.sql 啟用退款函式'
                    : `退款失敗：${error.message}`,
            };
        }
        return {
            success: true,
            message: params.revokeEntitlement
                ? '退款已登記並自動回收對應權益！'
                : '退款已登記（保留原權益）！',
        };
    } catch (err: any) {
        return { success: false, message: err?.message || '系統錯誤' };
    }
};

/**
 * 取得最近管理員稽核日誌
 */
export const getRecentAuditLogs = async (limit: number = 15): Promise<AuditLogEntry[]> => {
    try {
        const { data, error } = await supabase
            .from('admin_audit_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(limit);
        if (error) return [];
        return (data || []) as AuditLogEntry[];
    } catch {
        return [];
    }
};

/**
 * 匯出訂單為 UTF-8 BOM CSV（Excel 開啟繁體中文不亂碼）
 */
export const exportOrdersToCsv = (orders: AdminOrder[], filenamePrefix: string = 'aetheris-orders'): void => {
    const headers = [
        '訂單ID',
        '建立時間',
        '用戶Email',
        '商品類型',
        '商店商品ID',
        '通路',
        '環境',
        '金流交易編號',
        '幣別',
        '原幣金額',
        '原幣退款',
        '原幣實收淨額',
        '折合美金淨額(USD)',
        '狀態',
        '退款單號',
        '退款原因',
        '備註',
    ];

    const escapeCell = (val: unknown) => {
        const str = String(val ?? '');
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    };

    const rows = orders.map(o => [
        o.id,
        new Date(o.created_at).toLocaleString('zh-TW'),
        o.user_email || o.user_id,
        o.payment_type,
        o.store_product_id || '',
        o.payment_provider || '',
        o.store_environment || 'PRODUCTION',
        o.provider_transaction_id || '',
        (o.currency || 'TWD').toUpperCase(),
        Number(o.amount || 0),
        Number(o.refund_amount || 0),
        getOrderNetAmount(o),
        getOrderNetAmountUsd(o),
        o.status,
        o.refund_transaction_id || '',
        o.refund_reason || '',
        o.admin_note || '',
    ]);

    const csvContent = '\uFEFF' + [headers, ...rows].map(r => r.map(escapeCell).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().split('T')[0];
    a.href = url;
    a.download = `${filenamePrefix}-${dateStr}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
};
