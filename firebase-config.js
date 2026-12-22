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

// Live updates (Server and Section Dashboards): onChange() each time today's schedule changes. It listens to
// roadhouseLive/<day> (only when it last changed; the one record browsers may read), so it costs one read when it starts
// and one per change. onError(): it stopped (the page then checks now and then instead). Returns the stop function.
export async function listenLive(day, onChange, onError) {
    const [{ initializeApp, getApps }, { getFirestore, doc, onSnapshot }] = await Promise.all([
        import(`${FIREBASE_SDK}/firebase-app.js`), import(`${FIREBASE_SDK}/firebase-firestore.js`)]);
    let first = true;   // (the first answer is how it is now: the page already has that)
    return onSnapshot(doc(getFirestore(getApps()[0] || initializeApp(firebaseConfig)), 'roadhouseLive', day),
        () => { if (first) first = false; else onChange(); },
        err => { console.error(err); onError(); });
}

// Everyone is signed out when a new show day starts (6 AM to 6 AM Arizona time, MST all year).
// Goes by when THIS device signed in (the ID token's auth_time), not the account's last sign-in, which signing in on
// another device moves to today. Checked when called, every 30 seconds and when the screen wakes.
// Returns the check: it resolves false (and signs out) when the sign-in is from an earlier show day.
const showDay = (ms = Date.now()) => new Date(ms - 13 * 3600e3).toISOString().slice(0, 10);
// A few minutes' sign-in from a server station screen (Login on the Section Dashboard's picker; server leads and managers):
// localStorage holds when they last tapped, clicked, typed or scrolled. 5 minutes without any signs them out (and the
// sign-in page sends the screen back to the Section Dashboard); a pop-up counts down the last 60 seconds.
export const TEMP_SIGN_IN = 'rhTempSignIn';
const IDLE_MS = 5 * 60000, WARN_MS = 60000;
const idleFor = () => Date.now() - Number(localStorage.getItem(TEMP_SIGN_IN) || 0);
function watchIdle(auth, signOut) {
    const touch = () => { if (localStorage.getItem(TEMP_SIGN_IN)) localStorage.setItem(TEMP_SIGN_IN, String(Date.now())); };
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(e => addEventListener(e, touch, { passive: true, capture: true }));
    addEventListener('scroll', touch, { passive: true, capture: true });
    const box = document.createElement('div');
    box.className = 'idle-warn';
    box.hidden = true;
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-labelledby', 'idle-warn-title');
    box.innerHTML = '<style>.idle-warn{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.75)}'
        + '.idle-warn[hidden]{display:none}.idle-warn>div{width:100%;max-width:420px;padding:26px;border:1px solid var(--line-strong,#3a3d40);border-top:4px solid var(--gold,#c79048);'
        + 'border-radius:18px;background:var(--panel,#131516);color:var(--text,#f2f3f4);text-align:center}.idle-warn h2{font-family:Oswald,sans-serif;font-weight:500;'
        + 'text-transform:uppercase;font-size:1.6rem;margin-bottom:6px}.idle-warn p{color:var(--muted,#a7afb2);margin-bottom:6px}.idle-warn b{display:block;margin:10px 0 18px;'
        + 'font-family:Oswald,sans-serif;font-weight:500;font-size:3rem;line-height:1;color:var(--gold,#c79048);font-variant-numeric:tabular-nums}.idle-warn .btn{width:100%}</style>'
        + '<div><h2 id="idle-warn-title">Still there?</h2><p>This screen signs you out soon.</p><b></b><button type="button" class="btn">I’m Still Here</button></div>';
    document.body.append(box);
    const count = box.querySelector('b');
    box.querySelector('button').addEventListener('click', () => { touch(); box.hidden = true; });
    let leaving = false;
    setInterval(async () => {
        if (!localStorage.getItem(TEMP_SIGN_IN) || leaving) { box.hidden = true; return; }
        const left = IDLE_MS - idleFor();
        if (left <= 0) { leaving = true; box.hidden = true; await signOut(auth); return; }
        box.hidden = left > WARN_MS;
        const s = Math.ceil(left / 1000);
        count.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    }, 250);
}

export function signOutDaily(auth, signOut) {
    if (localStorage.getItem(TEMP_SIGN_IN)) watchIdle(auth, signOut);
    const check = async () => {
        const user = auth.currentUser;
        if (!user) return true;
        // (a few minutes' sign-in left idle: signed out as the page opens)
        if (localStorage.getItem(TEMP_SIGN_IN) && idleFor() >= IDLE_MS) { await signOut(auth); return false; }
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
