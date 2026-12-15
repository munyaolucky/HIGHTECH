import type { TutorRequest, TutorResponse, StudentLearningContext, TutorSource } from '../ai-learning.types.js';
import { buildTutorSystemPrompt } from './tutor.prompts.js';

export interface TutorSessionRepository {
  create(input: { studentId: string; programmeId: string; unitId?: string; title: string; learningMode: string; language: string }): Promise<{ id: string }>;
  findOwned(input: { sessionId: string; studentId: string }): Promise<{ id: string; programmeId: string; unitId?: string | null; status: string } | null>;
  updateActivity(sessionId: string): Promise<void>;
}
export interface TutorMessageRepository {
  create(input: { sessionId: string; sender: 'student' | 'assistant'; message: string; interactionType: string; provider?: string; model?: string; tokenCount?: number; sourceReferences?: TutorSource[] }): Promise<{ id: string }>;
}
export interface TutorKnowledgeService {
  search(input: { query: string; studentId: string; programmeId: string; unitId?: string; permittedResourceIds: string[]; limit: number }): Promise<Array<{ documentId: string; title: string; content: string; page?: number; chunkId: string }>>;
}
export interface TutorAIEngine {
  generate(input: { userId: string; taskType: 'tutoring'; module: string; systemInstruction: string; prompt: string }): Promise<{ answer: string; provider: string; model: string; inputTokens: number; outputTokens: number }>;
}
export interface TutorContextBuilder { build(studentId: string, programmeId: string, unitId?: string): Promise<StudentLearningContext>; }

export class PersonalTutorService {
  constructor(private sessions: TutorSessionRepository, private messages: TutorMessageRepository, private knowledge: TutorKnowledgeService, private ai: TutorAIEngine, private contextBuilder: TutorContextBuilder) {}

  async ask(studentId: string, input: TutorRequest): Promise<TutorResponse> {
    const context = await this.contextBuilder.build(studentId, input.programmeId, input.unitId);
    let sessionId = input.sessionId;
    if (sessionId) {
      const session = await this.sessions.findOwned({ sessionId, studentId });
      if (!session || session.status !== 'active' || session.programmeId !== input.programmeId || (session.unitId ?? undefined) !== input.unitId) throw new Error('Tutor session is unavailable');
    } else {
      const session = await this.sessions.create({ studentId, programmeId: input.programmeId, unitId: input.unitId, title: input.message.slice(0, 100), learningMode: input.mode, language: input.language });
      sessionId = session.id;
    }
    const sessionKey = sessionId!;
    await this.messages.create({ sessionId: sessionKey, sender: 'student', message: input.message, interactionType: 'question' });
    const sources = await this.knowledge.search({ query: input.message, studentId, programmeId: input.programmeId, unitId: input.unitId, permittedResourceIds: context.permittedResourceIds, limit: 5 });
    const sourceContext = sources.length ? sources.map((s, i) => `SOURCE ${i + 1}: ${s.title}\nDocument reference: ${s.documentId}\nContent: ${s.content}`).join('\n\n') : 'No matching approved course source was found.';
    const systemInstruction = buildTutorSystemPrompt(context, input.mode, input.language);
    const result = await this.ai.generate({ userId: studentId, taskType: 'tutoring', module: 'ai-learning', systemInstruction: systemInstruction + '\n\nAPPROVED LEARNING MATERIALS:\n' + sourceContext, prompt: input.message });
    const sourceReferences: TutorSource[] = sources.map((s) => ({ documentId: s.documentId, title: s.title, page: s.page, chunkId: s.chunkId }));
    const answerMessage = await this.messages.create({ sessionId: sessionKey, sender: 'assistant', message: result.answer, interactionType: input.mode, provider: result.provider, model: result.model, tokenCount: result.inputTokens + result.outputTokens, sourceReferences });
    await this.sessions.updateActivity(sessionKey);
    const needsLecturerSupport = sources.length === 0 || /not sure|cannot verify|lecturer support/i.test(result.answer);
    return { sessionId: sessionKey, messageId: answerMessage.id, answer: result.answer, sources: sourceReferences, suggestedActivities: [], needsLecturerSupport };
  }
}
