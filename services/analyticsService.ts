/**
 * 流量分析服務（V2 完整實作版）
 * 管理訪客統計、占卜分析、轉化率數據與前後端事件追蹤
 */

import { supabase } from './supabaseClient';

// ============================================
// 類型定義
// ============================================

export interface DailyStats {
    date: string;            // YYYY-MM-DD（本地／台北時區）
    visitors: number;        // 訪客數
    readings: number;        // 占卜次數
    new_users: number;       // 新註冊數
    vip_conversions: number; // VIP 轉化數
}

export interface VisitorStats {
    today: number;
    yesterday: number;
    thisWeek: number;
    lastWeek: number;
    thisMonth: number;
    trend: DailyStats[];     // 過去 N 天完整趨勢（缺值補 0）
}

export interface ReadingStats {
    totalReadings: number;
    todayReadings: number;
    averagePerDay: number;
    popularSpreads: { spread_type: string; count: number }[];
    popularCategories: { category: string; count: number }[];
    trend: { date: string; count: number }[];
}

export interface ConversionStats {
    registrationRate: number;   // 近30日 訪客→註冊 (%)
    vipConversionRate: number;  // 總用戶→有效 VIP (%)
    totalUsers: number;
    totalVip: number;
    totalCreditsUsers: number;  // 持有點數的付費用戶
    newUsers30d: number;        // 近30日新註冊
    recentConversions: { date: string; count: number }[];
}

// ============================================
// 日期與時區輔助工具（統一使用本地日期 YYYY-MM-DD，避免 UTC 跨日誤差）
// ============================================

const VISIT_STORAGE_KEY = 'aetheris_visit_logged_date_v1';

export function formatLocalDate(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function getDateDaysAgo(daysAgo: number): Date {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - daysAgo);
    return d;
}

function buildDateSeries(days: number): string[] {
    const result: string[] = [];
    for (let i = days - 1; i >= 0; i--) {
        result.push(formatLocalDate(getDateDaysAgo(i)));
    }
    return result;
}

function isoToLocalDate(iso: string | null | undefined): string | null {
    if (!iso) return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return formatLocalDate(d);
}

// ============================================
// 訪客統計
// ============================================

/**
 * 取得訪客統計數據（修復本月查詢截斷與 UTC 跨日問題）
 */
export const getVisitorStats = async (days: number = 7): Promise<VisitorStats> => {
    try {
        const today = getDateDaysAgo(0);
        const todayStr = formatLocalDate(today);
        const yesterdayStr = formatLocalDate(getDateDaysAgo(1));
        const thisWeekStartStr = formatLocalDate(getDateDaysAgo(6));  // 含今日共 7 天
        const lastWeekStartStr = formatLocalDate(getDateDaysAgo(13)); // 前一個 7 天
        const monthStartStr = formatLocalDate(new Date(today.getFullYear(), today.getMonth(), 1));
        const rangeStartStr = formatLocalDate(getDateDaysAgo(Math.max(days - 1, 13)));

        // 取最早起始日期，確保「本月訪客」「上週訪客」與「N日趨勢」都不被截斷
        const fetchFromStr = [monthStartStr, lastWeekStartStr, rangeStartStr].sort()[0];

        const { data: dailyData, error } = await supabase
            .from('daily_analytics')
            .select('date, visitors, readings, new_users, vip_conversions')
            .gte('date', fetchFromStr)
            .order('date', { ascending: true });

        if (error) {
            console.error('[Analytics] getVisitorStats failed:', error);
            return getEmptyVisitorStats(days);
        }

        const stats = dailyData || [];
        const byDate = new Map<string, DailyStats>();
        for (const row of stats) {
            byDate.set(row.date, {
                date: row.date,
                visitors: Number(row.visitors || 0),
                readings: Number(row.readings || 0),
                new_users: Number(row.new_users || 0),
                vip_conversions: Number(row.vip_conversions || 0),
            });
        }

        const todayVisitors = byDate.get(todayStr)?.visitors || 0;
        const yesterdayVisitors = byDate.get(yesterdayStr)?.visitors || 0;

        let thisWeek = 0;
        let lastWeek = 0;
        let thisMonth = 0;

        for (const row of byDate.values()) {
            if (row.date >= thisWeekStartStr && row.date <= todayStr) {
                thisWeek += row.visitors;
            } else if (row.date >= lastWeekStartStr && row.date < thisWeekStartStr) {
                lastWeek += row.visitors;
            }
            if (row.date >= monthStartStr && row.date <= todayStr) {
                thisMonth += row.visitors;
            }
        }

        const trend: DailyStats[] = buildDateSeries(days).map((dateStr) => {
            const existing = byDate.get(dateStr);
            return existing || {
                date: dateStr,
                visitors: 0,
                readings: 0,
                new_users: 0,
                vip_conversions: 0,
            };
        });

        return {
            today: todayVisitors,
            yesterday: yesterdayVisitors,
            thisWeek,
            lastWeek,
            thisMonth,
            trend,
        };
    } catch (err) {
        console.error('[Analytics] getVisitorStats error:', err);
        return getEmptyVisitorStats(days);
    }
};

function getEmptyVisitorStats(days: number = 7): VisitorStats {
    return {
        today: 0,
        yesterday: 0,
        thisWeek: 0,
        lastWeek: 0,
        thisMonth: 0,
        trend: buildDateSeries(days).map((date) => ({
            date,
            visitors: 0,
            readings: 0,
            new_users: 0,
            vip_conversions: 0,
        })),
    };
}

// ============================================
// 占卜使用分析
// ============================================

/**
 * 取得占卜使用統計（完整補齊 N 日趨勢、正確計算日均、交叉核對 reading_logs 與 daily_analytics）
 */
export const getReadingStats = async (days: number = 7): Promise<ReadingStats> => {
    try {
        const todayStart = getDateDaysAgo(0);
        const lookbackDays = Math.max(30, days);
        const lookbackStart = getDateDaysAgo(lookbackDays - 1);
        const rangeStartStr = formatLocalDate(getDateDaysAgo(days - 1));

        const [
            totalRes,
            todayRes,
            logsRes,
            dailyRes,
        ] = await Promise.all([
            supabase
                .from('reading_logs')
                .select('*', { count: 'exact', head: true }),
            supabase
                .from('reading_logs')
                .select('*', { count: 'exact', head: true })
                .gte('created_at', todayStart.toISOString()),
            supabase
                .from('reading_logs')
                .select('spread_type, question_category, created_at')
                .gte('created_at', lookbackStart.toISOString()),
            supabase
                .from('daily_analytics')
                .select('date, readings')
                .gte('date', rangeStartStr)
                .order('date', { ascending: true }),
        ]);

        const spreadCounts: Record<string, number> = {};
        const categoryCounts: Record<string, number> = {};
        const logsByDate: Record<string, number> = {};

        for (const row of logsRes.data || []) {
            const type = row.spread_type || 'unknown';
            spreadCounts[type] = (spreadCounts[type] || 0) + 1;

            const cat = row.question_category || 'general';
            categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;

            const localDate = isoToLocalDate(row.created_at);
            if (localDate) {
                logsByDate[localDate] = (logsByDate[localDate] || 0) + 1;
            }
        }

        const popularSpreads = Object.entries(spreadCounts)
            .map(([spread_type, count]) => ({ spread_type, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 6);

        const popularCategories = Object.entries(categoryCounts)
            .map(([category, count]) => ({ category, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 6);

        const dailyByDate: Record<string, number> = {};
        for (const row of dailyRes.data || []) {
            dailyByDate[row.date] = Number(row.readings || 0);
        }

        // 完整補齊 N 天（沒資料補 0），並以 daily_analytics 與 reading_logs 較大值確保不遺漏
        const trend = buildDateSeries(days).map((date) => ({
            date,
            count: Math.max(dailyByDate[date] || 0, logsByDate[date] || 0),
        }));

        const totalInPeriod = trend.reduce((sum, d) => sum + d.count, 0);
        const averagePerDay = Math.round((totalInPeriod / Math.max(days, 1)) * 10) / 10;

        // 若 daily_analytics 今日數字高於 reading_logs（例如升級前既有資料），取較準確的即時值
        const todayStr = formatLocalDate(todayStart);
        const todayReadings = Math.max(todayRes.count || 0, dailyByDate[todayStr] || 0);
        const totalReadings = Math.max(totalRes.count || 0, totalInPeriod);

        return {
            totalReadings,
            todayReadings,
            averagePerDay,
            popularSpreads,
            popularCategories,
            trend,
        };
    } catch (err) {
        console.error('[Analytics] getReadingStats error:', err);
        return {
            totalReadings: 0,
            todayReadings: 0,
            averagePerDay: 0,
            popularSpreads: [],
            popularCategories: [],
            trend: buildDateSeries(days).map((date) => ({ date, count: 0 })),
        };
    }
};

// ============================================
// 轉化分析
// ============================================

/**
 * 取得轉化率統計（同步新版 subscription_type 到期檢核、交叉核對 payment_records 與 user_profiles）
 */
export const getConversionStats = async (days: number = 7): Promise<ConversionStats> => {
    try {
        const now = new Date();
        const monthAgo = getDateDaysAgo(29);
        const monthAgoStr = formatLocalDate(monthAgo);
        const rangeStart = getDateDaysAgo(days - 1);
        const rangeStartStr = formatLocalDate(rangeStart);

        const [
            profilesRes,
            monthlyAnalyticsRes,
            recentAnalyticsRes,
            recentVipOrdersRes,
        ] = await Promise.all([
            supabase
                .from('user_profiles')
                .select('is_vip, vip_expires_at, subscription_type, subscription_expires_at, credits_balance, created_at'),
            supabase
                .from('daily_analytics')
                .select('visitors, new_users')
                .gte('date', monthAgoStr),
            supabase
                .from('daily_analytics')
                .select('date, vip_conversions')
                .gte('date', rangeStartStr)
                .order('date', { ascending: true }),
            supabase
                .from('payment_records')
                .select('payment_type, status, completed_at, created_at, store_environment')
                .eq('status', 'completed')
                .in('payment_type', ['monthly', 'yearly', 'lifetime'])
                .gte('created_at', rangeStart.toISOString()),
        ]);

        const profiles = profilesRes.data || [];
        const totalUsers = profiles.length;

        let totalVip = 0;
        let totalCreditsUsers = 0;
        let newUsers30dFromProfiles = 0;

        for (const p of profiles) {
            const subType = p.subscription_type || (p.is_vip ? 'lifetime' : 'free');
            const expiresAt = p.subscription_expires_at || p.vip_expires_at;
            const isNotExpired = !expiresAt || new Date(expiresAt) > now;
            const isActiveVip = (['monthly', 'yearly', 'lifetime'].includes(subType) || Boolean(p.is_vip)) && isNotExpired;

            if (isActiveVip) {
                totalVip += 1;
            } else if (Number(p.credits_balance || 0) > 0) {
                totalCreditsUsers += 1;
            }

            if (p.created_at && new Date(p.created_at) >= monthAgo) {
                newUsers30dFromProfiles += 1;
            }
        }

        const vipConversionRate = totalUsers > 0 ? (totalVip / totalUsers) * 100 : 0;

        // 近 30 日訪客與新註冊（新註冊以真實 user_profiles 與 daily_analytics 較大值為準）
        const totalVisitors30d = (monthlyAnalyticsRes.data || []).reduce(
            (sum, d) => sum + Number(d.visitors || 0),
            0
        );
        const totalNewUsersFromDaily = (monthlyAnalyticsRes.data || []).reduce(
            (sum, d) => sum + Number(d.new_users || 0),
            0
        );
        const newUsers30d = Math.max(newUsers30dFromProfiles, totalNewUsersFromDaily);
        const rawRegistrationRate = totalVisitors30d > 0 ? (newUsers30d / totalVisitors30d) * 100 : 0;
        const registrationRate = Math.min(100, rawRegistrationRate);

        // 最近 N 天 VIP 轉化趨勢（合併 daily_analytics 與真實 completed 正式訂單，缺值補 0）
        const dailyConvMap: Record<string, number> = {};
        for (const row of recentAnalyticsRes.data || []) {
            dailyConvMap[row.date] = Number(row.vip_conversions || 0);
        }

        const orderConvMap: Record<string, number> = {};
        for (const order of recentVipOrdersRes.data || []) {
            if (String(order.store_environment || '').toUpperCase() === 'SANDBOX') continue;
            const localDate = isoToLocalDate(order.completed_at || order.created_at);
            if (localDate) {
                orderConvMap[localDate] = (orderConvMap[localDate] || 0) + 1;
            }
        }

        const recentConversions = buildDateSeries(days).map((date) => ({
            date,
            count: Math.max(dailyConvMap[date] || 0, orderConvMap[date] || 0),
        }));

        return {
            registrationRate: Math.round(registrationRate * 100) / 100,
            vipConversionRate: Math.round(vipConversionRate * 100) / 100,
            totalUsers,
            totalVip,
            totalCreditsUsers,
            newUsers30d,
            recentConversions,
        };
    } catch (err) {
        console.error('[Analytics] getConversionStats error:', err);
        return {
            registrationRate: 0,
            vipConversionRate: 0,
            totalUsers: 0,
            totalVip: 0,
            totalCreditsUsers: 0,
            newUsers30d: 0,
            recentConversions: buildDateSeries(days).map((date) => ({ date, count: 0 })),
        };
    }
};

// ============================================
// 事件記錄（前端真實埋點）
// ============================================

/**
 * 記錄每日獨立訪客（同裝置同日僅計數一次，避免 F5 重整灌水）
 */
export const logVisit = async (): Promise<void> => {
    try {
        const today = formatLocalDate(new Date());

        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                if (window.localStorage.getItem(VISIT_STORAGE_KEY) === today) {
                    return;
                }
                // 先寫入防併發雙重觸發（StrictMode 雙掛載保護）
                window.localStorage.setItem(VISIT_STORAGE_KEY, today);
            }
        } catch {
            // 私密瀏覽模式無法存取 localStorage 時仍允許繼續上報
        }

        const { error } = await supabase.rpc('increment_daily_visitors', {
            target_date: today,
        });

        if (error) {
            console.warn('[Analytics] logVisit failed:', error.message);
            try {
                window.localStorage.removeItem(VISIT_STORAGE_KEY);
            } catch {
                // ignore
            }
        }
    } catch (err) {
        console.warn('[Analytics] logVisit error:', err);
    }
};

/**
 * 記錄真實占卜事件（優先呼叫原子 RPC record_reading_analytics，自動相容舊版表結構）
 */
export const logReading = async (
    userId: string | null,
    spreadType: string,
    questionCategory?: string
): Promise<void> => {
    try {
        const today = formatLocalDate(new Date());
        const safeSpread = (spreadType || 'three_card').slice(0, 50);
        const safeCategory = (questionCategory || 'general').slice(0, 50);

        const { error: rpcErr } = await supabase.rpc('record_reading_analytics', {
            p_spread_type: safeSpread,
            p_question_category: safeCategory,
            p_target_date: today,
        });

        if (!rpcErr) {
            return;
        }

        // 若資料庫尚未執行 supabase_analytics_v2_upgrade.sql，自動回退至相容寫法
        await supabase.from('reading_logs').insert({
            user_id: userId,
            spread_type: safeSpread,
            question_category: safeCategory,
            created_at: new Date().toISOString(),
        });

        await supabase.rpc('increment_daily_readings', {
            target_date: today,
        });
    } catch (err) {
        console.warn('[Analytics] logReading error:', err);
    }
};

/**
 * 記錄 VIP 轉化（前端輔助備援；正式計數由金流 Webhook 伺服器端執行）
 */
export const logVipConversion = async (_userId?: string): Promise<void> => {
    try {
        const today = formatLocalDate(new Date());

        await supabase.rpc('increment_daily_vip_conversions', {
            target_date: today,
        });
    } catch (err) {
        console.warn('[Analytics] logVipConversion error:', err);
    }
};
