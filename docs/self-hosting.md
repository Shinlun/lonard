# Host Lonard for your family

This guide installs Lonard on your own server with Docker: the web app, the API, the database, the photo storage and the HTTPS certificates.

One installation is for one family. If you would rather not run a server, we can host Lonard for you: write to [contact@lonard.fr](mailto:contact@lonard.fr).

## What you need

- A Linux server open to the internet on ports 80 and 443, with [Docker](https://docs.docker.com/engine/install/) and Git. Plan for 4 GB of memory, mostly used to build the images, and enough disk for your photos and videos.
- A domain name.
- A [Mailjet](https://www.mailjet.com/) account. Lonard sends the invitations by email, and an account must confirm its address before it can sign in.

## 1. Point three addresses to the server

Create three DNS records with the IP address of the server, under the same domain. For example:

| Address | Used for |
| --- | --- |
| `family.example.com` | The app your family opens |
| `api.family.example.com` | The API |
| `files.family.example.com` | The photos and videos |

## 2. Prepare the emails

In Mailjet:

1. Validate the address or the domain that will send the emails.
2. Create two transactional templates from HTML, with the content of [`base.html`](../self-hosting/email-templates/base.html) and [`recap.html`](../self-hosting/email-templates/recap.html), and publish them. You can change their style, but keep the variables.
3. Note the number (ID) of each template, and the API key with its secret key.

## 3. Get the code and fill in the settings

```bash
git clone https://github.com/Shinlun/lonard.git
cd lonard/self-hosting
cp .env.example .env
```

Open `.env` and fill it in. It gives the command that creates each secret.

- `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` are yours: they create your account, the first admin.
- `MAILJET_BASE_TEMPLATE_ID` is the number of the `base.html` template, and `MAILJET_PERIODIC_RECAP_TEMPLATE_ID` the number of the `recap.html` one.
- Keep a copy of this file in a safe place, outside the server. You need it to restore a backup.

## 4. Start Lonard

Run all the commands below from the `self-hosting` folder.

```bash
docker compose up -d --build
```

The first start builds the images, which takes several minutes. Then open the address of the app and sign in with your admin account.

Once signed in, remove the `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` lines from `.env`. They are ignored as soon as there is an admin.

You can now add the members of your family, and create an account for each one who will use Lonard. They receive an email to confirm their address, with a temporary password.

## Update

Make a backup first, then:

```bash
git pull
docker compose up -d --build
```

The database is updated when the API starts.

## Back up

The database and the photos must be saved together. Lonard is unavailable during these commands:

```bash
mkdir -p backup
docker compose stop api
docker compose exec -T db pg_dump -U lonard -Fc lonard > backup/database.dump
docker compose stop storage
docker run --rm -v lonard_storage_data:/data:ro -v "$PWD/backup:/backup" alpine tar -czf /backup/storage.tar.gz -C /data .
docker compose start storage api
```

Copy the `backup` folder to another machine: a backup that stays on the server is lost with it. Each backup replaces the previous one in this folder.

## Restore

On a new server, do steps 1 and 3 with your saved `.env` file, and put the `backup` folder in `self-hosting`. Do not start Lonard yet. These commands are for an **empty** installation:

```bash
docker compose up -d --wait db
docker compose create storage
docker run --rm -v lonard_storage_data:/data -v "$PWD/backup:/backup:ro" alpine tar -xzf /backup/storage.tar.gz -C /data
docker compose exec -T db pg_restore -U lonard -d lonard < backup/database.dump
docker compose up -d --build
```

Try it once before you need it.

## Turn on the assistant (optional)

The assistant answers questions about your family's Lonard with Claude. The messages and the data it reads are sent to Anthropic, and you pay for its use. Set `ASSISTANT_ENABLED=true` and `ANTHROPIC_API_KEY` in `.env`, then run `docker compose up -d`. The [README](../README.md#-assistant-claude) explains the budgets and the other settings.

## If something does not work

```bash
docker compose ps
docker compose logs --tail 100 api proxy
```

- **The proxy stays "unhealthy" and the API does not start:** the HTTPS certificates could not be created. Check that the three addresses point to the server and that ports 80 and 443 are open.
- **The API restarts in a loop:** its logs say why, after "The API could not start".
- **The emails do not arrive:** check the sender address, the two template numbers and the keys in Mailjet.
- **You changed `DATABASE_PASSWORD` after the first start:** the database keeps the first one. Put it back.

## Install it another way

The [`docker-compose.yml`](../self-hosting/docker-compose.yml) file shows every service and setting. On a platform such as Dokploy, or with a managed database or another S3-compatible storage, keep in mind that:

- `VITE_API_URL` is read when the web image is **built**: changing it needs a new build.
- browsers load the photos directly from the storage, so `STORAGE_ENDPOINT` must be a public address, with HTTPS.
- the app and the API must be on the same domain, for example on two subdomains, or the sign-in does not work.

## License

Lonard is free for any noncommercial use, under the [PolyForm Noncommercial License 1.0.0](../LICENSE.md). Selling it, or selling its hosting, is not allowed.
