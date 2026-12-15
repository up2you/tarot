/**
 * 主題管理 Hook
 * 處理主題狀態、持久化與跨元件即時同步（預設：星空 Celestial）
 */

import { useState, useEffect, useCallback } from 'react';

export type ThemeId = 'baroque' | 'cyberpunk' | 'celestial';

export interface Theme {
    id: ThemeId;
    name: string;
    nameZh: string;
    description: string;
    primaryColor: string;
    icon: string;
}

export const DEFAULT_THEME: ThemeId = 'celestial';

export const THEMES: Theme[] = [
    {
        id: 'celestial',
        name: 'Celestial',
        nameZh: '星空',
        description: '銀河星辰夢幻風格',
        primaryColor: '#a78bfa',
        icon: '🌌'
    },
    {
        id: 'baroque',
        name: 'Baroque',
        nameZh: '巴洛克',
        description: '17世紀宮廷神秘學風格',
        primaryColor: '#d4af37',
        icon: '🏛️'
    },
    {
        id: 'cyberpunk',
        name: 'Cyberpunk',
        nameZh: '賽博龐克',
        description: '霓虹未來都市風格',
        primaryColor: '#00fff9',
        icon: '🌃'
    }
];

const THEME_STORAGE_KEY = 'aetheris-ui-theme';
const THEME_CHANGED_EVENT = 'aetheris-theme-changed';

const readInitialTheme = (): ThemeId => {
    try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
        if (saved && THEMES.some(t => t.id === saved)) {
            return saved;
        }
    } catch {
        // ignore storage errors
    }
    return DEFAULT_THEME;
};

export function useTheme() {
    const [currentTheme, setCurrentTheme] = useState<ThemeId>(readInitialTheme);

    // 初始化時確保 body[data-theme] 立即套用（新用戶預設為 celestial 星空），並監聽跨元件切換事件
    useEffect(() => {
        const initial = readInitialTheme();
        setCurrentTheme(initial);
        document.body.setAttribute('data-theme', initial);

        const handleThemeChanged = (e: Event) => {
            const next = (e as CustomEvent<ThemeId>).detail;
            if (next && THEMES.some(t => t.id === next)) {
                setCurrentTheme(next);
                document.body.setAttribute('data-theme', next);
            }
        };

        window.addEventListener(THEME_CHANGED_EVENT, handleThemeChanged);
        return () => window.removeEventListener(THEME_CHANGED_EVENT, handleThemeChanged);
    }, []);

    // 切換主題（同步寫入 localStorage、body 屬性並即時通知所有元件更新星空／粒子特效）
    const setTheme = useCallback((themeId: ThemeId) => {
        setCurrentTheme(themeId);
        try {
            localStorage.setItem(THEME_STORAGE_KEY, themeId);
        } catch {
            // ignore
        }
        document.body.setAttribute('data-theme', themeId);
        window.dispatchEvent(new CustomEvent(THEME_CHANGED_EVENT, { detail: themeId }));
    }, []);

    // 獲取當前主題資訊
    const themeInfo = THEMES.find(t => t.id === currentTheme) || THEMES[0];

    return {
        currentTheme,
        setTheme,
        themeInfo,
        themes: THEMES
    };
}
