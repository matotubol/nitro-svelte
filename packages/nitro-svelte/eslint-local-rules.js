/*
 * Local ESLint rules for nitro-svelte. These encode invariants from CONTRIBUTION.md
 * "The leak & race contract" that no published plugin expresses. Registered as
 * the `nitro` plugin in eslint.config.js.
 */

import ownership from './scripts/eslint/ownership.js';

const ACQUIRE_CALLS = new Set([
    'addEventListener',
    'observe',
    'requestAnimationFrame',
    'setTimeout',
    'setInterval',
    'createObjectURL',
    'on',
]);

const ACQUIRE_NEW =
    /^(ResizeObserver|MutationObserver|IntersectionObserver|PerformanceObserver|AbortController|BroadcastChannel|EventSource|WebSocket|Worker)$/;

const isEffectCall = node =>
    node.type === 'CallExpression' &&
    node.callee.type === 'Identifier' &&
    node.callee.name === '$effect';

/** does this function body return a function (i.e. an $effect teardown)? */
const returnsTeardown = (fn, sourceCode) => {
    if (fn.body.type !== 'BlockStatement') {
        // () => () => cleanup
        return (
            fn.body.type === 'ArrowFunctionExpression' ||
            fn.body.type === 'FunctionExpression'
        );
    }

    let found = false;

    const walk = node => {
        if (!node || typeof node.type !== 'string' || found) return;

        if (node.type === 'ReturnStatement') {
            const arg = node.argument;

            // `return;` is an early exit, not a teardown; anything else is one
            if (arg && !(arg.type === 'Identifier' && arg.name === 'undefined'))
                found = true;

            return;
        }

        // do not descend into nested functions: their returns are not the effect's
        if (
            node !== fn &&
            (node.type === 'FunctionDeclaration' ||
                node.type === 'FunctionExpression' ||
                node.type === 'ArrowFunctionExpression')
        )
            return;

        for (const key of sourceCode.visitorKeys[node.type] ?? []) {
            const child = node[key];

            if (Array.isArray(child)) child.forEach(walk);
            else walk(child);
        }
    };

    walk(fn.body);

    return found;
};

const effectMustRelease = {
    meta: {
        type: 'problem',
        docs: {
            description: 'an $effect that acquires a resource must return a teardown',
        },
        schema: [],
        messages: {
            missing:
                "This $effect acquires a resource ('{{name}}') but returns no teardown function. CONTRIBUTION.md (Lifetime and ownership): every subscription, URL and timer is released. Return a cleanup closure, or move the resource onto a Disposer/TimerBag owned by a scope.",
        },
    },
    create(context) {
        const sourceCode = context.sourceCode;
        const stack = [];

        return {
            CallExpression(node) {
                if (isEffectCall(node)) {
                    const fn = node.arguments[0];

                    if (
                        fn &&
                        (fn.type === 'ArrowFunctionExpression' ||
                            fn.type === 'FunctionExpression')
                    ) {
                        stack.push({ node, fn, acquired: null });
                    }

                    return;
                }

                const top = stack[stack.length - 1];

                if (!top || top.acquired) return;

                const callee = node.callee;
                const name =
                    callee.type === 'MemberExpression' &&
                    callee.property.type === 'Identifier'
                        ? callee.property.name
                        : callee.type === 'Identifier'
                          ? callee.name
                          : null;

                if (name && ACQUIRE_CALLS.has(name)) top.acquired = name;
            },
            NewExpression(node) {
                const top = stack[stack.length - 1];

                if (!top || top.acquired) return;
                if (
                    node.callee.type === 'Identifier' &&
                    ACQUIRE_NEW.test(node.callee.name)
                )
                    top.acquired = `new ${node.callee.name}`;
            },
            'CallExpression:exit'(node) {
                const top = stack[stack.length - 1];

                if (!top || top.node !== node) return;

                stack.pop();

                if (top.acquired && !returnsTeardown(top.fn, sourceCode)) {
                    context.report({
                        node: top.node,
                        messageId: 'missing',
                        data: { name: top.acquired },
                    });
                }
            },
        };
    },
};

const requireReleasePair = {
    meta: {
        type: 'problem',
        docs: {
            description: 'a file that acquires a paired resource must also release it',
        },
        schema: [
            {
                type: 'array',
                items: {
                    type: 'object',
                    properties: {
                        acquire: { type: 'string' },
                        release: { type: 'string' },
                        kind: { enum: ['new', 'call'] },
                        message: { type: 'string' },
                    },
                    required: ['acquire', 'release', 'message'],
                    additionalProperties: false,
                },
            },
        ],
        messages: { unpaired: '{{message}}' },
    },
    create(context) {
        const pairs = (context.options[0] ?? []).map(p => ({
            ...p,
            re: new RegExp(p.acquire),
            releaseRe: new RegExp(p.release),
            hits: [],
            released: false,
        }));

        if (!pairs.length) return {};

        const noteRelease = name => {
            for (const p of pairs) if (p.releaseRe.test(name)) p.released = true;
        };

        return {
            NewExpression(node) {
                if (node.callee.type !== 'Identifier') return;

                for (const p of pairs)
                    if ((p.kind ?? 'new') === 'new' && p.re.test(node.callee.name))
                        p.hits.push(node);
            },
            CallExpression(node) {
                const callee = node.callee;
                const name =
                    callee.type === 'MemberExpression' &&
                    callee.property.type === 'Identifier'
                        ? callee.property.name
                        : callee.type === 'Identifier'
                          ? callee.name
                          : null;

                if (!name) return;

                noteRelease(name);

                for (const p of pairs)
                    if (p.kind === 'call' && p.re.test(name)) p.hits.push(node);
            },
            'Program:exit'() {
                for (const p of pairs) {
                    if (p.released) continue;

                    for (const node of p.hits)
                        context.report({
                            node,
                            messageId: 'unpaired',
                            data: { message: p.message },
                        });
                }
            },
        };
    },
};

/*
 * The runes a file can own, either literally or by importing a rune-owning helper —
 * an import specifier ending in `.svelte` resolves to a `.svelte`/`.svelte.ts` module,
 * whose exported helpers (listen, onRoomEvent, onDismiss, state singletons) carry the
 * reactivity this file participates in.
 */
const RUNE_NAMES = /^\$(state|derived|effect|props|bindable|inspect|host)$/;

const svelteTsOwnsRunes = {
    meta: {
        type: 'problem',
        docs: {
            description:
                'a .svelte.ts file must own reactivity; otherwise it is a plain .ts',
        },
        schema: [],
        messages: {
            demote: "This .svelte.ts file declares no rune and imports no .svelte module. The extension is the reactivity marker (CONTRIBUTION.md 'How Svelte and packets fit together'): rename it to .ts, or it claims ownership it does not have.",
        },
    },
    create(context) {
        const filename = context.filename.replaceAll('\\', '/');

        if (!filename.endsWith('.svelte.ts')) return {};

        let owns = false;

        return {
            Identifier(node) {
                if (RUNE_NAMES.test(node.name)) owns = true;
            },
            ImportDeclaration(node) {
                if (
                    typeof node.source.value === 'string' &&
                    node.source.value.endsWith('.svelte')
                )
                    owns = true;
            },
            'Program:exit'(node) {
                if (!owns) context.report({ node, messageId: 'demote' });
            },
        };
    },
};

export default {
    meta: { name: 'eslint-plugin-nitro', version: '1.0.0' },
    rules: {
        ownership,
        'effect-must-release': effectMustRelease,
        'require-release-pair': requireReleasePair,
        'svelte-ts-owns-runes': svelteTsOwnsRunes,
    },
};
