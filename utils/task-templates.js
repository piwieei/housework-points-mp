// 家务任务模板库：供「我的 → 日常任务设置 → 📚 模板库」一键批量导入
// preset: true 的条目同时作为新手引导的自动预置内容（顺序即导入顺序，保持既有预置不变）
// amount 规则：赚钱为正数，扣款为负数（与 Store.addTask 一致）

const EARN_CATEGORIES = [
  '日常清洁',
  '厨房餐饮',
  '洗衣收纳',
  '学习成长',
  '宠物绿植',
  '带娃&家务',
  '好习惯',
];

const PENALTY_CATEGORY = '坏习惯';

const TASK_TEMPLATES = [
  // ==================== 日常清洁 ====================
  { name: '倒垃圾', icon: '🗑️', amount: 1, category: '日常清洁', preset: true },
  { name: '擦桌子', icon: '🧽', amount: 1, category: '日常清洁', preset: true },
  { name: '套垃圾袋/清下水', icon: '🚰', amount: 0.5, category: '日常清洁', preset: true },
  { name: '整理沙发', icon: '🛋️', amount: 0.5, category: '日常清洁', preset: true },
  { name: '扫地', icon: '🧹', amount: 1.5, category: '日常清洁', preset: true },
  { name: '铺床', icon: '🛏️', amount: 2, category: '日常清洁', preset: true },
  { name: '拖地', icon: '🪣', amount: 1.5, category: '日常清洁' },
  { name: '擦窗户', icon: '🪟', amount: 2, category: '日常清洁' },
  { name: '擦灰除尘', icon: '🪞', amount: 1, category: '日常清洁' },
  { name: '整理书桌', icon: '📦', amount: 1, category: '日常清洁' },
  { name: '打扫自己房间', icon: '🧸', amount: 2, category: '日常清洁' },
  { name: '收快递/搬东西', icon: '📦', amount: 1, category: '日常清洁' },
  { name: '给家具打蜡', icon: '🔧', amount: 3, category: '日常清洁' },

  // ==================== 厨房餐饮 ====================
  { name: '洗碗', icon: '🍽️', amount: 2, category: '厨房餐饮', preset: true },
  { name: '帮厨', icon: '🥬', amount: 1.5, category: '厨房餐饮', preset: true },
  { name: '摆碗筷', icon: '🥢', amount: 0.5, category: '厨房餐饮' },
  { name: '洗水果', icon: '🍎', amount: 1, category: '厨房餐饮' },
  { name: '学做饭（一道菜）', icon: '🍳', amount: 2, category: '厨房餐饮' },
  { name: '擦灶台/油烟机', icon: '🔥', amount: 2, category: '厨房餐饮' },
  { name: '倒剩菜/清理冰箱', icon: '🧊', amount: 1.5, category: '厨房餐饮' },

  // ==================== 洗衣收纳 ====================
  { name: '叠/收衣物', icon: '👕', amount: 0.1, category: '洗衣收纳', preset: true },
  { name: '洗鞋（小孩）', icon: '👟', amount: 2.5, category: '洗衣收纳', preset: true },
  { name: '洗鞋（大人）', icon: '👟', amount: 5, category: '洗衣收纳', preset: true },
  { name: '晾衣服', icon: '🧺', amount: 1, category: '洗衣收纳' },
  { name: '整理衣柜', icon: '🧺', amount: 2, category: '洗衣收纳' },
  { name: '换洗床单被套', icon: '🛏️', amount: 3, category: '洗衣收纳' },
  { name: '洗自己的袜子内衣', icon: '🧦', amount: 1, category: '洗衣收纳' },

  // ==================== 学习成长 ====================
  { name: '阅读30分钟', icon: '📚', amount: 2, category: '学习成长' },
  { name: '完成作业', icon: '✏️', amount: 3, category: '学习成长' },
  { name: '练字一页', icon: '✍️', amount: 1, category: '学习成长' },
  { name: '背单词', icon: '🔤', amount: 1.5, category: '学习成长' },
  { name: '练琴/练舞30分钟', icon: '🎹', amount: 2, category: '学习成长' },
  { name: '做课外练习', icon: '📖', amount: 2, category: '学习成长' },
  { name: '复述今天学的内容', icon: '🎓', amount: 1, category: '学习成长' },

  // ==================== 宠物绿植 ====================
  { name: '浇花', icon: '🌿', amount: 0.5, category: '宠物绿植', preset: true },
  { name: '铲屎', icon: '🐱', amount: 5, category: '宠物绿植', preset: true },
  { name: '喂猫', icon: '🐟', amount: 1.5, category: '宠物绿植', preset: true },
  { name: '遛狗', icon: '🐶', amount: 2, category: '宠物绿植' },
  { name: '给宠物洗澡', icon: '🛁', amount: 3, category: '宠物绿植' },
  { name: '换鱼缸水', icon: '💧', amount: 2, category: '宠物绿植' },

  // ==================== 带娃&家务 ====================
  { name: '自主打卡', icon: '✅', amount: 1, category: '带娃&家务', preset: true },
  { name: '照顾弟妹', icon: '👶', amount: 2, category: '带娃&家务' },
  { name: '帮忙拎东西', icon: '🛍️', amount: 1, category: '带娃&家务' },
  { name: '照顾老人', icon: '🧓', amount: 2, category: '带娃&家务' },

  // ==================== 好习惯 ====================
  { name: '主动喝水', icon: '💧', amount: 0.5, category: '好习惯' },
  { name: '自己整理书包', icon: '🎒', amount: 1, category: '好习惯' },
  { name: '早睡早起', icon: '🌙', amount: 1, category: '好习惯' },
  { name: '主动问好', icon: '🙋', amount: 0.5, category: '好习惯' },
  { name: '户外活动1小时', icon: '⚽', amount: 1.5, category: '好习惯' },
  { name: '主动说谢谢', icon: '💛', amount: 0.5, category: '好习惯' },

  // ==================== 坏习惯（扣款） ====================
  { name: '说脏话/不礼貌', icon: '🤐', amount: -2, type: 'penalty', category: PENALTY_CATEGORY, preset: true },
  { name: '尿出马桶', icon: '🚽', amount: -1.5, type: 'penalty', category: PENALTY_CATEGORY, preset: true },
  { name: '作业不认真', icon: '✏️', amount: -2, type: 'penalty', category: PENALTY_CATEGORY, preset: true },
  { name: '乱发脾气', icon: '😤', amount: -1.5, type: 'penalty', category: PENALTY_CATEGORY, preset: true },
  { name: '玩具/衣物乱丢', icon: '🧸', amount: -2, type: 'penalty', category: PENALTY_CATEGORY, preset: true },
  { name: '迟到（磨蹭）', icon: '⏰', amount: -3, type: 'penalty', category: PENALTY_CATEGORY, preset: true },
  { name: '无故打猫', icon: '🙀', amount: -2.5, type: 'penalty', category: PENALTY_CATEGORY, preset: true },
  { name: '多次呼唤不回应', icon: '📢', amount: -1, type: 'penalty', category: PENALTY_CATEGORY, preset: true },
  { name: '玩手机超时', icon: '📱', amount: -2, type: 'penalty', category: PENALTY_CATEGORY },
  { name: '挑食浪费', icon: '🍬', amount: -1, type: 'penalty', category: PENALTY_CATEGORY },
  { name: '撒谎', icon: '💢', amount: -3, type: 'penalty', category: PENALTY_CATEGORY },
  { name: '和小朋友打架', icon: '👊', amount: -3, type: 'penalty', category: PENALTY_CATEGORY },
  { name: '熬夜不睡觉', icon: '💤', amount: -2, type: 'penalty', category: PENALTY_CATEGORY },
  { name: '偷吃零食', icon: '🍟', amount: -1, type: 'penalty', category: PENALTY_CATEGORY },
];

// 基础零花钱「必完成项」模板（重复性日常，不计各自金额，全部完成领 settings.dailyBaseAmount）
const BASIC_TEMPLATES = [
  { name: '按时刷牙洗脸', icon: '🪥', preset: true },
  { name: '7:00起床 22:30前睡觉', icon: '🌙', preset: true },
  { name: '按时吃饭不挑食', icon: '🍽️' },
  { name: '自己收拾书包', icon: '🎒' },
  { name: '主动阅读', icon: '📚' },
  { name: '整理自己的房间', icon: '🧸' },
  { name: '按时洗澡换衣', icon: '🚿' },
];

// 模板库展示分组（赚钱在前，扣款在后）
const TEMPLATE_GROUPS = EARN_CATEGORIES.concat([PENALTY_CATEGORY]);

module.exports = {
  TASK_TEMPLATES,
  BASIC_TEMPLATES,
  EARN_CATEGORIES,
  PENALTY_CATEGORY,
  TEMPLATE_GROUPS,
};
