export function deviceName(device: {
  name: string | null;
  codename: string;
}): string {
  return device.name ?? device.codename;
}

interface BrandedName {
  name: string | null;
  vendorName: string;
  codename: string;
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** Whether the brand appears as a whole word, in any position. */
function mentionsBrand(name: string, brand: string): boolean {
  const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    `(^|[^\\p{L}\\p{N}])${escaped}([^\\p{L}\\p{N}]|$)`,
    "iu",
  ).test(name);
}

/**
 * The model name with its brand, unless the name already carries that brand.
 * Sources are inconsistent: some report "Xiaomi 13", others "Galaxy A52s 5G"
 * under Samsung, and some put the brand after an article, as in "The Fairphone
 * (Gen. 6)".
 */
export function brandedDeviceName(device: BrandedName): string {
  const name = device.name ?? device.codename;
  const brand = device.vendorName.trim();
  if (!brand) return name;
  const branded =
    normalize(name).startsWith(normalize(brand)) || mentionsBrand(name, brand);
  return branded ? name : `${brand} ${name}`;
}
