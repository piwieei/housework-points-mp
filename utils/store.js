/**
 * 数据存储层 - Store Layer（微信小程序版）
 *
 * 当前实现：wx storage 本地存储（getStorageSync / setStorageSync / removeStorageSync）
 * 后续可替换为：云端 API（Supabase / Firebase / 云开发），保持接口方法不变即可。
 *
 * v2.0 更新：
 * - 支持「赚钱任务」和「扣款任务」（金额可为负数）
 * - 支持「基础零花钱 / 必完成项」
 * - 金额单位统一为「元」
 */

const { TASK_TEMPLATES, BASIC_TEMPLATES } = require('./task-templates.js');

const Store = {
  // 存储键名
  KEYS: {
    MEMBERS: 'hw2_members',
    TASKS: 'hw2_tasks',
    BASIC_TASKS: 'hw2_basic_tasks',
    RECORDS: 'hw2_records',
    REWARDS: 'hw2_rewards',
    REDEMPTIONS: 'hw2_redemptions',
    WISHES: 'hw2_wishes',
    WISH_ACHIEVEMENTS: 'hw2_wish_achievements',
    SETTINGS: 'hw2_settings',
    STREAKS: 'hw2_streaks',
    ACHIEVEMENTS: 'hw2_achievements',
    SELECTED_MEMBER: 'hw2_selected_member',
    FEEDBACKS: 'hw2_feedbacks',
    FEEDBACK_SEEN: 'hw2_feedback_seen',          // 已读的作者回复（"反馈id|回复时间" 列表）
    FEEDBACK_CHECK_AT: 'hw2_feedback_check_at',  // 上次云端检查时间戳（冷启动查询节流）
    FEEDBACK_NOTICE: 'hw2_feedback_notice',      // 待提示的未读回复数（首页横幅）
    PARENT_PASSWORD: 'hw2_parent_password',
  },

  // ==================== 基础工具 ====================

  _read(key) {
    try {
      const raw = wx.getStorageSync(key);
      return raw ? raw : [];
    } catch (e) {
      console.error('读取数据失败:', key, e);
      return [];
    }
  },

  _write(key, data) {
    try {
      wx.setStorageSync(key, data);
      return true;
    } catch (e) {
      console.error('写入数据失败:', key, e);
      return false;
    }
  },

  _uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  },

  // 金额统一转「分」参与比较，消除 0.1+0.2 类浮点误差（0.5-0.4=0.0999... 误拒 0.1 兑换）
  _cents(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100);
  },

  // 金额展示：四舍五入到分并去掉多余尾零（0.30000000000000004 → "0.3"、2 → "2"、1.5 → "1.5"）
  fmt(n) {
    const v = Math.round((Number(n) + Number.EPSILON) * 100) / 100;
    return String(v);
  },

  _nowISO() {
    return new Date().toISOString();
  },

  _todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  _weekStr(date = new Date()) {
    // 计算 ISO 周数：YYYY-WNN
    const target = new Date(date.valueOf());
    const dayNr = (date.getDay() + 6) % 7;
    target.setDate(target.getDate() - dayNr + 3);
    const firstThursday = target.valueOf();
    target.setMonth(0, 1);
    if (target.getDay() !== 4) {
      target.setMonth(0, 1 + ((4 - target.getDay()) + 7) % 7);
    }
    const weekNr = 1 + Math.ceil((firstThursday - target) / 604800000);
    return `${date.getFullYear()}-W${String(weekNr).padStart(2, '0')}`;
  },

  // ==================== 设置 ====================

  getSettings() {
    const defaults = {
      dailyBaseAmount: 3, // 每日基础零花钱（元）：完成全部必做任务后统一领取，与每项任务金额无关
      payday: 'sunday',    // 发薪日（保留字段）
    };
    try {
      let parsed = wx.getStorageSync(this.KEYS.SETTINGS) || {};
      // 兼容历史字段：旧版 weeklyBaseAmount → 迁移为 dailyBaseAmount
      if (parsed.weeklyBaseAmount !== undefined && parsed.dailyBaseAmount === undefined) {
        parsed = { ...parsed, dailyBaseAmount: parsed.weeklyBaseAmount };
        wx.setStorageSync(this.KEYS.SETTINGS, parsed);
      }
      return { ...defaults, ...parsed };
    } catch (e) {
      return defaults;
    }
  },

  updateSettings(updates) {
    const settings = { ...this.getSettings(), ...updates };
    wx.setStorageSync(this.KEYS.SETTINGS, settings);
    return settings;
  },

  // 每日基础零花钱：完成全部必做任务后统一领取的金额（分精度）
  getDailyBaseAmount() {
    const v = Number(this.getSettings().dailyBaseAmount);
    return Number.isFinite(v) ? Math.max(0, Math.round((v + Number.EPSILON) * 100) / 100) : 0;
  },

  setDailyBaseAmount(v) {
    const n = Math.max(0, Math.round((Number(v) + Number.EPSILON) * 100) / 100);
    this.updateSettings({ dailyBaseAmount: Number.isFinite(n) ? n : 0 });
    // 顺手清理历史「差额法虚拟任务」残留——此任务已无意义（金额改独立字段），
    // 读取层虽已过滤，这里再把它从存储里真正删掉
    const raw = this._readBasicTasks();
    const cleaned = raw.filter(t => !(t.name === '每日基础零花钱' && t.icon === '💵'));
    if (cleaned.length !== raw.length) this._write(this.KEYS.BASIC_TASKS, cleaned);
    return this.getDailyBaseAmount();
  },

  // ==================== 成员管理 ====================

  getMembers() {
    return this._read(this.KEYS.MEMBERS);
  },

  getMember(id) {
    return this.getMembers().find(m => m.id === id) || null;
  },

  addMember({ name, avatar, color, avatarFile }) {
    const members = this.getMembers();
    const member = {
      id: this._uid(),
      name: name.trim(),
      avatar: avatar || '👤',
      color: color || this._pickColor(members.length),
      avatarFile: avatarFile || '',
      createdAt: this._nowISO(),
    };
    members.push(member);
    this._write(this.KEYS.MEMBERS, members);
    // 新成员自带一套默认心愿（各成员心愿相互独立）
    this.createDefaultWishesForMember(member.id);
    return member;
  },

  updateMember(id, updates) {
    const members = this.getMembers();
    const idx = members.findIndex(m => m.id === id);
    if (idx === -1) return null;
    members[idx] = { ...members[idx], ...updates };
    this._write(this.KEYS.MEMBERS, members);
    return members[idx];
  },

  deleteMember(id) {
    // 不变量：家庭至少保留一位成员。删光后 isEmpty() 判据（成员+任务+必做项）不成立，
    // 冷启动不会回流引导页，用户会被卡在无成员状态。全量重置请走 clearAll()
    if (this.getMembers().length <= 1) return false;
    const members = this.getMembers().filter(m => m.id !== id);
    const records = this.getRecords().filter(r => r.memberId !== id);
    const redemptions = this.getRedemptions().filter(r => r.memberId !== id);
    // 关联数据一并清理，避免孤儿达成记录污染成就流水与统计：
    // 心愿、心愿达成记录、连续打卡、成就解锁
    const wishes = this.getWishes().filter(w => w.memberId !== id);
    const wishAchievements = this.getWishAchievements().filter(a => a.memberId !== id);
    const streaks = this._getStreaks().filter(s => s.memberId !== id);
    const achievements = this._getAchievements().filter(a => a.memberId !== id);
    this._write(this.KEYS.MEMBERS, members);
    this._write(this.KEYS.RECORDS, records);
    this._write(this.KEYS.REDEMPTIONS, redemptions);
    this._write(this.KEYS.WISHES, wishes);
    this._write(this.KEYS.WISH_ACHIEVEMENTS, wishAchievements);
    this._write(this.KEYS.STREAKS, streaks);
    this._write(this.KEYS.ACHIEVEMENTS, achievements);
    return true;
  },

  // 当前选中成员（持久化）
  getSelectedMemberId() {
    return wx.getStorageSync(this.KEYS.SELECTED_MEMBER) || '';
  },

  setSelectedMemberId(id) {
    wx.setStorageSync(this.KEYS.SELECTED_MEMBER, id);
  },

  _pickColor(index) {
    const colors = [
      '#FF8B94', '#6CC3D5', '#F7DC6F', '#82E0AA',
      '#BB8FCE', '#F1948A', '#85C1E9', '#F8C471',
    ];
    return colors[index % colors.length];
  },

  // ==================== 家务任务（赚钱/扣款） ====================

  getTasks() {
    return this._read(this.KEYS.TASKS);
  },

  getTask(id) {
    return this.getTasks().find(t => t.id === id) || null;
  },

  addTask({ name, icon, amount, type = 'earn', category }) {
    const tasks = this.getTasks();
    const rawAmount = parseFloat(amount) || 0;
    const task = {
      id: this._uid(),
      name: name.trim(),
      icon: icon || (type === 'penalty' ? '⚠️' : '🧹'),
      amount: rawAmount, // 正负由调用方控制（与现有快速添加逻辑一致）
      type, // 'earn' 赚钱 | 'penalty' 扣款
      createdAt: this._nowISO(),
    };
    if (category) task.category = category;
    tasks.push(task);
    this._write(this.KEYS.TASKS, tasks);
    return task;
  },

  // 按分类获取任务（兼容无 category 的旧数据归为"日常清洁"）
  getTasksByCategory(category) {
    return this.getTasks().filter(t => (t.category || '日常清洁') === category);
  },

  updateTask(id, updates) {
    const tasks = this.getTasks();
    const idx = tasks.findIndex(t => t.id === id);
    if (idx === -1) return null;
    if (updates.amount !== undefined) {
      updates.amount = parseFloat(updates.amount) || 0;
    }
    tasks[idx] = { ...tasks[idx], ...updates };
    this._write(this.KEYS.TASKS, tasks);
    return tasks[idx];
  },

  deleteTask(id) {
    const tasks = this.getTasks().filter(t => t.id !== id);
    this._write(this.KEYS.TASKS, tasks);
    return true;
  },

  /**
   * 批量导入任务模板（模板库一键导入）
   * 按名称去重：已存在同名任务的模板自动跳过，避免重复添加
   * @param {Array} list [{ name, icon, amount, type, category }]
   * @returns {{added: number, skipped: number, addedNames: string[], skippedNames: string[]}}
   */
  addTasksFromTemplates(list) {
    const templates = Array.isArray(list) ? list : [];
    const tasks = this.getTasks();
    const exists = name => tasks.some(t => (t.name || '').trim() === String(name).trim());
    const addedNames = [];
    const skippedNames = [];

    templates.forEach(t => {
      const name = String((t && t.name) || '').trim();
      if (!name) return;
      if (exists(name)) {
        skippedNames.push(name);
        return;
      }
      const type = t.type === 'penalty' ? 'penalty' : 'earn';
      tasks.push({
        id: this._uid(),
        name,
        icon: t.icon || (type === 'penalty' ? '⚠️' : '🧹'),
        amount: parseFloat(t.amount) || 0,
        type,
        category: t.category || '日常清洁',
        createdAt: this._nowISO(),
      });
      addedNames.push(name);
    });

    if (addedNames.length > 0) this._write(this.KEYS.TASKS, tasks);
    return { added: addedNames.length, skipped: skippedNames.length, addedNames, skippedNames };
  },

  // ==================== 基础零花钱 / 必完成项 ====================

  // 原始读取：内部读写用（保留历史遗留项，避免写操作意外丢数据）
  _readBasicTasks() {
    return this._read(this.KEYS.BASIC_TASKS);
  },

  // 对外读取：过滤历史兼容项「💵 每日基础零花钱」
  // （该"虚拟任务"已被 settings.dailyBaseAmount 统一金额取代，若不过滤会在必做清单里重复出现、badge 分母虚高）
  getBasicTasks() {
    return this._readBasicTasks()
      .filter(t => !(t.name === '每日基础零花钱' && t.icon === '💵'));
  },

  getBasicTask(id) {
    return this.getBasicTasks().find(t => t.id === id) || null;
  },

  // 新增必做任务（必做清单：本身不再携带金额；金额统一为 settings.dailyBaseAmount）
  addBasicTask({ name, icon, amount = 0 }) {
    const tasks = this._readBasicTasks();
    const task = {
      id: this._uid(),
      name: name.trim(),
      icon: icon || '✅',
      createdAt: this._nowISO(),
    };
    // amount 仅保留兼容（历史数据可能带，新 UI 不再写入）
    if (amount !== undefined && amount !== 0) task.amount = amount;
    tasks.push(task);
    this._write(this.KEYS.BASIC_TASKS, tasks);
    return task;
  },

  updateBasicTask(id, updates) {
    const tasks = this._readBasicTasks();
    const idx = tasks.findIndex(t => t.id === id);
    if (idx === -1) return null;
    tasks[idx] = { ...tasks[idx], ...updates };
    this._write(this.KEYS.BASIC_TASKS, tasks);
    return tasks[idx];
  },

  deleteBasicTask(id) {
    const tasks = this._readBasicTasks().filter(t => t.id !== id);
    this._write(this.KEYS.BASIC_TASKS, tasks);
    return true;
  },

  /**
   * 标记基础任务完成（按天重置）
   */
  toggleBasicTaskThisWeek(id, memberId) {
    const tasks = this._readBasicTasks();
    const idx = tasks.findIndex(t => t.id === id);
    if (idx === -1) return null;

    const todayStr = this._todayStr();
    const task = tasks[idx];

    // completedBy: { memberId: '2026-08-17' }
    const completedBy = task.completedBy || {};

    if (completedBy[memberId] === todayStr) {
      delete completedBy[memberId];
    } else {
      completedBy[memberId] = todayStr;
    }

    task.completedBy = completedBy;
    this._write(this.KEYS.BASIC_TASKS, tasks);
    return task;
  },

  isBasicTaskCompletedThisWeek(taskId, memberId) {
    const task = this.getBasicTask(taskId);
    if (!task) return false;
    const completedBy = task.completedBy || {};
    return completedBy[memberId] === this._todayStr();
  },

  getBasicTaskProgress(memberId) {
    const tasks = this.getBasicTasks();
    if (tasks.length === 0) return { total: 0, completed: 0, allDone: false };
    const completed = tasks.filter(t => this.isBasicTaskCompletedThisWeek(t.id, memberId)).length;
    return {
      total: tasks.length,
      completed,
      allDone: completed >= tasks.length,
    };
  },

  /**
   * 领取今日基础零花钱（每日一次）
   * 完成全部必做任务后领取 settings.dailyBaseAmount（统一金额，与各必做任务金额无关）
   */
  claimBasicAllowance(memberId) {
    if (!memberId) return { error: '请先选择成员' };
    const progress = this.getBasicTaskProgress(memberId);
    if (progress.total === 0 || !progress.allDone) {
      return { error: '今天的必做任务还没全部完成' };
    }

    // 检查今天是否已领取（每日一次）
    const todayStr = this._todayStr();
    const alreadyClaimed = this.getRecords().some(r =>
      r.memberId === memberId &&
      r.recordType === 'basic' &&
      r.date === todayStr
    );
    if (alreadyClaimed) return { error: '今日基础零花钱已领取' };

    // 金额 = settings.dailyBaseAmount（完成全部必做任务后统一领取，与各任务金额无关）
    const totalAmount = this.getDailyBaseAmount();

    const records = this.getRecords();
    const record = {
      id: this._uid(),
      memberId,
      taskId: 'basic',
      taskName: '今日基础零花钱',
      taskIcon: '💵',
      amount: totalAmount,
      recordType: 'basic',
      date: todayStr,
      timestamp: Date.now(),
      note: '完成今日必做任务奖励',
    };
    records.push(record);
    this._write(this.KEYS.RECORDS, records);
    // 更新连续打卡
    this._updateStreak(memberId);
    return record;
  },

  // ==================== 收支记录 ====================

  getRecords() {
    return this._read(this.KEYS.RECORDS);
  },

  getRecordsByMember(memberId) {
    return this.getRecords().filter(r => r.memberId === memberId);
  },

  getRecordsByDate(dateStr) {
    return this.getRecords().filter(r => r.date === dateStr);
  },

  getRecordsByDateRange(startDate, endDate) {
    return this.getRecords().filter(r => r.date >= startDate && r.date <= endDate);
  },

  addRecord({ memberId, taskId, note }) {
    const records = this.getRecords();
    const task = this.getTask(taskId);
    const record = {
      id: this._uid(),
      memberId,
      taskId,
      taskName: task ? task.name : '未知任务',
      taskIcon: task ? task.icon : '❓',
      amount: task ? task.amount : 0,
      // 任务 type 缺失（旧数据无 type 字段）时兜底为 earn，否则记录不计入打卡日历/统计/streak
      recordType: (task && task.type) || 'earn',
      date: this._todayStr(),
      timestamp: Date.now(),
      note: (note || '').trim(),
    };
    records.push(record);
    this._write(this.KEYS.RECORDS, records);
    // 打卡计数口径：只有赚钱任务打卡（earn）才算打卡；扣款任务（penalty）不触发连续打卡
    if (record.recordType === 'earn') {
      this._updateStreak(memberId);
    }
    return record;
  },

  deleteRecord(id) {
    const all = this.getRecords();
    const target = all.find(r => r.id === id);
    const records = all.filter(r => r.id !== id);
    this._write(this.KEYS.RECORDS, records);
    // 删除的是打卡类记录（earn/basic）时，连续打卡必须按现存记录重算，
    // 否则 streak 会虚高：首页 🔥 条显示偏大，且下次打卡会在虚高值上继续累加，
    // 可能提前解锁 streak_3 / streak_7 / streak_30 / full_week
    if (target && (target.recordType === 'earn' || target.recordType === 'basic')) {
      this._rebuildStreak(target.memberId);
    }
    return true;
  },

  // ==================== 奖励管理 ====================

  getRewards() {
    return this._read(this.KEYS.REWARDS);
  },

  getReward(id) {
    return this.getRewards().find(r => r.id === id) || null;
  },

  addReward({ name, icon, amount, description }) {
    const rewards = this.getRewards();
    const reward = {
      id: this._uid(),
      name: name.trim(),
      icon: icon || '🎁',
      amount: Math.max(0, parseFloat(amount) || 0),
      description: (description || '').trim(),
      createdAt: this._nowISO(),
    };
    rewards.push(reward);
    this._write(this.KEYS.REWARDS, rewards);
    return reward;
  },

  updateReward(id, updates) {
    const rewards = this.getRewards();
    const idx = rewards.findIndex(r => r.id === id);
    if (idx === -1) return null;
    if (updates.amount !== undefined) {
      updates.amount = Math.max(0, parseFloat(updates.amount) || 0);
    }
    rewards[idx] = { ...rewards[idx], ...updates };
    this._write(this.KEYS.REWARDS, rewards);
    return rewards[idx];
  },

  deleteReward(id) {
    const rewards = this.getRewards().filter(r => r.id !== id);
    this._write(this.KEYS.REWARDS, rewards);
    return true;
  },

  // ==================== 奖励兑换 ====================

  getRedemptions() {
    return this._read(this.KEYS.REDEMPTIONS);
  },

  getRedemptionsByMember(memberId) {
    return this.getRedemptions().filter(r => r.memberId === memberId);
  },

  addRedemption({ memberId, rewardId }) {
    const reward = this.getReward(rewardId);
    if (!reward) return null;

    const available = this.getMemberBalance(memberId);
    // 分级比较，避免浮点误差误拒（如余额 0.0999999... 兑换 0.1）
    if (this._cents(available) < this._cents(reward.amount)) return { error: '余额不足' };

    const redemptions = this.getRedemptions();
    const redemption = {
      id: this._uid(),
      memberId,
      rewardId,
      rewardName: reward.name,
      rewardIcon: reward.icon,
      amount: reward.amount,
      date: this._todayStr(),
      timestamp: Date.now(),
    };
    redemptions.push(redemption);
    this._write(this.KEYS.REDEMPTIONS, redemptions);
    return redemption;
  },

  deleteRedemption(id) {
    const redemptions = this.getRedemptions().filter(r => r.id !== id);
    this._write(this.KEYS.REDEMPTIONS, redemptions);
    return true;
  },

  // ==================== 心愿管理 ====================
  // 心愿按成员隔离：每个心愿带 memberId，各成员心愿互不同步

  getWishes() {
    return this._read(this.KEYS.WISHES);
  },

  // 某成员的心愿（兼容老数据：无 memberId 的心愿视为公共可见）
  getWishesByMember(memberId) {
    // 严格按 memberId 过滤（无 memberId 的遗留心愿不再被所有成员看到，避免数据串台）
    return this.getWishes().filter(w => w.memberId === memberId);
  },

  getWish(id) {
    return this.getWishes().find(w => w.id === id) || null;
  },

  addWish({ memberId, name, icon, targetAmount, description }) {
    const wishes = this.getWishes();
    const wish = {
      id: this._uid(),
      name: name.trim(),
      icon: icon || '🌟',
      targetAmount: Math.max(0.1, parseFloat(targetAmount) || 1),
      description: (description || '').trim(),
      createdAt: this._nowISO(),
    };
    if (memberId) wish.memberId = memberId;
    wishes.push(wish);
    this._write(this.KEYS.WISHES, wishes);
    return wish;
  },

  // 新成员自带的默认心愿
  createDefaultWishesForMember(memberId) {
    const wishes = this.getWishes();
    wishes.push({
      id: this._uid(),
      memberId,
      name: '去游乐园玩',
      icon: '🎡',
      targetAmount: 100,
      description: '全家一起去游乐园',
      createdAt: this._nowISO(),
    });
    this._write(this.KEYS.WISHES, wishes);
  },

  updateWish(id, updates) {
    const wishes = this.getWishes();
    const idx = wishes.findIndex(w => w.id === id);
    if (idx === -1) return null;
    if (updates.targetAmount !== undefined) {
      updates.targetAmount = Math.max(0.1, parseFloat(updates.targetAmount) || 1);
    }
    wishes[idx] = { ...wishes[idx], ...updates };
    this._write(this.KEYS.WISHES, wishes);
    return wishes[idx];
  },

  deleteWish(id) {
    const wishes = this.getWishes().filter(w => w.id !== id);
    this._write(this.KEYS.WISHES, wishes);
    // 保留该心愿的达成记录（消费历史）：删除心愿不撤销已扣余额，防止余额回涨
    return true;
  },

  // ==================== 心愿达成（兑换） ====================

  getWishAchievements() {
    return this._read(this.KEYS.WISH_ACHIEVEMENTS);
  },

  getWishAchievementsByMember(memberId) {
    return this.getWishAchievements().filter(a => a.memberId === memberId);
  },

  achieveWish({ memberId, wishId }) {
    const wish = this.getWish(wishId);
    if (!wish) return { error: '心愿不存在' };

    // 幂等防护：同一成员 + 同一心愿只允许达成一次
    // （页面已过滤已达成项，这里兜底防连点/重复调用把余额重复扣掉）
    const achievements = this.getWishAchievements();
    if (achievements.some(a => a.memberId === memberId && a.wishId === wishId)) {
      return { error: '这个心愿已经达成过啦' };
    }

    const available = this.getMemberBalance(memberId);
    // 分级比较，避免浮点误差误拒
    if (this._cents(available) < this._cents(wish.targetAmount)) return { error: '余额不足，继续努力！' };

    const achievement = {
      id: this._uid(),
      wishId,
      memberId,
      wishName: wish.name,
      wishIcon: wish.icon,
      amount: wish.targetAmount,
      date: this._todayStr(),
      timestamp: Date.now(),
    };
    achievements.push(achievement);
    this._write(this.KEYS.WISH_ACHIEVEMENTS, achievements);
    return achievement;
  },

  deleteWishAchievement(id) {
    const achievements = this.getWishAchievements().filter(a => a.id !== id);
    this._write(this.KEYS.WISH_ACHIEVEMENTS, achievements);
    return true;
  },

  getMemberWishSpent(memberId) {
    return this.getWishAchievementsByMember(memberId).reduce((sum, a) => sum + a.amount, 0);
  },

  // ==================== 统计计算 ====================

  /**
   * 打卡次数口径：与打卡日历（getCheckinDatesByMember）严格一致——earn / basic 才算打卡，
   * penalty（扣款）与 achievement（成就发币）都不计入。周报/月报/年报的 totalTasks 均走这里。
   */
  _countCheckins(records) {
    return records.filter(r => r.recordType === 'earn' || r.recordType === 'basic').length;
  },

  getMemberEarned(memberId) {
    return this.getRecordsByMember(memberId)
      .filter(r => r.amount > 0)
      .reduce((sum, r) => sum + r.amount, 0);
  },

  getMemberPenalties(memberId) {
    return this.getRecordsByMember(memberId)
      .filter(r => r.amount < 0)
      .reduce((sum, r) => sum + Math.abs(r.amount), 0);
  },

  getMemberSpent(memberId) {
    const rewardSpent = this.getRedemptionsByMember(memberId).reduce((sum, r) => sum + r.amount, 0);
    const wishSpent = this.getMemberWishSpent(memberId);
    return rewardSpent + wishSpent;
  },

  getMemberSpentByDateRange(memberId, startDate, endDate) {
    const rewardSpent = this.getRedemptionsByMember(memberId)
      .filter(r => r.date >= startDate && r.date <= endDate)
      .reduce((sum, r) => sum + r.amount, 0);
    const wishSpent = this.getWishAchievementsByMember(memberId)
      .filter(a => a.date >= startDate && a.date <= endDate)
      .reduce((sum, a) => sum + a.amount, 0);
    return rewardSpent + wishSpent;
  },

  getDailySpendingMap(startDate, endDate) {
    const map = {};
    const redemptions = this.getRedemptions().filter(r => r.date >= startDate && r.date <= endDate);
    const wishAchievements = this.getWishAchievements().filter(a => a.date >= startDate && a.date <= endDate);
    redemptions.forEach(r => { map[r.date] = (map[r.date] || 0) + r.amount; });
    wishAchievements.forEach(a => { map[a.date] = (map[a.date] || 0) + a.amount; });
    return map;
  },

  getMemberBalance(memberId) {
    const earned = this.getRecordsByMember(memberId).reduce((sum, r) => sum + r.amount, 0);
    const spent = this.getMemberSpent(memberId);
    // 四舍五入到分再返回，从源头消除浮点误差（-0.0000001 → 0）
    return Math.round((earned - spent + Number.EPSILON) * 100) / 100;
  },

  getMemberMonthlyBalance(memberId, yearMonth) {
    const earned = this.getRecordsByMember(memberId)
      .filter(r => r.date.startsWith(yearMonth))
      .reduce((sum, r) => sum + r.amount, 0);
    const [y, m] = yearMonth.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    const startDate = `${yearMonth}-01`;
    const endDate = `${yearMonth}-${String(lastDay).padStart(2, '0')}`;
    const spent = this.getMemberSpentByDateRange(memberId, startDate, endDate);
    return earned - spent;
  },

  getLeaderboard() {
    const members = this.getMembers();
    return members.map(m => ({
      ...m,
      earned: this.getMemberEarned(m.id),
      penalties: this.getMemberPenalties(m.id),
      spent: this.getMemberSpent(m.id),
      balance: this.getMemberBalance(m.id),
      taskCount: this.getRecordsByMember(m.id).filter(r => r.recordType === 'earn').length,
      basicProgress: this.getBasicTaskProgress(m.id),
    })).sort((a, b) => b.balance - a.balance);
  },

  // ==================== 连续打卡 ====================

  // 打卡日历：某成员"打过卡"的日子 = 当天有赚取行为（赚钱任务打卡 earn / 领取基础零花钱 basic）
  // 扣款任务（penalty）与系统成就奖励（achievement）不算打卡
  getCheckinDatesByMember(memberId) {
    const dates = new Set();
    this.getRecordsByMember(memberId)
      .filter(r => r.recordType === 'earn' || r.recordType === 'basic')
      .forEach(r => dates.add(r.date));
    return [...dates].sort();
  },

  _getStreaks() {
    return this._read(this.KEYS.STREAKS);
  },

  _getMemberStreak(memberId) {
    return this._getStreaks().find(s => s.memberId === memberId) || null;
  },

  getMemberStreak(memberId) {
    const s = this._getMemberStreak(memberId);
    if (!s) return { currentStreak: 0, bestStreak: 0, lastActiveDate: null };
    return { currentStreak: s.currentStreak, bestStreak: s.bestStreak, lastActiveDate: s.lastActiveDate };
  },

  _updateStreak(memberId) {
    const today = this._todayStr();
    const streaks = this._getStreaks();
    const idx = streaks.findIndex(s => s.memberId === memberId);
    let streak;

    if (idx >= 0) {
      streak = streaks[idx];
      const lastDate = streak.lastActiveDate;

      if (lastDate === today) {
        // 今天已经打过卡，不重复计算
        return null;
      }

      // 判断是否连续
      const last = new Date(lastDate + 'T00:00:00');
      const cur = new Date(today + 'T00:00:00');
      const diffDays = Math.round((cur - last) / 86400000);

      if (diffDays === 1) {
        streak.currentStreak += 1;
      } else {
        streak.currentStreak = 1;
      }
      streak.lastActiveDate = today;
      if (streak.currentStreak > streak.bestStreak) {
        streak.bestStreak = streak.currentStreak;
      }
      streaks[idx] = streak;
    } else {
      streak = {
        memberId,
        currentStreak: 1,
        bestStreak: 1,
        lastActiveDate: today,
      };
      streaks.push(streak);
    }

    this._write(this.KEYS.STREAKS, streaks);
    return streak;
  },

  // 按现存打卡记录重放，重算某成员的连续打卡（删除记录后调用）
  // 语义与 _updateStreak 一致：相邻日 +1、断档重置为 1；bestStreak 取最长连续段
  // 无任何打卡记录时移除该成员的 streak 条目（回到"从未打卡"状态）
  _rebuildStreak(memberId) {
    const dates = this.getCheckinDatesByMember(memberId); // 已排序去重
    const streaks = this._getStreaks();
    const idx = streaks.findIndex(s => s.memberId === memberId);

    if (dates.length === 0) {
      if (idx >= 0) {
        streaks.splice(idx, 1);
        this._write(this.KEYS.STREAKS, streaks);
      }
      return null;
    }

    let current = 1;
    let best = 1;
    for (let i = 1; i < dates.length; i++) {
      const prev = new Date(dates[i - 1] + 'T00:00:00');
      const cur = new Date(dates[i] + 'T00:00:00');
      const diffDays = Math.round((cur - prev) / 86400000);
      if (diffDays === 1) current += 1;
      else current = 1;
      if (current > best) best = current;
    }

    const entry = {
      memberId,
      currentStreak: current,
      bestStreak: best,
      lastActiveDate: dates[dates.length - 1],
    };
    if (idx >= 0) streaks[idx] = entry;
    else streaks.push(entry);
    this._write(this.KEYS.STREAKS, streaks);
    return entry;
  },

  // ==================== 成就系统 ====================

  ACHIEVEMENT_DEFS: [
    // 🔥 打卡类
    { id: 'streak_3',  category: 'streak',   name: '三日坚持',   icon: '🔥', desc: '连续打卡 3 天',       condition: (stats) => stats.bestStreak >= 3,  color: '#FF6B35' },
    { id: 'streak_7',  category: 'streak',   name: '周冠军',     icon: '👑', desc: '连续打卡 7 天',       condition: (stats) => stats.bestStreak >= 7,  color: '#E8A838', reward: 10 },
    { id: 'streak_30', category: 'streak',   name: '月度MVP',    icon: '🏆', desc: '连续打卡 30 天',      condition: (stats) => stats.bestStreak >= 30, color: '#D4AF37' },
    // 💰 财富类
    { id: 'wealth_50',  category: 'wealth',  name: '小有积蓄',   icon: '💰', desc: '累计收入 ¥50',        condition: (stats) => stats.totalEarned >= 50,  color: '#4ECDC4' },
    { id: 'wealth_100', category: 'wealth',  name: '理财达人',   icon: '💎', desc: '累计收入 ¥100',       condition: (stats) => stats.totalEarned >= 100, color: '#22C55E', reward: 10 },
    { id: 'wealth_500', category: 'wealth',  name: '小小富翁',   icon: '👑', desc: '累计收入 ¥500',       condition: (stats) => stats.totalEarned >= 500, color: '#F59E0B' },
    // 🧹 勤劳类
    { id: 'tasks_50',  category: 'diligent', name: '勤劳小蜜蜂', icon: '🐝', desc: '完成 50 个任务',      condition: (stats) => stats.totalTasks >= 50,   color: '#8FCACA' },
    { id: 'tasks_100', category: 'diligent', name: '家务达人',   icon: '🌟', desc: '完成 100 个任务',     condition: (stats) => stats.totalTasks >= 100,  color: '#A855F7' },
    // ⭐ 里程碑类
    { id: 'first_task',   category: 'milestone', name: '初次打卡',   icon: '🎉', desc: '完成第一个任务',     condition: (stats) => stats.totalTasks >= 1,    color: '#FF9A8B', reward: 5 },
    { id: 'first_redeem', category: 'milestone', name: '首次兑换',   icon: '🎁', desc: '兑换第一个奖励',     condition: (stats) => stats.redemptionCount >= 1, color: '#FFD93D' },
    { id: 'first_wish',   category: 'milestone', name: '梦想成真',   icon: '🌟', desc: '达成第一个心愿',     condition: (stats) => stats.wishCount >= 1,     color: '#C084FC', reward: 10 },
    { id: 'full_week',    category: 'milestone', name: '全勤星期',   icon: '📅', desc: '连续打卡满 7 天',     condition: (stats) => stats.weekFullDone,      color: '#6BCB77' },
  ],

  _getAchievements() {
    return this._read(this.KEYS.ACHIEVEMENTS);
  },

  getMemberAchievements(memberId) {
    return this._getAchievements().filter(a => a.memberId === memberId);
  },

  getMemberStats(memberId) {
    const records = this.getRecordsByMember(memberId);
    const streak = this.getMemberStreak(memberId);
    const redeems = this.getRedemptionsByMember(memberId);
    const wishAchievements = this.getWishAchievementsByMember(memberId);

    // 全勤检查：连续打卡满 7 天（与基础零花钱领取条件一致）
    const weekFullDone = streak.currentStreak >= 7;

    return {
      totalEarned: records.filter(r => r.amount > 0).reduce((sum, r) => sum + r.amount, 0),
      totalTasks: records.filter(r => r.recordType === 'earn').length,
      bestStreak: streak.bestStreak,
      currentStreak: streak.currentStreak,
      redemptionCount: redeems.length,
      wishCount: wishAchievements.length > 0 ? 1 : 0,
      weekFullDone,
    };
  },

  checkAchievements(memberId) {
    const allAchievements = this._getAchievements();
    const unlockedIds = new Set(
      allAchievements.filter(a => a.memberId === memberId).map(a => a.achievementId)
    );
    const stats = this.getMemberStats(memberId);
    const newlyUnlocked = [];

    this.ACHIEVEMENT_DEFS.forEach(def => {
      if (unlockedIds.has(def.id)) return; // 已解锁，跳过
      try {
        if (def.condition(stats)) {
          const achievement = {
            achievementId: def.id,
            memberId,
            unlockedAt: Date.now(),
          };
          allAchievements.push(achievement);
          const item = { ...def, ...achievement };
          // 发金币成就：解锁即发放一次性奖励（写收入记录，不更新打卡 streak）
          if (def.reward) {
            this.addAchievementReward(memberId, def);
          }
          newlyUnlocked.push(item);
        }
      } catch (e) {
        console.error('成就检查失败:', def.id, e);
      }
    });

    if (newlyUnlocked.length > 0) {
      this._write(this.KEYS.ACHIEVEMENTS, allAchievements);
    }

    return newlyUnlocked;
  },

  // 成就发金币：写入一笔收入记录（recordType='achievement'，不计入任务数、不更新 streak）
  addAchievementReward(memberId, def) {
    const records = this.getRecords();
    const record = {
      id: this._uid(),
      memberId,
      taskId: 'ach:' + def.id,
      taskName: `成就奖励：${def.name}`,
      taskIcon: def.icon,
      amount: def.reward,
      recordType: 'achievement',
      date: this._todayStr(),
      timestamp: Date.now(),
      note: '',
    };
    records.push(record);
    this._write(this.KEYS.RECORDS, records);
    return record;
  },

  getAllAchievements(memberId) {
    const unlocked = this.getMemberAchievements(memberId);
    const unlockedIds = new Set(unlocked.map(a => a.achievementId));
    return this.ACHIEVEMENT_DEFS.map(def => ({
      ...def,
      unlocked: unlockedIds.has(def.id),
      unlockedAt: unlockedIds.has(def.id) ? unlocked.find(a => a.achievementId === def.id).unlockedAt : null,
    }));
  },

  getTodayStats() {
    const today = this._todayStr();
    const todayRecords = this.getRecordsByDate(today);
    const members = this.getMembers();
    return members.map(m => {
      const myRecords = todayRecords.filter(r => r.memberId === m.id);
      return {
        ...m,
        todayEarned: myRecords.filter(r => r.amount > 0).reduce((sum, r) => sum + r.amount, 0),
        todayPenalty: myRecords.filter(r => r.amount < 0).reduce((sum, r) => sum + Math.abs(r.amount), 0),
        todayTasks: myRecords.filter(r => r.recordType === 'earn').length,
      };
    });
  },

  getMonthStats(offset = 0) {
    const now = new Date();
    now.setMonth(now.getMonth() + offset);
    const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const members = this.getMembers();
    const tasks = this.getTasks();
    const allRecords = this.getRecords();

    const taskStats = tasks.map(t => {
      const records = allRecords.filter(r => r.taskId === t.id && r.date.startsWith(yearMonth));
      return {
        ...t,
        count: records.length,
        totalAmount: records.reduce((sum, r) => sum + r.amount, 0),
      };
    }).sort((a, b) => b.count - a.count);

    const memberStats = members.map(m => {
      const mRecords = this.getRecordsByMember(m.id).filter(r => r.date.startsWith(yearMonth));
      const monthSpent = this.getMemberSpentByDateRange(m.id, `${yearMonth}-01`,
        `${yearMonth}-${String(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()).padStart(2, '0')}`);
      return {
        ...m,
        earned: mRecords.filter(r => r.amount > 0).reduce((sum, r) => sum + r.amount, 0),
        penalty: mRecords.filter(r => r.amount < 0).reduce((sum, r) => sum + Math.abs(r.amount), 0),
        spent: monthSpent,
        balance: mRecords.reduce((sum, r) => sum + r.amount, 0) - monthSpent,
      };
    }).sort((a, b) => b.balance - a.balance);

    return {
      yearMonth,
      label: `${now.getFullYear()}年${now.getMonth() + 1}月`,
      taskStats,
      memberStats,
      totalEarned: memberStats.reduce((sum, m) => sum + m.earned, 0),
      totalPenalty: memberStats.reduce((sum, m) => sum + m.penalty, 0),
      totalSpent: memberStats.reduce((sum, m) => sum + m.spent, 0),
      // 打卡次数：只计 earn/basic（与打卡日历一致），不含 penalty / achievement
      totalTasks: this._countCheckins(allRecords.filter(r => r.date.startsWith(yearMonth))),
      netIncome: memberStats.reduce((sum, m) => sum + m.balance, 0),
    };
  },

  getWeekStats(offset = 0) {
    const now = new Date();
    now.setDate(now.getDate() + offset * 7);
    const dayOfWeek = now.getDay();
    const mondayDiff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayDiff);
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    const startStr = this._dateStr(monday);
    const endStr = this._dateStr(sunday);
    const members = this.getMembers();
    const tasks = this.getTasks();
    const records = this.getRecords().filter(r => r.date >= startStr && r.date <= endStr);

    const taskStats = tasks.map(t => {
      const tRecords = records.filter(r => r.taskId === t.id);
      return { ...t, count: tRecords.length, totalAmount: tRecords.reduce((sum, r) => sum + r.amount, 0) };
    }).sort((a, b) => b.count - a.count);

    const memberStats = members.map(m => {
      const mRecords = records.filter(r => r.memberId === m.id);
      const weekSpent = this.getMemberSpentByDateRange(m.id, startStr, endStr);
      return {
        ...m,
        earned: mRecords.filter(r => r.amount > 0).reduce((sum, r) => sum + r.amount, 0),
        penalty: mRecords.filter(r => r.amount < 0).reduce((sum, r) => sum + Math.abs(r.amount), 0),
        spent: weekSpent,
        balance: mRecords.reduce((sum, r) => sum + r.amount, 0) - weekSpent,
      };
    }).sort((a, b) => b.balance - a.balance);

    return {
      startStr, endStr,
      label: `${monday.getMonth() + 1}/${monday.getDate()} - ${sunday.getMonth() + 1}/${sunday.getDate()}`,
      taskStats, memberStats,
      totalEarned: memberStats.reduce((sum, m) => sum + m.earned, 0),
      totalPenalty: memberStats.reduce((sum, m) => sum + m.penalty, 0),
      totalSpent: memberStats.reduce((sum, m) => sum + m.spent, 0),
      // 打卡次数：只计 earn/basic（与打卡日历一致），不含 penalty / achievement
      totalTasks: this._countCheckins(records),
      netIncome: memberStats.reduce((sum, m) => sum + m.balance, 0),
    };
  },

  getYearStats(offset = 0) {
    const now = new Date();
    const year = now.getFullYear() + offset;
    const members = this.getMembers();
    const tasks = this.getTasks();
    const prefix = `${year}-`;
    const allRecords = this.getRecords();

    const taskStats = tasks.map(t => {
      const records = allRecords.filter(r => r.taskId === t.id && r.date.startsWith(prefix));
      return { ...t, count: records.length, totalAmount: records.reduce((sum, r) => sum + r.amount, 0) };
    }).sort((a, b) => b.count - a.count);

    const memberStats = members.map(m => {
      const mRecords = this.getRecordsByMember(m.id).filter(r => r.date.startsWith(prefix));
      const yearSpent = this.getMemberSpentByDateRange(m.id, `${year}-01-01`, `${year}-12-31`);
      return {
        ...m,
        earned: mRecords.filter(r => r.amount > 0).reduce((sum, r) => sum + r.amount, 0),
        penalty: mRecords.filter(r => r.amount < 0).reduce((sum, r) => sum + Math.abs(r.amount), 0),
        spent: yearSpent,
        balance: mRecords.reduce((sum, r) => sum + r.amount, 0) - yearSpent,
        monthlyBreakdown: this._getMonthlyBreakdown(m.id, year),
      };
    }).sort((a, b) => b.balance - a.balance);

    return {
      year,
      label: `${year}年`,
      taskStats, memberStats,
      totalEarned: memberStats.reduce((sum, m) => sum + m.earned, 0),
      totalPenalty: memberStats.reduce((sum, m) => sum + m.penalty, 0),
      totalSpent: memberStats.reduce((sum, m) => sum + m.spent, 0),
      // 打卡次数：只计 earn/basic（与打卡日历一致），不含 penalty / achievement
      totalTasks: this._countCheckins(allRecords.filter(r => r.date.startsWith(prefix))),
      netIncome: memberStats.reduce((sum, m) => sum + m.balance, 0),
    };
  },

  _getMonthlyBreakdown(memberId, year) {
    const months = [];
    for (let m = 1; m <= 12; m++) {
      const prefix = `${year}-${String(m).padStart(2, '0')}`;
      const earned = this.getRecordsByMember(memberId)
        .filter(r => r.date.startsWith(prefix))
        .reduce((sum, r) => sum + r.amount, 0);
      const lastDay = new Date(year, m, 0).getDate();
      const startDate = `${prefix}-01`;
      const endDate = `${prefix}-${String(lastDay).padStart(2, '0')}`;
      const spent = this.getMemberSpentByDateRange(memberId, startDate, endDate);
      months.push({ month: m, balance: earned - spent });
    }
    return months;
  },

  _dateStr(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  getMonthlyStats() {
    return this.getMonthStats(0);
  },

  // ==================== 家长模式（本地 4 位数字密码） ====================
  // 说明：纯本地存储，无找回机制——卸载重装即重置（"防君子不防小人"）

  setParentPassword(pwd) {
    const v = String(pwd || '').trim();
    if (!/^\d{4}$/.test(v)) return false;
    return this._write(this.KEYS.PARENT_PASSWORD, v);
  },

  hasParentPassword() {
    const v = this._read(this.KEYS.PARENT_PASSWORD);
    return typeof v === 'string' && /^\d{4}$/.test(v);
  },

  verifyParentPassword(pwd) {
    return this._read(this.KEYS.PARENT_PASSWORD) === String(pwd || '');
  },

  clearParentPassword() {
    try {
      wx.removeStorageSync(this.KEYS.PARENT_PASSWORD);
      return true;
    } catch (e) {
      console.error('清除家长密码失败:', e);
      return false;
    }
  },

  clearAll() {
    Object.values(this.KEYS).forEach(key => wx.removeStorageSync(key));
  },

  // 清除所有历史记录（打卡/收支流水/兑换/心愿达成/成就解锁/连续打卡），保留成员与各项配置、家长密码
  // 用途：系统维护 → 清除所有记录（余额将随记录清零，重新开始记账）
  clearAllRecords() {
    [
      this.KEYS.RECORDS,
      this.KEYS.REDEMPTIONS,
      this.KEYS.WISH_ACHIEVEMENTS,
      this.KEYS.STREAKS,
      this.KEYS.ACHIEVEMENTS,
    ].forEach(key => wx.removeStorageSync(key));
  },

  isEmpty() {
    return this.getMembers().length === 0 && this.getTasks().length === 0 && this.getBasicTasks().length === 0;
  },

  initSampleData() {
    if (!this.isEmpty()) return;

    this.addMember({ name: '宝贝', avatar: '🧒', color: '#FF8B94' });
    this.addMember({ name: '爸爸', avatar: '👨', color: '#6CC3D5' });
    this.addMember({ name: '妈妈', avatar: '👩', color: '#F7DC6F' });

    // 预置常用内容（任务/奖励/基础任务；心愿由 addMember 自动带）
    this.preloadContent();
  },

  /**
   * 预置常用内容：基础任务 + 赚钱/扣款任务 + 奖励商店
   * 引导流程完成时调用（成员由用户自建，此方法只注入内容，不含成员）
   */
  preloadContent() {
    // 已有内容则跳过，避免重复
    if (this.getTasks().length > 0 || this.getBasicTasks().length > 0) return;

    // 基础零花钱 / 必完成项（初始两项：不设各自金额；完成全部后统一领取 settings.dailyBaseAmount）
    BASIC_TEMPLATES.filter(t => t.preset).forEach(t => {
      this.addBasicTask({ name: t.name, icon: t.icon });
    });

    // 赚钱家务 + 扣款项目（数据源：utils/task-templates.js，与「📚 模板库」同源）
    TASK_TEMPLATES.filter(t => t.preset).forEach(t => {
      this.addTask({
        name: t.name,
        icon: t.icon,
        amount: t.amount,
        type: t.type || 'earn',
        category: t.category,
      });
    });

    // 奖励商店
    this.addReward({ name: '看动画片半小时', icon: '📺', amount: 5, description: '5元/半小时，按半小时累加' });
    this.addReward({ name: '买冷饮零食', icon: '🍦', amount: 5, description: '5元/份，先动零食加扣1元' });
    this.addReward({ name: '选购新玩具绘本', icon: '🧸', amount: 10, description: '按实际价格结算，自己支付更珍惜' });
    this.addReward({ name: '游戏时间1小时', icon: '🎮', amount: 10, description: '玩游戏或看动画1小时' });
  },

  // ==================== 用户反馈（全局共享，不按成员隔离） ====================

  getFeedbacks() {
    return this._read(this.KEYS.FEEDBACKS);
  },

  addFeedback({ content, contact }) {
    const feedbacks = this.getFeedbacks();
    const feedback = {
      id: this._uid(),
      content: (content || '').trim(),
      contact: (contact || '').trim(),
      createdAt: this._nowISO(),
    };
    feedbacks.push(feedback);
    this._write(this.KEYS.FEEDBACKS, feedbacks);
    return feedback;
  },

  // ==================== 作者回复的已读记录（启动提醒用） ====================

  /**
   * 回复标识：反馈 id + 回复时间（同一条反馈被再次回复时时间会变，可重新提醒）
   */
  feedbackReplyKey(feedback) {
    const f = feedback || {};
    return `${f.id}|${f.replyTime || 'na'}`;
  },

  getSeenFeedbackKeys() {
    return this._read(this.KEYS.FEEDBACK_SEEN);
  },

  // 标记一批回复为已读（去重、保留最近 200 条，避免无限增长）
  markFeedbacksSeen(keys) {
    const list = Array.isArray(keys) ? keys.filter(Boolean) : [];
    if (list.length === 0) return 0;
    const merged = this.getSeenFeedbackKeys().concat(list);
    const unique = [];
    merged.forEach(k => { if (String(k) && unique.indexOf(k) === -1) unique.push(String(k)); });
    const capped = unique.slice(-200);
    this._write(this.KEYS.FEEDBACK_SEEN, capped);
    return capped.length;
  },

  // 上次云端检查时间（毫秒）；无记录返回 0
  getFeedbackCheckAt() {
    try {
      const raw = wx.getStorageSync(this.KEYS.FEEDBACK_CHECK_AT);
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch (e) {
      return 0;
    }
  },

  setFeedbackCheckAt(ts) {
    try {
      wx.setStorageSync(this.KEYS.FEEDBACK_CHECK_AT, Number(ts) || Date.now());
      return true;
    } catch (e) {
      return false;
    }
  },

  // 待提示的未读回复数（首页横幅用；查看反馈列表后清零）
  getFeedbackNotice() {
    try {
      const n = Number(wx.getStorageSync(this.KEYS.FEEDBACK_NOTICE));
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch (e) {
      return 0;
    }
  },

  setFeedbackNotice(count) {
    try {
      const n = Number(count) || 0;
      if (n > 0) wx.setStorageSync(this.KEYS.FEEDBACK_NOTICE, n);
      else wx.removeStorageSync(this.KEYS.FEEDBACK_NOTICE);
      return true;
    } catch (e) {
      return false;
    }
  },
};

module.exports = Store;
