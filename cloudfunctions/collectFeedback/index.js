// 云函数：collectFeedback —— 把小程序内「提交反馈」写入云数据库 feedbacks 集合
// 作者在「云开发控制台 → 数据库 → feedbacks」批量查看/导出，无需逐条回复
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const content = String((event && event.content) || '').trim();
  const contact = String((event && event.contact) || '').trim();

  if (!content) return { ok: false, msg: '反馈内容为空' };
  if (content.length > 500) return { ok: false, msg: '反馈内容超长（>500 字）' };
  if (contact.length > 100) return { ok: false, msg: '联系方式超长' };

  try {
    const res = await db.collection('feedbacks').add({
      data: {
        openid: OPENID,          // 提交者微信身份（云开发自动注入）
        content,                 // 反馈正文
        contact,                 // 选填：微信号 / QQ / 手机号
        status: 'new',           // 状态：new 待处理，作者可在控制台改
        createdAt: db.serverDate(),
      },
    });
    return { ok: true, id: res._id };
  } catch (e) {
    console.error('collectFeedback 写入失败', e);
    return { ok: false, msg: (e && e.errMsg) || String(e) };
  }
};
