/**
 * 後台總覽頁面 - 使用 Supabase 真實數據
 */

import React, { useState, useEffect } from 'react';
import { getUserStats, getRecentActivities, UserStats, RecentActivityItem } from '../../services/adminService';
import { getSettings } from '../../services/settingsService';

interface DashboardPageProps {
    onNavigate?: (page: string) => void;
}

// 統計卡片元件
const StatCard: React.FC<{
    icon: string;
    label: string;
    value: string | number;
    change?: string;
    changeType?: 'up' | 'down' | 'neutral';
    isLoading?: boolean;
}> = ({ icon, label, value, change, changeType = 'neutral', isLoading }) => (
    <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
        <div className="flex items-center justify-between mb-4">
            <span className="text-3xl">{icon}</span>
            {change && (
                <span className={`text-sm px-2 py-1 rounded ${changeType === 'up' ? 'bg-green-500/20 text-green-400' :
                    changeType === 'down' ? 'bg-red-500/20 text-red-400' :
                        'bg-gray-600 text-gray-300'
                    }`}>
                    {changeType === 'up' ? '↑' : changeType === 'down' ? '↓' : ''} {change}
                </span>
            )}
        </div>
        {isLoading ? (
            <div className="h-9 w-20 bg-gray-700 rounded animate-pulse mb-1"></div>
        ) : (
            <p className="text-3xl font-bold text-white mb-1">{value}</p>
        )}
        <p className="text-gray-400 text-sm">{label}</p>
    </div>
);

const BADGE_STYLE: Record<string, string> = {
    '註冊': 'bg-blue-500/20 text-blue-300',
    completed: 'bg-green-500/20 text-green-400',
    pending: 'bg-amber-500/20 text-amber-400',
    refunded: 'bg-red-500/20 text-red-400',
    partially_refunded: 'bg-orange-500/20 text-orange-300',
    failed: 'bg-gray-600 text-gray-300',
};

const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
    const [isLoading, setIsLoading] = useState(true);
    const [stats, setStats] = useState<UserStats | null>(null);
    const [activities, setActivities] = useState<RecentActivityItem[]>([]);
    const [maintenanceMode, setMaintenanceMode] = useState(false);

    useEffect(() => {
        const loadData = async () => {
            setIsLoading(true);
            const [userStats, settings, recent] = await Promise.all([
                getUserStats(),
                getSettings(),
                getRecentActivities(),
            ]);
            setStats(userStats);
            setMaintenanceMode(settings.maintenance_mode);
            setActivities(recent);
            setIsLoading(false);
        };
        loadData();
    }, []);

    return (
        <div className="space-y-6">
            {/* 維護模式提示 */}
            {maintenanceMode && (
                <div className="bg-yellow-500/20 border border-yellow-500/50 rounded-xl p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <span className="text-2xl">⚠️</span>
                        <div>
                            <p className="text-yellow-400 font-bold">維護模式已啟用</p>
                            <p className="text-yellow-400/70 text-sm">一般用戶目前會看到系統維護頁面（管理員可正常通行）</p>
                        </div>
                    </div>
                    {onNavigate && (
                        <button
                            onClick={() => onNavigate('settings')}
                            className="px-3 py-1.5 rounded-lg bg-yellow-500/30 text-yellow-200 hover:bg-yellow-500/40 text-sm font-medium"
                        >
                            前往關閉 →
                        </button>
                    )}
                </div>
            )}

            {/* 快速統計 */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard icon="👥" label="總用戶數" value={stats?.totalUsers ?? '-'} isLoading={isLoading} />
                <StatCard icon="👑" label="VIP 用戶" value={stats?.vipUsers ?? '-'} isLoading={isLoading} />
                <StatCard icon="🎴" label="今日活躍" value={stats?.activeToday ?? '-'} isLoading={isLoading} />
                <StatCard icon="🆕" label="本月新增" value={stats?.newThisMonth ?? '-'} isLoading={isLoading} />
            </div>

            {/* 第二行 */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* 最近活動（Supabase 真實資料） */}
                <div className="lg:col-span-2 bg-gray-800 rounded-xl p-6 border border-gray-700">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-bold text-white">📊 最近活動</h3>
                        <span className="text-xs text-gray-500">整合最近註冊與交易紀錄</span>
                    </div>
                    {isLoading ? (
                        <div className="space-y-3">
                            {[1, 2, 3, 4].map((i) => (
                                <div key={i} className="h-10 bg-gray-700/60 rounded animate-pulse" />
                            ))}
                        </div>
                    ) : activities.length === 0 ? (
                        <p className="text-gray-500 text-center py-8 text-sm">目前尚無近期會員或交易動態</p>
                    ) : (
                        <div className="space-y-2">
                            {activities.map((item) => (
                                <div key={item.id} className="flex items-center justify-between gap-3 py-2.5 border-b border-gray-700/70 last:border-0">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className="text-gray-500 text-xs whitespace-nowrap font-mono">{item.time}</span>
                                        {item.badge && (
                                            <span className={`px-2 py-0.5 rounded text-xs whitespace-nowrap ${BADGE_STYLE[item.badge] || 'bg-gray-700 text-gray-300'}`}>
                                                {item.badge}
                                            </span>
                                        )}
                                        <span className="text-white text-sm truncate">{item.event}</span>
                                    </div>
                                    <span className="text-gray-400 text-sm whitespace-nowrap">{item.user}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* 快速操作 */}
                <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                    <h3 className="text-lg font-bold text-white mb-4">⚡ 快速操作</h3>
                    <div className="space-y-3">
                        <button
                            onClick={() => onNavigate?.('revenue')}
                            className="w-full py-3 px-4 bg-emerald-500/20 text-emerald-300 rounded-lg hover:bg-emerald-500/30 transition-all text-left flex items-center justify-between"
                        >
                            <span className="flex items-center gap-3"><span>💳</span> 訂單與退款管理</span>
                            <span className="text-xs opacity-60">→</span>
                        </button>
                        <button
                            onClick={() => onNavigate?.('customers')}
                            className="w-full py-3 px-4 bg-sky-500/20 text-sky-300 rounded-lg hover:bg-sky-500/30 transition-all text-left flex items-center justify-between"
                        >
                            <span className="flex items-center gap-3"><span>👥</span> 客戶 CRM 與點數</span>
                            <span className="text-xs opacity-60">→</span>
                        </button>
                        <button
                            onClick={() => onNavigate?.('announcements')}
                            className="w-full py-3 px-4 bg-amber-500/20 text-amber-400 rounded-lg hover:bg-amber-500/30 transition-all text-left flex items-center justify-between"
                        >
                            <span className="flex items-center gap-3"><span>📢</span> 發布公告</span>
                            <span className="text-xs opacity-60">→</span>
                        </button>
                        <button
                            onClick={() => onNavigate?.('emails')}
                            className="w-full py-3 px-4 bg-blue-500/20 text-blue-400 rounded-lg hover:bg-blue-500/30 transition-all text-left flex items-center justify-between"
                        >
                            <span className="flex items-center gap-3"><span>✉️</span> 群發郵件</span>
                            <span className="text-xs opacity-60">→</span>
                        </button>
                        <button
                            onClick={() => onNavigate?.('media')}
                            className="w-full py-3 px-4 bg-purple-500/20 text-purple-400 rounded-lg hover:bg-purple-500/30 transition-all text-left flex items-center justify-between"
                        >
                            <span className="flex items-center gap-3"><span>🎵</span> 上傳音樂</span>
                            <span className="text-xs opacity-60">→</span>
                        </button>
                        <button
                            onClick={() => onNavigate?.('settings')}
                            className="w-full py-3 px-4 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-all text-left flex items-center justify-between"
                        >
                            <span className="flex items-center gap-3"><span>🔧</span> 維護模式與系統設定</span>
                            <span className="text-xs opacity-60">→</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DashboardPage;
