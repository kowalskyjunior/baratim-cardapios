# Baratim Cardápios

Gerador de cardápios em uma única página, usando HTML, CSS e JavaScript puros.

## Como funciona

- O site e a API ficam no mesmo projeto da Vercel.
- `index.html`, `styles.css` e `app.js` formam a interface.
- `api/generate-image.js` gera as fotografias pela OpenAI e mantém a chave da API no servidor.
- O navegador monta o cardápio final em PNG. A IA gera somente as fotos; os nomes e preços são desenhados pelo código.
- Não há banco de dados nem histórico remoto nesta primeira versão.

## Publicar (uma única vez)

1. Entre em [vercel.com](https://vercel.com/) usando sua conta GitHub.
2. Clique em **Add New → Project**.
3. Importe o repositório **kowalskyjunior/baratim-cardapios**.
4. Deixe o Framework Preset como **Other** e mantenha a pasta raiz (`./`).
5. Antes de publicar, adicione estas duas variáveis em **Environment Variables**:
   - `OPENAI_API_KEY`: sua chave da API OpenAI.
   - `APP_PASSWORD`: a senha compartilhada que a equipe digitará no site.
6. Clique em **Deploy**.

Não coloque a chave da OpenAI no código do site, no GitHub ou em mensagens. Cadastre-a somente no campo de variável privada da Vercel.

Se já publicou antes de adicionar as variáveis, cadastre-as em **Project → Settings → Environment Variables** e faça um novo deploy para que elas entrem em vigor.

## Utilização

1. Abra o endereço da Vercel.
2. Digite os pratos.
3. Informe preço apenas nos itens que devem mostrar valor.
4. Clique em **Gerar cardápio**.
5. Na primeira geração da sessão, informe a senha compartilhada.
6. Aguarde as fotos e a montagem do PNG.
7. Baixe a arte ou compartilhe pelo menu nativo do celular.

## Custos e segurança

- Cada prato gera uma chamada à Images API e pode gerar cobrança na conta OpenAI. A qualidade inicial está configurada como `low`.
- O modelo padrão é `gpt-image-2.6-sunburst`.
- A chave OpenAI e a senha da equipe ficam em variáveis de ambiente privadas da Vercel.
- A senha é compartilhada; não há contas individuais nem histórico remoto nesta versão. Compartilhe-a apenas com a equipe.
- Este MVP não tem limite individual de requisições. Mantenha a senha restrita à equipe e acompanhe o consumo da API.

## Teste local

Sirva os arquivos estáticos com Live Server ou:

```bash
python -m http.server 5500
```

A rota `/api/generate-image` funciona no ambiente hospedado pela Vercel; para testá-la localmente, use a Vercel CLI e configure as mesmas variáveis de ambiente no projeto local.
