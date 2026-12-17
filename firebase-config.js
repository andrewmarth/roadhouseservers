// --- Sign-in settings ---
// Shared by login.html and index.html.
//
// 1. Firebase (phone number sign-in): Firebase console > Project settings > General >
//    "Your apps" > Web app > SDK setup and configuration > Config. Paste the values below.
//    These values are public by design; your data is protected by the API's sign-in check.
export const firebaseConfig = {
    apiKey: 'AIzaSyDdwjGBP5ZwdtZhlq8wsLHbgn2UwfYKDrQ',
    authDomain: 'andrew-marth-portal.firebaseapp.com',
    projectId: 'andrew-marth-portal',
    appId: '1:1067689166695:web:d315fcf943f7b8430991c2',
};

// 2. Show times: the API (a Cloud Run function; data in Firestore).
//    Leave empty to show the placeholder.
export const API_URL = 'https://portal-api-673039696492.us-west1.run.app';

// True once the Firebase values above have been filled in
export const isConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.appId);

// Client ID = phone number without the country code, symbols or spaces (e.g. 4805551234)
export function phoneToId(phoneNumber) {
    const digits = String(phoneNumber || '').replace(/\D/g, '');
    return digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
}

// Firebase SDK (pinned version, loaded from Google)
export const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/10.12.2';

// Everyone is signed out when a new show day starts (6 AM to 6 AM Arizona time, MST all year).
// Goes by when THIS device signed in (the ID token's auth_time), not the account's last sign-in, which signing in on
// another device moves to today. Checked when called, every 30 seconds and when the screen wakes.
// Returns the check: it resolves false (and signs out) when the sign-in is from an earlier show day.
const showDay = (ms = Date.now()) => new Date(ms - 13 * 3600e3).toISOString().slice(0, 10);
export function signOutDaily(auth, signOut) {
    const check = async () => {
        const user = auth.currentUser;
        if (!user) return true;
        let authTime;
        try { ({ authTime } = await user.getIdTokenResult()); } catch (err) { console.error(err); return true; } // offline: checked again later
        if (showDay(Date.parse(authTime)) === showDay()) return true;
        await signOut(auth);
        return false;
    };
    setInterval(check, 30000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    return check;
}
