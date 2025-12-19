import { generateText } from 'ai';
import { logger } from '../utils/logger';
import { groq } from '@ai-sdk/groq';
import type { PRWithDiff, JiraIssue, BitbucketCommit } from '../api/types';

interface SheetData {
  date: string;
  prs: PRWithDiff[];
  issues: JiraIssue[];
  commits: BitbucketCommit[];
}

interface SheetEntry {
  done: string[];
  pending: string[];
}

function extractJiraDescription(issue: JiraIssue): string {
  if (!issue.fields.description?.content) return '';

  const textParts: string[] = [];
  for (const block of issue.fields.description.content) {
    if (block.content) {
      for (const item of block.content) {
        if (item.text) {
          textParts.push(item.text);
        }
      }
    }
  }
  return textParts.join(' ').slice(0, 500);
}

function extractBranchFromMessage(message: string): string | null {
  const ticketMatch = message.match(/([A-Z]+-\d+)/);
  if (ticketMatch) {
    return `feature/${ticketMatch[1]}`;
  }
  return null;
}

function buildPrompt(data: SheetData): string {
  console.log('buildPrompt')
  console.log('data: ', JSON.stringify(data))
  const { date, prs, issues, commits } = data;


  let context = `You are analyzing work activity for ${date}. Generate a summary of done and pending items.\n\n`;

  console.log('prs', prs)
  if (prs.length > 0) {
    context += `## Pull Requests (${prs.length})\n`;
    for (const pr of prs) {
      const stats = pr.diffStats;
      const lines = stats ? stats.linesAdded + stats.linesRemoved : 0;
      context += `- PR: "${pr.title}" [${pr.state}]\n`;
      context += `  Branch: ${pr.source.branch.name}\n`;
      context += `  Lines: +${stats?.linesAdded || 0} -${stats?.linesRemoved || 0} (${stats?.filesChanged || 0} files)\n`;
      if (pr.diff && pr.diff.length > 0) {
        context += `  Diff preview:\n${pr.diff.slice(0, 2000)}\n`;
      }
      context += '\n';
    }
  }

  if (issues.length > 0) {
    context += `## Jira Issues (${issues.length})\n`;
    for (const issue of issues) {
      const desc = extractJiraDescription(issue);
      context += `- ${issue.key}: "${issue.fields.summary}"\n`;
      context += `  Type: ${issue.fields.issuetype.name}, Status: ${issue.fields.status.name}\n`;
      context += `  Created: ${issue.fields.created.slice(0, 10)}, Updated: ${issue.fields.updated.slice(0, 10)}\n`;
      if (desc) {
        context += `  Description: ${desc}\n`;
      }
      context += '\n';
    }
  }

  if (commits.length > 0) {
    context += `## Commits (${commits.length})\n`;
    for (const commit of commits) {
      const branch = extractBranchFromMessage(commit.message);
      const msg = commit.message.split('\n')[0];
      context += `- "${msg}"\n`;
      if (branch) {
        context += `  Branch: ${branch}\n`;
      }
    }
  }

  context += `
## Instrucciones

Basándote en la actividad anterior, genera dos listas EN ESPAÑOL.

### Done
Items completados o con progreso. Cada item debe ser una sola línea comenzando con "- " e incluir:
- Tipo de acción (Creé un commit, Creé un PR, Mergeé un PR, Me asignaron una tarea, etc.)
- Descripción corta de lo que se hizo
- Nombre de la rama (ej: feature/ECOM-123) - NO incluir hash de commit ni nombre de repositorio en caso de que no sea relevante (ej: todos los commits son del mismo repositorio)

Ejemplos:
- Creé un commit mejorando la experiencia móvil en la rama feature/ECOM-7939.
- Mergeé un PR de 150 líneas implementando autenticación en la rama feature/AUTH-456.
- Me asignaron la tarea ECOM-789: Implementar validación de formularios.

### Pending
Items que todavía necesitan trabajo:
- PRs abiertos que necesitan review
- Tareas de Jira que no están Done/Closed

Ejemplos:
- Continuar con ECOM-123: Agregar tests unitarios.
- Comenzar la tarea PROJ-456: Configurar pipeline de CI/CD.

REGLAS:
- Escribe TODO en español
- USA el nombre de la rama (feature/XXX-123), NO el hash del commit
- SIEMPRE nombra la rama en el item
- NO menciones el nombre del repositorio en caso de que no sea relevante (ej: todos los commits son del mismo repositorio)
- Sé conciso`;

  return context;
}

export async function generateSheetEntry(data: SheetData): Promise<SheetEntry> {
  const prompt = buildPrompt(data);

  const { text } = await generateText({
    model: groq('llama-3.3-70b-versatile'),
    prompt,
  });

  const lines = text.split('\n');
  const done: string[] = [];
  const pending: string[] = [];

  let section: 'none' | 'done' | 'pending' = 'none';

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.toLowerCase().includes('done') || trimmed.toLowerCase().includes('hecho')) {
      section = 'done';
      continue;
    }
    if (trimmed.toLowerCase().includes('pending') || trimmed.toLowerCase().includes('pendiente')) {
      section = 'pending';
      continue;
    }

    if (trimmed.startsWith('- ')) {
      const item = trimmed.replace(/^- /, '').trim();
      if (section === 'done' && item) {
        done.push(item);
      } else if (section === 'pending' && item) {
        pending.push(item);
      }
    }
  }

  return { done, pending };
}
