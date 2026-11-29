// Test double for https://www.gstatic.com/firebasejs/<v>/firebase-app.js
const apps = [];
export function initializeApp(options) { const a = { options }; apps.push(a); return a; }
export function getApps() { return apps; }
export function getApp() { return apps[0]; }
