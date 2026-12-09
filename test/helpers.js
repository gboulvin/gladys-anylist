// In-memory stand-in for the AnyList account: tests never touch the network.
export class FakeAnyList {
  constructor(lists) {
    this.lists = lists;
    this.calls = [];
    this.nextId = 1;
  }

  async getLists() {
    return structuredClone(this.lists);
  }

  list(id) {
    return this.lists.find((list) => list.id === id);
  }

  async addItem(listId, { name, details = '' }) {
    this.calls.push(['addItem', listId, name]);
    const id = `new-${this.nextId++}`;
    this.list(listId).items.push({ id, name, details, checked: false });
    return id;
  }

  async setChecked(listId, itemId, checked) {
    this.calls.push(['setChecked', listId, itemId, checked]);
    this.list(listId).items.find((item) => item.id === itemId).checked = checked;
  }

  async removeItem(listId, item) {
    this.calls.push(['removeItem', listId, item.id]);
    const list = this.list(listId);
    list.items = list.items.filter((candidate) => candidate.id !== item.id);
  }

  async uncheckAll(listId) {
    this.calls.push(['uncheckAll', listId]);
    for (const item of this.list(listId).items) item.checked = false;
  }
}

export const groceries = () => ({
  id: 'list-1',
  name: 'Groceries',
  items: [
    { id: 'i1', name: 'Milk', details: '2 L', checked: false },
    { id: 'i2', name: 'Eggs', details: '', checked: true },
  ],
});
