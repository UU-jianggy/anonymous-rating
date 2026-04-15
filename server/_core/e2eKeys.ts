/**
 * E2E 端到端加密 - 服务端 RSA 密钥对管理
 *
 * 流程:
 *   1. 服务端启动时生成 RSA-OAEP 2048-bit 密钥对 (每次重启刷新)
 *   2. 客户端 GET /api/pubkey 获取 PEM 格式公钥
 *   3. 客户端: 生成随机 AES-256-GCM 会话密钥 → 用 RSA 公钥包装
 *   4. 客户端: 用 AES 密钥加密请求 payload
 *   5. 服务端: 用 RSA 私钥解密 AES 密钥 → 用 AES 密钥解密 payload
 */

import crypto from "crypto";

interface KeyPair {
  publicKeyPem: string;
  privateKey: crypto.KeyObject;
}

let _keyPair: KeyPair | null = null;

/**
 * 懒加载初始化 RSA 密钥对 (首次调用时生成)
 */
export function getKeyPair(): KeyPair {
  if (!_keyPair) {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
    });
    _keyPair = {
      publicKeyPem: publicKey as string,
      privateKey: crypto.createPrivateKey(privateKey as string),
    };
    console.log("[E2E] RSA-2048 key pair generated.");
  }
  return _keyPair;
}

/**
 * 服务端解密: 解开客户端发来的加密数据包
 * 包格式: { encryptedKey: base64, iv: base64, tag: base64, ciphertext: base64 }
 */
export function decryptPayload(envelope: {
  encryptedKey: string;
  iv: string;
  tag: string;
  ciphertext: string;
}): unknown {
  const { privateKey } = getKeyPair();

  // 1. 用 RSA 私钥解密 AES session key
  const aesKey = crypto.privateDecrypt(
    {
      key: privateKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: "sha256",
    },
    Buffer.from(envelope.encryptedKey, "base64")
  );

  // 2. 用 AES-256-GCM 解密 payload
  const iv = Buffer.from(envelope.iv, "base64");
  const tag = Buffer.from(envelope.tag, "base64");
  const ciphertext = Buffer.from(envelope.ciphertext, "base64");

  const decipher = crypto.createDecipheriv("aes-256-gcm", aesKey, iv);
  decipher.setAuthTag(tag);

  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return JSON.parse(plaintext.toString("utf8"));
}
