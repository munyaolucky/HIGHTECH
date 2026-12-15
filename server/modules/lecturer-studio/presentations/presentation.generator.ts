export interface PresentationSlide { slideNumber: number; title: string; bullets: string[]; speakerNotes: string; visualSuggestion?: string; diagramDescription?: string; }
export interface PresentationDraft { title: string; subtitle: string; programmeName: string; unitName: string; slides: PresentationSlide[]; }
export class PresentationGenerator {
  constructor(private ai: { generateStructured<T>(input: { userId: string; taskType: string; module: string; prompt: string; schemaName: string }): Promise<T> }) {}
  async generate(input: { lecturerId: string; programmeName: string; unitName: string; topic: string; slideCount: number; learningOutcomes: string[] }) {
    if (input.slideCount < 5 || input.slideCount > 40) throw new Error('Slides must be between 5 and 40');
    const result = await this.ai.generateStructured<PresentationDraft>({ userId: input.lecturerId, taskType: 'content_generation', module: 'lecturer-studio', schemaName: 'college_presentation', prompt: ['Create a lecturer presentation.', `Programme: ${input.programmeName}`, `Unit: ${input.unitName}`, `Topic: ${input.topic}`, `Slide count: ${input.slideCount}`, `Outcomes: ${input.learningOutcomes.join('; ')}`].join('\n') });
    if (result.slides.length !== input.slideCount) throw new Error('Incorrect presentation slide count');
    result.slides.forEach((slide, index) => { if (slide.slideNumber !== index + 1) throw new Error('Invalid slide sequence'); });
    return result;
  }
}
