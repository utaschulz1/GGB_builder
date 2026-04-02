import {
  WorkflowEntrypoint,
  WorkflowStep,
  WorkflowEvent,
} from 'cloudflare:workers';
import { getHeadAndTree, createBlob, createTreeAndCommit, GitHubEnv } from './github';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface RecipeWorkflowParams {
  slug: string;
  draft: string;
  today: string;
}

interface ApprovalEvent {
  approved: boolean;
  editedMd: string;
}

interface ImagesReadyEvent {
  heroKey: string;
  gridKey: string;
  stepKeys: string[];
}

export interface WorkflowState {
  stage: 'rewriting' | 'awaiting-approval' | 'awaiting-images' | 'committing' | 'done' | 'error';
  generatedMd?: string;
  finalMd?: string;
  commitSha?: string;
  error?: string;
}

// ── Env ────────────────────────────────────────────────────────────────────────

export interface Env extends GitHubEnv {
  RECIPE_WORKFLOW: Workflow;
  R2: R2Bucket;
  KV: KVNamespace;
  AI: Ai;
}

// ── Fallback system prompt ─────────────────────────────────────────────────────

const SYSTEM_PROMPT_FALLBACK = `You are a recipe editor for the GGB Meal Prep project.
Rewrite the draft as a finished recipe markdown file in the GGB format.
Output ONLY the markdown — no commentary.`;

// ── Workflow ───────────────────────────────────────────────────────────────────

export class RecipeWorkflow extends WorkflowEntrypoint<Env, RecipeWorkflowParams> {
  async run(event: WorkflowEvent<RecipeWorkflowParams>, step: WorkflowStep) {
    const { slug, draft, today } = event.payload;
    const instanceId = event.instanceId;

    const setState = (state: WorkflowState) =>
      this.env.KV.put(`state:${instanceId}`, JSON.stringify(state), { expirationTtl: 86400 * 7 });

    try {
      // ── Stage 2: AI rewrite ────────────────────────────────────────────────
      const systemPrompt = await step.do('load-system-prompt', async () => {
        const stored = await this.env.KV.get('system-prompt');
        return stored ?? SYSTEM_PROMPT_FALLBACK;
      });

      const generatedMd = await step.do('rewrite-draft', async () => {
        const userMessage = `Slug: ${slug}\nDate: ${today}\n\nDraft:\n\n${draft}`;
        const response = await this.env.AI.run('@cf/openai/gpt-oss-20b', {
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage },
          ],
          max_tokens: 2048,
        }) as { response?: string; choices?: { message: { content: string } }[] };
        const text = response.response ?? response.choices?.[0]?.message?.content;
        if (!text) throw new Error('AI returned empty response: ' + JSON.stringify(response));
        return text.trim();
      });

      await step.do('save-generated-md', async () => {
        await setState({ stage: 'awaiting-approval', generatedMd });
        await this.env.R2.put(`${slug}/recipe_generated.md`, generatedMd);
      });

      // ── Stage 3: wait for human approval ──────────────────────────────────
      const approvalEvent = await step.waitForEvent<ApprovalEvent>('md-approved', {
        type: 'md-approved',
        timeout: '1 hours',
      });

      if (!approvalEvent.payload.approved) {
        await setState({ stage: 'error', error: 'Rejected by user' });
        return;
      }

      const approvedMd = approvalEvent.payload.editedMd;

      await step.do('save-approved-md', async () => {
        await setState({ stage: 'awaiting-images', generatedMd, finalMd: approvedMd });
        await this.env.R2.put(`${slug}/recipe_approved.md`, approvedMd);
      });

      // ── Stage 4: wait for image uploads ───────────────────────────────────
      const imagesEvent = await step.waitForEvent<ImagesReadyEvent>('images-ready', {
        type: 'images-ready',
        timeout: '1 hours',
      });

      const { heroKey, gridKey, stepKeys } = imagesEvent.payload;

      await step.do('set-committing', async () => {
        await setState({ stage: 'committing', generatedMd, finalMd: approvedMd });
      });

      // ── Stage 5: commit to GitHub ──────────────────────────────────────────
      // Each file is fetched and committed in its own step to stay within CPU limits.

      // Get the current HEAD SHA once — shared across all blob steps
      const { headSha, baseTreeSha } = await step.do('github-get-head', () =>
        getHeadAndTree(this.env),
      );

      const mdBlobSha = await step.do('github-blob-md', () =>
        createBlob(this.env, approvedMd, 'utf-8'),
      );

      const heroBlobSha = await step.do('github-blob-hero', async () => {
        const obj = await this.env.R2.get(heroKey);
        if (!obj) throw new Error('R2 hero not found');
        return createBlob(this.env, new Uint8Array(await obj.arrayBuffer()), 'base64');
      });

      const gridBlobSha = await step.do('github-blob-grid', async () => {
        const obj = await this.env.R2.get(gridKey);
        if (!obj) throw new Error('R2 grid not found');
        return createBlob(this.env, new Uint8Array(await obj.arrayBuffer()), 'base64');
      });

      const stepBlobShas: string[] = [];
      for (let i = 0; i < stepKeys.length; i++) {
        const sha = await step.do(`github-blob-step-${i}`, async () => {
          const obj = await this.env.R2.get(stepKeys[i]);
          if (!obj) throw new Error(`R2 step ${i} not found`);
          return createBlob(this.env, new Uint8Array(await obj.arrayBuffer()), 'base64');
        });
        stepBlobShas.push(sha);
      }

      const commitSha = await step.do('github-commit', () => {
        const treeItems = [
          { path: `text/en/recipes/${slug}.md`, sha: mdBlobSha },
          { path: `images/${slug}/hero.jpg`, sha: heroBlobSha },
          { path: `images/${slug}/steps_grid.jpg`, sha: gridBlobSha },
          ...stepKeys.map((_, i) => ({
            path: `images/${slug}/step_${String(i + 1).padStart(2, '0')}.jpg`,
            sha: stepBlobShas[i],
          })),
        ];
        return createTreeAndCommit(this.env, headSha, baseTreeSha, treeItems, `Add recipe: ${slug}`);
      });

      // ── Done ──────────────────────────────────────────────────────────────
      await step.do('mark-done', async () => {
        await this.env.KV.put(
          `state:${instanceId}`,
          JSON.stringify({ stage: 'done', generatedMd, finalMd: approvedMd, commitSha } as WorkflowState),
          { expirationTtl: 86400 * 30 },
        );
      });

      // ── Cleanup R2 ────────────────────────────────────────────────────────
      await step.do('cleanup-r2', async () => {
        const keys = [
          `${slug}/recipe_generated.md`,
          `${slug}/recipe_approved.md`,
          heroKey,
          gridKey,
          ...stepKeys,
        ];
        await Promise.all(keys.map(k => this.env.R2.delete(k)));
      });

    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await this.env.KV.put(
        `state:${instanceId}`,
        JSON.stringify({ stage: 'error', error: message } as WorkflowState),
        { expirationTtl: 86400 * 7 },
      );
      throw err; // re-throw so Cloudflare marks the workflow as failed
    }
  }
}
