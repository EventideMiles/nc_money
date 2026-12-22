# Money app for Nextcloud

Financial management app for Nextcloud. It is loosely based on the concepts of [GnuCash](http://www.gnucash.org).

Basic functionality is working but it is still in a very early stage of development. Use at your own risk.

I will happily accept (working) pull requests for bug fixes, improvements and new (useful) features.

## Installation

### Requirements

- Nextcloud 30 or newer. `appinfo/info.xml` declares `min-version="30"` and a deliberately generous `max-version="99"` so this personal fork is not version-gated on future Nextcloud majors; it is sideloaded, not published to the app store.
- MySQL/MariaDB or PostgreSQL. SQLite is not supported (`appinfo/info.xml` declares the `mysql` and `pgsql` databases only).
- Whatever PHP version your Nextcloud release supports — the app declares no PHP floor of its own (`composer.json` has no runtime `require` section).

### From a release tarball

Release tarballs package the app under a top-level `money/` directory. Extract the tarball into your Nextcloud `custom_apps/` directory so the files land in `custom_apps/money/`, then enable the app:

```bash
tar -xzf money.tar.gz -C /path/to/nextcloud/custom_apps
php occ app:enable money
```

### Build from source

To build the tarball yourself:

```bash
npm ci
npm run build    # bundles JS into js/ and moves emitted CSS into css/
npm run copy     # stages app files into build/dist/
npm run package  # creates money.tar.gz with a top-level money/ directory
```

The app has no Composer runtime dependencies (`composer.json` only lists dev tools), so no `composer install` is needed for a production install.

### Sideloading on Docker / Nextcloud AIO

On Nextcloud AIO the container is `nextcloud-aio-nextcloud` and the custom apps directory is `/var/www/html/custom_apps` (AIO keeps `custom_apps` across container updates). Copy the tarball in, extract it, fix ownership and enable the app:

```bash
docker cp money.tar.gz nextcloud-aio-nextcloud:/tmp/
docker exec -it nextcloud-aio-nextcloud tar -xzf /tmp/money.tar.gz -C /var/www/html/custom_apps
docker exec nextcloud-aio-nextcloud chown -R www-data:root /var/www/html/custom_apps/money
docker exec --user www-data nextcloud-aio-nextcloud php occ app:enable money
```

For a non-AIO Docker setup, substitute your container name and the path to your `custom_apps` directory.

Do **not** use `occ app:install money` for this fork: `app:install` pulls the app from the Nextcloud App Store, and this fork reuses the store app's id (`money`) without being published there, so it would fetch the upstream app instead of these files. For the same reason, avoid `occ app:update --all` and AIO's automatic app updates for `money`, which can overwrite the sideloaded fork with the app-store build.

### Upgrading

Back up Nextcloud and the app directory first, then replace the contents of `custom_apps/money` with a newer tarball and run `php occ upgrade`: schema migrations (such as the DECIMAL conversion) apply automatically and preserve data. Never use `occ app:update` or `occ app:install` for this fork — the store build would overwrite it. See [Keeping this fork updated](#keeping-this-fork-updated) for the CI that watches Nextcloud compatibility.

## Keeping this fork updated

This fork runs on a Nextcloud AIO instance, so staying ahead of platform changes matters more than usual. The CI here watches for it:

- **Dependabot** opens grouped update PRs weekly (npm, composer) and monthly (GitHub Actions). Review and merge them like any other PR — their CI has to be green first.
- The **compatibility canary** (weekly scheduled run) runs the integration tests against the latest Nextcloud stable line and, when one exists, the newest beta/RC. A red canary run means a new Nextcloud release broke something — come fix this app before upgrading AIO. The weekly scan starts once this branch is the default/master branch (scheduled workflows only run from there); manual dispatch works anytime.
- **phpstan** scans `lib/` with Nextcloud's deprecation rules. A failure there means Nextcloud marked an API this app uses as deprecated — fix it before it gets removed. Failures are pinned to the Nextcloud version in `composer.json` (`nextcloud/ocp`), so bumping that pin after an upgrade is what reveals the new deprecations.
- `npm outdated` output is attached to each canary run's summary as a warning-only report on aging frontend dependencies.

To actually see any of this, enable GitHub notifications for Actions and Dependabot in this fork's watch settings (Watch → Custom → Actions, plus Dependabot alerts if you want them).

## User manual

Please see the [wiki](https://github.com/powerpaul17/nc_money/wiki) (coming soon).

## License

Fork modifications copyright (C) 2026 Dalton Sterritt; upstream nc_money copyright remains with its respective authors (principally Paul Tirk). AGPL-3.0-or-later — see LICENSE.md.
