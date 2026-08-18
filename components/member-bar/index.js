Component({
  properties: {
    members: { type: Array, value: [] },
    selected: { type: String, value: '' },
  },
  methods: {
    onSelect(e) {
      const id = e.currentTarget.dataset.id;
      this.triggerEvent('select', { id });
    },
    onAdd() {
      this.triggerEvent('add');
    },
  },
});
