/**
 * 管理員服務
 * 管理 Supabase user_profiles、點數、VIP 同步、牌面權限與即時活動
 */

import { supabase } from './supabaseClient';
import { UserProfile } from './userService';
import { AdminOrder, formatMoney } from './orderService';

export interface GetUsersOptions {
    page: number;
    limit: number;
    search?: string;
    filter?: 'all' | 'vip' | 'free' | 'disabled';
}

export interface GetUsersResult {
    users: UserProfile[];
    total: number;
    page: number;
    totalPages: number;
}

export interface UserStats {
    totalUsers: number;
    vipUsers: number;
    freeUsers: number;
    activeToday: number;
    newThisMonth: number;
}

export interface RecentActivityItem {
    id: string;
    time: string;
    event: string;
    user: string;
    badge?: string;
}

/** 判斷用戶是否為有效 VIP（相容新舊兩套欄位） */
export const isProfileVip = (u: Partial<UserProfile>): boolean => {
    const sub = u.subscription_type;
    if (sub && ['monthly', 'yearly', 'lifetime'].includes(sub)) {
        if (!u.subscription_expires_at) return true;
        return new Date(u.subscription_expires_at) > new Date();
    }
    if (u.is_vip) {
        if (!u.vip_expires_at) return true;
        return new Date(u.vip_expires_at) > new Date();
    }
    return false;
};

/**
 * 取得用戶列表（支援分頁、搜尋、篩選）
 */
export const getUsers = async (options: GetUsersOptions): Promise<GetUsersResult> => {
    const { page, limit, search, filter } = options;
    const offset = (page - 1) * limit;

    try {
        let query = supabase
            .from('user_profiles')
            .select('*', { count: 'exact' });

        if (search && search.trim()) {
            const kw = search.trim();
            query = query.or(`email.ilike.%${kw}%,display_name.ilike.%${kw}%`);
        }

        if (filter === 'vip') {
            query = query.or('is_vip.eq.true,subscription_type.in.(monthly,yearly,lifetime)');
        } else if (filter === 'free') {
            query = query.eq('is_vip', false).not('subscription_type', 'in', '(monthly,yearly,lifetime)');
        } else if (filter === 'disabled') {
            query = query.eq('is_active', false);
        }

        query = query
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1);

        const { data, error, count } = await query;

        if (error) {
            console.error('[AdminService] getUsers failed:', error);
            return { users: [], total: 0, page, totalPages: 0 };
        }

        const total = count || 0;
        const totalPages = Math.ceil(total / limit);

        return {
            users: (data || []) as UserProfile[],
            total,
            page,
            totalPages,
        };
    } catch (err) {
        console.error('[AdminService] getUsers error:', err);
        return { users: [], total: 0, page, totalPages: 0 };
    }
};

/**
 * 取得單一用戶詳情
 */
export const getUserById = async (id: string): Promise<UserProfile | null> => {
    try {
        const { data, error } = await supabase
            .from('user_profiles')
            .select('*')
            .eq('id', id)
            .maybeSingle();

        if (error) {
            console.error('[AdminService] getUserById failed:', error);
            return null;
        }

        return data as UserProfile;
    } catch (err) {
        console.error('[AdminService] getUserById error:', err);
        return null;
    }
};

/**
 * 設定用戶 VIP 方案（同時同步新舊兩套欄位：subscription_type + is_vip，優先呼叫含稽核日誌的 RPC）
 */
export const setUserVipPlan = async (
    id: string,
    subscriptionType: 'free' | 'monthly' | 'yearly' | 'lifetime',
    expiresAt?: Date | null,
    reason: string = ''
): Promise<{ success: boolean; message: string }> => {
    try {
        const isoExpires = expiresAt ? expiresAt.toISOString() : null;
        const { error: rpcErr } = await supabase.rpc('admin_set_user_vip', {
            p_user_id: id,
            p_subscription_type: subscriptionType,
            p_expires_at: isoExpires,
            p_reason: reason,
        });

        if (!rpcErr) {
            return { success: true, message: 'VIP 方案已同步更新！' };
        }

        // 若尚未部署 RPC，回退為直接同步更新兩套欄位
        const isVip = ['monthly', 'yearly', 'lifetime'].includes(subscriptionType);
        const { error } = await supabase
            .from('user_profiles')
            .update({
                subscription_type: subscriptionType,
                subscription_expires_at: isVip ? isoExpires : null,
                is_vip: isVip,
                vip_expires_at: isVip ? isoExpires : null,
                updated_at: new Date().toISOString(),
            })
            .eq('id', id);

        if (error) {
            console.error('[AdminService] setUserVipPlan failed:', error);
            return { success: false, message: `更新失敗：${error.message}` };
        }

        return { success: true, message: 'VIP 方案已更新！' };
    } catch (err: any) {
        return { success: false, message: err?.message || '系統錯誤' };
    }
};

/** 向下相容舊介面：同時同步新舊欄位 */
export const updateUserVipStatus = async (
    id: string,
    isVip: boolean,
    expiresAt?: Date
): Promise<boolean> => {
    const plan = isVip ? (expiresAt ? 'monthly' : 'lifetime') : 'free';
    const res = await setUserVipPlan(id, plan, expiresAt || null, 'quick_toggle');
    return res.success;
};

/**
 * 手動調整用戶點數（正數加點、負數扣點，優先走含稽核日誌 RPC）
 */
export const adjustUserCredits = async (
    id: string,
    delta: number,
    reason: string = ''
): Promise<{ success: boolean; newBalance?: number; message: string }> => {
    if (!Number.isInteger(delta) || delta === 0) {
        return { success: false, message: '請輸入非 0 的整數點數' };
    }
    try {
        const { data, error: rpcErr } = await supabase.rpc('admin_adjust_user_credits', {
            p_user_id: id,
            p_delta: delta,
            p_reason: reason,
        });
        if (!rpcErr) {
            return { success: true, newBalance: Number(data), message: `點數已調整（新餘額：${data} 點）` };
        }

        // Fallback 直接更新
        const user = await getUserById(id);
        if (!user) return { success: false, message: '找不到該用戶' };
        const nextBalance = Math.max(0, Number(user.credits_balance || 0) + delta);
        const { error } = await supabase
            .from('user_profiles')
            .update({ credits_balance: nextBalance, updated_at: new Date().toISOString() })
            .eq('id', id);
        if (error) return { success: false, message: `調整失敗：${error.message}` };
        return { success: true, newBalance: nextBalance, message: `點數已調整（新餘額：${nextBalance} 點）` };
    } catch (err: any) {
        return { success: false, message: err?.message || '系統錯誤' };
    }
};

/**
 * 更新用戶免費額度（同時同步 free_readings_remaining 與 free_readings_used）
 */
export const updateUserFreeQuota = async (
    id: string,
    newQuota: number
): Promise<boolean> => {
    try {
        const user = await getUserById(id);
        const limit = user?.free_readings_monthly_limit || 3;
        const used = Math.max(0, limit - newQuota);

        const { error } = await supabase
            .from('user_profiles')
            .update({
                free_readings_remaining: newQuota,
                free_readings_used: used,
                updated_at: new Date().toISOString(),
            })
            .eq('id', id);

        if (error) {
            console.error('[AdminService] updateUserFreeQuota failed:', error);
            return false;
        }
        return true;
    } catch (err) {
        console.error('[AdminService] updateUserFreeQuota error:', err);
        return false;
    }
};

/**
 * 重置用戶月度額度
 */
export const resetUserMonthlyQuota = async (id: string): Promise<boolean> => {
    try {
        const user = await getUserById(id);
        if (!user) return false;

        const { error } = await supabase
            .from('user_profiles')
            .update({
                free_readings_remaining: user.free_readings_monthly_limit || 3,
                free_readings_used: 0,
                last_quota_reset_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
            })
            .eq('id', id);

        if (error) {
            console.error('[AdminService] resetUserMonthlyQuota failed:', error);
            return false;
        }
        return true;
    } catch (err) {
        console.error('[AdminService] resetUserMonthlyQuota error:', err);
        return false;
    }
};

/**
 * 更新客服備註 (admin_note)
 */
export const updateUserAdminNote = async (id: string, note: string): Promise<boolean> => {
    try {
        const { error } = await supabase
            .from('user_profiles')
            .update({ admin_note: note, updated_at: new Date().toISOString() })
            .eq('id', id);
        if (error) {
            console.error('[AdminService] updateUserAdminNote failed:', error);
            return false;
        }
        return true;
    } catch {
        return false;
    }
};

/**
 * 停用/啟用用戶
 */
export const toggleUserActive = async (
    id: string,
    isActive: boolean
): Promise<boolean> => {
    try {
        const { error } = await supabase
            .from('user_profiles')
            .update({
                is_active: isActive,
                updated_at: new Date().toISOString(),
            })
            .eq('id', id);

        if (error) {
            console.error('[AdminService] toggleUserActive failed:', error);
            return false;
        }
        return true;
    } catch (err) {
        console.error('[AdminService] toggleUserActive error:', err);
        return false;
    }
};

/**
 * 取得指定用戶的訂單紀錄與擁有牌面 ID
 */
export const getUserCrmExtras = async (
    userId: string
): Promise<{ orders: AdminOrder[]; ownedStyleIds: string[] }> => {
    try {
        const [{ data: orders }, { data: ownedStyles }] = await Promise.all([
            supabase
                .from('payment_records')
                .select('*')
                .eq('user_id', userId)
                .order('created_at', { ascending: false })
                .limit(20),
            supabase
                .from('user_card_styles')
                .select('style_id')
                .eq('user_id', userId),
        ]);

        return {
            orders: (orders || []) as AdminOrder[],
            ownedStyleIds: (ownedStyles || []).map((s: any) => s.style_id),
        };
    } catch {
        return { orders: [], ownedStyleIds: [] };
    }
};

/**
 * 手動贈送／回收牌面風格
 */
export const grantOrRevokeUserStyle = async (
    userId: string,
    styleId: string,
    grant: boolean,
    reason: string = ''
): Promise<{ success: boolean; message: string }> => {
    try {
        const { error: rpcErr } = await supabase.rpc('admin_grant_card_style', {
            p_user_id: userId,
            p_style_id: styleId,
            p_grant: grant,
            p_reason: reason,
        });
        if (!rpcErr) {
            return { success: true, message: grant ? '已贈送該牌面風格！' : '已回收該牌面風格！' };
        }

        if (grant) {
            const { error } = await supabase
                .from('user_card_styles')
                .upsert({ user_id: userId, style_id: styleId, purchased_at: new Date().toISOString() });
            if (error) return { success: false, message: error.message };
        } else {
            const { error } = await supabase
                .from('user_card_styles')
                .delete()
                .eq('user_id', userId)
                .eq('style_id', styleId);
            if (error) return { success: false, message: error.message };
        }
        return { success: true, message: grant ? '已贈送該牌面風格！' : '已回收該牌面風格！' };
    } catch (err: any) {
        return { success: false, message: err?.message || '操作失敗' };
    }
};

/**
 * 取得用戶統計數據（同時統計新舊 VIP 欄位）
 */
export const getUserStats = async (): Promise<UserStats> => {
    try {
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);

        const [
            { count: totalUsers },
            { count: vipUsers },
            { count: newThisMonth },
            { count: activeToday },
        ] = await Promise.all([
            supabase.from('user_profiles').select('*', { count: 'exact', head: true }),
            supabase.from('user_profiles').select('*', { count: 'exact', head: true })
                .or('is_vip.eq.true,subscription_type.in.(monthly,yearly,lifetime)'),
            supabase.from('user_profiles').select('*', { count: 'exact', head: true })
                .gte('created_at', startOfMonth.toISOString()),
            supabase.from('user_profiles').select('*', { count: 'exact', head: true })
                .gte('updated_at', startOfDay.toISOString()),
        ]);

        return {
            totalUsers: totalUsers || 0,
            vipUsers: vipUsers || 0,
            freeUsers: Math.max(0, (totalUsers || 0) - (vipUsers || 0)),
            activeToday: activeToday || 0,
            newThisMonth: newThisMonth || 0,
        };
    } catch (err) {
        console.error('[AdminService] getUserStats error:', err);
        return { totalUsers: 0, vipUsers: 0, freeUsers: 0, activeToday: 0, newThisMonth: 0 };
    }
};

/**
 * 取得真實最近活動（整合最近註冊用戶＋最近交易，取代 DashboardPage 假資料）
 */
export const getRecentActivities = async (): Promise<RecentActivityItem[]> => {
    try {
        const [{ data: recentUsers }, { data: recentOrders }] = await Promise.all([
            supabase
                .from('user_profiles')
                .select('id, email, display_name, created_at')
                .order('created_at', { ascending: false })
                .limit(5),
            supabase
                .from('payment_records')
                .select('id, user_id, payment_type, amount, currency, status, created_at')
                .order('created_at', { ascending: false })
                .limit(5),
        ]);

        const items: Array<RecentActivityItem & { ts: number }> = [];

        (recentUsers || []).forEach((u: any) => {
            items.push({
                id: `user-${u.id}`,
                ts: new Date(u.created_at).getTime(),
                time: new Date(u.created_at).toLocaleString('zh-TW', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
                event: '新用戶註冊',
                user: u.email || u.display_name || '新會員',
                badge: '註冊',
            });
        });

        const orderStatusMap: Record<string, string> = {
            completed: '完成付款',
            pending: '建立待付款訂單',
            refunded: '已辦理退款',
            partially_refunded: '已部分退款',
            failed: '付款失敗',
        };

        (recentOrders || []).forEach((o: any) => {
            items.push({
                id: `order-${o.id}`,
                ts: new Date(o.created_at).getTime(),
                time: new Date(o.created_at).toLocaleString('zh-TW', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
                event: `${orderStatusMap[o.status] || o.status}（${o.payment_type}）`,
                user: formatMoney(Number(o.amount || 0), o.currency || 'TWD'),
                badge: o.status,
            });
        });

        return items
            .sort((a, b) => b.ts - a.ts)
            .slice(0, 8)
            .map(({ ts: _ts, ...rest }) => rest);
    } catch {
        return [];
    }
};
