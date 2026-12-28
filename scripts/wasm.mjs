// The barcode reader's own file, served from this app and not from someone else's address.
import { copyFile } from "node:fs/promises";
await copyFile(new URL("../node_modules/zxing-wasm/dist/reader/zxing_reader.wasm", import.meta.url), new URL("../public/zxing_reader.wasm", import.meta.url));
