# Optional private backup prototype

Disabled unless the mobile build defines EXPO_PUBLIC_STORYVIEW_VAULT as a trusted HTTPS origin without a trailing slash. Never put credentials in this variable. No deployed endpoint. Use synthetic data only.

Run `node services/check-vault.mjs` from the project root with Node 24. The rehearsal uses temporary storage and loopback. For isolated development set STORYVIEW_VAULT_DIR to a private absolute directory outside the repository and run `node services/vault.mjs`. This single process listens on 127.0.0.1 port 3949. Do not expose it publicly.

POST creates one account and encrypted blob, PUT replaces it, GET retrieves it and DELETE removes it at /v1/vault. Maximum 128 MiB. There is no scheduler or email login. The device derives separate account and archive keys from the recovery code. Anyone with the code can read and change backups. The bearer token alone can fetch, replace or delete ciphertext. No reset. Clearing the screen leaves the account intact. Deletion unlinks the service file. It does not erase copies elsewhere, host snapshots or local boards.

Before enabling accounts, review the protocol and client, restrict access through a trusted private HTTPS proxy, suppress header and body logging, set quotas and rate limits and define retention, abandoned staging cleanup and deletion across infrastructure. The host can observe IP, timing, sizes and account activity. Verify upload, redirects, interrupted replacement, deletion and cross-device restore on both platforms. Unrestricted account creation can exhaust disk space.
