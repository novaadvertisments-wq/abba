// ABBA security check. Run it from the main project folder:
//
//     node scripts/security-check.js
//
// It looks for the mistakes that most often leak a secret key, and tells you
// in plain words what to fix. Run it before every "git push".

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = process.cwd();
let failures = 0;
let warnings = 0;
const ok = (m) => console.log("  ✔ " + m);
const bad = (m, fix) => { failures++; console.log("  ✖ " + m + (fix ? "\n      Fix: " + fix : "")); };
const warn = (m, fix) => { warnings++; console.log("  ! " + m + (fix ? "\n      Tip: " + fix : "")); };
const read = (f) => { try { return fs.readFileSync(path.join(root, f), "utf8"); } catch { return null; } };
const git = (args) => { try { return execSync("git " + args, { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString(); } catch { return null; } };

console.log("\nABBA security check\n");

// 1. .gitignore keeps the secrets file out of GitHub
console.log("1. Is the secrets file kept out of GitHub?");
const ignore = read(".gitignore");
if (ignore === null) bad("There is no .gitignore file.", "Create one containing the line:  .env*.local");
else if (/^\s*\.env(\*|\.local|\*\.local)?\s*$/m.test(ignore) || /^\s*\.env\*\.local\s*$/m.test(ignore)) ok(".gitignore hides the .env files.");
else bad(".gitignore does not hide .env.local.", "Add a line with exactly:  .env*.local");

// 2. Git: is a secrets file tracked, or was it ever saved in history?
console.log("2. Has a secrets file ever been saved to Git?");
if (git("rev-parse --is-inside-work-tree") === null) {
  warn("This folder is not a Git repository, so history was not checked.");
} else {
  const tracked = (git("ls-files") || "").split("\n").filter((f) => /(^|\/)\.env(\.|$)/.test(f) && !/\.example$/.test(f));
  if (tracked.length) bad("These files are tracked by Git: " + tracked.join(", "), "Run:  git rm --cached " + tracked[0] + "   then commit and push. Then replace any key that was inside.");
  else ok("No .env file is tracked by Git.");
  const history = (git("log --all --oneline -- .env .env.local .env.production") || "").trim();
  if (history) bad("A .env file was saved in the Git history (" + history.split("\n").length + " commit(s)).", "Treat the keys inside as exposed and replace them in Supabase. Tell Claude if you need help cleaning the history.");
  else ok("No .env file appears anywhere in the history.");
}

// 3. Look through the code and settings for keys that must never be in the app
console.log("3. Are there secret keys in the code?");
const SKIP = new Set(["node_modules", ".git", ".expo", "dist", "android", "ios", ".claude"]);
const TEXT = /\.(ts|tsx|js|jsx|json|md|env|local|txt|yml|yaml|html)$|(^|\/)\.env/;
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (TEXT.test(e.name) || TEXT.test(path.relative(root, full))) files.push(full);
  }
})(root);
const patterns = [
  [/sb_secret_[A-Za-z0-9_\-]{10,}/, "a Supabase SECRET key"],
  [/sk_(live|test)_[A-Za-z0-9]{10,}/, "a Paystack SECRET key"],
  [/sk-ant-[A-Za-z0-9_\-]{10,}/, "an Anthropic (AI) secret key"],
  [/-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/, "a private key"],
  [/postgres(ql)?:\/\/[^\s:]+:[^\s@]+@/, "a database password inside a connection address"],
];
let found = 0;
for (const f of files) {
  if (path.basename(f) === "security-check.js") continue;
  const text = fs.readFileSync(f, "utf8");
  const rel = path.relative(root, f);
  for (const [re, what] of patterns) if (re.test(text)) { found++; bad(rel + " contains " + what + ".", "Delete it from the file and replace the key in its dashboard."); }
  for (const m of text.matchAll(/eyJ[A-Za-z0-9_\-]{10,}\.([A-Za-z0-9_\-]{10,})\.[A-Za-z0-9_\-]{10,}/g)) {
    try {
      const payload = JSON.parse(Buffer.from(m[1], "base64").toString("utf8"));
      if (payload.role === "service_role") { found++; bad(rel + " contains the Supabase service_role (master) key.", "Remove it now and replace the key in Supabase."); }
    } catch {}
  }
}
if (!found) ok("Checked " + files.length + " files. No secret keys found.");

// 4. The values in .env.local
console.log("4. Is .env.local set up safely?");
const env = read(".env.local");
if (env === null) warn(".env.local was not found, so the app cannot reach the database.");
else {
  const vars = Object.fromEntries(env.split(/\r?\n/).filter((l) => l.includes("=") && !l.trim().startsWith("#")).map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1)]; }));
  const names = Object.keys(vars);
  const risky = names.filter((n) => n.startsWith("EXPO_PUBLIC_") && /SECRET|PRIVATE|SERVICE|PASSWORD|PAYSTACK|ANTHROPIC|GEMINI|OPENAI|CLAUDE|GOOGLE|API_KEY|TOKEN|WEBHOOK/i.test(n));
  if (risky.length) bad("These settings start with EXPO_PUBLIC_, so they are packed INTO the app for everyone to read: " + risky.join(", "), "Never put secrets in EXPO_PUBLIC_ settings. Secrets belong on the server only.");
  else ok("Only public settings are packed into the app.");
  const url = (vars.EXPO_PUBLIC_SUPABASE_URL || "").trim();
  if (!url || url.includes("PASTE")) warn("EXPO_PUBLIC_SUPABASE_URL is not filled in yet.");
  else if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)) bad("EXPO_PUBLIC_SUPABASE_URL should look like https://xxxx.supabase.co (no extra text on the end).", "Fix the address in .env.local.");
  else ok("The database address uses HTTPS and is in the right format.");
  const key = (vars.EXPO_PUBLIC_SUPABASE_KEY || "");
  if (key !== key.trim()) bad("The key line has a blank space at the end.", "Delete the spaces after the key.");
  if (/^sb_secret_/.test(key.trim())) bad("EXPO_PUBLIC_SUPABASE_KEY holds a SECRET key.", "Use the publishable (anon) key instead and replace this one in Supabase.");
}

// 4b. Day 35: the phone may only know the two public Supabase settings, and may never talk to the AI or Paystack itself
console.log("4b. Does the app code stay away from secrets and outside services?");
{
  const hosts = /api\.anthropic\.com|generativelanguage\.googleapis|api\.openai\.com|api\.paystack\.co|\.supabase\.co\/functions\/v1\/(paystack-webhook)/;
  const envUse = /process\.env\.(?!EXPO_PUBLIC_SUPABASE_(URL|KEY)\b|EXPO_OS\b|NODE_ENV\b)[A-Z_]+/;
  let n = 0;
  for (const rel of files.map((f) => path.relative(root, f).replace(/\\/g, "/")).filter((r) => /^src\/.*\.(ts|tsx)$/.test(r))) {
    const text = read(rel) || "";
    if (hosts.test(text)) { n++; bad(rel + " talks to an AI or payment company directly.", "Only server functions may do that. The app asks the server instead."); }
    if (envUse.test(text)) { n++; bad(rel + " reads a setting other than the two public database settings.", "Anything else belongs on the server, not in the app."); }
  }
  if (!n) ok("The app only uses the two public database settings and never calls the AI or Paystack directly.");
}

// 5. Is the app refusing insecure connections?
console.log("5. Does the app insist on HTTPS?");
const sb = read("src/lib/supabase.ts") || "";
if (/startsWith\(\s*["']https:\/\/["']\s*\)/.test(sb)) ok("The app refuses a database address that is not HTTPS.");
else bad("src/lib/supabase.ts no longer checks for HTTPS.", "Restore the check that the address starts with https://");

// 6. Day 49: packages, locked versions, risky code patterns, hardening settings
console.log("6. Packages, risky code and build hardening");
{
  const pkg = JSON.parse(read("package.json") || "{}");
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  if (read("package-lock.json")) ok("package-lock.json exists. Install with  npm ci  so everyone gets the same versions.");
  else bad("There is no package-lock.json.", "Run  npm install  once and keep the file in Git.");
  const loose = Object.entries(deps).filter(([, v]) => /^(\*|latest|x|)$/.test(String(v).trim()) || /^(git|http|github:)/.test(String(v)));
  if (loose.length) bad("These packages are not pinned to a version: " + loose.map(([k]) => k).join(", "), "Give each a real version number.");
  else ok("Every package has a version number.");
  let n = 0;
  for (const rel of files.map((f) => path.relative(root, f).replace(/\\/g, "/")).filter((r) => /^src\/.*\.(ts|tsx)$/.test(r))) {
    const text = read(rel) || "";
    if (/dangerouslySetInnerHTML|\beval\s*\(|new Function\s*\(/.test(text)) { n++; bad(rel + " builds or runs code from text.", "Remove it. Never run text as code."); }
    if (/console\.(log|debug|info)\s*\(/.test(text)) { n++; warn(rel + " prints to the debug log.", "Remove it so nothing private is logged."); }
    if (/(["'`])http:\/\/(?!localhost|127\.0\.0\.1|10\.|192\.168\.)/.test(text)) { n++; bad(rel + " uses a plain http:// address.", "Use https://"); }
    if (/Linking\.openURL\(\s*(?!url\b|String\(data\.authorization_url\))[^)]*\b(link|brief)/.test(text)) { n++; bad(rel + " opens a link someone else typed without checking it.", "Use openSafeLink() from src/lib/safeLink.ts"); }
  }
  if (!n) ok("No code-from-text, debug printing, plain http or unchecked links in the app.");
  const app = JSON.parse(read("app.json") || "{}").expo || {};
  if (app.android && app.android.allowBackup === false) ok("Android backup of app data is off."); else warn("Android backup is not switched off.", "Set expo.android.allowBackup to false in app.json");
  const plug = JSON.stringify(app.plugins || []);
  if (/enableProguardInReleaseBuilds/.test(plug)) ok("Code shrinking and scrambling (R8) is on for release builds."); else warn("R8/ProGuard is not set for release builds.", "Add expo-build-properties in app.json");
}

console.log("\n" + (failures ? "✖ " + failures + " problem(s) to fix." : "✔ All checks passed.") + (warnings ? "  (" + warnings + " tip(s) above)" : "") + "\n");
process.exit(failures ? 1 : 0);
