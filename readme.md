Você pode colocar na documentação algo assim:

# 1. Primeira execução (login Proton)

Subir ambiente de login:

```bash
docker compose up proton-login
```

Abrir no navegador:

```text
http://localhost:6080/vnc.html
```

Fazer login normalmente no Proton Mail.

Quando a inbox abrir:

```bash
Ctrl+C
```

A sessão ficará salva em:

```text
./proton-session
```

---

# 2. Iniciar o bot

Executar em segundo plano:

```bash
docker compose up -d proton-alert-bot
```

Verificar logs:

```bash
docker compose logs -f proton-alert-bot
```

---

# 3. Parar o bot

```bash
docker compose stop proton-alert-bot
```

---

# 4. Reiniciar o bot

```bash
docker compose restart proton-alert-bot
```

---

# 5. Atualizar código do bot

Após alterar `bot.js`:

```bash
docker compose restart proton-alert-bot
```

Se alterar dependências (`package.json`):

```bash
docker compose down
docker compose up -d proton-alert-bot
```

---

# 6. Verificar containers ativos

```bash
docker ps
```

Ver todos (inclusive parados):

```bash
docker ps -a
```

---

# 7. Ver logs

Bot:

```bash
docker compose logs -f proton-alert-bot
```

Login:

```bash
docker compose logs -f proton-login
```

---

# 8. Recriar sessão Proton

Parar containers:

```bash
docker compose down
```

Remover sessão salva:

```bash
rm -rf proton-session
```

Windows PowerShell:

```powershell
Remove-Item .\proton-session -Recurse -Force
```

Executar login novamente:

```bash
docker compose up proton-login
```

---

# 9. Atualizar imagens Docker

```bash
docker compose pull
```

Recriar containers:

```bash
docker compose up -d
```

---

# 10. Subida completa após reiniciar o PC

Se o Docker Desktop estiver configurado para iniciar automaticamente:

```text
Docker Desktop
↓
proton-alert-bot inicia sozinho
↓
bot.js inicia sozinho
↓
sessão Proton carregada de ./proton-session
↓
monitoramento ativo
```

Com `restart: unless-stopped`, normalmente basta ligar o computador que o bot volta a funcionar sem intervenção manual.
