'use strict';

// ==================== 1. FIREBASE COMPAT INIT & STRICT SANITIZER ====================
const firebaseConfig = {
  apiKey: "AIzaSyBeh8Xz76NejSLw0OQIraEOAIe7M3y17aw",
  authDomain: "kavovy-denik-b303c.firebaseapp.com",
  projectId: "kavovy-denik-b303c",
  storageBucket: "kavovy-denik-b303c.firebasestorage.app",
  messagingSenderId: "1084094757489",
  appId: "1:1084094757489:web:8bf6c12b47a470ec9c39d0"
};

let fbAuth = null;
let fbDb = null;
try {
  if (typeof firebase !== 'undefined') {
    if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
    fbAuth = firebase.auth();
    fbDb = firebase.firestore();
    // Offline cache: zápisy bez signálu se odešlou, až bude síť
    fbDb.enablePersistence({ synchronizeTabs: true }).catch(() => {});
  }
} catch (e) {
  console.error('Firebase init error:', e);
}

// STRICT RECURSIVE SANITIZER: guarantees ZERO undefined or NaN reaches Firestore
function cleanForFirestore(val) {
  if (val === undefined) return null;
  if (val === null) return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === 'string' || typeof val === 'boolean') {
    return val;
  }
  if (Array.isArray(val)) {
    return val
      .filter(item => item !== undefined)
      .map(item => cleanForFirestore(item));
  }
  if (typeof val === 'object') {
    const out = {};
    Object.keys(val).forEach(k => {
      const v = val[k];
      if (v !== undefined) {
        out[k] = cleanForFirestore(v);
      }
    });
    return out;
  }
  return null;
}

function getDeviceId() {
  const k = 'kavovy_denik_device_id';
  let id = localStorage.getItem(k);
  if (!id) {
    id = 'dev_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now();
    localStorage.setItem(k, id);
  }
  return id;
}
const DEVICE_ID = getDeviceId();
