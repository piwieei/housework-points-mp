const Store = require('../../utils/store.js');

function pad(n) {
  return String(n).padStart(2, '0');
}

Component({
  properties: {
    memberId: { type: String, value: '' },
  },

  data: {
    year: 2026,
    month: 8,
    weekdays: ['日', '一', '二', '三', '四', '五', '六'],
    cells: [],
    doneCount: 0,
    title: '2026年8月',
  },

  observers: {
    memberId() {
      this.renderCalendar();
    },
  },

  lifetimes: {
    attached() {
      const now = new Date();
      this.setData({ year: now.getFullYear(), month: now.getMonth() + 1 });
      this.renderCalendar();
    },
  },

  methods: {
    renderCalendar() {
      const { year, month, memberId } = this.data;
      const checkinDates = memberId ? Store.getCheckinDatesByMember(memberId) : [];
      const checkinSet = new Set(checkinDates);

      const firstDay = new Date(year, month - 1, 1);
      const startOffset = firstDay.getDay(); // 0=周日
      const daysInMonth = new Date(year, month, 0).getDate();

      const now = new Date();
      const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      const monthPrefix = `${year}-${pad(month)}`;

      const cells = [];
      for (let i = 0; i < 42; i++) {
        const dayNum = i - startOffset + 1;
        if (dayNum < 1 || dayNum > daysInMonth) {
          cells.push({ key: 'e' + i, day: '', cls: 'empty' });
          continue;
        }
        const dateStr = `${monthPrefix}-${pad(dayNum)}`;
        const isCheck = checkinSet.has(dateStr);
        const isToday = dateStr === todayStr;
        let cls = 'normal';
        if (isToday) cls += ' today';
        if (isCheck) cls += ' checkin';
        cells.push({ key: dateStr, day: dayNum, cls, checkin: isCheck });
      }

      let doneCount = 0;
      checkinDates.forEach(d => { if (d.startsWith(monthPrefix)) doneCount++; });

      this.setData({
        cells,
        doneCount,
        title: `${year}年${month}月`,
      });
    },

    onPrevMonth() {
      let { year, month } = this.data;
      month -= 1;
      if (month < 1) { month = 12; year -= 1; }
      this.setData({ year, month });
      this.renderCalendar();
    },

    onNextMonth() {
      let { year, month } = this.data;
      month += 1;
      if (month > 12) { month = 1; year += 1; }
      this.setData({ year, month });
      this.renderCalendar();
    },
  },
});
