import { SQL } from 'bun';

export const layoutTestTabName = 'react_layout_tests';

export function openCatalogDatabase(): SQL {
    const url = process.env.CATALOG_DATABASE_URL;
    if (!url)
        throw new Error('Set CATALOG_DATABASE_URL to the Turbo MySQL database URL.');
    return new SQL(url, {
        allowPublicKeyRetrieval: ['127.0.0.1', 'localhost', '[::1]'].includes(
            new URL(url).hostname,
        ),
    });
}
