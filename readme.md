# Proton Sentinel - Docker Usage Guide

## Overview

Proton Sentinel is a lightweight Proton Mail monitoring bot built with Playwright, Docker, and Discord webhooks.

The bot monitors a Proton Mail inbox, analyzes incoming emails based on custom rules and keywords, and sends alerts to Discord when important messages are detected.

---

# 1. First Run - Proton Login

Start the login environment:

```bash
docker compose up proton-login
```

Open the browser and navigate to:

```text
http://localhost:6080/vnc.html
```

Log in to your Proton Mail account.

Once the inbox is fully loaded, stop the login container:

```text
Ctrl + C
```

The authenticated browser session will be saved in:

```text
./proton-session
```

---

# 2. Start the Bot

Run the bot in the background:

```bash
docker compose up -d proton-alert-bot
```

View logs:

```bash
docker compose logs -f proton-alert-bot
```

---

# 3. Stop the Bot

```bash
docker compose stop proton-alert-bot
```

---

# 4. Restart the Bot

```bash
docker compose restart proton-alert-bot
```

---

# 5. Update Source Code

If only `bot.js` was modified:

```bash
docker compose restart proton-alert-bot
```

If `.env`, `package.json`, or `docker-compose.yml` was modified:

```bash
docker compose down
docker compose up -d proton-alert-bot
```

---

# 6. Check Running Containers

Show active containers:

```bash
docker ps
```

Show all containers:

```bash
docker ps -a
```

---

# 7. View Logs

Bot logs:

```bash
docker compose logs -f proton-alert-bot
```

Login environment logs:

```bash
docker compose logs -f proton-login
```

---

# 8. Recreate the Proton Session

Stop all containers:

```bash
docker compose down
```

Remove the saved session.

Linux/macOS:

```bash
rm -rf proton-session
```

Windows PowerShell:

```powershell
Remove-Item .\proton-session -Recurse -Force
```

Run the login environment again:

```bash
docker compose up proton-login
```

---

# 9. Update Docker Images

Pull the latest images:

```bash
docker compose pull
```

Recreate the containers:

```bash
docker compose down
docker compose up -d proton-alert-bot
```

---

# 10. Automatic Startup

If Docker Desktop is configured to start automatically with the operating system and the service is configured with:

```yaml
restart: unless-stopped
```

the bot will automatically restart after a system reboot.

Startup sequence:

```text
System Boot
↓
Docker Desktop Starts
↓
Proton Sentinel Container Starts
↓
bot.js Starts
↓
Saved Proton Session Loaded
↓
Monitoring Active
```

---

# Troubleshooting

### Session Expired

If the logs show:

```text
Proton Mail: Sign-in
```

the saved session is no longer valid.

Recreate the session by following the steps in Section 8.

### Verify Bot Status

```bash
docker ps
```

### Monitor Resource Usage

```bash
docker stats
```

### Follow Live Logs

```bash
docker compose logs -f proton-alert-bot
```

---

# Project Structure

```text
.
├── bot.js
├── login.js
├── docker-compose.yml
├── package.json
├── .env
├── proton-session/ (created automitically when login)
└── README.md
```
