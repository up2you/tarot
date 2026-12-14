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
    provider?: string;      // 'all' | 'ecpay' | 'google_play' | 'manual'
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

export interface RevenueBreakdown {
    todayNet: number;
    monthNet: number;
    monthRefunded: number;
    pendingCount: number;
    totalVipUsers: number;
    conversionRate: number;
    byCategory: {
        credits: number;
        subscription: number;
        lifetime: number;
        cardStyle: number;
    };
    dailyTrend: { date: string; netAmount: number; refunded: number }[];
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

/** 計算訂單實收淨額（扣除退款） */
export const getOrderNetAmount = (order: Pick<AdminOrder, 'status' | 'amount' | 'refund_amount'>): number => {
    if (order.status === 'pending' || order.status === 'failed') return 0;
    const gross = Number(order.amount || 0);
    const refund = Number(order.refund_amount || 0);
    if (order.status === 'refunded') return Math.max(0, gross - (refund || gross));
    return Math.max(0, gross - refund);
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
 * 取得完整營收統計、4 大類別實收拆解與 30 日趨勢
 */
export const getRevenueBreakdown = async (): Promise<RevenueBreakdown> => {
    const empty: RevenueBreakdown = {
        todayNet: 0,
        monthNet: 0,
        monthRefunded: 0,
        pendingCount: 0,
        totalVipUsers: 0,
        conversionRate: 0,
        byCategory: { credits: 0, subscription: 0, lifetime: 0, cardStyle: 0 },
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
                .select('payment_type, amount, refund_amount, status, created_at')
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

        let todayNet = 0;
        let monthNet = 0;
        let monthRefunded = 0;
        const byCategory = { credits: 0, subscription: 0, lifetime: 0, cardStyle: 0 };

        const trendMap = new Map<string, { netAmount: number; refunded: number }>();
        for (let i = 0; i < 30; i++) {
            const d = new Date(thirtyDaysAgo);
            d.setDate(d.getDate() + i);
            trendMap.set(d.toISOString().split('T')[0], { netAmount: 0, refunded: 0 });
        }

        (recent30 || []).forEach((row: any) => {
            const created = new Date(row.created_at);
            const dateKey = created.toISOString().split('T')[0];
            const net = getOrderNetAmount(row);
            const refund = row.status === 'refunded'
                ? Number(row.refund_amount || row.amount || 0)
                : Number(row.refund_amount || 0);

            if (created >= todayStart) {
                todayNet += net;
            }
            if (created >= monthStart) {
                monthNet += net;
                monthRefunded += refund;
                if (row.payment_type === 'credits') byCategory.credits += net;
                else if (row.payment_type === 'monthly' || row.payment_type === 'yearly') byCategory.subscription += net;
                else if (row.payment_type === 'lifetime') byCategory.lifetime += net;
                else if (row.payment_type === 'card_style') byCategory.cardStyle += net;
            }

            if (trendMap.has(dateKey)) {
                const slot = trendMap.get(dateKey)!;
                slot.netAmount += net;
                slot.refunded += refund;
            }
        });

        const conversionRate = totalUsers ? Math.round(((vipCount || 0) / totalUsers) * 1000) / 10 : 0;

        return {
            todayNet,
            monthNet,
            monthRefunded,
            pendingCount: pendingCount || 0,
            totalVipUsers: vipCount || 0,
            conversionRate,
            byCategory,
            dailyTrend: Array.from(trendMap.entries()).map(([date, val]) => ({
                date,
                netAmount: val.netAmount,
                refunded: val.refunded,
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
        '通路',
        '金流交易編號',
        '訂單金額(NT$)',
        '退款金額(NT$)',
        '實收淨額(NT$)',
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
        o.payment_provider || '',
        o.provider_transaction_id || '',
        Number(o.amount || 0),
        Number(o.refund_amount || 0),
        getOrderNetAmount(o),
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
