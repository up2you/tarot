/**
 * 22 張大阿爾卡納共用中繼資料（支援 5 語系：zh-TW / zh-CN / en / ja / ko）
 */

export type EncyclopediaLocale = 'zh-TW' | 'zh-CN' | 'en' | 'ja' | 'ko';

export type LocalizedStringMap = Record<EncyclopediaLocale, string>;

export interface DomainMeaning {
  upright: string;
  reversed: string;
}

export interface LocalizedCardEncyclopedia {
  subtitle: string;
  keywordsUpright: string[];
  keywordsReversed: string[];
  overview: string;
  symbolism: string;
  uprightMeaning: string;
  reversedMeaning: string;
  love: DomainMeaning;
  career: DomainMeaning;
  finance: DomainMeaning;
  advice: string;
  reflectionQuestion: string;
}

export interface MajorArcanaMeta {
  id: number;
  roman: string;
  elementKey: 'air' | 'fire' | 'water' | 'earth';
  elementIcon: string;
  element: LocalizedStringMap;
  astrology: LocalizedStringMap;
  archetype: LocalizedStringMap;
  yesNo: LocalizedStringMap;
}

const ELEMENTS: Record<'air' | 'fire' | 'water' | 'earth', { icon: string; labels: LocalizedStringMap }> = {
  air: {
    icon: '🌬️',
    labels: { 'zh-TW': '風元素', 'zh-CN': '风元素', en: 'Air', ja: '風のエレメント', ko: '공기 원소' },
  },
  fire: {
    icon: '🔥',
    labels: { 'zh-TW': '火元素', 'zh-CN': '火元素', en: 'Fire', ja: '火のエレメント', ko: '불 원소' },
  },
  water: {
    icon: '💧',
    labels: { 'zh-TW': '水元素', 'zh-CN': '水元素', en: 'Water', ja: '水のエレメント', ko: '물 원소' },
  },
  earth: {
    icon: '🌿',
    labels: { 'zh-TW': '土元素', 'zh-CN': '土元素', en: 'Earth', ja: '地のエレメント', ko: '흙 원소' },
  },
};

const mk = (
  id: number,
  roman: string,
  elementKey: 'air' | 'fire' | 'water' | 'earth',
  astrology: LocalizedStringMap,
  archetype: LocalizedStringMap,
  yesNo: LocalizedStringMap
): MajorArcanaMeta => ({
  id,
  roman,
  elementKey,
  elementIcon: ELEMENTS[elementKey].icon,
  element: ELEMENTS[elementKey].labels,
  astrology,
  archetype,
  yesNo,
});

export const MAJOR_ARCANA_META: Record<number, MajorArcanaMeta> = {
  0: mk(0, '0', 'air',
    { 'zh-TW': '天王星', 'zh-CN': '天王星', en: 'Uranus', ja: '天王星', ko: '천왕성' },
    { 'zh-TW': '純真啟程者', 'zh-CN': '纯真启程者', en: 'The Innocent Seeker', ja: '無垢なる旅立ち', ko: '순수한 탐험가' },
    { 'zh-TW': '正位：是（勇敢嘗試）｜逆位：暫緩（先評估風險）', 'zh-CN': '正位：是（勇敢尝试）｜逆位：暂缓（先评估风险）', en: 'Upright: Yes (Take the leap) | Reversed: Wait (Assess risks first)', ja: '正位置：はい（一歩踏み出して）｜逆位置：保留（リスク確認を）', ko: '정위치: 예 (과감히 도전) | 역위치: 보류 (리스크 점검 필요)' }
  ),
  1: mk(1, 'I', 'air',
    { 'zh-TW': '水星', 'zh-CN': '水星', en: 'Mercury', ja: '水星', ko: '수성' },
    { 'zh-TW': '顯化創造者', 'zh-CN': '显化创造者', en: 'The Manifestor', ja: '具現化の創造者', ko: '현실 창조자' },
    { 'zh-TW': '正位：是（你已具備實力）｜逆位：否（方向或誠意不足）', 'zh-CN': '正位：是（你已具备实力）｜逆位：否（方向或诚意不足）', en: 'Upright: Yes (You have the tools) | Reversed: No (Scattered or insincere)', ja: '正位置：はい（実力は十分）｜逆位置：いいえ（集中や誠意不足）', ko: '정위치: 예 (역량 충분) | 역위치: 아니오 (집중력·진정성 점검)' }
  ),
  2: mk(2, 'II', 'water',
    { 'zh-TW': '月亮', 'zh-CN': '月亮', en: 'Moon', ja: '月', ko: '달' },
    { 'zh-TW': '直覺守密者', 'zh-CN': '直觉守密者', en: 'The Keeper of Intuition', ja: '直感と秘儀の守護者', ko: '직관의 수호자' },
    { 'zh-TW': '正位：傾聽直覺（暫不表態）｜逆位：否（資訊尚不透明）', 'zh-CN': '正位：倾听直觉（暂不表态）｜逆位：否（信息尚不透明）', en: 'Upright: Trust intuition (Pause) | Reversed: No (Hidden facts)', ja: '正位置：直感を信じて静観｜逆位置：いいえ（隠れた事情あり）', ko: '정위치: 직관에 귀 기울일 때 (보류) | 역위치: 아니오 (불투명한 정보)' }
  ),
  3: mk(3, 'III', 'earth',
    { 'zh-TW': '金星', 'zh-CN': '金星', en: 'Venus', ja: '金星', ko: '금성' },
    { 'zh-TW': '豐盛滋養者', 'zh-CN': '丰盛滋养者', en: 'The Nurturer of Abundance', ja: '豊穣と慈愛の母性', ko: '풍요의 양육자' },
    { 'zh-TW': '正位：是（豐收與祝福）｜逆位：先照顧好自己再說', 'zh-CN': '正位：是（丰收与祝福）｜逆位：先照顾好自己再说', en: 'Upright: Yes (Abundant growth) | Reversed: Nurture yourself first', ja: '正位置：はい（実りと祝福）｜逆位置：まず自分を労わって', ko: '정위치: 예 (풍성한 결실) | 역위치: 자신부터 돌볼 때' }
  ),
  4: mk(4, 'IV', 'fire',
    { 'zh-TW': '牡羊座', 'zh-CN': '白羊座', en: 'Aries', ja: '牡羊座', ko: '양자리' },
    { 'zh-TW': '秩序建立者', 'zh-CN': '秩序建立者', en: 'The Sovereign Builder', ja: '秩序と基盤の統治者', ko: '질서의 통치자' },
    { 'zh-TW': '正位：是（按部就班可成）｜逆位：否（結構失衡或過於僵化）', 'zh-CN': '正位：是（按部就班可成）｜逆位：否（结构失衡或过于僵化）', en: 'Upright: Yes (With structure) | Reversed: No (Too rigid or unstable)', ja: '正位置：はい（計画通りに進めば成就）｜逆位置：いいえ（硬直や不安定）', ko: '정위치: 예 (체계적 실행 시 성취) | 역위치: 아니오 (경직 또는 불안정)' }
  ),
  5: mk(5, 'V', 'earth',
    { 'zh-TW': '金牛座', 'zh-CN': '金牛座', en: 'Taurus', ja: '牡牛座', ko: '황소자리' },
    { 'zh-TW': '傳承導師', 'zh-CN': '传承导师', en: 'The Spiritual Mentor', ja: '伝統と叡智の導師', ko: '지혜의 스승' },
    { 'zh-TW': '正位：是（遵循正道與專業建議）｜逆位：重新思考是否適合自己', 'zh-CN': '正位：是（遵循正道与专业建议）｜逆位：重新思考是否适合自己', en: 'Upright: Yes (Follow proven wisdom) | Reversed: Question the norm', ja: '正位置：はい（王道と助言を尊重）｜逆位置：常識を見直す時', ko: '정위치: 예 (정도와 조언을 따를 것) | 역위치: 기존 틀을 재검토할 때' }
  ),
  6: mk(6, 'VI', 'air',
    { 'zh-TW': '雙子座', 'zh-CN': '双子座', en: 'Gemini', ja: '双子座', ko: '쌍둥이자리' },
    { 'zh-TW': '靈魂抉擇者', 'zh-CN': '灵魂抉择者', en: 'The Heart’s Choice', ja: '調和と心の選択', ko: '마음의 선택자' },
    { 'zh-TW': '正位：是（追隨真心）｜逆位：先釐清內在矛盾', 'zh-CN': '正位：是（追随真心）｜逆位：先厘清内在矛盾', en: 'Upright: Yes (Follow your heart) | Reversed: Resolve inner conflict first', ja: '正位置：はい（本心に従って）｜逆位置：迷いやズレを整えてから', ko: '정위치: 예 (진심을 따르세요) | 역위치: 내면의 갈등 정리 우선' }
  ),
  7: mk(7, 'VII', 'water',
    { 'zh-TW': '巨蟹座', 'zh-CN': '巨蟹座', en: 'Cancer', ja: '蟹座', ko: '게자리' },
    { 'zh-TW': '意志征服者', 'zh-CN': '意志征服者', en: 'The Driven Victor', ja: '意志と勝利の開拓者', ko: '의지의 승리자' },
    { 'zh-TW': '正位：是（全力衝刺必勝）｜逆位：否（先校準方向再加速）', 'zh-CN': '正位：是（全力冲刺必胜）｜逆位：否（先校准方向再加速）', en: 'Upright: Yes (Full speed ahead) | Reversed: No (Regain direction first)', ja: '正位置：はい（迷わず前進で勝利）｜逆位置：いいえ（軌道修正を優先）', ko: '정위치: 예 (전력 질주 시 승리) | 역위치: 아니오 (방향 재정비 필요)' }
  ),
  8: mk(8, 'VIII', 'fire',
    { 'zh-TW': '獅子座', 'zh-CN': '狮子座', en: 'Leo', ja: '獅子座', ko: '사자자리' },
    { 'zh-TW': '柔克剛之心', 'zh-CN': '柔克刚之心', en: 'Gentle Courage', ja: '優しさと不屈の勇気', ko: '부드러운 용기' },
    { 'zh-TW': '正位：是（以柔克剛、耐心必成）｜逆位：先找回自信與情緒安定', 'zh-CN': '正位：是（以柔克刚、耐心必成）｜逆位：先找回自信与情绪安定', en: 'Upright: Yes (Patience prevails) | Reversed: Rebuild inner confidence first', ja: '正位置：はい（忍耐と優しさで成就）｜逆位置：自信と心の回復が先', ko: '정위치: 예 (인내와 온화함으로 성취) | 역위치: 자신감과 평정심 회복 우선' }
  ),
  9: mk(9, 'IX', 'earth',
    { 'zh-TW': '處女座', 'zh-CN': '处女座', en: 'Virgo', ja: '乙女座', ko: '처녀자리' },
    { 'zh-TW': '提燈智者', 'zh-CN': '提灯智者', en: 'The Wise Seeker', ja: '灯火を掲げる賢者', ko: '등불을 든 현자' },
    { 'zh-TW': '正位：暫緩（需要獨處沉澱再決定）｜逆位：別再過度封閉自己', 'zh-CN': '正位：暂缓（需要独处沉淀再决定）｜逆位：别再过度封闭自己', en: 'Upright: Pause and reflect | Reversed: Step back into connection', ja: '正位置：保留（静かに内省してから）｜逆位置：孤立しすぎないこと', ko: '정위치: 보류 (고독한 성찰 필요) | 역위치: 과도한 고립에서 나올 때' }
  ),
  10: mk(10, 'X', 'fire',
    { 'zh-TW': '木星', 'zh-CN': '木星', en: 'Jupiter', ja: '木星', ko: '목성' },
    { 'zh-TW': '命運轉輪', 'zh-CN': '命运转轮', en: 'The Turning Cycle', ja: '運命の転換点', ko: '운명의 전환점' },
    { 'zh-TW': '正位：是（時來運轉、順勢把握）｜逆位：暫時遇阻（耐心等待下波週期）', 'zh-CN': '正位：是（时来运转、顺势把握）｜逆位：暂时遇阻（耐心等待下波周期）', en: 'Upright: Yes (Favorable turn) | Reversed: Temporary delay (Wait out the dip)', ja: '正位置：はい（追い風の転機）｜逆位置：一時的な停滞（次の波を待って）', ko: '정위치: 예 (호운의 전환기) | 역위치: 일시적 지연 (다음 흐름 대기)' }
  ),
  11: mk(11, 'XI', 'air',
    { 'zh-TW': '天秤座', 'zh-CN': '天秤座', en: 'Libra', ja: '天秤座', ko: '천칭자리' },
    { 'zh-TW': '真理衡平者', 'zh-CN': '真理衡平者', en: 'The Arbiter of Truth', ja: '真実と均衡の裁定者', ko: '진실과 균형의 심판자' },
    { 'zh-TW': '正位：視事實與誠信而定（公道終將站在你這邊）｜逆位：否（失衡或不公）', 'zh-CN': '正位：视事实与诚信而定（公道终将站在你这边）｜逆位：否（失衡或不公）', en: 'Upright: Fair outcome (Yes if earned) | Reversed: No (Imbalance or bias)', ja: '正位置：誠実さに応じ公正な結果｜逆位置：いいえ（偏りや不均衡あり）', ko: '정위치: 공정한 결과 (정직하면 예) | 역위치: 아니오 (불균형·편향 주의)' }
  ),
  12: mk(12, 'XII', 'water',
    { 'zh-TW': '海王星', 'zh-CN': '海王星', en: 'Neptune', ja: '海王星', ko: '해왕성' },
    { 'zh-TW': '逆視覺悟者', 'zh-CN': '逆视觉悟者', en: 'The Perspective Shifter', ja: '視点転換の覚者', ko: '관점 전환의 깨달음' },
    { 'zh-TW': '正位：暫緩（換個角度看再行動）｜逆位：別再無謂拖延，該鬆手了', 'zh-CN': '正位：暂缓（换个角度看再行动）｜逆位：别再无谓拖延，该松手了', en: 'Upright: Pause (Shift perspective) | Reversed: Stop stalling and release', ja: '正位置：一時停止（視点を変えて）｜逆位置：無駄な停滞を手放す時', ko: '정위치: 보류 (관점 전환 필요) | 역위치: 불필요한 지연과 집착 내려놓기' }
  ),
  13: mk(13, 'XIII', 'water',
    { 'zh-TW': '天蠍座', 'zh-CN': '天蝎座', en: 'Scorpio', ja: '蠍座', ko: '전갈자리' },
    { 'zh-TW': '蛻變重生者', 'zh-CN': '蜕变重生者', en: 'The Transformer', ja: '終焉と再生の変容者', ko: '변화와 재생의 사자' },
    { 'zh-TW': '正位：舊篇結束、新篇開啟｜逆位：否（抗拒必要改變只會拉長痛苦）', 'zh-CN': '正位：旧篇结束、新篇开启｜逆位：否（抗拒必要改变只会拉长痛苦）', en: 'Upright: End of old chapter, yes to renewal | Reversed: No (Resisting change prolongs pain)', ja: '正位置：古い章の終わりと再生｜逆位置：いいえ（変化への抵抗が停滞を招く）', ko: '정위치: 옛 장의 종료와 새 출발 | 역위치: 아니오 (변화 거부가 고통 연장)' }
  ),
  14: mk(14, 'XIV', 'fire',
    { 'zh-TW': '射手座', 'zh-CN': '射手座', en: 'Sagittarius', ja: '射手座', ko: '사수자리' },
    { 'zh-TW': '和諧鍊金師', 'zh-CN': '和谐炼金师', en: 'The Harmonizer', ja: '調和の錬金術師', ko: '조화의 연금술사' },
    { 'zh-TW': '正位：是（循序漸進、恰到好處）｜逆位：先調整失衡的節奏', 'zh-CN': '正位：是（循序渐进、恰到好处）｜逆位：先调整失衡的节奏', en: 'Upright: Yes (Steady balance) | Reversed: Rebalance before proceeding', ja: '正位置：はい（穏やかな調和で進展）｜逆位置：崩れたバランスを整えてから', ko: '정위치: 예 (차분한 조화로 성취) | 역위치: 무너진 균형 회복 우선' }
  ),
  15: mk(15, 'XV', 'earth',
    { 'zh-TW': '摩羯座', 'zh-CN': '摩羯座', en: 'Capricorn', ja: '山羊座', ko: '염소자리' },
    { 'zh-TW': '陰影試煉者', 'zh-CN': '阴影试炼者', en: 'The Shadow Mirror', ja: '欲望と執着の鏡', ko: '그림자와 유혹의 거울' },
    { 'zh-TW': '正位：謹慎三思（留意執念與代價）｜逆位：是（掙脫束縛、重獲自由）', 'zh-CN': '正位：谨慎三思（留意执念与代价）｜逆位：是（挣脱束缚、重获自由）', en: 'Upright: Caution (Check attachments) | Reversed: Yes (Breaking free)', ja: '正位置：要注意（執着や代償を確認）｜逆位置：はい（束縛からの解放）', ko: '정위치: 신중 검토 (집착과 대가 경계) | 역위치: 예 (속박에서 해방)' }
  ),
  16: mk(16, 'XVI', 'fire',
    { 'zh-TW': '火星', 'zh-CN': '火星', en: 'Mars', ja: '火星', ko: '화성' },
    { 'zh-TW': '破妄覺醒者', 'zh-CN': '破妄觉醒者', en: 'The Great Awakening', ja: '幻想を砕く覚醒の雷', ko: '환상을 깨는 각성' },
    { 'zh-TW': '正位：否（原有假象將被打破，重建更真實的基礎）｜逆位：延遲衝擊（儘早主動調整）', 'zh-CN': '正位：否（原有假象将被打破，重建更真实的基础）｜逆位：延迟冲击（尽早主动调整）', en: 'Upright: No (Old illusion breaks to rebuild truth) | Reversed: Soften the shift proactively', ja: '正位置：いいえ（脆い基盤が崩れ再構築へ）｜逆位置：早めの対策で衝撃緩和', ko: '정위치: 아니오 (거짓 기반 붕괴 후 재건) | 역위치: 선제적 조정으로 충격 완화' }
  ),
  17: mk(17, 'XVII', 'air',
    { 'zh-TW': '水瓶座', 'zh-CN': '水瓶座', en: 'Aquarius', ja: '水瓶座', ko: '물병자리' },
    { 'zh-TW': '星光療癒者', 'zh-CN': '星光疗愈者', en: 'The Guiding Star', ja: '希望と癒やしの導き星', ko: '희망과 치유의 별' },
    { 'zh-TW': '正位：是（充滿希望與祝福）｜逆位：先重拾對自己與未來的信心', 'zh-CN': '正位：是（充满希望与祝福）｜逆位：先重拾对自己与未来的信心', en: 'Upright: Yes (Hope and healing) | Reversed: Rekindle your faith first', ja: '正位置：はい（希望と癒やしの光）｜逆位置：まず自分への信頼を取り戻して', ko: '정위치: 예 (희망과 치유의 축복) | 역위치: 자신감과 믿음 회복 우선' }
  ),
  18: mk(18, 'XVIII', 'water',
    { 'zh-TW': '雙魚座', 'zh-CN': '双鱼座', en: 'Pisces', ja: '魚座', ko: '물고기자리' },
    { 'zh-TW': '夢境行者', 'zh-CN': '梦境行者', en: 'The Navigator of Shadows', ja: '霧と無意識の旅人', ko: '무의식과 안개의 항해자' },
    { 'zh-TW': '正位：暫不確定（迷霧未散，切勿衝動）｜逆位：迷霧漸散、真相浮現', 'zh-CN': '正位：暂不确定（迷雾未散，切勿冲动）｜逆位：迷雾渐散、真相浮现', en: 'Upright: Unclear (Wait for fog to lift) | Reversed: Clarity emerging', ja: '正位置：不透明（霧が晴れるまで慎重に）｜逆位置：霧が晴れ真実が見えてくる', ko: '정위치: 불확실 (안개가 걷힐 때까지 신중) | 역위치: 안개 해소·진실 드러남' }
  ),
  19: mk(19, 'XIX', 'fire',
    { 'zh-TW': '太陽', 'zh-CN': '太阳', en: 'Sun', ja: '太陽', ko: '태양' },
    { 'zh-TW': '光明喜悅者', 'zh-CN': '光明喜悦者', en: 'The Radiant Joy', ja: '祝福と純粋な輝き', ko: '찬란한 기쁨과 성공' },
    { 'zh-TW': '正位：絕對是！（光明成功）｜逆位：仍然是（只是時間稍晚或別過度悲觀）', 'zh-CN': '正位：绝对是！（光明成功）｜逆位：仍然是（只是时间稍晚或别过度悲观）', en: 'Upright: Resounding Yes! | Reversed: Still Yes (Delay or minor cloud)', ja: '正位置：大吉・間違いなく「はい」！｜逆位置：基本は「はい」（少し遅れるだけ）', ko: '정위치: 확실한 예! (밝은 성공) | 역위치: 여전히 예 (약간의 지연뿐)' }
  ),
  20: mk(20, 'XX', 'fire',
    { 'zh-TW': '冥王星', 'zh-CN': '冥王星', en: 'Pluto', ja: '冥王星', ko: '명왕성' },
    { 'zh-TW': '靈魂覺醒者', 'zh-CN': '灵魂觉醒者', en: 'The Higher Calling', ja: '目覚めと魂の呼び声', ko: '영혼의 각성과 부름' },
    { 'zh-TW': '正位：是（回應召喚、果斷升級）｜逆位：先放下自我批判與猶豫', 'zh-CN': '正位：是（回应召唤、果断升级）｜逆位：先放下自我批判与犹豫', en: 'Upright: Yes (Answer the call) | Reversed: Release self-judgment first', ja: '正位置：はい（内なる呼びかけに応えて）｜逆位置：自己批判を手放すのが先', ko: '정위치: 예 (부름에 응답해 도약) | 역위치: 자기 비판과 망설임 내려놓기' }
  ),
  21: mk(21, 'XXI', 'earth',
    { 'zh-TW': '土星', 'zh-CN': '土星', en: 'Saturn', ja: '土星', ko: '토성' },
    { 'zh-TW': '圓滿統合者', 'zh-CN': '圆满统合者', en: 'The Whole & Fulfilled', ja: '統合と大成の完成者', ko: '완성과 통합의 성취자' },
    { 'zh-TW': '正位：絕對是！（圓滿達成）｜逆位：接近完成（補齊最後一哩路即可）', 'zh-CN': '正位：绝对是！（圆满达成）｜逆位：接近完成（补齐最后一哩路即可）', en: 'Upright: Complete Yes! | Reversed: Nearly there (Finish the last step)', ja: '正位置：完全な「はい」（大成と達成）｜逆位置：あと一歩（仕上げを丁寧に）', ko: '정위치: 완벽한 예! (원만한 성취) | 역위치: 거의 완성 (마지막 마무리 필요)' }
  ),
};

export const normalizeEncyclopediaLocale = (lang?: string): EncyclopediaLocale => {
  if (!lang) return 'zh-TW';
  const l = lang.toLowerCase();
  if (l === 'zh-tw' || l.startsWith('zh-hant') || l === 'zh-hk') return 'zh-TW';
  if (l === 'zh-cn' || l.startsWith('zh-hans') || l === 'zh') return 'zh-CN';
  if (l.startsWith('ja')) return 'ja';
  if (l.startsWith('ko')) return 'ko';
  return 'en';
};

export const loadEncyclopediaContent = async (
  locale: EncyclopediaLocale
): Promise<Record<number, LocalizedCardEncyclopedia>> => {
  switch (locale) {
    case 'zh-TW':
      return (await import('./zh-TW')).default;
    case 'zh-CN':
      return (await import('./zh-CN')).default;
    case 'ja':
      return (await import('./ja')).default;
    case 'ko':
      return (await import('./ko')).default;
    case 'en':
    default:
      return (await import('./en')).default;
  }
};
