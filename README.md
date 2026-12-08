# Baratim Cardápios

Gerador de cardápios em uma única página, usando HTML, CSS e JavaScript puros.

## Estrutura

- `index.html`, `styles.css`, `app.js`: aplicação estática publicada no GitHub Pages.
- `worker/index.js`: Cloudflare Worker que protege a chave da OpenAI e gera as fotografias.
- O navegador compõe a arte final em PNG. A IA gera somente as fotografias; os nomes e preços são desenhados pelo código.
- Não há banco de dados nem histórico remoto nesta primeira versão.

## 1. Publicar no GitHub Pages

1. Abra **Settings → Pages** neste repositório.
2. Em **Build and deployment**, selecione **Deploy from a branch**.
3. Escolha a branch `main` e a pasta `/(root)`.
4. Salve e aguarde a publicação.

URL esperada: https://kowalskyjunior.github.io/baratim-cardapios/

## 2. Publicar o Cloudflare Worker

O Worker mantém a chave da OpenAI fora do código público.

1. Instale Node.js e Wrangler, se ainda não tiver.
2. No terminal, abra a pasta `worker/`.
3. Execute:

   ```bash
   npx wrangler login
   npx wrangler deploy
   ```

4. Cadastre os segredos:

   ```bash
   npx wrangler secret put OPENAI_API_KEY
   npx wrangler secret put APP_PASSWORD
   ```

   - `OPENAI_API_KEY`: chave da API OpenAI.
   - `APP_PASSWORD`: senha compartilhada que a equipe utilizará no gerador.

5. A variável `ALLOWED_ORIGIN` já está no `worker/wrangler.toml` como `https://kowalskyjunior.github.io`. Ela deve conter somente protocolo + host, sem o caminho do projeto.
6. Faça deploy novamente após cadastrar os secrets.

A URL do Worker será semelhante a `https://baratim-cardapios-api.<seu-subdominio>.workers.dev`.

## 3. Conectar o site ao Worker

Abra `app.js` e substitua `workerUrl` no objeto `CONFIG` pela URL publicada pelo Wrangler. Faça commit e aguarde o GitHub Pages atualizar.

## 4. Utilização

1. Abra o endereço do GitHub Pages.
2. Digite os pratos.
3. Informe preço apenas nos itens que devem mostrar valor.
4. Clique em **Gerar cardápio**.
5. Na primeira geração da sessão, informe a senha compartilhada.
6. Aguarde as fotos e a montagem do PNG.
7. Baixe a arte ou compartilhe pelo menu nativo do celular.

## Custos e segurança

- Cada prato gera uma chamada à Images API e pode gerar cobrança na conta OpenAI. A qualidade inicial está configurada como `low`.
- O modelo padrão é `gpt-image-2.6-sunburst`, configurável pela variável `OPENAI_IMAGE_MODEL`.
- Nunca coloque a chave OpenAI no HTML, CSS, JavaScript ou em arquivos commitados.
- `OPENAI_API_KEY` e `APP_PASSWORD` devem existir somente como secrets no Cloudflare Worker.
- A senha é compartilhada; não há contas individuais nem histórico remoto nesta versão. Compartilhe-a apenas com a equipe.
- O Worker não possui rate limit individual neste MVP. A senha compartilhada e CORS são controles básicos; monitore o consumo da API e configure limites de uso no provedor.

## Teste local

Abra a pasta no VS Code com Live Server (porta 5500) ou execute:

```bash
python -m http.server 5500
```

Para testar o Worker localmente, configure temporariamente `ALLOWED_ORIGIN` como `http://127.0.0.1:5500` e use `wrangler dev`. Não deixe essa origem de desenvolvimento na configuração de produção.
