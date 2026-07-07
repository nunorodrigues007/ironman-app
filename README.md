# Ironman Trainer

App de treino para preparação de Ironman full distance — plano periodizado, registo de treinos, previsão de tempo de prova, foco técnico e nutrição.

## Correr localmente

```bash
npm install
npm run dev
```

## Deploy no Vercel

### Opção A — via GitHub (recomendado)
1. Cria um repositório novo no GitHub e faz push desta pasta.
2. Em https://vercel.com/new, escolhe "Import Git Repository" e seleciona o repositório.
3. O Vercel deteta automaticamente que é um projeto Vite — não precisas de mudar nenhuma definição.
4. Clica em "Deploy". Fica pronto num URL do tipo `nome-do-projeto.vercel.app`.

Qualquer novo `git push` para o branch principal faz um novo deploy automaticamente.

### Opção B — via Vercel CLI (sem GitHub)
```bash
npm install -g vercel
vercel
```
Segue as instruções no terminal (login, nome do projeto, etc.).

## Notas
- Os dados de treino ficam guardados no `localStorage` do browser de cada pessoa que usa a app — não há base de dados nem servidor. Isto significa que os dados ficam presos a um browser/dispositivo específico (não sincronizam entre telemóvel e computador, por exemplo).
- Para adicionar ao ecrã principal do iPhone: abre o URL no Safari → botão de partilhar → "Adicionar ao Ecrã Principal".
