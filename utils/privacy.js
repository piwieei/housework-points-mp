// ==================== 隐私接口错误识别与统一指引 ====================
// 微信规则：小程序用到隐私接口，必须先在
// 「mp后台 → 设置 → 服务内容声明 → 用户隐私保护指引」中声明该接口对应的隐私类型，
// 否则接口被平台直接禁用，返回：
//   { errno: 112, errMsg: 'xxx:fail api scope is not declared in the privacy agreement' }
// 现象就是「点了完全没反应」——因为大多数调用点的 fail 是空的。
//
// 本文件把这类错误翻译成可执行的指引，避免用户对着「无反应」干瞪眼。
//
// 常用隐私类型对照（2026-09 核对）：
//   chooseMessageFile  → 选中的文件
//   chooseMedia        → 相册 / 摄像头
//   getClipboardData   → 剪切板
//   setClipboardData   → 剪切板
//   getLocation        → 位置信息
//   getUserProfile     → 用户基本信息（头像、昵称）

// 注：chooseMessageFile / getClipboardData / setClipboardData 三项对应的「数据备份与恢复」功能
//     已于 2026-09-14 按需求移除，当前项目中无调用点（仅剩 chooseMedia 在用）。
//     映射表保留，未来若重新引入备份功能可直接复用。

const SCOPE_TEXT = {
  chooseMessageFile: '选中的文件',
  chooseMedia: '相册、摄像头',
  getClipboardData: '剪切板',
  setClipboardData: '剪切板',
  getLocation: '位置信息',
  getUserProfile: '用户基本信息',
};

const NO_SCOPE_RE = /api scope is not declared in the privacy agreement/i;
const CONFIG_PATH = '微信公众平台 → 设置 → 服务内容声明 → 用户隐私保护指引 → 更新';

function errnoOf(err) {
  if (!err || typeof err !== 'object') return 0;
  return Number(err.errno || err.errCode || 0) || 0;
}

function msgOf(err) {
  if (err === undefined || err === null) return '';
  if (typeof err === 'string') return err;
  return String(err.errMsg || err.message || '');
}

/** 未在隐私协议中声明该接口对应的隐私类型（errno 112） */
function isNoScope(err) {
  return errnoOf(err) === 112 || NO_SCOPE_RE.test(msgOf(err));
}

/** 用户在隐私授权弹窗里点了拒绝（errno 103/104；拒绝后 10 秒内重复调用不再弹窗） */
function isUserDenied(err) {
  const n = errnoOf(err);
  return n === 103 || n === 104;
}

/** 用户主动取消（取消选文件 / 取消选图），应当静默处理 */
function isCancel(err) {
  return /cancel/i.test(msgOf(err));
}

function scopeOf(api) {
  return SCOPE_TEXT[api] || '相关信息';
}

/**
 * 把微信返回的错误翻译成给用户看的弹窗内容。
 * @param {object|string} err 微信 fail 回调参数
 * @param {string} api 接口名，如 'chooseMessageFile'
 * @param {string} [action] 中文动作描述，如 '从聊天记录选文件'
 * @returns {{kind:'no-scope'|'denied'|'cancel'|'other', title:string, content:string}}
 */
function describe(err, api, action) {
  const what = action || api;

  if (isCancel(err)) {
    return { kind: 'cancel', title: '', content: '' };
  }

  if (isNoScope(err)) {
    const scope = scopeOf(api);
    return {
      kind: 'no-scope',
      title: '需先配置隐私声明',
      content:
        `微信返回：api scope is not declared in the privacy agreement\n\n` +
        `「${what}」用到的隐私类型是「${scope}」，但小程序尚未在用户隐私保护指引中声明，` +
        `被平台直接禁用了该接口。这是平台配置项，改代码无法绕过。\n\n` +
        `配置路径：\n${CONFIG_PATH}\n勾选「${scope}」→ 提交审核。\n\n` +
        `审核通过后约 5 分钟生效，开发版 / 体验版 / 正式版均生效。`,
    };
  }

  if (isUserDenied(err)) {
    return {
      kind: 'denied',
      title: '需要先同意隐私协议',
      content:
        `「${what}」需要你同意小程序的隐私保护指引后才能使用。\n\n` +
        `请重新操作，并在弹出的授权窗口中点「允许」。\n` +
        `若这次没有弹出窗口，等约 10 秒再试（连续拒绝时平台会暂时不再弹窗）。`,
    };
  }

  return {
    kind: 'other',
    title: '操作未完成',
    content: `微信返回：${msgOf(err) || '未知错误'}`,
  };
}

/**
 * 便捷函数：识别 → 弹窗。cancel 类错误静默不弹。
 * @returns {boolean} 是否弹了窗（caller 可据此决定是否再做兜底提示）
 */
function alertIfNeeded(err, api, action) {
  const d = describe(err, api, action);
  if (d.kind === 'cancel') return false;
  wx.showModal({
    title: d.title,
    content: d.content,
    showCancel: false,
    confirmText: '知道了',
  });
  return true;
}

module.exports = {
  isNoScope,
  isUserDenied,
  isCancel,
  scopeOf,
  describe,
  alertIfNeeded,
  SCOPE_TEXT,
  CONFIG_PATH,
};
