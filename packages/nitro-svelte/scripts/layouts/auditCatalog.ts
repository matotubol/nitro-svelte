import {
    catalogLayoutCodes,
    resolveCatalogLayout,
} from '../../src/features/catalog/layouts/catalogPageLayouts';
import { layoutTestTabName, openCatalogDatabase } from './catalogDatabase';

// Set CATALOG_DATABASE_URL to a mysql:// URL with read access to Turbo.
// This check runs on demand so ordinary builds never require access to a hotel.
const sql = openCatalogDatabase();
try {
    const rows = await sql<{ code: string; pages: number; testPages: number }[]>`
        SELECT MIN(p.layout) AS code, COUNT(*) AS pages,
               COUNT(CASE WHEN parent.name = ${layoutTestTabName} THEN 1 END) AS testPages
        FROM catalog_pages p LEFT JOIN catalog_pages parent ON parent.id = p.parent_id
        WHERE p.has_content = 1 GROUP BY BINARY p.layout ORDER BY code
    `;
    const inUse = new Set(
        rows.filter(row => row.pages > row.testPages).map(row => row.code),
    );
    const report = rows.map(({ code, pages, testPages }) => {
        const layout = resolveCatalogLayout(code);
        return {
            code,
            hotelPages: pages - testPages,
            testPages,
            template: layout?.template ?? '(unknown)',
            policy: layout?.policy ?? 'unknown',
        };
    });
    console.table(report);
    console.log(
        'Client layouts absent from the regular catalog:',
        catalogLayoutCodes.filter(code => !inUse.has(code)).join(', '),
    );
    if (report.some(row => row.policy === 'unknown')) process.exitCode = 1;
} finally {
    await sql.close();
}
