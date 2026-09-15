// 云函数：getMyFeedbacks —— 读取"当前微信用户"提交的反馈（含作者回复 reply / replyTime）
// 前端「我的反馈」列表以此为准；本地留档仅作离线降级备份
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async () => {
  const { OPENID } = cloud.getWXContext();
  if (!OPENID) return { ok: false, msg: '未获取到用户身份' };

  try {
    const res = await db.collection('feedbacks')
      .where({ openid: OPENID })
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get();
    const list = res.data.map(d => ({
      id: d._id,
      content: d.content || '',
      contact: d.contact || '',
      reply: d.reply || '',
      replyTime: d.replyTime || '',
      createdAt: d.createdAt,
      status: d.status || 'new',
    }));
    return { ok: true, list };
  } catch (e) {
    console.error('getMyFeedbacks 查询失败', e);
    return { ok: false, msg: (e && e.errMsg) || String(e) };
  }
};
