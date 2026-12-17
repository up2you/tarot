/**
 * Supabase 用戶認證服務 - 處理登入、註冊、密碼重設等
 */

import { supabase } from './supabaseClient';
import { isNativePlatform } from './mobileService';

/**
 * 依執行平台產生 Supabase OAuth / 信箱驗證回調網址
 * - 原生 App (Android / iOS)：使用 Deep Link `com.aetheris.tarot://auth/...`
 * - 網頁版：使用目前網域 `${window.location.origin}/auth/...`
 */
function getAuthRedirectUrl(path: '/auth/callback' | '/auth/reset-password' = '/auth/callback'): string {
    if (isNativePlatform()) {
        return `com.aetheris.tarot://${path.replace(/^\//, '')}`;
    }
    return `${window.location.origin}${path}`;
}

/**
 * 處理原生 App 透過 Deep Link 回跳攜帶的 Supabase 認證參數（同時支援 PKCE code 與 Hash token）
 */
export const handleNativeAuthCallbackUrl = async (rawUrl: string): Promise<boolean> => {
    try {
        if (!rawUrl || !rawUrl.startsWith('com.aetheris.tarot://auth')) {
            return false;
        }
        const parsed = new URL(rawUrl);
        const code = parsed.searchParams.get('code');
        if (code) {
            const { error } = await supabase.auth.exchangeCodeForSession(code);
            if (error) {
                console.error('[SupabaseAuthService] exchangeCodeForSession failed:', error);
                return false;
            }
            return true;
        }

        const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        if (accessToken && refreshToken) {
            const { error } = await supabase.auth.setSession({
                access_token: accessToken,
                refresh_token: refreshToken,
            });
            if (error) {
                console.error('[SupabaseAuthService] setSession from deep link failed:', error);
                return false;
            }
            return true;
        }
        return false;
    } catch (err) {
        console.error('[SupabaseAuthService] handleNativeAuthCallbackUrl error:', err);
        return false;
    }
};

// ============================================
// 類型定義
// ============================================

export interface AuthUser {
    id: string;
    email: string;
    email_confirmed_at?: string;
    created_at: string;
}

export interface SupabaseUserProfile {
    id?: string;
    user_id: string;
    email: string;
    display_name: string | null;
    avatar_url: string | null;
    is_vip?: boolean;
    vip_expires_at?: string | null;
    subscription_type: string;
    subscription_expires_at: string | null;
    credits_balance: number;
    free_readings_used?: number;
    active_card_style: string;
    total_readings_count?: number; // 累計占卜總次數
    is_active?: boolean;           // 帳號是否啟用（false 表示已停用封鎖）
    created_at: string;
}

export interface AuthResult {
    success: boolean;
    message: string;
    user?: AuthUser;
}

// ============================================
// 認證狀態
// ============================================

/**
 * 取得當前登入用戶
 */
export const getSupabaseUser = async (): Promise<AuthUser | null> => {
    try {
        const { data: { user }, error } = await supabase.auth.getUser();

        if (error || !user) {
            return null;
        }

        return {
            id: user.id,
            email: user.email || '',
            email_confirmed_at: user.email_confirmed_at,
            created_at: user.created_at,
        };
    } catch (err) {
        console.error('[SupabaseAuthService] getUser error:', err);
        return null;
    }
};

/**
 * 取得用戶 Profile（同時相容 id 與 user_id 欄位）
 */
export const getSupabaseUserProfile = async (userId: string): Promise<SupabaseUserProfile | null> => {
    try {
        const { data, error } = await supabase
            .from('user_profiles')
            .select('*')
            .or(`id.eq.${userId},user_id.eq.${userId}`)
            .maybeSingle();

        if (error) {
            return null;
        }

        return data as SupabaseUserProfile;
    } catch (err) {
        return null;
    }
};

/**
 * 確保已登入用戶在 user_profiles 必有資料列（修復 Google OAuth / Magic Link 登入漏建會員資料的問題）
 */
export const ensureSupabaseUserProfile = async (authUser: AuthUser): Promise<SupabaseUserProfile | null> => {
    const existing = await getSupabaseUserProfile(authUser.id);
    if (existing) {
        return existing;
    }

    await createSupabaseUserProfile(authUser.id, authUser.email);
    return await getSupabaseUserProfile(authUser.id);
};

/**
 * 監聽認證狀態變化
 */
export const onSupabaseAuthStateChange = (callback: (user: AuthUser | null) => void) => {
    return supabase.auth.onAuthStateChange(async (event, session) => {
        if (session?.user) {
            callback({
                id: session.user.id,
                email: session.user.email || '',
                email_confirmed_at: session.user.email_confirmed_at,
                created_at: session.user.created_at,
            });
        } else {
            callback(null);
        }
    });
};

// ============================================
// 註冊
// ============================================

/**
 * 使用 Email 註冊
 */
export const supabaseSignUp = async (
    email: string,
    password: string,
    displayName?: string
): Promise<AuthResult> => {
    try {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    display_name: displayName,
                },
                emailRedirectTo: getAuthRedirectUrl('/auth/callback'),
            },
        });

        if (error) {
            console.error('[SupabaseAuthService] signUp failed:', error);
            return { success: false, message: getErrorMessage(error.message) };
        }

        if (data.user) {
            // 創建 user_profile
            await createSupabaseUserProfile(data.user.id, email, displayName);

            return {
                success: true,
                message: '註冊成功！請查看您的信箱進行驗證。',
                user: {
                    id: data.user.id,
                    email: data.user.email || '',
                    created_at: data.user.created_at,
                },
            };
        }

        return { success: false, message: '註冊失敗' };
    } catch (err) {
        console.error('[SupabaseAuthService] signUp error:', err);
        return { success: false, message: '系統錯誤，請稍後再試' };
    }
};

/**
 * 創建用戶 Profile（同時寫入主鍵 id 與 user_id，避免主鍵 NOT NULL 約束或 RLS 失敗）
 */
async function createSupabaseUserProfile(userId: string, email: string, displayName?: string): Promise<void> {
    try {
        const { error } = await supabase.from('user_profiles').upsert(
            {
                id: userId,
                user_id: userId,
                email,
                display_name: displayName || email.split('@')[0],
                is_vip: false,
                subscription_type: 'free',
                credits_balance: 0,
                free_readings_used: 0,
                total_readings: 0,
                total_readings_count: 0, // 初始化累計占卜次數
                active_card_style: 'classic',
                is_active: true,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
            },
            { onConflict: 'id', ignoreDuplicates: true }
        );
        if (error) {
            console.warn('[SupabaseAuthService] createUserProfile warning:', error.message);
        }
    } catch (err) {
        console.error('[SupabaseAuthService] createUserProfile error:', err);
    }
}

// ============================================
// 登入
// ============================================

/**
 * 使用 Email 登入
 */
export const supabaseSignIn = async (
    email: string,
    password: string
): Promise<AuthResult> => {
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        if (error) {
            console.error('[SupabaseAuthService] signIn failed:', error);
            return { success: false, message: getErrorMessage(error.message) };
        }

        if (data.user) {
            return {
                success: true,
                message: '登入成功！',
                user: {
                    id: data.user.id,
                    email: data.user.email || '',
                    email_confirmed_at: data.user.email_confirmed_at,
                    created_at: data.user.created_at,
                },
            };
        }

        return { success: false, message: '登入失敗' };
    } catch (err) {
        console.error('[SupabaseAuthService] signIn error:', err);
        return { success: false, message: '系統錯誤，請稍後再試' };
    }
};

/**
 * 使用 Google 登入
 */
export const supabaseSignInWithGoogle = async (): Promise<void> => {
    try {
        const native = isNativePlatform();
        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: getAuthRedirectUrl('/auth/callback'),
                skipBrowserRedirect: native,
                queryParams: {
                    // 每次點 Google 登入都強制顯示 Google 帳號選擇器，方便切換不同帳號
                    prompt: 'select_account',
                },
            },
        });

        if (error) {
            console.error('[SupabaseAuthService] Google signIn failed:', error);
            return;
        }

        // 原生 App：使用系統 Chrome Custom Tabs / SFSafariViewController 開啟 OAuth，
        // 避免 Google 封鎖內嵌 WebView (403 disallowed_useragent)
        if (native && data?.url) {
            const { Browser } = await import('@capacitor/browser');
            await Browser.open({ url: data.url });
        }
    } catch (err) {
        console.error('[SupabaseAuthService] Google signIn error:', err);
    }
};

/**
 * 使用 Magic Link 登入（無密碼）
 */
export const supabaseSignInWithMagicLink = async (email: string): Promise<AuthResult> => {
    try {
        const { error } = await supabase.auth.signInWithOtp({
            email,
            options: {
                emailRedirectTo: getAuthRedirectUrl('/auth/callback'),
            },
        });

        if (error) {
            return { success: false, message: getErrorMessage(error.message) };
        }

        return {
            success: true,
            message: '魔法連結已發送！請查看您的信箱。',
        };
    } catch (err) {
        return { success: false, message: '發送失敗，請稍後再試' };
    }
};

// ============================================
// 登出
// ============================================

/**
 * 同步清除所有 Supabase 與 App 本機登入憑證（確保按完登出 1ms 內按 Ctrl+F5 也不會復活）
 */
function purgeAllLocalAuthStorage(): string | null {
    let accessToken: string | null = null;
    try {
        // 先撈出目前 access_token，供背景 keepalive 呼叫伺服器端撤銷
        const raw = localStorage.getItem('supabase.auth.token');
        if (raw) {
            const parsed = JSON.parse(raw);
            accessToken = parsed?.access_token || parsed?.currentSession?.access_token || null;
        }
    } catch {
        // ignore parse errors
    }

    try {
        sessionStorage.removeItem('ethereal_user');
        sessionStorage.removeItem('aetheris_reading_session_v1');
        localStorage.removeItem('aetheris_guest');
        localStorage.removeItem('supabase.auth.token');
        localStorage.removeItem('aetheris_active_card_style');

        // 清除所有可能的 Supabase 認證相關鍵值（含預設 sb-*-auth-token 與 PKCE verifier）
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && (/^supabase\.auth\./i.test(k) || /^sb-.*-auth-token/i.test(k))) {
                keysToRemove.push(k);
            }
        }
        for (const k of keysToRemove) {
            localStorage.removeItem(k);
        }
    } catch {
        // ignore storage errors
    }

    return accessToken;
}

/**
 * 登出（0ms 同步清除所有本機憑證 → 停止本地 session 自動續期 → keepalive 背景撤銷遠端 token）
 */
export const supabaseSignOut = async (): Promise<AuthResult> => {
    // 1. 立即同步清空本機所有 token 與快取（在畫面切換與任何網路等待之前就先清乾淨）
    const accessToken = purgeAllLocalAuthStorage();

    // 2. 通知 App 進入登出狀態，阻斷 beforeunload / pagehide 把舊解讀寫回 sessionStorage
    try {
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('aetheris-logout'));
        }
    } catch {
        // ignore
    }

    // 3. 立即執行本地登出（停止 GoTrue 記憶體內的 autoRefreshToken 計時器，避免回寫 localStorage）
    try {
        await supabase.auth.signOut({ scope: 'local' });
    } catch {
        // ignore
    }

    // 4. 雙重保險：再次同步清除，防止剛剛進行中的 refresh tick 回寫任何殘留 token
    purgeAllLocalAuthStorage();

    // 5. 使用 keepalive 在背景撤銷 Supabase 伺服器端 session（不阻塞頁面跳轉，頁面重整也不中斷）
    try {
        const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
        const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
        if (supabaseUrl && anonKey && accessToken) {
            void fetch(`${supabaseUrl}/auth/v1/logout?scope=global`, {
                method: 'POST',
                headers: {
                    'apikey': anonKey,
                    'Authorization': `Bearer ${accessToken}`,
                },
                keepalive: true,
            }).catch(() => {});
        }
    } catch {
        // ignore network errors
    }

    return { success: true, message: '已登出' };
};

// ============================================
// 密碼管理
// ============================================

/**
 * 發送密碼重設郵件
 */
export const supabaseSendPasswordReset = async (email: string): Promise<AuthResult> => {
    try {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: getAuthRedirectUrl('/auth/reset-password'),
        });

        if (error) {
            return { success: false, message: getErrorMessage(error.message) };
        }

        return {
            success: true,
            message: '密碼重設郵件已發送！請查看您的信箱。',
        };
    } catch (err) {
        return { success: false, message: '發送失敗，請稍後再試' };
    }
};

/**
 * 更新密碼
 */
export const supabaseUpdatePassword = async (newPassword: string): Promise<AuthResult> => {
    try {
        const { error } = await supabase.auth.updateUser({
            password: newPassword,
        });

        if (error) {
            return { success: false, message: getErrorMessage(error.message) };
        }

        return { success: true, message: '密碼已更新！' };
    } catch (err) {
        return { success: false, message: '更新失敗，請稍後再試' };
    }
};

// ============================================
// Profile 更新
// ============================================

/**
 * 更新用戶 Profile
 */
export const updateSupabaseUserProfile = async (
    userId: string,
    updates: Partial<SupabaseUserProfile>
): Promise<boolean> => {
    try {
        const { error } = await supabase
            .from('user_profiles')
            .update({
                ...updates,
                updated_at: new Date().toISOString(),
            })
            .or(`id.eq.${userId},user_id.eq.${userId}`);

        if (error) {
            console.error('[SupabaseAuthService] updateUserProfile failed:', error);
            return false;
        }

        return true;
    } catch (err) {
        console.error('[SupabaseAuthService] updateUserProfile error:', err);
        return false;
    }
};

// ============================================
// 輔助函數
// ============================================

function getErrorMessage(error: string): string {
    const errorMap: Record<string, string> = {
        'Invalid login credentials': '信箱或密碼錯誤',
        'Email not confirmed': '請先驗證您的信箱',
        'User already registered': '此信箱已註冊',
        'Password should be at least 6 characters': '密碼至少需要6個字元',
        'Invalid email': '信箱格式不正確',
        'Signup requires a valid password': '請輸入有效密碼',
    };

    return errorMap[error] || error;
}
