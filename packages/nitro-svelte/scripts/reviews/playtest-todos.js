const host = document.createElement('div');
const overlay = host.attachShadow({ mode: 'open' });
const storagePrefix = 'nitro-playtest-todo:';
const todos = new Map();

host.id = 'nitro-playtest-todos';
overlay.innerHTML = `
    <style>
        :host {
            all: initial;
            --top: clamp(12px, 12dvh, 96px);
            position: fixed;
            inset: var(--top) auto auto 12px;
            z-index: 2147483647;
            color: #edf2fa;
            color-scheme: dark;
            font: 14px/1.45 system-ui, sans-serif;
        }
        *, *::before, *::after { box-sizing: border-box; }
        [hidden] { display: none !important; }
        button, input, textarea { font: inherit; }
        button {
            padding: 5px 10px;
            border: 1px solid #465469;
            border-radius: 6px;
            background: #253143;
            color: inherit;
            cursor: pointer;
        }
        button:hover { background: #34445a; }
        button:disabled { opacity: .55; cursor: default; }
        :focus-visible { outline: 2px solid #84dbca; outline-offset: 2px; }
        #toggle, #save { background: #acf0df; color: #14382f; font-weight: 700; }
        #toggle:hover, #save:hover { background: #c1f7ea; }
        section {
            width: min(350px, calc(100vw - 24px));
            max-height: calc(100dvh - var(--top) - 52px);
            margin-top: 8px;
            padding: 14px;
            overflow: auto;
            overscroll-behavior: contain;
            background: #18212e;
            border: 1px solid #465469;
            border-radius: 10px;
            box-shadow: 0 8px 28px #0008;
        }
        header, .actions { display: flex; align-items: center; gap: 8px; }
        header { justify-content: space-between; }
        .actions { flex-wrap: wrap; }
        h2 { margin: 0; font-size: 16px; }
        form { display: grid; gap: 10px; margin-top: 12px; }
        label { display: grid; gap: 4px; }
        input[type='text'], textarea {
            width: 100%;
            padding: 6px 8px;
            border: 1px solid #465469;
            border-radius: 6px;
            background: #101722;
            color: inherit;
        }
        textarea { resize: vertical; }
        small, #empty, .expected { color: #bdcadd; }
        #status { color: #ffd28d; }
        #status:empty { display: none; }
        ul { padding: 0; margin: 12px 0 0; list-style: none; }
        li {
            display: grid;
            grid-template-columns: auto minmax(0, 1fr) auto;
            align-items: start;
            gap: 8px;
            padding: 8px 0;
            border-top: 1px solid #384659;
        }
        li input { margin: 4px 0 0; accent-color: #acf0df; }
        li:has(input:checked) strong { text-decoration: line-through; }
        li button { font-size: 12px; }
        strong, .expected { overflow-wrap: anywhere; }
        .expected { margin: 4px 0 0; white-space: pre-wrap; }
    </style>
    <button id="toggle" type="button" aria-expanded="false" aria-controls="panel">Todos</button>
    <section id="panel" role="dialog" aria-labelledby="heading" hidden>
        <header>
            <h2 id="heading">Playtest todos</h2>
            <button id="close" type="button">Close</button>
        </header>
        <form>
            <label>Todo <input id="todo" type="text" required maxlength="200" /></label>
            <label>
                <span>Expected behavior <small>(optional)</small></span>
                <textarea id="expected" rows="3" maxlength="3000"></textarea>
            </label>
            <div class="actions">
                <button id="save" type="submit">Add todo</button>
                <button id="cancel" type="button" hidden>Cancel edit</button>
                <button id="export" type="button">Download Markdown</button>
            </div>
        </form>
        <p id="status" role="status"></p>
        <p id="empty">No todos yet.</p>
        <ul aria-label="Saved todos"></ul>
    </section>
`;

const toggle = overlay.querySelector('#toggle');
const panel = overlay.querySelector('#panel');
const form = overlay.querySelector('form');
const todoInput = overlay.querySelector('#todo');
const expectedInput = overlay.querySelector('#expected');
const save = overlay.querySelector('#save');
const cancel = overlay.querySelector('#cancel');
const download = overlay.querySelector('#export');
const list = overlay.querySelector('ul');
const status = overlay.querySelector('#status');
let editingId;
let storage;

function readTodo(value) {
    try {
        const todo = JSON.parse(value);
        if (
            todo &&
            Number.isFinite(todo.createdAt) &&
            typeof todo.title === 'string' &&
            typeof todo.expected === 'string' &&
            typeof todo.done === 'boolean'
        ) {
            return todo;
        }
    } catch {
        // A malformed entry should not prevent loading the remaining notes.
    }
}

try {
    storage = window.localStorage;
    for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (!key?.startsWith(storagePrefix)) continue;

        const todo = readTodo(storage.getItem(key));
        if (todo) todos.set(key.slice(storagePrefix.length), todo);
    }
} catch {
    status.textContent =
        'Browser storage is unavailable. Download your notes before reloading.';
}

function sortedTodos() {
    return [...todos].sort(
        ([, first], [, second]) => second.createdAt - first.createdAt,
    );
}

function updateCount() {
    const openCount = [...todos.values()].filter(todo => !todo.done).length;
    toggle.textContent = openCount ? `Todos (${openCount})` : 'Todos';
}

function writeTodo(id, todo) {
    todos.set(id, todo);
    try {
        storage.setItem(storagePrefix + id, JSON.stringify(todo));
    } catch {
        status.textContent =
            'Some changes could not be saved. Download your notes before reloading.';
    }
    updateCount();
}

function renderList() {
    list.replaceChildren();
    overlay.querySelector('#empty').hidden = todos.size > 0;
    download.disabled = todos.size === 0;

    for (const [id, todo] of sortedTodos()) {
        const row = document.createElement('li');
        const checkbox = document.createElement('input');
        const details = document.createElement('div');
        const title = document.createElement('strong');
        const edit = document.createElement('button');

        checkbox.type = 'checkbox';
        checkbox.checked = todo.done;
        checkbox.setAttribute('aria-label', `Mark done: ${todo.title}`);
        checkbox.addEventListener('change', () => {
            writeTodo(id, { ...todo, done: checkbox.checked });
        });

        title.textContent = todo.title;
        details.append(title);
        if (todo.expected) {
            const expected = document.createElement('p');
            expected.className = 'expected';
            expected.textContent = `Expected: ${todo.expected}`;
            details.append(expected);
        }

        edit.type = 'button';
        edit.textContent = 'Edit';
        edit.setAttribute('aria-label', `Edit: ${todo.title}`);
        edit.addEventListener('click', () => {
            editingId = id;
            todoInput.value = todo.title;
            expectedInput.value = todo.expected;
            save.textContent = 'Save changes';
            cancel.hidden = false;
            todoInput.focus();
        });

        row.append(checkbox, details, edit);
        list.append(row);
    }
}

function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    (open ? todoInput : toggle).focus();
}

function resetForm() {
    editingId = undefined;
    form.reset();
    save.textContent = 'Add todo';
    cancel.hidden = true;
    todoInput.focus();
}

toggle.addEventListener('click', () => setOpen(panel.hidden));
overlay.querySelector('#close').addEventListener('click', () => setOpen(false));
cancel.addEventListener('click', resetForm);

// Nitro's document-level keyboard handler otherwise redirects typing to game chat.
overlay.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape' && !event.isComposing && !panel.hidden) {
        event.preventDefault();
        setOpen(false);
    }
});

form.addEventListener('submit', event => {
    event.preventDefault();
    const title = todoInput.value.trim();
    if (!title) {
        todoInput.value = '';
        todoInput.reportValidity();
        return;
    }

    const existing = todos.get(editingId);
    const id = editingId ?? crypto.getRandomValues(new Uint32Array(4)).join('-');
    writeTodo(id, {
        title,
        expected: expectedInput.value.trim(),
        createdAt: existing?.createdAt ?? Date.now(),
        done: existing?.done ?? false,
    });
    renderList();
    resetForm();
});

download.addEventListener('click', () => {
    const lines = ['# Nitro playtest todos', ''];
    for (const [, todo] of sortedTodos()) {
        lines.push(`- [${todo.done ? 'x' : ' '}] ${todo.title}`);
        if (todo.expected)
            lines.push(`  - Expected: ${todo.expected.replaceAll('\n', '\n    ')}`);
    }

    const file = new Blob([lines.join('\n') + '\n'], { type: 'text/markdown' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nitro-playtest-todos.md';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});

updateCount();
renderList();
document.body.append(host);
