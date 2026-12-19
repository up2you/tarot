/**
 * 用戶個人中心頁面
 * 完整實作：
 * - 用戶資訊與可編輯暱稱（同步寫入 Supabase user_profiles）
 * - 真實累計占卜次數（雲端 + 本機自動對齊）、AI 點數、已擁有風格、使用中牌面
 * - 完整占卜紀錄（整合雲端 readings + 本機 historyService，點擊可展開閱讀完整神諭、複製與刪除）
 * - 已擁有牌面風格一鍵切換
 * - 隱私權政策、服務條款、帳號刪除（5 語系支援）
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../services/supabaseClient';
import {
    getSupabaseUser,
    getSupabaseUserProfile,
    supabaseSignOut,
    SupabaseUserProfile,
} from '../services/supabaseAuthService';
import {
    getStylesWithOwnership,
    getLocalizedStyleName,
    resolveStyleBackUrl,
    resolveStylePreviewUrl,
    setActiveStyle,
    StyleWithOwnership,
} from '../services/cardStyleService';
import {
    getUserReadings,
    getUserReadingsCount,
    deleteUserReading,
    Reading,
} from '../services/followUpService';
import {
    getReadings as getLocalReadings,
    deleteReading as deleteLocalReading,
} from '../services/historyService';
import { MAJOR_ARCANA, SPREADS } from '../constants';
import LegalModal, { LegalDocType } from './LegalModal';
import OracleMarkdown from './OracleMarkdown';

interface UserProfilePageProps {
    onClose?: () => void;
    onNavigate?: (page: string) => void;
}

interface UnifiedReadingCard {
    cardId?: number;
    name: string;
    nameZh: string;
    position: string;
    isReversed: boolean;
}

interface UnifiedReadingItem {
    id: string;
    source: 'cloud' | 'local';
    question: string;
    spreadType: string;
    createdAt: string;
    timestamp: number;
    interpretationType: 'ai' | 'oracle';
    interpretation: string;
    cards: UnifiedReadingCard[];
}

const UserProfilePage: React.FC<UserProfilePageProps> = ({ onClose, onNavigate }) => {
    const { t, i18n } = useTranslation(['ui', 'cards', 'spreads']);
    const [profile, setProfile] = useState<SupabaseUserProfile | null>(null);
    const [allStylesCount, setAllStylesCount] = useState<number>(1);
    const [ownedStyles, setOwnedStyles] = useState<StyleWithOwnership[]>([]);
    const [switchingKey, setSwitchingKey] = useState<string | null>(null);
    const [styleFeedback, setStyleFeedback] = useState<string | null>(null);
    const [readings, setReadings] = useState<UnifiedReadingItem[]>([]);
    const [cloudTotalCount, setCloudTotalCount] = useState<number>(0);
    const [selectedReading, setSelectedReading] = useState<UnifiedReadingItem | null>(null);
    const [copiedReadingId, setCopiedReadingId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'overview' | 'styles' | 'history'>('overview');

    // 暱稱編輯狀態
    const [isEditingName, setIsEditingName] = useState(false);
    const [nameDraft, setNameDraft] = useState('');
    const [isSavingName, setIsSavingName] = useState(false);
    const [nameFeedback, setNameFeedback] = useState<string | null>(null);

    // 法律文件與刪除帳號
    const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [isDeletingAccount, setIsDeletingAccount] = useState(false);
    const [deleteFeedback, setDeleteFeedback] = useState<string | null>(null);

    const isZhCN = i18n.language === 'zh-CN';
    const isChinese = i18n.language === 'zh-TW' || isZhCN;
    const isJa = i18n.language?.startsWith('ja');
    const isKo = i18n.language?.startsWith('ko');

    const L = useMemo(() => {
        if (isZhCN) {
            return {
                editName: '编辑昵称',
                save: '保存',
                cancel: '取消',
                nameSaved: '✓ 昵称已更新',
                nameSaveFailed: '更新失败，请稍后再试',
                refresh: '刷新',
                privacyTitle: '隐私权与账号安全',
                privacyBtn: '隐私权政策',
                termsBtn: '服务条款',
                deleteGuideBtn: '账号删除说明 ↗',
                deleteAccountBtn: '永久删除我的账号与资料',
                deleteConfirmText: '此操作无法复原！您的账号资料、占卜记录与已解锁风格将永久清除。确定要继续吗？',
                deleting: '删除中...',
                confirmDelete: '确认永久删除',
                deleteFallback: '目前无法自动完成删除，您也可来信 support@majorarcana.app，我们将在 48 小时内为您永久删除账号与资料。',
                systemError: '系统错误，请稍后再试或联系 support@majorarcana.app',
                cloudTag: '云端同步',
                localTag: '本机记录',
                viewDetail: '查看完整解读 →',
                copyFull: '复制完整解读',
                copied: '✓ 已复制',
                deleteRecord: '删除记录',
                deleteRecordConfirm: '确定要删除这笔占卜记录吗？',
                noInterpretation: '此笔记录未保存详细解读内容。',
                cardsDrawn: '抽出的牌阵',
                startFirstReading: '立即开始一次占卜',
                vipActive: '👑 VIP 会员',
            };
        }
        if (isChinese) {
            return {
                editName: '編輯暱稱',
                save: '儲存',
                cancel: '取消',
                nameSaved: '✓ 暱稱已更新',
                nameSaveFailed: '更新失敗，請稍後再試',
                refresh: '重新整理',
                privacyTitle: '隱私權與帳號安全',
                privacyBtn: '隱私權政策',
                termsBtn: '服務條款',
                deleteGuideBtn: '帳號刪除說明 ↗',
                deleteAccountBtn: '永久刪除我的帳號與資料',
                deleteConfirmText: '此操作無法復原！您的帳號資料、占卜紀錄與已解鎖風格將永久清除。確定要繼續嗎？',
                deleting: '刪除中...',
                confirmDelete: '確認永久刪除',
                deleteFallback: '目前無法自動完成刪除，您也可來信 support@majorarcana.app，我們將於 48 小時內為您永久刪除帳號與資料。',
                systemError: '系統錯誤，請稍後再試或聯繫 support@majorarcana.app',
                cloudTag: '雲端同步',
                localTag: '本機紀錄',
                viewDetail: '查看完整解讀 →',
                copyFull: '複製完整解讀',
                copied: '✓ 已複製',
                deleteRecord: '刪除紀錄',
                deleteRecordConfirm: '確定要刪除這筆占卜紀錄嗎？',
                noInterpretation: '此筆紀錄未保存詳細解讀內容。',
                cardsDrawn: '抽出的牌陣',
                startFirstReading: '立即開始一次占卜',
                vipActive: '👑 VIP 會員',
            };
        }
        if (isJa) {
            return {
                editName: 'ニックネームを編集',
                save: '保存',
                cancel: 'キャンセル',
                nameSaved: '✓ ニックネームを更新しました',
                nameSaveFailed: '更新に失敗しました。もう一度お試しください',
                refresh: '更新',
                privacyTitle: 'プライバシーとアカウント保護',
                privacyBtn: 'プライバシーポリシー',
                termsBtn: '利用規約',
                deleteGuideBtn: 'アカウント削除ガイド ↗',
                deleteAccountBtn: 'アカウントとデータを完全に削除',
                deleteConfirmText: 'この操作は取り消せません。プロフィール、占い履歴、購入済みスタイルが完全に削除されます。続行しますか？',
                deleting: '削除中...',
                confirmDelete: '完全に削除する',
                deleteFallback: '自動削除を完了できませんでした。support@majorarcana.app までご連絡いただければ48時間以内に削除いたします。',
                systemError: 'システムエラーが発生しました。support@majorarcana.app までご連絡ください。',
                cloudTag: 'クラウド同期',
                localTag: '端末履歴',
                viewDetail: '全文を見る →',
                copyFull: '全文をコピー',
                copied: '✓ コピー済み',
                deleteRecord: '履歴を削除',
                deleteRecordConfirm: 'この占い履歴を削除してもよろしいですか？',
                noInterpretation: 'この履歴には詳細な解釈テキストが保存されていません。',
                cardsDrawn: '引いたカード',
                startFirstReading: '今すぐ占いを始める',
                vipActive: '👑 VIP メンバー',
            };
        }
        if (isKo) {
            return {
                editName: '닉네임 수정',
                save: '저장',
                cancel: '취소',
                nameSaved: '✓ 닉네임이 변경되었습니다',
                nameSaveFailed: '저장에 실패했습니다. 잠시 후 다시 시도해 주세요',
                refresh: '새로고침',
                privacyTitle: '개인정보 및 계정 보안',
                privacyBtn: '개인정보처리방침',
                termsBtn: '이용약관',
                deleteGuideBtn: '계정 삭제 안내 ↗',
                deleteAccountBtn: '계정 및 데이터 영구 삭제',
                deleteConfirmText: '이 작업은 되돌릴 수 없습니다. 프로필, 점괘 기록, 보유한 스타일이 모두 영구 삭제됩니다. 계속하시겠습니까?',
                deleting: '삭제 중...',
                confirmDelete: '영구 삭제 확인',
                deleteFallback: '자동 삭제를 완료할 수 없습니다. support@majorarcana.app 으로 문의해 주시면 48시간 이내에 삭제해 드립니다.',
                systemError: '시스템 오류가 발생했습니다. support@majorarcana.app 으로 문의해 주세요.',
                cloudTag: '클라우드 동기화',
                localTag: '기기 기록',
                viewDetail: '전체 해석 보기 →',
                copyFull: '전체 해석 복사',
                copied: '✓ 복사됨',
                deleteRecord: '기록 삭제',
                deleteRecordConfirm: '이 점괘 기록을 삭제하시겠습니까?',
                noInterpretation: '이 기록에는 상세 해석 내용이 저장되어 있지 않습니다.',
                cardsDrawn: '뽑은 카드',
                startFirstReading: '지금 점 보기 시작',
                vipActive: '👑 VIP 멤버',
            };
        }
        return {
            editName: 'Edit Name',
            save: 'Save',
            cancel: 'Cancel',
            nameSaved: '✓ Display name updated',
            nameSaveFailed: 'Failed to update display name. Please try again.',
            refresh: 'Refresh',
            privacyTitle: 'Privacy & Account Security',
            privacyBtn: 'Privacy Policy',
            termsBtn: 'Terms of Service',
            deleteGuideBtn: 'Account Deletion Guide ↗',
            deleteAccountBtn: 'Delete My Account Permanently',
            deleteConfirmText: 'This action cannot be undone. All your profile data, reading history, and unlocked styles will be permanently deleted.',
            deleting: 'Deleting...',
            confirmDelete: 'Confirm Delete',
            deleteFallback: 'Unable to complete automatic deletion right now. Please email support@majorarcana.app and we will delete your account within 48 hours.',
            systemError: 'System error. Please try again later or email support@majorarcana.app.',
            cloudTag: 'Cloud Sync',
            localTag: 'Device',
            viewDetail: 'View Full Reading →',
            copyFull: 'Copy Full Reading',
            copied: '✓ Copied',
            deleteRecord: 'Delete',
            deleteRecordConfirm: 'Delete this reading from your history?',
            noInterpretation: 'Full reading text was not stored for this entry.',
            cardsDrawn: 'Drawn Cards',
            startFirstReading: 'Start a New Reading',
            vipActive: '👑 VIP Member',
        };
    }, [isChinese, isZhCN, isJa, isKo]);

    useEffect(() => {
        loadData();
    }, []);

    // 將雲端 readings 與本機 historyService 合併並去重（按時間倒序）
    const buildUnifiedReadings = (cloudList: Reading[]): UnifiedReadingItem[] => {
        const mappedCloud: UnifiedReadingItem[] = cloudList.map((r) => {
            const ts = new Date(r.created_at).getTime() || Date.now();
            const cards: UnifiedReadingCard[] = Array.isArray(r.cards)
                ? r.cards.map((c) => {
                      const arcana = MAJOR_ARCANA.find((m) => m.id === c.cardId);
                      return {
                          cardId: c.cardId,
                          name: arcana?.name || `Card #${c.cardId}`,
                          nameZh: arcana?.nameZh || arcana?.name || `Card #${c.cardId}`,
                          position: c.position || '',
                          isReversed: Boolean(c.isReversed),
                      };
                  })
                : [];
            return {
                id: r.id,
                source: 'cloud',
                question: r.question || '',
                spreadType: r.spread_type || 'three_card',
                createdAt: r.created_at,
                timestamp: ts,
                interpretationType: r.interpretation_type === 'ai' ? 'ai' : 'oracle',
                interpretation: r.interpretation || '',
                cards,
            };
        });

        const localRaw = getLocalReadings();
        const mappedLocal: UnifiedReadingItem[] = localRaw.map((lr) => {
            const inferredSpread =
                lr.cards.length === 1
                    ? 'single_card'
                    : lr.cards.length === 10
                        ? 'celtic_cross'
                        : lr.cards.length === 12
                            ? 'yearly'
                            : 'three_card';
            const cards: UnifiedReadingCard[] = lr.cards.map((c) => {
                const arcana = MAJOR_ARCANA.find((m) => m.name === c.name || m.nameZh === c.nameZh);
                return {
                    cardId: arcana?.id,
                    name: c.name,
                    nameZh: c.nameZh,
                    position: c.position,
                    isReversed: Boolean(c.isReversed),
                };
            });
            return {
                id: `local-${lr.id}`,
                source: 'local',
                question: lr.question || '',
                spreadType: inferredSpread,
                createdAt: new Date(lr.timestamp).toISOString(),
                timestamp: lr.timestamp,
                interpretationType: 'ai',
                interpretation: lr.interpretation || '',
                cards,
            };
        });

        // 若雲端與本機在 60 秒內有同題目＋同牌數記錄，保留雲端（附完整文字，若本機較完整則取較長）
        const merged: UnifiedReadingItem[] = [...mappedCloud];
        for (const loc of mappedLocal) {
            const duplicateIdx = merged.findIndex(
                (item) =>
                    Math.abs(item.timestamp - loc.timestamp) < 60_000 &&
                    item.cards.length === loc.cards.length &&
                    (item.question.trim() === loc.question.trim() || !item.question.trim())
            );
            if (duplicateIdx >= 0) {
                if (loc.interpretation.length > merged[duplicateIdx].interpretation.length) {
                    merged[duplicateIdx] = {
                        ...merged[duplicateIdx],
                        interpretation: loc.interpretation,
                    };
                }
            } else {
                merged.push(loc);
            }
        }

        return merged.sort((a, b) => b.timestamp - a.timestamp);
    };

    const loadData = async () => {
        setIsLoading(true);

        try {
            const user = await getSupabaseUser();
            if (!user) {
                setIsLoading(false);
                return;
            }

            let userProfile = await getSupabaseUserProfile(user.id);
            if (!userProfile) {
                userProfile = {
                    user_id: user.id,
                    email: user.email,
                    display_name: user.email.split('@')[0],
                    avatar_url: null,
                    subscription_type: 'free',
                    subscription_expires_at: null,
                    credits_balance: 0,
                    active_card_style: 'classic',
                    total_readings_count: 0,
                    created_at: user.created_at,
                };
            }
            setProfile(userProfile);
            setNameDraft(userProfile.display_name || user.email.split('@')[0]);

            // 並行讀取：已擁有牌組 + 雲端占卜紀錄 + 雲端總數
            const [stylesRes, cloudReadingsRes, cloudCountRes] = await Promise.allSettled([
                getStylesWithOwnership(user.id),
                getUserReadings(user.id, 50),
                getUserReadingsCount(user.id),
            ]);

            if (stylesRes.status === 'fulfilled') {
                setAllStylesCount(stylesRes.value.length);
                setOwnedStyles(stylesRes.value.filter((s) => s.is_owned));
            } else {
                setOwnedStyles([]);
            }

            const cloudList = cloudReadingsRes.status === 'fulfilled' ? cloudReadingsRes.value : [];
            const cloudCount = cloudCountRes.status === 'fulfilled' ? cloudCountRes.value : cloudList.length;
            setCloudTotalCount(cloudCount);
            setReadings(buildUnifiedReadings(cloudList));
        } catch (err) {
            console.error('[UserProfilePage] loadData error:', err);
        }

        setIsLoading(false);
    };

    const handleSaveDisplayName = async () => {
        const trimmed = nameDraft.trim();
        if (!trimmed || !profile?.user_id || isSavingName) return;
        setIsSavingName(true);
        setNameFeedback(null);
        try {
            const { error } = await supabase
                .from('user_profiles')
                .update({
                    display_name: trimmed,
                    updated_at: new Date().toISOString(),
                })
                .or(`id.eq.${profile.user_id},user_id.eq.${profile.user_id}`);

            if (error) {
                setNameFeedback(L.nameSaveFailed);
                return;
            }

            setProfile((prev) => (prev ? { ...prev, display_name: trimmed } : prev));
            setIsEditingName(false);
            setNameFeedback(L.nameSaved);
            // 同步更新 sessionStorage 快取
            try {
                const raw = sessionStorage.getItem('ethereal_user');
                if (raw) {
                    const parsed = JSON.parse(raw);
                    parsed.name = trimmed;
                    sessionStorage.setItem('ethereal_user', JSON.stringify(parsed));
                }
            } catch { /* ignore */ }
            setTimeout(() => setNameFeedback(null), 2800);
        } finally {
            setIsSavingName(false);
        }
    };

    const handleSwitchOwnedStyle = async (style: StyleWithOwnership) => {
        if (!profile?.user_id || switchingKey) return;
        if (profile.active_card_style === style.style_key) return;

        setSwitchingKey(style.style_key);
        setStyleFeedback(null);
        try {
            const ok = await setActiveStyle(profile.user_id, style.style_key);
            if (ok) {
                setProfile((prev) => (prev ? { ...prev, active_card_style: style.style_key } : prev));
                const name = getLocalizedStyleName(style, i18n.language);
                setStyleFeedback(
                    t('card_style_shop.switched_to', {
                        name,
                        defaultValue: isChinese ? `✓ 已切換至「${name}」牌組` : `✓ Switched to "${name}" deck`,
                    })
                );
                setTimeout(() => setStyleFeedback(null), 3000);
            }
        } finally {
            setSwitchingKey(null);
        }
    };

    const handleDeleteReadingItem = async (item: UnifiedReadingItem) => {
        if (!window.confirm(L.deleteRecordConfirm)) return;
        if (item.source === 'local') {
            const rawId = item.id.replace(/^local-/, '');
            deleteLocalReading(rawId);
        } else if (profile?.user_id) {
            await deleteUserReading(item.id, profile.user_id);
        }
        setReadings((prev) => prev.filter((r) => r.id !== item.id));
        if (selectedReading?.id === item.id) {
            setSelectedReading(null);
        }
    };

    const handleCopyReading = async (item: UnifiedReadingItem) => {
        const text = `${item.question}\n\n${item.interpretation}`;
        try {
            await navigator.clipboard.writeText(text);
            setCopiedReadingId(item.id);
            setTimeout(() => setCopiedReadingId(null), 2200);
        } catch { /* ignore */ }
    };

    const handleLogout = async () => {
        await supabaseSignOut();
        window.location.replace('/');
    };

    const handleDeleteAccount = async () => {
        setIsDeletingAccount(true);
        setDeleteFeedback(null);
        try {
            const { error } = await supabase.rpc('delete_my_account');
            if (error) {
                console.error('[UserProfilePage] delete_my_account error:', error);
                setDeleteFeedback(L.deleteFallback);
                setIsDeletingAccount(false);
                return;
            }
            await supabaseSignOut();
            window.location.replace('/');
        } catch (err) {
            console.error('[UserProfilePage] deleteAccount exception:', err);
            setDeleteFeedback(L.systemError);
            setIsDeletingAccount(false);
        }
    };

    const getLocalizedSpreadLabel = (spreadType: string): string => {
        const spreadDef = Object.values(SPREADS).find((s) => s.id === spreadType);
        if (spreadDef) {
            return String(
                t(`spreads:spreads.${spreadDef.id}.name`, {
                    defaultValue: isChinese ? spreadDef.nameZh : spreadDef.name,
                })
            );
        }
        return spreadType;
    };

    const getLocalizedCardLabel = (card: UnifiedReadingCard): string => {
        if (typeof card.cardId === 'number') {
            return String(
                t(`cards:cards.${card.cardId}.name`, {
                    defaultValue: isChinese ? card.nameZh : card.name,
                })
            );
        }
        return isChinese ? (card.nameZh || card.name) : (card.name || card.nameZh);
    };

    const getLocalizedPositionLabel = (pos: string): string => {
        if (!pos) return '';
        const translated = t(`spreads:positions.${pos}`, { defaultValue: '' });
        return translated ? String(translated) : pos;
    };

    if (!isLoading && !profile) {
        return (
            <div className="min-h-screen w-full bg-gray-900 flex items-center justify-center">
                <div className="text-center">
                    <p className="text-gray-400 mb-4">{t('profile_page.please_login')}</p>
                    <button
                        onClick={() => onNavigate?.('auth')}
                        className="px-6 py-2 bg-amber-500 text-black font-bold rounded-lg"
                    >
                        {t('profile_page.go_to_login')}
                    </button>
                </div>
            </div>
        );
    }

    const displayProfile = profile || {
        user_id: '',
        email: '...',
        display_name: '...',
        avatar_url: null,
        is_vip: false,
        vip_expires_at: null,
        subscription_type: 'free',
        subscription_expires_at: null,
        credits_balance: 0,
        active_card_style: 'classic',
        total_readings_count: 0,
        created_at: new Date().toISOString(),
    };

    // 計算真實累計占卜次數：取資料庫計數、雲端 readings 總數、合併後總筆數之最大值，確保永不卡 0
    const effectiveTotalReadings = Math.max(
        Number(displayProfile.total_readings_count || 0),
        cloudTotalCount,
        readings.length
    );

    // 判斷會員徽章（同時相容 subscription_type 與 is_vip，含過期檢查）
    const getSubscriptionBadge = (userProfile: typeof displayProfile) => {
        const expiryRaw = userProfile.subscription_expires_at || userProfile.vip_expires_at;
        const isExpired = expiryRaw ? new Date(expiryRaw).getTime() <= Date.now() : false;
        const subType = !isExpired ? userProfile.subscription_type : 'free';

        const badges: Record<string, { color: string; icon: string; text: string }> = {
            lifetime: { color: 'from-amber-500 to-yellow-400', icon: '👑', text: t('profile_page.badge_lifetime') },
            yearly: { color: 'from-purple-500 to-pink-500', icon: '🌟', text: t('profile_page.badge_yearly') },
            monthly: { color: 'from-blue-500 to-cyan-400', icon: '📅', text: t('profile_page.badge_monthly') },
            credits: { color: 'from-green-500 to-emerald-400', icon: '🎯', text: t('profile_page.badge_credits') },
            free: { color: 'from-gray-600 to-gray-500', icon: '🆓', text: t('profile_page.badge_free') },
        };

        if (subType && subType !== 'free' && badges[subType]) {
            return badges[subType];
        }
        if (userProfile.is_vip && !isExpired) {
            return { color: 'from-amber-500 to-yellow-400', icon: '👑', text: L.vipActive.replace('👑 ', '') };
        }
        if ((userProfile.credits_balance || 0) > 0) {
            return badges.credits;
        }
        return badges.free;
    };

    const badge = getSubscriptionBadge(displayProfile);
    const activeExpiry = displayProfile.subscription_expires_at || displayProfile.vip_expires_at;

    return (
        <div className="min-h-screen w-full bg-gradient-to-b from-gray-900 via-purple-900/20 to-gray-900 py-8 px-4 pt-20 sm:pt-10">
            <div className="max-w-4xl mx-auto">
                {/* 頂部操作列 */}
                <div className="mb-6 flex items-center justify-between gap-3">
                    {onClose ? (
                        <button
                            onClick={onClose}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:border-[#d4af37]/50 transition-all text-sm"
                        >
                            <span>{t('profile_page.back')}</span>
                        </button>
                    ) : <div />}
                    <button
                        type="button"
                        onClick={loadData}
                        disabled={isLoading}
                        className="px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-gray-300 hover:text-amber-300 hover:border-amber-400/40 text-xs transition-all disabled:opacity-50"
                    >
                        🔄 {L.refresh}
                    </button>
                </div>

                {/* 用戶頭像與基本資訊（支援即時編輯暱稱） */}
                <div className="bg-gray-800/90 rounded-2xl p-5 sm:p-6 mb-6 border border-gray-700">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                            {/* 頭像 */}
                            <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-full bg-gradient-to-br from-amber-500 to-purple-600 flex items-center justify-center text-2xl sm:text-3xl shadow-lg">
                                {displayProfile.avatar_url ? (
                                    <img src={displayProfile.avatar_url} alt="Avatar" className="w-full h-full rounded-full object-cover" />
                                ) : (
                                    displayProfile.display_name?.[0]?.toUpperCase() || '🔮'
                                )}
                            </div>

                            {/* 名稱＋Email＋會員徽章 */}
                            <div className="flex-1 min-w-0">
                                {isEditingName ? (
                                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                        <input
                                            type="text"
                                            value={nameDraft}
                                            onChange={(e) => setNameDraft(e.target.value)}
                                            maxLength={32}
                                            autoFocus
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') void handleSaveDisplayName();
                                                if (e.key === 'Escape') setIsEditingName(false);
                                            }}
                                            className="px-3 py-1.5 rounded-lg bg-gray-900 border border-amber-400/60 text-white text-sm sm:text-base focus:outline-none w-44 sm:w-56"
                                        />
                                        <button
                                            type="button"
                                            disabled={isSavingName || !nameDraft.trim()}
                                            onClick={handleSaveDisplayName}
                                            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold disabled:opacity-50"
                                        >
                                            {isSavingName ? '...' : L.save}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setIsEditingName(false);
                                                setNameDraft(displayProfile.display_name || '');
                                            }}
                                            className="px-3 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-200 text-xs"
                                        >
                                            {L.cancel}
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2 mb-1">
                                        <h1 className="text-xl sm:text-2xl font-bold text-white truncate">
                                            {displayProfile.display_name || t('profile_page.default_name')}
                                        </h1>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setNameDraft(displayProfile.display_name || '');
                                                setIsEditingName(true);
                                            }}
                                            title={L.editName}
                                            className="shrink-0 px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/15 text-gray-400 hover:text-amber-300 text-xs transition-colors"
                                        >
                                            ✏️
                                        </button>
                                    </div>
                                )}

                                {nameFeedback && (
                                    <p className="text-xs text-emerald-400 mb-1">{nameFeedback}</p>
                                )}

                                <p className="text-gray-400 text-xs sm:text-sm mb-2 truncate">{displayProfile.email}</p>

                                {badge && (
                                    <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r ${badge.color}`}>
                                        <span>{badge.icon}</span>
                                        <span className="text-xs sm:text-sm font-bold text-white">{badge.text}</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* 登出按鈕 */}
                        <button
                            onClick={handleLogout}
                            className="self-end sm:self-center shrink-0 px-4 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 hover:text-red-200 text-xs sm:text-sm transition-colors"
                        >
                            🚪 {t('profile_page.logout')}
                        </button>
                    </div>
                </div>

                {/* 標籤頁切換 */}
                <div className="flex flex-wrap gap-2 mb-6">
                    {(['overview', 'styles', 'history'] as const).map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`px-4 py-2 rounded-xl font-bold text-sm transition-all flex items-center gap-1.5 ${
                                activeTab === tab
                                    ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/20'
                                    : 'bg-gray-800 text-gray-400 hover:text-white border border-gray-700'
                            }`}
                        >
                            <span>
                                {tab === 'overview' && t('profile_page.tab_overview')}
                                {tab === 'styles' && t('profile_page.tab_styles')}
                                {tab === 'history' && t('profile_page.tab_history')}
                            </span>
                            {tab === 'history' && readings.length > 0 && (
                                <span className={`px-1.5 py-0.2 rounded-full text-[11px] ${activeTab === tab ? 'bg-black/20 text-black' : 'bg-white/10 text-gray-300'}`}>
                                    {readings.length}
                                </span>
                            )}
                            {tab === 'styles' && ownedStyles.length > 0 && (
                                <span className={`px-1.5 py-0.2 rounded-full text-[11px] ${activeTab === tab ? 'bg-black/20 text-black' : 'bg-white/10 text-gray-300'}`}>
                                    {ownedStyles.length}
                                </span>
                            )}
                        </button>
                    ))}
                </div>

                {/* 總覽標籤頁 */}
                {activeTab === 'overview' && (
                    <div className="space-y-6">
                        {/* 4 張可點擊的即時統計卡片 */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                            <button
                                type="button"
                                onClick={() => setActiveTab('history')}
                                className="bg-gray-800 rounded-xl p-4 border border-gray-700 hover:border-amber-500/50 text-left transition-all"
                            >
                                <p className="text-gray-400 text-xs sm:text-sm">{t('profile_page.total_readings')}</p>
                                <p className="text-2xl font-bold text-white mt-1">
                                    {effectiveTotalReadings} <span className="text-sm font-normal text-gray-400">{t('profile_page.readings_unit')}</span>
                                </p>
                            </button>

                            <button
                                type="button"
                                onClick={() => onNavigate?.('pricing')}
                                className="bg-gray-800 rounded-xl p-4 border border-gray-700 hover:border-amber-500/50 text-left transition-all"
                            >
                                <p className="text-gray-400 text-xs sm:text-sm">{t('profile_page.credits_balance')}</p>
                                <p className="text-2xl font-bold text-amber-400 mt-1">
                                    {displayProfile.credits_balance || 0} <span className="text-sm font-normal text-amber-300/70">{t('profile_page.credits_unit')}</span>
                                </p>
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab('styles')}
                                className="bg-gray-800 rounded-xl p-4 border border-gray-700 hover:border-purple-400/50 text-left transition-all"
                            >
                                <p className="text-gray-400 text-xs sm:text-sm">{t('profile_page.owned_styles')}</p>
                                <p className="text-2xl font-bold text-purple-400 mt-1">
                                    {ownedStyles.length} <span className="text-sm font-normal text-purple-300/70">{t('profile_page.styles_unit')}</span>
                                </p>
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab('styles')}
                                className="bg-gray-800 rounded-xl p-4 border border-gray-700 hover:border-amber-500/50 text-left transition-all"
                            >
                                <p className="text-gray-400 text-xs sm:text-sm">{t('profile_page.active_style')}</p>
                                <p className="text-base sm:text-lg font-bold text-amber-400 mt-1 truncate">
                                    {(() => {
                                        const matched = ownedStyles.find((s) => s.style_key === (displayProfile.active_card_style || 'classic'));
                                        return matched ? getLocalizedStyleName(matched, i18n.language) : (displayProfile.active_card_style || 'Classic');
                                    })()}
                                </p>
                            </button>
                        </div>

                        {/* 最近占卜預覽（若有紀錄，讓總覽頁直接看見最近 3 筆） */}
                        {readings.length > 0 && (
                            <div className="bg-gray-800/80 rounded-xl p-5 border border-gray-700">
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="text-base font-bold text-white">📜 {t('profile_page.recent_readings')}</h3>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('history')}
                                        className="text-xs text-amber-400 hover:underline"
                                    >
                                        {L.viewDetail}
                                    </button>
                                </div>
                                <div className="space-y-2">
                                    {readings.slice(0, 3).map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => setSelectedReading(item)}
                                            className="w-full text-left p-3 rounded-lg bg-gray-900/70 hover:bg-gray-900 border border-gray-700/70 hover:border-amber-500/40 transition-all flex items-center justify-between gap-3"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium text-white truncate">
                                                    {item.question || t('profile_page.no_question')}
                                                </p>
                                                <p className="text-xs text-gray-400 mt-0.5">
                                                    {getLocalizedSpreadLabel(item.spreadType)} · {new Date(item.timestamp).toLocaleString(i18n.language, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                </p>
                                            </div>
                                            <span className="shrink-0 text-xs text-amber-400">→</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* 快捷操作 */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <button
                                onClick={() => onNavigate?.('pricing')}
                                className="bg-gradient-to-r from-amber-500 to-yellow-400 text-black rounded-xl p-6 text-left hover:brightness-110 transition-all"
                            >
                                <div className="text-2xl mb-2">💎</div>
                                <h3 className="font-bold text-lg">{t('profile_page.upgrade_membership')}</h3>
                                <p className="text-black/70 text-sm">{t('profile_page.upgrade_desc')}</p>
                            </button>

                            <button
                                onClick={() => onNavigate?.('cardStyles')}
                                className="bg-gray-800 border border-gray-700 rounded-xl p-6 text-left hover:border-amber-500/50 transition-all"
                            >
                                <div className="text-2xl mb-2">🎴</div>
                                <h3 className="font-bold text-lg text-white">{t('profile_page.card_style_shop')}</h3>
                                <p className="text-gray-400 text-sm">{t('profile_page.shop_desc', { count: allStylesCount })}</p>
                            </button>
                        </div>

                        {/* 訂閱狀態詳情 */}
                        <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                            <h3 className="text-lg font-bold text-white mb-4">{t('profile_page.subscription_details')}</h3>
                            <div className="space-y-3 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-gray-400">{t('profile_page.membership_type')}</span>
                                    <span className="text-white font-medium">{badge?.text}</span>
                                </div>
                                {activeExpiry && (
                                    <div className="flex justify-between">
                                        <span className="text-gray-400">{t('profile_page.expires_at')}</span>
                                        <span className="text-white">
                                            {new Date(activeExpiry).toLocaleDateString(i18n.language)}
                                        </span>
                                    </div>
                                )}
                                <div className="flex justify-between">
                                    <span className="text-gray-400">{t('profile_page.credits_balance')}</span>
                                    <span className="text-amber-400 font-medium">{displayProfile.credits_balance || 0} {t('profile_page.credits_unit')}</span>
                                </div>
                            </div>
                        </div>

                        {/* 帳號安全與法律資訊（5 語系合規：隱私政策＋服務條款＋帳號刪除） */}
                        <div className="bg-gray-800/70 rounded-xl p-6 border border-gray-700 space-y-4">
                            <h3 className="text-lg font-bold text-white">🛡️ {L.privacyTitle}</h3>
                            <div className="flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    onClick={() => setLegalDoc('privacy')}
                                    className="px-4 py-2 rounded-lg bg-gray-700/80 text-gray-200 hover:bg-gray-700 text-sm transition-colors"
                                >
                                    {L.privacyBtn}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setLegalDoc('terms')}
                                    className="px-4 py-2 rounded-lg bg-gray-700/80 text-gray-200 hover:bg-gray-700 text-sm transition-colors"
                                >
                                    {L.termsBtn}
                                </button>
                                <a
                                    href="https://www.majorarcana.app/delete-account.html"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-4 py-2 rounded-lg bg-gray-700/80 text-amber-300 hover:bg-gray-700 text-sm transition-colors"
                                >
                                    {L.deleteGuideBtn}
                                </a>
                            </div>

                            <div className="pt-3 border-t border-gray-700/80">
                                {!showDeleteConfirm ? (
                                    <button
                                        type="button"
                                        onClick={() => { setShowDeleteConfirm(true); setDeleteFeedback(null); }}
                                        className="text-sm text-red-400/80 hover:text-red-400 underline underline-offset-2 transition-colors"
                                    >
                                        {L.deleteAccountBtn}
                                    </button>
                                ) : (
                                    <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/40 space-y-3">
                                        <p className="text-sm text-red-200">{L.deleteConfirmText}</p>
                                        {deleteFeedback && (
                                            <p className="text-xs text-amber-300">{deleteFeedback}</p>
                                        )}
                                        <div className="flex gap-3">
                                            <button
                                                type="button"
                                                disabled={isDeletingAccount}
                                                onClick={handleDeleteAccount}
                                                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-bold disabled:opacity-50"
                                            >
                                                {isDeletingAccount ? L.deleting : L.confirmDelete}
                                            </button>
                                            <button
                                                type="button"
                                                disabled={isDeletingAccount}
                                                onClick={() => { setShowDeleteConfirm(false); setDeleteFeedback(null); }}
                                                className="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-200 text-sm"
                                            >
                                                {L.cancel}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {legalDoc && (
                    <LegalModal
                        type={legalDoc}
                        onClose={() => setLegalDoc(null)}
                        onSwitchType={(next) => setLegalDoc(next)}
                    />
                )}

                {/* 牌面風格標籤頁 */}
                {activeTab === 'styles' && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-bold text-white">{t('profile_page.owned_card_styles')}</h3>
                            <button
                                onClick={() => onNavigate?.('cardStyles')}
                                className="text-amber-400 text-sm hover:underline"
                            >
                                {t('profile_page.explore_more')}
                            </button>
                        </div>

                        {styleFeedback && (
                            <div className="px-4 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-sm">
                                {styleFeedback}
                            </div>
                        )}

                        {ownedStyles.length > 0 ? (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                {ownedStyles.map((style) => {
                                    const isActive = (profile?.active_card_style || 'classic') === style.style_key;
                                    const isBusy = switchingKey === style.style_key;
                                    const displayName = getLocalizedStyleName(style, i18n.language);
                                    return (
                                        <div
                                            key={style.id}
                                            onClick={() => handleSwitchOwnedStyle(style)}
                                            className={`bg-gray-800 rounded-xl overflow-hidden border-2 transition-all cursor-pointer hover:scale-[1.02] ${
                                                isActive
                                                    ? 'border-amber-500 shadow-lg shadow-amber-500/15'
                                                    : 'border-gray-700 hover:border-amber-500/50'
                                            }`}
                                        >
                                            <div className="relative aspect-[3/4] bg-gray-700 overflow-hidden">
                                                <img
                                                    src={resolveStylePreviewUrl(style)}
                                                    alt={displayName}
                                                    className="w-full h-full object-cover"
                                                    loading="lazy"
                                                />
                                                <div className="absolute bottom-2 right-2 w-8 h-12 rounded overflow-hidden border border-amber-400/70 shadow">
                                                    <img
                                                        src={resolveStyleBackUrl(style.style_key)}
                                                        alt="back"
                                                        className="w-full h-full object-cover"
                                                        loading="lazy"
                                                    />
                                                </div>
                                                {isActive && (
                                                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-amber-500 text-black text-[11px] font-bold">
                                                        ✓ {t('profile_page.in_use')}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="p-3">
                                                <p className="text-white font-bold text-sm truncate">{displayName}</p>
                                                <button
                                                    type="button"
                                                    disabled={isActive || isBusy}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleSwitchOwnedStyle(style);
                                                    }}
                                                    className={`mt-2 w-full py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                                        isActive
                                                            ? 'bg-amber-500/20 text-amber-300 cursor-default'
                                                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                                    }`}
                                                >
                                                    {isActive
                                                        ? t('profile_page.in_use')
                                                        : isBusy
                                                            ? '...'
                                                            : t('card_style_shop.use_now')}
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="text-center py-12 text-gray-500">
                                <p className="mb-4">{t('profile_page.no_owned_styles')}</p>
                                <button
                                    onClick={() => onNavigate?.('cardStyles')}
                                    className="px-6 py-2 bg-amber-500 text-black font-bold rounded-lg"
                                >
                                    {t('profile_page.go_to_shop')}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* 占卜紀錄標籤頁（雲端＋本機雙向整合，可點擊展開完整神諭、複製、刪除） */}
                {activeTab === 'history' && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-bold text-white">
                                📜 {t('profile_page.recent_readings')} ({readings.length})
                            </h3>
                        </div>

                        {readings.length > 0 ? (
                            <div className="space-y-3">
                                {readings.map((reading) => (
                                    <div
                                        key={reading.id}
                                        onClick={() => setSelectedReading(reading)}
                                        className="bg-gray-800/90 hover:bg-gray-800 rounded-xl p-4 sm:p-5 border border-gray-700 hover:border-amber-500/50 transition-all cursor-pointer"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0 flex-1">
                                                <p className="text-white font-bold text-base leading-snug">
                                                    {reading.question || t('profile_page.no_question')}
                                                </p>
                                                <p className="text-gray-400 text-xs mt-1">
                                                    {getLocalizedSpreadLabel(reading.spreadType)} · {new Date(reading.timestamp).toLocaleString(i18n.language)}
                                                </p>
                                            </div>
                                            <div className="flex flex-col items-end gap-1 shrink-0">
                                                <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                                                    reading.interpretationType === 'ai'
                                                        ? 'bg-purple-500/20 text-purple-300 border border-purple-400/30'
                                                        : 'bg-gray-700 text-gray-300'
                                                }`}>
                                                    {reading.interpretationType === 'ai' ? t('profile_page.ai_reading') : t('profile_page.oracle_reading')}
                                                </span>
                                                <span className="text-[10px] text-gray-500">
                                                    {reading.source === 'cloud' ? `☁️ ${L.cloudTag}` : `📱 ${L.localTag}`}
                                                </span>
                                            </div>
                                        </div>

                                        {/* 抽出的牌卡標籤 */}
                                        {reading.cards.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 mt-3">
                                                {reading.cards.slice(0, 6).map((c, cIdx) => (
                                                    <span
                                                        key={cIdx}
                                                        className="px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-200 text-[11px]"
                                                    >
                                                        {c.position ? `${getLocalizedPositionLabel(c.position)} · ` : ''}
                                                        {getLocalizedCardLabel(c)}
                                                        {c.isReversed ? ` (${t('share.reversed')})` : ''}
                                                    </span>
                                                ))}
                                                {reading.cards.length > 6 && (
                                                    <span className="px-2 py-0.5 text-gray-400 text-[11px]">
                                                        +{reading.cards.length - 6}
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        <div className="mt-3 pt-2.5 border-t border-gray-700/70 flex items-center justify-between">
                                            <span className="text-xs text-amber-400 font-medium">{L.viewDetail}</span>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    void handleDeleteReadingItem(reading);
                                                }}
                                                className="text-xs text-gray-500 hover:text-red-400 transition-colors"
                                            >
                                                🗑️ {L.deleteRecord}
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-14 bg-gray-800/50 rounded-2xl border border-gray-700/70">
                                <div className="text-4xl mb-3">🔮</div>
                                <p className="text-gray-400 mb-5">{t('profile_page.no_history')}</p>
                                {onClose && (
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="px-6 py-2.5 rounded-full bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm transition-colors"
                                    >
                                        {L.startFirstReading}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* 占卜紀錄完整解讀 Modal */}
                {selectedReading && (
                    <div
                        className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[140] flex items-center justify-center p-4"
                        onClick={() => setSelectedReading(null)}
                    >
                        <div
                            className="bg-[#110c18] border border-[#d4af37]/40 rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Modal Header */}
                            <div className="p-5 border-b border-[#d4af37]/20 flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-xs font-cinzel text-[#d4af37]/70 uppercase tracking-wider">
                                        {getLocalizedSpreadLabel(selectedReading.spreadType)} · {new Date(selectedReading.timestamp).toLocaleString(i18n.language)}
                                    </p>
                                    <h3 className="text-lg sm:text-xl font-bold text-[#f3e5ab] mt-1">
                                        {selectedReading.question || t('profile_page.no_question')}
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedReading(null)}
                                    className="w-8 h-8 shrink-0 rounded-full bg-white/5 hover:bg-white/15 text-gray-300 flex items-center justify-center"
                                >
                                    ✕
                                </button>
                            </div>

                            {/* Modal Body */}
                            <div className="p-5 overflow-y-auto custom-scrollbar space-y-5 flex-1">
                                {selectedReading.cards.length > 0 && (
                                    <div>
                                        <p className="text-xs font-cinzel text-[#d4af37]/60 uppercase tracking-widest mb-2">
                                            {L.cardsDrawn}
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                            {selectedReading.cards.map((c, idx) => (
                                                <span
                                                    key={idx}
                                                    className="px-3 py-1 rounded-full bg-[#d4af37]/10 border border-[#d4af37]/30 text-[#f3e5ab] text-xs"
                                                >
                                                    {c.position ? `${getLocalizedPositionLabel(c.position)} · ` : ''}
                                                    {getLocalizedCardLabel(c)} ({c.isReversed ? t('share.reversed') : t('share.upright')})
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {selectedReading.interpretation ? (
                                    <OracleMarkdown
                                        text={selectedReading.interpretation}
                                        isTyping={false}
                                        className="prose-mystic text-sm sm:text-base"
                                    />
                                ) : (
                                    <p className="text-gray-400 text-sm italic">{L.noInterpretation}</p>
                                )}
                            </div>

                            {/* Modal Footer */}
                            <div className="p-4 border-t border-[#d4af37]/20 bg-black/40 flex items-center justify-between gap-3">
                                <button
                                    type="button"
                                    onClick={() => void handleDeleteReadingItem(selectedReading)}
                                    className="px-4 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 text-xs font-medium"
                                >
                                    🗑️ {L.deleteRecord}
                                </button>
                                {selectedReading.interpretation && (
                                    <button
                                        type="button"
                                        onClick={() => void handleCopyReading(selectedReading)}
                                        className="px-5 py-2 rounded-lg bg-[#d4af37] hover:brightness-110 text-black text-xs font-bold"
                                    >
                                        {copiedReadingId === selectedReading.id ? L.copied : `📋 ${L.copyFull}`}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default UserProfilePage;
