#!/usr/bin/env node

// GitHub counts asset downloads, not distinct people or successful installations.
const repository = process.env.SOLAR_GITHUB_REPOSITORY || 'j4mesbst/Solar';
if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
  console.error('SOLAR_GITHUB_REPOSITORY doit être au format propriétaire/dépôt.');
  process.exitCode = 1;
} else {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'solar-release-downloads',
    ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
  };
  let page = 1;
  const versions = [];
  try {
    while (true) {
      const response = await fetch(`https://api.github.com/repos/${repository}/releases?per_page=100&page=${page}`, { headers });
      if (!response.ok) throw new Error(`GitHub API HTTP ${response.status}`);
      const releases = await response.json();
      if (!Array.isArray(releases)) throw new Error('Réponse GitHub invalide.');
      for (const release of releases) {
        const assets = (release.assets || []).filter((asset) => /\.(dmg|exe|msi)$/i.test(asset.name || ''));
        if (!assets.length) continue;
        versions.push({
          version: release.tag_name,
          macos: assets.filter((asset) => /\.dmg$/i.test(asset.name)).reduce((sum, asset) => sum + asset.download_count, 0),
          windows: assets.filter((asset) => /\.(exe|msi)$/i.test(asset.name)).reduce((sum, asset) => sum + asset.download_count, 0),
        });
      }
      if (releases.length < 100) break;
      page += 1;
    }
    console.table(versions.map((row) => ({ ...row, total: row.macos + row.windows })));
    console.log(`Téléchargements des installateurs : ${versions.reduce((sum, row) => sum + row.macos + row.windows, 0)}`);
    console.log('Un téléchargement peut être répété par la même personne et ne prouve pas une installation.');
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
