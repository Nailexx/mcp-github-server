import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import * as dotenv from "dotenv";
dotenv.config();

const GITHUB_TOKEN = process.env.GITHUB_TOKEN || "";
const BASE_URL = "https://api.github.com";

async function githubRequest(endpoint: string) {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: "application/vnd.github.v3+json",
    },
  });
  if (!response.ok) throw new Error(`GitHub API error: ${response.status}`);
  return response.json();
}

const server = new McpServer({
  name: "mcp-github",
  version: "1.0.0",
});

// Outil 1 : lister ses repos
server.tool(
  "list_repos",
  "Liste tous les dépôts de l'utilisateur connecté",
  {},
  async () => {
    const repos = await githubRequest("/user/repos?sort=updated&per_page=10");
    const result = repos.map((r: any) => `- ${r.full_name} (${r.visibility})`).join("\n");
    return { content: [{ type: "text", text: result }] };
  }
);

// Outil 2 : voir les infos d'un repo
server.tool(
  "get_repo",
  "Récupère les infos d'un dépôt GitHub",
  { owner: z.string(), repo: z.string() },
  async ({ owner, repo }) => {
    const data = await githubRequest(`/repos/${owner}/${repo}`);
    const result = `Repo : ${data.full_name}\nDescription : ${data.description}\nStars : ${data.stargazers_count}\nLanguage : ${data.language}`;
    return { content: [{ type: "text", text: result }] };
  }
);

// Outil 3 : lister les issues d'un repo
server.tool(
  "list_issues",
  "Liste les issues ouvertes d'un dépôt",
  { owner: z.string(), repo: z.string() },
  async ({ owner, repo }) => {
    const issues = await githubRequest(`/repos/${owner}/${repo}/issues?state=open&per_page=10`);
    if (issues.length === 0) return { content: [{ type: "text", text: "Aucune issue ouverte." }] };
    const result = issues.map((i: any) => `#${i.number} - ${i.title}`).join("\n");
    return { content: [{ type: "text", text: result }] };
  }
);

// Outil 4 : créer un repo
server.tool(
  "create_repo",
  "Crée un nouveau dépôt GitHub",
  { 
    name: z.string(), 
    description: z.string().optional(),
    isPrivate: z.boolean().optional()
  },
  async ({ name, description, isPrivate }) => {
    const response = await fetch(`${BASE_URL}/user/repos`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        Accept: "application/vnd.github.v3+json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        description: description || "",
        private: isPrivate || false,
        auto_init: true
      }),
    });
    if (!response.ok) throw new Error(`GitHub API error: ${response.status}`);
    const data = await response.json();
    return { content: [{ type: "text", text: `Repo créé : ${data.html_url}` }] };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Serveur MCP GitHub démarré");
}

main();