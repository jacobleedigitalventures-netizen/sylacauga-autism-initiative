# SAI website administration setup

The public website continues to use its existing content until a database is bound. The administration routes fail closed until authentication and database configuration are present.

1. Create a Cloudflare D1 database named sai-website-content. Record the database UUID. Add a Wrangler d1_databases binding named DB for this database (database_name and database_id).
2. In Cloudflare Zero Trust, configure a self-hosted Access application for the canonical host autismsylacauga.org and path /admin (all descendants). Use an Allow policy restricted to named, individually authorized editor emails and one-time PIN or another approved identity provider. Do not bypass Access or allow everyone. Verify /admin/, /admin/api/content, and admin assets are protected; alternate hosts are rejected by the Worker.
3. Set ACCESS_TEAM_DOMAIN (https://<team>.cloudflareaccess.com) and ACCESS_AUD (the application's audience tag) in Wrangler vars. No passwords or service secrets are needed in GitHub.
4. Redeploy. Open https://autismsylacauga.org/admin/ as an allowed user. The first authenticated content request creates tables and seeds the current site. Public content comes from the database after initialization. If D1 is unbound, static defaults remain available. Do not remove the database binding after editors start using it.
5. Test an unauthorized session, authorized login, draft creation, publication, calendar download, event cancellation, and rollback. Review the privacy policy with leadership.

Uploads are public by URL and limited to 1 MB per file. Link larger public PDFs instead. Only JPG, PNG, WebP and PDF are accepted. No member records, screening responses or sensitive personal information. All authorized editors may publish; user access is managed in Cloudflare Access. The history tab lists the latest 100 revisions. Test.mjs uses Node's local SQLite and mock Access keys for integration tests; it is not deployed as an asset. Run node test.mjs on Node 22+.

## Public website and maintenance

Public routes use separate HTML files; existing root hash links redirect in the browser. The public content API keeps each page current. Event details and sitemap are rendered by the Worker directly from published records. The officer guide is at /admin/guide/. Content JSON export is available in Change History; it excludes uploaded media and is not a full database restore. Keep periodic full D1 exports using the Cloudflare dashboard or Wrangler, including media and history, in secure storage. Never publish a database export or share it publicly. Search Console verification and sitemap submission are account-owner tasks. Test all routes, keyboard navigation, mobile layouts, publishing, draft isolation, event sharing and unauthorized access after deploying.

## Community gallery
The gallery collection is backward compatible with existing D1 content and older revisions. Up to 60 photos; only published entries with confirmed permission appear publicly. Photos are re-encoded in the browser to fit the existing 1 MB upload limit. Uploaded media remains public by URL even if an entry is unpublished or deleted; requests for permanent removal require technical administration and consideration of stored history/backups. Obtain appropriate consent before upload. The public carousel hides when empty, pauses for reduced motion and on mobile by default, and provides manual controls and full-photo viewing.
