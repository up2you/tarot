import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, CardReading, ChatMessage, User, AppTheme } from './types';
import { MAJOR_ARCANA, SPREADS, CARD_BACK_IMAGE } from './constants';
import TarotCard from './components/TarotCard';
import AuthPage from './components/AuthPage';
import { supabase } from './services/supabaseClient';
import { getSupabaseUser, ensureSupabaseUserProfile, onSupabaseAuthStateChange, supabaseSignOut } from './services/supabaseAuthService';
import { getSettings, isAdminEmail } from './services/settingsService';
import { getActiveAnnouncements, Announcement } from './services/announcementService';
import { initIAP, logoutIAP } from './services/iapService';
import { logVisit, logReading } from './services/analyticsService';
import SpreadSelector from './components/SpreadSelector';
import MobileCardViewer from './components/MobileCardViewer';
import SettingsMenu from './components/SettingsMenu';
import ThemeEffects from './components/ThemeEffects';
import { useTheme } from './hooks/useTheme';
import { useDisplaySettings } from './hooks/useDisplaySettings';
import { useCardStyle } from './hooks/useCardStyle';
import { useThemedSounds } from './components/SoundManager';
import { createTarotSession, DeepSeekChat, generateAISummary } from './services/geminiService';
import { generateThemedCardArt, isThemeComplete, getCachedArt } from './services/imageService';
import {
  initMobileApp,
  setBackButtonHandler,
  hapticFeedback,
  hapticNotification,
  isNativePlatform,
  shareNativePdf,
  shareNativeText,
} from './services/mobileService';
import { saveReading } from './services/historyService';
import { saveReading as saveCloudReading } from './services/followUpService';
import { checkFreeQuota, consumeFreeReading } from './services/userService';
import { generateFreeReading } from './services/oracleService';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import ShareCardPreview from './components/ShareCardPreview';
import UpgradeModal from './components/UpgradeModal';
import { SUPPORTED_LANGUAGES } from './hooks/i18n';
import { useToast } from './components/Toast';
import { detectScenario, mapPositionToKey } from './services/scenarioDetection';
import { useAnimationSettings } from './hooks/useAnimationSettings';
import RitualShuffle from './components/RitualShuffle';
import DailyCard from './components/DailyCard';
import OracleMarkdown from './components/OracleMarkdown';

// ⚡ 次要頁面與進階牌陣懶載入（減少首屏 JS 載入體積）
const CardManager = lazy(() => import('./components/CardManager'));
const HistoryPanel = lazy(() => import('./components/HistoryPanel'));
const CelticCrossLayout = lazy(() => import('./components/CelticCrossLayout'));
const YearlyLayout = lazy(() => import('./components/YearlyLayout'));
const UserProfilePage = lazy(() => import('./components/UserProfilePage'));
const CardStyleShop = lazy(() => import('./components/CardStyleShop'));
const CardStyleSelector = lazy(() => import('./components/CardStyleSelector'));
const TarotLibrary = lazy(() => import('./components/TarotLibrary'));
const PricingPage = lazy(() => import('./components/PricingPage'));
import { getLocalizedStyleName } from './services/cardStyleService';

const App: React.FC = () => {
  const { t, i18n } = useTranslation(['ui', 'spreads', 'cards']);
  const toast = useToast();
  const { settings: animSettings } = useAnimationSettings();
  const { currentTheme } = useTheme();
  const { settings: displaySettings } = useDisplaySettings();
  const {
    currentStyleId,
    currentStyle,
    allStyles,
    ownedStyles,
    switchStyle,
    refreshStyles,
    getCardImageUrl,
    getBackImageUrl,
    isSwitching: isSwitchingCardStyle,
  } = useCardStyle();
  const [showDeckSwitcher, setShowDeckSwitcher] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  // ⚡ 解讀會話持久化：頁面重載/切分頁/手機切後台後恢復（僅限已登入 Supabase 帳號）
  const SESSION_KEY = 'aetheris_reading_session_v1';
  const loadSession = useCallback((): Record<string, unknown> | null => {
    try {
      const hasAuth = Boolean(
        sessionStorage.getItem('ethereal_user') &&
        localStorage.getItem('supabase.auth.token')
      );
      if (!hasAuth) {
        sessionStorage.removeItem(SESSION_KEY);
        return null;
      }
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch { return null; }
  }, []);

  const [appState, setAppState] = useState<AppState>(() => {
    const s = loadSession();
    return s?.appState !== undefined ? s.appState as AppState : AppState.AUTH;
  });
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [question, setQuestion] = useState<string>(() => {
    const s = loadSession();
    return typeof s?.question === 'string' ? s.question as string : '';
  });
  const [spread, setSpread] = useState<(CardReading & { aiImage?: string })[]>(() => {
    const s = loadSession();
    return Array.isArray(s?.spread) ? s.spread as (CardReading & { aiImage?: string })[] : [];
  });
  const [cardBackImage, setCardBackImage] = useState<string>(CARD_BACK_IMAGE);
  const [isFlipped, setIsFlipped] = useState<boolean[]>(() => {
    const s = loadSession();
    return Array.isArray(s?.isFlipped) ? s.isFlipped as boolean[] : [];
  });
  const [aiChat, setAiChat] = useState<DeepSeekChat | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const s = loadSession();
    return Array.isArray(s?.messages) ? s.messages as ChatMessage[] : [];
  });
  const [isTyping, setIsTyping] = useState(false);
  const [selectedSpreadId, setSelectedSpreadId] = useState<string | null>(() => {
    const s = loadSession();
    return typeof s?.selectedSpreadId === 'string' ? s.selectedSpreadId as string : 'three_card';
  });
  const [showUpgradeModal, setShowUpgradeModal] = useState(false); // 升級 VIP 彈窗
  const [currentPage, setCurrentPage] = useState<'main' | 'profile' | 'cardStyles' | 'pricing' | 'library'>('main'); // 🆕 當前頁面
  const [previousPage, setPreviousPage] = useState<'main' | 'profile'>('main'); // 🆕 記錄上一層頁面

  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calibrationProgress, setCalibrationProgress] = useState(0);
  const [showManager, setShowManager] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showLanguageMenu, setShowLanguageMenu] = useState(false);
  const [isTypewriter, setIsTypewriter] = useState(false); // 打字機效果播放中（供跳過按鈕使用）
  const [showDailyFirst, setShowDailyFirst] = useState(true); // 首屏：冥想式每日卡入口（改造核心）
  const isPerformingRef = useRef(false);
  const hasRecordedRef = useRef(false); // 防止重複記錄
  const hasConsumedQuotaRef = useRef(false); // 防止重複扣除額度
  const skipTypewriterRef = useRef(false); // 使用者點擊「跳過」時中斷打字機效果
  const shuffleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null); // 洗牌動畫計時器（供跳過使用）
  const interpretTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null); // 翻牌完延遲啟動解讀計時器（防止重複觸發）
  const readingRunIdRef = useRef<number>(0); // 單次解讀序號（取消舊打字機佇列，徹底杜絕多執行緒互蓋閃爍）
  const isLoggingOutRef = useRef(false); // 登出中旗標：阻止 beforeunload / pagehide 回寫舊會話

  const { playSound } = useThemedSounds(currentTheme);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const interpretationRef = useRef<HTMLDivElement>(null);
  const questionInputRef = useRef<HTMLTextAreaElement>(null);
  const shareCardRef = useRef<HTMLDivElement>(null);
  const [showShareCard, setShowShareCard] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  // 🛡️ 全站營運狀態（維護模式、管理員通行、前台公告）
  const [maintenanceState, setMaintenanceState] = useState<{ active: boolean; message: string }>({
    active: false,
    message: '系統維護中，請稍後再試',
  });
  const [isCurrentUserAdmin, setIsCurrentUserAdmin] = useState(false);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dismissedAnnouncementIds, setDismissedAnnouncementIds] = useState<string[]>([]);

  // 載入後台維護模式設定與啟用中公告
  useEffect(() => {
    let active = true;
    const loadSiteStatus = async () => {
      try {
        const [settings, activeAnnouncements] = await Promise.all([
          getSettings(),
          getActiveAnnouncements(),
        ]);
        if (!active) return;
        setMaintenanceState({
          active: Boolean(settings.maintenance_mode),
          message: settings.maintenance_message || '系統維護中，請稍後再試',
        });
        setAnnouncements(activeAnnouncements || []);
      } catch {
        // 讀取失敗時維持正常運作，不阻斷使用者
      }
    };
    loadSiteStatus();
    return () => { active = false; };
  }, []);

  // 切換畫面／登入完成／進入每日指引時自動捲回頂部，避免手機保留登入頁捲動位置導致 AETHERIS 標題被推到螢幕外
  useEffect(() => {
    if (appState !== AppState.INTERACTIVE) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }, [currentPage, appState, showDailyFirst]);

  // 檢查目前登入者是否為管理員（允許管理員在維護模式下預覽通行）
  useEffect(() => {
    let active = true;
    const email = currentUser?.email;
    if (!email) {
      setIsCurrentUserAdmin(false);
      return;
    }
    isAdminEmail(email).then((ok) => {
      if (active) setIsCurrentUserAdmin(ok);
    }).catch(() => {
      if (active) setIsCurrentUserAdmin(false);
    });
    return () => { active = false; };
  }, [currentUser?.email]);

  const syncLocalAssets = useCallback(async (user: User) => {
    const theme = user.theme || AppTheme.BAROQUE;
    // 優先使用後台設定的牌面風格
    const backFromStyle = getBackImageUrl();
    if (backFromStyle) {
      setCardBackImage(backFromStyle);
    } else {
      const cachedBack = await getCachedArt(`${theme}_BACK_IMAGE`);
      setCardBackImage(cachedBack || CARD_BACK_IMAGE);
    }
  }, [getBackImageUrl]);

  // 📱 初始化 Capacitor 原生行動端功能（狀態列、啟動畫面、返回鍵）與每日訪客追蹤（同裝置同日去重）
  useEffect(() => {
    initMobileApp();
    void logVisit();
  }, []);

  // 📱 註冊 Android 硬體返回鍵的 App 內部導航處理
  useEffect(() => {
    setBackButtonHandler(() => {
      if (showDeckSwitcher) { setShowDeckSwitcher(false); return true; }
      if (showLanguageMenu) { setShowLanguageMenu(false); return true; }
      if (showUpgradeModal) { setShowUpgradeModal(false); return true; }
      if (showHistory) { setShowHistory(false); return true; }
      if (showManager) { setShowManager(false); return true; }
      if (currentPage !== 'main') {
        setCurrentPage(currentPage === 'profile' ? 'main' : previousPage);
        return true;
      }
      if (appState === AppState.SELECT_SPREAD) {
        setAppState(AppState.WELCOME);
        return true;
      }
      return false;
    });
    return () => setBackButtonHandler(null);
  }, [showDeckSwitcher, showLanguageMenu, showUpgradeModal, showHistory, showManager, currentPage, previousPage, appState]);

  // 監聽視窗大小變化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // ⚡ 解讀會話自動保存（任何關鍵狀態變化即寫入 sessionStorage；未登入或登出中嚴禁寫入）
  useEffect(() => {
    if (isLoggingOutRef.current || !currentUser || appState === AppState.AUTH) {
      sessionStorage.removeItem(SESSION_KEY);
      return;
    }
    // 僅在「有實際會話內容」時保存（避免登出/初始空狀態覆蓋）
    const hasSession = messages.length > 0 || spread.length > 0;
    if (!hasSession) {
      sessionStorage.removeItem(SESSION_KEY);
      return;
    }
    try {
      const snapshot = {
        appState,
        question,
        spread,
        isFlipped,
        messages,
        selectedSpreadId,
        savedAt: Date.now(),
      };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(snapshot));
    } catch (e) {
      console.warn('[Session] 保存解讀會話失敗:', e);
    }
  }, [currentUser, appState, question, spread, isFlipped, messages, selectedSpreadId, SESSION_KEY]);

  // ⚡ 頁面離開前最後一次保存（切分頁/關閉前；未登入或登出中嚴禁回寫！）
  useEffect(() => {
    const saveNow = () => {
      if (isLoggingOutRef.current || !currentUser || appState === AppState.AUTH) return;
      const hasSession = messages.length > 0 || spread.length > 0;
      if (!hasSession) return;
      try {
        const snapshot = {
          appState,
          question,
          spread,
          isFlipped,
          messages,
          selectedSpreadId,
          savedAt: Date.now(),
        };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(snapshot));
      } catch (e) {
        /* 忽略 */
      }
    };
    // 注意：beforeunload 內不能可靠讀 state（閉包可能舊），故以 ref 保存最新快照
    window.addEventListener('beforeunload', saveNow);
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', saveNow);
    return () => {
      window.removeEventListener('beforeunload', saveNow);
      window.removeEventListener('pagehide', saveNow);
      document.removeEventListener('visibilitychange', saveNow);
    };
    // 依賴：每次 state 更新都重新註冊以取得最新閉包
  }, [currentUser, appState, question, spread, isFlipped, messages, selectedSpreadId]);

  // ⚡ 恢復：若從 sessionStorage 恢復了中斷的洗牌／發牌動畫，直接顯示結果
  useEffect(() => {
    const s = loadSession();
    if (!s) return;
    const hasMessages = Array.isArray(s.messages) && s.messages.length > 0;

    // 動畫中斷（洗牌/發牌途中離開）：歸一到「解讀完成」狀態，直接顯示結果
    if ((s.appState === AppState.SHUFFLING || s.appState === AppState.SPREADING) && hasMessages) {
      setAppState(AppState.INTERACTIVE);
      // 確保牌全翻開
      if (Array.isArray(s.spread) && s.spread.length > 0) {
        setIsFlipped(s.spread.map(() => true));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 🆕 監聽導航事件（來自 SettingsMenu）
  useEffect(() => {
    const handleNavigate = (e: CustomEvent) => {
      const page = e.detail;
      // 從選單進入的頁面，設定 previousPage 為 'main'
      setPreviousPage('main');
      if (page === 'profile') setCurrentPage('profile');
      else if (page === 'cardStyles') setCurrentPage('cardStyles');
      else if (page === 'pricing') setCurrentPage('pricing');
      else if (page === 'library') setCurrentPage('library');
      else if (page === 'auth') {
        // 導航到登入頁面並清除未登入會話
        setCurrentPage('main');
        setAppState(AppState.AUTH);
        setCurrentUser(null);
        setSpread([]);
        setMessages([]);
        setIsFlipped([]);
        setQuestion('');
        setAiChat(null);
        sessionStorage.removeItem('ethereal_user');
        sessionStorage.removeItem(SESSION_KEY);
        localStorage.removeItem('aetheris_guest');
      }
      else setCurrentPage('main');
    };

    const handleOpenDeckSwitcher = () => {
      setShowDeckSwitcher(true);
    };

    window.addEventListener('navigate', handleNavigate as EventListener);
    window.addEventListener('open-deck-switcher', handleOpenDeckSwitcher);

    // 處理從綠界結帳返回 /card-styles 或 ?payment=success
    const params = new URLSearchParams(window.location.search);
    if (window.location.pathname === '/card-styles') {
      setCurrentPage('cardStyles');
    }
    if (params.get('payment') === 'success') {
      refreshStyles();
    }

    return () => {
      window.removeEventListener('navigate', handleNavigate as EventListener);
      window.removeEventListener('open-deck-switcher', handleOpenDeckSwitcher);
    };
  }, [refreshStyles]);

  // 🆕 監聽 Supabase 認證狀態變化與登出事件（確保登出後立即封鎖占卜並回到登入頁）
  useEffect(() => {
    const resetToLoggedOut = () => {
      if (shuffleTimerRef.current) {
        clearTimeout(shuffleTimerRef.current);
        shuffleTimerRef.current = null;
      }
      setCurrentUser(null);
      setCurrentPage('main');
      setShowDeckSwitcher(false);
      setShowHistory(false);
      setShowManager(false);
      setShowUpgradeModal(false);
      setSpread([]);
      setIsFlipped([]);
      setMessages([]);
      setQuestion('');
      setAiChat(null);
      setAppState(AppState.AUTH);
      try {
        sessionStorage.removeItem('ethereal_user');
        sessionStorage.removeItem(SESSION_KEY);
        localStorage.removeItem('aetheris_guest');
      } catch { /* ignore */ }
    };

    const handleGlobalLogout = () => {
      isLoggingOutRef.current = true;
      logoutIAP();
      resetToLoggedOut();
    };
    window.addEventListener('aetheris-logout', handleGlobalLogout);

    // 啟動時真實核對 Supabase session（必須已登入帳號，完全停用訪客免登入）
    const verifyInitialAuth = async () => {
      try { localStorage.removeItem('aetheris_guest'); } catch { /* ignore */ }
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        isLoggingOutRef.current = false;
        const savedUser = sessionStorage.getItem('ethereal_user');
        if (savedUser) {
          try {
            const user = JSON.parse(savedUser);
            if (user?.email) {
              setCurrentUser(user);
              setAppState((prev) => (prev === AppState.AUTH ? AppState.WELCOME : prev));
              syncLocalAssets(user);
            }
          } catch { /* ignore */ }
        }
        return;
      }

      resetToLoggedOut();
    };
    verifyInitialAuth();

    // 設置 Supabase 認證狀態監聽器
    const { data: { subscription } } = onSupabaseAuthStateChange(async (authUser) => {
      if (authUser) {
        isLoggingOutRef.current = false;
        // 用戶已登入（包括 OAuth callback 返回）；若 user_profiles 缺失則自動補建
        const profile = await ensureSupabaseUserProfile(authUser);

        // 🚫 帳號停權檢查：後台停用的帳號立刻強制登出並提示
        if (profile && profile.is_active === false) {
          await supabaseSignOut();
          resetToLoggedOut();
          toast.error('此帳號已被停用，如有疑問請聯繫客服 support@majorarcana.app');
          return;
        }

        const vipExpires = profile?.subscription_expires_at || profile?.vip_expires_at;
        const isNotExpired = !vipExpires || new Date(vipExpires) > new Date();
        const isActiveVip = Boolean(
          isNotExpired && (
            (profile?.subscription_type && ['monthly', 'yearly', 'lifetime'].includes(profile.subscription_type)) ||
            profile?.is_vip
          )
        );

        const appUser: User = {
          username: authUser.email,
          email: authUser.email,
          supabaseId: authUser.id,
          displayName: profile?.display_name || authUser.email.split('@')[0],
          isVip: isActiveVip,
          creditsBalance: profile?.credits_balance || 0,
          subscriptionType: profile?.subscription_type || 'free',
          freeReadingsRemaining: Math.max(0, 3 - (profile?.free_readings_used || 0)),
          theme: AppTheme.BAROQUE,
          provider: 'google',
          joinedDate: new Date(authUser.created_at).getTime(),
          readingsCount: 0,
          spending: 0,
        };

        localStorage.removeItem('aetheris_guest');
        setCurrentUser(appUser);
        sessionStorage.setItem('ethereal_user', JSON.stringify(appUser));
        setAppState((prev) => (prev === AppState.AUTH ? AppState.WELCOME : prev));
        syncLocalAssets(appUser);
        initIAP(authUser.id);
      } else {
        logoutIAP();
        // 一旦 Supabase 登出／session 失效，立刻清空會話並導回登入頁
        resetToLoggedOut();
      }
    });

    // 清理訂閱
    return () => {
      window.removeEventListener('aetheris-logout', handleGlobalLogout);
      subscription?.unsubscribe();
    };
  }, [syncLocalAssets]);

  const refreshAssets = async () => {
    if (currentUser) {
      await syncLocalAssets(currentUser);
    }
  };

  const handleAuthSuccess = (user: User) => {
    playSound('draw');
    setCurrentUser(user);
    sessionStorage.setItem('ethereal_user', JSON.stringify(user));
    setAppState(AppState.WELCOME);
    syncLocalAssets(user);
  };

  // 🆕 Supabase 認證成功處理
  const handleSupabaseAuthSuccess = async () => {
    isLoggingOutRef.current = false;
    localStorage.removeItem('aetheris_guest');
    playSound('draw');

    try {
      const supabaseUser = await getSupabaseUser();
      if (!supabaseUser) return;

      const profile = await ensureSupabaseUserProfile(supabaseUser);

      // 🚫 帳號停權檢查
      if (profile && profile.is_active === false) {
        await supabaseSignOut();
        setCurrentUser(null);
        setAppState(AppState.AUTH);
        toast.error('此帳號已被停用，如有疑問請聯繫客服 support@majorarcana.app');
        return;
      }

      const vipExpires = profile?.subscription_expires_at || profile?.vip_expires_at;
      const isNotExpired = !vipExpires || new Date(vipExpires) > new Date();
      const isActiveVip = Boolean(
        isNotExpired && (
          (profile?.subscription_type && ['monthly', 'yearly', 'lifetime'].includes(profile.subscription_type)) ||
          profile?.is_vip
        )
      );

      // 轉換為 App 的 User 類型
      const appUser: User = {
        username: supabaseUser.email,
        email: supabaseUser.email,
        supabaseId: supabaseUser.id,
        displayName: profile?.display_name || supabaseUser.email.split('@')[0],
        isVip: isActiveVip,
        creditsBalance: profile?.credits_balance || 0,
        subscriptionType: profile?.subscription_type || 'free',
        freeReadingsRemaining: Math.max(0, 3 - (profile?.free_readings_used || 0)),
        theme: AppTheme.BAROQUE,
        provider: 'google', // Supabase 認證視為 Google 類型
        joinedDate: new Date(supabaseUser.created_at).getTime(),
        readingsCount: 0,
        spending: 0,
      };

      setCurrentUser(appUser);
      sessionStorage.setItem('ethereal_user', JSON.stringify(appUser));
      setAppState(AppState.WELCOME);
      syncLocalAssets(appUser);
      initIAP(supabaseUser.id);
    } catch (error) {
      console.error('Auth success handling failed:', error);
    }
  };

  const performConsecration = async (theme: AppTheme) => {
    if (isPerformingRef.current) return;
    isPerformingRef.current = true;

    const { complete, missing } = await isThemeComplete(theme, MAJOR_ARCANA);

    const back = await getCachedArt(`${theme}_BACK_IMAGE`);
    if (back) setCardBackImage(back);
    else if (missing.includes("Back")) {
      const newBack = await generateThemedCardArt(theme, "Back", true);
      setCardBackImage(newBack);
    }

    if (complete) {
      setIsCalibrating(false);
      isPerformingRef.current = false;
      return;
    }

    setIsCalibrating(true);
    let current = 0;
    const toGenerate = missing.filter(m => m !== "Back");

    for (const cardName of toGenerate) {
      setCalibrationProgress(Math.floor((current / toGenerate.length) * 100));
      await generateThemedCardArt(theme, cardName);
      current++;
    }

    setIsCalibrating(false);
    isPerformingRef.current = false;
  };

  const getLocalizedSpreadName = useCallback((spreadDef: { id: string; name: string; nameZh: string }): string => {
    return String(t(`spreads:spreads.${spreadDef.id}.name`, {
      defaultValue: i18n.language?.startsWith('en') ? spreadDef.name : spreadDef.nameZh,
    }));
  }, [t, i18n.language]);

  // 將任何內建預設提問（如「年度運勢」「凱爾特十字」或 4 個快捷主題）自動對齊為目前語系，
  // 避免切換語言或還原舊 session 後，英文畫面仍顯示「"年度運勢"」等中文標題
  const localizeKnownQuestion = useCallback((rawQuestion: string): string => {
    const trimmed = (rawQuestion || '').trim();
    if (!trimmed) return rawQuestion;

    const allLangs = ['zh-TW', 'zh-CN', 'en', 'ja', 'ko'];

    // 1. 比對所有牌陣的各語系名稱（含 Year Ahead / 年度運勢 / Yearly Forecast 等）
    for (const def of Object.values(SPREADS)) {
      const candidates = new Set<string>([def.nameZh, def.name]);
      for (const lng of allLangs) {
        const res = i18n.getResource(lng, 'spreads', `spreads.${def.id}.name`);
        if (typeof res === 'string' && res.trim()) candidates.add(res.trim());
      }
      if (candidates.has(trimmed)) {
        return getLocalizedSpreadName(def);
      }
    }

    // 2. 比對 4 個預設引導問題
    const intentKeys = ['intent_love_q', 'intent_career_q', 'intent_money_q', 'intent_self_q'] as const;
    for (const key of intentKeys) {
      for (const lng of allLangs) {
        const res = i18n.getResource(lng, 'ui', `main.${key}`);
        if (typeof res === 'string' && res.trim() === trimmed) {
          return String(t(`main.${key}`));
        }
      }
    }

    return rawQuestion;
  }, [i18n, t, getLocalizedSpreadName]);

  // 切換語言時，若目前問題為系統內建預設題目（如「年度運勢」），同步更新為目標語系
  useEffect(() => {
    setQuestion((prev) => {
      const next = localizeKnownQuestion(prev);
      return next !== prev ? next : prev;
    });
  }, [i18n.language, localizeKnownQuestion]);

  const handleStartShuffle = async (overrideSpreadId?: string) => {
    // 🔒 權限防護：必須註冊／登入帳號才能占卜
    if (!currentUser?.email) {
      setCurrentPage('main');
      setAppState(AppState.AUTH);
      return;
    }

    const activeSpreadId = overrideSpreadId || selectedSpreadId;
    if (overrideSpreadId && overrideSpreadId !== selectedSpreadId) {
      setSelectedSpreadId(overrideSpreadId);
    }

    // 獲取選擇的牌陣定義
    const spreadDef = Object.values(SPREADS).find(s => s.id === activeSpreadId);

    // 允許：1. 有問題 + 有牌陣 2. 有默認場景 + 有牌陣 (跳過問題檢查)
    if (!activeSpreadId || (!question.trim() && !spreadDef?.defaultScenario)) return;

    if (!spreadDef) return;

    // 🆕 如果是有默認場景的牌陣且問題為空，自動填入當前語系的牌陣名稱（避免英文模式寫入中文）
    if (!question.trim() && spreadDef.defaultScenario) {
      setQuestion(getLocalizedSpreadName(spreadDef));
    }

    // 取消任何先前仍在進行的解讀計時器或打字機佇列
    readingRunIdRef.current += 1;
    if (interpretTimerRef.current) {
      clearTimeout(interpretTimerRef.current);
      interpretTimerRef.current = null;
    }

    hasConsumedQuotaRef.current = false; // 重置額度扣除標記
    playSound('shuffle');
    setAppState(AppState.SHUFFLING);

    const cardCount = spreadDef.positions.length;
    // Fisher-Yates 無偏差洗牌演算法
    const shuffled = [...MAJOR_ARCANA];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const selected = shuffled.slice(0, cardCount).map((card, index) => ({
      card,
      isReversed: Math.random() > 0.7,
      position: spreadDef.positions[index].name,
      positionId: spreadDef.positions[index].key
    }));

    const theme = currentUser?.theme || AppTheme.BAROQUE;

    const updatedWithArt = await Promise.all(selected.map(async (s) => {
      // 不把牌面風格 URL 寫死進 s.aiImage，讓渲染層即時依當前切換的牌組動態取圖
      const cached = await getCachedArt(`${theme}_${s.card.nameZh}`);
      return {
        ...s,
        aiImage: cached || undefined
      };
    }));

    setSpread(updatedWithArt);
    setIsFlipped(new Array(cardCount).fill(false));

    // 洗牌動畫：預設 3 秒，使用者可點擊「跳過」立即進入翻牌階段
    if (shuffleTimerRef.current) clearTimeout(shuffleTimerRef.current);
    shuffleTimerRef.current = setTimeout(() => {
      setAppState(AppState.SPREADING);
      shuffleTimerRef.current = null;
    }, 3000);
  };

  // 🆕 跳過洗牌動畫，直接進入翻牌階段
  const handleSkipShuffle = () => {
    if (shuffleTimerRef.current) {
      clearTimeout(shuffleTimerRef.current);
      shuffleTimerRef.current = null;
    }
    setAppState(AppState.SPREADING);
  };

  // 選擇牌陣
  const handleSelectSpread = (spreadId: string) => {
    setSelectedSpreadId(spreadId);

    // 如果是預設場景牌陣 (如年度運勢、凱爾特十字)，自動填入當前語系的牌陣名稱（不寫死中文）
    const spreadDef = Object.values(SPREADS).find(s => s.id === spreadId);
    if (spreadDef?.defaultScenario) {
      setQuestion(getLocalizedSpreadName(spreadDef));
    } else {
      setQuestion(''); // 切換回一般牌陣時清空
    }

    setAppState(AppState.WELCOME);
  };

  const flipCard = (index: number) => {
    if (isFlipped[index]) return;
    playSound('flip');
    // 原生平台：翻牌瞬間觸發觸覺回饋（web 自動 no-op）
    if (animSettings.flipStyle === 'physical') {
      hapticFeedback('medium');
    } else {
      hapticFeedback('light');
    }
    const nextFlipped = [...isFlipped];
    nextFlipped[index] = true;
    setIsFlipped(nextFlipped);

    if (nextFlipped.every(v => v)) {
      if (interpretTimerRef.current) clearTimeout(interpretTimerRef.current);
      interpretTimerRef.current = setTimeout(() => {
        interpretTimerRef.current = null;
        void initiateInterpretation();
      }, 1500);
    }
  };

  // 一鍵翻開剩餘所有牌面（專供 10 張凱爾特十字／12 張年度運勢等大牌陣快速揭示）
  const flipAllCards = () => {
    if (isFlipped.every(Boolean)) return;
    playSound('flip');
    hapticFeedback('medium');
    setIsFlipped(new Array(spread.length).fill(true));
    if (interpretTimerRef.current) clearTimeout(interpretTimerRef.current);
    interpretTimerRef.current = setTimeout(() => {
      interpretTimerRef.current = null;
      void initiateInterpretation();
    }, 900);
  };

  const initiateInterpretation = async () => {
    // 遞增序號：立刻作廢任何殘留的舊串流／舊打字機迴圈，確保同時只有一條輸出管線寫入 messages
    const runId = ++readingRunIdRef.current;
    if (interpretTimerRef.current) {
      clearTimeout(interpretTimerRef.current);
      interpretTimerRef.current = null;
    }
    setAppState(AppState.INTERACTIVE);
    setIsTyping(true);
    hasRecordedRef.current = false;

    // 先加入一個空的 model message，用於串流更新
    setMessages([{ role: 'model', text: '' }]);

    setTimeout(() => {
      if (readingRunIdRef.current === runId) {
        interpretationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);

    try {
      let fullText = '';

      // 🆕 判斷解讀引擎：VIP 暢享全 AI ／ 點數餘額 > 0 扣 1 點走全 AI ／ 免費會員走神諭資料庫＋AI 總結
      let useFullAiEngine = Boolean(currentUser?.isVip);
      if (!useFullAiEngine && (currentUser?.creditsBalance || 0) > 0 && currentUser?.supabaseId) {
        const { data: deducted, error: deductErr } = await supabase.rpc('use_credits', {
          p_user_id: currentUser.supabaseId,
          p_credits: 1,
          p_usage_type: 'reading',
        });
        if (readingRunIdRef.current !== runId) return;
        if (!deductErr && deducted === true) {
          useFullAiEngine = true;
          const nextCredits = Math.max(0, (currentUser.creditsBalance || 1) - 1);
          const updatedUser: User = { ...currentUser, creditsBalance: nextCredits };
          setCurrentUser(updatedUser);
          sessionStorage.setItem('ethereal_user', JSON.stringify(updatedUser));
          toast.info(
            (i18n.language === 'zh-TW' || i18n.language === 'zh-CN')
              ? `🎯 已消耗 1 點啟動 AI 全程深度解讀（剩餘 ${nextCredits} 點）`
              : `🎯 1 AI credit used for full deep reading (${nextCredits} left)`
          );
        }
      }

      // 智慧捲動輔助（節流 320ms）：僅在使用者位於閱讀區底部附近時輕柔跟隨，避免畫面抖動
      let lastScrollTs = 0;
      const scrollIfNearBottom = (force = false) => {
        const now = Date.now();
        if (!force && now - lastScrollTs < 320) return;
        const distanceFromBottom =
          document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
        if (distanceFromBottom < 220) {
          lastScrollTs = now;
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'auto' });
        }
      };

      // 依字元種類計算自然打字停頓（逐字呈現＋標點呼吸感）
      const getCharDelay = (ch: string, backlog = 0): number => {
        const base = backlog > 300 ? 28 : 40;
        const jitter = (Math.random() - 0.5) * 10;
        if (ch === '\n') return Math.max(70, base + 120);
        if ('。！？.!?：:'.includes(ch)) return Math.max(75, base + 115);
        if ('，、,;；—…'.includes(ch)) return Math.max(50, base + 55);
        return Math.max(22, Math.round(base + jitter));
      };

      // 推進一個安全可視步長：
      // - 遇到 HTML 標籤 (<span ...> / </span>) 整段一次跨過，絕不顯示破掉的 <sp
      // - 遇到 Markdown 語法 (# / * / _) 一次跨過符號直到真實字元
      // - 英文等拉丁字母一次前進小段（最多 4 字元或至單字邊界），閱讀流暢且大幅減少重繪次數
      const advanceOneVisibleStep = (chars: string[], cursor: number): number => {
        let next = cursor;
        const len = chars.length;
        if (next >= len) return len;

        // 1. 跨過開頭的任何 HTML 標籤
        while (next < len && chars[next] === '<') {
          const closeIdx = chars.indexOf('>', next);
          if (closeIdx === -1) break;
          next = closeIdx + 1;
        }
        if (next >= len) return len;

        const cur = chars[next];
        // 2. 跨過 Markdown 標題與強調符號
        if (cur === '#' || cur === '*' || cur === '_') {
          while (next < len && (chars[next] === cur || chars[next] === ' ')) {
            next++;
          }
          if (next < len && chars[next] !== '\n') {
            next++;
          }
          return Math.min(next, len);
        }

        // 3. 英文／數字字元：一次推進 3~4 個字母（或到空白／標點為止），避免長英文解讀逐字母過度重繪
        if (/[A-Za-z0-9]/.test(cur)) {
          let stepped = 0;
          while (next < len && stepped < 4 && /[A-Za-z0-9'’-]/.test(chars[next])) {
            next++;
            stepped++;
          }
          if (next < len && chars[next] === ' ') {
            next++;
          }
          return Math.min(next, len);
        }

        // 4. 中日韓字元或標點：精準單字元推進
        return Math.min(next + 1, len);
      };

      if (useFullAiEngine) {
        // VIP / 點數用戶：使用 AI 全程深度串流解讀（搭配零閃爍逐字平滑打字機佇列）
        const localizedSpreadForAi = spread.map((s, idx) => {
          const posKey = s.positionId || mapPositionToKey(s.position, idx);
          return {
            ...s,
            position: String(t(`spreads:positions.${posKey}`, { defaultValue: s.position })),
            card: {
              ...s.card,
              nameZh: String(t(`cards:cards.${s.card.id}.name`, { defaultValue: i18n.language?.startsWith('en') ? s.card.name : s.card.nameZh })),
            },
          };
        });
        const effectiveQuestion = localizeKnownQuestion(question);
        const chat = createTarotSession(effectiveQuestion, localizedSpreadForAi, i18n.language);
        setAiChat(chat);

        setIsTypewriter(true);
        skipTypewriterRef.current = false;

        let targetText = '';
        let streamDone = false;
        let displayedCount = 0;

        // 啟動背景逐字打字佇列，將 SSE 串流收到的內容以自然節奏逐字顯示
        const drainPromise = (async () => {
          while (readingRunIdRef.current === runId && (!streamDone || displayedCount < Array.from(targetText).length)) {
            const targetChars = Array.from(targetText);
            if (skipTypewriterRef.current) {
              if (targetText && readingRunIdRef.current === runId) {
                displayedCount = targetChars.length;
                setMessages([{ role: 'model', text: targetText }]);
              }
              if (streamDone) break;
              await new Promise(resolve => setTimeout(resolve, 40));
              continue;
            }

            if (displayedCount < targetChars.length) {
              const nextIndex = advanceOneVisibleStep(targetChars, displayedCount);
              const lastChar = targetChars[nextIndex - 1] || '';
              displayedCount = nextIndex;
              if (readingRunIdRef.current !== runId) return;
              setMessages([{ role: 'model', text: targetChars.slice(0, displayedCount).join('') }]);
              if (lastChar === '\n' || displayedCount % 8 === 0) {
                scrollIfNearBottom();
              }
              const backlog = targetChars.length - displayedCount;
              await new Promise(resolve => setTimeout(resolve, getCharDelay(lastChar, backlog)));
            } else {
              await new Promise(resolve => setTimeout(resolve, 35));
            }
          }
          if (readingRunIdRef.current !== runId) return;
          if (targetText) {
            setMessages([{ role: 'model', text: targetText }]);
          }
          setIsTypewriter(false);
        })();

        try {
          await chat.sendMessageStream(
            { message: t('main.seeking_oracle') },
            (_chunk, accumulated) => {
              if (readingRunIdRef.current !== runId) return;
              fullText = accumulated;
              targetText = accumulated;
            }
          );
        } finally {
          streamDone = true;
        }

        await drainPromise;
        if (readingRunIdRef.current !== runId) return;
        scrollIfNearBottom(true);
      } else {
        // 免費用戶：使用神諭資料庫（預生成解讀）
        const spreadDef = selectedSpreadId ? Object.values(SPREADS).find(s => s.id === selectedSpreadId) : null;
        let scenarioKey = spreadDef?.defaultScenario || detectScenario(question); // 優先使用預設場景

        const cards = spread.map((s, idx) => ({
          cardId: s.card.id,
          cardName: s.card.nameZh,
          isReversed: s.isReversed,
          // 優先使用 positionId (對應 oraclePositions key)，若無則回退到中文映射
          positionKey: s.positionId || mapPositionToKey(s.position, idx),
        }));

        setMessages([{ role: 'model', text: t('main.seeking_oracle') }]);

        const oracleResult = await generateFreeReading(cards, scenarioKey, i18n.language);
        if (readingRunIdRef.current !== runId) return;

        // 🆕 混合模式優化：如果免費用戶有輸入特定問題，則調用 AI 生成針對性的總結
        // 排除預設問題 (如 "年度運勢" / "Yearly Forecast" 等)
        const isGenericQuestion = Boolean(
          spreadDef && (question === spreadDef.nameZh || question === spreadDef.name || question === getLocalizedSpreadName(spreadDef))
        );
        if (question.trim() && !isGenericQuestion) {
          const effectiveQuestion = localizeKnownQuestion(question);
          const aiSummary = await generateAISummary(
            effectiveQuestion,
            oracleResult.interpretations.map((interp, idx) => {
              const s = spread[idx];
              const posKey = s.positionId || mapPositionToKey(s.position, idx);
              return {
                cardName: String(t(`cards:cards.${s.card.id}.name`, { defaultValue: i18n.language?.startsWith('en') ? s.card.name : s.card.nameZh })),
                isReversed: s.isReversed,
                position: String(t(`spreads:positions.${posKey}`, { defaultValue: interp.position || s.position })),
                interpretation: interp.text,
              };
            }),
            i18n.language
          );
          if (readingRunIdRef.current !== runId) return;

          if (aiSummary) {
            oracleResult.summary = aiSummary;
          }
        }

        // 組合成完整解讀文字
        fullText = formatOracleReading(spread, oracleResult);

        // 🆕 自然逐字打字機效果（分塊零閃爍＋標點呼吸感＋支援一鍵跳過）
        const typewriterEffect = async (text: string) => {
          setIsTypewriter(true);
          skipTypewriterRef.current = false;

          const chars = Array.from(text);
          let cursor = 0;

          while (readingRunIdRef.current === runId && cursor < chars.length) {
            if (skipTypewriterRef.current) break;
            const nextCursor = advanceOneVisibleStep(chars, cursor);
            const lastChar = chars[nextCursor - 1] || '';
            cursor = nextCursor;
            setMessages([{ role: 'model', text: chars.slice(0, cursor).join('') }]);

            if (lastChar === '\n' || cursor % 8 === 0) {
              scrollIfNearBottom();
            }
            await new Promise(resolve => setTimeout(resolve, getCharDelay(lastChar)));
          }

          if (readingRunIdRef.current !== runId) return;
          // 確保最終顯示完整文字
          setMessages([{ role: 'model', text: text }]);
          setIsTypewriter(false);
        };

        await typewriterEffect(fullText);
        if (readingRunIdRef.current !== runId) return;
        scrollIfNearBottom(true);
      }

      // 自動儲存完整占卜記錄到本地 + 雲端 Supabase readings（同步驅動個人中心累計次數與占卜紀錄）
      if (!hasRecordedRef.current && fullText) {
        hasRecordedRef.current = true;
        const effectiveQuestion = localizeKnownQuestion(question);
        const cardsForRecord = spread.map(s => ({
          name: s.card.name,
          nameZh: s.card.nameZh,
          position: s.position,
          isReversed: s.isReversed
        }));
        // 本地保存完整解讀（上限 15,000 字），讓個人中心／歷史面板可直接完整重溫
        saveReading(effectiveQuestion, cardsForRecord, currentUser?.theme || AppTheme.BAROQUE, fullText.slice(0, 15000));

        // 📊 寫入後台流量分析占卜統計（牌陣熱度 + 每日占卜趨勢 + 問題類別）
        const recordedSpreadDef = selectedSpreadId
          ? Object.values(SPREADS).find(s => s.id === selectedSpreadId)
          : null;
        const analyticsSpreadType = selectedSpreadId || (
          spread.length === 1 ? 'single_card'
            : spread.length === 10 ? 'celtic_cross'
              : spread.length === 12 ? 'yearly'
                : 'three_card'
        );
        const analyticsCategory = recordedSpreadDef?.category || detectScenario(effectiveQuestion) || 'general';
        void logReading(currentUser?.supabaseId || null, analyticsSpreadType, analyticsCategory);

        // ☁️ 寫入 Supabase readings 雲端占卜紀錄，並確保累計占卜次數準確遞增
        if (currentUser?.supabaseId) {
          const cloudCards = spread.map((s, idx) => ({
            cardId: s.card.id,
            isReversed: s.isReversed,
            position: s.positionId || mapPositionToKey(s.position, idx),
          }));
          void saveCloudReading(
            currentUser.supabaseId,
            analyticsSpreadType,
            cloudCards,
            fullText,
            useFullAiEngine ? 'ai' : 'oracle',
            effectiveQuestion,
            analyticsCategory
          ).then((savedId) => {
            // 若雲端 readings 寫入失敗（或資料表尚未建立），改走 RPC 補記累計占卜次數
            if (!savedId && currentUser.supabaseId) {
              void supabase.rpc('increment_user_reading_usage', {
                p_user_id: currentUser.supabaseId,
                p_consume_free: false,
              });
            }
          });
        }
      }
    } catch (error) {
      skipTypewriterRef.current = true;
      console.error('Interpretation error:', error);
      setMessages([{ role: 'model', text: t('main.error_message') }]);
    } finally {
      if (readingRunIdRef.current === runId) {
        setIsTyping(false);
        setIsTypewriter(false);
        skipTypewriterRef.current = false;
      }
    }
  };

  // 🆕 格式化神諭解讀結果
  const formatOracleReading = (
    cards: (CardReading & { aiImage?: string })[],
    result: { interpretations: { position: string; text: string }[]; relationships: string[]; summary: string }
  ): string => {
    let text = `## ✨ ${t('main.oracle_reading_header')}\n\n`;

    // 每張牌的解讀
    cards.forEach((card, idx) => {
      const interp = result.interpretations[idx];
      const posKey = card.positionId || mapPositionToKey(card.position, idx);
      const localizedPos = String(t(`spreads:positions.${posKey}`, { defaultValue: interp?.position || card.position }));
      const cardName = String(t(`cards:cards.${card.card.id}.name`, { defaultValue: i18n.language?.startsWith('en') ? card.card.name : card.card.nameZh }));
      const reversedTag = card.isReversed ? ` (${t('share.reversed')})` : ` (${t('share.upright')})`;
      const posPrefix = i18n.language?.startsWith('en') ? `${localizedPos}: ` : `【${localizedPos}】`;
      text += `### ${posPrefix}${cardName}${reversedTag}\n\n`;
      text += (interp?.text || t('main.energy_flowing')) + '\n\n';
    });

    // 總結
    if (result.summary) {
      text += '---\n\n';
      text += `### 📿 ${t('main.oracle_summary')}\n\n`;
      text += result.summary + '\n';
    }

    // 🛡️ 最終淨化：移除所有多餘的轉義符號，將字面上的 "\\n" 轉為真正的換行
    return text.replace(/\\n/g, '\n');
  };

  const handleResetCeremony = () => {
    playSound('draw');
    // 清除解讀會話（結束占卜後不保留）
    sessionStorage.removeItem(SESSION_KEY);
    setAppState(currentUser ? AppState.WELCOME : AppState.AUTH);
    setShowDailyFirst(false); // 重啟儀式直接回到提問與選牌陣畫面（不退回今日指引首屏）
    setQuestion('');
    setSpread([]);
    setIsFlipped([]);
    setAiChat(null);
    setMessages([]);
    setSelectedSpreadId('three_card'); // 重置為預設牌陣(時間之流)
    setIsTypewriter(false); // 重置打字機狀態
    skipTypewriterRef.current = false;
    readingRunIdRef.current += 1; // 立即終止任何進行中的串流或打字機迴圈
    if (interpretTimerRef.current) {
      clearTimeout(interpretTimerRef.current);
      interpretTimerRef.current = null;
    }
    if (shuffleTimerRef.current) {
      clearTimeout(shuffleTimerRef.current);
      shuffleTimerRef.current = null;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (currentUser) syncLocalAssets(currentUser);
  };

  const buildFullShareText = () => {
    const cardNames = spread.map(s => {
      const localizedPos = t(`spreads:positions.${s.positionId}`, s.position);
      const localizedCard = t(`cards:cards.${s.card.id}.name`, s.card.nameZh);
      const localizedReversed = s.isReversed ? t('share.reversed') : t('share.upright');
      return `${localizedPos}: ${localizedCard}(${localizedReversed})`;
    }).join('\n');

    const fullInterpretation = messages.find(m => m.role === 'model')?.text || '';
    const cleanedInterpretation = fullInterpretation
      .replace(/^#+\s+/gm, '【')
      .replace(/\n#+\s+/g, '】\n\n【')
      .replace(/\*\*/g, '')
      .replace(/\*/g, '')
      .replace(/---/g, '─────────')
      .replace(/<span[^>]*>/g, '「')
      .replace(/<\/span>/g, '」')
      .replace(/<[^>]+>/g, '')
      .trim();

    return `${t('share.template_header')}\n\n${t('share.template_question', { question })}\n\n${t('share.template_cards')}\n${cardNames}\n\n${t('share.template_oracle')}\n${cleanedInterpretation}\n\n─────────\n${t('share.template_footer')}`;
  };

  // 等待分享圖卡內所有塔羅牌圖片載入完成（最長等 2.5 秒），避免截圖出現空白牌面
  const waitForNodeImages = async (container: HTMLElement) => {
    const imgs = Array.from(container.querySelectorAll('img'));
    await Promise.race([
      Promise.all(
        imgs.map((img) => {
          if (img.complete && img.naturalWidth > 0) return Promise.resolve();
          return new Promise<void>((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          });
        })
      ),
      new Promise<void>((resolve) => setTimeout(resolve, 2500)),
    ]);
  };

  // 📤 統一 PDF 神諭報告分享：生成高清多頁 A4 PDF（牌面圖卡＋完整解讀＋總結不截斷），透過原生面板或瀏覽器分享／下載
  const handleShare = async () => {
    if (isSharing) return;
    setIsSharing(true);
    hapticFeedback('light');
    setShowShareCard(true);

    // 等待隱藏報告 DOM 掛載與所有牌面圖片載入完成
    await new Promise(resolve => setTimeout(resolve, 250));
    const node = shareCardRef.current;
    const fullShareText = buildFullShareText();
    const shareTitle = t('share.template_header');
    const shortCaption = `${t('share.template_header')}\n${t('share.template_question', { question })}\n${t('share.template_footer').split('\n')[0]}`;

    if (!node) {
      setShowShareCard(false);
      setIsSharing(false);
      toast.error(t('main.generate_image_failed'));
      return;
    }

    try {
      await waitForNodeImages(node);
      await new Promise(resolve => setTimeout(resolve, 100));

      // 動態載入 PDF 生成引擎，輸出高清多頁 A4 PDF 報告
      const { generateOraclePdf } = await import('./services/pdfShareService');
      const pdfResult = await generateOraclePdf(node);

      // 📱 原生行動端（Android / iOS）：透過系統原生分享面板直接分享 .pdf 檔案
      if (isNativePlatform()) {
        const nativeRes = await shareNativePdf(pdfResult.base64, pdfResult.fileName, shareTitle, shortCaption);
        if (nativeRes.shared || nativeRes.cancelled) {
          return;
        }
        // 原生檔案分享異常時，退回原生文字分享面板
        const textFallback = await shareNativeText(shareTitle, fullShareText);
        if (textFallback.shared || textFallback.cancelled) {
          return;
        }
      }

      // 🌐 網頁端：優先使用 Web Share API 分享 .pdf 檔，桌機自動下載 .pdf
      const pdfFile = new File([pdfResult.blob], pdfResult.fileName, { type: 'application/pdf' });

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({
          files: [pdfFile],
          title: shareTitle,
          text: shortCaption,
        });
      } else {
        const blobUrl = URL.createObjectURL(pdfResult.blob);
        const link = document.createElement('a');
        link.download = pdfResult.fileName;
        link.href = blobUrl;
        link.click();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
        try {
          await navigator.clipboard.writeText(fullShareText);
        } catch { /* ignore clipboard permission error */ }
        toast.success(t('main.download_success'));
      }
    } catch (err: any) {
      const msg = String(err?.message || '').toLowerCase();
      if (err?.name === 'AbortError' || msg.includes('cancel') || msg.includes('abort')) {
        return;
      }
      console.error('Share PDF failed:', err);
      if (isNativePlatform()) {
        const fallback = await shareNativeText(shareTitle, fullShareText);
        if (fallback.shared || fallback.cancelled) return;
      }
      try {
        await navigator.clipboard.writeText(fullShareText);
        toast.error(t('main.generate_failed_copied'));
      } catch {
        toast.error(t('main.generate_image_failed'));
      }
    } finally {
      setShowShareCard(false);
      setIsSharing(false);
    }
  };

  // 📋 輔助功能：僅複製完整解讀文字
  const handleCopyReadingText = async () => {
    const fullShareText = buildFullShareText();
    try {
      await navigator.clipboard.writeText(fullShareText);
      toast.success(t('main.copied_to_clipboard'));
    } catch {
      toast.error(t('main.copy_failed'));
    }
  };

  if (isCalibrating) {
    return (
      <div className="min-h-screen mystic-gradient flex flex-col items-center justify-center p-10 text-center">
        <div className="w-32 h-32 border-4 border-[#d4af37]/20 border-t-[#d4af37] animate-spin rounded-full mb-8"></div>
        <h2 className="text-2xl font-cinzel text-[#d4af37] mb-2 tracking-widest font-black">
          {t('main.calibrating', { progress: calibrationProgress })}
        </h2>
        <p className="font-lora italic text-[#d4af37]/60">
          {t('main.calibrating_hint')}
        </p>
      </div>
    );
  }

  // 🔧 全站維護模式攔截（管理員仍可通行，一般用戶顯示維護頁）
  if (maintenanceState.active && !isCurrentUserAdmin) {
    return (
      <div className="min-h-screen mystic-gradient flex flex-col items-center justify-center p-8 text-center">
        <div className="max-w-md w-full bg-black/70 border border-[#d4af37]/40 rounded-2xl p-8 shadow-2xl backdrop-blur-md">
          <div className="text-5xl mb-4">🕯️</div>
          <h1 className="text-2xl font-cinzel font-black tracking-widest gold-text-shimmer mb-2">
            AETHERIS
          </h1>
          <p className="text-amber-300/90 text-sm tracking-widest uppercase mb-6">
            系統維護中 · Maintenance
          </p>
          <p className="text-gray-200 leading-relaxed mb-8 whitespace-pre-line">
            {maintenanceState.message}
          </p>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 rounded-xl bg-[#d4af37]/20 border border-[#d4af37]/50 text-[#f3e5ab] hover:bg-[#d4af37]/30 transition-all text-sm font-medium"
            >
              重新整理
            </button>
            <a
              href="/admin"
              className="text-xs text-gray-500 hover:text-amber-400 transition-colors"
            >
              管理員入口
            </a>
          </div>
        </div>
      </div>
    );
  }

  // ==================== 渲染 ====================
  const allFlipped = isFlipped.length > 0 && isFlipped.every(v => v);
  const cardsDrawn = spread.length > 0;
  const activeAnnouncement = announcements.find((a) => !dismissedAnnouncementIds.includes(a.id));

  return (
    <div className="min-h-screen flex flex-col items-center pt-16 pb-16 sm:py-20 px-4 relative">
      {/* 📢 後台公告橫幅（若管理員於維護模式預覽則顯示提醒） */}
      {(activeAnnouncement || (maintenanceState.active && isCurrentUserAdmin)) && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-[90] max-w-xl w-[calc(100%-8.5rem)] sm:w-[calc(100%-16rem)] pointer-events-auto"
          style={{ top: 'calc(1.25rem + env(safe-area-inset-top, 0px))' }}
        >
          {maintenanceState.active && isCurrentUserAdmin && (
            <div className="mb-1.5 px-3 py-1 rounded-full bg-yellow-500/20 border border-yellow-500/50 text-yellow-200 text-xs text-center backdrop-blur-md">
              🔧 維護模式已開啟（管理員預覽通行中）
            </div>
          )}
          {activeAnnouncement && (
            <div
              className={`flex items-center justify-between gap-3 px-4 py-2 rounded-full border shadow-lg backdrop-blur-md text-xs sm:text-sm ${
                activeAnnouncement.type === 'warning'
                  ? 'bg-red-950/85 border-red-500/50 text-red-200'
                  : activeAnnouncement.type === 'promo'
                    ? 'bg-amber-950/85 border-amber-400/60 text-amber-200'
                    : activeAnnouncement.type === 'system'
                      ? 'bg-purple-950/85 border-purple-400/50 text-purple-200'
                      : 'bg-black/80 border-[#d4af37]/40 text-[#f3e5ab]'
              }`}
            >
              <span className="truncate">
                <span className="mr-1.5">
                  {activeAnnouncement.type === 'warning' ? '⚠️' : activeAnnouncement.type === 'promo' ? '🎁' : activeAnnouncement.type === 'system' ? '🛠️' : '📢'}
                </span>
                {activeAnnouncement.content}
              </span>
              <button
                onClick={() => setDismissedAnnouncementIds((prev) => [...prev, activeAnnouncement.id])}
                className="shrink-0 text-white/60 hover:text-white px-1"
                aria-label="關閉公告"
              >
                ✕
              </button>
            </div>
          )}
        </div>
      )}
      {/* 分享圖卡（隱藏，用於生成圖片） */}
      {showShareCard && (
        <div className="fixed -left-[9999px] top-0 z-[-1]">
          <ShareCardPreview
            ref={shareCardRef}
            spread={spread.map(s => ({
              ...s,
              aiImage: getCardImageUrl(s.card.id) || s.aiImage || s.card.image,
            }))}
            question={localizeKnownQuestion(question)}
            interpretation={messages.find(m => m.role === 'model')?.text || ''}
            getCardImageUrl={getCardImageUrl}
          />
        </div>
      )}

      {/* 背景特效 */}
      <ThemeEffects theme={currentTheme} />

      {/* 漢堡設定選單（登入頁隱藏，避免未登入繞過） */}
      {!(currentPage === 'main' && (!currentUser || appState === AppState.AUTH)) && (
        <SettingsMenu
          activeDeckName={getLocalizedStyleName(currentStyle, i18n.language)}
          ownedDeckCount={ownedStyles.length}
          onOpenDeckSwitcher={() => setShowDeckSwitcher(true)}
          currentUserEmail={currentUser?.email || null}
        />
      )}

      {/* 右上角工具列：快速切換牌面 + 語言切換器（登入頁有專屬語言切換，此處自動隱藏） */}
      {!(currentPage === 'main' && (!currentUser || appState === AppState.AUTH)) && (
      <div
        className="fixed right-4 sm:right-6 z-[100] flex items-center gap-2"
        style={{ top: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}
      >
        {currentPage === 'main' && currentUser && appState !== AppState.AUTH && (
          <button
            type="button"
            onClick={() => setShowDeckSwitcher(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-black/65 border border-[#d4af37]/35 shadow-lg text-[#f3e5ab] text-sm hover:border-[#d4af37] hover:scale-105 active:scale-95 transition-all"
            title={t('settings.switch_deck', { defaultValue: '切換塔羅牌面' })}
            aria-label={t('settings.switch_deck', { defaultValue: '切換塔羅牌面' })}
          >
            <span>🎴</span>
            <span className="hidden sm:inline max-w-[110px] truncate text-xs font-cinzel tracking-wider">
              {getLocalizedStyleName(currentStyle, i18n.language)}
            </span>
            {ownedStyles.length > 1 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#d4af37]/25 text-[#f3e5ab] text-[10px] font-bold">
                {ownedStyles.length}
              </span>
            )}
          </button>
        )}
        <div className="relative">
          <button
            onClick={() => setShowLanguageMenu(!showLanguageMenu)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-black/60 border border-[#d4af37]/30 shadow-lg text-[#d4af37]/80 text-sm hover:scale-110 active:scale-95 transition-all"
            title={t('settings.language')}
            aria-label={t('settings.language')}
            aria-expanded={showLanguageMenu}
          >
            <span>{SUPPORTED_LANGUAGES.find(l => l.code === i18n.language)?.flag || '🌐'}</span>
            <span className="hidden sm:inline text-xs font-cinzel tracking-wider">{SUPPORTED_LANGUAGES.find(l => l.code === i18n.language)?.label}</span>
            <span className="text-[10px]">{showLanguageMenu ? '▲' : '▼'}</span>
          </button>
          {showLanguageMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowLanguageMenu(false)} />
              <div className="absolute right-0 mt-2 w-44 rounded-xl overflow-hidden bg-black/95 border border-[#d4af37]/30 shadow-2xl z-50 animate-fade-up">
                {SUPPORTED_LANGUAGES.map(opt => (
                  <button
                    key={opt.code}
                    onClick={() => { i18n.changeLanguage(opt.code); setShowLanguageMenu(false); }}
                    className={`w-full text-left px-4 py-2.5 text-sm transition-all flex items-center gap-2 ${i18n.language === opt.code ? 'text-amber-400 bg-[#d4af37]/10' : 'text-gray-300 hover:bg-white/5'}`}
                  >
                    <span>{opt.flag}</span>
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      )}

      {/* 🆕 升級 VIP 彈窗 */}
      {showUpgradeModal && (
        <UpgradeModal
          onClose={() => setShowUpgradeModal(false)}
          onUpgrade={() => {
            setShowUpgradeModal(false);
            setPreviousPage('main');
            setCurrentPage('pricing');
          }}
          remainingQuota={currentUser?.freeReadingsRemaining || 0}
        />
      )}

      {/* 🆕 頁面切換（搭配 Suspense 懶載入） */}
      <Suspense fallback={
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="w-10 h-10 border-2 border-[#d4af37]/30 border-t-[#d4af37] rounded-full animate-spin" />
        </div>
      }>
      {currentPage === 'profile' && (
        <UserProfilePage
          onClose={() => setCurrentPage('main')}
          onNavigate={(page) => {
            // 從個人中心進入的子頁面，設定 previousPage 為 'profile'
            setPreviousPage('profile');
            if (page === 'pricing') setCurrentPage('pricing');
            else if (page === 'cardStyles') setCurrentPage('cardStyles');
            else setCurrentPage('main');
          }}
        />
      )}

      {currentPage === 'cardStyles' && (
        <CardStyleShop
          onStyleChange={(styleKey) => {
            switchStyle(styleKey);
          }}
          onRequireLogin={() => {
            setCurrentPage('main');
            setAppState(AppState.AUTH);
          }}
          onClose={() => setCurrentPage(previousPage)}
        />
      )}

      {/* 🎴 全域「我的牌組快速切換器」 */}
      {showDeckSwitcher && (
        <CardStyleSelector
          currentStyle={currentStyleId}
          ownedStyles={ownedStyles}
          totalShopCount={allStyles.length}
          isSwitching={isSwitchingCardStyle}
          onSelect={(styleKey) => switchStyle(styleKey)}
          onOpenShop={() => {
            setShowDeckSwitcher(false);
            setPreviousPage('main');
            setCurrentPage('cardStyles');
          }}
          onClose={() => setShowDeckSwitcher(false)}
        />
      )}

      {currentPage === 'pricing' && (
        <PricingPage
          onClose={() => setCurrentPage(previousPage)}
        />
      )}

      {currentPage === 'library' && (
        <TarotLibrary
          onClose={() => setCurrentPage(previousPage)}
          onStartReading={() => {
            setCurrentPage('main');
            if (!currentUser) {
              setAppState(AppState.AUTH);
            } else {
              setShowDailyFirst(false);
            }
          }}
          getCardImageUrl={getCardImageUrl}
          getLocalizedCardName={(cardId, fallback) => String(t(`cards:cards.${cardId}.name`, { defaultValue: fallback }))}
          language={i18n.language}
        />
      )}
      </Suspense>

      {currentPage === 'main' && (!currentUser?.email || appState === AppState.AUTH) && (
        <AuthPage onAuthSuccess={handleSupabaseAuthSuccess} />
      )}

      {currentPage === 'main' && currentUser && appState === AppState.WELCOME && showDailyFirst && (
        /* 🎯 冥想式首屏：每日卡入口（手機首屏將 AETHERIS 標題置於頂部可視區，全畫面一屏呈現） */
        <div className="w-full mt-1 sm:mt-8 animate-fade-up">
          <header className="mb-4 sm:mb-8 md:mb-10 text-center">
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-cinzel font-black tracking-tighter gold-text-shimmer mb-1.5">AETHERIS</h1>
            <p className="text-[10px] font-cinzel tracking-[0.45em] md:tracking-[1em] text-[#d4af37]/70 uppercase">
              {t('app.subtitle')}
            </p>
          </header>
          <DailyCard
            cardBack={getBackImageUrl() || cardBackImage}
            getCardImageUrl={getCardImageUrl}
            onStartReading={() => setShowDailyFirst(false)}
          />
        </div>
      )}

      {currentPage === 'main' && currentUser && appState === AppState.WELCOME && !showDailyFirst && (
        <div className="max-w-4xl w-full mt-6 md:mt-20 animate-fade-up">
          <header className="mb-8 md:mb-20 text-center animate-float">
            <h1 className="text-5xl md:text-8xl font-cinzel font-black tracking-tighter gold-text-shimmer mb-2">AETHERIS</h1>
            <p className="text-[10px] md:text-[10px] font-cinzel tracking-[0.5em] md:tracking-[1.5em] text-[#d4af37]/80 uppercase">{t('app.subtitle')}</p>
          </header>

          <div className="divine-vessel p-12 md:p-20 shadow-2xl">
            {/* 牌陣選擇提示 */}
            <div className="mb-6">
              <button
                onClick={() => setAppState(AppState.SELECT_SPREAD)}
                className="w-full p-4 rounded-xl border-2 border-[#ffd700]/50 hover:border-[#ffd700] hover:bg-[#ffd700]/10 transition-all group"
              >
                <div className="flex flex-col items-center justify-center">
                  <p className="text-xs md:text-sm font-cinzel text-[#ffd700]/80 tracking-widest uppercase mb-1 group-hover:text-[#ffd700]">
                    {t('main.click_to_change_spread')}
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="text-[#ffd700]/60 text-sm">{t('main.current_spread')}</span>
                    <p className="text-lg md:text-2xl font-cinzel text-[#ffd700] font-black">
                      {selectedSpreadId
                        ? t(`spreads:spreads.${selectedSpreadId}.name`, Object.values(SPREADS).find(s => s.id === selectedSpreadId)?.nameZh)
                        : t('main.select_spread')}
                    </p>
                    <span className="text-[#ffd700] text-xl group-hover:translate-x-1 transition-transform">→</span>
                  </div>
                </div>
              </button>
            </div>

            <div className="mb-6 text-center">
              <h2 className="text-2xl md:text-4xl font-cinzel text-[#d4af37] tracking-[0.2em] md:tracking-[0.3em] font-black uppercase mb-2">
                {t('main.consult_oracle')}
              </h2>
              <p className="text-[#d4af37]/40 font-lora italic text-sm md:text-base">
                {t('main.consult_hint')}
              </p>
            </div>

            {/* 🎯 主題引導 chips（設計藍圖：避免空白輸入框的認知負擔） */}
            <div className="mb-4">
              <p className="text-[#d4af37]/50 font-cinzel text-xs tracking-widest uppercase mb-3 text-center">
                {t('main.intent_title')}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {[
                  { key: 'love', label: t('main.intent_love'), question: t('main.intent_love_q') },
                  { key: 'career', label: t('main.intent_career'), question: t('main.intent_career_q') },
                  { key: 'money', label: t('main.intent_money'), question: t('main.intent_money_q') },
                  { key: 'self', label: t('main.intent_self'), question: t('main.intent_self_q') },
                ].map((intent) => (
                  <button
                    key={intent.key}
                    onClick={() => {
                      setQuestion(intent.question);
                    }}
                    className={`px-5 py-2.5 rounded-full border transition-all text-sm md:text-base font-cinzel tracking-wider active:scale-95 cursor-pointer ${
                      question === intent.question
                        ? 'border-[#d4af37] bg-[#d4af37]/15 text-[#d4af37] shadow-[0_0_20px_rgba(212,175,55,0.2)]'
                        : 'border-[#d4af37]/30 text-[#d4af37]/60 hover:border-[#d4af37]/60 hover:text-[#d4af37] hover:bg-[#d4af37]/5'
                    }`}
                  >
                    {intent.label}
                  </button>
                ))}
              </div>
              <p className="text-[#d4af37]/30 font-lora italic text-xs text-center mt-2">
                {t('main.intent_hint')}
              </p>
            </div>

            <div className="border-2 border-[#d4af37]/40 rounded-xl p-1 mb-6 shadow-[0_0_30px_rgba(212,175,55,0.1)]">
              <div className="obsidian-mirror p-6 md:p-8 rounded-lg">
                <textarea
                  ref={questionInputRef}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={t('main.question_placeholder')}
                  className="w-full h-24 md:h-40 bg-transparent text-[#f3e5ab] placeholder-[#d4af37]/40 focus:outline-none font-lora italic text-base md:text-xl leading-relaxed custom-scrollbar resize-none"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => handleStartShuffle()}
                disabled={(!question.trim() && !Object.values(SPREADS).find(s => s.id === selectedSpreadId)?.defaultScenario) || !selectedSpreadId}
                className="flex-[2] py-3 md:py-5 rounded-full gold-button text-base md:text-xl font-black tracking-[0.2em] md:tracking-[0.5em] disabled:opacity-20 disabled:grayscale transition-all shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
              >
                {t('main.start_reading')}
              </button>
              <button
                onClick={() => setShowHistory(true)}
                className="flex-1 py-3 md:py-5 rounded-full border border-[#d4af37]/40 text-[#d4af37] font-cinzel text-xs tracking-widest uppercase hover:bg-[#d4af37]/10 transition-all"
              >
                {t('main.history')}
              </button>
            </div>

            {/* 🆕 免費額度顯示 */}
            {currentUser && (
              <div className="mt-6 text-center">
                {currentUser.isVip ? (
                  <p className="text-[#d4af37]/60 font-cinzel text-sm tracking-widest">
                    {t('main.vip_unlimited')}
                  </p>
                ) : (currentUser.creditsBalance || 0) > 0 ? (
                  <div
                    className="inline-flex items-center gap-3 px-5 py-2 rounded-full border border-[#d4af37]/40 bg-black/35 cursor-pointer hover:border-[#d4af37]/75 transition-all"
                    onClick={() => {
                      setPreviousPage('main');
                      setCurrentPage('pricing');
                    }}
                  >
                    <span className="text-[#d4af37]/80 font-cinzel text-sm tracking-wider">
                      🎯 {i18n.language === 'zh-TW' || i18n.language === 'zh-CN' ? 'AI 深度解讀點數' : 'AI Deep Reading Credits'}
                    </span>
                    <span className="font-cinzel font-black text-lg text-[#f3e5ab]">
                      {currentUser.creditsBalance}
                    </span>
                  </div>
                ) : (
                  <div
                    className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full border border-[#d4af37]/30 bg-black/30 cursor-pointer hover:border-[#d4af37]/70 transition-all"
                    onClick={() => setShowUpgradeModal(true)}
                  >
                    <span className="text-[#d4af37]/75 font-cinzel text-xs sm:text-sm tracking-wider">
                      ✨ {i18n.language === 'zh-TW' || i18n.language === 'zh-CN'
                        ? '免費神諭模式 · 升級解鎖 AI 全程深度解讀'
                        : 'Free Oracle Mode · Upgrade for Full AI Readings'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 凱爾特十字 VIP 推廣區塊 */}
          <div className="mt-12 divine-vessel p-8 md:p-12 relative overflow-hidden">
            {/* 背景裝飾（離線可用純 CSS 紋理） */}
            <div className="absolute inset-0 opacity-5 mystic-diamond-pattern"></div>

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">✦</span>
                  <div>
                    <h3 className="text-2xl font-cinzel font-black text-[#d4af37] tracking-widest">
                      {t('main.celtic_cross')}
                    </h3>
                    <p className="text-[10px] font-cinzel text-[#d4af37]/70 tracking-widest uppercase">Celtic Cross • 10 Cards</p>
                  </div>
                </div>
                <div className="px-4 py-2 bg-gradient-to-r from-yellow-600 to-yellow-500 rounded-full">
                  <span className="text-black font-cinzel text-xs font-black tracking-widest">👑 VIP</span>
                </div>
              </div>

              <p className="text-[#d4af37]/60 font-lora italic mb-6 leading-relaxed">
                {t('main.celtic_cross_desc')}
              </p>

              <div className="flex flex-wrap gap-2 mb-6">
                {[
                  t('main.celtic_core'),
                  t('main.celtic_obstacle'),
                  t('main.celtic_foundation'),
                  t('main.celtic_past'),
                  t('main.celtic_possibility'),
                  t('main.celtic_future'),
                  t('main.celtic_self'),
                  t('main.celtic_environment'),
                  t('main.celtic_hopes_fears'),
                  t('main.celtic_outcome')
                ].map((pos, i) => (
                  <span key={i} className="px-3 py-1 rounded-full bg-[#d4af37]/10 text-[#d4af37]/50 text-xs font-cinzel">
                    {pos}
                  </span>
                ))}
              </div>

              <button
                onClick={() => {
                  const hasPremium = Boolean(currentUser?.isVip || (currentUser?.creditsBalance || 0) > 0);
                  if (!hasPremium) {
                    toast.info(t('main.celtic_cross_unlock_hint'));
                    setShowUpgradeModal(true);
                    return;
                  }
                  // 若已輸入問題或目前已是凱爾特十字，點擊直接啟動 10 張牌陣洗牌抽牌
                  if (question.trim() || selectedSpreadId === 'celtic_cross') {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    void handleStartShuffle('celtic_cross');
                    return;
                  }
                  // 若尚未輸入問題：立即切換牌陣、自動捲動回頂部提問框並聚焦，附明確提示
                  setSelectedSpreadId('celtic_cross');
                  const isZh = i18n.language === 'zh-TW' || i18n.language === 'zh-CN';
                  toast.success(
                    isZh
                      ? '✦ 已切換為「凱爾特十字（10 張牌）」，請輸入問題，或直接點「領受天啟」立即抽牌！'
                      : '✦ Celtic Cross (10 cards) selected! Enter your question or tap "Receive the Oracle" to start.'
                  );
                  setTimeout(() => {
                    questionInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    questionInputRef.current?.focus();
                  }, 80);
                }}
                className={`w-full py-4 rounded-full font-cinzel font-black tracking-widest transition-all ${(currentUser?.isVip || (currentUser?.creditsBalance || 0) > 0)
                  ? 'bg-[#d4af37] text-black hover:brightness-110 shadow-[0_0_24px_rgba(212,175,55,0.3)]'
                  : 'border-2 border-yellow-500/50 text-yellow-500 hover:bg-yellow-500/10'
                  }`}
              >
                {(currentUser?.isVip || (currentUser?.creditsBalance || 0) > 0)
                  ? (selectedSpreadId === 'celtic_cross'
                    ? ((i18n.language === 'zh-TW' || i18n.language === 'zh-CN')
                      ? '✦ 已選擇凱爾特十字 · 立即開始抽 10 張牌'
                      : '✦ Celtic Cross Selected · Draw 10 Cards Now')
                    : t('main.use_celtic_cross'))
                  : t('main.unlock_vip_spread')}
              </button>
            </div>
          </div>
        </div>
      )}

      {currentPage === 'main' && appState === AppState.SELECT_SPREAD && currentUser && (
        <SpreadSelector
          isVip={Boolean(currentUser.isVip || (currentUser.creditsBalance || 0) > 0)}
          selectedSpreadId={selectedSpreadId}
          onSelectSpread={handleSelectSpread}
          onRequireUpgrade={() => {
            setShowUpgradeModal(true);
          }}
          onBack={() => setAppState(AppState.WELCOME)}
        />
      )}

      {showManager && currentUser && (
        <Suspense fallback={null}>
          <CardManager
            user={currentUser}
            onClose={() => setShowManager(false)}
            onAssetsChanged={refreshAssets}
          />
        </Suspense>
      )}

      {showHistory && (
        <Suspense fallback={null}>
          <HistoryPanel onClose={() => setShowHistory(false)} />
        </Suspense>
      )}

      {currentPage === 'main' && currentUser && appState === AppState.SHUFFLING && (
        <div className="py-32 flex flex-col items-center gap-8">
          {animSettings.shuffleStyle === 'ritual' ? (
            /* 🎬 儀式三幕洗牌：聚合 → 洗切 → 收束 */
            <RitualShuffle
              cardBackImage={getBackImageUrl() || cardBackImage}
              cardBackAlt={t('main.card_back_alt')}
              cardCount={Math.max(5, spread.length || 5)}
            />
          ) : (
            /* 經典抖動洗牌 */
            <div className="relative w-48 h-72">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="absolute inset-0 rounded-xl shadow-2xl overflow-hidden"
                  style={{
                    zIndex: 5 - i,
                    animation: `shuffleCard${i % 3} ${1.0 + i * 0.15}s ease-in-out infinite`,
                    animationDelay: `${i * 0.1}s`
                  }}
                >
                  <img
                    src={getBackImageUrl() || cardBackImage}
                    alt={t('main.card_back_alt')}
                    className="w-full h-full object-cover rounded-xl border-2 border-[#d4af37]/40"
                    style={{ filter: 'drop-shadow(0 0 10px rgba(212, 175, 55, 0.3))' }}
                  />
                </div>
              ))}
            </div>
          )}
          <div className="text-center">
            <p className="font-cinzel text-[#d4af37] text-2xl tracking-[0.5em] font-black animate-pulse mb-2">
              {t('main.weaving_destiny')}
            </p>
            <p className="text-[#d4af37]/40 font-lora italic text-sm">
              {t('main.weaving_hint')}
            </p>
            {/* 跳過洗牌動畫 */}
            <button
              onClick={handleSkipShuffle}
              className="mt-8 px-6 py-2.5 rounded-full border border-[#d4af37]/30 text-[#d4af37]/60 hover:text-[#d4af37] hover:bg-[#d4af37]/10 font-cinzel text-xs tracking-widest uppercase transition-all active:scale-95 cursor-pointer"
            >
              {t('main.skip_shuffle')}
            </button>
          </div>
        </div>
      )}

      {currentPage === 'main' && currentUser && (appState === AppState.SPREADING || appState === AppState.INTERACTIVE) && (
        <div className="w-full max-w-7xl flex flex-col items-center gap-4">

          {/* 手機非 Grid 模式：使用 MobileCardViewer */}
          {isMobile && displaySettings.mobileCardDisplayMode !== 'grid' ? (
            <MobileCardViewer
              spread={spread.map(s => ({
                ...s,
                aiImage: getCardImageUrl(s.card.id) || s.aiImage,
                position: t(`spreads:positions.${s.positionId}`, s.position),
                card: {
                  ...s.card,
                  nameZh: t(`cards:cards.${s.card.id}.name`, s.card.nameZh)
                }
              }))}
              isFlipped={isFlipped}
              onFlipCard={flipCard}
              cardBackImage={getBackImageUrl() || cardBackImage}
              mode={displaySettings.mobileCardDisplayMode}
              spreadType={selectedSpreadId || undefined}
              showCardNameLabel={displaySettings.showCardNameLabel}
            />
          ) : selectedSpreadId === 'celtic_cross' ? (
            /* 凱爾特十字特殊佈局 (桌面版或 Grid 模式) */
            <Suspense fallback={<div className="py-12 text-[#d4af37]/60 font-cinzel">Loading...</div>}>
              <CelticCrossLayout
                spread={spread.map(s => ({
                  ...s,
                  aiImage: getCardImageUrl(s.card.id) || s.aiImage,
                  position: t(`spreads:positions.${s.positionId}`, s.position),
                  card: {
                    ...s.card,
                    nameZh: t(`cards:cards.${s.card.id}.name`, s.card.nameZh)
                  }
                }))}
                isFlipped={isFlipped}
                onFlipCard={flipCard}
                onFlipAll={flipAllCards}
                cardBackImage={getBackImageUrl() || cardBackImage}
                showCardNameLabel={displaySettings.showCardNameLabel}
              />
            </Suspense>
          ) : selectedSpreadId === 'yearly' ? (
            /* 年度運勢特殊佈局 */
            <Suspense fallback={<div className="py-12 text-[#d4af37]/60 font-cinzel">Loading...</div>}>
              <YearlyLayout
                spread={spread.map(s => ({
                  ...s,
                  aiImage: getCardImageUrl(s.card.id) || s.aiImage,
                  position: t(`spreads:positions.${s.positionId}`, s.position),
                  card: {
                    ...s.card,
                    nameZh: t(`cards:cards.${s.card.id}.name`, s.card.nameZh)
                  }
                }))}
                isFlipped={isFlipped}
                onFlipCard={flipCard}
                onFlipAll={flipAllCards}
                cardBackImage={getBackImageUrl() || cardBackImage}
                showCardNameLabel={displaySettings.showCardNameLabel}
              />
            </Suspense>
          ) : (
            /* 預設格子佈局（單張牌／雙張牌強制置中，避免 1 張牌掉到 3 欄網格最左邊） */
            <div className={`grid gap-4 md:gap-10 w-full min-h-[300px] md:min-h-[400px] mb-2 pt-12 md:pt-0 justify-items-center ${
              spread.length === 1 ? 'grid-cols-1 max-w-sm mx-auto' :
                spread.length === 2 ? 'grid-cols-2 max-w-xl mx-auto' :
                  spread.length === 3 ? 'grid-cols-3' :
                    spread.length === 4 ? 'grid-cols-2 md:grid-cols-4' :
                      spread.length <= 5 ? 'grid-cols-3 md:grid-cols-5' :
                        spread.length <= 6 ? 'grid-cols-3 md:grid-cols-3' :
                          'grid-cols-3 md:grid-cols-4'
              }`}>
              {spread.map((s, idx) => (
                <div
                  key={`${idx}-${s.card.id}`}
                  className={`flex flex-col items-center ${animSettings.dealStyle === 'arc' ? 'deal-arc' : 'animate-deal-card'}`}
                  style={{
                    animationDelay: `${idx * 0.2}s`,
                    zIndex: 10,
                    // 弧線飛行：奇偶交錯來源方向與旋轉
                    ...(animSettings.dealStyle === 'arc' ? {
                      ['--arc-x' as string]: `${(idx % 2 === 0 ? -1 : 1) * (40 + (idx % 4) * 25)}px`,
                      ['--arc-rot' as string]: `${(idx % 2 === 0 ? -1 : 1) * (10 + (idx % 3) * 4)}deg`,
                    } : {}),
                  }}
                >
                  <p className="text-[#d4af37]/60 font-cinzel text-xs tracking-widest uppercase mb-4 text-center">
                    {t(`spreads:positions.${s.positionId}`, s.position)}
                  </p>
                  <TarotCard
                    card={{
                      ...s.card,
                      nameZh: t(`cards:cards.${s.card.id}.name`, s.card.nameZh),
                      image: getCardImageUrl(s.card.id) || s.aiImage || s.card.image
                    }}
                    isFlipped={isFlipped[idx]}
                    isReversed={s.isReversed}
                    onClick={() => flipCard(idx)}
                    size={spread.length === 1 ? 'lg' : (isMobile ? 'sm' : (spread.length > 5 ? 'sm' : 'lg'))}
                    customBack={getBackImageUrl() || cardBackImage}
                    showNameLabel={displaySettings.showCardNameLabel}
                  />
                  {!isFlipped[idx] && (
                    <p className="mt-4 text-[#d4af37]/40 font-lora italic text-xs animate-pulse">
                      {t('main.click_to_reveal')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {appState === AppState.INTERACTIVE && (
            <div ref={interpretationRef} className="w-full divine-vessel z-50 animate-fade-up">
              <div className="p-4 md:p-12 lg:p-24 relative">

                <div className="flex justify-end mb-6">
                  <button
                    onClick={handleResetCeremony}
                    className="px-4 py-2 rounded-full border border-[#d4af37]/40 text-[#d4af37]/70 hover:text-[#d4af37] hover:border-[#d4af37] hover:bg-[#d4af37]/10 font-cinzel text-xs tracking-widest uppercase flex items-center gap-2 group transition-all"
                  >
                    <span className="group-hover:-translate-x-1 transition-transform">←</span> {t('main.restart').replace('← ', '')}
                  </button>
                </div>

                <div className="mb-8 md:mb-12 text-center">
                  <div className="inline-block px-10 py-6 obsidian-mirror border-[#d4af37]/10">
                    <p className="text-[10px] font-cinzel tracking-[0.5em] text-[#d4af37]/40 uppercase mb-3">
                      {t('main.inquiry_seal')}
                    </p>
                    <h3 className="text-2xl md:text-3xl font-lora italic text-[#f3e5ab] leading-relaxed">
                      {i18n.language?.startsWith('en') ? `"${localizeKnownQuestion(question)}"` : `「 ${localizeKnownQuestion(question)} 」`}
                    </h3>
                  </div>
                </div>

                <div className="mb-8 md:mb-16 border-b border-[#d4af37]/20 pb-8 md:pb-12 text-center">
                  <h2 className="text-xl md:text-6xl font-cinzel text-[#d4af37] font-black tracking-[0.1em] md:tracking-[0.2em] gold-text-shimmer">
                    {t('main.oracle_title')}
                  </h2>
                </div>

                {/* 🎯 摘要先行：首牌卡名金句（設計藍圖：30 秒抓到核心） */}
                {spread.length > 0 && !isTypewriter && messages.length > 0 && (
                  <div className="mb-12 text-center animate-fade-up">
                    <div className="inline-block px-8 py-6 rounded-2xl bg-[#0a0505]/80 border border-[#d4af37]/30 shadow-[0_0_40px_rgba(212,175,55,0.1)] backdrop-blur-sm">
                      <p className="text-[10px] font-cinzel tracking-[0.4em] text-[#d4af37]/40 uppercase mb-3">
                        {t('main.oracle_summary')}
                      </p>
                      <div className="flex items-center justify-center gap-4">
                        {spread.slice(0, 3).map((s, i) => (
                          <div key={i} className="flex flex-col items-center gap-2">
                            <img
                              src={getCardImageUrl(s.card.id) || s.aiImage || s.card.image}
                              alt={t(`cards:cards.${s.card.id}.name`, s.card.nameZh)}
                              className="w-14 h-20 md:w-16 md:h-24 object-cover rounded-md border border-[#d4af37]/30 shadow-lg"
                            />
                            <span className="text-[#f3e5ab] font-cinzel text-[10px] md:text-xs tracking-wider">
                              {t(`cards:cards.${s.card.id}.name`, s.card.nameZh)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <p className="mt-4 text-[#d4af37]/50 font-lora italic text-sm">
                        {t('main.reading_begins_hint')}
                      </p>
                    </div>
                  </div>
                )}

                {/* 解讀區：自然流動（移除內嵌滾動，改由頁面滾動承接，閱讀更流暢） */}
                <div className="px-1 md:px-2">
                  <div className="space-y-16">
                    {messages.map((msg, idx) => {
                      // 主要解讀（第一個 model）與打字機階段一致，一律用 markdown 渲染
                      // （依使用者回饋：保持大小標題 + 分段跳行排版，不切換結構化卡片）
                      const isFirstModel = msg.role === 'model' && messages.filter(m => m.role === 'model').indexOf(msg) === 0;
                      // 追問對話：第一個 model 之後的 user/model 訊息用對話氣泡
                      const isFollowUp = !isFirstModel && msg.role === 'model';
                      const isFollowUpQuestion = msg.role === 'user' && messages.filter(m => m.role === 'user').indexOf(msg) > 0;
                      return (
                        <div key={idx}>
                          {msg.role === 'user' ? (
                            isFollowUpQuestion ? (
                              /* 追問問題：對話氣泡（靠右） */
                              <div className="flex justify-end">
                                <div className="max-w-[85%] md:max-w-[70%] px-5 py-3.5 rounded-2xl rounded-br-md bg-[#d4af37]/15 border border-[#d4af37]/30 text-[#f3e5ab] font-lora italic leading-relaxed">
                                  {msg.text}
                                </div>
                              </div>
                            ) : (
                              <div className="user-query-box">「 {msg.text} 」</div>
                            )
                          ) : isFollowUp ? (
                            /* 追問回應：對話氣泡（靠左） */
                            <div className="flex justify-start">
                              <div className="max-w-[92%] md:max-w-[75%] px-5 py-4 rounded-2xl rounded-bl-md bg-[#0a0505]/90 border border-[#d4af37]/20">
                                <OracleMarkdown text={msg.text} isTyping={false} className="prose-mystic text-sm md:text-base" />
                              </div>
                            </div>
                          ) : (
                            <OracleMarkdown
                              text={msg.text}
                              isTyping={isTypewriter}
                              className="prose-mystic min-h-[200px]"
                            />
                          )}
                        </div>
                      );
                    })}
                    {isTyping && (
                      <div className="flex items-center justify-center gap-4 text-[#d4af37]/50 font-cinzel italic text-xl animate-pulse">
                        <div className="w-2 h-2 bg-[#d4af37] rounded-full animate-bounce"></div>
                        {t('main.streaming')}
                        {isTypewriter && (
                          <button
                            onClick={() => { skipTypewriterRef.current = true; }}
                            className="ml-2 px-4 py-1.5 rounded-full border border-[#d4af37]/40 text-[#d4af37]/70 hover:text-[#d4af37] hover:bg-[#d4af37]/10 font-cinzel text-xs tracking-widest uppercase transition-all active:scale-95 cursor-pointer animate-none"
                          >
                            {t('main.skip_animation')}
                          </button>
                        )}
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>
                </div>

                {/* 分享按鈕區域（整合圖卡與完整解讀一體分享） */}
                <div className="mt-8 pt-8 border-t border-[#d4af37]/20 text-center">
                  <p className="text-[#d4af37]/60 font-cinzel text-sm tracking-widest uppercase mb-4">
                    {t('main.share')}
                  </p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      onClick={handleShare}
                      disabled={isSharing}
                      className="flex items-center gap-2.5 px-7 py-3.5 rounded-full gold-button text-black font-cinzel font-bold text-sm tracking-wider transition-all hover:scale-105 active:scale-95 disabled:opacity-60 shadow-lg shadow-amber-500/20"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                      </svg>
                      <span>
                        {isSharing
                          ? t('main.sharing_generating', { defaultValue: '正在生成神諭圖卡...' })
                          : t('main.share_combined', { defaultValue: '分享神諭圖卡與解讀' })}
                      </span>
                    </button>
                    <button
                      onClick={handleCopyReadingText}
                      disabled={isSharing}
                      className="flex items-center gap-2 px-5 py-3.5 rounded-full border border-[#d4af37]/30 hover:bg-[#d4af37]/10 transition-all active:scale-95 text-[#d4af37] font-cinzel text-sm"
                    >
                      <svg className="w-4 h-4 text-[#d4af37]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                      <span>{t('main.copy_full_text', { defaultValue: '複製文字' })}</span>
                    </button>
                  </div>
                </div>

                <div className="mt-16 pt-12 border-t border-[#d4af37]/20 flex flex-col gap-6">
                  <div className="text-center">
                    <button
                      onClick={handleResetCeremony}
                      className="inline-block py-3 md:py-5 px-6 md:px-14 rounded-full border border-[#d4af37]/30 text-[#d4af37]/80 font-cinzel text-xs md:text-lg tracking-[0.1em] md:tracking-[0.25em] uppercase hover:bg-[#d4af37]/10 hover:text-[#d4af37] transition-all active:scale-95 whitespace-nowrap"
                    >
                      {t('main.end_reading')}
                    </button>
                    <p className="mt-4 text-[#d4af37]/30 font-lora italic text-xs tracking-widest">
                      {t('main.end_reading_hint')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <footer className="mt-40 mb-10 opacity-10 text-[10px] font-cinzel tracking-[2em] uppercase text-[#d4af37] text-center ml-[2em]">
        † Sanctuary of Aetheris &bull; 2025 †
      </footer>
    </div>
  );
};

export default App;
