import { writeFile } from "node:fs/promises";

import { createApi } from "../data/queries.ts";
import { DB_PATH, JSON_PATH } from "../paths.ts";

const api = createApi(DB_PATH);

const payload = {
  meta: api.getMeta(),
  devices: api.listDevices(),
  vendorSupport: api.listVendorSupport(),
  bootloaderPolicies: api.listBootloaderPolicies(),
  registry: api.listRegistry(),
  roms: api.listRoms(),
  mappings: api.listMappings(),
  variants: api.listVariants(),
};

api.close();

await writeFile(JSON_PATH, JSON.stringify(payload, null, 2) + "\n", "utf8");

console.log(
  `Exported ${JSON_PATH}\n  ${payload.devices.length} device(s), ${payload.registry.length} registry entr(ies), ` +
    `${payload.roms.length} ROM(s), ${payload.mappings.length} mapping(s), ` +
    `${payload.vendorSupport.length} vendor support date(s), ` +
    `${payload.bootloaderPolicies.length} bootloader policy(ies)`,
);
