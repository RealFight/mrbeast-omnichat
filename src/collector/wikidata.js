/**
 * Collects verified biographical facts, cross-platform identifiers, and ventures
 * from the public Wikipedia REST API and Wikidata entity API (Q57618112).
 */
export async function collectWikiAndWikidata() {
  const headers = { 'User-Agent': 'MrBeastOmniChat/1.0 (https://github.com/local/mrbeast-omnichat)' };
  const result = {
    platform: 'Wikipedia & Wikidata',
    status: 'ok',
    biography: null,
    wikidataIds: {},
    errors: []
  };

  try {
    const wikiRes = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/MrBeast', {
      headers,
      signal: AbortSignal.timeout(10000)
    });
    if (wikiRes.ok) {
      const wiki = await wikiRes.json();
      result.biography = {
        title: wiki.title,
        description: wiki.description,
        extract: wiki.extract,
        sourceUrl: wiki.content_urls?.desktop?.page || 'https://en.wikipedia.org/wiki/MrBeast',
        lastModified: wiki.timestamp
      };
    } else {
      result.errors.push(`Wikipedia HTTP ${wikiRes.status}`);
    }
  } catch (err) {
    result.errors.push(`Wikipedia error: ${err.message}`);
  }

  try {
    const wdRes = await fetch(
      'https://www.wikidata.org/w/api.php?action=wbgetentities&ids=Q57618112&format=json',
      { headers, signal: AbortSignal.timeout(10000) }
    );
    if (wdRes.ok) {
      const wd = await wdRes.json();
      const claims = wd.entities?.Q57618112?.claims || {};
      const readClaim = (prop) =>
        (claims[prop] || []).map((c) => c.mainsnak?.datavalue?.value).filter(Boolean);

      result.wikidataIds = {
        entityId: 'Q57618112',
        youtubeChannelIds: readClaim('P2397'),
        twitterHandle: readClaim('P2002')[0] || 'MrBeast',
        instagramHandle: readClaim('P2003')[0] || 'mrbeast',
        facebookId: readClaim('P2013')[0] || 'MrBeast6000',
        tiktokHandle: readClaim('P7085')[0] || 'mrbeast',
        twitchHandle: readClaim('P5797')[0] || 'mrbeast6000'
      };
    } else {
      result.errors.push(`Wikidata HTTP ${wdRes.status}`);
    }
  } catch (err) {
    result.errors.push(`Wikidata error: ${err.message}`);
  }

  if (result.errors.length > 0 && !result.biography) {
    result.status = 'partial-error';
  }
  return result;
}
