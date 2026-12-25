# ✦ 星河心愿存档 (`wishes/`)

本文件夹用于保存访客在 **Eternal Memories** 网页中许下的心愿。

当配置好 [cloudflare-worker/wish-worker.js](../cloudflare-worker/wish-worker.js) 并将 Worker 地址填入 [memories.js](../memories.js) 的 `wishSync.endpoint` 后，每次在网页中写下心愿并由流星带走时，系统都会自动在本目录生成一条独立的心愿记录文件（例如 `2026-12-25_203015_wish.md`）。
