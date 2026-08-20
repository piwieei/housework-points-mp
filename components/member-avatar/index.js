Component({
  properties: {
    // 图片路径（avatarFile）—— 有值则渲染图片，否则 emoji 兜底
    src: { type: String, value: '' },
    // emoji 兜底
    emoji: { type: String, value: '👤' },
    // 无图片时的底色（成员 color）
    color: { type: String, value: '#F3F4F6' },
    // 背景覆盖（如半透明 color22），空则用 color
    bg: { type: String, value: '' },
    // emoji 颜色（默认继承文字色）
    emojiColor: { type: String, value: '' },
    // 直径（px）
    size: { type: String, value: '40px' },
    // emoji 字号（px）
    fontSize: { type: String, value: '20px' },
  },

  // 允许调用处用外部类覆盖边框/阴影/圆角等视觉
  externalClasses: ['avatar-class'],
});
