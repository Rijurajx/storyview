import { File, FileMode, Directory, Paths } from "expo-file-system";
import { getDocumentAsync } from "expo-document-picker";
import { fetch } from "expo/fetch";
import {
  AESEncryptionKey,
  AESSealedData,
  aesDecryptAsync,
  aesEncryptAsync,
  getRandomBytes,
  randomUUID,
} from "expo-crypto";
import { bytesToHex } from "@noble/hashes/utils.js";
import {
  pack,
  unpack,
  restoreCopies,
  accountToken,
  ArchiveError,
  missingMedia,
  type Crypt,
} from "./archive";
import { photo } from "./library";
import type { DB } from "./store";

const crypt: Crypt = async (raw) => {
  const key = await AESEncryptionKey.import(raw);
  return {
    seal: async (bytes, additionalData) =>
      (await aesEncryptAsync(bytes, key, { additionalData })).combined(),
    open: (bytes, additionalData) =>
      aesDecryptAsync(AESSealedData.fromCombined(bytes), key, {
        additionalData,
      }),
  };
};
export const newCode = () => bytesToHex(getRandomBytes(32));
export const endpoint = process.env.EXPO_PUBLIC_STORYVIEW_VAULT;
const limit = 128 * 1024 * 1024;
export type Operation =
  "export" | "import" | "create" | "update" | "recover" | "delete";
async function remote(code: string, method: string, file: File) {
  if (!endpoint || !/^https:\/\/[a-zA-Z0-9.-]+(:[0-9]+)?$/.test(endpoint))
    throw Error("No server");
  const upload = method === "POST" || method === "PUT";
  if (upload && file.size > limit) throw Error("Too large");
  const response = await fetch(endpoint + "/v1/vault", {
    method,
    headers: {
      "Content-Type": "application/octet-stream",
      Authorization: "Bearer " + accountToken(code),
    },
    credentials: "omit",
    redirect: "error",
    body: upload ? file : undefined,
  });
  if (!response.ok || response.redirected) throw Error("Service unavailable");
  if (method === "GET") {
    const length = Number(response.headers.get("Content-Length"));
    if (
      !Number.isSafeInteger(length) ||
      length < 53 ||
      length > limit ||
      !response.body
    )
      throw Error("Bad length");
    const reader = response.body.getReader();
    file.create();
    const writer = file.open();
    try {
      let total = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > length) throw Error("Too large");
        await writer.writeBytes(value);
      }
      if (total !== length) throw Error("Incomplete");
    } finally {
      writer.close();
      reader.releaseLock();
    }
  }
}
function asset(path: string) {
  const f = photo(path);
  return f.exists
    ? { size: f.size, open: () => f.open(FileMode.ReadOnly) }
    : null;
}
export const unreadable = (db: DB) => missingMedia(db, asset);
export function explain(error: unknown) {
  if (error instanceof ArchiveError)
    return {
      code: "This recovery code doesn’t open that file. Check the code, or the file it belongs to.",
      format: "That isn’t a Storyview backup file.",
      damaged:
        "This file is incomplete or damaged. Try another copy. Nothing here has changed.",
    }[error.reason];
  if (Paths.availableDiskSpace < 60000000)
    return "There isn’t enough free space on this device. Nothing here has changed.";
  return "Couldn’t finish. Check your file, folder or service. Your boards here are unchanged.";
}
async function seal(db: DB, code: string, file: File) {
  file.create();
  const writer = file.open();
  try {
    await pack(db, code, getRandomBytes(16), crypt, writer, asset);
  } finally {
    writer.close();
  }
}
async function recover(db: DB, code: string, file: File) {
  const staged: string[] = [];
  const reader = file.open(FileMode.ReadOnly);
  let restored = false;
  try {
    const info = await unpack(reader, file.size, code, crypt, (ext) => {
      const name = randomUUID().toLowerCase() + "." + ext;
      const f = photo(name + ".tmp");
      if (photo(name).exists || f.exists) throw Error("Collision");
      f.create();
      staged.push(name);
      return { name, writer: f.open() };
    });
    const count = restoreCopies(db, info, () => {
      for (const name of staged) photo(name + ".tmp").moveSync(photo(name));
    });
    restored = true;
    return count;
  } finally {
    reader.close();
    if (!restored)
      for (const name of staged)
        for (const suffix of ["", ".tmp"]) {
          const f = photo(name + suffix);
          if (f.exists) f.delete();
        }
  }
}
export async function operate(db: DB, operation: Operation, code: string) {
  const file = new File(
    Paths.cache,
    "storyview-" + randomUUID() + ".storyview",
  );
  try {
    if (operation === "import") {
      const result = await getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });
      if (result.canceled) return "No file selected.";
      const selected = new File(result.assets[0].uri);
      try {
        return (
          "Restored. New copies on your shelf: " +
          (await recover(db, code, selected))
        );
      } finally {
        if (selected.uri.startsWith(Paths.cache.uri) && selected.exists)
          selected.delete();
      }
    }
    if (operation === "export") {
      const folder = await Directory.pickDirectoryAsync();
      await seal(db, code, file);
      const output = folder.createFile(file.name, "application/octet-stream");
      const src = file.open(FileMode.ReadOnly);
      try {
        const dst = output.open(FileMode.WriteOnly);
        try {
          for (let left = file.size; left > 0; left -= 524288)
            await dst.writeBytes(await src.readBytes(Math.min(left, 524288)));
        } finally {
          dst.close();
        }
      } finally {
        src.close();
      }
      if (output.size !== file.size) throw Error("Incomplete");
      return "Encrypted copy saved. Keep the recovery code separately.";
    }
    if (operation === "delete") {
      await remote(code, "DELETE", file);
      return "Account and remote copy deleted. Local boards are unchanged.";
    }
    if (operation === "recover") {
      await remote(code, "GET", file);
      return (
        "Restored. New copies on your shelf: " + (await recover(db, code, file))
      );
    }
    await seal(db, code, file);
    await remote(code, operation === "create" ? "POST" : "PUT", file);
    return operation === "create"
      ? "Backup account created with one encrypted copy."
      : "Encrypted account copy replaced.";
  } finally {
    if (file.exists) file.delete();
  }
}
