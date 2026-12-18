// One encrypted record per browser-local account. Only the current tab holds the key.
const utf8 = new TextEncoder();
const encode = bytes => {
  let s = '';
  for (const byte of bytes) s += String.fromCharCode(byte);
  return btoa(s);
};
const decode = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const random = size => crypto.getRandomValues(new Uint8Array(size));

async function derive(password, salt) {
  const material = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}
async function seal(id, key, salt, plaintext) {
  const iv = random(12);
  const bytes = await crypto.subtle.encrypt({ name:'AES-GCM', iv, additionalData:utf8.encode(id) }, key, plaintext);
  return JSON.stringify([encode(salt), encode(iv), encode(new Uint8Array(bytes))]);
}
async function unlock(id, password, raw) {
  if (!raw) throw Error('credentials');
  const [saltText, iv, data] = JSON.parse(raw);
  const salt = decode(saltText);
  const key = await derive(password, salt);
  try {
    const bytes = await crypto.subtle.decrypt({name:'AES-GCM', iv:decode(iv), additionalData:utf8.encode(id)}, key, decode(data));
    return {key, salt, bytes};
  } catch { throw Error('credentials'); }
}
function checkPassword(password) {
  if (password.trim().length < 12 || password.length > 128) throw Error('length');
}

export async function openAccount(handle, password, create, language) {
  const name = handle.normalize('NFKC').trim();
  if (!/^[\p{L}\p{N}_.-]{3,32}$/u.test(name)) throw Error('handle');
  if (!globalThis.crypto?.subtle || !navigator.locks) throw Error('unsupported');
  const digest = await crypto.subtle.digest('SHA-256', utf8.encode(name.toLowerCase()));
  const id = 'skaterway.account.1.' + encode(new Uint8Array(digest));
  let raw = localStorage.getItem(id);
  let key, salt, state, closed = false;
  // Serialize both within this tab and across tabs. Never overwrite a newer version.
  async function replace(next,beforeRemove) {
    await navigator.locks.request(id, async () => {
      if (closed || localStorage.getItem(id) !== raw) throw Error(closed || raw ? 'stale' : 'exists');
      if (beforeRemove)await beforeRemove();
      if (next === null) localStorage.removeItem(id);
      else localStorage.setItem(id, next);
      raw = next;
    });
  }
  if (create) {
    checkPassword(password);
    if (raw !== null) throw Error('exists');
    state = {name, language, personal:{}, recent:[], remember:true};
    salt = random(16);
    key = await derive(password, salt);
    await replace(await seal(id, key, salt, utf8.encode(JSON.stringify(state))));
  } else {
    const opened = await unlock(id, password, raw);
    ({ key, salt } = opened);
    state = JSON.parse(new TextDecoder().decode(opened.bytes));
    if (localStorage.getItem(id) !== raw) throw Error('stale');
  }
  let pending = Promise.resolve();
  function enqueue(work) {
    const result = pending.then(work);
    pending = result.catch(() => {});
    return result;
  }
  return {
    id, state,
    flush: () => pending,
    save(snapshot) {
      const bytes = utf8.encode(JSON.stringify(snapshot));
      return enqueue(async () => replace(await seal(id, key, salt, bytes)));
    },
    changePassword(current, next) {
      return enqueue(async () => {
        checkPassword(next);
        const { bytes } = await unlock(id, current, raw);
        const newSalt = random(16), newKey = await derive(next, newSalt);
        await replace(await seal(id, newKey, newSalt, bytes));
        key = newKey;
        salt = newSalt;
      });
    },
    remove(current,beforeRemove) {
      return enqueue(async () => {
        await unlock(id, current, raw);
        await replace(null,beforeRemove);
        closed = true;
      });
    },
  };
}
