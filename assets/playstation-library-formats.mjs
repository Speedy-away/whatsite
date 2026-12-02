export const formatLabels = {
  pfs: 'PFS', fpkg: 'FPKG', zstd: 'ZSTD', lz4: 'LZ4', packizard: 'Packizard',
  pkg: 'PKG', dump: 'Dump', exfat: 'exFAT', '7z': '7z', rar: 'RAR', zip: 'ZIP',
  iso: 'ISO', chd: 'CHD', cso: 'CSO'
};

export const regionKey = value => ({US: 'USA', EU: 'EUR'}[value] || value || 'Unspecified');

const formatPattern = new RegExp(`\\b(${Object.keys(formatLabels).join('|')})\\b`, 'gi');
const extensionAliases = {zst: 'zstd', zipx: 'zip'};
const archiveFormats = new Set(['7z', 'rar', 'zip', 'zstd', 'lz4']);

export function fileFormats(file, game) {
  const listed = [file.format, file.label, file.variant].filter(Boolean).join(' ');
  const formats = new Set([...listed.matchAll(formatPattern)].map(match => match[0].toLowerCase()));
  try {
    const url = new URL(file.url || '', 'https://whatwhatboy.com');
    const parts = url.pathname.split('/').pop().toLowerCase().split('.');
    // Recognize both components of names such as game.pkg.zst or game.7z.001.
    if (/^\d{3}$/.test(parts.at(-1))) parts.pop();
    const extension = parts.length > 1 ? parts.at(-1) : '';
    const container = extensionAliases[extension] || extension;
    for (const format of archiveFormats.has(container) && parts.length > 2 ? [container, parts.at(-2)] : [container]) {
      if (Object.hasOwn(formatLabels, format)) formats.add(format);
    }
  } catch {
    // An unusable URL supplies no filename evidence.
  }
  if (game.source === 'PFS') formats.add('pfs');
  if (formats.has('fpkg')) formats.delete('pkg');
  return [...formats];
}

export function matchesFormat(facets, format, region, kind) {
  return facets?.some(([fileFormat, fileRegion, fileKind]) =>
    fileFormat === format && (!region || region === fileRegion) && (!kind || kind === fileKind)) ?? false;
}
