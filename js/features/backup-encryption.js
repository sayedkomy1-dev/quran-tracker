'use strict';
/* Encrypted backup envelope (Dec 2026).
   AES-256-GCM with a PBKDF2-SHA-256 key. The plain backup path is untouched: this module is only
   called by an explicit "encrypted export" action and by the matching restore action.
   No fallback cipher of any kind: if WebCrypto is unavailable the caller must fail loudly. */
(function(g){
  const FORMAT='imam-encrypted-backup',VERSION=1,ALG='AES-GCM',KEY_BITS=256,IV_BYTES=12,SALT_BYTES=16;
  const KDF={name:'PBKDF2',hash:'SHA-256',iterations:600000};
  const te=new TextEncoder(),td=new TextDecoder();
  function subtle(){return g.crypto?.subtle||null;}
  function toB64(u8){let s='';for(let i=0;i<u8.length;i++)s+=String.fromCharCode(u8[i]);return g.btoa(s);}
  function fromB64(str){const bin=g.atob(String(str||''));const u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);return u8;}
  function isEncryptedBackup(x){
    return !!(x&&x.format===FORMAT&&x.v===VERSION&&x.alg===ALG&&typeof x.payload==='string'&&typeof x.iv==='string'&&x.kdf&&typeof x.kdf.salt==='string');
  }
  async function deriveKey(password,salt,iterations,hash){
    const base=await subtle().importKey('raw',te.encode(String(password)),'PBKDF2',false,['deriveKey']);
    return subtle().deriveKey({name:'PBKDF2',salt,iterations,hash},base,{name:ALG,length:KEY_BITS},false,['encrypt','decrypt']);
  }
  async function encrypt(data,password,options){
    if(!subtle())throw new Error('WEB_CRYPTO_UNAVAILABLE');
    const pw=String(password||'');
    if(pw.length<8)throw new Error('WEAK_PASSWORD');
    const salt=g.crypto.getRandomValues(new Uint8Array(SALT_BYTES));
    const iv=g.crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const key=await deriveKey(pw,salt,KDF.iterations,KDF.hash);
    const cipher=await subtle().encrypt({name:ALG,iv},key,te.encode(JSON.stringify(data)));
    return {
      format:FORMAT,v:VERSION,alg:ALG,
      kdf:{name:KDF.name,hash:KDF.hash,iterations:KDF.iterations,salt:toB64(salt)},
      iv:toB64(iv),
      createdAt:String(options?.createdAt||new Date().toISOString()),
      payload:toB64(new Uint8Array(cipher))
    };
  }
  async function decrypt(envelope,password){
    if(!isEncryptedBackup(envelope))throw new Error('NOT_ENCRYPTED_BACKUP');
    if(!subtle())throw new Error('WEB_CRYPTO_UNAVAILABLE');
    const iterations=Number(envelope.kdf.iterations)||KDF.iterations;
    const key=await deriveKey(String(password||''),fromB64(envelope.kdf.salt),iterations,String(envelope.kdf.hash||KDF.hash));
    let plain;
    try{plain=await subtle().decrypt({name:ALG,iv:fromB64(envelope.iv)},key,fromB64(envelope.payload));}
    catch(_){throw new Error('WRONG_PASSWORD_OR_DAMAGED_FILE');}
    return JSON.parse(td.decode(plain));
  }
  g.ImamBackupEncryption={FORMAT,VERSION,ALG,KDF:{...KDF},isEncryptedBackup,encrypt,decrypt};
})(globalThis);
