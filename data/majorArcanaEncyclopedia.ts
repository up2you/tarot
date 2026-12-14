/**
 * 22 張大阿爾卡納完整中英雙語牌義百科（Major Arcana Encyclopedia）
 * 涵蓋：原型定位、元素／占星對應、圖像象徵、正位與逆位深度解析、
 *      感情／事業／財運正逆位實務指引、是非傾向、行動建議與自我提問。
 */

export interface BilingualText {
  zh: string;
  en: string;
}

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

export interface MajorArcanaEntry {
  id: number;
  roman: string;
  elementKey: 'air' | 'fire' | 'water' | 'earth';
  element: BilingualText & { icon: string };
  astrology: BilingualText;
  archetype: BilingualText;
  yesNo: BilingualText;
  zh: LocalizedCardEncyclopedia;
  en: LocalizedCardEncyclopedia;
}

export const MAJOR_ARCANA_ENCYCLOPEDIA: Record<number, MajorArcanaEntry> = {
  0: {
    id: 0,
    roman: '0',
    elementKey: 'air',
    element: { zh: '風元素', en: 'Air', icon: '🌬️' },
    astrology: { zh: '天王星', en: 'Uranus' },
    archetype: { zh: '純真啟程者', en: 'The Innocent Seeker' },
    yesNo: { zh: '正位：是（勇敢嘗試）｜逆位：暫緩（先評估風險）', en: 'Upright: Yes (Take the leap) | Reversed: Wait (Assess risks first)' },
    zh: {
      subtitle: '零點重啟，以初心踏入未知的冒險',
      keywordsUpright: ['全新開始', '赤子之心', '信任宇宙', '自由探索', '無限可能', '勇敢躍出'],
      keywordsReversed: ['魯莽衝動', '過度天真', '逃避責任', '恐懼跨出', '缺乏規劃', '盲目樂觀'],
      overview: '愚者是整副塔羅牌「愚者之旅」的起點，編號 0 象徵一切尚未被定義的純粹潛能。他不受過去的包袱與世俗框架束縛，以一顆全然開放、信任生命的心踏出第一步。這張牌提醒你：真正的新篇章，往往始於你願意放下「必須萬無一失」的執念。',
      symbolism: '懸崖邊緣象徵跨入未知的臨界點；肩上的小包袱代表極簡的過往經驗，不讓回憶成為累贅；手中的白玫瑰象徵純潔意念與無畏之心；腳邊的小白狗代表直覺與忠誠的守護，既陪伴啟程，也提醒留意腳下；身後明亮的太陽則照亮這場靈魂的啟蒙之旅。',
      uprightMeaning: '正位愚者帶來清新的轉折與釋放。你正站在人生新階段的門檻上，可能即將展開新計畫、轉職、遷居或開啟一段截然不同的關係。此刻不需要把未來十年的每一步都算盡，保持好奇心與行動力，邊走邊學反而能遇見意想不到的貴人與機遇。',
      reversedMeaning: '逆位愚者常有兩種表現：一是過於衝動、忽略明顯的風險或細節就貿然投入；二是恰恰相反，因為過度害怕犯錯或被他人評價，而把自己的夢想鎖在原地。此時需要的是在「盲目冒險」與「原地恐懼」之間，找回清醒的勇氣。',
      love: {
        upright: '單身者容易迎來出乎意料、輕鬆自然的邂逅，或對感情重燃新鮮感；有伴侶者適合一起規劃旅行、嘗試新體驗，放下舊日心結，讓關係回到自在快樂的狀態。',
        reversed: '可能出現逃避承諾、態度忽冷忽熱，或因一時衝動而忽略彼此價值觀差異。建議先看清對方實際行動，避免用幻想掩蓋現實問題。',
      },
      career: {
        upright: '非常利於跨領域嘗試、創業起步、接手創新專案或學習新技能。別因「我還不夠資深」而退縮，你的新視角正是團隊需要的活力。',
        reversed: '執行計畫前可能低估了成本、時程或合約細節，或因三分鐘熱度難以落實。先補齊基本功與風險控管，再大步前進。',
      },
      finance: {
        upright: '財運帶有新機會與開源潛力，適合小額探索新收入來源或投資學習自己；但仍應保有基本生活預備金，避免毫無預算地花費。',
        reversed: '需特別留意衝動消費、未研究清楚的高風險投資或輕信他人話術。現在不是孤注一擲的時候，守住現金流更為重要。',
      },
      advice: '給自己一次「允許當新手」的權利。做好最基本的安全底線後，就把過度擔憂放下，勇敢踏出那第一步。',
      reflectionQuestion: '如果不必害怕失敗或他人眼光，我現在最想立刻展開的新冒險是什麼？',
    },
    en: {
      subtitle: 'Zero-point renewal and stepping boldly into the unknown',
      keywordsUpright: ['New Beginnings', 'Innocence', 'Leap of Faith', 'Freedom', 'Spontaneity', 'Limitless Potential'],
      keywordsReversed: ['Recklessness', 'Naivety', 'Fear of Change', 'Poor Planning', 'Avoidance', 'Blind Risk'],
      overview: 'The Fool opens the Major Arcana as card 0—pure potential before form or limit. Unburdened by old fears or rigid expectations, The Fool invites you to approach life with beginner’s mind, trusting that experience itself will become your teacher.',
      symbolism: 'The cliff edge represents the threshold of the unknown; the small knapsack holds only essential lessons from the past; the white rose signifies pure intention; the little white dog represents loyal instinct alerting you to stay awake; and the bright sun blesses the journey ahead.',
      uprightMeaning: 'Upright, The Fool heralds an exciting fresh chapter—a new role, creative venture, move, or heartfelt beginning. You do not need every answer before starting; curiosity, authenticity, and willingness to experiment will open unexpected doors.',
      reversedMeaning: 'Reversed, The Fool warns against either leaping blindly without checking the ground or holding back out of fear of looking foolish. Ground your enthusiasm with basic preparation, or release the perfectionism keeping you frozen.',
      love: {
        upright: 'A playful, spontaneous romance or refreshing reset in an existing bond. Embrace lightheartedness and drop old emotional armor.',
        reversed: 'Fear of commitment, mixed signals, or overlooking clear red flags. Stay honest about what you truly want before diving in.',
      },
      career: {
        upright: 'Favorable for career pivots, startups, or innovative projects. Your fresh perspective is your strongest asset right now.',
        reversed: 'Check timelines, contracts, and practical details carefully. Avoid quitting impulsively before a viable plan is in place.',
      },
      finance: {
        upright: 'Encourages exploring fresh income streams or investing in personal growth while keeping a sensible safety buffer.',
        reversed: 'Guard against impulse spending or speculative schemes that sound too good to be true.',
      },
      advice: 'Give yourself permission to be a beginner. Secure your basic safety net, then take the first concrete step.',
      reflectionQuestion: 'If I stopped worrying about getting it perfect, what new chapter would I begin today?',
    },
  },

  1: {
    id: 1,
    roman: 'I',
    elementKey: 'air',
    element: { zh: '風元素', en: 'Air', icon: '🌬️' },
    astrology: { zh: '水星', en: 'Mercury' },
    archetype: { zh: '顯化創造者', en: 'The Manifestor' },
    yesNo: { zh: '正位：是（你已具備實力）｜逆位：否（方向或誠意不足）', en: 'Upright: Yes (You have the tools) | Reversed: No (Scattered or insincere)' },
    zh: {
      subtitle: '萬物齊備，將腦中靈感轉化為真實成果',
      keywordsUpright: ['顯化力量', '專注執行', '足智多謀', '溝通魅力', '掌控資源', '化想為實'],
      keywordsReversed: ['精力分散', '自我懷疑', '過度操控', '空談計畫', '才華埋沒', '言語誤導'],
      overview: '魔術師代表從「想法」走向「創造」的關鍵時刻。如果說愚者是無限的可能，魔術師便是將可能性聚焦成現實的工匠。你手邊其實已經擁有解決問題所需的能力、知識與資源，現在真正決定成敗的，是你的意志力與專注度。',
      symbolism: '頭頂的無限符號（∞）代表源源不絕的靈感與潛能；一手舉權杖指天、一手指向大地，象徵「如其在上，如其在下」——將靈感落地成現實；桌上齊聚聖杯（情感）、權杖（行動）、寶劍（思維）與錢幣（物質）四大元素，意味條件已然具足；紅袍與白衣代表熱情與純粹意念的結合。',
      uprightMeaning: '正位魔術師是極強的行動與顯化訊號。無論你想提案、談判、創作、表白或啟動副業，現在都是化被動為主動的最佳時機。你的表達力、臨場反應與整合能力處於高檔，只要鎖定單一目標全力推進，很快就能看見具體回報。',
      reversedMeaning: '逆位魔術師提醒你檢查「意圖與聚焦」。你可能同時開了太多戰場導致能量分散，或明明有能力卻因缺乏自信而遲遲不肯出手；在人際互動中，也要留意是否有人（或自己）正在用誇大言詞掩飾空洞的承諾。',
      love: {
        upright: '魅力四射、互動火花強烈，適合主動創造約會與真誠對話。有伴侶者能透過創意與用心經營，讓感情升溫並解決長期溝通盲點。',
        reversed: '需提防花言巧語、刻意試探或情感操控，也可能因太想表現完美而無法展現真實脆弱的一面。回歸誠懇才是長久之道。',
      },
      career: {
        upright: '面試、簡報、業務談判與新專案啟動運勢極佳。主動爭取主導權，善用人脈與跨領域技能，能迅速建立專業口碑。',
        reversed: '點子很多但落地不足，或因拖延、分心錯失良機。把待辦清單砍半，先完成最核心的一項交付成果。',
      },
      finance: {
        upright: '具備主動創造收入的能力，適合靠專業技能、接案、企劃或談判加薪來提升財富，而非消極等待好運。',
        reversed: '小心過度包裝的理財話術或因急功近利做出判斷失誤。財務決策務必查核數據與條款。',
      },
      advice: '別再等待「完全準備好」的那一天——桌上的工具已經齊全，選定一個重點目標，今天就開始動手打造。',
      reflectionQuestion: '我目前擁有哪項最強的資源或技能，只要專注投入就能立刻改變現況？',
    },
    en: {
      subtitle: 'All tools are on the table—turn vision into reality',
      keywordsUpright: ['Manifestation', 'Skill', 'Focus', 'Resourcefulness', 'Initiative', 'Willpower'],
      keywordsReversed: ['Scattered Energy', 'Self-Doubt', 'Manipulation', 'Unfinished Plans', 'Illusion', 'Untapped Talent'],
      overview: 'The Magician bridges imagination and reality. Where The Fool brings openness, The Magician brings mastery, clarity, and deliberate action—reminding you that everything required to succeed is already within reach.',
      symbolism: 'The infinity lemniscate above his head represents boundless mind; one hand pointing skyward and one to earth embodies "as above, so below"; and the Cup, Wand, Sword, and Pentacle on his altar show mastery over all four elements of life.',
      uprightMeaning: 'Upright, The Magician signals high competence, persuasive communication, and fertile timing. Channel your focus into one clear objective and act decisively—your initiative will produce tangible momentum.',
      reversedMeaning: 'Reversed, watch for scattered attention, hesitation to claim your talent, or slick rhetoric without substance. Realign your motives and verify claims before committing.',
      love: {
        upright: 'Magnetic chemistry and engaging conversation. Take the initiative to express your feelings clearly and thoughtfully.',
        reversed: 'Beware of mixed motives, mind games, or presenting a polished mask instead of genuine vulnerability.',
      },
      career: {
        upright: 'Excellent for pitches, interviews, negotiations, and launching initiatives. Step forward and showcase your expertise.',
        reversed: 'Too many half-started ideas or hesitation holding you back. Pick one high-impact deliverable and finish it.',
      },
      finance: {
        upright: 'Strong ability to generate income through skill, freelancing, negotiation, or smart strategy.',
        reversed: 'Scrutinize flashy financial promises and avoid shortcuts that lack solid fundamentals.',
      },
      advice: 'Stop waiting for external permission. Focus your skills on one priority and build visible proof today.',
      reflectionQuestion: 'Which talent or resource already in my hands can I direct with laser focus right now?',
    },
  },

  2: {
    id: 2,
    roman: 'II',
    elementKey: 'water',
    element: { zh: '水元素', en: 'Water', icon: '💧' },
    astrology: { zh: '月亮', en: 'Moon' },
    archetype: { zh: '直覺守密者', en: 'The Keeper of Intuition' },
    yesNo: { zh: '正位：傾聽直覺（暫不表態）｜逆位：否（資訊尚不透明）', en: 'Upright: Trust intuition (Pause) | Reversed: No (Hidden facts)' },
    zh: {
      subtitle: '靜水深流，在喧囂之外聽見內在的真相',
      keywordsUpright: ['直覺敏銳', '潛意識', '靜觀其變', '神聖智慧', '隱藏線索', '內在平靜'],
      keywordsReversed: ['忽略直覺', '秘密曝光', '內心封閉', '流言蜚語', '表面判斷', '情緒壓抑'],
      overview: '女教皇端坐於光明與黑暗之間，是潛意識、夢境與深層直覺的化身。當外界充滿雜音與催促時，她邀請你先按兵不動，將注意力收回內在。有些答案無法靠邏輯硬算出來，而會在你安靜下來時自然浮現。',
      symbolism: '黑白雙柱（B 與 J）象徵理性與感性、光明與陰影的二元平衡，而她穩坐正中；身後繪有石榴的帷幕遮蔽了未揭露的奧秘；手中的卷軸（TORA）象徵高階智慧，半掩於衣袍之下代表真理只對願意靜心探索者顯現；腳邊的新月則連結月亮週期與潛意識流動。',
      uprightMeaning: '正位女教皇暗示事情背後仍有尚未明朗的層面，此刻「觀察與感受」比「倉促行動」更明智。留意你的第一直覺、重複出現的夢境或細微的身體感受，它們往往比表面的話語更接近事實。',
      reversedMeaning: '逆位女教皇提醒你：你可能早已隱約察覺某個真相，卻為了維持表面和平而不斷說服自己「沒事」；或者過度依賴外界意見，反而切斷了與自己內心的連結。也要留意八卦、秘密外洩或資訊不對等。',
      love: {
        upright: '關係帶有強烈的靈魂共鳴與默契，但也可能處於曖昧、尚未說破的階段。給彼此空間慢慢感受，真摯的情感不急於一時表態。',
        reversed: '容易有心事隱瞞、猜忌或不敢說出真實需求。若直覺告訴你哪裡不對勁，別再忽視，找個平靜時刻坦誠釐清。',
      },
      career: {
        upright: '適合幕後研究、策略分析、學習進修或低調籌備計畫。先蒐集足夠情報與觀察局勢，切勿過早掀出底牌。',
        reversed: '職場可能有未公開的變動、小道消息或溝通盲區。做決定前務必核對文件與事實，避免聽信片面之詞。',
      },
      finance: {
        upright: '財務宜採取保守觀望策略，合約條款與隱藏費用要細讀。直覺覺得不踏實的標的寧可錯過也不要勉強。',
        reversed: '留意帳目不明、隱性支出或他人未誠實告知的財務條件，先釐清所有數字再簽署。',
      },
      advice: '不必急著在今天給出答案。給自己一段獨處安靜的時間，你心裡其實早已知道哪條路最對。',
      reflectionQuestion: '我內心深處早已隱約察覺、卻一直還沒正面承認的真相是什麼？',
    },
    en: {
      subtitle: 'Still waters run deep—listen beyond the surface noise',
      keywordsUpright: ['Intuition', 'Inner Wisdom', 'Mystery', 'Stillness', 'Subconscious', 'Discernment'],
      keywordsReversed: ['Ignored Gut Feeling', 'Hidden Agenda', 'Surface Thinking', 'Secrets Revealed', 'Withdrawal', 'Noise'],
      overview: 'The High Priestess sits quietly between light and shadow as guardian of intuition, dreams, and unseen patterns. She counsels patience and receptivity: not every truth yields to force, and some answers only emerge in stillness.',
      symbolism: 'The black and white pillars (B and J) represent duality balanced by inner poise; the pomegranate veil guards hidden knowledge; the partially concealed TORA scroll signals esoteric wisdom; and the crescent moon at her feet anchors intuition and emotional tides.',
      uprightMeaning: 'Upright, this card tells you more is unfolding beneath the surface than meets the eye. Pause before reacting, gather subtle cues, and trust your quiet inner knowing over loud external pressure.',
      reversedMeaning: 'Reversed, you may be overriding your own gut instincts to please others, or keeping emotions tightly guarded. Be alert for gossip, incomplete facts, or truths finally coming to light.',
      love: {
        upright: 'Deep unspoken attraction or soulful connection, possibly still private or developing slowly. Let trust unfold naturally.',
        reversed: 'Emotional distance, unspoken resentment, or secrets creating tension. Honor what your intuition is telling you.',
      },
      career: {
        upright: 'Ideal for research, strategic planning, quiet preparation, or protecting confidential work until the timing is right.',
        reversed: 'Watch for office politics or missing details behind the scenes. Verify facts before making commitments.',
      },
      finance: {
        upright: 'Read the fine print and hold steady. Avoid rushing into opaque investments.',
        reversed: 'Hidden fees or unclear financial terms need a thorough audit before you sign anything.',
      },
      advice: 'Step back from the rush. Sit in quiet reflection—your calmest inner voice already holds the answer.',
      reflectionQuestion: 'What quiet intuition have I been postponing or talking myself out of?',
    },
  },

  3: {
    id: 3,
    roman: 'III',
    elementKey: 'earth',
    element: { zh: '土元素', en: 'Earth', icon: '🌿' },
    astrology: { zh: '金星', en: 'Venus' },
    archetype: { zh: '豐盛滋養者', en: 'The Nurturer of Abundance' },
    yesNo: { zh: '正位：是（豐收與祝福）｜逆位：先照顧好自己再說', en: 'Upright: Yes (Abundant growth) | Reversed: Nurture yourself first' },
    zh: {
      subtitle: '大地回春，以愛、美感與耐心孕育豐盛',
      keywordsUpright: ['豐盛富足', '創造孕育', '溫柔滋養', '美感享受', '自然成長', '母性關懷'],
      keywordsReversed: ['創意枯竭', '過度付出', '忽略自我', '依賴失衡', '控制欲強', '自我懷疑'],
      overview: '皇后是金星與大地之母的象徵，代表豐饒、感官享受、創造力與無條件的滋養。她告訴我們：真正的豐盛不是靠焦慮拚命擠出來的，而像播種後的麥田一樣，在充分的陽光、耐心與愛護下自然開花結果。',
      symbolism: '十二顆星辰皇冠象徵與宇宙節律和諧共振；金星標誌盾牌代表愛、和諧與美感；腳邊金黃飽滿的麥穗與茂密森林象徵富足與生命力；潺潺流水象徵源源不絕的情感與靈感；寬鬆舒適的華服則展現自在接納享受的姿態。',
      uprightMeaning: '正位皇后預示一段充滿收穫、美感與溫暖的時期。你的創意專案、感情關係、家庭生活或長期耕耘的目標正進入開花結果的階段。此刻也非常適合親近自然、佈置生活空間、好好吃飯與寵愛自己。',
      reversedMeaning: '逆位皇后提醒你檢視能量是否過度外流。你可能忙著照顧所有人的需求，卻把自己耗乾；或是對自己過於嚴苛、陷入創作瓶頸與容貌／價值焦慮。先回到自我滋養，豐盛才會重新流回你身邊。',
      love: {
        upright: '感情充滿溫柔、安全感與甜蜜滋養，非常有利於穩定發展、同居、結婚或迎接新生命；單身者散發迷人親和力，容易吸引懂得珍惜你的人。',
        reversed: '可能出現過度黏人、控制欲或單方面委屈付出。學會在愛人之餘保有自己的生活重心與界線。',
      },
      career: {
        upright: '設計、美學、品牌、內容創作、教育療癒與服務型工作特別旺。團隊氛圍融洽，長期投入的專案將開始見到穩定成果。',
        reversed: '容易因過度操勞而缺乏靈感，或在職場上承接過多雜務。適時授權並安排休息，效率反而更高。',
      },
      finance: {
        upright: '財運豐沛穩健，正財與投資收益都有成長空間，生活品質提升。適合投資在能長期增值的資產與自我保養上。',
        reversed: '注意因情緒補償造成的享樂型超支，或替他人承擔過多財務壓力，重新檢視收支平衡。',
      },
      advice: '像對待最珍愛的人那樣照顧自己。當你的內在感到豐足與被滋養，好運與成果會自然向你靠攏。',
      reflectionQuestion: '最近我是否把太多愛與心力給了別人，而忘了好好滋養自己的身心？',
    },
    en: {
      subtitle: 'Earth in bloom—cultivating abundance through love and beauty',
      keywordsUpright: ['Abundance', 'Creativity', 'Nurturing', 'Sensuality', 'Fertility', 'Harmony'],
      keywordsReversed: ['Creative Block', 'Burnout', 'Overgiving', 'Codependency', 'Self-Neglect', 'Stagnation'],
      overview: 'Ruled by Venus, The Empress embodies fertility, beauty, comfort, and organic growth. She reminds you that lasting prosperity flourishes through warmth, patience, and genuine enjoyment of life rather than anxious strain.',
      symbolism: 'Her twelve-star crown connects her to cosmic cycles; the Venus shield honors love and aesthetics; golden wheat and lush forest signify thriving harvests; and the flowing stream reflects continuous emotional and creative nourishment.',
      uprightMeaning: 'Upright, The Empress blesses creative projects, loving bonds, home life, and material comfort. Something you have tenderly nurtured is ready to bloom—allow yourself to receive generously.',
      reversedMeaning: 'Reversed, check whether you have been pouring endlessly into others while neglecting your own well-being, or feeling blocked by harsh self-criticism. Restore your own vitality first.',
      love: {
        upright: 'Warm, affectionate, and deeply supportive love; favorable for commitment, home-building, or growing a family.',
        reversed: 'Smothering care, emotional dependency, or feeling taken for granted. Rebuild healthy mutual care.',
      },
      career: {
        upright: 'Flourishing season for creative, design, hospitality, and people-centered work. Projects mature fruitfully.',
        reversed: 'Creative fatigue from overwork. Step away to recharge and reconnect with inspiration.',
      },
      finance: {
        upright: 'Healthy cash flow and comfortable abundance. Great time to invest in quality and long-term value.',
        reversed: 'Watch comfort-driven overspending or carrying others’ financial burdens at your own expense.',
      },
      advice: 'Tend to your body, space, and joy as sacred priorities—abundance grows where life feels genuinely nourished.',
      reflectionQuestion: 'How can I nurture myself today with the same generosity I offer to others?',
    },
  },

  4: {
    id: 4,
    roman: 'IV',
    elementKey: 'fire',
    element: { zh: '火元素', en: 'Fire', icon: '🔥' },
    astrology: { zh: '牡羊座', en: 'Aries' },
    archetype: { zh: '秩序建立者', en: 'The Sovereign Builder' },
    yesNo: { zh: '正位：是（按部就班可成）｜逆位：否（結構失衡或過於僵化）', en: 'Upright: Yes (With structure) | Reversed: No (Too rigid or unstable)' },
    zh: {
      subtitle: '穩如磐石，以紀律、遠見與界線撐起王國',
      keywordsUpright: ['權威領導', '穩固結構', '理性決策', '責任擔當', '清晰界線', '長遠布局'],
      keywordsReversed: ['控制僵化', '缺乏紀律', '權力拉扯', '過度強硬', '逃避責任', '固執己見'],
      overview: '皇帝代表秩序、結構、保護力與成熟擔當。如果說皇后帶來豐盛的創意與情感，皇帝則為這份豐盛築起堅固的城牆與制度，讓夢想不只是曇花一現，而是能夠長久運作的基業。',
      symbolism: '堅硬的石質寶座刻有牡羊頭像，象徵牡羊座的開創魄力與堅定意志；紅袍下的盔甲代表隨時守護疆土的防禦力；右手的生命之符（Ankh）象徵領導權是為了守護生命與繁榮，左手的金球則代表對現實世界的統御力；背景陡峭山脈象徵穩重可靠但略顯嚴肅的原則。',
      uprightMeaning: '正位皇帝要求你拿出主導權與執行紀律。現在適合制定清楚的規則、建立流程、設定個人界線，並以理性與數據做決定。只要你願意扛起責任、穩紮穩打，就能贏得信任並站穩地位。',
      reversedMeaning: '逆位皇帝常顯現於兩個極端：一是過度控制、固執己見、不願聽取他人意見，造成關係或團隊窒息；二是缺乏紀律與規劃，在需要做決斷時優柔寡斷，把主導權拱手讓人。',
      love: {
        upright: '對方或你傾向用實際行動、責任感與穩定承諾表達愛，雖然不夠浪漫花俏，但相當可靠。適合討論長遠規劃與生活共識。',
        reversed: '容易出現誰說了算的權力拉扯、過度干涉對方或情感過於壓抑冰冷。試著放下「一定要贏」的心態，多展現溫柔與傾聽。',
      },
      career: {
        upright: '升遷、掌權、建立制度與帶領團隊的強大訊號。展現專業權威與可靠執行力，容易獲得高層或資深前輩的賞識。',
        reversed: '可能與固執的主管產生摩擦，或自身時間管理與流程混亂。先整理好自己的秩序，再以理性方式溝通立場。',
      },
      finance: {
        upright: '財運穩健扎實，非常適合做年度預算、資產配置、長期儲蓄與風險控管，紀律就是你最好的生財工具。',
        reversed: '容易因缺乏預算規劃造成漏洞，或過度保守錯失合理成長。建立清楚的記帳與分配原則刻不容緩。',
      },
      advice: '先立規矩，再談擴張。用清晰的界線與穩定的日常節奏，為你的目標打造牢不可破的根基。',
      reflectionQuestion: '在我的生活或工作中，哪一個混亂的環節只要建立清楚原則就能立刻改善？',
    },
    en: {
      subtitle: 'Steady as stone—building lasting order through discipline and vision',
      keywordsUpright: ['Authority', 'Structure', 'Stability', 'Leadership', 'Boundaries', 'Protection'],
      keywordsReversed: ['Rigidity', 'Control Issues', 'Lack of Discipline', 'Stubbornness', 'Power Struggle', 'Instability'],
      overview: 'The Emperor embodies structure, accountability, and strategic leadership. While The Empress generates creative abundance, The Emperor constructs the systems and boundaries that allow success to endure.',
      symbolism: 'The stone throne carved with ram heads reflects Aries determination; armor beneath crimson robes denotes readiness to protect; the Ankh scepter represents life-serving authority; and the golden orb signifies mastery over material affairs.',
      uprightMeaning: 'Upright, take ownership of the situation with calm logic, firm boundaries, and consistent follow-through. Organizing your schedule, rules, and long-term strategy now creates unshakable momentum.',
      reversedMeaning: 'Reversed, watch for micromanagement, inflexibility, or the opposite—avoiding responsibility and letting chaos rule. Balance firmness with empathy and adaptability.',
      love: {
        upright: 'Loyal, protective, and commitment-oriented love expressed through reliable action rather than empty words.',
        reversed: 'Power struggles, stubbornness, or emotional guardedness. Trade control for respectful partnership.',
      },
      career: {
        upright: 'Strong leadership, promotion potential, and organizational mastery. Step up and set clear standards.',
        reversed: 'Friction with rigid authority figures or disorganized workflows. Tighten your own systems first.',
      },
      finance: {
        upright: 'Solid financial footing through disciplined budgeting, structured saving, and sensible long-term planning.',
        reversed: 'Inconsistent money habits or overly rigid fear around spending. Create a clear, sustainable budget.',
      },
      advice: 'Build the container before expanding. Clear boundaries and daily discipline will carry your goals further than bursts of effort.',
      reflectionQuestion: 'Where in my life would firmer boundaries or clearer structure bring immediate relief?',
    },
  },

  5: {
    id: 5,
    roman: 'V',
    elementKey: 'earth',
    element: { zh: '土元素', en: 'Earth', icon: '🌿' },
    astrology: { zh: '金牛座', en: 'Taurus' },
    archetype: { zh: '傳承導師', en: 'The Spiritual Mentor' },
    yesNo: { zh: '正位：是（遵循正道與專業建議）｜逆位：重新思考是否適合自己', en: 'Upright: Yes (Follow proven wisdom) | Reversed: Question the norm' },
    zh: {
      subtitle: '承先啟後，在傳統智慧與信念中找到歸屬',
      keywordsUpright: ['導師指引', '傳統價值', '學習深造', '正統規範', '精神歸屬', '誠信承諾'],
      keywordsReversed: ['打破框架', '質疑教條', '特立獨行', '價值衝突', '盲從權威', '另闢蹊徑'],
      overview: '教皇代表流傳已久的文化智慧、體制、師承與共同信念。當我們面對人生重要課題時，他提醒我們不必凡事重頭摸索——向有經驗的導師請益、尊重正統方法與核心價值，往往能讓我們少走彎路。',
      symbolism: '教皇高舉右手賜福，象徵精神傳承與祝福；雙腳前交叉的兩把鑰匙代表開啟表層知識與深層靈性之門的密碼；前方跪坐的兩位學徒象徵學習、社群與儀式感；身後的灰柱則代表機構與傳統的穩固根基。',
      uprightMeaning: '正位教皇鼓勵你透過正規途徑、專業學習、加入志同道合的社群或尋求可信賴的顧問來推進目標。這也常與證照、進修、婚姻儀式、簽訂正式契約或堅守原則有關。',
      reversedMeaning: '逆位教皇不一定代表壞事，它往往象徵「覺醒於不合時宜的舊規則」。當傳統框架或旁人的「應該」已經限制了你的成長，現在正是傾聽內心信念、勇敢走出一條屬於自己道路的時候。',
      love: {
        upright: '重視三觀契合、承諾與家庭祝福的穩定關係，可能走向訂婚、結婚或共同建立長遠生活信念。',
        reversed: '雙方在家庭觀念、生活習慣或傳統期待上出現分歧，或一段非傳統形式的關係需要彼此坦誠定義共識。',
      },
      career: {
        upright: '利於考取證照、進入大企業／公部門、拜師學藝或擔任講師顧問。按照成熟流程與行業規範行事最能贏得信任。',
        reversed: '你可能對僵化的企業文化或陳舊流程感到窒息，適合探索彈性工作模式、創新解法或自由職涯。',
      },
      finance: {
        upright: '適合選擇穩健合規的金融機構、正規理財管道與長期價值投資，避免走偏門。',
        reversed: '重新檢視過去習以為常的理財觀念是否已過時，別因人云亦云而盲目跟單。',
      },
      advice: '先搞懂規則的本質，再決定要傳承它還是創新它。真誠與核心價值是你最長久的護城河。',
      reflectionQuestion: '我目前遵守的哪條人生規則，是真正屬於我的信念，還是只為了迎合他人期待？',
    },
    en: {
      subtitle: 'Bridging timeless wisdom, mentorship, and shared values',
      keywordsUpright: ['Tradition', 'Mentorship', 'Education', 'Shared Values', 'Commitment', 'Integrity'],
      keywordsReversed: ['Nonconformity', 'Challenging Dogma', 'Personal Path', 'Outdated Rules', 'Independence', 'Value Clash'],
      overview: 'The Hierophant embodies inherited wisdom, ethical principles, education, and community belonging. He reminds you that standing on the shoulders of proven mastery and trusted mentors can accelerate your growth.',
      symbolism: 'His raised hand offers blessing and guidance; the crossed keys at his feet unlock both outer learning and inner truth; the two acolytes represent mentorship and shared community; and the twin pillars reflect established institutions.',
      uprightMeaning: 'Upright, seek credible counsel, formal training, certification, or community support. Honoring proven methods and ethical integrity brings steady, respected progress.',
      reversedMeaning: 'Reversed, you are invited to question inherited expectations that no longer fit your soul. Break free from rigid dogma and define an authentic personal code.',
      love: {
        upright: 'Deeply committed love rooted in shared ethics, family harmony, or formal milestones such as marriage.',
        reversed: 'Differences over traditional expectations or a desire to build a more unconventional, self-defined partnership.',
      },
      career: {
        upright: 'Favorable for certifications, structured organizations, teaching, mentoring, and mastering established craft.',
        reversed: 'Outgrowing bureaucratic rules; time to innovate or pursue a more autonomous career model.',
      },
      finance: {
        upright: 'Stick with reputable institutions, transparent agreements, and conservative long-term vehicles.',
        reversed: 'Re-evaluate inherited money habits that no longer serve today’s reality.',
      },
      advice: 'Learn deeply from trusted wisdom, yet let integrity—not blind conformity—guide your final choice.',
      reflectionQuestion: 'Which belief or rule am I following out of habit rather than genuine conviction?',
    },
  },

  6: {
    id: 6,
    roman: 'VI',
    elementKey: 'air',
    element: { zh: '風元素', en: 'Air', icon: '🌬️' },
    astrology: { zh: '雙子座', en: 'Gemini' },
    archetype: { zh: '靈魂抉擇者', en: 'The Heart’s Choice' },
    yesNo: { zh: '正位：是（追隨真心）｜逆位：先釐清內在矛盾', en: 'Upright: Yes (Follow your heart) | Reversed: Resolve inner conflict first' },
    zh: {
      subtitle: '心之所向，在真愛與價值觀之間做出誠實抉擇',
      keywordsUpright: ['真摯愛戀', '靈魂契合', '重要選擇', '價值一致', '和諧合作', '誠實面對'],
      keywordsReversed: ['猶豫不決', '價值失衡', '關係疏離', '逃避選擇', '自我拉扯', '誘惑考驗'],
      overview: '戀人牌不只象徵浪漫愛情，更深層的意義是「忠於自己核心價值的重大抉擇」。當你站在人生的十字路口，這張牌提醒你：唯有選擇與你靈魂共鳴的選項，而非為了討好或權衡利弊的妥協，才能迎來真正的和諧。',
      symbolism: '上方的大天使拉斐爾展開雙臂祝福，象徵更高的意識與療癒；陽光普照著赤誠相對的男女，象徵坦率無偽的信任；女性身後的知識之樹與蛇象徵感性、直覺與誘惑考驗，男性身後的生命之樹燃著十二朵火焰象徵熱情與意志，兩人共同指向一場需要用心與理智共同確認的結合。',
      uprightMeaning: '正位戀人帶來深刻的情感連結、默契十足的合作關係，或一個需要你全心投入的關鍵決定。當你的思想、感受與行動達成一致時，這段關係或選擇將為你帶來強大的幸福感與成長。',
      reversedMeaning: '逆位戀人反映出內在或關係中的「不對齊」。你可能在兩個選項之間反覆搖擺、害怕承擔選擇的後果，或在關係中感到價值觀漸行漸遠。先問自己真正珍視的是什麼，別讓拖延替你做決定。',
      love: {
        upright: '高度互信與心靈契合的甜蜜訊號，單身者有望遇見真誠相待的對象；有伴侶者適合加深承諾、坦誠交流內心感受。',
        reversed: '可能出現溝通誤解、缺乏安全感、第三者干擾或彼此步調不一。需要放下防備，誠實談論界線與期待。',
      },
      career: {
        upright: '極佳的合夥、跨部門協作與找到熱愛職涯的訊號。面臨兩個工作機會時，選擇最符合你長遠價值觀與熱情的那一個。',
        reversed: '合夥理念不合，或目前工作與內心渴望背道而馳而感到消耗。是時候重新評估職涯方向。',
      },
      finance: {
        upright: '合作生財運佳，共同投資或伴侶共同財務規劃容易達成共識；財務決策宜兼顧理性與長期安心感。',
        reversed: '容易在花費與儲蓄之間猶豫拉扯，或與合夥人／伴侶因金錢觀不同產生摩擦，務必把規則講清楚。',
      },
      advice: '人生最重要的選擇，往往不是「哪個看起來比較安全」，而是「哪個能讓你無愧於自己的真心」。',
      reflectionQuestion: '面對眼前的抉擇，我究竟是在追隨內心的渴望，還是在屈就於恐懼？',
    },
    en: {
      subtitle: 'Alignment of heart and values—making an honest choice',
      keywordsUpright: ['Love', 'Harmony', 'Alignment', 'Soulful Choice', 'Partnership', 'Authenticity'],
      keywordsReversed: ['Indecision', 'Misalignment', 'Disharmony', 'Avoided Choice', 'Temptation', 'Inner Split'],
      overview: 'Beyond romance, The Lovers represents wholehearted choice and alignment with your deepest values. Standing at a crossroads, true harmony comes only when you commit wholeheartedly to what resonates with your authentic self.',
      symbolism: 'Archangel Raphael blesses the union from above; the couple stands in open honesty beneath the sun; behind them rise the Tree of Knowledge and the Tree of Life, symbolizing the integration of desire, awareness, and conscious commitment.',
      uprightMeaning: 'Upright, expect meaningful connection, harmonious partnership, or a pivotal decision that calls for full sincerity. Choose what aligns with your truth rather than mere convenience.',
      reversedMeaning: 'Reversed, an inner split or unresolved choice is draining your peace. Stop straddling two paths—clarify your non-negotiables and restore self-respect.',
      love: {
        upright: 'Mutual devotion, honest vulnerability, and deepening intimacy. A strong omen for soulmate-level rapport.',
        reversed: 'Communication disconnects, mismatched priorities, or unresolved doubts. Honest dialogue is needed now.',
      },
      career: {
        upright: 'Fruitful business partnerships or choosing work that genuinely excites your values and passion.',
        reversed: 'Tension with partners or feeling out of alignment with your current role. Reassess what matters most.',
      },
      finance: {
        upright: 'Shared financial decisions thrive on transparency; collaborative ventures look promising.',
        reversed: 'Conflicting money philosophies or impulsive trade-offs. Agree on clear financial priorities.',
      },
      advice: 'Make the choice you can stand behind with an undivided heart—half-hearted compromises cost the most.',
      reflectionQuestion: 'Which choice honors my genuine values rather than temporary comfort or fear?',
    },
  },

  7: {
    id: 7,
    roman: 'VII',
    elementKey: 'water',
    element: { zh: '水元素', en: 'Water', icon: '💧' },
    astrology: { zh: '巨蟹座', en: 'Cancer' },
    archetype: { zh: '意志征服者', en: 'The Driven Victor' },
    yesNo: { zh: '正位：是（全力衝刺必勝）｜逆位：否（先校準方向再加速）', en: 'Upright: Yes (Full speed ahead) | Reversed: No (Regain direction first)' },
    zh: {
      subtitle: '駕馭矛盾，以堅定意志破風前行',
      keywordsUpright: ['勝利突破', '強大意志', '自律掌控', '快速推進', '克服阻礙', '遠行出差'],
      keywordsReversed: ['失去方向', '用力過猛', '情緒失控', '進度受阻', '內耗拉扯', '缺乏煞車'],
      overview: '戰車象徵「靠自我掌控贏得的勝利」。前行的路上總有兩股互相拉扯的力量——理性與情緒、渴望與恐懼——而戰車駕馭者不靠暴力蠻幹，而是憑藉清晰的目標與內在定力，讓相反的力量齊心向前奔馳。',
      symbolism: '黑白兩隻人面獅身獸分別朝向不同方向，代表內在矛盾與外在阻力；戰士手中沒有實體韁繩，靠的是精神專注與意志引領牠們前進；星辰華蓋象徵宇宙護佑與崇高理想；身後的城池代表他勇於離開舒適圈，奔赴更遼闊的疆場。',
      uprightMeaning: '正位戰車帶來強勁的推進力與突破契機！之前停滯的事務將迅速動起來，非常利於競賽、考試、業績衝刺、搬遷或跨國／跨城市發展。只要你專注目標不被雜音干擾，勝利就在眼前。',
      reversedMeaning: '逆位戰車警示「失速或偏航」。你可能急著想立刻看到結果而變得暴躁、強壓他人，反而適得其反；也可能因為方向還沒想清楚就猛踩油門，結果越跑越累。先鬆開油門、校準羅盤再出發。',
      love: {
        upright: '關係進展明快，適合主動表白、共同克服遠距離或攜手突破現實阻礙。雙方目標一致時，感情會迅速升溫。',
        reversed: '可能因節奏不一、控制欲過強或急於推進而造成對方壓力。給感情留點呼吸空間，別把愛變成一場必須贏的比賽。',
      },
      career: {
        upright: '事業衝刺期！極利於爭取關鍵專案、業績達標、出差外派、跳槽升級或勝出競爭。拿出果斷與執行力就對了。',
        reversed: '進度受阻、方向反覆修改或因過度拼命導致身心過載。先對齊核心目標，別把力氣耗在無效內捲上。',
      },
      finance: {
        upright: '財務執行力強，適合設定明確的存錢或還款目標並全力達陣；也常與購車、差旅或跨區商機相關。',
        reversed: '切忌為求快錢而冒險追高，或因情緒衝動超支。穩住節奏才能守住戰果。',
      },
      advice: '把所有雜念收束成一個清晰箭頭。管好自己的節奏與情緒，沒有什麼阻礙能擋住自律前行的人。',
      reflectionQuestion: '此刻真正拉住我前進腳步的，是外在困難，還是我內在還沒整合好的兩股聲音？',
    },
    en: {
      subtitle: 'Harness opposing forces and surge forward to victory',
      keywordsUpright: ['Victory', 'Willpower', 'Momentum', 'Self-Control', 'Determination', 'Travel'],
      keywordsReversed: ['Loss of Direction', 'Aggression', 'Burnout', 'Delays', 'Lack of Control', 'Inner Friction'],
      overview: 'The Chariot celebrates triumph earned through focus, grit, and emotional mastery. Rather than fighting internal contradictions, the charioteer aligns opposing drives toward one unmistakable destination.',
      symbolism: 'The black and white sphinxes symbolize conflicting urges; the charioteer steers without physical reins—using sheer focus and discipline; the starry canopy reflects high aspiration; and the walled city behind shows courage to leave the comfort zone.',
      uprightMeaning: 'Upright, momentum accelerates sharply. Obstacles yield to decisive effort—ideal for competitions, launches, relocations, and ambitious milestones. Keep your eyes locked on the finish line.',
      reversedMeaning: 'Reversed, forcing outcomes or speeding without a clear compass leads to exhaustion and friction. Pause, recalibrate your route, and regain composure before pushing harder.',
      love: {
        upright: 'Fast-moving progress, overcoming distance, or uniting as a team to tackle shared goals.',
        reversed: 'Rushing intimacy, mismatched pacing, or trying to steer the relationship single-handedly.',
      },
      career: {
        upright: 'Prime time for ambitious targets, promotions, travel, and decisive competitive wins.',
        reversed: 'Stalled projects or overwork without clear priority. Realign strategy before accelerating again.',
      },
      finance: {
        upright: 'Strong willpower to hit savings targets, pay down debt, or fund mobility and expansion.',
        reversed: 'Avoid aggressive speculation or impatient spending; steady steering protects your gains.',
      },
      advice: 'Clarify your exact destination, align your energy, and move with disciplined confidence.',
      reflectionQuestion: 'Which competing impulses inside me need to pull in the same direction right now?',
    },
  },

  8: {
    id: 8,
    roman: 'VIII',
    elementKey: 'fire',
    element: { zh: '火元素', en: 'Fire', icon: '🔥' },
    astrology: { zh: '獅子座', en: 'Leo' },
    archetype: { zh: '柔克剛之心', en: 'Gentle Courage' },
    yesNo: { zh: '正位：是（以柔克剛、耐心必成）｜逆位：先找回自信與情緒安定', en: 'Upright: Yes (Patience prevails) | Reversed: Rebuild inner confidence first' },
    zh: {
      subtitle: '真正的強大不是壓制，而是以溫柔與勇氣馴服內心的野獸',
      keywordsUpright: ['內在勇氣', '以柔克剛', '溫柔堅定', '耐心包容', '情緒掌控', '自信從容'],
      keywordsReversed: ['自我懷疑', '情緒爆發', '信心不足', '壓抑委屈', '缺乏耐心', '能量耗竭'],
      overview: '力量牌展現的是最高層次的強大：不是靠咆哮、控制或硬碰硬，而是像馴服雄獅的女子一般，用沉著、慈悲與堅定不移的愛，讓狂野的本能與恐懼安靜下來。你比自己想像的更有韌性。',
      symbolism: '女子身穿純白長袍並佩掛花環，象徵內在清明與純粹善意；頭頂的無限符號（∞）呼應魔術師，代表源源不絕的精神力；她不靠鎖鏈，僅以輕柔雙手安撫張口的獅子，象徵以慈悲與覺察整合人類的憤怒、慾望與恐懼。',
      uprightMeaning: '正位力量告訴你，眼前的難題需要的是「耐心、同理心與穩定的定力」，而不是急躁衝突。當你能冷靜面對壓力、溫柔而堅定地守住立場，棘手的局面與難搞的人都會漸漸被你感化與折服。',
      reversedMeaning: '逆位力量往往出現在你身心疲憊、開始懷疑自己「我真的撐得過去嗎？」的時候。你可能把情緒壓抑太久瀕臨爆發，或因一時挫折失去信心。請允許自己軟弱一下，好好充電後再站起來。',
      love: {
        upright: '充滿深刻包容與熱情的愛。雙方能坦然接納彼此的不完美，透過溫柔溝通化解心防，關係既火熱又安穩。',
        reversed: '容易因沒安全感而吃醋、情緒化，或過度隱忍委屈自己。學會溫柔說出界線，別讓小情緒累積成大爆發。',
      },
      career: {
        upright: '面對高壓任務、難纏客戶或長期專案，你的穩定抗壓與高情商將成為脫穎而出的關鍵，非常適合領導與協調角色。',
        reversed: '可能因自信不足而不敢爭取應得舞台，或被職場壓力消耗殆盡。先調整作息與心態，別過度苛責自己。',
      },
      finance: {
        upright: '財運靠穩健耐心累積，能克制短期誘惑、堅持長期計畫，自然會迎來豐厚回報。',
        reversed: '留意因焦慮或情緒低落引發的報復性消費，重新找回對金錢的掌控感。',
      },
      advice: '放下硬碰硬的力氣。用平靜的語氣、堅定的心與足夠的耐心，你就能溫柔地拿下這場戰役。',
      reflectionQuestion: '如果我不再對抗內心的焦慮或恐懼，而是溫柔理解它想保護我什麼，事情會如何轉變？',
    },
    en: {
      subtitle: 'True mastery is quiet courage, compassion, and steady grace',
      keywordsUpright: ['Inner Strength', 'Courage', 'Compassion', 'Patience', 'Resilience', 'Quiet Power'],
      keywordsReversed: ['Self-Doubt', 'Low Energy', 'Raw Emotion', 'Impatience', 'Insecurity', 'Burnout'],
      overview: 'Strength reveals power of a higher order—not brute force or domination, but the calm resilience of an open heart. By meeting fear, anger, and instinct with steady compassion, you become unshakable.',
      symbolism: 'Clad in white with floral garlands symbolizing purity and grace, topped by the infinity lemniscate of enduring spirit, the woman calms the roaring lion with gentle hands—integrating primal passion with higher awareness.',
      uprightMeaning: 'Upright, handle current challenges with patience, diplomacy, and warm confidence. Your emotional maturity and steady perseverance will dissolve resistance far more effectively than confrontation.',
      reversedMeaning: 'Reversed, exhaustion or harsh self-doubt may be eroding your confidence, or suppressed frustration may be spilling over. Rest, replenish your vitality, and speak kindly to yourself.',
      love: {
        upright: 'Passionate yet deeply patient love built on mutual trust, tenderness, and emotional bravery.',
        reversed: 'Insecurity, jealousy, or swallowing feelings until resentment builds. Practice gentle honesty.',
      },
      career: {
        upright: 'Exceptional poise under pressure; your emotional intelligence and staying power earn deep respect.',
        reversed: 'Imposter syndrome or burnout holding you back. Pace yourself and remember past victories.',
      },
      finance: {
        upright: 'Disciplined restraint and steady patience strengthen your financial foundation.',
        reversed: 'Guard against emotional spending; restore calm before making money decisions.',
      },
      advice: 'Lead with calm persistence rather than force. Gentle firmness will move mountains.',
      reflectionQuestion: 'Where can I replace tension and self-criticism with patient, steady courage?',
    },
  },

  9: {
    id: 9,
    roman: 'IX',
    elementKey: 'earth',
    element: { zh: '土元素', en: 'Earth', icon: '🌿' },
    astrology: { zh: '處女座', en: 'Virgo' },
    archetype: { zh: '提燈智者', en: 'The Wise Seeker' },
    yesNo: { zh: '正位：暫緩（需要獨處沉澱再決定）｜逆位：別再過度封閉自己', en: 'Upright: Pause and reflect | Reversed: Step back into connection' },
    zh: {
      subtitle: '提燈獨行，在靜默與沉澱中照見人生方向',
      keywordsUpright: ['深度內省', '獨處沉澱', '追尋真理', '智者指引', '精進專研', '心靈清明'],
      keywordsReversed: ['過度孤立', '逃避人群', '寂寞封閉', '鑽牛角尖', '拒絕協助', '迷失方向'],
      overview: '隱士選擇暫時退離熱鬧的人群，獨自登上寧靜的高峰。這不是消極逃避，而是為了在資訊爆炸與他人期待之外，重新聽見自己的靈魂聲音。當內在之燈亮起，你不必看清整座山，只要看見腳下的下一步就夠了。',
      symbolism: '長者手中的提燈內閃耀著六芒星（所羅門之星），象徵智慧與真理之光，只照亮前方幾步路，提醒我們一步一腳印；左手的長杖象徵歷練帶來的穩固支撐；樸素的灰袍代表不張揚的謙遜與純粹；腳下覆雪的山巔則象徵高處不勝寒卻無比清明的視角。',
      uprightMeaning: '正位隱士邀請你放慢腳步、減少無效社交，給自己一段高質量的獨處、閱讀、深度思考或專業精進期。答案不在外面的熱鬧裡，而在你靜下心來梳理過往經驗的時刻；也代表可能遇見低調卻極具智慧的前輩指點。',
      reversedMeaning: '逆位隱士提醒「沉澱過頭就成了封閉」。你可能因為受過傷而把自己鎖在殼裡、拒絕親友的關心與協助，或一個人反覆鑽牛角尖越想越焦慮。適時走出房間，讓陽光與信任的人走進來。',
      love: {
        upright: '需要個人空間來釐清自己真正想要的關係。單身者正享受自我成長、不願將就；有伴侶者適合各自保留一點喘息空間，再展開深層心靈對話。',
        reversed: '容易感到孤獨、冷戰或把心事全吞在肚子裡，讓伴侶覺得難以靠近。主動敞開心扉，別讓沉默拉開距離。',
      },
      career: {
        upright: '非常適合獨立研究、寫作、技術深耕、策略覆盤或低調準備轉型。專注把一件事情做到極致，遠勝過四處應酬。',
        reversed: '單打獨鬥容易陷入盲點，或在團隊中被邊緣化。適時向同事或導師請教，能幫你快速打破卡關。',
      },
      finance: {
        upright: '傾向極簡務實的生活態度，降低不必要的物慾開銷，專注把錢花在進修與長遠安全感上。',
        reversed: '避免因過度保守或忽視市場變化而停滯，也別獨自硬扛財務困擾，可諮詢專業規劃。',
      },
      advice: '關掉外界的比較與雜音。今晚留一點安靜的時間給自己，你只需要照亮眼前的下一步。',
      reflectionQuestion: '如果把外界的期待與熱鬧都暫時靜音，我最真實想走的路會指向哪裡？',
    },
    en: {
      subtitle: 'Carrying your own lantern—finding clarity in solitude and reflection',
      keywordsUpright: ['Introspection', 'Solitude', 'Inner Guidance', 'Wisdom', 'Soul-Searching', 'Focus'],
      keywordsReversed: ['Isolation', 'Loneliness', 'Withdrawal', 'Overthinking', 'Refusing Help', 'Stagnation'],
      overview: 'The Hermit intentionally steps back from the clamor of the crowd to climb a quiet peak. Solitude here is not loneliness—it is the sacred space where clarity, discernment, and genuine wisdom take root.',
      symbolism: 'His lantern holds a glowing six-pointed star illuminating only the next few steps—teaching trust in gradual clarity; his staff represents earned experience; his simple grey cloak reflects humility; and the snowy summit signifies elevated perspective.',
      uprightMeaning: 'Upright, slow down and carve out intentional quiet for study, reflection, or strategic review. Meaningful answers—and sometimes a wise, understated mentor—arrive when you stop rushing.',
      reversedMeaning: 'Reversed, healthy solitude may have tipped into isolation, stubborn self-reliance, or spiraling overthinking. Open the door and let supportive people back in.',
      love: {
        upright: 'A period of honest self-reflection about what you truly need in love, or valuing quiet emotional depth over superficial excitement.',
        reversed: 'Emotional walls, silent withdrawal, or feeling lonely even inside a relationship. Share what is on your heart.',
      },
      career: {
        upright: 'Ideal for deep focus, research, craftsmanship, writing, or thoughtfully evaluating your next career chapter.',
        reversed: 'Working in a silo may create blind spots. Reach out for fresh feedback or collaboration.',
      },
      finance: {
        upright: 'Mindful minimalism—cutting noise spending and prioritizing quiet, long-term security.',
        reversed: 'Don’t avoid looking at your finances or carry stress entirely alone; seek sound advice.',
      },
      advice: 'Unplug from external noise long enough to hear your own wisdom. You only need enough light for the very next step.',
      reflectionQuestion: 'What clarity emerges when I step away from everyone else’s opinions?',
    },
  },

  10: {
    id: 10,
    roman: 'X',
    elementKey: 'fire',
    element: { zh: '火元素', en: 'Fire', icon: '🔥' },
    astrology: { zh: '木星', en: 'Jupiter' },
    archetype: { zh: '命運轉輪', en: 'The Turning Cycle' },
    yesNo: { zh: '正位：是（時來運轉、順勢把握）｜逆位：暫時遇阻（耐心等待下波週期）', en: 'Upright: Yes (Favorable turn) | Reversed: Temporary delay (Wait out the dip)' },
    zh: {
      subtitle: '時來運轉，順應生命週期迎接命運的轉折點',
      keywordsUpright: ['命運轉折', '好運降臨', '週期更迭', '把握契機', '業力循環', '順勢而為'],
      keywordsReversed: ['短暫低谷', '抗拒改變', '時機未到', '重複課題', '突發變數', '失控感'],
      overview: '命運之輪是整副大阿爾卡納的正中央樞紐，象徵宇宙永恆運轉的法則：高峰不會永遠停留，低谷也終將過去。人生總有些超出個人算計的契機與巧合，唯有保持彈性、順勢乘風，才能抓住命運遞來的轉折。',
      symbolism: '中央巨輪刻有鍊金術元素符號與「TARO／ROTA（輪迴）」字母，象徵萬物循環不息；輪緣上的阿努比斯、蛇與頂端持劍的獅身人面像代表起落交替與在變動中保持清醒；四角雲端的四活物（人、鷹、獅、牛）呼應固定星座與穩定核心，提醒你：外境再轉，內心依然可以有定點。',
      uprightMeaning: '正位命運之輪是強烈的「轉運與機會」徵兆！停滯已久的局面即將迎來意外轉機、關鍵貴人或意想不到的好消息。別死守舊計畫，當風向轉變時，果斷順勢上車將事半功倍。',
      reversedMeaning: '逆位命運之輪常代表暫時的延遲、計畫趕不上變化，或你正再次遇到似曾相識的人生模式。這不是厄運降臨，而是宇宙在問你：「同樣的課題又轉回來了，這次你願意換個方式回應嗎？」',
      love: {
        upright: '充滿命中註定感的邂逅或關係迎來關鍵突破！單身者容易在意外場合遇見有緣人；有伴侶者將跨入全新的相處階段。',
        reversed: '可能反覆陷入相似的情感循環或因外在變動影響進度。打破舊習慣、改變互動模式，就能扭轉輪盤方向。',
      },
      career: {
        upright: '產業風口、突然出現的職缺、調動或跨界合作機會降臨。保持敏捷度，勇於接下看似偶然卻能放大格局的任務。',
        reversed: '專案時程延誤或大環境變動影響原本佈局。與其抱怨不可控因素，不如趁低潮期修煉實力、靜待下一波順風。',
      },
      finance: {
        upright: '財運迎來向上轉折，可能有額外獎金、偏財運或投資週期回暖，但仍應見好就收、做好資產分配。',
        reversed: '市場波動較大，切忌在情緒低落時急著翻本或做高槓桿操作，保留現金彈性等待局勢明朗。',
      },
      advice: '你無法控制潮汐何時漲退，但你可以學會衝浪。保持開放與彈性，把每一次變動都當成升級的契機。',
      reflectionQuestion: '我生命中最近反覆出現的相同情境，正邀請我打破哪一個舊模式？',
    },
    en: {
      subtitle: 'The wheel turns—embrace shifting cycles and pivotal luck',
      keywordsUpright: ['Turning Point', 'Good Fortune', 'Destiny', 'Cycles', 'Opportunity', 'Flow'],
      keywordsReversed: ['Temporary Setback', 'Resisting Change', 'Repeating Cycles', 'Delays', 'Unexpected Shifts', 'Timing'],
      overview: 'Positioned at the midpoint of the Major Arcana, the Wheel of Fortune teaches the law of cycles: no winter lasts forever, and change is life’s most reliable constant. Staying centered while adapting swiftly lets you ride fate’s momentum.',
      symbolism: 'The spinning wheel inscribed with TARO/ROTA and alchemical glyphs represents eternal cycles; rising and falling figures around its rim mark life’s ebb and flow; and the four winged creatures in the corners represent steady awareness amid constant motion.',
      uprightMeaning: 'Upright, expect a lucky break, timely synchronicity, or overdue momentum shifting in your favor. Stay agile and seize unexpected openings when they appear.',
      reversedMeaning: 'Reversed, temporary delays or recurring life patterns are asking for attention. Stop fighting inevitable change—notice what repeating cycle you can consciously break now.',
      love: {
        upright: 'Fated meetings, refreshing breakthroughs, or a relationship entering an exciting new chapter.',
        reversed: 'Repeating old relationship patterns or timing hiccups. Consciously choose a new response to shift the cycle.',
      },
      career: {
        upright: 'Favorable timing, sudden openings, or market shifts playing to your advantage. Move nimbly.',
        reversed: 'External delays or restructuring outside your control. Stay adaptable and use the pause wisely.',
      },
      finance: {
        upright: 'An upward swing in fortune, bonuses, or opportune cycles—remember to save during high tide.',
        reversed: 'Volatility calls for patience. Avoid chasing losses and keep reserves liquid.',
      },
      advice: 'Anchor yourself at the quiet center of the wheel. Stay flexible and ride the turning tide with grace.',
      reflectionQuestion: 'What recurring pattern in my life am I finally ready to respond to differently?',
    },
  },

  11: {
    id: 11,
    roman: 'XI',
    elementKey: 'air',
    element: { zh: '風元素', en: 'Air', icon: '🌬️' },
    astrology: { zh: '天秤座', en: 'Libra' },
    archetype: { zh: '真理衡平者', en: 'The Arbiter of Truth' },
    yesNo: { zh: '正位：視事實與誠信而定（公道終將站在你這邊）｜逆位：否（失衡或不公）', en: 'Upright: Fair outcome (Yes if earned) | Reversed: No (Imbalance or bias)' },
    zh: {
      subtitle: '因果不爽，以清醒理性與誠信換取真正的公平',
      keywordsUpright: ['公平正義', '客觀真相', '因果回報', '法律契約', '清晰決斷', '承擔責任'],
      keywordsReversed: ['偏頗失衡', '逃避責任', '不公對待', '自欺欺人', '合約疏漏', '標準雙重'],
      overview: '正義牌代表清晰、誠實與因果法則：你過去種下什麼因，如今就會收穫相應的果。這裡沒有情緒勒索，也沒有僥倖漏洞，只有對事實的尊重、對承諾的負責，以及對自己與他人都保持同樣的公允。',
      symbolism: '正襟危坐的女神左手持天秤，象徵理性權衡各方事實與情感；右手高舉筆直雙刃劍，象徵真相雖犀利卻一視同仁，能斬斷模糊與虛偽；沒有蒙眼代表她睜大雙眼看清所有細節，做出全然清醒的裁決。',
      uprightMeaning: '正位正義意味真相將水落石出，公平的結果正在到來。若你一直秉持誠信努力，此刻將得到應有的肯定與補償；涉及法律、合約、談判、評審或重要決定時，請完全以客觀證據與白紙黑字為準。',
      reversedMeaning: '逆位正義提醒你檢視是否存在「不對等或逃避」。可能是外在制度或他人對你不公，也可能是你自己正在逃避某個事實、合理化過錯，或陷入過度自責與雙重標準。唯有誠實面對，天秤才能重新歸位。',
      love: {
        upright: '追求平等尊重、付出對等的成熟關係，或正式登記結婚、簽署協議。坦誠溝通彼此需求，關係會更穩固透明。',
        reversed: '關係中出現付出嚴重失衡、互相指責或逃避面對核心問題。停止翻舊帳，誠實檢視雙方各自該負的責任。',
      },
      career: {
        upright: '績效考核、法務合約、談判協商與公平競爭皆有利。只要證據充分、紀錄清楚，你的專業貢獻會獲得公正評價。',
        reversed: '注意合約條文陷阱、職場權責不清或偏頗評價。保留書面紀錄，必要時理性維護自身權益。',
      },
      finance: {
        upright: '適合處理稅務、帳目清算、合約簽訂與合理分潤。財務上講求收支平衡與合法合規，踏實付出即有對等回報。',
        reversed: '避免財務帳目模糊、拖延繳款或輕信口頭承諾。所有金錢往來務必白紙黑字寫清楚。',
      },
      advice: '用最客觀的標準檢視現況：對自己誠實，對他人公允，做那個多年後回頭看依然問心無愧的決定。',
      reflectionQuestion: '在這件事裡，如果我完全放下偏見與藉口，最客觀的真相是什麼？',
    },
    en: {
      subtitle: 'Cause and effect—clarity, accountability, and fair balance',
      keywordsUpright: ['Justice', 'Truth', 'Fairness', 'Accountability', 'Legal Matters', 'Balance'],
      keywordsReversed: ['Unfairness', 'Bias', 'Avoided Accountability', 'Dishonesty', 'Imbalance', 'Dispute'],
      overview: 'Justice embodies integrity, clear-eyed truth, and the law of cause and effect. What you have sown with honesty returns in fair measure; every decision now calls for impartiality and responsibility.',
      symbolism: 'Seated upright with open eyes—seeing facts without illusion—she holds balanced scales in one hand to weigh truth fairly, and an upright double-edged sword in the other to cut cleanly through confusion and half-truths.',
      uprightMeaning: 'Upright, Justice brings fair resolutions, clear contracts, and well-deserved outcomes. Base major choices on verified facts rather than impulse, and honor your commitments cleanly.',
      reversedMeaning: 'Reversed, watch for bias, uneven arrangements, or dodging uncomfortable truth. Check whether you are being unfair to yourself—or overlooking something you need to own.',
      love: {
        upright: 'Balanced, mutually respectful partnership, honest agreements, or formalizing a commitment.',
        reversed: 'One-sided effort, keeping score, or avoiding accountability. Re-establish fairness through direct truth.',
      },
      career: {
        upright: 'Favorable for contracts, legal reviews, evaluations, and merit-based recognition. Document everything cleanly.',
        reversed: 'Watch for unclear scopes, workplace politics, or lopsided deals. Protect your terms in writing.',
      },
      finance: {
        upright: 'Time to balance books, settle taxes or obligations, and make transparent, equitable deals.',
        reversed: 'Double-check fine print and avoid informal money agreements lacking clear records.',
      },
      advice: 'Choose radical honesty and balanced fairness—integrity today prevents regret tomorrow.',
      reflectionQuestion: 'If I looked at this situation with complete impartiality, what truth would stand out?',
    },
  },

  12: {
    id: 12,
    roman: 'XII',
    elementKey: 'water',
    element: { zh: '水元素', en: 'Water', icon: '💧' },
    astrology: { zh: '海王星', en: 'Neptune' },
    archetype: { zh: '逆視覺悟者', en: 'The Perspective Shifter' },
    yesNo: { zh: '正位：暫緩（換個角度看再行動）｜逆位：別再無謂拖延，該鬆手了', en: 'Upright: Pause (Shift perspective) | Reversed: Stop stalling and release' },
    zh: {
      subtitle: '主動暫停，顛倒看世界反而看見豁然開朗的出路',
      keywordsUpright: ['換位思考', '主動暫停', '放下執著', '策略犧牲', '靜候時機', '靈性覺悟'],
      keywordsReversed: ['無謂拖延', '停滯不前', '白白犧牲', '抗拒放下', '陷入僵局', '受害心態'],
      overview: '倒吊人提醒我們一個反直覺的智慧：「當所有硬推的方法都行不通時，停止用力本身就是解法。」他並非被迫受苦，而是自願倒掛在生命之樹上，透過徹底顛倒原本的視角，看穿困住自己的盲點。',
      symbolism: '男子以單腳懸掛於生出嫩葉的 T 字木架上，象徵這段停滯期其實正在暗中孕育新生；另一腳交叉成數字 4 的形狀代表內在安定；頭頂散發金色光環且神情平靜，證明他並未陷入絕望，而是在靜默中獲得深刻的頓悟。',
      uprightMeaning: '正位倒吊人表示現在正處於「等待與轉換視角」的過渡期。急著催促結果只會徒增焦慮，不如趁這段留白重新審視目標、放下過時的執念，或為了更長遠的價值做出有意識的取捨。',
      reversedMeaning: '逆位倒吊人警示兩種卡關：一是你一直在忍耐一段沒有回報的付出，把自己困在委屈的犧牲者角色裡；二是明明已經思考夠久了，卻依然用「再等等」當藉口拖延必要的決定。現在該讓自己落地前行了。',
      love: {
        upright: '感情進入冷靜觀察期，或需要站在對方的處境重新理解彼此。別急著逼對方給答案，放下控制反而能看清真相。',
        reversed: '停止在單方面消耗、委屈求全的關係中原地打轉。如果一段等待早已沒有意義，勇敢鬆手才能迎來新生。',
      },
      career: {
        upright: '專案暫時卡關、審批延遲或處於職涯盤整期。趁機跳脫舊思維，用顛覆常規的角度重新設計方案，往往能找到妙解。',
        reversed: '避免無限期觀望而錯失轉職或改革時機，也別在吃力不討好的位置上默默消耗熱情。',
      },
      finance: {
        upright: '暫時按兵不動、延後大額消費或重新檢視投資邏輯。有時「不操作」反而是最聰明的避險。',
        reversed: '別再死抱長期套牢卻毫無前景的標的，或一直猶豫不決錯失調整資產結構的機會。',
      },
      advice: '暫時把「一定要照我原本想的發生」這個念頭放下，換個角度看眼前的停頓，你會發現它其實在保護你。',
      reflectionQuestion: '如果把眼前這件讓我卡住的事「倒過來看」，它其實在教會我什麼？',
    },
    en: {
      subtitle: 'Sacred pause—seeing the world upside down reveals the hidden door',
      keywordsUpright: ['New Perspective', 'Surrender', 'Pause', 'Letting Go', 'Enlightenment', 'Mindful Sacrifice'],
      keywordsReversed: ['Stalling', 'Martyrdom', 'Resistance', 'Deadlock', 'Indecision', 'Wasted Effort'],
      overview: 'The Hanged Man teaches a paradoxical truth: when pushing harder stops working, deliberate stillness becomes your breakthrough. By voluntarily inverting your viewpoint, illusions dissolve and fresh insight appears.',
      symbolism: 'Suspended calmly by one foot from a living, sprouting tree, his crossed leg forms a serene figure four; the radiant halo around his head reveals voluntary insight rather than defeat—growth is quietly taking root during the pause.',
      uprightMeaning: 'Upright, resist the urge to force immediate results. Use this temporary suspension to reframe the problem, release outdated attachments, or make a strategic trade-off for a greater future gain.',
      reversedMeaning: 'Reversed, you may be trapped in needless self-sacrifice or stalling on a decision you already know you must make. Release the martyr stance and step back into motion.',
      love: {
        upright: 'A reflective pause to understand your partner’s viewpoint or wait patiently rather than forcing an ultimatum.',
        reversed: 'Stop putting your own heart on hold for someone who isn’t meeting you halfway.',
      },
      career: {
        upright: 'Temporary delays invite unconventional thinking—reimagine your approach instead of forcing the old script.',
        reversed: 'End analysis paralysis or draining, thankless obligations that keep your career stuck.',
      },
      finance: {
        upright: 'Hold off on major moves and review your strategy from a fresh angle before committing capital.',
        reversed: 'Cut sunk-cost attachments that quietly drain your resources.',
      },
      advice: 'Release the grip on how things "must" unfold. A deliberate pause and fresh viewpoint will unlock what force cannot.',
      reflectionQuestion: 'What stubborn assumption can I flip upside down to see a completely new solution?',
    },
  },

  13: {
    id: 13,
    roman: 'XIII',
    elementKey: 'water',
    element: { zh: '水元素', en: 'Water', icon: '💧' },
    astrology: { zh: '天蠍座', en: 'Scorpio' },
    archetype: { zh: '蛻變重生者', en: 'The Transformer' },
    yesNo: { zh: '正位：舊篇結束、新篇開啟｜逆位：否（抗拒必要改變只會拉長痛苦）', en: 'Upright: End of old chapter, yes to renewal | Reversed: No (Resisting change prolongs pain)' },
    zh: {
      subtitle: '落葉歸根，唯有讓過時的舊殼退場，黎明才會真正升起',
      keywordsUpright: ['徹底轉化', '自然結束', '斷捨離', '脫胎換骨', '告別過去', '迎向重生'],
      keywordsReversed: ['抗拒改變', '緊抓過去', '恐懼放手', '停滯腐朽', '緩慢內化', '難以割捨'],
      overview: '死神是塔羅中最常被誤解、卻最具療癒與進化力量的牌。它幾乎不代表字面上的肉體死亡，而是象徵「生命週期的自然謝幕與徹底蛻變」——就像毛毛蟲必須告別舊殼才能化蝶，唯有清空不再適合你的關係、習慣或身分，新生才有空間進駐。',
      symbolism: '身穿黑甲的騎士騎乘白馬，象徵蛻變無可阻擋卻出於純粹淨化；黑色旗幟上的五瓣白玫瑰代表超越生死的永恆與重生；不論君王或平民都必須面對改變，提醒我們放下執念；遠方兩座高塔之間緩緩升起的金色朝陽，更明確宣告：黑夜之後必有嶄新的黎明。',
      uprightMeaning: '正位死神宣告一段明顯的結束與重大轉型。可能是結束一段消耗的關係、離開不再成長的工作、徹底改掉舊習慣，或完成心理上的重大告別。別害怕失去，你正在把生命騰出來給更好的下一章。',
      reversedMeaning: '逆位死神顯示你心裡其實明白某件事已經走到盡頭，卻因為留戀熟悉感或害怕未知而遲遲不肯放手，結果反而讓自己陷入漫長的內耗。順著改變的浪潮走，遠比死抓著過去輕鬆。',
      love: {
        upright: '關係迎來重大轉型：要麼徹底放下過去模式、以全新方式重新相愛，要麼和平告別不再合適的緣分，讓自己重獲自由。',
        reversed: '難以割捨舊情、反覆糾纏或明知彼此已變卻勉強維持表面和平。誠實面對現況，才能真正開始療癒。',
      },
      career: {
        upright: '強烈的轉職、轉型、結束舊專案或重塑專業定位的訊號。勇敢告別沒有發展空間的舊跑道，新機會就在轉角。',
        reversed: '因害怕變動而硬撐在令你精疲力竭的崗位上，或拖延早該淘汰的工作方式。主動求變比被動淘汰更有主導權。',
      },
      finance: {
        upright: '徹底清理舊債務、停掉無效訂閱與虧損項目，重整財務體質後將迎來更清爽健康的起點。',
        reversed: '避免死守虧損資產或逃避處理財務缺口，果斷止血才能止損重生。',
      },
      advice: '溫柔而堅定地向不再屬於你未來的事物道別。每一次徹底的清空，都是在為新生命開路。',
      reflectionQuestion: '我生命中哪一件早已完成階段性任務的人事物，現在是時候感謝並放手了？',
    },
    en: {
      subtitle: 'Autumn clears the branch so spring can genuinely arrive',
      keywordsUpright: ['Transformation', 'Closure', 'Renewal', 'Rebirth', 'Letting Go', 'Transition'],
      keywordsReversed: ['Fear of Change', 'Clinging to the Past', 'Stagnation', 'Delayed Closure', 'Inner Resistance', 'Slow Transition'],
      overview: 'The most misunderstood card in tarot, Death rarely denotes literal demise—it signifies profound transformation and natural closure. Just as leaves must fall for new spring growth, releasing what has run its course clears space for rebirth.',
      symbolism: 'The armored rider on a white horse symbolizes inevitable yet purifying renewal; the white mystic rose on the black banner represents immortality beyond form; and the rising sun between twin towers on the horizon promises a luminous new dawn.',
      uprightMeaning: 'Upright, an outdated chapter, habit, role, or dynamic is closing cleanly. Honor what it taught you, release it without clinging, and welcome the powerful renewal already rising on the horizon.',
      reversedMeaning: 'Reversed, holding onto something that has already ended creates unnecessary exhaustion. Surrender the fear of change—evolution is far gentler when you cooperate with it.',
      love: {
        upright: 'A relationship either sheds old baggage to evolve deeply, or reaches an honest, liberating closure.',
        reversed: 'Holding onto past heartbreak or staying in an outgrown dynamic out of habit rather than love.',
      },
      career: {
        upright: 'Pivotal career reinvention, leaving an unfulfilling role, or phasing out obsolete projects for fresh growth.',
        reversed: 'Delaying a needed transition out of fear of the unknown. Proactive reinvention empowers you.',
      },
      finance: {
        upright: 'Clear away dead expenses, restructure debt, and reset your financial strategy cleanly.',
        reversed: 'Refusing to cut ongoing losses or adjust outdated money habits prolongs strain.',
      },
      advice: 'Say a graceful goodbye to what has finished its season—your next chapter needs the room.',
      reflectionQuestion: 'What outgrown chapter am I still holding onto that is quietly blocking my renewal?',
    },
  },

  14: {
    id: 14,
    roman: 'XIV',
    elementKey: 'fire',
    element: { zh: '火元素', en: 'Fire', icon: '🔥' },
    astrology: { zh: '射手座', en: 'Sagittarius' },
    archetype: { zh: '和諧鍊金師', en: 'The Harmonizer' },
    yesNo: { zh: '正位：是（循序漸進、恰到好處）｜逆位：先調整失衡的節奏', en: 'Upright: Yes (Steady balance) | Reversed: Rebalance before proceeding' },
    zh: {
      subtitle: '剛柔並濟，在耐心調和中煉出最圓融的解方',
      keywordsUpright: ['平衡和諧', '耐心調和', '身心療癒', '中庸之道', '融會貫通', '細水長流'],
      keywordsReversed: ['失去平衡', '急躁過度', '極端反應', '內在衝突', '缺乏節制', '步調紊亂'],
      overview: '經歷死神的蛻變之後，節制牌帶來溫潤的修復與整合。它就像高明的鍊金術師，不走極端、不急於求成，而是把看似相反的元素——感性與理性、工作與休息、自己與他人——調和成恰如其分的黃金比例。',
      symbolism: '長著雙翼的天使將水在兩個聖杯間斜向流動不灑落一滴，象徵不同能量與觀點的完美融合；一腳踏在陸地、一腳浸於水中，代表同時扎根現實與連結潛意識；遠方山徑通往升起的金色皇冠，意味平穩踏實的步伐終將引領你走向圓滿。',
      uprightMeaning: '正位節制帶來平靜、療癒與順利的磨合。現在非常適合修復關係、調理健康、整合不同團隊的意見，或以穩定節奏推進中長期目標。慢一點沒關係，穩健與平衡才是此時最大的加速器。',
      reversedMeaning: '逆位節制提醒你「某個地方過度用力或失衡了」。你可能作息紊亂、飲食過量、情緒大起大落，或在工作與生活間嚴重傾斜。別再走全有或全無的極端，先把基本節奏調回舒服的頻率。',
      love: {
        upright: '細水長流、彼此包容與深度契合的溫暖時期。過去的誤會容易和平化解，雙方的生活節奏與價值觀漸趨協調。',
        reversed: '互動容易因急躁、冷熱不均或步調不一產生摩擦。先冷靜下來聽懂對方真正的需求，別在氣頭上說狠話。',
      },
      career: {
        upright: '跨領域整合、團隊協作與談判雙贏運勢極佳。你能在不同立場間找到折衷妙方，專案平穩推進、壓力顯著減輕。',
        reversed: '工作量超載、工作與生活失衡，或團隊理念分歧難以磨合。重新調整優先順序，避免硬扛。',
      },
      finance: {
        upright: '收支平穩健康，適合採分散配置、定期定額等穩健理財方式，不貪快就能累積可觀成果。',
        reversed: '留意衝動消費、忽冷忽熱的理財行為或過度集中在單一風險標的，儘早回歸平衡配置。',
      },
      advice: '不急、不躁、不走極端。把注意力放在「剛剛好」的節奏上，時間會替你調和出最好的答案。',
      reflectionQuestion: '目前我生活中的哪兩個面向失衡了，只要微調一下就能讓我重新感到平靜？',
    },
    en: {
      subtitle: 'Sacred alchemy—blending opposites with patience and grace',
      keywordsUpright: ['Balance', 'Patience', 'Healing', 'Moderation', 'Integration', 'Harmony'],
      keywordsReversed: ['Imbalance', 'Excess', 'Impatience', 'Extremes', 'Restlessness', 'Friction'],
      overview: 'Following Death’s transformation, Temperance brings calm integration and healing. Like a master alchemist, it invites you to blend contrasting needs—ambition and rest, head and heart—into a sustainable, harmonious rhythm.',
      symbolism: 'The winged angel pours water smoothly between two cups without spilling—symbolizing skillful synthesis; one foot on land and one in water anchors both practicality and intuition; and the sunlit path ahead leads steadily toward fulfillment.',
      uprightMeaning: 'Upright, enjoy smoother cooperation, physical and emotional recovery, and steady progress. Avoid rushing; measured pacing and thoughtful compromise yield lasting results.',
      reversedMeaning: 'Reversed, something has swung too far—overwork, emotional extremes, or impatience. Pull back from all-or-nothing thinking and restore healthy daily moderation.',
      love: {
        upright: 'Gentle harmony, mutual understanding, and healing past tension into a calm, enduring bond.',
        reversed: 'Mismatched pacing or hot-and-cold moods. Slow down and meet in the middle.',
      },
      career: {
        upright: 'Smooth teamwork, diplomacy, and combining diverse skills into an innovative solution.',
        reversed: 'Work-life imbalance or conflicting priorities. Re-center your schedule before burnout hits.',
      },
      finance: {
        upright: 'Balanced budgets and diversified, steady investing build durable security.',
        reversed: 'Curb all-or-nothing spending or unbalanced risk exposure.',
      },
      advice: 'Choose steady moderation over frantic extremes. Patient blending creates magic that lasts.',
      reflectionQuestion: 'Where in my daily life have I pushed too far to one extreme, and how can I gently restore balance?',
    },
  },

  15: {
    id: 15,
    roman: 'XV',
    elementKey: 'earth',
    element: { zh: '土元素', en: 'Earth', icon: '🌿' },
    astrology: { zh: '摩羯座', en: 'Capricorn' },
    archetype: { zh: '陰影試煉者', en: 'The Shadow Mirror' },
    yesNo: { zh: '正位：謹慎三思（留意執念與代價）｜逆位：是（掙脫束縛、重獲自由）', en: 'Upright: Caution (Check attachments) | Reversed: Yes (Breaking free)' },
    zh: {
      subtitle: '直視誘惑與執念——你頸上的鎖鏈，其實比你以為的鬆得多',
      keywordsUpright: ['慾望誘惑', '執念束縛', '成癮依賴', '物質執著', '陰影面', '權力試探'],
      keywordsReversed: ['覺醒解脫', '掙脫控制', '戒除惡習', '看清真相', '重掌主權', '療癒依附'],
      overview: '惡魔牌照見人性最真實的渴望、恐懼與執著：對金錢的焦慮、對情感的佔有、對即時快感的依賴，或為了安全感而委屈求全。這張牌最震撼的啟示在於——困住我們的往往不是外在的惡魔，而是我們自己不願摘下的鎖鏈。',
      symbolism: '黑暗寶座上的惡魔象徵物質誘惑與恐懼執念；被拴在底座的男女表情無奈，但仔細一看，套在他們頸上的鐵環其實寬鬆得足以自行取下，象徵「只要你願意覺醒，隨時都能重獲自由」；身後的火焰與葡萄則象徵激情與享樂的雙面刃。',
      uprightMeaning: '正位惡魔提醒你保持高度覺察：目前可能存在讓你欲罷不能卻悄悄消耗你的關係、習慣、消費慾望或高壓條件。誠實面對自己正在貪戀或害怕失去什麼，看清代價，你就不會被它操控。',
      reversedMeaning: '逆位惡魔是非常正向的解放訊號！你開始看透一段有毒關係、成癮習慣、情緒勒索或限制性信念的本質，並準備好摘下鎖鏈、奪回人生的主導權。',
      love: {
        upright: '強烈的肉體與情感吸引力，但也可能伴隨佔有欲、控制、嫉妒或明知不健康卻難以抽離的糾纏。享受熱情之餘，務必守住自我尊嚴。',
        reversed: '從不健康的依附、曖昧拉扯或情感操控中清醒過來，重建平等健康的界線，或勇敢離開消耗自己的關係。',
      },
      career: {
        upright: '可能有高薪卻極度耗損身心的機會，或因害怕失去現有待遇而不敢離開不快樂的環境。看清合約條件與隱性代價。',
        reversed: '擺脫職場情緒勒索、過度加班文化或自我設限，開始為自己爭取更健康自主的工作型態。',
      },
      finance: {
        upright: '對金錢的野心與物慾高漲，同時也要嚴防過度消費、卡債循環、賭博投機或被高利誘惑蒙蔽雙眼。',
        reversed: '戒除衝動消費與不健康金錢習慣的好時機，積極清理債務、重奪財務自由。',
      },
      advice: '誠實問自己：「這件事到底是我掌控它，還是它正在掌控我？」記住，打開鎖鏈的鑰匙一直在你手裡。',
      reflectionQuestion: '哪一個習慣、關係或恐懼，讓我誤以為自己別無選擇，其實我隨時可以轉身離開？',
    },
    en: {
      subtitle: 'Face temptation and shadow—the chains are looser than they look',
      keywordsUpright: ['Attachment', 'Temptation', 'Shadow Self', 'Materialism', 'Dependency', 'Control'],
      keywordsReversed: ['Liberation', 'Breaking Free', 'Reclaiming Power', 'Detachment', 'Awareness', 'Recovery'],
      overview: 'The Devil acts as an honest mirror to our cravings, fears, and unhealthy attachments—whether compulsive habits, toxic dynamics, or golden handcuffs. Its most empowering secret: the chains binding us are far looser than fear makes them seem.',
      symbolism: 'Two figures stand chained before the horned shadow, yet the collars around their necks hang loose enough to slip off at any moment—revealing that freedom begins the instant you stop surrendering your agency.',
      uprightMeaning: 'Upright, notice where immediate pleasure, fear of scarcity, or obsession is quietly running your choices. Name the hidden cost clearly so you stay in charge rather than being controlled.',
      reversedMeaning: 'Reversed, a powerful awakening is underway! You are recognizing unhealthy loops, toxic ties, or limiting beliefs and stepping decisively back into freedom.',
      love: {
        upright: 'Intense magnetic chemistry, yet watch for jealousy, possessiveness, or staying hooked in a draining cycle.',
        reversed: 'Healing codependency, setting clear boundaries, or walking away cleanly from manipulative patterns.',
      },
      career: {
        upright: 'Beware golden handcuffs—lucrative offers with heavy hidden strings, or staying solely out of fear.',
        reversed: 'Reclaiming autonomy from toxic work dynamics or self-sabotaging habits.',
      },
      finance: {
        upright: 'Heightened material ambition—stay disciplined against debt traps, compulsive buying, or risky greed.',
        reversed: 'Breaking bad spending loops and steadily regaining control of your financial independence.',
      },
      advice: 'Look honestly at what hooks you. The moment you realize you hold the key, the spell breaks.',
      reflectionQuestion: 'Where have I convinced myself I have no choice when I could actually slip the chain off today?',
    },
  },

  16: {
    id: 16,
    roman: 'XVI',
    elementKey: 'fire',
    element: { zh: '火元素', en: 'Fire', icon: '🔥' },
    astrology: { zh: '火星', en: 'Mars' },
    archetype: { zh: '破妄覺醒者', en: 'The Great Awakening' },
    yesNo: { zh: '正位：否（原有假象將被打破，重建更真實的基礎）｜逆位：延遲衝擊（儘早主動調整）', en: 'Upright: No (Old illusion breaks to rebuild truth) | Reversed: Soften the shift proactively' },
    zh: {
      subtitle: '雷霆破妄，震碎搖搖欲墜的假象，讓真實重新站立',
      keywordsUpright: ['突發劇變', '真相揭露', '打破假象', '徹底覺醒', '推倒重來', '結構崩解'],
      keywordsReversed: ['緩衝變局', '內在震盪', '恐懼改變', '勉強支撐', '避免危機', '延遲爆發'],
      overview: '高塔往往讓人第一眼心驚，但它的本質其實是一場「強制性的真相大掃除」。只有建立在虛假承諾、自我欺騙或不穩地基上的高牆才會被雷擊垮；當舊殼瞬間瓦解，你反而從長期隱忍的危機中徹底解脫，獲得重建真實人生的機會。',
      symbolism: '閃電精準劈落高塔頂端的金色皇冠，象徵膨脹的傲慢與脆弱的假象終被真理擊碎；從高塔躍出的人們雖一時慌亂，卻也離開了即將傾頹的牢籠；黑夜中綻放的火花則象徵混亂過後的清明與靈光乍現。',
      uprightMeaning: '正位高塔預告突如其來的變化、真相曝光或原有計畫被迫大幅改寫。當下或許令人震撼，但請相信「破而後立」——與其拼命修補已經崩塌的舊結構，不如趁此看清現實，在更穩固真實的土地上重新開始。',
      reversedMeaning: '逆位高塔表示危機感其實已存在一陣子，你可能正拼命維持表面平靜、延緩爆發，或者這場震盪主要發生在你的內心觀念重組而非外在巨變。主動拆掉不合適的舊安排，就能大幅減輕衝擊。',
      love: {
        upright: '長期掩蓋的秘密或核心矛盾突然攤開，可能導致關係劇烈爭執或分手，但也可能是徹底打破假象、重新坦誠相待的轉捩點。',
        reversed: '避免為了維持和平而繼續粉飾太平，趁問題還在可控範圍內主動溝通修正，能避免更大的決裂。',
      },
      career: {
        upright: '公司組織劇變、專案臨時喊卡或突發職涯轉折。保持冷靜與應變彈性，這次震盪反而會把你推向更適合的舞台。',
        reversed: '已察覺職場或商業模式隱憂，提早準備備案、更新履歷或分散風險，可成功化險為夷。',
      },
      finance: {
        upright: '留意突發大額支出或市場劇烈波動，務必保有緊急預備金，切忌高槓桿操作。',
        reversed: '及早止損與修補財務漏洞，能避開原本可能發生的重大虧損。',
      },
      advice: '別為倒塌的紙牌屋哭泣。深呼吸站穩腳步，把這次震撼當作宇宙幫你清除地雷的覺醒時刻。',
      reflectionQuestion: '在我生活中，哪一個其實早已搖搖欲墜的假象，正需要我勇敢面對並重新建立？',
    },
    en: {
      subtitle: 'Lightning shatters fragile illusions so truth can stand strong',
      keywordsUpright: ['Sudden Change', 'Revelation', 'Upheaval', 'Awakening', 'Liberation', 'Rebuilding'],
      keywordsReversed: ['Averted Crisis', 'Internal Shift', 'Resisting Disruption', 'Delayed Fallout', 'Warning Sign', 'Softened Impact'],
      overview: 'Though startling at first glance, The Tower is a fiercely liberating force of truth. Lightning only destroys structures built on denial, shaky foundations, or false security—clearing the rubble so you can rebuild on solid ground.',
      symbolism: 'A bolt of truth strikes the gilded crown atop the rigid tower, shattering ego and illusion; escaping the crumbling walls feels shocking in the moment, yet frees you from a narrow fortress that could no longer hold your growth.',
      uprightMeaning: 'Upright, expect a sudden revelation, unexpected pivot, or collapse of an outdated arrangement. Do not exhaust yourself gluing broken pieces together—accept the truth swiftly and build something far more authentic.',
      reversedMeaning: 'Reversed, the shake-up is either unfolding internally as a mindset breakthrough, or you are sensing cracks early enough to dismantle weak structures proactively before a bigger storm hits.',
      love: {
        upright: 'Hidden truths erupt into the open, either breaking an unsustainable bond or forcing radical, liberating honesty.',
        reversed: 'Address brewing cracks early rather than sweeping tension under the rug.',
      },
      career: {
        upright: 'Sudden restructuring, canceled plans, or an abrupt shift that ultimately frees you for a truer path.',
        reversed: 'Heed early warning signs—prepare contingencies and diversify before disruption strikes.',
      },
      finance: {
        upright: 'Prepare for unexpected costs or sharp volatility; protect liquidity and avoid over-leverage.',
        reversed: 'Proactive course-correction now helps you sidestep a far larger financial hit.',
      },
      advice: 'Let what is false fall away cleanly. Once the dust settles, you will breathe freer than before.',
      reflectionQuestion: 'What shaky structure in my life would I be wiser to redesign honestly right now?',
    },
  },

  17: {
    id: 17,
    roman: 'XVII',
    elementKey: 'air',
    element: { zh: '風元素', en: 'Air', icon: '🌬️' },
    astrology: { zh: '水瓶座', en: 'Aquarius' },
    archetype: { zh: '星光療癒者', en: 'The Guiding Star' },
    yesNo: { zh: '正位：是（充滿希望與祝福）｜逆位：先重拾對自己與未來的信心', en: 'Upright: Yes (Hope and healing) | Reversed: Rekindle your faith first' },
    zh: {
      subtitle: '風雨過後的清朗夜空，希望、靈感與深層療癒降臨',
      keywordsUpright: ['希望之光', '靈魂療癒', '願景成真', '真誠純粹', '靈感湧現', '宇宙祝福'],
      keywordsReversed: ['信心動搖', '短暫迷惘', '自我懷疑', '靈感枯竭', '過度悲觀', '忘記初心'],
      overview: '緊接在高塔的風暴之後，星星牌如同雨過天晴後滿天繁星的寧靜夜空。它溫柔地向你保證：最艱難的時刻已經過去，傷口正在癒合，而你心裡那個真摯的夢想並非遙不可及，你正走在被星光指引的正確道路上。',
      symbolism: '赤裸跪於水畔的女子象徵毫無防備的真誠與純粹；一壺水傾入池塘滋養潛意識，另一壺水澆灌大地化為五條溪流，象徵靈感與行動同時滋養身心與現實；夜空中一顆巨大的金色八芒星與七顆小星交相輝映，代表永恆的希望與方向。',
      uprightMeaning: '正位星星是極具祝福與療癒感的好牌。無論感情修復、健康恢復、創作靈感還是長遠夢想，此刻都正朝著明亮溫柔的方向穩步前進。保持真誠、敞開心胸，宇宙正在默默為你串聯美好的機緣。',
      reversedMeaning: '逆位星星代表你最近可能因為等待太久或歷經挫折，而悄悄對未來感到灰心、懷疑自己的價值。但請記得：烏雲只是暫時遮住星光，星星本身從未消失。先照顧好疲憊的心，希望很快會重新點亮。',
      love: {
        upright: '真誠、透明、療癒人心的美好緣分。單身者走出過去陰霾、吸引靈魂頻率相合的人；有伴侶者在歷經風雨後迎來更深厚的信任與甜蜜。',
        reversed: '可能因過往情傷而對愛失去信心，或對伴侶抱持不切實際的完美幻想而感到失落。先重新學會信任自己值得被愛。',
      },
      career: {
        upright: '創意、設計、療癒、科技創新與公開展示運勢大旺。你的獨特理念將獲得共鳴，長遠職涯藍圖愈發清晰。',
        reversed: '容易陷入倦怠或懷疑努力是否白費。回頭看看當初讓你眼睛發亮的初心，並給自己一點重新充電的空間。',
      },
      finance: {
        upright: '財務狀況逐步回穩並呈現正向成長，長期佈局開始顯現希望，適合支持具有長遠意義的計畫。',
        reversed: '避免因一時焦慮做出悲觀判斷，也別因過度理想化而忽略實際數字，一步步重建安全感。',
      },
      advice: '相信自己值得擁有美好。即使此刻離終點還有一段路，抬頭看看那顆最亮的星，溫柔地繼續走下去。',
      reflectionQuestion: '即便經歷過風雨，我內心依然最渴望實現、最讓我感到靈魂發亮的夢想是什麼？',
    },
    en: {
      subtitle: 'Clear skies after the storm—hope, inspiration, and gentle renewal',
      keywordsUpright: ['Hope', 'Healing', 'Inspiration', 'Renewal', 'Authenticity', 'Serenity'],
      keywordsReversed: ['Discouragement', 'Self-Doubt', 'Disconnection', 'Creative Dry Spell', 'Pessimism', 'Fatigue'],
      overview: 'Appearing right after The Tower, The Star offers calm reassurance and deep soul restoration. The storm has cleared, healing is underway, and your most sincere aspirations are quietly aligning beneath a guiding light.',
      symbolism: 'The figure kneels unclothed in pure authenticity, pouring water both into the pool of spirit and onto the fertile earth; above her shines a radiant eight-pointed star surrounded by seven smaller stars—an enduring beacon of hope and clarity.',
      uprightMeaning: 'Upright, The Star blesses healing, creative inspiration, spiritual clarity, and long-term dreams. Stay open, genuine, and optimistic—quiet miracles unfold naturally now.',
      reversedMeaning: 'Reversed, weariness or past disappointment may have dimmed your faith. Remember that clouds only hide the stars temporarily; rest, reconnect with what inspires you, and trust your worth again.',
      love: {
        upright: 'Healing, heartfelt, and authentic love—moving past old hurt into peaceful, uplifting connection.',
        reversed: 'Guardedness from old wounds or disillusionment. Rebuild faith in love by starting with self-compassion.',
      },
      career: {
        upright: 'High creative flow, purposeful work, and growing recognition for your authentic vision.',
        reversed: 'Feeling uninspired or doubting your path; reconnect with your deeper "why" and recharge.',
      },
      finance: {
        upright: 'Steady recovery and encouraging long-term prospects; stay consistent with hopeful, practical goals.',
        reversed: 'Release financial pessimism while keeping plans grounded in realistic numbers.',
      },
      advice: 'Keep your heart open and follow what genuinely inspires you—you are moving in a blessed direction.',
      reflectionQuestion: 'What quiet dream still lights up my spirit, and what gentle step can I take toward it today?',
    },
  },

  18: {
    id: 18,
    roman: 'XVIII',
    elementKey: 'water',
    element: { zh: '水元素', en: 'Water', icon: '💧' },
    astrology: { zh: '雙魚座', en: 'Pisces' },
    archetype: { zh: '夢境行者', en: 'The Navigator of Shadows' },
    yesNo: { zh: '正位：暫不確定（迷霧未散，切勿衝動）｜逆位：迷霧漸散、真相浮現', en: 'Upright: Unclear (Wait for fog to lift) | Reversed: Clarity emerging' },
    zh: {
      subtitle: '月影婆娑，穿越恐懼與迷霧，分辨直覺與幻象',
      keywordsUpright: ['迷霧不安', '潛意識夢境', '豐富想像', '隱藏真相', '直覺考驗', '情緒起伏'],
      keywordsReversed: ['迷霧散去', '看破幻象', '釋放恐懼', '情緒明朗', '真相水落石出', '克服焦慮'],
      overview: '月亮牌帶領我們走進微光朦朧的潛意識荒野。在月光下，尋常的樹影也會看起來像張牙舞爪的怪物。這張牌提醒你：當下讓你坐立難安的，往往有一大半來自大腦補完的恐懼與不確定感，而非已經發生的災難。',
      symbolism: '清冷的月光照映著一條蜿蜒延伸至遠方的小徑；從水池爬出的螯蝦象徵深層潛意識與原始不安浮上水面；道路兩旁對月吠叫的馴犬與野狼象徵文明理性與原始恐懼的拉扯；兩座遙望的石塔則是通往未知的關口——唯有保持覺知走過，才能迎向天明。',
      uprightMeaning: '正位月亮暗示局勢尚不明朗，資訊可能有盲區、誤解或過度腦補的焦慮。此時非常利於藝術創作、夢境記錄與心理探索，但凡事涉及重大承諾、簽約或感情攤牌時，建議多查證事實、別在深夜情緒最脆弱時做決定。',
      reversedMeaning: '逆位月亮代表「撥雲見日」！原本讓你猜忌不安的誤會即將解開，隱藏的資訊浮出水面，或你終於看清自己一直在害怕的其實只是過往投射。恐懼開始退潮，心境逐漸踏實。',
      love: {
        upright: '感情處於曖昧不明、容易胡思亂想或彼此缺乏透明感的時期。與其獨自揣測對方心意，不如溫和核對事實，避免被不安主導行動。',
        reversed: '誤會釐清、秘密揭開，不再被猜疑折磨。無論結果如何，看見真實都讓你比在迷霧中安心許多。',
      },
      career: {
        upright: '職場資訊不透明、專案需求模糊，或暗藏未明說的變動。務必把溝通紀錄寫清楚，同時發揮你在創意、藝術與洞察人心上的天賦。',
        reversed: '原本混亂的局勢逐漸明朗，看懂背後脈絡後便能迅速擬定對策，走出焦慮期。',
      },
      finance: {
        upright: '極易因資訊不對稱而誤判，嚴防詐騙、模糊合約與來路不明的高報酬邀約。看不懂的投資一律先觀望。',
        reversed: '看穿財務盲點或隱藏風險，及時止步並找回清晰的理財方向。',
      },
      advice: '把「事實」和「我腦中擔心的劇情」分開寫下來。穿越迷霧不需要跑得快，只需要冷靜核實每一步。',
      reflectionQuestion: '此刻讓我最不安的念頭裡，有多少是確定發生的事實，有多少只是我想像出來的恐懼？',
    },
    en: {
      subtitle: 'Walking by moonlight—separating deep intuition from anxious illusion',
      keywordsUpright: ['Illusion', 'Subconscious', 'Uncertainty', 'Dreams', 'Anxiety', 'Hidden Layers'],
      keywordsReversed: ['Clarity Returning', 'Releasing Fear', 'Truth Uncovered', 'Lifting Fog', 'Groundedness', 'Insight'],
      overview: 'The Moon draws you into the twilight landscape of dreams, instinct, and shadow. Under pale moonlight, ordinary shapes can look menacing—reminding you to distinguish genuine intuition from stories spun by fear.',
      symbolism: 'A winding path stretches into unknown hills under a luminous moon; the crayfish rising from dark water represents primal subconscious fears surfacing; the dog and wolf mirror tame logic and wild instinct; and twin towers frame the passage toward dawn.',
      uprightMeaning: 'Upright, not all facts are visible yet. Wonderful for art, dreamwork, and psychological depth, but avoid signing major deals or reacting to rumors until daylight reveals the full picture.',
      reversedMeaning: 'Reversed, the fog begins to lift! Confusion clears, hidden motives surface, and old anxieties lose their grip so you can move forward with steadier footing.',
      love: {
        upright: 'Ambiguity, mixed signals, or projecting old fears onto your partner. Ask gently rather than assuming the worst.',
        reversed: 'Misunderstandings clear up and hidden feelings come into the open, bringing welcome relief.',
      },
      career: {
        upright: 'Unclear briefs or behind-the-scenes shifts—confirm expectations in writing while tapping rich creative imagination.',
        reversed: 'Hidden office dynamics become clear, enabling confident, informed next steps.',
      },
      finance: {
        upright: 'Beware vague offers, hidden clauses, or fear-driven decisions. Do not invest in anything you cannot verify.',
        reversed: 'Spotting a financial blind spot in time restores clarity and protects your resources.',
      },
      advice: 'Separate verifiable facts from midnight imagination. Move slowly and verify before committing.',
      reflectionQuestion: 'How much of my current worry is based on solid fact versus stories my fear is inventing?',
    },
  },

  19: {
    id: 19,
    roman: 'XIX',
    elementKey: 'fire',
    element: { zh: '火元素', en: 'Fire', icon: '🔥' },
    astrology: { zh: '太陽', en: 'Sun' },
    archetype: { zh: '光明喜悅者', en: 'The Radiant Joy' },
    yesNo: { zh: '正位：絕對是！（光明成功）｜逆位：仍然是（只是時間稍晚或別過度悲觀）', en: 'Upright: Resounding Yes! | Reversed: Still Yes (Delay or minor cloud)' },
    zh: {
      subtitle: '旭日東昇，擁抱毫無陰霾的喜悅、成功與坦蕩光芒',
      keywordsUpright: ['陽光成功', '純粹喜悅', '真相大白', '活力滿滿', '溫暖自信', '豐碩成果'],
      keywordsReversed: ['短暫烏雲', '過度謙虛', '自我設限', '成功稍遲', '精力過勞', '忘記享受'],
      overview: '太陽是整副塔羅牌中最明亮、最充滿生命力的祝福！穿越月亮的黑夜與迷霧後，一切疑慮一掃而空，真理坦蕩現前。這張牌邀請你不必再縮在陰影裡，大方展現你的才華、熱情與笑容——屬於你的高光時刻已然到來。',
      symbolism: '燦爛無比的太陽照亮整個畫面，沒有任何隱藏角落；騎乘白馬、張開雙臂的赤子象徵純粹的快樂、坦率與無畏；高舉的鮮紅旗幟代表勝利與旺盛生命力；灰牆外盛開的四朵向日葵則象徵身心靈與物質四個層面全面向陽綻放。',
      uprightMeaning: '正位太陽是極強的成功、好運與活力訊號！無論考試、升遷、戀愛、合作、健康或個人品牌，都迎來高度曝光與正面回報。保持開放樂觀、真誠待人，好消息將會接連而來。',
      reversedMeaning: '逆位太陽並非壞運，而是「陽光被薄雲暫時遮住」。好結果其實正在路上，只是可能比預期晚一步，或你因為太疲憊、太挑剔自己而看不見眼前已經擁有的成就。別把標準訂得太苛刻，允許自己慶祝每一個小勝利！',
      love: {
        upright: '陽光燦爛、毫無猜忌的甜蜜愛戀！單身者魅力高漲容易遇見開朗真誠的對象；有伴侶者互動熱烈溫暖，非常適合旅遊、慶祝或步入婚姻。',
        reversed: '可能因忙碌或過度在意小細節而忽略了相處的樂趣。多給彼此讚美與輕鬆約會，很快就能找回暖陽般的幸福感。',
      },
      career: {
        upright: '大放異彩的時期！作品被看見、業績亮眼、獲得表揚或成功打開知名度。勇於站上舞台分享你的成果。',
        reversed: '成果稍有延遲，或因過度追求完美而低估了自己的表現。調整休息節奏，避免因過勞掩蓋了原本的光芒。',
      },
      finance: {
        upright: '財運亨通明朗，收入增長、獎金入袋或投資收穫豐厚，財務透明度與安全感大幅提升。',
        reversed: '留意因過度樂觀而高估短期收益或衝動請客花費，維持務實即可穩穩收成。',
      },
      advice: '別再隱藏自己的光芒。大方分享你的善意、才華與喜悅，你越坦蕩發光，好運就越容易找到你。',
      reflectionQuestion: '今天有哪些已經出現在我生命裡的美好與成就，值得我真心慶祝一下？',
    },
    en: {
      subtitle: 'Full daylight—radiant joy, clarity, and unmistakable success',
      keywordsUpright: ['Success', 'Joy', 'Vitality', 'Clarity', 'Warmth', 'Confidence'],
      keywordsReversed: ['Temporary Cloud', 'Delayed Win', 'Self-Doubt', 'Overexertion', 'Undervaluing Wins', 'Over-Optimism'],
      overview: 'The Sun is the brightest blessing in the entire tarot deck. After the twilight trials of The Moon, every shadow dissolves in warm daylight—inviting you to step forward openly, celebrate life, and shine without apology.',
      symbolism: 'A radiant sun floods the sky with total clarity; the joyful child riding a white horse embodies innocence, vitality, and fearless authenticity; the crimson banner proclaims triumph; and four blooming sunflowers celebrate thriving abundance across all areas of life.',
      uprightMeaning: 'Upright, expect breakthroughs, warm recognition, vibrant energy, and clear answers. Share your gifts generously and enjoy this uplifting season to the fullest.',
      reversedMeaning: 'Reversed, the sun is still shining—just briefly veiled by fatigue, impatience, or overlooking how far you have already come. Rest, lighten up, and recognize your real progress.',
      love: {
        upright: 'Warm, joyful, open-hearted love filled with laughter, honesty, and shared celebration.',
        reversed: 'Temporary stress dimming playfulness. Reignite warmth through appreciation and quality fun together.',
      },
      career: {
        upright: 'Visibility, praise, successful launches, and energized leadership. Step proudly into the spotlight.',
        reversed: 'Success may arrive a bit later than planned, or perfectionism is dulling your pride—celebrate milestones.',
      },
      finance: {
        upright: 'Bright financial momentum, rewarding returns, and transparent prosperity.',
        reversed: 'Double-check optimistic projections and avoid celebratory overspending.',
      },
      advice: 'Stop dimming your light to fit in. Radiate warmth, gratitude, and authentic confidence today.',
      reflectionQuestion: 'What real blessings and victories already in my life deserve my wholehearted celebration today?',
    },
  },

  20: {
    id: 20,
    roman: 'XX',
    elementKey: 'fire',
    element: { zh: '火元素', en: 'Fire', icon: '🔥' },
    astrology: { zh: '冥王星', en: 'Pluto' },
    archetype: { zh: '靈魂覺醒者', en: 'The Higher Calling' },
    yesNo: { zh: '正位：是（回應召喚、果斷升級）｜逆位：先放下自我批判與猶豫', en: 'Upright: Yes (Answer the call) | Reversed: Release self-judgment first' },
    zh: {
      subtitle: '聽見內心的號角，寬恕過往並回應更高的人生召喚',
      keywordsUpright: ['靈魂覺醒', '人生升級', '重要決定', '寬恕釋懷', '過往結算', '回應使命'],
      keywordsReversed: ['自我批判', '錯失召喚', '沉溺悔恨', '猶豫不決', '害怕評價', '逃避真相'],
      overview: '審判牌並非嚴厲的懲罰，而是一場「靈魂的總結與重啟召喚」。經歷了前面所有起落，你終於看懂過去每一段曲折的意義——如今是時候寬恕曾經不成熟的自己與他人，卸下罪惡感，以全新的高度回應真正屬於你的人生使命。',
      symbolism: '大天使加百列在雲端吹響金色號角，象徵無法再忽視的內在覺醒與時代召喚；下方的人們張開雙臂從棺木中升起，象徵從沉睡、麻木與舊日包袱中復活重生；背景連綿雪山象徵跨越考驗後的遼闊格局。',
      uprightMeaning: '正位審判意味一個具有里程碑意義的決定、人生轉型或重要消息即將降臨（如錄取通知、關鍵面試結果、重大頓悟）。你過去的努力將獲得總結與肯定，大膽回應那個一直呼喚著你的方向吧！',
      reversedMeaning: '逆位審判顯示你內心住著一位過於嚴苛的批評者：反覆懊悔過去的選擇、害怕別人眼光，或明明聽見了改變的召喚卻裝作沒聽見。別再用昨天的錯誤懲罰今天的自己，放下自責才能真正往前走。',
      love: {
        upright: '關係迎來深層覺醒與升級！可能決定步入新階段、解開多年心結重新理解彼此，或看清自己真正值得怎樣的愛（亦有時指向舊緣分帶著新成熟度回歸檢視）。',
        reversed: '翻舊帳、過度自責或因過去陰影而不敢給現在一個機會。學會真正原諒與翻篇，愛才能自由呼吸。',
      },
      career: {
        upright: '找到真正有使命感的志業、通過關鍵評核、大幅轉型升級或迎來職涯重大突破。聽從內在召喚，勇敢邁向更高舞台。',
        reversed: '因害怕失敗或過度自我懷疑，而遲遲不敢申請夢寐以求的機會。別讓內心的批評聲替你拒絕了自己。',
      },
      finance: {
        upright: '適合做全面財務健檢與長遠重整，過去理性的累積將在此刻開花結果，或迎來重要財務決策的明朗回應。',
        reversed: '別一直懊悔曾經錯過的投資或花錯的錢，總結教訓後把目光放回當下能改善的行動。',
      },
      advice: '原諒過去那個還在學習的自己。當內心的號角響起，別再假裝聽不見——勇敢升級成下一個版本的你。',
      reflectionQuestion: '如果我徹底寬恕過去的遺憾，我現在最想勇敢回應的人生召喚是什麼？',
    },
    en: {
      subtitle: 'Answer the inner trumpet—forgive the past and rise renewed',
      keywordsUpright: ['Awakening', 'Calling', 'Rebirth', 'Absolution', 'Milestone Decision', 'Elevation'],
      keywordsReversed: ['Self-Criticism', 'Doubt', 'Ignoring the Call', 'Regret', 'Indecision', 'Fear of Judgment'],
      overview: 'Judgement is not harsh punishment—it is liberation, reckoning, and a higher calling. Looking back across your journey, every chapter suddenly makes sense, inviting you to forgive the past and rise into a freer, truer level of life.',
      symbolism: 'Archangel Gabriel sounds a golden trumpet from the clouds, awakening sleepers from narrow boxes of old habit and regret; arms outstretched, they rise renewed against a vast backdrop of sea and mountains.',
      uprightMeaning: 'Upright, a defining decision, awaited verdict, or unmistakable life calling arrives. Past efforts come to meaningful reckoning—step up boldly and claim your next evolution.',
      reversedMeaning: 'Reversed, harsh self-judgment, lingering regret, or pretending not to hear a needed change is holding you back. Forgive yourself for what you did not know back then and move forward.',
      love: {
        upright: 'Deep renewal, forgiving old hurts, or making a clear, mature commitment about the future of a bond.',
        reversed: 'Rehashing old grievances or letting past guilt block present intimacy. Choose genuine forgiveness.',
      },
      career: {
        upright: 'Discovering true vocation, passing a decisive evaluation, or stepping into a milestone promotion or pivot.',
        reversed: 'Talking yourself out of a big opportunity out of fear of scrutiny. Trust your readiness.',
      },
      finance: {
        upright: 'A clear financial review brings smart restructuring and well-earned rewards from prior discipline.',
        reversed: 'Release regret over past money mistakes—extract the lesson and act cleanly today.',
      },
      advice: 'Release old guilt and answer the quiet calling you can no longer ignore.',
      reflectionQuestion: 'What higher version of myself is calling me forward once I forgive my past?',
    },
  },

  21: {
    id: 21,
    roman: 'XXI',
    elementKey: 'earth',
    element: { zh: '土元素', en: 'Earth', icon: '🌿' },
    astrology: { zh: '土星', en: 'Saturn' },
    archetype: { zh: '圓滿統合者', en: 'The Whole & Fulfilled' },
    yesNo: { zh: '正位：絕對是！（圓滿達成）｜逆位：接近完成（補齊最後一哩路即可）', en: 'Upright: Complete Yes! | Reversed: Nearly there (Finish the last step)' },
    zh: {
      subtitle: '大成圓滿，萬象歸一，準備以更高視野開啟全新循環',
      keywordsUpright: ['圓滿完成', '成就達成', '融會貫通', '國際視野', '內外合一', '完美收官'],
      keywordsReversed: ['差最後一步', '遲遲未結案', '尋求捷徑', '缺乏收尾', '未竟之願', '延遲達陣'],
      overview: '世界是 22 張大阿爾卡納的終極樂章，標誌著愚者走完一整圈靈魂歷練後的圓滿大成。你已經整合了沿途學到的智慧、勇氣與愛，不僅迎來具體的成就與肯定，內心也獲得了深沉的完整感——而每一次圓滿的終點，同時也是更高一層旅程的起點。',
      symbolism: '中央自在起舞的身影被象徵勝利與永恆的月桂花環圍繞，手中雙杖呼應魔術師的創造力，代表從一到圓滿的掌握；花環上下繫著象徵無限的紅絲帶；四角的人、鷹、獅、牛四大元素已完全和諧就位，象徵內在世界與外在世界達成完美共振。',
      uprightMeaning: '正位世界預告階段性大功告成！長期努力的計畫、學位、作品、合作或人生目標將迎來耀眼成果與滿滿成就感。同時也極利於跨國發展、海外旅行、全球市場拓展與跨文化交流。',
      reversedMeaning: '逆位世界不是失敗，而是「已經走了 95%，卻卡在最後 5% 還沒收尾」。你可能因為急著找捷徑、捨不得結束，或漏掉最後一個細節而遲遲無法畫下句點。耐心把最後一哩路走完，圓滿馬上就屬於你。',
      love: {
        upright: '關係達致成熟、安心與高度契合的圓滿狀態，適合步入婚姻、共同移居或一起探索更廣闊的世界；單身者內在豐足完整，自然吸引同頻伴侶。',
        reversed: '可能有一段過往關係還沒好好告別，或雙方離承諾只差一次坦誠的收尾對話。補齊那塊拼圖，幸福就會完整。',
      },
      career: {
        upright: '重大專案圓滿收官、獲得業界認可、成功跨足國際市場或達成重要里程碑。好好慶祝成果，並開始勾勒下一個更高層次的藍圖！',
        reversed: '專案收尾拖延或總覺得少了點成就感。檢查是否有未完成的細節，別在終點前鬆懈或跳過關鍵步驟。',
      },
      finance: {
        upright: '財務目標順利達成，收穫長期耕耘的豐盛果實，並具備拓展跨區或多元化收入的良好條件。',
        reversed: '離財務目標僅差臨門一腳，避免急躁走偏門或提前鬆懈花費，穩穩完成最後規劃。',
      },
      advice: '深深感謝一路走來從未放棄的自己。好好慶祝這場圓滿，然後帶著滿滿的底氣，微笑迎接下一場更高維度的冒險。',
      reflectionQuestion: '回望這段旅程，我已經完成了哪些值得驕傲的蛻變，下一步我想把視野拓展到多遠的世界？',
    },
    en: {
      subtitle: 'Wholeness achieved—celebrate completion and a grander horizon',
      keywordsUpright: ['Completion', 'Fulfillment', 'Integration', 'Achievement', 'Global Horizons', 'Wholeness'],
      keywordsReversed: ['Unfinished Business', 'Almost There', 'Seeking Shortcuts', 'Delayed Closure', 'Missing Piece', 'Loose Ends'],
      overview: 'The World crowns the Major Arcana as the triumphant finale of The Fool’s Journey. Every trial, insight, and triumph now weaves into deep wholeness and tangible accomplishment—opening the door to a broader, elevated cycle.',
      symbolism: 'A joyous dancer moves freely inside a laurel wreath of victory tied with red infinity ribbons; twin wands echo The Magician’s mastery brought to perfection; and the four corner figures stand in complete elemental harmony.',
      uprightMeaning: 'Upright, celebrate major milestones, successful launches, graduation, global travel, or international reach. You have earned this fulfillment—soak it in before beginning your next grand cycle.',
      reversedMeaning: 'Reversed, you are at the 95% mark with a few loose ends still waiting for closure. Resist shortcuts, tie up the final details properly, and claim the complete victory you worked for.',
      love: {
        upright: 'Deeply fulfilling, wholehearted partnership—sharing life’s adventures or stepping joyfully into marriage.',
        reversed: 'Close a lingering chapter from the past or have the final honest conversation needed for full peace.',
      },
      career: {
        upright: 'Major project completion, career milestone, international expansion, and lasting recognition.',
        reversed: 'Finish the final 5% cleanly rather than rushing past details right before the finish line.',
      },
      finance: {
        upright: 'Financial goals fulfilled through sustained effort; bright prospects for global or diversified growth.',
        reversed: 'Stay disciplined through the home stretch and avoid shortcuts right before payoff.',
      },
      advice: 'Honor how far you have come. Celebrate your wholeness and let your next dream be even larger.',
      reflectionQuestion: 'What hard-won milestone can I proudly honor today, and what wider horizon is calling me next?',
    },
  },
};
