# AnyList

AnyList shopping lists: view, add and check off items.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **AnyList** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the **email** and **password** of your AnyList account, then save. Use **Test the connection** to check them: the number of shopping lists found is displayed. The refresh interval (60 to 3600 seconds, 300 by default) sets how often the lists are read.

AnyList has no official API: the integration uses the one of the AnyList web app, through the cloud (internet access is required). Your password is stored by Gladys like any other secret setting; the session tokens are kept in the integration's private data volume.

## Usage

Open **Discover devices**: every shopping list of your account becomes a device with an **Items to buy** counter. Lists shared with you are included.

### Scenes and dashboards

**Triggers** (when something changes in AnyList, for instance when a family member adds an item from their phone):

- **Item added**: filter by list; variables `list_name` and `item`.
- **Item checked off**: same filter and variables.

Changes made by a Gladys scene or widget do not fire triggers, so a scene cannot loop on itself. The first read after start-up only records the current state.

**Scene actions**: **Add an item** (no duplicate if it is already to buy; a checked item comes back), **Check off an item**, **Uncheck an item**, **Remove an item** (items are found by name, case-insensitive) and **Uncheck all items**. They return `found` / `added` and `to_buy` (items left) for the following actions.

**Widget** _Shopping list_: choose a list in the widget settings. It shows the live counter, the first items to buy, and the **Refresh** and **Uncheck all** buttons.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-anylist/issues).
