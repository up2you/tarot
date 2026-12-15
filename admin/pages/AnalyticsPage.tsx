/**
 * 流量分析頁面 - 連接 Supabase 即時數據（V2）
 * 包含：訪客統計、占卜分析（熱門牌陣＋問題分類）、轉化分析（會員＋VIP＋點數用戶）
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
    VisitorStats,
    ReadingStats,
    ConversionStats,
    getVisitorStats,
    getReadingStats,
    getConversionStats,
} from '../../services/analyticsService';

// 牌陣名稱對照（涵蓋 constants.tsx 實際 ID 與歷史舊鍵）
const spreadLabels: Record<string, string> = {
    'single_card': '今日指引（單牌）',
    'three_card': '時間之流（三牌）',
    'celtic_cross': '凱爾特十字（10牌）',
    'yearly': '年度運勢（12月）',
    'love_quick': '戀愛快問',
    'love_analysis': '關係解析',
    'love_reunion': '復合可能',
    'career_direction': '職涯方向',
    'money_quick': '財運速看',
    'self_exploration': '靈魂探索',
    'self_lesson': '課題解析',
    'family_harmony': '家庭和諧',
    'relationship': '人際關係',
    // 舊鍵相容
    'single': '單牌占卜',
    'three-card': '三牌占卜',
    'celtic-cross': '凱爾特十字',
    'love': '愛情牌陣',
    'career': '事業牌陣',
    'year': '年度運勢',
    'unknown': '其他',
};

// 問題分類對照
const categoryLabels: Record<string, string> = {
    'love': '💕 感情與關係',
    'career': '💼 事業與學業',
    'money': '💰 財富與投資',
    'wealth': '💰 財富與投資',
    'self': '🌙 自我探索',
    'family': '🏠 家庭與人際',
    'general': '✨ 綜合運勢',
    'daily': '☀️ 每日指引',
    'health': '🌿 身心狀態',
    'direction': '🧭 人生方向',
};

// 安全解析 YYYY-MM-DD 為本地日期（避免 new Date('YYYY-MM-DD') 被當作 UTC 造成星期偏移）
function parseLocalDate(dateStr: string): Date {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return new Date(dateStr);
    return new Date(y, m - 1, d);
}

// 統計卡片元件
const StatCard: React.FC<{
    icon: string;
    label: string;
    value: string | number;
    subtext?: string;
    change?: { value: number; isPositive: boolean };
    isLoading?: boolean;
}> = ({ icon, label, value, subtext, change, isLoading }) => (
    <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
        <div className="flex items-center justify-between mb-2">
            <span className="text-2xl">{icon}</span>
            {change && (
                <span className={`text-sm px-2 py-1 rounded ${change.isPositive ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                    }`}>
                    {change.isPositive ? '↑' : '↓'} {Math.abs(change.value)}%
                </span>
            )}
        </div>
        {isLoading ? (
            <div className="h-9 w-20 bg-gray-700 rounded animate-pulse mt-2" />
        ) : (
            <p className="text-3xl font-bold text-white mt-2">{value}</p>
        )}
        <p className="text-gray-400 text-sm mt-1">{label}</p>
        {subtext && !isLoading && (
            <p className="text-gray-500 text-xs mt-1">{subtext}</p>
        )}
    </div>
);

// 靜態 Tailwind 顏色對應（避免 build 時 purge 動態模板類別）
const BAR_COLOR_CLASSES: Record<'amber' | 'purple' | 'green' | 'blue', string> = {
    amber: 'bg-amber-500/70 hover:bg-amber-400',
    purple: 'bg-purple-500/70 hover:bg-purple-400',
    green: 'bg-green-500/70 hover:bg-green-400',
    blue: 'bg-blue-500/70 hover:bg-blue-400',
};

// 長條圖元件（支援 7 日與 30 日顯示，自動處理零值基線與標籤間距）
const BarChart: React.FC<{
    data: { label: string; fullDate: string; value: number }[];
    color?: 'amber' | 'purple' | 'green' | 'blue';
    isLoading?: boolean;
    compact?: boolean;
}> = ({ data, color = 'amber', isLoading, compact = false }) => {
    const maxValue = Math.max(...data.map(d => d.value), 1);
    const barClass = BAR_COLOR_CLASSES[color] || BAR_COLOR_CLASSES.amber;
    const totalSum = data.reduce((sum, d) => sum + d.value, 0);

    if (isLoading) {
        return (
            <div className="h-64 flex items-end justify-around gap-2">
                {[1, 2, 3, 4, 5, 6, 7].map((_, i) => (
                    <div key={i} className="flex-1 h-full flex flex-col items-center justify-end">
                        <div className="w-full bg-gray-700 rounded-t-lg animate-pulse" style={{ height: '55%' }} />
                        <span className="text-gray-600 text-xs mt-2">-</span>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="relative">
            {totalSum === 0 && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none pb-8">
                    <span className="text-xs text-gray-500 bg-gray-900/70 px-3 py-1 rounded-full border border-gray-700">
                        此區間尚無紀錄，有真實互動後將即時顯示
                    </span>
                </div>
            )}
            <div className={`h-64 flex items-end justify-around ${compact ? 'gap-1' : 'gap-2'}`}>
                {data.map((d, i) => {
                    const showLabel = !compact || i === 0 || i === data.length - 1 || i % 5 === 0;
                    const heightPct = d.value > 0 ? Math.max(6, (d.value / maxValue) * 82) : 0;
                    return (
                        <div key={d.fullDate} className="flex-1 h-full flex flex-col items-center justify-end group min-w-0">
                            <span
                                className={`text-xs mb-1 transition-opacity whitespace-nowrap ${
                                    compact
                                        ? 'text-gray-300 opacity-0 group-hover:opacity-100'
                                        : d.value > 0
                                            ? 'text-gray-300'
                                            : 'text-gray-600 opacity-0 group-hover:opacity-100'
                                }`}
                            >
                                {d.value}
                            </span>
                            <div
                                className={`w-full rounded-t-md transition-all ${d.value > 0 ? barClass : 'bg-gray-700/40'}`}
                                style={{ height: d.value > 0 ? `${heightPct}%` : '3px' }}
                                title={`${d.fullDate}：${d.value}`}
                            />
                            <span className="text-gray-500 text-[11px] mt-2 h-4 whitespace-nowrap">
                                {showLabel ? d.label : ''}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

const AnalyticsPage: React.FC = () => {
    const [rangeDays, setRangeDays] = useState<7 | 30>(7);
    const [isLoading, setIsLoading] = useState(true);
    const [lastUpdated, setLastUpdated] = useState<string>('');
    const [visitorStats, setVisitorStats] = useState<VisitorStats | null>(null);
    const [readingStats, setReadingStats] = useState<ReadingStats | null>(null);
    const [conversionStats, setConversionStats] = useState<ConversionStats | null>(null);

    const loadData = useCallback(async (days: 7 | 30) => {
        setIsLoading(true);
        const [visitors, readings, conversions] = await Promise.all([
            getVisitorStats(days),
            getReadingStats(days),
            getConversionStats(days),
        ]);
        setVisitorStats(visitors);
        setReadingStats(readings);
        setConversionStats(conversions);
        setLastUpdated(new Date().toLocaleTimeString('zh-TW', { hour12: false }));
        setIsLoading(false);
    }, []);

    useEffect(() => {
        void loadData(rangeDays);
    }, [rangeDays, loadData]);

    // 計算變化百分比
    const calcChange = (current: number, previous: number) => {
        if (previous === 0) return null;
        const change = Math.round(((current - previous) / previous) * 100);
        return { value: Math.abs(change), isPositive: change >= 0 };
    };

    // 格式化日期標籤（7日顯示 月/日+週幾，30日顯示 月/日）
    const formatDateLabel = (dateStr: string) => {
        const date = parseLocalDate(dateStr);
        const mmdd = `${date.getMonth() + 1}/${date.getDate()}`;
        if (rangeDays === 30) return mmdd;
        const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
        return `${mmdd}(${weekdays[date.getDay()]})`;
    };

    const visitorTrendData = (visitorStats?.trend || []).map(d => ({
        label: formatDateLabel(d.date),
        fullDate: d.date,
        value: d.visitors,
    }));

    const readingTrendData = (readingStats?.trend || []).map(d => ({
        label: formatDateLabel(d.date),
        fullDate: d.date,
        value: d.count,
    }));

    const conversionTrendData = (conversionStats?.recentConversions || []).map(d => ({
        label: formatDateLabel(d.date),
        fullDate: d.date,
        value: d.count,
    }));

    const totalPeriodConversions = conversionTrendData.reduce((sum, d) => sum + d.value, 0);

    return (
        <div className="space-y-6">
            {/* 頂部工具列：區間切換 + 即時重新整理 */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-800/80 rounded-xl px-5 py-3.5 border border-gray-700">
                <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-400">統計區間：</span>
                    <div className="inline-flex rounded-lg bg-gray-900 p-1 border border-gray-700">
                        <button
                            type="button"
                            onClick={() => setRangeDays(7)}
                            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                                rangeDays === 7
                                    ? 'bg-amber-500 text-black'
                                    : 'text-gray-400 hover:text-white'
                            }`}
                        >
                            近 7 日
                        </button>
                        <button
                            type="button"
                            onClick={() => setRangeDays(30)}
                            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                                rangeDays === 30
                                    ? 'bg-amber-500 text-black'
                                    : 'text-gray-400 hover:text-white'
                            }`}
                        >
                            近 30 日
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {lastUpdated && (
                        <span className="text-xs text-gray-500">最後更新：{lastUpdated}</span>
                    )}
                    <button
                        type="button"
                        onClick={() => void loadData(rangeDays)}
                        disabled={isLoading}
                        className="px-3.5 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-white text-xs font-medium transition-colors disabled:opacity-50"
                    >
                        {isLoading ? '載入中...' : '🔄 重新整理'}
                    </button>
                </div>
            </div>

            {/* ============================================ */}
            {/* 訪客統計區塊 */}
            {/* ============================================ */}
            <div>
                <h2 className="text-lg font-bold text-white mb-4">👥 訪客統計（每日獨立訪客去重）</h2>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <StatCard
                        icon="📅"
                        label="今日訪客"
                        value={visitorStats?.today?.toLocaleString() ?? '-'}
                        change={calcChange(visitorStats?.today || 0, visitorStats?.yesterday || 0) || undefined}
                        isLoading={isLoading}
                    />
                    <StatCard
                        icon="📆"
                        label="昨日訪客"
                        value={visitorStats?.yesterday?.toLocaleString() ?? '-'}
                        isLoading={isLoading}
                    />
                    <StatCard
                        icon="📊"
                        label="近 7 日訪客"
                        value={visitorStats?.thisWeek?.toLocaleString() ?? '-'}
                        change={calcChange(visitorStats?.thisWeek || 0, visitorStats?.lastWeek || 0) || undefined}
                        isLoading={isLoading}
                    />
                    <StatCard
                        icon="📈"
                        label="本月累計訪客"
                        value={visitorStats?.thisMonth?.toLocaleString() ?? '-'}
                        isLoading={isLoading}
                    />
                </div>
            </div>

            {/* 訪客趨勢圖 */}
            <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <h3 className="text-lg font-bold text-white mb-4">📈 訪客趨勢（近 {rangeDays} 日）</h3>
                <BarChart
                    data={visitorTrendData}
                    color="amber"
                    isLoading={isLoading}
                    compact={rangeDays === 30}
                />
            </div>

            {/* ============================================ */}
            {/* 占卜使用分析區塊 */}
            {/* ============================================ */}
            <div>
                <h2 className="text-lg font-bold text-white mb-4">🎴 占卜使用分析</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <StatCard
                        icon="🔮"
                        label="累計總占卜次數"
                        value={readingStats?.totalReadings?.toLocaleString() ?? '-'}
                        isLoading={isLoading}
                    />
                    <StatCard
                        icon="✨"
                        label="今日占卜"
                        value={readingStats?.todayReadings?.toLocaleString() ?? '-'}
                        isLoading={isLoading}
                    />
                    <StatCard
                        icon="📊"
                        label={`日均占卜（近 ${rangeDays} 日）`}
                        value={readingStats?.averagePerDay ?? '-'}
                        isLoading={isLoading}
                    />
                </div>
            </div>

            {/* 占卜趨勢圖 */}
            <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <h3 className="text-lg font-bold text-white mb-4">📈 占卜趨勢（近 {rangeDays} 日）</h3>
                <BarChart
                    data={readingTrendData}
                    color="purple"
                    isLoading={isLoading}
                    compact={rangeDays === 30}
                />
            </div>

            {/* 熱門牌陣與熱門問題主題 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                    <h3 className="text-lg font-bold text-white mb-4">🏆 熱門牌陣（近 30 日）</h3>
                    {isLoading ? (
                        <div className="space-y-3">
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="h-10 bg-gray-700 rounded animate-pulse" />
                            ))}
                        </div>
                    ) : readingStats?.popularSpreads?.length ? (
                        <div className="space-y-3">
                            {readingStats.popularSpreads.map((spread, idx) => {
                                const maxCount = readingStats.popularSpreads[0]?.count || 1;
                                const percentage = (spread.count / maxCount) * 100;
                                return (
                                    <div key={spread.spread_type} className="space-y-1">
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="text-white">
                                                {idx === 0 && '🥇 '}
                                                {idx === 1 && '🥈 '}
                                                {idx === 2 && '🥉 '}
                                                {spreadLabels[spread.spread_type] || spread.spread_type}
                                            </span>
                                            <span className="text-gray-400">{spread.count} 次</span>
                                        </div>
                                        <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-purple-500 rounded-full"
                                                style={{ width: `${percentage}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-gray-500 text-center py-6">尚無占卜紀錄</p>
                    )}
                </div>

                <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                    <h3 className="text-lg font-bold text-white mb-4">🧭 熱門提問主題（近 30 日）</h3>
                    {isLoading ? (
                        <div className="space-y-3">
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="h-10 bg-gray-700 rounded animate-pulse" />
                            ))}
                        </div>
                    ) : readingStats?.popularCategories?.length ? (
                        <div className="space-y-3">
                            {readingStats.popularCategories.map((item) => {
                                const maxCount = readingStats.popularCategories[0]?.count || 1;
                                const percentage = (item.count / maxCount) * 100;
                                return (
                                    <div key={item.category} className="space-y-1">
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="text-white">
                                                {categoryLabels[item.category] || `🔮 ${item.category}`}
                                            </span>
                                            <span className="text-gray-400">{item.count} 次</span>
                                        </div>
                                        <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-blue-500 rounded-full"
                                                style={{ width: `${percentage}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-gray-500 text-center py-6">尚無主題分類紀錄</p>
                    )}
                </div>
            </div>

            {/* ============================================ */}
            {/* 轉化分析區塊 */}
            {/* ============================================ */}
            <div>
                <h2 className="text-lg font-bold text-white mb-4">🎯 轉化分析</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard
                        icon="👤"
                        label="總註冊會員"
                        value={conversionStats?.totalUsers?.toLocaleString() ?? '-'}
                        subtext={conversionStats ? `近 30 日新增 +${conversionStats.newUsers30d} 人` : undefined}
                        isLoading={isLoading}
                    />
                    <StatCard
                        icon="👑"
                        label="有效 VIP 會員"
                        value={conversionStats?.totalVip?.toLocaleString() ?? '-'}
                        subtext={conversionStats ? `另有持有點數用戶 ${conversionStats.totalCreditsUsers} 人` : undefined}
                        isLoading={isLoading}
                    />
                    <StatCard
                        icon="📝"
                        label="近 30 日註冊轉化率"
                        value={conversionStats ? `${conversionStats.registrationRate}%` : '-'}
                        subtext="近 30 日新註冊 ÷ 近 30 日獨立訪客"
                        isLoading={isLoading}
                    />
                    <StatCard
                        icon="💎"
                        label="VIP 付費轉化率"
                        value={conversionStats ? `${conversionStats.vipConversionRate}%` : '-'}
                        subtext="有效 VIP 會員 ÷ 總註冊會員"
                        isLoading={isLoading}
                    />
                </div>
            </div>

            {/* VIP 轉化趨勢 */}
            <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-white">💎 VIP 新增轉化趨勢（近 {rangeDays} 日）</h3>
                    {!isLoading && (
                        <span className="text-xs text-green-400 bg-green-500/10 border border-green-500/30 px-2.5 py-1 rounded-full">
                            區間合計 +{totalPeriodConversions} 筆
                        </span>
                    )}
                </div>
                <BarChart
                    data={conversionTrendData}
                    color="green"
                    isLoading={isLoading}
                    compact={rangeDays === 30}
                />
            </div>

            {/* 數據來源說明 */}
            <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700/50">
                <p className="text-gray-400 text-xs text-center leading-relaxed">
                    ✅ 已即時串接全站真實埋點：每日獨立訪客（同裝置同日去重）、真實占卜與牌陣紀錄（reading_logs）、會員註冊觸發器（user_profiles）與綠界／雙商店正式 VIP 成交紀錄（自動排除 Sandbox 測試單）。
                </p>
            </div>
        </div>
    );
};

export default AnalyticsPage;
