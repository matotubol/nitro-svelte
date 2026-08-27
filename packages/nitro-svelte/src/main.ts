import './index.css';

import { mount } from 'svelte';

import App from './App.svelte';
import { installDebugTools } from './core/diagnostics/debug.svelte';

const target = document.getElementById('root');

if (!target) throw new Error('Missing #root element');

installDebugTools();

export default mount(App, { target });
