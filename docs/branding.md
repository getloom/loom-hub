# Branding

## Uploading a logo and favicon

A `founder`/`leader` can use the "Branding" section of `/admin` to upload, preview and reset a custom logo and favicon. Choosing a file uploads it and replaces any previous one. "Reset" deletes the custom file and restores the default.

| Asset   | Format   | Maximum size | Stored as     |
| ------- | -------- | ------------ | ------------- |
| Logo    | PNG only | 1 MB         | `logo.png`    |
| Favicon | ICO only | 256 KB       | `favicon.ico` |

The format is checked from the file's leading bytes, not its name. Images are not converted or resized, and the uploaded filename is ignored.

The logo replaces the "Loom-Hub" text in the top bar and appears above the headings on `/signin` and `/register`. Browsers cache favicons heavily, so a changed favicon may need a hard reload to show.

## Configuration

- `BRANDING_UPLOAD_PATH`: the directory the files are written into. Defaults to `/var/www/html/branding`. The directory is the only record of the branding; nothing is stored in the database. It must be on a mounted volume, otherwise the files are lost when the container is recreated.
- `BODY_SIZE_LIMIT`: adapter-node defaults this to `512K`, which is below the 1 MB logo cap. Raise it (e.g. `BODY_SIZE_LIMIT="50M"`) to allow logos up to the cap.

## Contract for other consumers

The filenames and URLs below are stable. Both URLs are public, with no sign-in needed.

| Consumer location | Logo                                     | Favicon                                     |
| ----------------- | ---------------------------------------- | ------------------------------------------- |
| Over HTTPS        | `https://hub.<domain>/branding/logo.png` | `https://hub.<domain>/branding/favicon.ico` |
| Hub droplet host  | `/mnt/loom/core/www/branding/logo.png`   | `/mnt/loom/core/www/branding/favicon.ico`   |
| nginx container   | `/srv/www/branding/logo.png`             | `/srv/www/branding/favicon.ico`             |

Consumers must handle a missing custom file:

- On disk, the file does not exist.
- Over HTTPS, the logo returns 404 and the favicon redirects (307) to `/favicon.png`, which is a PNG.

Over HTTPS, responses carry an `ETag` and `Cache-Control: no-cache`, so clients revalidate on each use.

Notes on the production deployment:

- The host and nginx paths assume hub mounts `/mnt/loom/core/www` at `/var/www/html`. Hubs initialized with the older `/var/www:/var/www/html` mount keep the files under `/var/www/branding` on the host instead, off the block volume, and the nginx path does not apply.
- nginx can read the files but does not serve them publicly today.
- The core volume is not in droplet backups and is deleted by `destroyHub`.
